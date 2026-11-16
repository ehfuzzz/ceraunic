// CLP, the one vault behind every house quote. All amounts are whole cents.
//
// Rules
// - One pool, one share class. Share price = value / shares.
// - Value = cash + premiums held in escrow on open house positions - the modelled value of what those positions are owed.
// - Full collateral: locked per contract = max(YES sold, NO sold) in payout dollars, so opposite sides on one
//   contract net. A contract is a market plus a place, a line and a window; its key looks like RAIN@NYC:58:2025W47.
// - Limits are shares of vault value and apply to locked dollars. They are checked before every house quote.
// - A withdrawal waits LOCKUP_DAYS, pays at the share price on the day it pays, and never takes locked money.

import { addDays } from './util.js';
import { TIER_A_LEAD_DAYS } from './catalogue.js';

export const VAULT_CAP_CENTS = 200000000; // 2,000,000 test dollars
export const LOCKUP_DAYS = 4;
export const LIMITS = [
  { key: 'contract', name: 'Per contract', share: 0.02, group: (i) => i.key },
  { key: 'placeReading', name: 'Per place and reading', share: 0.05, group: (i) => `${i.place} ${i.reading}` },
  { key: 'place', name: 'Per place', share: 0.1, group: (i) => i.place },
  { key: 'reading', name: 'Per reading', share: 0.15, group: (i) => i.reading },
  { key: 'family', name: 'Per reading family', share: 0.25, group: (i) => i.family },
  { key: 'bucket', name: 'Per window month', share: 0.25, group: (i) => i.bucket },
  { key: 'tierB', name: 'All tier B together', share: 0.1, group: () => 'tier B', onlyTierB: true },
  { key: 'tierBContract', name: 'One tier B contract', share: 0.005, group: (i) => i.key, onlyTierB: true },
];

// Limits per taker account (API.md version 4.3), on open house cover only: positions the vault wrote for that
// account (not outside makers, not matches, not take-overs from a stopped maker), counted by payout size until they
// settle, void or close early. "Near-dated" is a window that starts fewer than `nearDatedDays` days after today; the
// per-place cap sums every reading and side at one place (a grid cell in live mode). The house quotes at most the room
// left and checks again at accept. A venue may be built with other numbers: new Venue({ takerLimits }).
export const TAKER_LIMITS = {
  nearDatedPerPlaceCents: 500000, // 5,000.00 per place, near-dated
  totalCents: 5000000, // 50,000.00 in all
  nearDatedDays: TIER_A_LEAD_DAYS, // 14
};

// Rounding to whole cents can move vault value by a cent or two on a trade, so room stops this far short of a line.
const LIMIT_BUFFER_CENTS = 2;

const roundShares = (x) => Math.round(x * 1e6) / 1e6;
const lockOf = (h) => Math.max(h.yes, h.no);

export class Vault {
  // describe(key) -> { key, place, reading, family, bucket (calendar month of the window start), tier }; chanceOf(key) -> model chance of YES.
  constructor({ describe, chanceOf }) {
    this.describe = describe;
    this.chanceOf = chanceOf;
    this.cash = 0;
    this.premiumsHeld = 0; // escrowed premiums on open house positions; they reach cash unless the taker wins
    this.totalShares = 0;
    this.holders = new Map(); // account -> shares (pending withdrawals included until paid)
    this.pending = []; // { id, account, shares, requestedOn, claimableOn }
    this.holdings = new Map(); // contract key -> { yes, no } payout sold by the house
    this.history = []; // { simDate, value, sharePrice } one point per simulated day
    this.withdrawSeq = 0;
  }

  // ---------- value ----------

  locked() {
    let sum = 0;
    for (const h of this.holdings.values()) sum += lockOf(h);
    return sum;
  }

  free() {
    return this.cash - this.locked();
  }

  // Modelled value of what one key's open house positions are owed.
  owed(key) {
    const h = this.holdings.get(key);
    if (!h) return 0;
    const chance = this.chanceOf(key) ?? 0.5;
    return Math.round(h.yes * chance + h.no * (1 - chance));
  }

  value() {
    let owed = 0;
    for (const key of this.holdings.keys()) owed += this.owed(key);
    return this.cash + this.premiumsHeld - owed;
  }

  // Dollars per share.
  sharePrice() {
    return this.totalShares > 0 ? this.value() / 100 / this.totalShares : 1;
  }

  snapshot(simDate) {
    const point = { simDate, value: this.value(), sharePrice: this.sharePrice() };
    const last = this.history[this.history.length - 1];
    if (last?.simDate === simDate) this.history[this.history.length - 1] = point;
    else this.history.push(point);
  }

  // Return since the seed and the deepest fall from a peak, both in percent of share price.
  performance() {
    const prices = [...this.history.map((p) => p.sharePrice), this.sharePrice()];
    let peak = prices[0];
    let worstFall = 0;
    for (const price of prices) {
      peak = Math.max(peak, price);
      worstFall = Math.max(worstFall, (peak - price) / peak);
    }
    return { returnPct: (prices[prices.length - 1] / prices[0] - 1) * 100, worstFallPct: worstFall * 100 };
  }

  // ---------- deposits and withdrawals ----------

  sharesOf(account) {
    return this.holders.get(account) ?? 0;
  }

  pendingSharesOf(account) {
    return this.pending.filter((p) => p.account === account).reduce((sum, p) => sum + p.shares, 0);
  }

  // Cash arrives and buys shares at the current price. The caller has already taken the cash from the wallet.
  deposit(account, cents) {
    const price = this.sharePrice();
    const shares = roundShares(cents / 100 / price);
    this.cash += cents;
    this.totalShares = roundShares(this.totalShares + shares);
    this.holders.set(account, roundShares(this.sharesOf(account) + shares));
    return { shares, sharePrice: price };
  }

  requestWithdraw(account, shares, simDate) {
    const request = { id: `W${++this.withdrawSeq}`, account, shares: roundShares(shares), requestedOn: simDate, claimableOn: addDays(simDate, LOCKUP_DAYS) };
    this.pending.push(request);
    return request;
  }

  // Pay every withdrawal that is due, oldest first, from free cash only. A part-paid request stays pending for the rest.
  payDue(simDate) {
    const paid = [];
    for (const request of this.pending) {
      if (request.claimableOn > simDate) continue;
      const due = Math.floor((request.shares * this.value()) / this.totalShares);
      const pay = Math.min(due, Math.max(0, this.free()));
      if (pay <= 0) continue;
      const burned = pay === due ? request.shares : roundShares((request.shares * pay) / due);
      this.cash -= pay;
      this.totalShares = roundShares(this.totalShares - burned);
      this.holders.set(request.account, roundShares(this.sharesOf(request.account) - burned));
      request.shares = roundShares(request.shares - burned);
      paid.push({ requestId: request.id, account: request.account, paid: pay, shares: burned, remainingShares: request.shares });
    }
    this.pending = this.pending.filter((p) => p.shares > 0);
    return paid;
  }

  // ---------- house positions ----------

  sell(key, side, sizeCents, premiumCents) {
    const h = this.holdings.get(key) ?? { yes: 0, no: 0 };
    h[side] += sizeCents;
    this.holdings.set(key, h);
    this.premiumsHeld += premiumCents;
  }

  // A house position leaves the book (closed, settled or void). Its escrowed premium is no longer held for the vault.
  release(key, side, sizeCents, premiumCents) {
    const h = this.holdings.get(key);
    h[side] -= sizeCents;
    if (h.yes === 0 && h.no === 0) this.holdings.delete(key);
    this.premiumsHeld -= premiumCents;
  }

  // Net YES sold minus NO sold over the keys a filter keeps. Above 0: the vault is short YES there.
  net(keep) {
    let sum = 0;
    for (const [key, h] of this.holdings) if (keep(this.describe(key))) sum += h.yes - h.no;
    return sum;
  }

  // ---------- limits ----------

  limitsFor(info) {
    return LIMITS.filter((l) => !l.onlyTierB || info.tier === 'B');
  }

  // Locked dollars per group for one limit.
  usage(limit) {
    const used = new Map();
    for (const [key, h] of this.holdings) {
      const info = this.describe(key);
      if (limit.onlyTierB && info.tier !== 'B') continue;
      const group = limit.group(info);
      used.set(group, (used.get(group) ?? 0) + lockOf(h));
    }
    return used;
  }

  // Most payout the house can still sell on one side of a contract: what nets against the other side for free, plus
  // the smallest room left under any limit and under free cash.
  room(info, side) {
    const limits = this.limitsFor(info);
    const groups = limits.map((limit) => limit.group(info));
    const used = limits.map(() => 0);
    let locked = 0;
    for (const [key, h] of this.holdings) {
      const lock = lockOf(h);
      locked += lock;
      const other = this.describe(key);
      limits.forEach((limit, i) => {
        if ((!limit.onlyTierB || other.tier === 'B') && limit.group(other) === groups[i]) used[i] += lock;
      });
    }
    const value = Math.max(0, this.value());
    let extra = this.cash - locked;
    limits.forEach((limit, i) => {
      extra = Math.min(extra, Math.floor(value * limit.share) - used[i] - LIMIT_BUFFER_CENTS);
    });
    const h = this.holdings.get(info.key) ?? { yes: 0, no: 0 };
    const netting = Math.max(0, h[side === 'yes' ? 'no' : 'yes'] - h[side]);
    return netting + Math.max(0, extra);
  }

  // True when the house can sell every one of `adds` ([{ info, side, size }]) together: cash still covers what is
  // locked, and no limit group that the bundle makes fuller ends up over its line.
  fits(adds) {
    const after = new Map();
    for (const add of adds) {
      const h = after.get(add.info.key) ?? { ...(this.holdings.get(add.info.key) ?? { yes: 0, no: 0 }), info: add.info };
      h[add.side] += add.size;
      after.set(add.info.key, h);
    }
    const usedBefore = LIMITS.map(() => new Map());
    const usedAfter = LIMITS.map(() => new Map());
    let lockedAfter = 0;
    const count = (used, info, lock) => LIMITS.forEach((limit, i) => {
      if (limit.onlyTierB && info.tier !== 'B') return;
      const group = limit.group(info);
      used[i].set(group, (used[i].get(group) ?? 0) + lock);
    });
    for (const [key, h] of this.holdings) {
      const info = after.get(key)?.info ?? this.describe(key);
      count(usedBefore, info, lockOf(h));
      if (!after.has(key)) {
        lockedAfter += lockOf(h);
        count(usedAfter, info, lockOf(h));
      }
    }
    for (const h of after.values()) {
      lockedAfter += lockOf(h);
      count(usedAfter, h.info, lockOf(h));
    }
    if (lockedAfter > this.cash) return false;
    const value = Math.max(0, this.value());
    return LIMITS.every((limit, i) => {
      const cap = Math.floor(value * limit.share) - LIMIT_BUFFER_CENTS;
      for (const [group, used] of usedAfter[i]) {
        if (used > cap && used > (usedBefore[i].get(group) ?? 0)) return false;
      }
      return true;
    });
  }

  // Every limit with its fullest group.
  limitsReport() {
    const value = Math.max(0, this.value());
    return LIMITS.map((limit) => {
      const cap = Math.floor(value * limit.share);
      let used = 0;
      let where = null;
      for (const [group, amount] of this.usage(limit)) if (amount > used) [used, where] = [amount, group];
      return { key: limit.key, name: `${limit.name} (${limit.share * 100}% of vault value)`, used, limit: cap, pct: cap > 0 ? (used / cap) * 100 : 0, where };
    });
  }

  // Locked dollars grouped one way, largest first.
  exposureBy(groupOf) {
    const sums = new Map();
    for (const [key, h] of this.holdings) {
      const group = groupOf(this.describe(key));
      sums.set(group, (sums.get(group) ?? 0) + lockOf(h));
    }
    return [...sums].map(([key, locked]) => ({ key, locked })).sort((a, b) => b.locked - a.locked);
  }
}
