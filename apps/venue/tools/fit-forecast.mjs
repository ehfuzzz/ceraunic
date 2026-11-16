// Rebuilds data/forecast/models.json from the full-history run files in the scratch folder. No network.
// node tools/fit-forecast.mjs       (first: python3 -I tools/export-forecast-runs.py full)
//
// One logistic model per forecast product (NBE, MEX) and reading (HEAT, COLD, RAIN), per walk-forward set.
// Fit rows: all forecast places; windows of 1, 3 and 7 days; leads 1, 2, 3, 5, 7, 10 days; three lines per window
// (near a 5%, 15% and 40% past-weather chance); only rows where the product's run covers a window day.
// The set for calendar year Y is fitted on windows that ended before (1 January of Y minus 14 days).
// Features come from src/forecast.js `features`, the call the live price makes, at simDate = window start - lead.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadData } from '../src/catalogue.js';
import { addDays } from '../src/util.js';
import { makeForecast, runFiles, fitLogit, dayIndex, PRODUCTS, FEATURES, METHOD, RUN_DELAY_HOURS, MAX_RUN_AGE_HOURS } from '../src/forecast.js';
import { testWindows, Column, memoryMb, dateOfDay, FULL_RUNS_DIR, OUT_DIR, LAPGOV, READING_IDS, WINDOW_DAYS, LEADS, TARGETS } from './forecast-rows.mjs';

const SET_YEARS = [2025, 2026];
const GAP_DAYS = 14;
const FIRST_WINDOW = '2020-07-01'; // before the first archived run of either product
const WIDTH = FEATURES.length;

if (fs.existsSync(LAPGOV)) execFileSync(LAPGOV, { stdio: 'inherit' }); // laptop governor: throws when the laptop is busy

const { cities, tables } = loadData();
const places = cities.filter((c) => c.forecast === true).map((c) => c.id);
const anyTable = tables.get(places[0]);
const lastDate = addDays(anyTable.start, anyTable.n - 1);
const lastFitEnd = dateOfDay(dayIndex(`${Math.max(...SET_YEARS)}-01-01`) - GAP_DAYS - 1);

// rows[product][reading] = { x (WIDTH per row), y, end (day index of the window's last day), places }
const rows = {};
for (const p of PRODUCTS) {
  rows[p] = {};
  for (const r of READING_IDS) rows[p][r] = { x: new Column(), y: new Column(), end: new Column(), start: new Column(), place: new Column() };
}

const readRuns = runFiles(FULL_RUNS_DIR);
places.forEach((placeId, placeNo) => {
  const table = tables.get(placeId);
  const runs = readRuns(placeId);
  if (!runs) throw new Error(`${placeId}: no full-history run file in ${FULL_RUNS_DIR}; run tools/export-forecast-runs.py full`);
  const fc = makeForecast({ places: [placeId], tables, runs: () => runs, models: null });
  let n = 0;
  for (const w of testWindows(table, FIRST_WINDOW, lastFitEnd < lastDate ? lastFitEnd : lastDate)) {
    for (const lead of LEADS) {
      const simDate = addDays(w.start, -lead);
      for (const l of w.lines) {
        const f = fc.features({ placeId, readingId: w.readingId, line: l.line, start: w.start, days: w.days, simDate });
        if (!f) continue;
        for (const p of PRODUCTS) {
          if (!f.products[p]) continue;
          const store = rows[p][w.readingId];
          store.x.push(...f.products[p].x);
          store.y.push(l.hit);
          store.end.push(w.startDay + w.days - 1);
          store.start.push(w.startDay);
          store.place.push(placeNo);
          n++;
        }
      }
    }
  }
  console.log(`${placeId}: ${n} rows, ${memoryMb()} MB`);
});

const sets = {};
for (const year of SET_YEARS) {
  const limit = dayIndex(`${year}-01-01`) - GAP_DAYS; // a fit window's last day is before this day
  const models = {};
  for (const p of PRODUCTS) {
    models[p] = {};
    for (const r of READING_IDS) {
      const s = rows[p][r];
      const x = [];
      const y = [];
      let first = Infinity;
      let last = -Infinity;
      const seen = new Set();
      for (let i = 0; i < s.y.length; i++) {
        if (s.end.data[i] >= limit) continue;
        for (let j = 0; j < WIDTH; j++) x.push(s.x.data[i * WIDTH + j]);
        y.push(s.y.data[i]);
        first = Math.min(first, s.start.data[i]);
        last = Math.max(last, s.end.data[i]);
        seen.add(s.place.data[i]);
      }
      const fit = fitLogit(Float64Array.from(x), Float64Array.from(y), WIDTH);
      const r6 = (v) => Number(v.toPrecision(8));
      models[p][r] = { mu: fit.mu.map(r6), sd: fit.sd.map(r6), b: fit.b.map(r6), n: fit.n, rate: r6(fit.rate), places: seen.size, firstWindowStart: dateOfDay(first), lastWindowEnd: dateOfDay(last) };
      console.log(`set ${year} ${p} ${r}: ${fit.n} rows, YES rate ${fit.rate.toFixed(4)}, weights ${fit.b.map((v) => v.toFixed(3)).join(' ')}, windows ${dateOfDay(first)}..${dateOfDay(last)}`);
    }
  }
  sets[year] = { fitWindowsEndBefore: dateOfDay(limit), models };
}

const doc = {
  method: METHOD,
  note: 'Logistic models for the forecast method (src/forecast.js). Simulated research output, prototype only. Rebuilt by tools/fit-forecast.mjs.',
  features: FEATURES,
  model: 'chance = 1 / (1 + exp(-(b[0] + sum_i b[i+1] * (x[i] - mu[i]) / sd[i])))',
  fit: { places, windowDays: WINDOW_DAYS, leads: LEADS, lineTargetsPercent: TARGETS, runDelayHours: RUN_DELAY_HOURS, maxRunAgeHours: MAX_RUN_AGE_HOURS, gapDays: GAP_DAYS, weatherTablesEnd: lastDate },
  sets,
};
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(`${OUT_DIR}models.json`, `${JSON.stringify(doc, null, 1)}\n`);
console.log(`wrote ${OUT_DIR}models.json, peak ${memoryMb()} MB`);
