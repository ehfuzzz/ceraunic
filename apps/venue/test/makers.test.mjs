import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, assertConserved, throwsCode, ask, sellFrom, someLine, copyData, cents } from '../test-kit/kit.mjs';

// A manual approved maker for these tests. It starts with exactly the default-fund payment, so its collateral is 0
// until the test tops it up.
const apex = (extra = {}) => [{ id: 'apex', name: 'Apex', approved: true, collateral: 1000000, ...extra }, { id: 'plain', name: 'Plain', approved: false, collateral: 1000000 }];

// Rain so heavy in week 47 that every rain line is met there.
const floodWeek47 = (places) => copyData((table, indexOf) => {
  if (!places.includes(table.id)) return;
  for (let i = indexOf('2025-11-17'); i <= indexOf('2025-11-23'); i++) table.rain[i] = 100;
});

// The required-collateral rule of API.md rule 10, written out again from the maker's open positions and the
// venue's published chances. Returns cents.
function requiredFrom(venue, makerId) {
  const book = new Map();
  for (const p of venue.makerView(makerId).positions.filter((x) => x.status === 'open')) {
    const row = book.get(p.contractKey) ?? { yes: 0, no: 0, escrow: 0, p };
    row[p.side] += cents(p.size);
    row.escrow += cents(p.cost);
    book.set(p.contractKey, row);
  }
  let netSold = 0;
  let expected = 0;
  const groups = {};
  for (const row of book.values()) {
    const net = Math.max(0, Math.max(row.yes, row.no) - row.escrow);
    const chance = venue.price(row.p.market, { place: row.p.place, line: row.p.line, window: row.p.window.code }).chance;
    netSold += net;
    expected += Math.min(net, Math.round(row.yes * chance + row.no * (1 - chance)));
    const group = `${row.p.place}/${row.p.market}`;
    groups[group] = (groups[group] ?? 0) + net;
  }
  const largest = Math.max(0, ...Object.values(groups));
  return Math.min(netSold, Math.max(Math.round(netSold * 0.2), expected + largest));
}

test('seed: one scripted maker is approved (part collateral), one is ordinary; the approved one paid into the default fund', () => {
  const { venue } = makeVenue();
  assert.deepEqual(venue.meta().makers, [{ id: 'northdesk', name: 'North Desk', approved: false }, { id: 'monsoonre', name: 'Monsoon Re', approved: true }, { id: 'desk', name: 'Your desk', approved: false }]);
  const re = venue.makerView('monsoonre');
  assert.deepEqual([re.collateral, re.required, re.locked, re.free, re.marginStatus, re.callDueOn, re.defaultFundPaid], [50000, 0, 0, 50000, 'ok', null, 10000]);
  assert.deepEqual(venue.defaultFundView(), { balance: 10000, paidIn: [{ maker: 'monsoonre', amount: 10000 }], uses: [] });
  assert.equal(venue.state().ledgers.defaultFund, 10000);
  assertConserved(venue);
});

test('an ordinary maker locks the payout less the price; an approved maker holds `required` over its whole book', () => {
  const { venue } = makeVenue({ makers: apex() });
  venue.faucet({ account: 'amy' });
  const places = ['NYC', 'MIA', 'LON', 'TYO'];
  const legs = places.map((place) => ({ account: 'amy', market: 'RAIN', place, line: someLine(venue, 'RAIN', place, '2026M02', 0), window: '2026M02', side: 'yes', size: 2000 }));

  // Ordinary: full collateral. 10,000 covers 2,000 x (1 - 0.30) = 1,400 a position, and no more than it has.
  const first = sellFrom(venue, 'plain', 0.3, legs[0]);
  assert.equal(first.maker, 'plain');
  const plain = venue.makerView('plain');
  assert.deepEqual([plain.locked, plain.required, plain.free, plain.marginStatus, plain.approved], [1400, 1400, 8600, 'ok', false]);
  const big = ask(venue, { ...legs[1], size: 20000 });
  assert.equal(venue.makerQuote({ maker: 'plain', requestId: big.requestId, price: 0.3, maxSize: 20000 }).quote.maxSize, Math.floor(860000 / 0.7) / 100);

  // Approved: nothing to sell with until it holds collateral.
  const empty = ask(venue, legs[0]);
  throwsCode(() => venue.makerQuote({ maker: 'apex', requestId: empty.requestId, price: 0.3, maxSize: 2000 }), 'limit_reached');
  assert.deepEqual(venue.topup('apex', { amount: 4000 }), { collateral: 4000, required: 0, marginStatus: 'ok' });
  for (const leg of legs) sellFrom(venue, 'apex', 0.3, leg);
  const view = venue.makerView('apex');
  const required = requiredFrom(venue, 'apex');
  assert.equal(cents(view.required), required);
  // Four positions of 1,400 net each: full collateral would be 5,600. The approved maker needs less, and has less.
  assert.ok(required < 560000 && required > 0.2 * 560000 && required <= 400000, `required ${required}`);
  assert.deepEqual([view.collateral, view.locked, view.free, view.marginStatus], [4000, view.required, (400000 - required) / 100, 'ok']);
  // An opposite position on the same contract nets: the two escrows cover most of whichever side pays, so the
  // contract's net payout falls from 1,400 to 200 instead of growing by the 800 an ordinary maker would lock.
  sellFrom(venue, 'apex', 0.6, { ...legs[0], side: 'no' });
  const hedged = requiredFrom(venue, 'apex');
  assert.equal(cents(venue.makerView('apex').required), hedged);
  assert.ok(hedged < required + 80000 && hedged <= 140000 * 3 + 20000 + 60000, `hedged ${hedged}`);
  // Its quote size is cut to what `required` allows, and a second live quote is refused at accept once the first
  // has used that room. Nothing moves on the refusal.
  const offers = [1, 2].map((k) => {
    const request = ask(venue, { ...legs[1], line: legs[1].line + k, size: 9000 });
    return venue.makerQuote({ maker: 'apex', requestId: request.requestId, price: 0.3, maxSize: 9000 }).quote;
  });
  for (const offer of offers) assert.ok(offer.maxSize < 9000 && offer.maxSize > 1000, `cut to ${offer.maxSize}`);
  venue.accept(offers[0].requestId, { quoteId: offers[0].quoteId, size: offers[0].maxSize });
  assert.ok(venue.makerView('apex').free < 5);
  assert.equal(cents(venue.makerView('apex').required), requiredFrom(venue, 'apex'));
  const before = venue.ledgers();
  throwsCode(() => venue.accept(offers[1].requestId, { quoteId: offers[1].quoteId, size: offers[1].maxSize }), 'limit_reached');
  assert.deepEqual(venue.ledgers(), before);
  assert.equal(venue.ledgers().expected, venue.seedTotal + 1000000 + 400000);
  assertConserved(venue);
});

// The scene for the margin tests: Apex sells one YES on week 47 in New York (which the flood makes pay) and three
// YES positions on February in other places. Paying the week leaves it short of `required` on the rest.
function marginScene(extra = {}) {
  const { venue } = makeVenue({ data: floodWeek47(['newyork']), makers: apex(extra) });
  venue.faucet({ account: 'amy' });
  const week = { account: 'amy', market: 'RAIN', place: 'NYC', line: someLine(venue, 'RAIN', 'NYC', '2025W47', 0), window: '2025W47', side: 'yes', size: 5000 };
  const later = ['MIA', 'LON', 'TYO'].map((place) => ({ account: 'amy', market: 'RAIN', place, line: someLine(venue, 'RAIN', place, '2026M02'), window: '2026M02', side: 'yes', size: 5000 }));
  // Enough collateral for the whole book today, with 1,000 to spare.
  venue.topup('apex', { amount: 30000 });
  sellFrom(venue, 'apex', 0.1, week);
  for (const leg of later) sellFrom(venue, 'apex', 0.3, leg);
  const required = requiredFrom(venue, 'apex');
  const maker = venue.makers.get('apex');
  const spare = maker.collateral - required - 100000;
  // Hand the spare back by a real ledger move, so the money still adds up: the maker pays it to the default fund.
  maker.collateral -= spare;
  venue.defaultFund.balance += spare;
  assert.equal(venue.makerView('apex').marginStatus, 'ok');
  assertConserved(venue, 'scene');
  return { venue, later };
}

test('margin call on the clock step that leaves an approved maker short; a top-up lifts it', () => {
  const { venue } = marginScene();
  const quiet = venue.advance({ days: 13 }); // to 2025-11-23: nothing has settled yet
  assert.deepEqual([quiet.marginCalls, quiet.stopped], [[], []]);
  const step = venue.advance({ days: 1 }); // 2025-11-24: week 47 settles YES and Apex pays 4,500
  assert.equal(step.settled.find((r) => r.contractKey.startsWith('RAIN@NYC')).hit, true);
  const view = venue.makerView('apex');
  assert.deepEqual(step.marginCalls, [{ maker: 'apex', required: view.required, collateral: view.collateral }]);
  assert.equal(cents(view.required), requiredFrom(venue, 'apex'));
  assert.ok(view.collateral < view.required);
  assert.deepEqual([view.marginStatus, view.callDueOn, view.free], ['call', '2025-11-25', 0]);
  assert.equal(venue.activity({ type: 'margin_call' }).total, 1);
  // It can still be asked, but cannot stand behind anything new.
  const request = ask(venue, { account: 'amy', market: 'RAIN', place: 'PAR', line: 40, window: '2026M02', size: 100 });
  throwsCode(() => venue.makerQuote({ maker: 'apex', requestId: request.requestId, price: 0.3, maxSize: 100 }), 'limit_reached');

  const short = cents(view.required) - cents(view.collateral);
  assert.equal(venue.topup('apex', { amount: (short - 100) / 100 }).marginStatus, 'call', 'one dollar short is still short');
  assert.deepEqual(venue.topup('apex', { amount: 1 }), { collateral: view.required, required: view.required, marginStatus: 'ok' });
  const next = venue.advance({ days: 3 });
  assert.deepEqual([next.marginCalls, next.stopped], [[], []]);
  assert.equal(venue.makerView('apex').positions.filter((p) => p.status === 'open').length, 3);
  assert.equal(venue.activity({ type: 'topup' }).total, 3);
  assertConserved(venue);
});

test('a scripted maker answers a margin call from its own balance when it can', () => {
  const { venue } = marginScene({ scripted: true, balance: 2000000 });
  const step = venue.advance({ days: 14 });
  assert.equal(step.marginCalls.length, 1);
  const called = venue.makerView('apex');
  const next = venue.advance({ days: 1 });
  assert.deepEqual([next.marginCalls, next.stopped], [[], []]);
  const after = venue.makerView('apex');
  assert.deepEqual([after.marginStatus, after.callDueOn, after.collateral], ['ok', null, after.required]);
  assert.equal(cents(after.balance), 2000000 - (cents(called.required) - cents(called.collateral)));
  assert.match(venue.activity({ type: 'topup' }).events[0].text, /from its own balance/);
  assertConserved(venue);
});

test('a missed margin call stops the maker and the house takes its positions over at the house closing price', () => {
  const { venue, later } = marginScene();
  venue.advance({ days: 14 });
  const called = venue.makerView('apex');
  const closing = later.map((leg) => {
    const p = venue.price('RAIN', { place: leg.place, line: leg.line, window: '2026M02' });
    return { chance: p.chance, key: p.contractKey };
  });
  const vaultBefore = venue.ledgers().vault;
  const fundBefore = venue.ledgers().defaultFund;

  const step = venue.advance({ days: 1 }); // 2025-11-25: the call is due and unmet
  assert.deepEqual(step.stopped, [{ maker: 'apex' }]);
  const after = venue.makerView('apex');
  assert.deepEqual([after.marginStatus, after.positions.filter((p) => p.status === 'open').length, after.required, after.free], ['stopped', 0, 0, 0]);
  // The takers still hold their positions, now against the house; the vault locks the full payout.
  const open = venue.account('amy').positions.filter((p) => p.status === 'open');
  assert.deepEqual(open.map((p) => [p.maker, p.size, p.cost]), [['house', 5000, 1500], ['house', 5000, 1500], ['house', 5000, 1500]]);
  assert.equal(venue.vaultView().locked, 15000);
  assert.deepEqual(venue.vaultView().holdings.map((h) => h.contractKey).sort(), closing.map((c) => c.key).sort());
  // Each take-over was paid from the maker's collateral: the house closing price (under fair) less the escrow held.
  const takeovers = venue.activity({ type: 'default' }).events.filter((e) => e.data.source === 'maker');
  assert.equal(takeovers.length, 3);
  let paid = 0;
  for (const e of takeovers) {
    const { chance } = closing.find((c) => c.key === e.data.contractKey);
    assert.ok(e.data.price < chance && e.data.price > chance - 0.15, `${e.data.price} against fair ${chance}`);
    assert.equal(cents(e.data.amount), Math.max(0, Math.round(500000 * e.data.price) - 150000));
    paid += cents(e.data.amount);
  }
  assert.ok(paid > 0);
  assert.equal(cents(after.collateral), cents(called.collateral) - paid);
  assert.equal(venue.ledgers().vault, vaultBefore + paid);
  assert.equal(venue.ledgers().defaultFund, fundBefore, 'the maker could pay, so the default fund was not used');
  assert.equal(venue.activity({ type: 'maker_stopped' }).total, 1);

  // Stopped means stopped: no quotes, even after a top-up.
  const request = ask(venue, { account: 'amy', market: 'RAIN', place: 'PAR', line: 40, window: '2026M02', size: 100 });
  throwsCode(() => venue.makerQuote({ maker: 'apex', requestId: request.requestId, price: 0.3, maxSize: 100 }), 'maker_stopped');
  assert.equal(venue.topup('apex', { amount: 50000 }).marginStatus, 'stopped');
  throwsCode(() => venue.makerQuote({ maker: 'apex', requestId: request.requestId, price: 0.3, maxSize: 100 }), 'maker_stopped');
  // The positions settle against the vault like any house position.
  venue.advance({ days: 100 });
  assert.equal(venue.vaultView().locked, 0);
  assert.equal(venue.ledgers().escrow, 0);
  assertConserved(venue);
});

test('loss order when a maker cannot pay: its collateral, then the default fund, then the vault', () => {
  const places = ['newyork', 'miami', 'london', 'tokyo', 'paris'];
  const { venue } = makeVenue({ data: floodWeek47(places), makers: apex() });
  for (const account of ['amy', 'bo', 'cy']) venue.faucet({ account });
  // Five rare-looking contracts in five places, 5,000 each at 0.10: net 4,500 each, 22,500 in all.
  venue.topup('apex', { amount: 6000 });
  places.forEach((place, i) => {
    sellFrom(venue, 'apex', 0.1, { account: ['amy', 'bo', 'cy'][i % 3], market: 'RAIN', place, line: someLine(venue, 'RAIN', place, '2025W47', 0), window: '2025W47', side: 'yes', size: 5000 });
  });
  const before = venue.makerView('apex');
  assert.equal(cents(before.required), requiredFrom(venue, 'apex'));
  assert.ok(before.required <= 6000 && before.required >= 4500, `diversified book: required ${before.required} against 22,500 of net payout`);
  const ledgers = venue.ledgers();
  assert.equal(ledgers.defaultFund, 1000000);

  const step = venue.advance({ days: 14 });
  assert.equal(step.settled.filter((r) => r.hit).length, 5);
  assert.equal(step.settled.reduce((a, r) => a + r.paid, 0), 25000);
  // Owed beyond escrow: 22,500. The maker had 6,000; the default fund's 10,000 went next; the vault bore 6,500.
  const after = venue.ledgers();
  assert.equal(venue.makerView('apex').collateral, 0);
  assert.equal(after.defaultFund, 0);
  assert.equal(after.vault, ledgers.vault - 650000);
  const fund = venue.defaultFundView();
  assert.equal(fund.balance, 0);
  assert.equal(fund.uses.reduce((a, u) => a + cents(u.amount), 0), 1000000);
  for (const use of fund.uses) assert.deepEqual([use.simDate, use.maker, /^RAIN@.*:2025W47$/.test(use.contractKey)], ['2025-11-24', 'apex', true]);
  const events = venue.activity({ type: 'default' }).events;
  assert.equal(events.filter((e) => e.data.source === 'vault').reduce((a, e) => a + cents(e.data.amount), 0), 650000);
  // In order: no vault money before the fund is empty, no fund money before the maker is.
  const order = [...events].reverse().map((e) => e.data.source);
  assert.ok(order.lastIndexOf('default_fund') < order.indexOf('vault'));
  // Every taker was paid in full.
  for (const account of ['amy', 'bo', 'cy']) for (const p of venue.account(account).positions) assert.deepEqual([p.status, p.payout], ['settled', 5000]);
  assert.equal(venue.ledgers().escrow, 0);
  assertConserved(venue);
});

test('scripted makers answer only some requests, sometimes better than the house, and Monsoon Re keeps to rain', () => {
  const { venue } = makeVenue();
  let answered = 0;
  let better = 0;
  let worse = 0;
  let asked = 0;
  for (const market of ['RAIN', 'HEAT', 'DRY', 'WIND', 'RAIN-RUN', 'COLD']) {
    for (const place of venue.meta().places.map((p) => p.id)) {
      for (const window of ['2026M02', '2026Q2']) {
        const lines = venue.marketDetail(market, { place, window }).lines;
        if (!lines.length) continue;
        const request = ask(venue, { account: 'amy', market, place, line: lines.at(-1).line, window, size: 400 });
        const house = request.quotes.find((q) => q.maker === 'house');
        const outside = request.quotes.filter((q) => q.maker !== 'house');
        asked++;
        if (outside.length) answered++;
        for (const q of outside) {
          assert.deepEqual([q.parts, q.method], [[], null]);
          if (q.maker === 'monsoonre') assert.ok(['RAIN', 'DRY', 'RAIN-RUN'].includes(market), market);
          if (house && q.price < house.price) better++;
          else worse++;
        }
        for (let i = 1; i < request.quotes.length; i++) assert.ok(request.quotes[i - 1].price <= request.quotes[i].price);
      }
    }
  }
  assert.ok(answered > asked * 0.3 && answered < asked * 0.95, `${answered} of ${asked}`);
  assert.ok(better > 10 && worse > 10, `${better} better, ${worse} worse`);
});
