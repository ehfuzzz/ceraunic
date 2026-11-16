import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeVenue, ask, someLine, COLUMNS } from '../test-kit/kit.mjs';
import { createServer } from '../server.js';
import { loadData } from '../src/catalogue.js';
import { defaultForecast } from '../src/forecast-hook.js';
import { idxOf } from '../src/pricing.js';
import {
  forecastChance, forecastPlaces, makeForecast, runFiles, loadModels, fitLogit, predict, dayIndex,
  METHOD, PRODUCTS, RUN_DELAY_HOURS, MAX_RUN_AGE_HOURS,
} from '../src/forecast.js';

// The real method (src/forecast.js) on the shipped data. test/forecast.test.mjs covers the venue's side with a stand-in.

const DIR = fileURLToPath(new URL('../data/forecast/', import.meta.url));
const SIM = '2025-11-10'; // the venue's seed date
const base = { placeId: 'chicago', readingId: 'HEAT', line: 10, start: '2025-11-13', days: 3, simDate: SIM };

test('forecast method: interface contract, shape and the null cases', () => {
  const places = forecastPlaces();
  assert.equal(places.length, 20);
  for (const id of ['newyork', 'miami', 'chicago', 'saltlakecity']) assert.ok(places.includes(id), id);
  assert.ok(!places.includes('london'));

  for (const readingId of ['HEAT', 'COLD', 'RAIN']) {
    for (const [start, days] of [['2025-11-11', 1], ['2025-11-13', 3], ['2025-11-15', 7]]) {
      const r = forecastChance({ ...base, readingId, start, days, line: readingId === 'RAIN' ? 5 : 8 });
      assert.ok(r, `${readingId} ${start} ${days}`);
      assert.deepEqual(Object.keys(r).sort(), ['chance', 'coverage', 'disagree', 'method', 'runTime', 'sources']);
      assert.equal(r.method, METHOD);
      assert.match(r.method, /^F-1\.\d+$/);
      assert.ok(r.chance >= 0.01 && r.chance <= 0.99, `chance ${r.chance}`);
      assert.ok(r.disagree >= 0 && r.disagree <= 1);
      assert.ok(r.coverage > 0 && r.coverage <= 1);
      assert.match(r.runTime, /^2025-11-0[89]T\d\d:00Z$/);
      assert.ok(r.sources.length >= 1 && r.sources.every((s) => PRODUCTS.includes(s)));
      if (r.sources.length === 1) assert.equal(r.disagree, 0);
    }
  }
  // A hotter line is less likely, a colder line more likely (the weight on "statistic minus line" has the right sign).
  assert.ok(forecastChance({ ...base, line: 30 }).chance < forecastChance({ ...base, line: -5 }).chance);
  assert.ok(forecastChance({ ...base, readingId: 'COLD', line: -20 }).chance < forecastChance({ ...base, readingId: 'COLD', line: 15 }).chance);

  const nulls = {
    'another reading': { readingId: 'SNOW' }, 'a velocity reading': { readingId: 'HEAT-JUMP' }, 'the engine id, not the market code': { readingId: 'heat' },
    'a place with no forecast station': { placeId: 'london' }, 'an unknown place': { placeId: 'atlantis' },
    'lead 11': { start: '2025-11-21', days: 1 }, 'lead 14': { start: '2025-11-24' }, 'lead 0': { start: SIM }, 'a window already started': { start: '2025-11-08' },
    'a window of 8 days': { days: 8 }, 'a window of 0 days': { days: 0 }, 'no line': { line: undefined },
    'a year with no model set': { simDate: '2024-11-10', start: '2024-11-13' }, 'a date after the shipped runs': { simDate: '2026-11-20', start: '2026-11-22' },
    'a bad date': { start: 'soon' },
  };
  for (const [name, change] of Object.entries(nulls)) assert.equal(forecastChance({ ...base, ...change }), null, name);
  assert.equal(forecastChance(), null);
  // Heat and rain guidance stops short of a 10-day lead from the run usable at midnight; only the low reaches it.
  assert.equal(forecastChance({ ...base, start: '2025-11-20', days: 1 }), null);
  assert.ok(forecastChance({ ...base, readingId: 'COLD', line: 0, start: '2025-11-20', days: 1 }));
});

// Queries spread over readings, leads and window lengths for the look-ahead tests.
function queries(placeId, simDate) {
  const list = [];
  for (const readingId of ['HEAT', 'COLD', 'RAIN']) {
    for (const lead of [1, 2, 4, 7, 9, 10]) {
      for (const days of [1, 3, 7]) {
        const start = new Date(Date.parse(`${simDate}T00:00:00Z`) + lead * 86400000).toISOString().slice(0, 10);
        for (const line of readingId === 'RAIN' ? [2, 15] : [0, 12, 24]) list.push({ placeId, readingId, line, start, days, simDate });
      }
    }
  }
  return list;
}

const cloneRuns = (runs) => Object.fromEntries(Object.entries(runs).map(([name, p]) => [name, { K: p.K, runH: Float64Array.from(p.runH), H: Float32Array.from(p.H), L: Float32Array.from(p.L), R: Float32Array.from(p.R) }]));

// A copy of one product with a made-up run added at `runH`: 60 C highs, -60 C lows and 300 mm of rain on every day.
function plant(product, runH) {
  const at = product.runH.findIndex((h) => h > runH);
  const i = at < 0 ? product.runH.length : at;
  const grow = (column, value) => Float32Array.from([...column.subarray(0, i * product.K), ...new Array(product.K).fill(value), ...column.subarray(i * product.K)]);
  return { K: product.K, runH: Float64Array.from([...product.runH.subarray(0, i), runH, ...product.runH.subarray(i)]), H: grow(product.H, 60), L: grow(product.L, -60), R: grow(product.R, 300) };
}

test('no look-ahead: later runs and later weather change nothing; a planted late run changes nothing', () => {
  const { tables } = loadData();
  const models = loadModels();
  const read = runFiles(DIR);
  // The last date is after the blend's run hours changed (May 2026: 00Z and 12Z in place of 01Z and 13Z).
  for (const [placeId, simDate] of [['chicago', '2025-11-10'], ['miami', '2026-02-17'], ['seattle', '2026-07-04']]) {
    const real = read(placeId);
    const cutoffH = dayIndex(simDate) * 24;
    const table = tables.get(placeId);
    const method = (runs, tbl = table) => makeForecast({ places: [placeId], tables: { get: () => tbl }, runs: () => runs, models });
    const asked = queries(placeId, simDate);
    const truth = asked.map((q) => method(real).forecastChance(q));
    assert.ok(truth.filter(Boolean).length > asked.length / 3, `${placeId}: too few priced contracts to test`);
    assert.ok(truth.some((r) => r === null));

    // 1. Delete the future: every run issued less than 6 hours before midnight of simDate or later, and every table
    // value dated on or after simDate.
    const blindRuns = {};
    let deleted = 0;
    for (const [name, p] of Object.entries(real)) {
      const n = p.runH.findIndex((h) => h + RUN_DELAY_HOURS > cutoffH);
      const keep = n < 0 ? p.runH.length : n;
      deleted += p.runH.length - keep;
      blindRuns[name] = { K: p.K, runH: p.runH.slice(0, keep), H: p.H.slice(0, keep * p.K), L: p.L.slice(0, keep * p.K), R: p.R.slice(0, keep * p.K) };
    }
    assert.ok(deleted > 100, `${placeId}: nothing to delete`);
    const blindTable = { ...table };
    for (const key of COLUMNS) {
      blindTable[key] = [...table[key]];
      for (let i = idxOf(table, simDate); i < blindTable[key].length; i++) blindTable[key][i] = null;
    }
    assert.deepEqual(asked.map((q) => method(blindRuns, blindTable).forecastChance(q)), truth, `${placeId}: deleting the future changed a chance`);

    // 2. Planted leaks: a wild run stamped after the cut-off (5 hours before midnight, at midnight, a day later).
    for (const late of [cutoffH - RUN_DELAY_HOURS + 1, cutoffH, cutoffH + 24]) {
      const leaky = cloneRuns(real);
      for (const name of Object.keys(leaky)) leaky[name] = plant(leaky[name], late);
      assert.deepEqual(asked.map((q) => method(leaky).forecastChance(q)), truth, `${placeId}: a run stamped ${cutoffH - late} h before the clock leaked`);
    }
    // The same wild run stamped exactly at the cut-off IS read, so the check above can fail.
    const allowed = cloneRuns(real);
    for (const name of Object.keys(allowed)) allowed[name] = plant(allowed[name], cutoffH - RUN_DELAY_HOURS);
    const moved = asked.map((q) => method(allowed).forecastChance(q));
    assert.notDeepEqual(moved, truth);
    const hot = moved[asked.findIndex((q) => q.readingId === 'HEAT' && q.line === 24 && q.days === 1 && truth[asked.indexOf(q)])];
    assert.ok(hot.chance > 0.9, `a 60 C forecast should make 24 C near certain, got ${hot.chance}`);

    // 3. A run older than MAX_RUN_AGE_HOURS is not read at all.
    const stale = {};
    for (const [name, p] of Object.entries(real)) {
      const keep = p.runH.findIndex((h) => h >= cutoffH - MAX_RUN_AGE_HOURS);
      stale[name] = { K: p.K, runH: p.runH.slice(0, keep), H: p.H.slice(0, keep * p.K), L: p.L.slice(0, keep * p.K), R: p.R.slice(0, keep * p.K) };
    }
    assert.ok(asked.every((q) => method(stale).forecastChance(q) === null));
  }
});

test('the real venue prices a close-in US heat contract from the forecast, and nothing else', () => {
  const forecast = defaultForecast();
  assert.equal(typeof forecast?.forecastChance, 'function', 'src/forecast.js did not load through the hook');
  const { venue } = makeVenue({ forecast });
  const part = (q, name) => q.parts.find((p) => p.name === name);
  const window = { start: '2025-11-13', days: 3 };
  const leg = { account: 'amy', market: 'HEAT', place: 'CHI', window, line: someLine(venue, 'HEAT', 'CHI', window), size: 300 };

  const request = ask(venue, leg);
  const house = request.quotes.find((q) => q.maker === 'house');
  const direct = forecastChance({ placeId: 'chicago', readingId: 'HEAT', line: leg.line, start: window.start, days: 3, simDate: venue.simDate });
  assert.ok(house.method.startsWith('F-'), house.method);
  assert.equal(house.tier, 'B');
  assert.equal(request.expiresIn, 120);
  assert.ok(part(house, 'forecast'), 'no forecast part');
  assert.equal(part(house, 'forecast').value, Math.round(Math.min(0.1, 0.5 * direct.disagree) * 1e4) / 1e4);
  assert.equal(part(house, 'fair').value, direct.chance);
  assert.equal(part(house, 'tier').value, 0.03);
  const shown = venue.price('HEAT', { place: 'CHI', line: leg.line, ...window });
  assert.deepEqual([shown.chance, shown.method, shown.tier], [direct.chance, METHOD, 'B']);
  assert.match(shown.tierReason, /forecast/);
  // A one-day preset, and cold and rain, are forecast-priced too.
  for (const [market, place, w] of [['HEAT', 'NYC', '20251112'], ['COLD', 'DEN', '20251114'], ['RAIN', 'SEA', { start: '2025-11-12', days: 5 }]]) {
    const q = ask(venue, { account: 'amy', market, place, window: w, line: someLine(venue, market, place, w), size: 300 }).quotes.find((x) => x.maker === 'house');
    assert.deepEqual([q.method, q.tier], [METHOD, 'B'], `${market} ${place}`);
  }

  // Not fired: a place outside the US, a reading the forecast does not cover, a lead of 14 days.
  const not = [{ ...leg, place: 'LON' }, { ...leg, place: 'TYO' }, { ...leg, market: 'WIND' }, { ...leg, market: 'HEAT-JUMP' }, { ...leg, window: { start: '2025-11-24', days: 3 } }];
  for (const other of not) {
    const line = someLine(venue, other.market, other.place, other.window);
    const q = ask(venue, { ...other, line }).quotes.find((x) => x.maker === 'house');
    assert.deepEqual([q.method, part(q, 'forecast').value], ['H-2.0', 0], JSON.stringify(other));
  }
  // Without the method the same contract is priced from past weather.
  const plain = makeVenue().venue;
  assert.equal(ask(plain, leg).quotes.find((q) => q.maker === 'house').method, 'H-2.0');
});

test('models.json loads; the 2025 and 2026 sets differ and each saw only windows that ended 14 days before its year', () => {
  const models = loadModels();
  assert.equal(models.method, METHOD);
  assert.deepEqual(Object.keys(models.sets), ['2025', '2026']);
  assert.deepEqual([models.sets[2025].fitWindowsEndBefore, models.sets[2026].fitWindowsEndBefore], ['2024-12-18', '2025-12-18']);
  for (const year of ['2025', '2026']) {
    for (const product of PRODUCTS) {
      for (const reading of ['HEAT', 'COLD', 'RAIN']) {
        const m = models.sets[year].models[product][reading];
        assert.deepEqual([m.b.length, m.mu.length, m.sd.length], [5, 4, 4], `${year} ${product} ${reading}`);
        assert.ok([...m.b, ...m.mu, ...m.sd].every(Number.isFinite));
        assert.ok(m.sd.every((s) => s > 0));
        assert.ok(m.n > 100000 && m.places === 20);
        assert.ok(m.lastWindowEnd < models.sets[year].fitWindowsEndBefore && m.firstWindowStart >= '2020-07-01');
        // Statistic above the line: more likely for heat and rain (>=), less likely for cold (<=).
        assert.ok(reading === 'COLD' ? m.b[1] < 0 : m.b[1] > 0);
      }
    }
  }
  for (const product of PRODUCTS) {
    for (const reading of ['HEAT', 'COLD', 'RAIN']) {
      const [a, b] = [models.sets[2025].models[product][reading], models.sets[2026].models[product][reading]];
      assert.notDeepEqual(a.b, b.b);
      assert.ok(b.n > a.n);
    }
  }
  // The set follows the year of simDate: the same forecast and line on both sides of new year use different weights.
  const read = runFiles(DIR);
  const { tables } = loadData();
  const swapped = { ...models, sets: { 2025: models.sets[2026], 2026: models.sets[2025] } };
  const q = { placeId: 'boston', readingId: 'COLD', line: -5, start: '2026-01-03', days: 3, simDate: '2025-12-31' };
  const normal = makeForecast({ places: ['boston'], tables, runs: read, models }).forecastChance(q);
  const other = makeForecast({ places: ['boston'], tables, runs: read, models: swapped }).forecastChance(q);
  assert.ok(normal && other && normal.chance !== other.chance);
});

test('the Newton logistic fit recovers known weights, drops a constant feature, and predict mirrors it', () => {
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const n = 40000;
  const X = new Float64Array(n * 3);
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = random() * 4 - 2;
    const b = random() * 10;
    X.set([a, 5, b], i * 3);
    y[i] = random() < 1 / (1 + Math.exp(-(-1 + 1.5 * a - 0.3 * (b - 5)))) ? 1 : 0;
  }
  const fit = fitLogit(X, y, 3);
  assert.equal(fit.n, n);
  assert.equal(fit.b[2], 0); // the constant feature
  assert.ok(Math.abs(fit.b[1] / fit.sd[0] - 1.5) < 0.06, `slope a ${fit.b[1] / fit.sd[0]}`);
  assert.ok(Math.abs(fit.b[3] / fit.sd[2] + 0.3) < 0.02, `slope b ${fit.b[3] / fit.sd[2]}`);
  assert.ok(Math.abs(predict(fit, [0, 5, 5]) - 1 / (1 + Math.E)) < 0.02);
  // Calibrated on its own rows: mean prediction = YES rate.
  let mean = 0;
  for (let i = 0; i < n; i++) mean += predict(fit, [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]]) / n;
  assert.ok(Math.abs(mean - fit.rate) < 1e-6);
});

test('shipped forecast data: 20 run files, runs from 2025-10-01 to 2026-10-31 only, folder under 15 MB', () => {
  const files = readdirSync(DIR);
  const size = files.reduce((sum, f) => sum + statSync(DIR + f).size, 0);
  assert.ok(size < 15e6, `data/forecast is ${size} bytes`);
  const places = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url), 'utf8'));
  assert.equal(places.length, 34);
  const stations = places.filter((p) => p.forecast);
  assert.equal(stations.length, 20);
  assert.equal(new Set(places.map((p) => p.code)).size, 34);
  for (const p of places) for (const key of ['id', 'code', 'name', 'country', 'lat', 'lon', 'tz']) assert.ok(p[key] !== undefined && p[key] !== null, `${p.id}.${key}`);
  const { tables } = loadData();
  const [lo, hi] = [dayIndex('2025-10-01') * 24, (dayIndex('2026-10-31') + 1) * 24];
  for (const p of stations) {
    const doc = JSON.parse(readFileSync(`${DIR}${p.id}.json`, 'utf8'));
    assert.equal(doc.station, p.station);
    for (const product of PRODUCTS) {
      const { runH, K, H, L, R } = doc.products[product];
      assert.ok(runH.length > 300 && runH[0] >= lo && runH.at(-1) < hi, `${p.id} ${product}`);
      assert.ok(runH.every((h, i) => i === 0 || h > runH[i - 1]));
      assert.deepEqual([H.length, L.length, R.length], [runH.length * K, runH.length * K, runH.length * K]);
    }
    const table = tables.get(p.id);
    assert.deepEqual([table.start, table.n, table.id], ['1981-01-01', 16740, p.id]);
  }
});

test('GET /api/meta lists the new places, with forecast: true on the forecast places', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const meta = await (await fetch(`${base}/api/meta`)).json();
    assert.equal(meta.places.length, 34);
    const chicago = meta.places.find((p) => p.id === 'chicago');
    assert.deepEqual([chicago.code, chicago.name, chicago.country, chicago.forecast], ['CHI', 'Chicago', 'USA', true]);
    assert.equal(meta.places.filter((p) => p.forecast).length, 20);
    assert.equal(meta.places.find((p) => p.id === 'london').forecast, false);
    // The table file in data/power is read: a price for a new place comes back, from the forecast.
    const lines = (await (await fetch(`${base}/api/markets/HEAT?place=SLC&start=2025-11-12&days=2`)).json()).lines;
    assert.ok(lines.length > 0);
    const price = await (await fetch(`${base}/api/markets/HEAT/price?place=SLC&start=2025-11-12&days=2&line=${lines[0].line}`)).json();
    assert.deepEqual([price.method, price.tier], [METHOD, 'B']);
    const far = await (await fetch(`${base}/api/markets/HEAT/price?place=SLC&start=2026-03-02&days=7&line=${lines[0].line}`)).json();
    assert.equal(far.method, 'H-2.0');
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('blend runs issued after 5 May 2026 (00Z and 12Z) are served, under the same run rule: 6 hours old at least, 48 at most', () => {
  const read = runFiles(DIR);
  for (const placeId of ['seattle', 'denver', 'miami']) {
    const nbe = read(placeId).NBE;
    assert.ok(nbe.runH.at(-1) >= dayIndex('2026-10-31') * 24, `${placeId}: blend runs reach the end of October 2026`);
    // [simulated date, the run a price on that date reads]
    for (const [simDate, runTime] of [['2026-04-20', '2026-04-19T13:00Z'], ['2026-07-04', '2026-07-03T12:00Z'], ['2026-10-20', '2026-10-19T12:00Z']]) {
      const cutoffH = dayIndex(simDate) * 24;
      const priced = queries(placeId, simDate).map((q) => forecastChance(q)).filter(Boolean);
      assert.ok(priced.length > 20, `${placeId} ${simDate}: ${priced.length} priced`);
      for (const r of priced) {
        const runH = (Date.parse(r.runTime.replace('Z', ':00Z')) - Date.UTC(2000, 0, 1)) / 3600000;
        assert.ok(runH + RUN_DELAY_HOURS <= cutoffH && cutoffH - runH <= MAX_RUN_AGE_HOURS, `${placeId} ${simDate} read a run from ${r.runTime}`);
        if (r.sources[0] === 'NBE') assert.equal(r.runTime, runTime);
      }
      assert.ok(priced.some((r) => r.sources.length === 2), `${placeId} ${simDate}: both products priced something`);
      assert.ok(priced.filter((r) => r.sources[0] === 'NBE').length > priced.length / 2, `${placeId} ${simDate}: the blend serves most`);
    }
  }
});
