// House pricing, method F: close-in US contracts priced from public station forecast guidance.
// Interface: API.md, "Internal interface: forecast method". Prototype only (data/forecast/SOURCES.md).
//
// What it does. For HEAT, COLD and RAIN in a place that has a forecast station, a window of 1 to 7 days starting
// 1 to 10 days after the clock:
//   1. take, for each forecast product (NBE = national blend, MEX = extended station guidance), the latest run
//      issued at least RUN_DELAY_HOURS (6) and at most MAX_RUN_AGE_HOURS (48) before 00:00Z of the simulated date;
//   2. read that run's values for the window days it covers: max of the highs (HEAT), min of the lows (COLD),
//      sum of the rain (RAIN);
//   3. feed four numbers to a logistic model fitted for that product and reading: statistic minus the line, share
//      of window days covered, logit of the venue's own past-weather chance, lead in days;
//   4. serve the NBE model's chance when an NBE run covers a window day, else the MEX model's. `disagree` is the
//      gap between the two products' chances.
// Models are fitted walk-forward by tools/fit-forecast.mjs: the set for calendar year Y saw only windows that ended
// before (1 January of Y minus 14 days). A price on simulated date S uses the set for the year of S.
//
// No look-ahead: a run is read only if run time + 6 h <= 00:00Z of simDate; the past-weather chance comes from the
// table cut at simDate (pricing.cutTable), the same call the venue's method H makes.
//
// Fitting, the evidence run and the tests go through the same `features` and `detail` functions as the live price
// (makeForecast with other run files), so training and serving cannot drift apart.

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadData } from './catalogue.js';
import { getReading } from './readings.js';
import { buildSample, chanceOf, cutTable } from './pricing.js';
import { DAY_MS, isIsoDate } from './util.js';
import { featureRow, predict, fitLogit } from './logit.js';

export const METHOD = 'F-1.0';
export const PRODUCTS = ['NBE', 'MEX']; // served in this order: the first product that covers a window day
export const MAX_LEAD_DAYS = 10;
export const MAX_WINDOW_DAYS = 7;
export const RUN_DELAY_HOURS = 6;
export const MAX_RUN_AGE_HOURS = 48; // an older run is not read: the archive has gaps, and a stale run is not what the models were fitted on
export const CHANCE_MIN = 0.01;
export const CHANCE_MAX = 0.99;
export const FEATURES = ['forecast statistic minus line', 'share of window days covered', 'logit of past-weather chance', 'lead days'];
// Which forecast column a reading uses, and how a window's days become one number.
export const COVERED = { HEAT: { column: 'H', how: 'max' }, COLD: { column: 'L', how: 'min' }, RAIN: { column: 'R', how: 'sum' } };

const EPOCH_MS = Date.UTC(2000, 0, 1);
const DATA_DIR = fileURLToPath(new URL('../data/forecast/', import.meta.url));

// Days since 2000-01-01 for an ISO date.
export const dayIndex = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - EPOCH_MS) / DAY_MS);
export const runTimeText = (runH) => `${new Date(EPOCH_MS + runH * 3600000).toISOString().slice(0, 13)}:00Z`;

// ---------- runs ----------

// A run file (tools/export-forecast-runs.py) -> { NBE: { K, runH, H, L, R }, MEX: ... } with typed arrays in
// degrees C and mm, NaN where a run says nothing.
export function decodeRuns(doc) {
  const out = {};
  for (const name of PRODUCTS) {
    const p = doc?.products?.[name];
    if (!p) continue;
    const column = (list) => Float32Array.from(list, (v) => (v === null ? NaN : v / 10));
    out[name] = { K: p.K, runH: Float64Array.from(p.runH), H: column(p.H), L: column(p.L), R: column(p.R) };
  }
  return out;
}

// Index of the latest run usable at `cutoffH` (hours since the epoch): run time + delay <= cutoff. -1 when none.
export function latestRun(product, cutoffH) {
  const { runH } = product;
  let lo = 0;
  let hi = runH.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (runH[mid] + RUN_DELAY_HOURS <= cutoffH) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

// The forecast statistic of one window from one product's latest usable run.
// -> { stat, cov, runH } or null when there is no usable run, it is older than MAX_RUN_AGE_HOURS, or it covers no
// window day.
// Value k of a run is the forecast for (the run's UTC day + k).
export function windowForecast(product, readingId, startDay, days, cutoffH) {
  const spec = COVERED[readingId];
  if (!product || !spec) return null;
  const r = latestRun(product, cutoffH);
  if (r < 0 || cutoffH - product.runH[r] > MAX_RUN_AGE_HOURS) return null;
  const values = product[spec.column];
  const first = startDay - Math.floor(product.runH[r] / 24);
  let seen = 0;
  let stat = spec.how === 'max' ? -Infinity : spec.how === 'min' ? Infinity : 0;
  for (let j = 0; j < days; j++) {
    const k = first + j;
    if (k < 0 || k >= product.K) continue;
    const v = values[r * product.K + k];
    if (Number.isNaN(v)) continue;
    seen++;
    if (spec.how === 'max') stat = Math.max(stat, v);
    else if (spec.how === 'min') stat = Math.min(stat, v);
    else stat += v;
  }
  return seen ? { stat, cov: seen / days, runH: product.runH[r] } : null;
}

// ---------- model ----------

// The model's input row, prediction and fit live in src/logit.js (shared with method G-1.0).
export { featureRow, predict, fitLogit };

// ---------- the method ----------

// places: [placeId] with a forecast station. tables: get(placeId) -> daily table. runs: (placeId) -> decoded runs
// (decodeRuns) or null. models: the parsed models.json, or null (then only `features` works).
export function makeForecast({ places, tables, runs, models }) {
  const covered = new Set(places);
  let memo = { key: '', sample: null };

  // The venue's past-weather sample for a window on a simulated date (method H's own calls).
  function sampleFor(placeId, reading, start, days, simDate) {
    const key = `${placeId}|${reading.id}|${start}|${days}|${simDate}`;
    if (memo.key !== key) memo = { key, sample: buildSample(cutTable(tables.get(placeId), simDate), reading, { start, days }) };
    return memo.sample;
  }

  // Everything the models are fed for one contract on one simulated date, or null when the contract is not covered.
  // -> { reading, leadDays, pastChance, years, products: { NBE: { x, cov, runH } | undefined, MEX: ... } }
  function features({ placeId, readingId, line, start, days, simDate }) {
    if (!covered.has(placeId) || !COVERED[readingId] || !Number.isFinite(line)) return null;
    if (!isIsoDate(start) || !isIsoDate(simDate) || !Number.isInteger(days) || days < 1 || days > MAX_WINDOW_DAYS) return null;
    const startDay = dayIndex(start);
    const simDay = dayIndex(simDate);
    const leadDays = startDay - simDay;
    if (leadDays < 1 || leadDays > MAX_LEAD_DAYS) return null;
    const table = tables.get(placeId);
    const placeRuns = runs(placeId);
    const reading = getReading(readingId);
    if (!table || !placeRuns || !reading) return null;
    const sample = sampleFor(placeId, reading, start, days, simDate);
    const pastChance = chanceOf(sample, reading, line);
    if (pastChance === null) return null;
    const products = {};
    let any = false;
    for (const name of PRODUCTS) {
      const f = windowForecast(placeRuns[name], readingId, startDay, days, simDay * 24);
      if (!f) continue;
      products[name] = { x: featureRow(f.stat, line, f.cov, pastChance, leadDays), cov: f.cov, runH: f.runH };
      any = true;
    }
    return any ? { reading, leadDays, pastChance, years: sample.years, products } : null;
  }

  // features plus each product's model chance (unclipped) and the served answer.
  // -> { ...features, chances: { NBE?, MEX? }, served: { chance, disagree, product, runTime, coverage, sources } } or null
  function detail(query) {
    const set = models?.sets?.[String(query.simDate ?? '').slice(0, 4)];
    if (!set) return null;
    const f = features(query);
    if (!f) return null;
    const chances = {};
    for (const name of PRODUCTS) {
      const model = set.models?.[name]?.[query.readingId];
      if (f.products[name] && model) chances[name] = predict(model, f.products[name].x);
    }
    const product = PRODUCTS.find((name) => chances[name] !== undefined);
    if (!product) return null;
    const clip = (p) => Math.max(CHANCE_MIN, Math.min(CHANCE_MAX, p));
    const sources = PRODUCTS.filter((name) => chances[name] !== undefined);
    const disagree = sources.length === 2 ? Math.abs(clip(chances.NBE) - clip(chances.MEX)) : 0;
    const used = f.products[product];
    return { ...f, chances, served: { chance: clip(chances[product]), disagree, product, runTime: runTimeText(used.runH), coverage: used.cov, sources } };
  }

  function forecastChance(query) {
    const d = detail(query ?? {});
    if (!d) return null;
    const round4 = (x) => Math.round(x * 1e4) / 1e4;
    const { chance, disagree, runTime, coverage, sources } = d.served;
    return { chance: round4(chance), method: METHOD, disagree: round4(disagree), runTime, coverage: round4(coverage), sources };
  }

  return { forecastPlaces: () => [...covered], forecastChance, features, detail };
}

// ---------- the venue's own instance: data/places.json, data/forecast/*.json ----------

// A lazy reader of run files in one folder: (placeId) -> decoded runs or null. One parse per place.
export function runFiles(dir) {
  const cache = new Map();
  return (placeId) => {
    if (!cache.has(placeId)) {
      const file = `${dir}${placeId}.json`;
      cache.set(placeId, /^[\w-]+$/.test(placeId) && existsSync(file) ? decodeRuns(JSON.parse(readFileSync(file, 'utf8'))) : null);
    }
    return cache.get(placeId);
  };
}

export function loadModels(file = `${DATA_DIR}models.json`) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

let own = null;
function ownForecast() {
  if (!own) {
    const { cities, tables } = loadData();
    const places = cities.filter((c) => c?.forecast === true && tables.has(c.id) && existsSync(`${DATA_DIR}${c.id}.json`)).map((c) => c.id);
    own = makeForecast({ places, tables, runs: runFiles(DATA_DIR), models: loadModels() });
  }
  return own;
}

// -> [placeId] that have forecast data
export const forecastPlaces = () => ownForecast().forecastPlaces();

// -> null when not covered (place, reading, lead under 1 or over 10 days, window over 7 days, no usable run that
//    covers a window day, no model set for the year of simDate, too little past weather)
// -> { chance, method: "F-1.0", disagree, runTime, coverage, sources }
export const forecastChance = (query) => ownForecast().forecastChance(query);
