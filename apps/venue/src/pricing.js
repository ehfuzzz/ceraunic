// House pricing, method H: past weather only.
//
// The default house methods are H-2.0 (daily tables) and HH-2.0 (hourly tables), src/chance-v2.js: adopted after
// the frozen backtest's adoption rule passed (data/backtest/REPORT-v2.md, simulated). METHOD below names the
// default. H-1.0 (this file's chance rule) and HH-1.0 (hourly.js) stay callable: `new Venue({ houseMethod:
// 'H-1.0' })` prices by them, the forecast method still takes the H-1.0 chance as its model input, and suggested
// lines are still picked from the H-1.0 sample.
//
// No look-ahead rule: every function here is given a table cut at the simulated date (cutTable). windowStat reads a
// table only up to `table.n`, so a row dated on or after the cut does not exist for it.
//
// Chance rule (method H 1.0):
// - Take the latest POOL_YEARS calendar years in which the same calendar window had fully ended before the cut.
// - In each of those years slide the window start from -SHIFT_DAYS to +SHIFT_DAYS (one-day steps; seven-day steps for
//   windows over 100 days). A slid window that runs past the cut, or has more than 10% of its values missing, is left out.
// - chance of YES = share of those windows whose statistic meets the line.
// The statistic of one window comes from readings.windowStat, the same call settlement uses.

import { dateToIdx, FEE } from '../../demo-cleared/engine.js';
import { windowStat } from './readings.js';

export { FEE };
export const METHOD = { id: 'H', version: '2.0', name: 'Past weather' }; // the default house method
export const H1_METHOD = 'H-1.0'; // this file's chance rule, still an option
export const POOL_YEARS = 10;
export const SHIFT_DAYS = 21;
const MIN_SAMPLE = 30;
const MIN_YEARS = 5;
export const PRICE_MIN = 0.01;
export const PRICE_MAX = 0.99;

// Margin settings, in dollars per $1 of payout.
export const MARGIN = {
  base: 0.02, // the house's own spread
  sampleWeight: 0.25, // x sqrt(p(1-p) / independent years)
  leadPerDay: 0.0003, // x lead days, capped at 45 days
  leadCapDays: 45,
  sizeMax: 0.02, // reached when the request is twice the per-contract limit
  leanMax: 0.015, // inventory lean; kept under `base` so a quote never crosses fair
  tierB: 0.03, // untested surcharge
};

const round = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp + 0;

export function idxOf(table, iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return dateToIdx(table, y, m, d);
}

// A view of the table holding only rows dated before simDate. The arrays are shared, not copied.
export function cutTable(table, simDate) {
  return { ...table, n: Math.max(0, Math.min(table.n, idxOf(table, simDate))) };
}

// Past values of the same calendar window: { values (sorted ascending), years }. win is { start, days }.
export function buildSample(cut, reading, win) {
  const [winYear, month, day] = win.start.split('-').map(Number);
  const firstYear = Number(cut.start.slice(0, 4));
  const step = win.days > 100 ? 7 : 1;
  const values = [];
  let years = 0;
  for (let year = winYear; year >= firstYear && years < POOL_YEARS; year--) {
    const base = dateToIdx(cut, year, month, day);
    if (base < 0 || base + win.days > cut.n) continue; // this year's window had not ended before the cut
    let found = false;
    for (let s = -SHIFT_DAYS; s <= SHIFT_DAYS; s += step) {
      const start = base + s;
      if (start < 0 || start + win.days > cut.n) continue;
      const value = windowStat(cut, reading, start, win.days);
      if (value === null) continue;
      values.push(value);
      found = true;
    }
    if (found) years++;
  }
  return { values: Float64Array.from(values).sort(), years };
}

// First index whose value is >= x (strict = false) or > x (strict = true).
function firstIndex(sorted, x, strict) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (strict ? sorted[mid] <= x : sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Chance of YES for a line, 4 decimals. Null when the sample is too thin to price.
export function chanceOf(sample, reading, line) {
  const n = sample.values.length;
  if (n < MIN_SAMPLE || sample.years < MIN_YEARS) return null;
  const hits = reading.op === '>=' ? n - firstIndex(sample.values, line, false) : firstIndex(sample.values, line, true);
  return round(hits / n, 4);
}

// Standard lines: for each target the grid value of the reading whose chance is nearest, inside a sane band.
// A target with no grid value in its band gets no line.
const LINE_TARGETS = [
  { target: 0.05, lo: 0.02, hi: 0.1 },
  { target: 0.15, lo: 0.1, hi: 0.25 },
  { target: 0.4, lo: 0.25, hi: 0.6 },
];
export function pickLines(sample, reading) {
  const best = LINE_TARGETS.map(() => null);
  const steps = Math.round((reading.max - reading.min) / reading.step);
  for (let k = 0; k <= steps; k++) {
    const line = round(reading.min + k * reading.step, 3);
    const chance = chanceOf(sample, reading, line);
    if (chance === null) return [];
    LINE_TARGETS.forEach((band, i) => {
      if (chance < band.lo || chance >= band.hi) return;
      const gap = Math.abs(chance - band.target);
      if (!best[i] || gap < best[i].gap) best[i] = { line, chance, gap };
    });
  }
  return best.filter(Boolean).map(({ line, chance }) => ({ line, chance }));
}

// Forecast margin: half the gap between the forecast products, at most 10 cents per $1, when two products priced the
// contract; a flat 2 cents when only one did (there is then no gap to measure, which is not the same as agreement).
// A one-product method may hand in a gap of its own instead (`ownGap`; G-1.0: its chance against the past-weather
// chance, a stand-in until a second forecast product exists): then half that gap, at least the flat 2 cents, at most 10.
export const FORECAST_MARGIN = { weight: 0.5, cap: 0.1, single: 0.02 };

// What each part of a house price is called on the screens (API.md version 4, appendix item 15).
export const PART_LABELS = {
  fair: 'Fair value', base: 'Base margin', sample: 'Few past years', lead: 'Time to start', size: 'Size', inventory: 'Vault balance',
  tier: 'Untested market', forecast: 'Forecast doubt', selection: 'Selective buying',
};

// The one house pricing function.
//   chance        model chance of YES (past weather, or the forecast method's)
//   years, days   sample years and window length (for the sample margin)
//   leadDays      days from the clock to the window start
//   tier          'A' or 'B'
//   side          the side the taker gets (or, when closing, the side the taker gives back)
//   sizeCents     requested size; sizeRefCents is the per-contract limit it is measured against
//   lean          -1..1, above 0 when the vault has already sold too much of this side
//   closing       true for a buy-back bid: margins are taken off fair instead of added
//   strip         true for a leg of a strip: base and sample margin are halved (the buyer cannot pick the best legs)
//   disagree      forecast method only: gap between the forecast products' chances, 0..1
//   products      forecast method only: how many forecast products priced the contract (1 or 2)
//   ownGap        forecast method only: with one product, `disagree` is the method's own gap (see FORECAST_MARGIN)
//   shiftDays     days each way the sample slid its window (method H: 21; method HH passes its own)
//   method        the method string for the quote: "H-2.0", "HH-2.0", "H-1.0", "HH-1.0" or the forecast's (left
//                 out: "H-1.0", the method of a bare chance with no envelope)
//   envelope      methods H-2.0 and HH-2.0 only (src/chance-v2.js): { high, low }, the higher and lower of the
//                 method's chance and the broad estimate. A taker's YES is priced from high and NO from low (a
//                 buy-back bid from the other end); the gap from `chance` is the part named `selection`.
//   maxSizeCents  the room the vault limits leave
// -> { chance, fair, parts, price, priceMilli, quotable, maxSizeCents, method }
// price = sum of parts, clamped to 0.01-0.99. quotable is false when the clamp would push the price across fair
// (with an envelope: across the envelope's fair for that side, fair plus selection).
export function housePrice({ chance, years, days, leadDays, tier, side, sizeCents, sizeRefCents, lean = 0, closing = false, strip = false, disagree = null, products = 2, ownGap = false, shiftDays = SHIFT_DAYS, method = H1_METHOD, envelope = null, maxSizeCents }) {
  const fair = side === 'yes' ? chance : round(1 - chance, 4);
  const sign = closing ? -1 : 1;
  const independentYears = Math.max(1, years) * (1 + (2 * shiftDays) / days);
  const sizeRatio = sizeRefCents > 0 ? Math.min(sizeCents / sizeRefCents, 2) : 2;
  const cut = strip ? 0.5 : 1;
  const base = MARGIN.base;
  const sample = MARGIN.sampleWeight * Math.sqrt((chance * (1 - chance)) / independentYears);
  // The taker's YES and the house's NO buy-back are priced from the high chance; the other two from the low one.
  const selection = !envelope ? 0 : round((side === 'yes') !== closing ? sign * (envelope.high - chance) : sign * (chance - envelope.low), 4);
  const parts = [
    { name: 'fair', value: fair },
    { name: 'base', value: sign * base * cut },
    { name: 'sample', value: sign * sample * cut },
    { name: 'lead', value: sign * MARGIN.leadPerDay * Math.min(Math.max(leadDays, 0), MARGIN.leadCapDays) },
    { name: 'size', value: sign * MARGIN.sizeMax * (sizeRatio / 2) },
    { name: 'inventory', value: MARGIN.leanMax * Math.max(-1, Math.min(1, lean)) },
    { name: 'tier', value: tier === 'B' ? sign * MARGIN.tierB : 0 },
    { name: 'forecast', value: disagree === null ? 0 : sign * (products === 1 ? (!ownGap ? FORECAST_MARGIN.single : Math.max(FORECAST_MARGIN.single, Math.min(FORECAST_MARGIN.cap, FORECAST_MARGIN.weight * Math.max(0, disagree)))) : Math.min(FORECAST_MARGIN.cap, FORECAST_MARGIN.weight * Math.max(0, disagree))) },
    ...(envelope ? [{ name: 'selection', value: selection }] : []),
  ].map((p) => ({ name: p.name, label: PART_LABELS[p.name], value: round(p.value, 4) }));
  const raw = parts.reduce((sum, p) => sum + p.value, 0);
  const priceMilli = Math.round(Math.max(PRICE_MIN, Math.min(PRICE_MAX, raw)) * 1000);
  const edge = envelope ? round(fair + selection, 4) : fair;
  const quotable = closing ? priceMilli < edge * 1000 : priceMilli > edge * 1000;
  return { chance, fair, parts, price: priceMilli / 1000, priceMilli, quotable, maxSizeCents, method };
}
