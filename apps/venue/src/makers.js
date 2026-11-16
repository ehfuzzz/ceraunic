// Outside makers. Each has its own collateral ledger and its own pricing style. The scripted ones answer by a
// seeded draw, so runs repeat exactly.
//
// Collateral rules (API.md rule 10)
// - Ordinary maker, full collateral: on a trade the taker's price sits in the position's escrow and the maker locks
//   the rest of the payout (size - price) until settlement or early exit.
// - Approved maker, part collateral: it must hold at least `required` (requiredCollateral below) across its whole
//   book. Below that it gets a margin call, due the next simulated day; still short then, it is stopped and the
//   house takes its positions over. An approved maker pays DEFAULT_FUND_FEE_CENTS into the default fund once.
// - `balance` is a scripted maker's own money outside the venue's collateral ledger; it tops up from it on a call.
//   A maker is scripted when it answers requests by itself (answers > 0) or its seed says `scripted: true`.

import { makeRng, hashSeed } from '../../demo-cleared/engine.js';
import { PRICE_MIN, PRICE_MAX } from './pricing.js';

const RAIN_FAMILIES = ['rain', 'dry'];
export const DEFAULT_FUND_FEE_CENTS = 1000000; // 10,000 test dollars per approved maker
export const MARGIN_FLOOR_SHARE = 0.2;

// answers: chance of answering a request it is able to quote. spread: its own margin over fair. noise: +/- around it.
export const MAKER_SEED = [
  { id: 'northdesk', name: 'North Desk', style: 'Ordinary maker, full collateral. Quotes every reading in small size. Its price swings: sometimes inside the house, sometimes outside.', collateral: 4000000, balance: 0, approved: false, answers: 0.55, spread: 0.05, noise: 0.04, maxSize: 200000, families: null },
  { id: 'monsoonre', name: 'Monsoon Re', style: 'Approved maker, part collateral. Rain specialist: the rain and dry-weather families only. Often inside the house, and deeper.', collateral: 6000000, balance: 2000000, approved: true, answers: 0.8, spread: 0.035, noise: 0.03, maxSize: 1000000, families: RAIN_FAMILIES },
  { id: 'desk', name: 'Your desk', style: 'Ordinary maker for the maker desk screen. It quotes only when you send a quote.', collateral: 2500000, balance: 0, approved: false, answers: 0, spread: 0, noise: 0, maxSize: 0, families: null },
];

// -> Map id -> maker. `book` holds what the maker has sold: contract key -> { yes, no, escrow } in cents.
export function seedMakers(seed = MAKER_SEED) {
  return new Map(seed.map((m) => [m.id, {
    balance: 0, approved: false, answers: 0, spread: 0, noise: 0, maxSize: 0, families: null, style: '', ...m,
    scripted: m.scripted ?? (m.answers ?? 0) > 0, locked: 0, book: new Map(), status: 'ok', callDueOn: null, defaultFundPaid: 0,
  }]));
}

// Collateral an approved maker must hold, in cents.
//   net(contract)  = max(YES sold, NO sold) - the prices held in escrow on it, not below 0: the most the maker itself
//                    could have to add on that contract
//   netSold        = sum of net over contracts
//   expected       = sum over contracts of the modelled payout (YES sold x chance + NO sold x (1 - chance)),
//                    counted up to that contract's net
//   largestGroup   = the largest sum of net over one place and reading
//   required       = max(20% of netSold, expected + largestGroup), never more than netSold (full collateral)
// look(key) -> { place, reading, chance } (chance null counts as 0.5)
export function requiredCollateral(book, look) {
  let netSold = 0;
  let expected = 0;
  let largest = 0;
  const groups = new Map();
  for (const [key, h] of book) {
    const net = Math.max(0, Math.max(h.yes, h.no) - h.escrow);
    if (net === 0) continue;
    const { place, reading, chance } = look(key);
    const p = chance ?? 0.5;
    netSold += net;
    expected += Math.min(net, Math.round(h.yes * p + h.no * (1 - p)));
    const group = `${place} ${reading}`;
    const sum = (groups.get(group) ?? 0) + net;
    groups.set(group, sum);
    largest = Math.max(largest, sum);
  }
  return Math.min(netSold, Math.max(Math.round(netSold * MARGIN_FLOOR_SHARE), expected + largest));
}

// One position enters (direction 1) or leaves (-1) a maker's book.
export function bookMove(maker, key, side, sizeCents, escrowCents, direction) {
  const h = maker.book.get(key) ?? { yes: 0, no: 0, escrow: 0 };
  h[side] += direction * sizeCents;
  h.escrow += direction * escrowCents;
  if (h.yes === 0 && h.no === 0) maker.book.delete(key);
  else maker.book.set(key, h);
}

const clampMilli = (price) => Math.round(Math.max(PRICE_MIN, Math.min(PRICE_MAX, price)) * 1000);

// Scripted answers to one request.
//   legs          [{ family, fair, sizeCents }]; fair is the fair price of the side the taker gets (or gives back)
//   counterparty  for a closing request, the maker on the other side of the position; only it may bid
//   sizeFor(maker, priceMilli)   the most payout the maker's collateral lets it sell on a single leg at that price
//   canTakeAll(maker, prices)    true when its collateral covers every leg of a bundle at those prices
// -> [{ maker, prices: [priceMilli per leg], maxSizeCents }]. A bundle (several legs) is all or nothing: the maker
// answers only if it can stand behind every leg, and maxSizeCents is not used.
export function scriptedQuotes({ makers, seed, requestId, legs, closing = false, counterparty = null, sizeFor, canTakeAll }) {
  const quotes = [];
  for (const maker of makers.values()) {
    const rng = makeRng(hashSeed(`${seed}|${requestId}|${maker.id}`));
    const drawAnswer = rng();
    if (maker.answers === 0 || maker.status === 'stopped') continue;
    if (closing) {
      // A maker always bids to buy back its own position: fair less its spread.
      if (maker.id !== counterparty) continue;
      const bid = legs[0].fair - maker.spread + (rng() - 0.5) * maker.noise;
      quotes.push({ maker, prices: [clampMilli(bid)], maxSizeCents: legs[0].sizeCents });
      continue;
    }
    if (maker.families && legs.some((leg) => !maker.families.includes(leg.family))) continue;
    if (drawAnswer >= maker.answers) continue;
    const prices = legs.map((leg) => clampMilli(leg.fair + maker.spread + (rng() - 0.5) * 2 * maker.noise));
    if (legs.length === 1) {
      const maxSizeCents = Math.min(maker.maxSize, sizeFor(maker, prices[0]));
      if (maxSizeCents > 0) quotes.push({ maker, prices, maxSizeCents });
      continue;
    }
    if (legs.some((leg) => leg.sizeCents > maker.maxSize)) continue;
    if (canTakeAll(maker, prices)) quotes.push({ maker, prices, maxSizeCents: null });
  }
  return quotes;
}
