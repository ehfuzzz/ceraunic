import test from 'node:test';
import assert from 'node:assert/strict';
import { Vault } from '../src/vault.js';
import { makeVenue, assertConserved, throwsCode, buy, ask, cents, someLine } from '../test-kit/kit.mjs';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);
const FAR = { market: 'RAIN', place: 'NYC', line: 200, window: '2026M02' };

// A bare vault with no limits context: every contract is its own place, reading and family; chance 0.2.
const bareVault = () => new Vault({ describe: (key) => ({ key, place: key, reading: key, family: key, bucket: key, tier: 'A' }), chanceOf: () => 0.2 });

test('seed: 250,000 from the foundation at a share price of 1; deposits are for approved depositors', () => {
  const { venue } = makeVenue();
  const view = venue.vaultView();
  assert.deepEqual([view.value, view.shares, view.sharePrice, view.cap, view.lockupDays, view.depositors, view.publicDeposits], [250000, 250000, 1, 2000000, 4, 1, false]);
  assert.deepEqual(view.approvedDepositors, ['foundation', 'investor-1']);
  assert.deepEqual(view.history, [{ simDate: '2025-11-10', value: 250000, sharePrice: 1 }]);
  venue.faucet({ account: 'amy' });
  throwsCode(() => venue.deposit({ account: 'amy', amount: 500 }), 'not_allowed');
  assert.equal(venue.account('amy').vault.mayDeposit, false);
  assert.equal(venue.deposit({ account: 'investor-1', amount: 500 }).shares, 500);
  throwsCode(() => venue.deposit({ account: 'investor-1', amount: 100000 }), 'insufficient_funds');
  const open = makeVenue({ publicDeposits: true }).venue;
  open.faucet({ account: 'amy' });
  assert.deepEqual(open.deposit({ account: 'amy', amount: 500 }), { shares: 500, sharePrice: 1, wallet: 9500 });
  // The cap.
  venue.wallets.set('investor-1', 300000000); // test-only shortcut to a wallet large enough to hit the cap
  venue.deposit({ account: 'investor-1', amount: 1700000 });
  throwsCode(() => venue.deposit({ account: 'investor-1', amount: 49501 }), 'limit_reached');
  assertConserved(open);
});

test('vault value and share price follow a trade; a deposit buys at the current price', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const { position, quote } = buy(venue, { account: 'amy', ...FAR, size: 2000, maker: 'house' });
  const chance = venue.price('RAIN', { place: 'NYC', line: 200, window: '2026M02' }).chance;
  const fee = cents(position.feePaid);
  // value = cash (seed + half the fee) + premium held - modelled owed
  const expectedValue = 25000000 + Math.floor(fee / 2) + cents(position.cost) - Math.round(200000 * chance);
  assert.equal(cents(venue.vaultView().value), expectedValue);
  assert.ok(quote.price > chance);
  const price = venue.vaultView().sharePrice;
  near(price, expectedValue / 100 / 250000, 1e-12);
  const deposit = venue.deposit({ account: 'investor-1', amount: 50000 });
  near(deposit.shares, 50000 / price, 1e-5);
  near(venue.vaultView().sharePrice, price, 1e-9); // a deposit does not move the price
  assert.deepEqual(venue.vaultView().holdings.map((h) => [h.contractKey, h.yesSold, h.noSold, h.locked]), [['RAIN@NYC:200:2026M02', 2000, 0, 2000]]);
  const exposure = venue.vaultView().exposure;
  assert.deepEqual(exposure.byReading, [{ key: 'RAIN', label: 'Rain', locked: 2000 }]);
  assert.deepEqual(exposure.byPlace, [{ key: 'newyork', label: 'New York', locked: 2000 }]);
  assert.deepEqual(exposure.byWindow, [{ key: '2026-02', label: 'February 2026', locked: 2000 }]);
  assert.deepEqual(exposure.byTier, [{ key: 'A', label: 'Tier A', locked: 2000 }]);
  assertConserved(venue);
});

test('a withdrawal waits four simulated days, pays at the share price on the day, and never takes locked money', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const request = venue.withdraw({ account: 'foundation', shares: 100000 });
  assert.equal(request.claimableOn, '2025-11-14');
  throwsCode(() => venue.withdraw({ account: 'foundation', shares: 150001 }), 'insufficient_funds');
  buy(venue, { account: 'amy', ...FAR, size: 4000, maker: 'house' });
  assert.deepEqual(venue.advance({ days: 3 }).withdrawalsPaid, []);
  const expected = Math.floor((100000 * venue.vault.value()) / 250000);
  const paid = venue.advance({ days: 1 }).withdrawalsPaid;
  assert.deepEqual(paid.map((w) => [w.account, w.requestId]), [['foundation', request.requestId]]);
  assert.ok(Math.abs(cents(paid[0].amount) - expected) <= 0.004 * 400000, `${paid[0].amount} vs ${expected / 100}`);
  assert.equal(venue.account('foundation').wallet, paid[0].amount);
  assert.equal(venue.vaultView().shares, 150000);
  assertConserved(venue);

  const vault = bareVault();
  vault.deposit('ann', 100000); // $1,000
  vault.sell('T1', 'yes', 90000, 27000); // $900 of payout sold at 0.30: locked 900, premium 270 held in escrow
  assert.deepEqual([vault.locked(), vault.free(), vault.value()], [90000, 10000, 100000 + 27000 - 18000]);
  vault.requestWithdraw('ann', 1000, '2025-01-01');
  assert.deepEqual(vault.payDue('2025-01-04'), []); // still locked up
  const [first] = vault.payDue('2025-01-05');
  assert.equal(first.paid, 10000); // only the free $100
  assert.equal(vault.free(), 0);
  assert.deepEqual(vault.payDue('2025-01-06'), []); // nothing free, nothing paid
  vault.release('T1', 'yes', 90000, 27000); // settles NO: the premium reaches cash and the lock goes
  vault.cash += 27000;
  assert.equal(vault.payDue('2025-01-07')[0].paid, 117000);
  assert.deepEqual([vault.cash, vault.totalShares, vault.pending.length], [0, 0, 0]);
});

test('opposite sides on one contract net the lock; different lines or windows do not', () => {
  const vault = bareVault();
  vault.deposit('ann', 10000000);
  vault.sell('T1', 'yes', 50000, 0);
  vault.sell('T1', 'no', 30000, 0);
  assert.equal(vault.locked(), 50000);
  vault.sell('T1', 'no', 40000, 0);
  assert.equal(vault.locked(), 70000);
  assert.equal(vault.room(vault.describe('T1'), 'yes') - vault.room(vault.describe('T1'), 'no'), 20000);
  assert.equal(vault.fits([{ info: vault.describe('T1'), side: 'yes', size: 20000 }]), true, 'netting adds no lock');

  const { venue } = makeVenue();
  for (const account of ['amy', 'bo']) venue.faucet({ account });
  buy(venue, { account: 'amy', ...FAR, side: 'yes', size: 3000, maker: 'house' });
  buy(venue, { account: 'bo', ...FAR, side: 'no', size: 2500, maker: 'house' });
  assert.equal(venue.vaultView().locked, 3000);
  buy(venue, { account: 'bo', ...FAR, line: 201, side: 'no', size: 500, maker: 'house' });
  buy(venue, { account: 'bo', ...FAR, window: { start: '2026-02-01', days: 27 }, side: 'no', size: 500, maker: 'house' });
  assert.equal(venue.vaultView().locked, 4000);
  assert.equal(venue.vaultView().holdings.length, 3);
  assertConserved(venue);
});

test('limits: each one caps what the house will sell, and tier B gets the small ones', () => {
  const { venue } = makeVenue();
  const limits = venue.vaultView().limits;
  assert.deepEqual(limits.map((l) => [l.key, l.limit]), [
    ['contract', 5000], ['placeReading', 12500], ['place', 25000], ['reading', 37500], ['family', 62500], ['bucket', 62500], ['tierB', 25000], ['tierBContract', 1250],
  ]);
  const room = (market, place, line, window) => venue.price(market, { place, line, window }).vaultRoom.yes;
  near(room('RAIN', 'NYC', 200, '2026M02'), 5000, 0.03); // tier A: the contract limit
  near(room('RAIN', 'NYC', 30, '2025W47'), 1250, 0.03); // closer than 14 days: one tier B contract
  near(room('RAIN-1DMAX', 'NYC', 30, '2026M02'), 1250, 0.03); // a velocity reading is tier B at any lead

  // Fill rain in New York for February on three lines: the place-and-reading limit (12,500) stops the third.
  for (let day = 0; day < 3; day++) {
    venue.faucet({ account: 'amy' });
    if (day < 2) venue.advance({ days: 1 });
  }
  buy(venue, { account: 'amy', ...FAR, line: 300, size: 4000, maker: 'house' });
  buy(venue, { account: 'amy', ...FAR, line: 301, size: 4000, maker: 'house' });
  const third = ask(venue, { account: 'amy', ...FAR, line: 302, size: 5000 }).quotes.find((q) => q.maker === 'house');
  assert.ok(third.maxSize < 4600 && third.maxSize > 4490, `${third.maxSize}`);
  // The family limit counts every rain reading together; the month bucket counts every reading that starts that month.
  const after = venue.vaultView().limits;
  const used = Object.fromEntries(after.map((l) => [l.key, [l.used, l.where]]));
  assert.deepEqual(used.family, [8000, 'rain']);
  assert.deepEqual(used.bucket, [8000, '2026-02']);
  assert.deepEqual(used.placeReading, [8000, 'newyork RAIN']);
  buy(venue, { account: 'amy', market: 'MONSOON', place: 'LON', line: someLine(venue, 'MONSOON', 'LON', '2026M03', 0), window: '2026M03', size: 1000, maker: 'house' });
  const family = venue.vaultView().limits.find((l) => l.key === 'family');
  assert.deepEqual([family.used, family.where], [9000, 'rain']);
  assert.equal(venue.vaultView().limits.find((l) => l.key === 'tierB').used, 1000);
  assertConserved(venue);
});

test('the vault keeps one history point per simulated day and reports return and worst fall', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  for (const place of ['NYC', 'LON', 'TYO', 'SYD', 'MIA', 'BOM']) {
    for (const market of ['RAIN', 'HEAT', 'WIND', 'COLD']) {
      buy(venue, { account: 'amy', market, place, line: someLine(venue, market, place, '2025W47'), window: '2025W47', size: 200, maker: 'house' });
    }
  }
  venue.advance({ days: 20 });
  const view = venue.vaultView();
  assert.equal(view.history.length, 21);
  assert.deepEqual(view.history.map((p) => p.simDate).slice(0, 3), ['2025-11-10', '2025-11-11', '2025-11-12']);
  near(view.returnPct, (view.sharePrice - 1) * 100, 1e-9);
  assert.equal(venue.state().stats.vaultReturnPct, view.returnPct);
  const prices = view.history.map((p) => p.sharePrice);
  let peak = prices[0];
  let worst = 0;
  for (const p of prices) {
    peak = Math.max(peak, p);
    worst = Math.max(worst, ((peak - p) / peak) * 100);
  }
  near(view.worstFallPct, worst, 1e-9);
  assert.ok(view.exposure.byReading.length === 0 && view.locked === 0, 'everything on week 47 has settled');
});
