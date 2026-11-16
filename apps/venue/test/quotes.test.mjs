import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, assertConserved, throwsCode, ask, buy, cents } from '../test-kit/kit.mjs';

const FAR = { market: 'HEAT', place: 'MIA', line: 28, window: '2026M02' };
const NEAR = { market: 'HEAT', place: 'MIA', line: 28, window: '2025W47' };

test('a quote is firm, lives 600 s far out and 120 s close in, is used once, and dies when the clock moves', () => {
  const { venue, clock } = makeVenue();
  venue.faucet({ account: 'amy' });
  const far = ask(venue, { account: 'amy', ...FAR, size: 500 });
  const near = ask(venue, { account: 'amy', ...NEAR, size: 500 });
  assert.equal(far.expiresIn, 600);
  assert.equal(near.expiresIn, 120);
  const house = far.quotes.find((q) => q.maker === 'house');
  assert.equal(house.validUntil, clock.ms + 600000);
  assert.deepEqual(house.parts.map((p) => p.name), ['fair', 'base', 'sample', 'lead', 'size', 'inventory', 'tier', 'forecast', 'selection']);
  assert.equal(house.price, Math.round(house.parts.reduce((a, p) => a + p.value, 0) * 1000) / 1000);
  assert.deepEqual([house.method, house.tier, house.side, house.strip, house.matchedWith], ['H-2.0', 'A', 'yes', false, null]);
  assert.equal(house.total, Math.round(500 * house.price * 100) / 100);
  assert.deepEqual(house.legs, [{ contractKey: 'HEAT@MIA:28:2026M02', side: 'yes', size: 500, price: house.price, strip: false }]);
  for (let i = 1; i < far.quotes.length; i++) assert.ok(far.quotes[i - 1].price <= far.quotes[i].price, 'best price first');

  // Too late on the wall clock.
  clock.ms += 120001;
  throwsCode(() => venue.accept(near.requestId, { quoteId: near.quotes[0].quoteId }), 'quote_expired');
  assert.equal(venue.getRfq(near.requestId).status, 'expired');
  // In part, then never again.
  const { positions, wallet } = venue.accept(far.requestId, { quoteId: house.quoteId, size: 200 });
  assert.equal(positions.length, 1);
  assert.deepEqual([positions[0].size, positions[0].pricePaid, positions[0].maker, positions[0].bundleId, positions[0].window.code], [200, house.price, 'house', null, '2026M02']);
  assert.equal(cents(wallet), 1000000 - cents(positions[0].cost) - cents(positions[0].feePaid));
  assert.equal(cents(positions[0].feePaid), Math.round(cents(positions[0].cost) * 0.01));
  throwsCode(() => venue.accept(far.requestId, { quoteId: house.quoteId }), 'quote_used');
  assert.equal(venue.getRfq(far.requestId).status, 'filled');
  throwsCode(() => venue.accept(far.requestId, { quoteId: 'Q999' }), 'not_found');

  // The clock kills every open quote.
  const again = ask(venue, { account: 'amy', ...FAR, size: 500 });
  throwsCode(() => venue.accept(again.requestId, { quoteId: again.quotes[0].quoteId, size: 5000 }), 'bad_request');
  venue.advance({ days: 1 });
  throwsCode(() => venue.accept(again.requestId, { quoteId: again.quotes[0].quoteId }), 'quote_expired');
  assertConserved(venue);
});

test('the wallet and the vault limits are checked again at accept', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  venue.faucet({ account: 'bo' });
  // Tier A contract limit: 2% of 250,000 = 5,000. Two live quotes for 4,000 each: the second accept must fail.
  const first = ask(venue, { account: 'amy', ...FAR, size: 4000 });
  const second = ask(venue, { account: 'bo', ...FAR, size: 4000 });
  const pick = (r) => r.quotes.find((q) => q.maker === 'house');
  assert.ok(pick(first).maxSize < 5000 && pick(first).maxSize > 4990);
  venue.accept(first.requestId, { quoteId: pick(first).quoteId, size: 4000 });
  const before = venue.ledgers();
  throwsCode(() => venue.accept(second.requestId, { quoteId: pick(second).quoteId, size: 4000 }), 'limit_reached');
  assert.deepEqual(venue.ledgers(), before);
  assert.ok(venue.activity({ type: 'limit' }).events.length >= 1);
  // The other side nets against what the vault already sold, so it has more room.
  const no = ask(venue, { account: 'bo', ...FAR, side: 'no', size: 100 });
  assert.ok(pick(no).maxSize > 4990 && pick(no).maxSize < 5100, 'what nets for free plus what is left under the contract limit');
  const room = venue.price('HEAT', { place: 'MIA', line: 28, window: '2026M02' }).vaultRoom;
  assert.ok(room.yes < 1100 && room.yes > 990 && room.no > 4990 && room.no < 5100);

  // A wallet that cannot pay.
  const big = ask(venue, { account: 'cy', ...NEAR, size: 100 });
  throwsCode(() => venue.accept(big.requestId, { quoteId: big.quotes[0].quoteId }), 'insufficient_funds');
  assertConserved(venue);
});

test('early exit: the house buys a position back under fair, and a running contract cannot be closed', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const { position } = buy(venue, { account: 'amy', ...NEAR, size: 800, maker: 'house', partner: 'app' });
  throwsCode(() => venue.closePosition(position.id, { account: 'bo' }), 'not_owner');
  const closing = venue.closePosition(position.id, { account: 'amy' });
  const bid = closing.quotes[0];
  const chance = venue.price('HEAT', { place: 'MIA', line: 28, window: '2025W47' }).chance;
  assert.deepEqual([bid.maker, bid.closing, bid.maxSize], ['house', true, 800]);
  assert.ok(bid.price < chance && bid.price < position.pricePaid);
  throwsCode(() => venue.accept(closing.requestId, { quoteId: bid.quoteId, size: 400 }), 'bad_request');
  const walletBefore = cents(venue.account('amy').wallet);
  const done = venue.accept(closing.requestId, { quoteId: bid.quoteId });
  const gross = Math.round(80000 * bid.price);
  assert.equal(done.positions[0].status, 'closed');
  assert.equal(cents(done.wallet), walletBefore + gross - Math.round(gross * 0.01));
  assert.equal(venue.vaultView().locked, 0);
  assert.equal(venue.ledgers().escrow, 0);
  assert.ok(venue.ledgers().partners > 0);
  throwsCode(() => venue.closePosition(position.id, { account: 'amy' }), 'bad_request');

  const held = buy(venue, { account: 'amy', ...NEAR, size: 300, maker: 'house' }).position;
  venue.advance({ days: 7 }); // 2025-11-17: the week has started
  assert.equal(venue.price('HEAT', { place: 'MIA', line: 28, window: '2025W47' }).status, 'running');
  throwsCode(() => venue.closePosition(held.id, { account: 'amy' }), 'closed_for_sale');
  throwsCode(() => ask(venue, { account: 'amy', ...NEAR, size: 100 }), 'closed_for_sale');
  assertConserved(venue);
});

test('a partner code earns 30% of the fee; the rest is split between the vault and the treasury', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const before = venue.ledgers();
  const { position } = buy(venue, { account: 'amy', ...FAR, size: 3000, maker: 'house', partner: 'weatherapp' });
  const fee = cents(position.feePaid);
  const partner = Math.round(fee * 0.3);
  const after = venue.ledgers();
  assert.equal(after.partners, partner);
  assert.equal(after.vault, before.vault + Math.floor((fee - partner) / 2));
  assert.equal(after.treasury, fee - partner - Math.floor((fee - partner) / 2));
  assert.equal(after.escrow, cents(position.cost));
  assert.equal(after.wallets, before.wallets - cents(position.cost) - fee);
  assert.equal(venue.vaultView().locked, 3000);
  assertConserved(venue);
});

test('an indicative price has both sides or neither: near 0 or 1 the far side is the edge of the price band', () => {
  const { venue } = makeVenue();
  // New York wind at 60 km/h three days out: 0.0054 by past weather (method H-2.0). The NO side would cost more than 0.99, so the
  // house does not quote it; the indicative bid is the 0.01 floor, not null.
  const rare = venue.price('WIND', { place: 'NYC', line: 60, window: '20251113' });
  assert.deepEqual([rare.chance, rare.bid, rare.status], [0.0054, 0.01, 'open']);
  assert.ok(rare.ask > 0.03 && rare.ask < 0.08, `ask ${rare.ask}`);
  const noSide = ask(venue, { account: 'amy', market: 'WIND', place: 'NYC', line: 60, window: '20251113', side: 'no', size: 100 });
  assert.equal(noSide.quotes.some((q) => q.maker === 'house'), false, 'the house still gives no firm NO quote above its ceiling');
  assert.equal(ask(venue, { account: 'amy', market: 'WIND', place: 'NYC', line: 60, window: '20251113', side: 'yes', size: 100 }).quotes.find((q) => q.maker === 'house').price, rare.ask);
  // The mirror: a near-certain contract shows the 0.99 ceiling as its ask and a real bid.
  const sure = venue.price('COLD', { place: 'NYC', line: 25, window: '20251113' });
  assert.ok(sure.chance > 0.99, `chance ${sure.chance}`);
  assert.equal(sure.ask, 0.99);
  assert.ok(sure.bid > 0.9 && sure.bid < sure.chance, `bid ${sure.bid}`);
  // Cannot be filled: both null.
  for (const closed of [venue.price('HAIL', { place: 'NYC', line: 2, window: '20251113' }), venue.price('WIND', { place: 'NYC', line: 60, window: '2025W45' }), venue.price('WIND', { place: 'NYC', line: 60, window: '2026Q4' })]) {
    assert.deepEqual([closed.bid, closed.ask], [null, null], closed.contractKey);
  }
  // Across the whole grid of several readings and windows: never one side alone, and bid under ask.
  let seen = 0;
  for (const [market, place] of [['WIND', 'NYC'], ['HEAT', 'DXB'], ['RAIN', 'SIN'], ['SNOW', 'TYO'], ['DRY-RUN', 'LOS'], ['COLD-DROP', 'DEN']]) {
    const { min, max, step } = venue.market(market).reading;
    for (const window of ['20251113', '2025W47', '2026M02']) {
      for (let line = min; line <= max; line += step * 3) {
        const p = venue.price(market, { place, line, window });
        assert.equal(p.bid === null, p.ask === null, `${p.contractKey}: bid ${p.bid}, ask ${p.ask}`);
        assert.equal(p.bid === null, p.chance === null, `${p.contractKey}: an open contract with a chance has a price`);
        if (p.bid !== null) assert.ok(p.bid >= 0.01 && p.ask <= 0.99 && p.bid < p.ask, `${p.contractKey}: ${p.bid} / ${p.ask}`);
        seen++;
      }
    }
  }
  assert.ok(seen > 300);
});

test('COLD NO, the side that did not hold up in the walk-forward backtest, is priced and quoted as tier B; COLD YES is not', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const cold = { market: 'COLD', place: 'MIA', line: 12, window: '2026M02', size: 500 };
  const house = (side) => ask(venue, { account: 'amy', ...cold, side }).quotes.find((q) => q.maker === 'house');
  const no = house('no');
  const yes = house('yes');
  assert.ok(no && yes, 'the house quotes both sides');
  assert.deepEqual([no.side, yes.side], ['no', 'yes']);
  const tierPart = (q) => q.parts.find((p) => p.name === 'tier').value;
  assert.deepEqual([no.tier, tierPart(no)], ['B', 0.03]);
  assert.deepEqual([yes.tier, tierPart(yes)], ['A', 0]);
});
