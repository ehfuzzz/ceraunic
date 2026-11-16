// House pricing, methods H-2.0 (daily tables) and HH-2.0 (hourly tables): past weather only, like H-1.0, with a
// longer pool that leans on recent years, a warming shift for temperature levels, and an envelope against a buyer
// who picks contracts with a second past-weather estimate. Fixed in ROUND3.md (Job P) and in addendum 1 of
// tools/BACKTEST-RULES.md before any result was seen.
//
// No look-ahead: as in pricing.js and hourly.js, every function here is given a table cut at the simulated date and
// reads nothing at or past `table.n`.
//
// Chance rule:
// - Pool: daily, the latest 20 earlier years in which the same calendar window had fully ended before the cut;
//   hourly, every such year. The window slides as in H-1.0 (21 days each way daily, 15 hourly).
// - Each sample weighs 0.5 ^ ((target year - sample year) / 7). Chance = weighted share that meets the line.
// - HEAT and COLD only: each sample value is moved to the target year's climate, value + s x (target year - sample
//   year), s = 0.75 x Theil-Sen slope of the yearly three-month mean of the field, capped at 0.08 C a year either
//   way, 0 with fewer than 15 yearly means.
// Envelope: a broad estimate (every earlier year, window slid 30 days each way, unweighted, unshifted). The house
// prices YES from the higher of the two chances and NO from the lower; housePrice shows the gap as `selection`.

import { dateToIdx } from '../../demo-cleared/engine.js';
import { windowStat } from './readings.js';
import { SHIFT_DAYS, chanceOf, cutTable } from './pricing.js';
import { HH_SHIFT_DAYS, HOUR_MS, cutHourly, hourlyStat } from './hourly.js';

export const H2_METHOD = 'H-2.0';
export const HH2_METHOD = 'HH-2.0';
export const V2 = {
  poolYears: 20, // daily tables; hourly tables use every earlier year
  halfLifeYears: 7,
  trendYears: 30,
  trendMinYears: 15,
  trendShrink: 0.75,
  trendCap: 0.08, // C a year
  broadShiftDays: 30,
};
const TREND_READINGS = new Set(['HEAT', 'COLD']);
const MIN_SAMPLE = 30;
const MIN_YEARS = 5;

const round = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp + 0;

export const yearWeight = (targetYear, sampleYear) => 0.5 ** ((targetYear - sampleYear) / V2.halfLifeYears);

// Median of the slopes between every pair of points [[x, y], ...]; null with no pair.
export function theilSen(points) {
  const slopes = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (points[j][0] !== points[i][0]) slopes.push((points[j][1] - points[i][1]) / (points[j][0] - points[i][0]));
    }
  }
  if (!slopes.length) return null;
  slopes.sort((a, b) => a - b);
  const mid = slopes.length >> 1;
  return slopes.length % 2 ? slopes[mid] : (slopes[mid - 1] + slopes[mid]) / 2;
}

// The yearly shift s from yearly means [{ year, mean }]: shrunk, capped, 0 when there are too few years.
export function trendSlope(yearMeans) {
  if (yearMeans.length < V2.trendMinYears) return 0;
  const slope = theilSen(yearMeans.map((m) => [m.year, m.mean])) ?? 0;
  return Math.max(-V2.trendCap, Math.min(V2.trendCap, V2.trendShrink * slope));
}

// Yearly means of a column over three whole calendar months centred on `month`, latest years first, at most
// trendYears of them. indexOf(year, monthIndex) -> the table index of the first value of that month (monthIndex may
// run under 0 or over 11). A year is used when its block lies inside the cut table and at least 90% is present.
function yearMeans(cut, column, indexOf, month, fromYear, firstYear) {
  const out = [];
  for (let year = fromYear; year >= firstYear && out.length < V2.trendYears; year--) {
    const from = indexOf(year, month - 2);
    const to = indexOf(year, month + 1);
    if (from < 0 || to > cut.n) continue;
    let total = 0;
    let present = 0;
    for (let i = from; i < to; i++) {
      if (Number.isFinite(column[i])) {
        total += column[i];
        present++;
      }
    }
    if ((to - from - present) * 10 > to - from) continue;
    out.push({ year, mean: total / present });
  }
  return out;
}

// Samples of one window: the pool years from winYear back, each slid `shift` units each way.
function collect({ winYear, firstYear, maxYears, baseOf, fits, statAt, shift, step, stride }) {
  const values = [];
  const sampleYears = [];
  let years = 0;
  for (let year = winYear; year >= firstYear && years < maxYears; year--) {
    const base = baseOf(year);
    if (!fits(base)) continue; // this year's window had not ended before the cut
    let found = false;
    for (let s = -shift; s <= shift; s += step) {
      const start = base + s * stride;
      if (!fits(start)) continue;
      const value = statAt(start);
      if (value === null) continue;
      values.push(value);
      sampleYears.push(year);
      found = true;
    }
    if (found) years++;
  }
  return { values, sampleYears, years };
}

// Plain loops: this runs for every open contract on every clock day. Same arithmetic as round(value, 6) and
// yearWeight, one weight per sample year.
function weighted({ values, sampleYears, years }, winYear, slope) {
  const n = values.length;
  const shifted = new Float64Array(n);
  const weights = new Float64Array(n);
  let year = NaN;
  let weight = 0;
  for (let i = 0; i < n; i++) {
    if (sampleYears[i] !== year) {
      year = sampleYears[i];
      weight = yearWeight(winYear, year);
    }
    shifted[i] = Math.round((values[i] + slope * (winYear - year)) * 1e6) / 1e6 + 0;
    weights[i] = weight;
  }
  return { values: shifted, weights, years, slope };
}

const dailyParts = (cut, reading, win) => {
  const [winYear, month, day] = win.start.split('-').map(Number);
  return {
    winYear, month, firstYear: Number(cut.start.slice(0, 4)),
    baseOf: (year) => dateToIdx(cut, year, month, day),
    fits: (start) => start >= 0 && start + win.days <= cut.n,
    statAt: (start) => windowStat(cut, reading, start, win.days),
    step: win.days > 100 ? 7 : 1, stride: 1,
  };
};

const hourlyParts = (cut, spec, span) => {
  const [winYear, month, day] = span.start.split('-').map(Number);
  return {
    winYear, month, firstYear: new Date(cut.startMs).getUTCFullYear(),
    baseOf: (year) => Math.round((Date.UTC(year, month - 1, day, span.startHour) - cut.startMs) / HOUR_MS),
    fits: (start) => start >= 0 && start + span.hours <= cut.n,
    statAt: (start) => hourlyStat(cut, spec, start, span.hours),
    step: 1, stride: 24,
  };
};

// H-2.0 sample of a day window on a cut daily table: { values (shifted, not sorted), weights, years, slope }.
export function buildSampleV2(cut, reading, win) {
  const p = dailyParts(cut, reading, win);
  const slope = TREND_READINGS.has(reading.id)
    ? trendSlope(yearMeans(cut, cut[reading.field], (year, m) => dateToIdx(cut, year, m + 1, 1), p.month, p.winYear, p.firstYear))
    : 0;
  return weighted(collect({ ...p, maxYears: V2.poolYears, shift: SHIFT_DAYS }), p.winYear, slope);
}

// HH-2.0 sample on a cut hourly table. span is { start, startHour, hours }.
export function buildHourlySampleV2(cut, reading, span) {
  const p = hourlyParts(cut, reading.hourly, span);
  const slope = TREND_READINGS.has(reading.id)
    ? trendSlope(yearMeans(cut, cut[reading.hourly.field], (year, m) => Math.round((Date.UTC(year, m, 1) - cut.startMs) / HOUR_MS), p.month, p.winYear, p.firstYear))
    : 0;
  return weighted(collect({ ...p, maxYears: Infinity, shift: HH_SHIFT_DAYS }), p.winYear, slope);
}

// The broad estimate's sample, in the shape pricing.chanceOf takes: { values (sorted), years }.
const broadOf = (parts) => {
  const { values, years } = collect({ ...parts, maxYears: Infinity, shift: V2.broadShiftDays });
  return { values: Float64Array.from(values).sort(), years };
};
export const buildBroad = (cut, reading, win) => broadOf(dailyParts(cut, reading, win));
export const buildHourlyBroad = (cut, reading, span) => broadOf(hourlyParts(cut, reading.hourly, span));

// Chance of YES for a line, 4 decimals: the weighted share of samples that meet it. Null when the sample is thin.
export function chanceOfV2(sample, reading, line) {
  const n = sample.values.length;
  if (n < MIN_SAMPLE || sample.years < MIN_YEARS) return null;
  let hit = 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    total += sample.weights[i];
    if (reading.op === '>=' ? sample.values[i] >= line : sample.values[i] <= line) hit += sample.weights[i];
  }
  return round(hit / total, 4);
}

// What housePrice needs for one line: { chance, high, low, broad, years, slope }, or null when there is no chance.
// high and low are the envelope: the H-2.0 chance and the broad chance (the H-2.0 chance alone when the broad
// sample is too thin to give one).
export function basisOfV2({ sample, broad }, reading, line) {
  const chance = chanceOfV2(sample, reading, line);
  if (chance === null) return null;
  const wide = chanceOf(broad, reading, line);
  return { chance, high: Math.max(chance, wide ?? chance), low: Math.min(chance, wide ?? chance), broad: wide, years: sample.years, slope: sample.slope };
}

// Both samples of one window, kept per table for one simulated date at a time (as the catalogue keeps H-1.0's).
// `span` is the window for a daily table ({ start, days }) and hourSpan(window) for an hourly one.
const cache = new WeakMap();
export function samplesV2(table, simDate, reading, span, hourly) {
  let entry = cache.get(table);
  if (!entry || entry.simDate !== simDate) {
    entry = { simDate, cut: hourly ? cutHourly(table, simDate) : cutTable(table, simDate), samples: new Map() };
    cache.set(table, entry);
  }
  const key = hourly ? `${reading.id}|${span.start}|${span.startHour}|${span.hours}` : `${reading.id}|${span.start}|${span.days}`;
  if (!entry.samples.has(key)) {
    // The broad sample (every earlier year, 30 days each way) is the costly one and only a price needs it, so it
    // is built on first use: marking a position reads the chance alone.
    const { cut } = entry;
    let broad;
    entry.samples.set(key, {
      sample: hourly ? buildHourlySampleV2(cut, reading, span) : buildSampleV2(cut, reading, span),
      get broad() {
        broad ??= hourly ? buildHourlyBroad(cut, reading, span) : buildBroad(cut, reading, span);
        return broad;
      },
    });
  }
  return entry.samples.get(key);
}
