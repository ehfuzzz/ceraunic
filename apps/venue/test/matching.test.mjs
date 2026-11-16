import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, assertConserved, throwsCode, ask, cents } from '../test-kit/kit.mjs';

const C = { market: 'RAIN', place: 'NYC', line: 58, window: { code: '2025W47' } };
const KEY = 'RAIN@NYC:58:2025W47';
const rest = (venue, account, side, size, limit, extra = {}) => venue.postInterest({ account, ...C, side, size, limit, ...extra });

test('resting interest is offered as a match at 1 - its limit; both pay; the vault is not touched', () => {
  const { venue } = makeVenue();
  for (const account of ['amy', 'bo']) venue.faucet({ account });
  const posted = rest(venue, 'amy', 'no', 400, 0.8);
  assert.deepEqual(posted.matched, []);
  assert.deepEqual(posted.interest, { id: posted.interest.id, account: 'amy', contractKey: KEY, market: 'RAIN', place: 'newyork', line: 58, window: posted.interest.window, side: 'no', size: 400, remaining: 400, limit: 0.8, postedOn: '2025-11-10' });
  assert.equal(posted.interest.window.preset, true);
  assert.equal(cents(venue.account('amy').wallet), 1000000, 'resting costs nothing: takers hold no venue balance');
  assert.equal(venue.contracts.has(KEY), true);
  assert.deepEqual(venue.markets({ family: 'rain' }).markets.find((m) => m.id === 'RAIN').windows, [{ code: '2025W47', openInterest: 0, trades: 0, interestCount: 1 }]);
  assert.equal(venue.marketDetail('RAIN').interest.length, 1);

  // The same side sees no match; the owner sees none either.
  assert.equal(ask(venue, { account: 'bo', ...C, side: 'no', size: 300 }).quotes.some((q) => q.maker === 'match'), false);
  assert.equal(ask(venue, { account: 'amy', ...C, side: 'yes', size: 300 }).quotes.some((q) => q.maker === 'match'), false);

  const request = ask(venue, { account: 'bo', ...C, side: 'yes', size: 300, partner: 'app' });
  const match = request.quotes.find((q) => q.maker === 'match');
  assert.deepEqual([match.price, match.matchedWith, match.maxSize, match.side, match.parts], [0.2, posted.interest.id, 400, 'yes', []]);
  for (let i = 1; i < request.quotes.length; i++) assert.ok(request.quotes[i - 1].price <= request.quotes[i].price, 'the match is sorted with the other quotes by price');
  const vaultBefore = venue.vaultView();
  const makersBefore = venue.ledgers().makers;

  const { positions, wallet } = venue.accept(request.requestId, { quoteId: match.quoteId });
  assert.equal(positions.length, 1);
  assert.deepEqual([positions[0].account, positions[0].side, positions[0].size, positions[0].cost, positions[0].feePaid, positions[0].maker, positions[0].pricePaid], ['bo', 'yes', 300, 60, 0.6, 'match', 0.2]);
  assert.equal(cents(wallet), 1000000 - 6000 - 60);
  const amy = venue.account('amy');
  assert.deepEqual(amy.positions.map((p) => [p.side, p.size, p.cost, p.feePaid, p.maker, p.pricePaid]), [['no', 300, 240, 2.4, 'match', 0.8]]);
  assert.equal(cents(amy.wallet), 1000000 - 24000 - 240);
  assert.deepEqual(amy.interest.map((i) => i.remaining), [100]);
  assert.ok(amy.events.some((e) => e.type === 'match') && venue.account('bo').events.some((e) => e.type === 'match'));

  // Fully funded against each other: the two escrows are the whole payout; no vault lock, no maker.
  const ledgers = venue.ledgers();
  assert.equal(ledgers.escrow, 30000);
  assert.equal(venue.vaultView().locked, vaultBefore.locked);
  assert.deepEqual(venue.vaultView().holdings, []);
  assert.equal(ledgers.makers, makersBefore);
  assert.equal(venue.state().stats.matched, 300);
  assert.equal(venue.marketDetail('RAIN').openInterest, 300);
  assertConserved(venue);

  // Settlement: the winner takes the whole payout, the loser nothing; the vault only ever got its fee share.
  const result = venue.advance({ days: 14 });
  const row = result.settled.find((r) => r.contractKey === KEY);
  assert.equal(row.paid, 300);
  const winner = row.hit ? 'bo' : 'amy';
  const loser = row.hit ? 'amy' : 'bo';
  assert.equal(venue.account(winner).positions[0].payout, 300);
  assert.equal(venue.account(loser).positions[0].payout, 0);
  assert.equal(venue.ledgers().escrow, 0);
  assert.equal(venue.account('amy').interest.length, 0, 'the rest of the interest lapsed when the window started');
  assert.ok(venue.activity({ type: 'interest_cancel' }).events.length === 1);
  const fees = 60 + 240;
  const partner = Math.round(60 * 0.3);
  assert.equal(venue.ledgers().vault, 25000000 + Math.floor((60 - partner) / 2) + 120);
  assert.equal(venue.ledgers().treasury + venue.ledgers().partners + venue.ledgers().vault - 25000000, fees);
  assertConserved(venue);
});

test('match_failed: a resting wallet that cannot pay loses its interest and nothing else moves', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'dee' });
  const broke = rest(venue, 'cy', 'no', 500, 0.7).interest; // cy never used the faucet
  const request = ask(venue, { account: 'dee', ...C, side: 'yes', size: 200 });
  const match = request.quotes.find((q) => q.maker === 'match');
  const before = venue.ledgers();
  throwsCode(() => venue.accept(request.requestId, { quoteId: match.quoteId }), 'match_failed');
  assert.deepEqual(venue.ledgers(), before);
  assert.deepEqual(venue.listInterest({ market: 'RAIN' }).interest, []);
  assert.equal(venue.account('dee').positions.length, 0);
  assert.match(venue.activity({ type: 'interest_cancel' }).events[0].text, new RegExp(broke.id));
  // The request is still open: its other quotes can be taken.
  assert.equal(venue.getRfq(request.requestId).status, 'open');
  throwsCode(() => venue.accept(request.requestId, { quoteId: match.quoteId }), 'match_failed');

  // The taker's own wallet is checked first, and the resting interest survives that.
  venue.faucet({ account: 'cy' });
  rest(venue, 'cy', 'no', 500, 0.7);
  const poor = ask(venue, { account: 'eve', ...C, side: 'yes', size: 200 });
  throwsCode(() => venue.accept(poor.requestId, { quoteId: poor.quotes.find((q) => q.maker === 'match').quoteId }), 'insufficient_funds');
  assert.equal(venue.listInterest({ account: 'cy' }).interest.length, 1);
  // A match quote for more than is left fails once somebody else has taken it.
  const a = ask(venue, { account: 'dee', ...C, side: 'yes', size: 400 });
  const b = ask(venue, { account: 'dee', ...C, side: 'yes', size: 400 });
  venue.accept(a.requestId, { quoteId: a.quotes.find((q) => q.maker === 'match').quoteId });
  throwsCode(() => venue.accept(b.requestId, { quoteId: b.quotes.find((q) => q.maker === 'match').quoteId, size: 400 }), 'match_failed');
  assertConserved(venue);
});

test('two resting interests that cross match at once, at the older one\'s limit', () => {
  const { venue } = makeVenue();
  for (const account of ['amy', 'bo', 'cy']) venue.faucet({ account });
  rest(venue, 'amy', 'yes', 300, 0.3);
  rest(venue, 'cy', 'yes', 200, 0.35); // a better price for a NO buyer, posted later
  // 0.60 does not cross either (0.35 + 0.60 < 1): it rests.
  assert.deepEqual(rest(venue, 'bo', 'no', 100, 0.6).matched, []);
  // 0.72 crosses both. cy's 0.35 is the better deal for bo and goes first; then amy's 0.30.
  const posted = rest(venue, 'bo', 'no', 450, 0.72);
  assert.deepEqual(posted.matched.map((p) => [p.side, p.size, p.cost, p.pricePaid]), [['no', 200, 130, 0.65], ['no', 250, 175, 0.7]]);
  assert.equal(posted.interest.remaining, 0);
  assert.deepEqual(venue.account('cy').positions.map((p) => [p.side, p.size, p.cost]), [['yes', 200, 70]]);
  assert.deepEqual(venue.account('amy').positions.map((p) => [p.side, p.size, p.cost]), [['yes', 250, 75]]);
  // Left resting: amy's last 50 of YES at 0.30, bo's 100 of NO at 0.60.
  assert.deepEqual(venue.listInterest({ market: 'RAIN', window: '2025W47' }).interest.map((i) => [i.account, i.side, i.remaining, i.limit]), [['amy', 'yes', 50, 0.3], ['bo', 'no', 100, 0.6]]);
  assert.equal(venue.ledgers().escrow, 45000);
  assert.equal(venue.vaultView().locked, 0);
  assert.equal(venue.state().stats.matched, 450);
  assertConserved(venue);
});

test('interest rests only on preset windows, and only its owner can cancel it', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  throwsCode(() => rest(venue, 'amy', 'yes', 100, 0.3, { window: { start: '2025-11-20', days: 3 } }), 'bad_request');
  throwsCode(() => rest(venue, 'amy', 'yes', 100, 0.3, { window: { code: '2026M08' } }), 'bad_request'); // a month, but not one of today's presets
  throwsCode(() => rest(venue, 'amy', 'yes', 100, 1.2), 'bad_request');
  throwsCode(() => rest(venue, 'amy', 'yes', 100, 0.3, { market: 'HAIL' }), 'no_fill_tier');
  // Custom dates that equal a preset are that preset.
  const { interest } = rest(venue, 'amy', 'yes', 100, 0.3, { window: { start: '2025-11-17', days: 7 } });
  assert.equal(interest.contractKey, KEY);
  throwsCode(() => venue.cancelInterest(interest.id, { account: 'bo' }), 'not_owner');
  throwsCode(() => venue.cancelInterest('I99', { account: 'amy' }), 'not_found');
  assert.deepEqual(venue.cancelInterest(interest.id, { account: 'amy' }), { ok: true });
  assert.deepEqual(venue.listInterest().interest, []);
  assert.equal(ask(venue, { account: 'bo', ...C, side: 'no', size: 100 }).quotes.some((q) => q.maker === 'match'), false);
  assert.deepEqual(venue.activity({ type: 'interest_cancel' }).events.map((e) => e.data.interestId), [interest.id]);
});
