// Limits per taker account on house cover (API.md version 4.3). How this could silently lose money: one account
// drains the vault by taking near-dated cover at one place across many readings, or by holding two open quotes and
// accepting both, or through a bundle; a close that does not free room locks honest buyers out; counting outside
// makers or matches would refuse trades the vault never stands behind. Small caps keep the trades small; the rule
// is the same at any size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, assertConserved, throwsCode, ask, buy, sellFrom, someLine, cents } from '../test-kit/kit.mjs';

const LIMITS = { nearDatedPerPlaceCents: 200000, totalCents: 500000 }; // 2,000 near-dated per place, 5,000 in all
const NEAR_REASON = 'This account has reached its limit for house cover at this place that starts within 14 days ($2,000.00). Other makers may still quote, and dates further out are not affected.';
const TOTAL_REASON = 'This account has reached its limit for house cover in all ($5,000.00). Other makers may still quote, and the room comes back as its house positions settle or are closed early.';

const setup = () => {
  const { venue } = makeVenue({ takerLimits: LIMITS });
  venue.faucet({ account: 'amy' });
  return venue;
};
// A near-dated contract (a day 5 days out) at a place, one per reading.
const near = (venue, market, place = 'NYC', window = '20251115') => ({ account: 'amy', market, place, line: someLine(venue, market, place, window), window });
const far = (venue, market, place = 'NYC', window = '2026M02') => ({ account: 'amy', market, place, line: someLine(venue, market, place, window), window });
// A quote's maxSize is the most it fills (the room left), which may be more than was asked.
const houseOf = (request) => request.quotes.find((q) => q.maker === 'house');
const used = (venue, place = 'newyork') => venue.account('amy').takerLimits.nearDated.find((r) => r.place === place)?.used ?? 0;

test('near-dated cap per place: the house quote is cut to the room left, then gone; far dates and other places are untouched', () => {
  const venue = setup();
  buy(venue, { ...near(venue, 'RAIN'), size: 1000, maker: 'house' });
  const cut = ask(venue, { ...near(venue, 'HEAT'), size: 1200 });
  assert.equal(houseOf(cut).maxSize, 1000);
  assert.equal(cut.houseReason, undefined);
  venue.accept(cut.requestId, { quoteId: houseOf(cut).quoteId });
  assert.equal(used(venue), 2000);

  const none = ask(venue, { ...near(venue, 'COLD'), size: 500 });
  assert.equal(houseOf(none), undefined);
  assert.equal(none.houseReason, NEAR_REASON);
  // Another reading on another near day at the same place is the same place.
  assert.equal(houseOf(ask(venue, { ...near(venue, 'WIND', 'NYC', '20251120'), size: 500 })), undefined);

  assert.ok(houseOf(ask(venue, { ...far(venue, 'RAIN'), size: 2000 })).maxSize >= 2000);
  assert.ok(houseOf(ask(venue, { ...near(venue, 'RAIN', 'CHI'), size: 800 })).maxSize >= 800);
  assertConserved(venue);
});

test('total cap: far-dated cover counts toward it, and the reason names it', () => {
  const venue = setup();
  buy(venue, { ...far(venue, 'RAIN'), size: 2000, maker: 'house' });
  buy(venue, { ...far(venue, 'HEAT', 'CHI'), size: 2000, maker: 'house' });
  const cut = ask(venue, { ...far(venue, 'COLD', 'LAX'), size: 2000 });
  assert.equal(houseOf(cut).maxSize, 1000);
  venue.accept(cut.requestId, { quoteId: houseOf(cut).quoteId });
  const none = ask(venue, { ...far(venue, 'RAIN', 'SEA'), size: 500 });
  assert.equal(houseOf(none), undefined);
  assert.equal(none.houseReason, TOTAL_REASON);
  assert.equal(venue.account('amy').takerLimits.total.used, 5000);
  // Another account is not affected.
  venue.faucet({ account: 'bob' });
  assert.ok(houseOf(ask(venue, { ...far(venue, 'RAIN', 'SEA'), account: 'bob', size: 500 })).maxSize >= 500);
  assertConserved(venue);
});

test('two open quotes cannot both be accepted past the cap: the second is refused with the reason and no money moves', () => {
  const venue = setup();
  const first = ask(venue, { ...near(venue, 'RAIN'), size: 1200 });
  const second = ask(venue, { ...near(venue, 'HEAT'), size: 1200 });
  assert.ok(houseOf(first).maxSize >= 1200);
  assert.ok(houseOf(second).maxSize >= 1200);
  venue.accept(first.requestId, { quoteId: houseOf(first).quoteId });
  const before = { ledgers: venue.ledgers(), wallet: venue.wallet('amy'), positions: venue.positions.size, holdings: [...venue.vault.holdings].length };
  assert.throws(() => venue.accept(second.requestId, { quoteId: houseOf(second).quoteId }), (e) => e.code === 'limit_reached'
    && e.message === 'This account has room for only $800.00 more of house cover at this place that starts within 14 days (limit $2,000.00). Other makers may still quote, and dates further out are not affected.');
  assert.deepEqual({ ledgers: venue.ledgers(), wallet: venue.wallet('amy'), positions: venue.positions.size, holdings: [...venue.vault.holdings].length }, before);
  // The room that is left can still be taken from the same quote.
  venue.accept(second.requestId, { quoteId: houseOf(second).quoteId, size: 800 });
  assert.equal(used(venue), 2000);
  assertConserved(venue);
});

test('a bundle past the cap is refused whole, when quoted and again at accept', () => {
  const venue = setup();
  const legs = ['RAIN', 'HEAT', 'COLD'].map((m) => {
    const { account, ...leg } = near(venue, m);
    return { ...leg, window: { code: leg.window }, side: 'yes', size: 800 };
  });
  const over = venue.rfq({ account: 'amy', legs });
  assert.equal(houseOf(over), undefined);
  assert.equal(over.houseReason, 'This account has room for only $2,000.00 more of house cover at this place that starts within 14 days (limit $2,000.00). Other makers may still quote, and dates further out are not affected.');

  const fits = venue.rfq({ account: 'amy', legs: legs.slice(0, 2) });
  const quote = houseOf(fits);
  assert.ok(quote);
  buy(venue, { ...near(venue, 'WIND'), size: 500, maker: 'house' });
  const before = { ledgers: venue.ledgers(), wallet: venue.wallet('amy'), positions: venue.positions.size };
  throwsCode(() => venue.accept(fits.requestId, { quoteId: quote.quoteId }), 'limit_reached');
  assert.deepEqual({ ledgers: venue.ledgers(), wallet: venue.wallet('amy'), positions: venue.positions.size }, before);
  assert.equal(used(venue), 500);
  assertConserved(venue);
});

test('closing a house position early frees its room at once', () => {
  const venue = setup();
  const { position } = buy(venue, { ...near(venue, 'RAIN'), size: 1000, maker: 'house' });
  buy(venue, { ...near(venue, 'HEAT'), size: 1000, maker: 'house' });
  assert.equal(houseOf(ask(venue, { ...near(venue, 'COLD'), size: 600 })), undefined);
  const close = venue.closePosition(position.id, { account: 'amy' });
  venue.accept(close.requestId, { quoteId: close.quotes.find((q) => q.maker === 'house').quoteId });
  assert.equal(used(venue), 1000);
  assert.ok(houseOf(ask(venue, { ...near(venue, 'COLD'), size: 600 })).maxSize >= 600);
  assertConserved(venue);
});

test('outside makers and matches with resting interest are neither counted nor blocked', () => {
  const venue = setup();
  venue.faucet({ account: 'bob' });
  buy(venue, { ...near(venue, 'RAIN'), size: 1000, maker: 'house' });
  buy(venue, { ...near(venue, 'HEAT'), size: 1000, maker: 'house' });
  const cold = near(venue, 'COLD');
  // An outside maker sells near-dated cover at the full place: it fills.
  const fromMaker = sellFrom(venue, 'desk', 0.4, { ...cold, size: 1500 });
  assert.equal(fromMaker.maker, 'desk');
  // Bob rests NO; amy asks YES: the house says no, the match fills.
  venue.postInterest({ account: 'bob', market: cold.market, place: 'NYC', line: cold.line, window: { code: cold.window }, side: 'no', size: 1500, limit: 0.5 });
  const request = ask(venue, { ...cold, size: 1500 });
  assert.equal(houseOf(request), undefined);
  assert.equal(request.houseReason, NEAR_REASON);
  const match = request.quotes.find((q) => q.maker === 'match');
  const [matched] = venue.accept(request.requestId, { quoteId: match.quoteId }).positions;
  assert.equal(matched.maker, 'match');
  assert.equal(cents(matched.size), 150000);
  assert.equal(used(venue), 2000);
  assert.equal(venue.account('amy').takerLimits.total.used, 2000);
  assertConserved(venue);
});
