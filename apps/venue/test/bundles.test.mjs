import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, assertConserved, throwsCode, ask, buy, cents } from '../test-kit/kit.mjs';

const MONTHS = ['2025M12', '2026M01', '2026M02', '2026M03'];
const leg = (code, extra = {}) => ({ market: 'HEAT', place: 'MIA', line: 28, window: { code }, side: 'yes', size: 400, ...extra });
const house = (request) => request.quotes.find((q) => q.maker === 'house');

test('a strip gets the halved base and sample margin; a bundle that is not a strip gets none', () => {
  const { venue } = makeVenue();
  const leg = (code, extra = {}) => ({ market: 'RAIN', place: 'NYC', line: 100, window: { code }, side: 'yes', size: 400, ...extra });
  // Each leg priced alone, for comparison.
  const alone = MONTHS.map((code) => house(ask(venue, { account: 'amy', ...leg(code), window: code })));

  const strip = house(venue.rfq({ account: 'amy', legs: MONTHS.map((code) => leg(code)) }));
  assert.equal(strip.strip, true);
  assert.deepEqual([strip.side, strip.price, strip.legs.length, strip.maxSize], [null, null, 4, 1600]);
  assert.ok(strip.stripDiscount > 0);
  let saved = 0;
  strip.legs.forEach((l, i) => {
    assert.equal(l.strip, true);
    const full = alone[i];
    const part = (q, name) => q.parts.find((p) => p.name === name).value;
    // Halved base and sample, everything else the same, so the leg price is lower by exactly that much.
    const cut = (part(full, 'base') + part(full, 'sample')) / 2;
    assert.ok(Math.abs(full.price - l.price - cut) <= 0.0011, `${l.contractKey}: ${full.price} -> ${l.price}, cut ${cut}`);
    assert.ok(l.price > venue.price('RAIN', { place: 'NYC', line: 100, window: MONTHS[i] }).chance, 'still over fair');
    saved += Math.round(40000 * full.price) - Math.round(40000 * l.price);
  });
  assert.equal(cents(strip.stripDiscount), saved);
  assert.equal(cents(strip.total), strip.legs.reduce((a, l) => a + Math.round(40000 * l.price), 0));
  assert.equal(strip.parts.find((p) => p.name === 'base').value, 0.01);

  // The strip rule fails in each of these, so there is no discount and every leg costs what it costs alone.
  const notStrips = [
    MONTHS.slice(0, 3).map((code) => leg(code)), // three legs
    MONTHS.map((code, i) => leg(code, i === 2 ? { line: 110 } : {})), // one line differs
    MONTHS.map((code, i) => leg(code, i === 0 ? { side: 'no' } : {})), // one side differs
    MONTHS.map((code, i) => leg(code, i === 3 ? { place: 'TYO' } : {})), // one place differs
    ['2025M12', '2026M01', '2026M02', '2026M04'].map((code) => leg(code)), // a gap
    [...MONTHS.slice(0, 3).map((code) => leg(code)), leg('2026Q2', { line: 350 })], // not one kind
    [0, 1, 2, 3].map((k) => leg(null, { window: { start: `2025-12-${String(1 + 5 * k).padStart(2, '0')}`, days: 5 } })), // custom dates, not presets
  ];
  for (const legs of notStrips) {
    const quote = house(venue.rfq({ account: 'amy', legs }));
    assert.deepEqual([quote.strip, quote.stripDiscount], [false, 0], JSON.stringify(legs.map((l) => l.window)));
    assert.equal(quote.parts.find((p) => p.name === 'base').value, 0.02);
  }
  const plain = house(venue.rfq({ account: 'amy', legs: MONTHS.slice(0, 3).map((code) => leg(code)) }));
  plain.legs.forEach((l, i) => assert.equal(l.price, alone[i].price));
  // Four seasons in a row are a year: a strip. (2026Q4 ends beyond the data here, so start a year earlier.)
  const early = makeVenue({ simDate: '2024-11-10' }).venue;
  const year = house(early.rfq({ account: 'amy', legs: ['2025Q1', '2025Q2', '2025Q3', '2025Q4'].map((code) => leg(code, { line: 300 })) }));
  assert.equal(year.strip, true);
  // A strip inside a larger bundle still gets its discount; the extra leg does not.
  const mixed = house(venue.rfq({ account: 'amy', legs: [...MONTHS.map((code) => leg(code)), leg('2026Q2', { market: 'HEAT', place: 'MIA', line: 32 })] }));
  assert.deepEqual(mixed.legs.map((l) => l.strip), [true, true, true, true, false]);
  assert.ok(mixed.strip && mixed.stripDiscount > 0);
});

test('a bundle is all or nothing and its positions share one bundle id', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  throwsCode(() => venue.rfq({ account: 'amy', legs: [] }), 'bad_request');
  throwsCode(() => venue.rfq({ account: 'amy', legs: Array.from({ length: 61 }, (_, i) => leg('2026M02', { line: 20 + (i % 30), place: i < 30 ? 'MIA' : 'NYC' })) }), 'bad_request');
  throwsCode(() => venue.rfq({ account: 'amy', legs: [leg('2026M02'), leg('2026M02')] }), 'bad_request');
  throwsCode(() => venue.rfq({ account: 'amy', legs: [leg('2026M02'), leg('2026M03', { market: 'HAIL' })] }), 'no_fill_tier');
  assert.equal(venue.contracts.size, 0, 'a refused bundle makes no contract');

  const request = venue.rfq({ account: 'amy', legs: MONTHS.map((code) => leg(code)), partner: 'app' });
  assert.equal(request.legs.length, 4);
  assert.equal(request.expiresIn, 600);
  for (let i = 1; i < request.quotes.length; i++) assert.ok(request.quotes[i - 1].total <= request.quotes[i].total, 'cheapest bundle first');
  const quote = house(request);
  throwsCode(() => venue.accept(request.requestId, { quoteId: quote.quoteId, size: 100 }), 'bad_request');

  // A wallet that cannot pay for all of it gets none of it.
  const poor = venue.rfq({ account: 'bo', legs: MONTHS.map((code) => leg(code)) });
  const before = venue.ledgers();
  throwsCode(() => venue.accept(poor.requestId, { quoteId: house(poor).quoteId }), 'insufficient_funds');
  assert.deepEqual(venue.ledgers(), before);
  assert.equal(venue.account('bo').positions.length, 0);

  const { positions, wallet } = venue.accept(request.requestId, { quoteId: quote.quoteId });
  assert.equal(positions.length, 4);
  assert.equal(new Set(positions.map((p) => p.bundleId)).size, 1);
  assert.match(positions[0].bundleId, /^B\d+$/);
  assert.deepEqual(positions.map((p) => p.contractKey), MONTHS.map((code) => `HEAT@MIA:28:${code}`));
  const paid = positions.reduce((a, p) => a + cents(p.cost) + cents(p.feePaid), 0);
  assert.equal(cents(wallet), 1000000 - paid);
  assert.equal(positions.reduce((a, p) => a + cents(p.cost), 0), cents(quote.total));
  assert.equal(positions.reduce((a, p) => a + cents(p.feePaid), 0), cents(quote.fee));
  assert.equal(venue.vaultView().locked, 1600);
  assert.equal(venue.state().stats.trades, 4);
  throwsCode(() => venue.accept(request.requestId, { quoteId: quote.quoteId }), 'quote_used');
  assertConserved(venue);

  // A maker's bundle quote is one total; the legs it is split over add up to it exactly.
  const again = venue.rfq({ account: 'amy', legs: MONTHS.slice(1).map((code) => leg(code, { line: 30 })) });
  const listed = venue.makerRequests({ maker: 'desk' }).requests.find((r) => r.requestId === again.requestId);
  assert.deepEqual([listed.legs.length, listed.houseQuote.price, listed.houseQuote.total], [3, null, house(again).total]);
  throwsCode(() => venue.makerQuote({ maker: 'desk', requestId: again.requestId, price: 0.2, maxSize: 100 }), 'bad_request');
  const made = venue.makerQuote({ maker: 'desk', requestId: again.requestId, total: 13.45 }).quote;
  assert.deepEqual([made.total, made.maker, made.price], [13.45, 'desk', null]);
  assert.equal(venue.getRfq(again.requestId).quotes[0].quoteId, made.quoteId);
  const fromDesk = venue.accept(again.requestId, { quoteId: made.quoteId }).positions;
  assert.equal(fromDesk.reduce((a, p) => a + cents(p.cost), 0), 1345);
  assert.equal(cents(venue.makerView('desk').locked), 3 * 40000 - 1345);
  assertConserved(venue);
});

test('limits are checked on all legs of a bundle together, at the quote and again at accept', () => {
  const { venue } = makeVenue();
  for (const account of ['amy', 'bo']) venue.faucet({ account });
  // Tier A. Per contract 2% = 5,000; per place and reading 5% = 12,500 of a 250,000 vault.
  const wide = (size, lines) => lines.map((line, i) => leg(MONTHS[i % 4], { line, size }));
  // Four legs of 4,000 fit one by one but together cross the place-and-reading line.
  const tooMuch = venue.rfq({ account: 'amy', legs: wide(4000, [36, 37, 38, 39]) });
  assert.equal(house(tooMuch), undefined);
  assert.equal(venue.activity({ type: 'limit' }).events.length, 1);
  // Three fit.
  const fits = venue.rfq({ account: 'amy', legs: wide(4000, [36, 37, 38]) });
  assert.ok(house(fits));
  // Someone else takes 4,000 of the same place and reading first: the bundle no longer fits and nothing fills.
  buy(venue, { account: 'bo', ...leg('2026M03', { line: 39, size: 4000 }), window: '2026M03', maker: 'house' });
  const before = venue.ledgers();
  throwsCode(() => venue.accept(fits.requestId, { quoteId: house(fits).quoteId }), 'limit_reached');
  assert.deepEqual(venue.ledgers(), before);
  assert.equal(venue.account('amy').positions.length, 0);
  // A smaller bundle goes through, and no limit is over its line afterwards.
  const small = venue.rfq({ account: 'amy', legs: wide(4000, [36, 37]) });
  venue.accept(small.requestId, { quoteId: house(small).quoteId });
  const limits = venue.vaultView().limits;
  assert.equal(limits.length, 8);
  for (const l of limits) assert.ok(l.used <= l.limit, `${l.name}: ${l.used} of ${l.limit}`);
  assert.equal(limits.find((l) => l.key === 'placeReading').used, 12000);
  assert.ok(limits.some((l) => /family/.test(l.name)) && !limits.some((l) => /Per market/.test(l.name)));
  assertConserved(venue);
});
