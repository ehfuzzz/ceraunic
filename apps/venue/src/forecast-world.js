// House pricing, method G-1.0: close-in day contracts anywhere in the world priced from a NASA GEOS FP forecast
// run. Same interface as method F-1.0 (src/forecast.js, API.md "Internal interface: forecast method"), so the
// engine takes it through its `forecast` option. Pure and synchronous: the live layer (src/live/live.js) loads a
// cell's run (src/live/geos.js) before the engine is asked; nothing here touches the network.
//
// What it does. For HEAT, COLD, RAIN and WIND day windows of 1 to 7 days starting 1 to 9 days after today (UTC):
//   1. take the newest run on record for the cell that a maker could read now (run time + 12 h <= now, run at most
//      48 h old; src/live/geos.js `readable`);
//   2. read that run's POWER-style days that the window covers: max of the highs (HEAT), min of the lows (COLD),
//      sum of the rain (RAIN), max of the day's highest hourly wind (WIND);
//   3. feed four numbers to a logistic model fitted for the reading (tools/fit-world.mjs, rules in
//      tools/WORLD-FORECAST-RULES.md): statistic minus the line, share of window days covered, logit of the house's
//      own past-weather chance (method H-2.0, the live default), forecast lead in days (window start minus run day).
// A reading is served only when it passed the pre-registered marks (data/world-forecast/models.json lists what
// passed and up to which lead). `disagree` is the gap between the G-1.0 chance and the past-weather chance: a
// stand-in for the gap between two forecast products until a second forecast product exists. The engine turns it
// into the "Forecast doubt" margin through pricing.FORECAST_MARGIN.
//
// `required(query)` says whether the house must have a G-1.0 price before it sells a contract: the reading is
// served, the lead is inside the served range, and the newest run a maker could read by the clock covers a window
// day. When a required price cannot be made (the run is not loaded or failed), the engine refuses the sale; it does
// not fall back to the past-weather price.
//
// Fitting, the scores and the live price go through the same `windowForecast` and `featureRow`, so training and
// serving cannot drift apart.

import { fitLogit, predict, featureRow } from './logit.js';
import { getReading, windowStat, meetsLine } from './readings.js';
import { buildSample, cutTable, pickLines, idxOf } from './pricing.js';
import { samplesV2, chanceOfV2 } from './chance-v2.js';
import { cellFromId } from './cells.js';
import { addDays, isIsoDate, DAY_MS } from './util.js';
import { GEOS, readable, readableRuns, runTimeText, powerDayOffset } from './live/geos.js';

export const METHOD = 'G-1.0';
export const SOURCES = ['GEOS'];
export const WORLD = {
  maxLead: 9, // days from today to the window start
  maxWindowDays: 7,
  windowDays: [1, 2, 3, 5, 7], // fitting rows
  publishDays: 4, // a window's outcome is known (POWER, local days) this many days after its last day
  minTrainRows: 200,
  chanceMin: 0.01,
  chanceMax: 0.99,
};
export const COVERED = { HEAT: { field: 'tmax', how: 'max' }, COLD: { field: 'tmin', how: 'min' }, RAIN: { field: 'rain', how: 'sum' }, WIND: { field: 'wind', how: 'max' } };
export const READING_IDS = Object.keys(COVERED);

const HOUR_MS = 3600000;
const clip = (p) => Math.max(WORLD.chanceMin, Math.min(WORLD.chanceMax, p));
const round4 = (x) => Math.round(x * 1e4) / 1e4 + 0;
const dayMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const dayIndex = (iso) => Math.round(dayMs(iso) / DAY_MS);

// The local (POWER) days a run holds all 24 hours of, at a longitude. -> { first, last } in ms (UTC midnight of
// the local day's date); the run's hours are run time .. run time + GEOS.runHours.
export function runDayRange(runMs, lon, hours = GEOS.runHours) {
  const off = powerDayOffset(lon) * HOUR_MS;
  const runDay = Math.floor(runMs / DAY_MS) * DAY_MS;
  let first = runDay - DAY_MS;
  while (first - off < runMs) first += DAY_MS;
  let last = first;
  while (last + DAY_MS - off + 24 * HOUR_MS <= runMs + hours * HOUR_MS) last += DAY_MS;
  return { first, last };
}

// The forecast statistic of one window from a run's days ({ start, n, tmax, tmin, rain, wind }).
// -> { stat, cov } or null when the run covers no window day.
export function windowForecast(days, readingId, start, nDays) {
  const spec = COVERED[readingId];
  if (!days || !spec) return null;
  const first = Math.round((dayMs(start) - dayMs(days.start)) / DAY_MS);
  const values = days[spec.field];
  let seen = 0;
  let stat = spec.how === 'max' ? -Infinity : spec.how === 'min' ? Infinity : 0;
  for (let j = 0; j < nDays; j++) {
    const k = first + j;
    if (k < 0 || k >= days.n) continue;
    const v = values[k];
    if (!Number.isFinite(v)) continue;
    seen++;
    if (spec.how === 'max') stat = Math.max(stat, v);
    else if (spec.how === 'min') stat = Math.min(stat, v);
    else stat += v;
  }
  return seen ? { stat, cov: seen / nDays } : null;
}

// The house's live past-weather chance (H-2.0) on the table cut at simDate. Null when the sample is thin.
export function pastChance(table, reading, start, days, simDate, line) {
  const { sample } = samplesV2(table, simDate, reading, { start, days }, false);
  return chanceOfV2(sample, reading, line);
}

// ---------- the method ----------

// runFor(placeId) -> { runMs, runTime, days } of the newest run on record for the cell, or null.
// tableFor(placeId) -> the cell's daily table. models: data/world-forecast/models.json, parsed (null: nothing
// served). now: the clock in ms.
export function makeWorldForecast({ runFor, tableFor, models, now = Date.now }) {
  const served = models?.readings ?? {};
  const asOf = models?.asOf ?? '9999-12-31';

  // Whether method G-1.0 takes this contract at all (before any run is looked at).
  function scope({ placeId, readingId, line, start, days, simDate }) {
    const entry = served[readingId];
    if (!entry || !Number.isFinite(line) || !isIsoDate(start) || !isIsoDate(simDate) || simDate < asOf) return null;
    if (!Number.isInteger(days) || days < 1 || days > WORLD.maxWindowDays) return null;
    const cell = cellFromId(placeId);
    if (!cell) return null;
    const lead = dayIndex(start) - dayIndex(simDate);
    if (lead < 1 || lead > Math.min(WORLD.maxLead, entry.maxLead ?? WORLD.maxLead)) return null;
    return { entry, cell, lead };
  }

  // Must the house have a G-1.0 price before it sells this contract? True when the reading and lead are served and
  // the newest run readable by the clock (whether or not it is loaded) holds a window day.
  function required(query) {
    const s = scope(query ?? {});
    if (!s) return false;
    const [runMs] = readableRuns(now());
    if (runMs === undefined) return false;
    const { first, last } = runDayRange(runMs, s.cell.lon);
    const a = dayMs(query.start);
    const b = a + (query.days - 1) * DAY_MS;
    return a <= last && b >= first;
  }

  function detail(query) {
    const s = scope(query ?? {});
    if (!s) return null;
    const run = runFor(query.placeId);
    if (!run || !readable(run.runMs, now())) return null;
    const table = tableFor(query.placeId);
    const reading = getReading(query.readingId);
    if (!table || !reading) return null;
    const past = pastChance(table, reading, query.start, query.days, query.simDate, query.line);
    if (past === null) return null;
    const f = windowForecast(run.days, query.readingId, query.start, query.days);
    if (!f) return null;
    const runLead = Math.round((dayMs(query.start) - Math.floor(run.runMs / DAY_MS) * DAY_MS) / DAY_MS);
    const x = featureRow(f.stat, query.line, f.cov, past, runLead);
    const chance = clip(predict(s.entry.model, x));
    return { chance, past, stat: f.stat, cov: f.cov, runMs: run.runMs, runLead, x };
  }

  function forecastChance(query) {
    const d = detail(query);
    if (!d) return null;
    // gapFrom: `disagree` is measured against the past-weather chance, not between two forecast products.
    return { chance: round4(d.chance), method: METHOD, disagree: round4(Math.abs(d.chance - d.past)), runTime: runTimeText(d.runMs), coverage: round4(d.cov), sources: SOURCES, gapFrom: 'past-weather' };
  }

  return { forecastChance, forecastPlaces: () => [], required, detail, served: () => Object.keys(served) };
}

// ---------- fitting (tools/fit-world.mjs) ----------

// Every fitting row of the archive (rules section 6). cells: [{ id, lat, lon }]; runs: [{ runMs, cells: { id ->
// days } }]; tables: Map id -> POWER daily table.
// -> [{ placeId, readingId, simDate, start, days, end, lead, line, x, h, y }]
export function buildRows({ cells, runs, tables }) {
  const rows = [];
  for (const run of runs) {
    const simDate = new Date(Math.floor(run.runMs / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
    for (const cell of cells) {
      const table = tables.get(cell.id);
      const days = run.cells[cell.id];
      if (!table || !days) continue;
      const cut = cutTable(table, simDate);
      for (const readingId of READING_IDS) {
        const reading = getReading(readingId);
        for (const nDays of WORLD.windowDays) {
          for (let lead = 1; lead <= WORLD.maxLead; lead++) {
            const start = addDays(simDate, lead);
            const end = addDays(start, nDays - 1);
            const f = windowForecast(days, readingId, start, nDays);
            if (!f) continue;
            const value = windowStat(table, reading, idxOf(table, start), nDays);
            if (value === null) continue;
            const lines = pickLines(buildSample(cut, reading, { start, days: nDays }), reading);
            for (const { line } of lines) {
              const h = pastChance(table, reading, start, nDays, simDate, line);
              if (h === null) continue;
              rows.push({ placeId: cell.id, readingId, simDate, start, days: nDays, end, lead, line, x: featureRow(f.stat, line, f.cov, h, lead), h, y: meetsLine(reading, value, line) ? 1 : 0 });
            }
          }
        }
      }
    }
  }
  return rows;
}

// One model per reading with at least minRows rows. -> { HEAT: model, ... }
export function fitModels(rows, minRows = 1) {
  const out = {};
  for (const id of READING_IDS) {
    const mine = rows.filter((r) => r.readingId === id);
    if (mine.length < minRows || mine.length < 10) continue;
    const X = new Float64Array(mine.length * 4);
    mine.forEach((r, i) => X.set(r.x, i * 4));
    out[id] = fitLogit(X, mine.map((r) => r.y), 4);
  }
  return out;
}

// Rows with their G-1.0 chance `g` from modelsFor(readingId) (an object of models, or null: the row is left out).
export function scoreRows(rows, modelsFor) {
  const out = [];
  for (const r of rows) {
    const set = modelsFor(r.readingId);
    const model = set?.[r.readingId];
    if (!model) continue;
    out.push({ ...r, g: clip(predict(model, r.x)) });
  }
  return out;
}

// May a row train a model used on `date`? Only when its window's outcome was published by then (rules section 7).
export const knownBy = (row, date) => addDays(row.end, WORLD.publishDays) <= date;

// Walk-forward scores (rules section 8): for each run date D, models fitted on every row known by D, scored on the
// rows priced on D. A reading with fewer than minTrainRows training rows on D is not scored on D.
// -> { scored: rows with `g`, days: [{ date, trainRows }] }
export function walkForward(rows, minTrainRows = WORLD.minTrainRows) {
  const scored = [];
  const days = [];
  for (const date of [...new Set(rows.map((r) => r.simDate))].sort()) {
    const train = rows.filter((r) => knownBy(r, date));
    const models = fitModels(train, minTrainRows);
    if (!Object.keys(models).length) continue;
    days.push({ date, trainRows: train.length });
    scored.push(...scoreRows(rows.filter((r) => r.simDate === date), () => models));
  }
  return { scored, days };
}

// Mean squared error of chance `key` against the outcome; null for no rows.
export function brier(rows, key) {
  if (!rows.length) return null;
  let s = 0;
  for (const r of rows) s += (r[key] - r.y) ** 2;
  return s / rows.length;
}

// Ten bins of the G-1.0 chance: { bin: '0.0-0.1', n, chance (mean), rate (hit share) }.
export function reliability(rows, key = 'g') {
  const bins = Array.from({ length: 10 }, (_, i) => ({ bin: `${(i / 10).toFixed(1)}-${((i + 1) / 10).toFixed(1)}`, n: 0, sum: 0, hits: 0 }));
  for (const r of rows) {
    const b = bins[Math.min(9, Math.floor(r[key] * 10))];
    b.n++;
    b.sum += r[key];
    b.hits += r.y;
  }
  return bins.map((b) => ({ bin: b.bin, n: b.n, chance: b.n ? round4(b.sum / b.n) : null, rate: b.n ? round4(b.hits / b.n) : null }));
}
