// Run with: node --test apps/demo-cleared/engine.test.mjs
// Small fixtures with numbers worked out by hand. Each test guards a way the demo could show a silently wrong number.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAZARDS, FEE, LIQUIDATION_FEE, evalWindow, climateProb, forecastProb, forecastWeight, ensembleToTables, fetchEnsemble,
  fetchHistory, tableFromHourly, suggestThresholds, validateHedge, fairValue, quoteRFQ, makeRng, replayCover, priceAt,
  marginRamp, simulateFuture, dateToIdx, idxToDate, tableFromNasaDaily, coverCostShare, replayCoverForward, hedgeReplay,
  fitCostLine, lineAdvice, placeLine, withLine, quoteCost, quoteCostShare, overCostLimit, MAX_COST_SHARE, vaultRoom, SIM_VAULT_CASH,
  historyDailyUrl, historyServerPath, cityTablePath, getHazard, fetchHistoryDetailed, FORECAST_SOURCE, HISTORY, HISTORY_SETTING } from './engine.js';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { parseGazetteer, searchPlaces } from './public/places.js';
import { fallbackHedges } from './src/fallback.js';
import { buildSchema } from './src/prompt.js';

const FIELDS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'r1h', 'r3h', 'swing'];
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not close to ${b}`);

// A flat, dry, mild city with n days from `start`; tests then set the days they care about.
function makeCity({ start = '2015-01-01', n = 3653, tz = 'UTC' } = {}) {
  const fill = { tmax: 20, tmin: 10, rain: 0, snow: 0, wind: 10, gust: 20, r1h: 0, r3h: 0, swing: 0 };
  const city = { id: 'x', name: 'X', country: 'X', lat: 0, lon: 0, tz, start, n };
  for (const f of FIELDS) city[f] = Array(n).fill(fill[f]);
  return city;
}
const setDay = (city, field, iso, value) => {
  const [y, m, d] = iso.split('-').map(Number);
  city[field][dateToIdx(city, y, m, d)] = value;
};

const shortTable = (field, values, start = '2015-01-01') => ({ start, n: values.length, [field]: values });

test('every hazard reads a field that exists in the data files', () => {
  const city = makeCity({ n: 30 });
  for (const h of HAZARDS) {
    assert.ok(FIELDS.includes(h.field), h.id);
    assert.notEqual(evalWindow(city, h, h.min, 0, 10), null, h.id);
    assert.ok(h.whoBuysYes && h.whoBuysNo, h.id);
  }
});

test('nulls: max skips a missing day, and a sum is scaled so a gap cannot fake a dry spell', () => {
  const heat = shortTable('tmax', [30, null, 36, 20, 22]);
  assert.deepEqual(evalWindow(heat, 'heat', 35, 0, 5), { value: 36, hit: true });
  // 10 + 10 + 10 + 10 over 4 of 5 days = 40 x 5/4 = 50, so not a dry window under a line of 45.
  const wet = shortTable('rain', [10, null, 10, 10, 10]);
  assert.deepEqual(evalWindow(wet, 'dry', 45, 0, 5), { value: 50, hit: false });
});

test('fail closed: exactly 20% missing still counts, over 20% returns null', () => {
  assert.notEqual(evalWindow(shortTable('tmax', [1, 2, 3, 4, null]), 'heat', 35, 0, 5), null);
  assert.equal(evalWindow(shortTable('tmax', [1, 2, 3, null, null]), 'heat', 35, 0, 5), null);
  // Days outside the data are missing, on both ends.
  assert.equal(evalWindow(shortTable('tmax', [1, 2, 3]), 'heat', 35, 1, 5), null);
  assert.equal(evalWindow(shortTable('tmax', [1, 2, 3, 4, 5]), 'heat', 35, -3, 5), null);
  // NaN and strings are gaps, not numbers.
  assert.equal(evalWindow(shortTable('tmax', [NaN, 'hot', 3]), 'heat', 35, 0, 3), null);
});

test('threshold edge: exactly on the line is a hit, and float noise cannot move it', () => {
  assert.equal(evalWindow(shortTable('tmax', [35]), 'heat', 35, 0, 1).hit, true);
  assert.equal(evalWindow(shortTable('tmax', [34.9]), 'heat', 35, 0, 1).hit, false);
  assert.equal(evalWindow(shortTable('tmin', [0]), 'cold', 0, 0, 1).hit, true);
  // 0.1 + 0.2 is 0.30000000000000004 in floats, which must still be <= 0.3.
  assert.equal(evalWindow(shortTable('rain', [0.1, 0.2]), 'dry', 0.3, 0, 2).hit, true);
});

test('day-of-week filter: only the chosen days count, and missing is measured on those days', () => {
  // 2015-01-03 is a Saturday. Week starts Thu 01-01. Hot Friday must not count, hot Saturday must.
  assert.equal(idxToDate({ start: '2015-01-01' }, 2).dow, 6);
  const friday = shortTable('tmax', [20, 40, 20, 20, 20, 20, 20]);
  const saturday = shortTable('tmax', [20, 20, 40, 20, 20, 20, 20]);
  const weekend = { dows: [0, 6] };
  assert.equal(evalWindow(friday, 'heat', 35, 0, 7).hit, true);
  assert.equal(evalWindow(friday, 'heat', 35, 0, 7, weekend).hit, false);
  assert.equal(evalWindow(saturday, 'heat', 35, 0, 7, weekend).hit, true);
  // Sat and Sun are both null: fail closed, even though the weekdays are complete.
  assert.equal(evalWindow(shortTable('tmax', [20, 20, null, null, 20, 20, 20]), 'heat', 35, 0, 7, weekend), null);
  // A one-day window on a Thursday has no qualifying day at all.
  assert.equal(evalWindow(friday, 'heat', 35, 0, 1, weekend), null);
});

test('leap years: 2016 adds a day, so later dates and windows land on the right index', () => {
  const city = makeCity({ n: 800 });
  assert.equal(dateToIdx(city, 2016, 3, 1), 425); // 365 + 31 + 29
  assert.equal(dateToIdx(city, 2017, 3, 1), 790); // 425 + 365: Feb 29, 2016 is already behind Mar 1, 2016
  assert.equal(dateToIdx(city, 2016, 2, 29), 424);
  assert.equal(idxToDate(city, 424).iso, '2016-02-29');

  // A 3-day window from Feb 28 holds Feb 29 in 2016, but not in 2015.
  setDay(city, 'tmax', '2016-02-29', 40);
  assert.equal(evalWindow(city, 'heat', 35, dateToIdx(city, 2016, 2, 28), 3).hit, true);
  assert.equal(evalWindow(city, 'heat', 35, dateToIdx(city, 2015, 2, 28), 3).hit, false);

  // Asking for Feb 29 rolls to Mar 1 in other years: 2015, 2016 and 2017 each give one window, and only 2016 sees the hot day.
  const r = climateProb(city, 'heat', 35, 2, 29, 1, { shift: 0 });
  assert.deepEqual([r.n, r.hits], [3, 1]);
});

test('climate base rate shifts the window start and skips windows without data', () => {
  const city = makeCity({ n: 1096 }); // 2015, 2016, 2017 (2016 has 366 days)
  setDay(city, 'tmax', '2016-07-10', 40);
  // One-day windows on Jul 9, 10, 11 each year = 9 windows, of which the one on 2016-07-10 hits.
  const r = climateProb(city, 'heat', 35, 7, 10, 1, { shift: 1 });
  assert.deepEqual([r.n, r.hits, r.years], [9, 1, 3]);
  close(r.p, 1 / 9);
  // Excluding the hit year removes the hit and its windows.
  assert.deepEqual(climateProb(city, 'heat', 35, 7, 10, 1, { shift: 1, excludeYear: 2016 }).hits, 0);
  // A window off the end of the data is not counted as a miss.
  const short = makeCity({ n: 10 });
  assert.deepEqual(climateProb(short, 'heat', 35, 7, 10, 1), { p: null, n: 0, hits: 0, years: 0 });
});

test('perDay: expected qualifying days per season, with weekend filter', () => {
  const city = makeCity({ n: 731 }); // 2015, 2016
  // July 2015 has 8 weekend days (Sat 4, 5, 11, 12, 18, 19, 25, 26). 2016 has 10 (Sat 2, 3, ..., 30, 31).
  setDay(city, 'tmax', '2015-07-04', 40); // Saturday: counts
  setDay(city, 'tmax', '2015-07-06', 40); // Monday: does not
  setDay(city, 'tmax', '2016-07-02', 40); // Saturday: counts
  setDay(city, 'tmax', '2016-07-03', 40); // Sunday: counts
  const r = climateProb(city, 'heat', 35, 7, 1, 31, { dows: [0, 6], perDay: true });
  assert.equal(r.hits, 3);
  assert.equal(r.n, 2);
  close(r.p, 3 / 18, 1e-5);
  close(r.expectedDays, 1.5, 1e-3); // 3 days over 2 seasons
});

test('forecast: members evaluated like a city, bad members left out', () => {
  const m = (values) => shortTable('tmax', values, '2026-11-02');
  const table = { start: '2026-11-02', n: 3, members: [m([20, 40, 20]), m([20, 20, 20]), m([null, null, 20]), m([36, 20, 20])] };
  const r = forecastProb(table, 'heat', 35, 0, 3);
  assert.deepEqual([r.p, r.members], [0.666667, 3]);
  assert.equal(forecastProb(null, 'heat', 35, 0, 3).p, null);
});

// Real response shape: `temperature_2m` is the control, `_member01` etc. are the rest, hours are local.
function hourlyFixture(start, dayCount, rainByHour = {}, tempByDay = []) {
  const time = [];
  const temperature_2m = [];
  const precipitation = [];
  for (let d = 0; d < dayCount; d++) {
    const date = new Date(Date.parse(`${start}T00:00:00Z`) + d * 86400000).toISOString().slice(0, 10);
    for (let h = 0; h < 24; h++) {
      time.push(`${date}T${String(h).padStart(2, '0')}:00`);
      temperature_2m.push((tempByDay[d] ?? 20) - (h === 0 ? 5 : 0)); // the high holds all day, the low is at midnight
      precipitation.push(rainByHour[`${d}:${h}`] ?? 0);
    }
  }
  const flat = (v) => time.map(() => v);
  return { time, temperature_2m, precipitation, snowfall: flat(0), wind_speed_10m: flat(12), wind_gusts_10m: flat(30) };
}

test('tableFromHourly: r1h, r3h and swing from known hours, in the data-file shape', () => {
  // Day 0 rain at 10h, 11h, 12h = 4, 7, 2, plus 5 at 20h. Day 1 has 6 at 23h and day 2 has 6 at 00h.
  // A 3-hour run belongs to the day it ends in, as in the data files, so day 2 gets 6 + 6 from across midnight.
  const rain = { '0:10': 4, '0:11': 7, '0:12': 2, '0:20': 5, '1:23': 6, '2:0': 6 };
  const json = { latitude: 1, longitude: 2, timezone: 'Asia/Tokyo', hourly: hourlyFixture('2024-02-28', 3, rain, [20, 26.5, 18]) };
  const t = tableFromHourly(json, { id: 'abc', name: 'Picked' });
  assert.deepEqual([t.start, t.n, t.id, t.name, t.lat, t.lon, t.tz], ['2024-02-28', 3, 'abc', 'Picked', 1, 2, 'Asia/Tokyo']);
  assert.deepEqual(t.r1h, [7, 6, 6]);
  assert.deepEqual(t.r3h, [13, 6, 12]); // 4 + 7 + 2 = 13 on day 0
  assert.deepEqual(t.rain, [18, 6, 6]);
  assert.deepEqual(t.swing, [null, 6.5, 8.5]);
  assert.deepEqual(t.tmax, [20, 26.5, 18]);
  assert.deepEqual(t.tmin, [15, 21.5, 13]);
  assert.deepEqual(t.gust, [30, 30, 30]);
  // A burst in the very first hours still counts, so r3h is never under r1h.
  const early = tableFromHourly({ hourly: hourlyFixture('2024-01-01', 1, { '0:0': 5 }) });
  assert.deepEqual([early.r1h[0], early.r3h[0]], [5, 5]);
  // It works as a city straight away.
  assert.equal(evalWindow(t, 'heat', 26, 0, 3).hit, true);
});

test('tableFromHourly: gaps become nulls and never shift later days', () => {
  const h = hourlyFixture('2024-03-01', 4, {}, [20, 21, 22, 23]);
  // Day 1: 5 of 24 temperature hours missing (over 20%): null. Day 0: 4 of 24 missing: still a number.
  for (let i = 24; i < 29; i++) h.temperature_2m[i] = null;
  for (let i = 0; i < 4; i++) h.temperature_2m[i] = null;
  // Day 2 is absent from the response altogether.
  const keep = h.time.map((t) => !t.startsWith('2024-03-03'));
  for (const k of Object.keys(h)) h[k] = h[k].filter((_, i) => keep[i]);
  const t = tableFromHourly({ hourly: h });
  assert.equal(t.n, 4);
  assert.deepEqual(t.tmax, [20, null, null, 23]);
  assert.deepEqual(t.swing, [null, null, null, null]); // no valid yesterday, no swing
  assert.equal(t.rain[2], null);
  assert.equal(tableFromHourly({}), null);
  assert.equal(tableFromHourly(null), null);
});

test('ensembleToTables: control plus members, each with its own hours', () => {
  const h = hourlyFixture('2026-11-02', 2);
  h.precipitation_member01 = h.precipitation.map((_, i) => (i === 5 ? 9 : 0));
  h.temperature_2m_member01 = h.temperature_2m.map((v) => v + 1);
  const t = ensembleToTables({ hourly: h });
  assert.deepEqual(t.members.map((m) => m.member), ['control', 'member01']);
  assert.equal(t.members[1].r1h[0], 9);
  assert.equal(t.members[0].r1h[0], 0);
  assert.equal(t.members[1].tmax[0], 21);
});

test('network fetches fail soft: any error returns null so the page falls back to climate', async () => {
  const real = globalThis.fetch;
  const city = { lat: 1, lon: 2, tz: 'UTC' };
  try {
    const failures = [
      () => Promise.reject(new Error('down')),
      () => Promise.resolve({ ok: false }),
      () => Promise.resolve({ ok: true, json: () => Promise.reject(new Error('bad json')) }),
      () => Promise.resolve({ ok: true, json: () => Promise.resolve({ error: true, reason: 'limit' }) }),
    ];
    for (const f of failures) {
      globalThis.fetch = f;
      assert.equal(await fetchEnsemble(city), null);
      assert.equal(await fetchHistory(1, 2), null);
    }
    assert.equal(await fetchHistory(NaN, 2), null);
  } finally {
    globalThis.fetch = real;
  }
});

test('suggestThresholds: percentiles by hand, wet days only for rain, works for a place with no rain', () => {
  const t = {
    start: '2024-01-01',
    tmax: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null],
    tmin: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    gust: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
    rain: [0, 0, 0, 0.5, 2, 4, 6, 8, 10, 40],
  };
  const s = suggestThresholds(t);
  // p90 of 1..10 is at position 8.1 = 9.1; p10 is at position 0.9 = 1.9.
  // Wet days are the six with >= 1 mm, [2, 4, 6, 8, 10, 40]: position 4.5 is halfway from 10 to 40 = 25.
  assert.deepEqual([s.tmaxP90, s.tminP10, s.gustP90, s.rainWetP90], [9.1, 1.9, 91, 25]);
  // Snapped to each slider's step.
  assert.deepEqual(s.byHazard, { heat: 9, cold: 2, rain: 25, wind: 90 });

  const dry = suggestThresholds(makeCity({ n: 30 }));
  assert.equal(dry.rainWetP90, null);
  assert.equal(dry.byHazard.rain, HAZARDS.find((h) => h.id === 'rain').defaultThreshold);
  for (const [id, v] of Object.entries(dry.byHazard)) {
    const h = HAZARDS.find((x) => x.id === id);
    assert.ok(v >= h.min && v <= h.max, id);
  }
});

const goodHedge = {
  hazard: 'rain', threshold: 30, monthFrom: 5, monthTo: 9, days: 'season', dows: [6, 0, 6], side: 'yes',
  lossPerEvent: 5000, why: 'Basement floods', otherSide: 'A repair firm',
};

test('validateHedge: bad answers are rejected, whatever they contain', () => {
  const bad = [
    null, 'heat', 42, [],
    { ...goodHedge, hazard: 'tornado' },
    { ...goodHedge, hazard: undefined },
    { ...goodHedge, hazard: { id: 'x', field: '__proto__', agg: 'max', op: '>=' } }, // a hazard object is not trusted
    { ...goodHedge, threshold: '30' },
    { ...goodHedge, threshold: NaN },
    { ...goodHedge, threshold: Infinity },
    { ...goodHedge, monthFrom: 13 },
    { ...goodHedge, monthFrom: 1.5 },
    { ...goodHedge, monthTo: 0 },
    { ...goodHedge, days: -1 },
    { ...goodHedge, days: 'forever' },
    { ...goodHedge, dows: ['sat'] },
    { ...goodHedge, dows: [7] },
    { ...goodHedge, dows: 'weekends' },
    { ...goodHedge, side: 'maybe' },
    { ...goodHedge, lossPerEvent: -1 },
    { ...goodHedge, lossPerEvent: 'lots' },
  ];
  for (const input of bad) {
    const r = validateHedge(input);
    assert.equal(r.ok, false, JSON.stringify(input));
    assert.equal(r.hedge, null);
    assert.ok(r.errors.length > 0);
  }
});

test('validateHedge: clamps the line, cleans text, and its contract prices end to end', () => {
  const r = validateHedge({ ...goodHedge, threshold: 9999, why: '<img src=x onerror=1> flood' });
  assert.equal(r.ok, true);
  assert.equal(r.hedge.threshold, 500);
  assert.equal(r.hedge.thresholdClamped, true);
  assert.ok(!r.hedge.why.includes('<'));
  assert.deepEqual(r.hedge.dows, [0, 6]);

  const low = validateHedge({ ...goodHedge, hazard: 'cold', threshold: -200 });
  assert.equal(low.hedge.threshold, HAZARDS.find((h) => h.id === 'cold').min);

  const city = makeCity();
  const fair = fairValue(city, r.hedge.contract, '2026-11-02', null);
  assert.equal(fair.source, 'climate');
  assert.equal(replayCover(city, r.hedge.contract, { lossPerEvent: 100, notional: 100, price: 0.1 }).rows.length, 10);

  // days 0 means the whole season, an empty dows means every day, perDay comes through only when exactly true.
  const season = validateHedge({ ...goodHedge, days: 0, dows: [], monthFrom: 11, monthTo: 2, perDay: true });
  assert.deepEqual(season.hedge.contract, { hazard: 'rain', threshold: 30, season: { startMonth: 11, endMonth: 2 }, perDay: true });
  assert.equal(validateHedge({ ...goodHedge, perDay: 'yes' }).hedge.contract.perDay, undefined);

  const fixed = validateHedge({ ...goodHedge, days: 10 });
  assert.deepEqual(fixed.hedge.contract, { hazard: 'rain', threshold: 30, month: 5, day: 1, days: 10, dows: [0, 6] });
});

test('forecast weight slides from 1 at day 7 to 0.3 at day 15, then 0', () => {
  assert.deepEqual([0, 7, 11, 15, 16].map(forecastWeight), [1, 1, 0.65, 0.3, 0]);
});

function ensembleWithHit(start, n, hotMembers, total, hotDay) {
  const members = [];
  for (let i = 0; i < total; i++) {
    const tmax = Array(n).fill(20);
    if (i < hotMembers) tmax[hotDay] = 40;
    members.push({ start, n, tmax });
  }
  return { start, n, members };
}

test('fairValue: forecast, blend and climate, and only with the whole window in range', () => {
  const city = makeCity();
  // Climate base rate is 0 everywhere, so p = w x membersP.
  const forecast = ensembleWithHit('2026-11-02', 16, 15, 30, 3); // 15/30 members hit on 11-05
  const contract = { hazard: 'heat', threshold: 35, startDate: '2026-11-03', days: 3, shift: 0 };

  const near = fairValue(city, contract, '2026-11-02', forecast); // last day is 11-05: day 3
  assert.deepEqual([near.source, near.w, near.p, near.membersP, near.climateP], ['forecast', 1, 0.5, 0.5, 0]);
  assert.equal(near.leadDays, 1);
  assert.equal(near.n, 30);

  // Window 11-05 to 11-13: last day is day 11, w = 0.65, p = 0.65 x 0.5. n = 0.65 x 30 + 0.35 x 10 years = 23.
  const mid = fairValue(city, { ...contract, startDate: '2026-11-05', days: 9 }, '2026-11-02', forecast);
  assert.deepEqual([mid.source, mid.w], ['blend', 0.65]);
  close(mid.p, 0.325);
  assert.equal(mid.n, 23);

  // Starts in range, ends one day past it: climate only, with no member number on show.
  const over = fairValue(city, { ...contract, startDate: '2026-11-05', days: 14 }, '2026-11-02', forecast);
  assert.deepEqual([over.source, over.w, over.membersP, over.p], ['climate', 0, null, 0]);

  // Already started before the forecast begins: climate only.
  assert.equal(fairValue(city, { ...contract, startDate: '2026-11-01', days: 5 }, '2026-11-02', forecast).source, 'climate');
  // No forecast at all.
  assert.equal(fairValue(city, contract, '2026-11-02', null).source, 'climate');
  // Calendar contract rolls to next year once its date has passed.
  assert.equal(fairValue(city, { hazard: 'heat', threshold: 35, month: 7, day: 1, days: 3 }, '2026-11-02', null).startDate, '2027-07-01');
});

const ALL_FAIRS = [
  { p: 0, n: 100 }, { p: 1, n: 100 }, { p: 0.001, n: 6 }, { p: 0.999, n: 6, leadDays: 300 },
  { p: 0.5, n: 165 }, { p: 0.03, n: 12, leadDays: 200 },
];

test('quotes: always in bounds with bid < ask, for any fair, size or thinness', () => {
  for (const fair of ALL_FAIRS) {
    for (const size of [1, 5000, 5e7]) {
      for (const thin of [1, 3, 100]) {
        for (const side of ['yes', 'no', undefined]) {
          for (let seed = 0; seed < 25; seed++) {
            const quotes = quoteRFQ({ hazard: 'rain' }, fair, { size, side, thin }, seed);
            assert.equal(quotes.length, 4);
            for (const q of quotes) {
              if (q.declined) {
                assert.deepEqual([q.bid, q.ask, q.maxSize], [null, null, 0]);
                continue;
              }
              assert.ok(q.bid >= 0.01 && q.ask <= 0.99, `${q.bid} ${q.ask}`);
              assert.ok(q.bid < q.ask, `${q.bid} ${q.ask}`);
              assert.ok(q.maxSize > 0 && q.responseMs > 0);
            }
          }
        }
      }
    }
  }
});

test('quotes: a maker never quotes through fair value away from the bounds', () => {
  for (let seed = 0; seed < 200; seed++) {
    for (const side of ['yes', 'no']) {
      for (const q of quoteRFQ({ hazard: 'heat' }, { p: 0.4, n: 165, leadDays: 10 }, { size: 20000, side }, seed)) {
        if (!q.declined) assert.ok(q.bid < 0.4 && q.ask > 0.4, `${q.mm} ${q.bid} ${q.ask}`);
      }
    }
  }
});

test('quotes: same seed gives the same quotes, a different seed does not', () => {
  const args = [{ hazard: 'rain' }, { p: 0.3, n: 100, leadDays: 20 }, { size: 10000, side: 'yes' }];
  assert.deepEqual(quoteRFQ(...args, 7), quoteRFQ(...args, 7));
  assert.deepEqual(quoteRFQ(...args, makeRng(7)), quoteRFQ(...args, makeRng(7)));
  assert.notDeepEqual(quoteRFQ(...args, 7), quoteRFQ(...args, 8));
  const a = makeRng(99);
  const b = makeRng(99);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
});

const spreadOf = (contract, fair, opts, mm = 'Maker A') => {
  const q = quoteRFQ(contract, fair, opts, 3).find((x) => x.mm === mm);
  return q.ask - q.bid;
};

test('quotes: spread widens with fewer years, lead time, size and thinness', () => {
  const c = { hazard: 'heat' };
  const base = { p: 0.5, n: 400, years: 25, days: 7, leadDays: 0 };
  const opts = { size: 1000 };
  const s0 = spreadOf(c, base, opts);
  assert.ok(spreadOf(c, { ...base, years: 5 }, opts) > s0, 'fewer years');
  assert.ok(spreadOf(c, { ...base, leadDays: 30 }, opts) > s0, 'lead');
  assert.equal(spreadOf(c, { ...base, leadDays: 45 }, opts), spreadOf(c, { ...base, leadDays: 363 }, opts), 'no extra charge past the lead cap');
  assert.ok(spreadOf(c, base, { size: 25000 }) > s0, 'size');
  assert.ok(spreadOf(c, base, { ...opts, thin: 2 }) > s0, 'thin');
  assert.ok(spreadOf({ ...c, thin: 2 }, base, opts) > s0, 'thin on contract');
});

test('quotes: overlapping windows do not count as extra years', () => {
  const fair = { p: 0.3, n: 4000, years: 10, leadDays: 0 };
  const opts = { size: 1000 };
  const week = spreadOf({ hazard: 'rain' }, { ...fair, days: 7 }, opts);
  const threeMonths = spreadOf({ hazard: 'rain' }, { ...fair, days: 90 }, opts);
  assert.ok(threeMonths > week, 'a 90-day window gets almost no credit for the shift');
  const lots = spreadOf({ hazard: 'rain' }, { ...fair, days: 90, n: 40000 }, opts);
  assert.equal(lots, threeMonths, 'more overlapping windows from the same years buy no tighter spread');
});

test('quotes: a per-day season does not carry a full one-window spread on every day', () => {
  const opts = { size: 1000 };
  const window = spreadOf({ hazard: 'rain' }, { p: 0.1, n: 400, years: 10, days: 7, leadDays: 30 }, opts);
  const perDay = spreadOf({ hazard: 'rain', perDay: true }, { p: 0.1, n: 900, years: 10, days: 90, seasonDays: 90, leadDays: 30 }, opts);
  assert.ok(perDay < window, 'the buyer pays this spread on all 90 days');
});

test('quotes: maker styles and declines', () => {
  const fair = { p: 0.3, n: 165, leadDays: 5 };
  const heat = quoteRFQ({ hazard: 'heat' }, fair, { size: 1000 }, 3);
  const rain = quoteRFQ({ hazard: 'rain' }, fair, { size: 1000 }, 3);
  const by = (qs, mm) => qs.find((q) => q.mm === mm);
  // A is tighter and smaller than B.
  assert.ok(by(heat, 'Maker A').ask - by(heat, 'Maker A').bid < by(heat, 'Maker B').ask - by(heat, 'Maker B').bid);
  assert.ok(by(heat, 'Maker A').maxSize < by(heat, 'Maker B').maxSize);
  // C is better on its own lane, on both spread and size.
  assert.ok(by(rain, 'Maker C').ask - by(rain, 'Maker C').bid < by(heat, 'Maker C').ask - by(heat, 'Maker C').bid);
  assert.ok(by(rain, 'Maker C').maxSize > by(heat, 'Maker C').maxSize);
  // D is the slowest and declines some of the time, but not always. Others never decline on a normal request.
  let dDeclines = 0;
  for (let seed = 0; seed < 400; seed++) {
    const qs = quoteRFQ({ hazard: 'heat' }, fair, { size: 1000 }, seed);
    if (by(qs, 'Maker D').declined) dDeclines++;
    assert.ok(by(qs, 'Maker D').responseMs > by(qs, 'Maker B').responseMs);
    assert.ok(!by(qs, 'Maker A').declined && !by(qs, 'Maker B').declined && !by(qs, 'Maker C').declined);
  }
  assert.ok(dDeclines > 50 && dDeclines < 170, String(dDeclines));
  // No data or too little history: everyone declines rather than quoting a made-up price.
  for (const f of [{ p: null, n: 0 }, { p: 0.2, n: 2 }, null]) {
    assert.ok(quoteRFQ({ hazard: 'heat' }, f, { size: 1000 }, 1).every((q) => q.declined && q.reason));
  }
  // Oversize: the quote caps at the maker's limit and the fee follows what can really be filled.
  const big = by(quoteRFQ({ hazard: 'heat' }, fair, { size: 1e6 }, 3), 'Maker A');
  assert.deepEqual([big.maxSize, big.partial], [25000, true]);
  close(big.fee, 25000 * FEE * big.ask, 0.01);
});

test('replay: single window, worked by hand', () => {
  const city = makeCity({ n: 1096 }); // 2015, 2016, 2017
  setDay(city, 'tmax', '2016-07-02', 40);
  const contract = { hazard: 'heat', threshold: 35, month: 7, day: 1, days: 3 };
  const r = replayCover(city, contract, { lossPerEvent: 1000, payoutPerEvent: 1000, price: 0.2 });
  assert.equal(r.simulated, true);
  // Premium = 0.20 x 1.01 x 1000 = 202. Hit year: 1000 - 202 - 1000 = -202. Other years: -202.
  assert.deepEqual(r.rows.map((x) => [x.year, x.hits, x.lossNoCover, x.payout, x.premium, x.netWithCover]), [
    [2015, 0, 0, 0, 202, -202],
    [2016, 1, 1000, 1000, 202, -202],
    [2017, 0, 0, 0, 202, -202],
  ]);
  assert.equal(r.summary.worstYearNo, -1000);
  assert.equal(r.summary.worstYearWith, -202);
  assert.equal(r.summary.avgNo, -333.33);
  assert.equal(r.summary.avgWith, -202);
  assert.equal(r.summary.stdNo, 471.4); // sqrt((333.33^2 x 2 + 666.67^2) / 3)
  assert.equal(r.summary.stdWith, 0);
  // notional is another way to say the payout.
  assert.deepEqual(replayCover(city, contract, { lossPerEvent: 1000, notional: 1000, price: 0.2 }).rows, r.rows);
});

test('cover cost share: compared with the worst year, and no bad year gives no number', () => {
  const city = makeCity({ n: 1096 });
  setDay(city, 'tmax', '2016-07-02', 40);
  const contract = { hazard: 'heat', threshold: 35, month: 7, day: 1, days: 3 };
  const hit = replayCover(city, contract, { lossPerEvent: 1000, payoutPerEvent: 1000, price: 0.2 });
  close(coverCostShare(hit.rows), 0.202); // 202 of premium against a 1,000 loss
  // Priced near certain, a year of cover is close to the whole loss.
  close(coverCostShare(replayCover(city, contract, { lossPerEvent: 1000, payoutPerEvent: 1000, price: 0.99 }).rows), 0.9999);
  const never = replayCover(makeCity({ n: 1096 }), contract, { lossPerEvent: 1000, payoutPerEvent: 1000, price: 0.2 });
  assert.equal(coverCostShare(never.rows), null);
  // Per day: 31 counted days x 0.1 x 1.01 x 100 = 313.1 of premium against 2 hit days x 100.
  const days = makeCity({ n: 1096 });
  setDay(days, 'rain', '2015-07-04', 30);
  setDay(days, 'rain', '2015-07-05', 30);
  const perDay = replayCover(days, { hazard: 'rain', threshold: 20, season: { startMonth: 7, endMonth: 7 }, perDay: true }, { lossPerEvent: 100, payoutPerEvent: 100, price: 0.1 });
  close(coverCostShare(perDay.rows), 313.1 / 200, 1e-3);
});

test('replay: per-day season with a weekend filter, and missing years left out', () => {
  const city = makeCity({ n: 1096 });
  setDay(city, 'rain', '2015-07-04', 30); // Saturday
  setDay(city, 'rain', '2015-07-05', 30); // Sunday
  setDay(city, 'rain', '2015-07-06', 30); // Monday: not counted
  for (let d = 1; d <= 31; d++) setDay(city, 'rain', `2017-07-${String(d).padStart(2, '0')}`, null);
  for (let d = 1; d <= 31; d++) setDay(city, 'rain', `2017-06-${String(Math.min(d, 30)).padStart(2, '0')}`, null);
  for (let d = 1; d <= 31; d++) setDay(city, 'rain', `2017-08-${String(d).padStart(2, '0')}`, null);
  const contract = { hazard: 'rain', threshold: 25, season: { startMonth: 6, endMonth: 8 }, dows: [0, 6], perDay: true };
  const r = replayCover(city, contract, { lossPerEvent: 100, payoutPerEvent: 100, price: 0.05 });
  assert.deepEqual(r.skippedYears, [2017]);
  assert.deepEqual(r.rows.map((x) => x.year), [2015, 2016]);
  const y2015 = r.rows[0];
  assert.equal(y2015.hits, 2);
  // Jun-Aug 2015 has 26 weekend days: Jun 8 (6,7,13,14,20,21,27,28), Jul 8, Aug 10 (1,2,8,9,15,16,22,23,29,30).
  // Premium = 0.05 x 1.01 x 100 x 26 = 131.3. Net = 200 - 131.3 - 200 = -131.3.
  assert.deepEqual([y2015.payout, y2015.premium, y2015.netWithCover], [200, 131.3, -131.3]);
  // years: last N or a list.
  assert.deepEqual(replayCover(city, contract, { payoutPerEvent: 1, price: 0.05, years: 1 }).rows.map((x) => x.year), [2016]);
  assert.deepEqual(replayCover(city, contract, { payoutPerEvent: 1, price: 0.05, years: [2015] }).rows.map((x) => x.year), [2015]);
});

test('replay: a season wrapping the new year and a leap Feb get the right length', () => {
  const city = makeCity({ n: 1096 });
  setDay(city, 'tmax', '2016-02-29', 40);
  setDay(city, 'tmax', '2017-01-15', 40);
  const contract = { hazard: 'heat', threshold: 35, season: { startMonth: 11, endMonth: 2 } };
  const r = replayCover(city, contract, { lossPerEvent: 10, payoutPerEvent: 10, price: 0.5 });
  assert.deepEqual(r.rows.map((x) => [x.year, x.hits]), [[2015, 1], [2016, 1]]);
  assert.deepEqual(r.skippedYears, [2017]); // 2017's season runs off the end of the data
});

// Ten years, Jul 1-10 window. The target year is 2020. Hot days in 2015, 2016, 2017 sit on `analogHotDay` of July.
function futuresCity(analogHotDay) {
  const city = makeCity({ n: 4018 });
  for (const y of [2015, 2016, 2017]) setDay(city, 'tmax', `${y}-07-${String(analogHotDay).padStart(2, '0')}`, 40);
  return city;
}
const futuresContract = { hazard: 'heat', threshold: 35, month: 7, day: 1, days: 10, shift: 0 };
const startOf = (city, y = 2020) => dateToIdx(city, y, 7, 1);

test('priceAt: base rate before the window, leaves its own year out, cannot see the future', () => {
  const city = futuresCity(5);
  setDay(city, 'tmax', '2020-07-03', 40);
  const start = startOf(city);
  // 2015-2025 is 11 years. Leaving out 2020 leaves 10, and 3 of them hit.
  const base = 3 / 10;
  close(priceAt(city, futuresContract, start, 0), base);
  close(priceAt(city, futuresContract, start, -20), base);
  close(priceAt(city, futuresContract, start, 0),
    climateProb(city, 'heat', 35, 7, 1, 10, { shift: 0, excludeYear: 2020 }).p);

  // No look-ahead: wiping the rest of the target window cannot change the price before day 3.
  const wiped = structuredClone(city);
  setDay(wiped, 'tmax', '2020-07-03', 20);
  for (const k of [0, 1, 2]) assert.equal(priceAt(city, futuresContract, start, k), priceAt(wiped, futuresContract, start, k), `k=${k}`);
});

test('priceAt: exactly 1 once a YES is certain, exactly 0 only at the end for a max contract', () => {
  const city = futuresCity(5);
  setDay(city, 'tmax', '2020-07-03', 40);
  const start = startOf(city);
  assert.ok(priceAt(city, futuresContract, start, 2) < 1);
  assert.equal(priceAt(city, futuresContract, start, 3), 1);
  assert.equal(priceAt(city, futuresContract, start, 10), 1);

  // A year with no hot day: once analogs have nothing left to hit, the price is low but not yet certain.
  const y = startOf(city, 2019);
  const late = priceAt(city, futuresContract, y, 9);
  assert.equal(late, 0.01);
  assert.equal(priceAt(city, futuresContract, y, 10), 0);
  assert.equal(priceAt(city, futuresContract, y, 999), 0);
});

test('priceAt: sum contracts reach certainty early, on both sides', () => {
  const city = makeCity({ n: 4018 });
  for (const y of [2015, 2016, 2017]) setDay(city, 'rain', `${y}-07-09`, 50);
  setDay(city, 'rain', '2020-07-02', 30);
  setDay(city, 'rain', '2020-07-03', 30);
  const start = startOf(city);

  const wet = { hazard: 'rain', threshold: 50, month: 7, day: 1, days: 10, shift: 0 };
  assert.ok(priceAt(city, wet, start, 2) < 1); // 30 mm so far
  assert.equal(priceAt(city, wet, start, 3), 1); // 60 mm: already past 50

  const dry = { hazard: 'dry', threshold: 40, month: 7, day: 1, days: 10, shift: 0 };
  assert.ok(priceAt(city, dry, start, 2) > 0); // 30 mm: still under the 40 line
  assert.equal(priceAt(city, dry, start, 3), 0); // 60 mm: can never come back under

  // Exactly on the line is still a YES for dry until more rain falls.
  const edge = { ...dry, threshold: 60 };
  assert.ok(priceAt(city, edge, start, 3) > 0);
  assert.equal(priceAt(city, edge, start, 10), 1);
});

test('priceAt: a calm contract can be certain NO early, and a window with no data has no price', () => {
  const city = makeCity({ n: 4018 });
  setDay(city, 'wind', '2020-07-01', 200);
  const calm = { hazard: 'calm', threshold: 15, month: 7, day: 1, days: 10, shift: 0 };
  assert.equal(priceAt(city, calm, startOf(city), 1), 0); // 200 > 15 x 10, the mean can never get back down
  const empty = makeCity({ n: 4018 });
  for (let i = 0; i < 4018; i++) empty.tmax[i] = null;
  assert.equal(priceAt(empty, futuresContract, startOf(empty), 3), null);
  assert.equal(simulateFuture(empty, futuresContract, startOf(empty), { size: 1 }), null);
});

test('margin ramp: reaches 100% before expiry for any length, starts at 1/lev, never falls', () => {
  for (const total of [1, 2, 3, 5, 10, 30, 90, 180, 365]) {
    for (const lev of [1, 2, 5, 20]) {
      assert.equal(marginRamp(1, total, lev), 1, `total ${total} lev ${lev}: last day is fully funded`);
      assert.equal(marginRamp(0, total, lev), 1);
      if (total >= 2) close(marginRamp(total, total, lev), 1 / lev);
      let previous = 0;
      for (let left = total; left >= 0; left--) {
        const m = marginRamp(left, total, lev);
        assert.ok(m >= previous - 1e-12 && m <= 1, `total ${total} lev ${lev} left ${left}`);
        previous = m;
      }
    }
  }
  // 10 days at 5x: flat to 5 days left, full at 2 left. At 3.5 left, x = 0.5, curve = 0.5, so 0.2 + 0.8 x 0.5 = 0.6.
  close(marginRamp(5, 10, 5), 0.2);
  close(marginRamp(3.5, 10, 5), 0.6);
  assert.equal(marginRamp(2, 10, 5), 1);
});

test('simulateFuture: a fully paid position always settles and is never liquidated', () => {
  for (const hotDay of [5, 10]) {
    for (const [target, side] of [[2020, 'long'], [2020, 'short'], [2019, 'long'], [2019, 'short']]) {
      const city = futuresCity(hotDay);
      setDay(city, 'tmax', '2020-07-03', 40);
      const r = simulateFuture(city, futuresContract, startOf(city, target), { side, size: 100, leverage: 1 });
      assert.equal(r.outcome, 'settled', `${target} ${side}`);
      assert.equal(r.vault, null);
      assert.ok(r.path.every((row) => row.equity >= row.marginRequired - 1e-6));
    }
  }
});

test('liquidation on the ramp: long 5x, price flat, margin rises past equity, vault holds to settle', () => {
  // Hot analog days are on Jul 10, so the price stays flat at 3/10 until the last day. Target 2019 never hits.
  const city = futuresCity(10);
  const start = startOf(city, 2019);
  const p = priceAt(city, futuresContract, start, 0);
  const r = simulateFuture(city, futuresContract, start, { side: 'long', size: 100, leverage: 5, entry: p });

  assert.equal(r.outcome, 'liquidated');
  close(r.initialMargin, (100 * p) / 5, 1e-3);
  assert.equal(r.vault.gapLoss, 0); // an orderly liquidation: equity still positive
  assert.equal(r.vault.day, 6); // 4 days left: the first day the requirement beats the equity
  // Requirement at 4 days left: base 0.1, x = 1/3, curve = 0.2593, share = 0.1 + 0.9 x 0.2593 = 0.3333.
  const row6 = r.path.find((x) => x.day === 6);
  assert.equal(row6.status, 'liquidated');
  close(row6.marginRequired, 0.33333 * 100 * p, 0.01);
  // Trader gets equity less the fee; the vault earns the fee, then loses the position when it settles at 0.
  close(r.vault.fee, LIQUIDATION_FEE * 100, 1e-6);
  close(r.traderPnl, -LIQUIDATION_FEE * 100, 1e-3);
  close(r.vault.pnl, LIQUIDATION_FEE * 100 - 100 * p, 1e-3);
  assert.equal(r.settlePrice, 0);
  assert.equal(r.path[r.path.length - 1].status, 'settled');
  assert.ok(r.path.filter((x) => x.status === 'vault').length > 0);
  // The conservation rule: trader + vault = what the position made.
  close(r.traderPnl + r.vault.pnl, 100 * (0 - p), 1e-3);

  // With enough reserve the same trade survives the ramp and settles, and the trader takes the whole loss.
  const funded = simulateFuture(city, futuresContract, start, { side: 'long', size: 100, leverage: 5, entry: p, reserve: 100 * p });
  assert.equal(funded.outcome, 'settled');
  close(funded.traderPnl, -100 * p, 1e-3);
  close(funded.reserveUsed, 100 * p * 0.8, 1e-3); // tops up from 20% to 100% of what it paid
  // Too small a reserve is used up, then the position still goes to the vault.
  const thin = simulateFuture(city, futuresContract, start, { side: 'long', size: 100, leverage: 5, entry: p, reserve: 1 });
  assert.equal(thin.outcome, 'liquidated');
  assert.equal(thin.reserveUsed, 1);
  close(thin.traderPnl + thin.vault.pnl, 100 * (0 - p), 1e-3);
});

test('gap loss: short 5x, a hot day jumps the price past all the equity', () => {
  const city = futuresCity(5);
  setDay(city, 'tmax', '2020-07-03', 40);
  const r = simulateFuture(city, futuresContract, startOf(city), { side: 'short', size: 100, leverage: 5, entry: 0.3 });
  // Initial margin = (1 - 0.3) x 100 / 5 = 14. Price goes to 1 on day 3: equity = 14 - 70 = -56.
  assert.equal(r.initialMargin, 14);
  assert.equal(r.outcome, 'liquidated');
  assert.deepEqual([r.vault.day, r.vault.price, r.vault.gapLoss, r.vault.fee, r.vault.positionPnl, r.vault.pnl, r.vault.refund], [3, 1, 56, 0, 0, -56, 0]);
  assert.equal(r.traderPnl, -14); // the trader can only lose the margin
  close(r.traderPnl + r.vault.pnl, 100 * (0.3 - 1)); // -70 in total, none of it lost or invented
  const last = r.path[r.path.length - 1];
  assert.deepEqual([last.day, last.equity, last.status, last.vaultPnl], [3, -56, 'settled', -56]);
});

test('settle: no leverage trouble, the position pays out on the first certain day', () => {
  const city = futuresCity(5);
  setDay(city, 'tmax', '2020-07-03', 40);
  const r = simulateFuture(city, futuresContract, startOf(city), { side: 'long', size: 100, leverage: 2, entry: 0.3 });
  // Margin 15. Day 3: price 1, profit 70. Ends there, well before the ramp can ask for more.
  assert.deepEqual([r.outcome, r.settlePrice, r.traderPnl, r.path.length], ['settled', 1, 70, 4]);
  // leadDays adds flat days at the base rate before the window.
  const led = simulateFuture(city, futuresContract, startOf(city), { side: 'long', size: 100, leverage: 2, entry: 0.3, leadDays: 5 });
  assert.equal(led.path[0].day, -5);
  assert.ok(Object.is(r.path[0].day, 0)); // not -0
  assert.equal(led.path[0].price, priceAt(city, futuresContract, startOf(city), 0));
  assert.equal(led.traderPnl, 70);
});

test('simulateFuture: a window that fails closed ends in void, with collateral back', () => {
  const city = futuresCity(5);
  for (let d = 1; d <= 10; d++) setDay(city, 'tmax', `2020-07-${String(d).padStart(2, '0')}`, null);
  const r = simulateFuture(city, futuresContract, startOf(city), { side: 'long', size: 100, leverage: 1 });
  assert.equal(r.outcome, 'void');
  assert.equal(r.traderPnl, 0);
  assert.equal(r.settlePrice, null);
  assert.equal(r.path[r.path.length - 1].status, 'void');
});

test('tableFromNasaDaily makes a table with no hourly rain data and turns fill values into null', () => {
  const table = tableFromNasaDaily({
    header: { fill_value: -999 },
    properties: { parameter: {
      T2M_MAX: { 20240101: 10, 20240102: 13 }, T2M_MIN: { 20240101: 1, 20240102: -999 },
      PRECTOTCORR: { 20240101: 2.5, 20240102: 0 }, PRECSNOLAND: { 20240101: 0, 20240102: 1 }, WS10M_MAX: { 20240101: 10, 20240102: 5 },
    } },
  }, { lat: 1, lon: 2 });
  assert.equal(table.start, '2024-01-01');
  assert.equal(table.n, 2);
  assert.deepEqual(table.tmin, [1, null]);
  assert.deepEqual(table.wind, [36, 18]);
  assert.deepEqual(table.r1h, [null, null]);
  assert.deepEqual(table.swing, [null, 3]);
});

// ---------- walk-forward replay: a price must not see the year it is tested on ----------

// Weather with real swings, so a price really does depend on the days it reads.
function noisyCity({ start = '2015-01-01', n = 3956, seed = 11 } = {}) {
  const city = makeCity({ start, n });
  const rng = makeRng(seed);
  for (const f of ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'swing']) city[f] = city[f].slice();
  for (let i = 0; i < n; i++) {
    const season = 8 * Math.sin((2 * Math.PI * (i - 100)) / 365.25);
    city.tmax[i] = Math.round(22 + season + 10 * rng());
    city.tmin[i] = city.tmax[i] - 10;
    city.rain[i] = rng() < 0.3 ? Math.round(40 * rng() * rng()) : 0;
    city.gust[i] = Math.round(30 + 50 * rng());
    city.wind[i] = Math.round(city.gust[i] / 2);
  }
  return city;
}

const WILD = { tmax: 55, tmin: -50, rain: 400, snow: 150, wind: 90, gust: 190, swing: 30 };
function wreckFrom(city, idx) {
  const copy = { ...city };
  for (const [f, v] of Object.entries(WILD)) copy[f] = city[f].map((x, i) => (i >= idx ? v : x));
  return copy;
}

const FORWARD_CASES = [
  ['a week', { hazard: 'heat', threshold: 38, month: 7, day: 1, days: 7 }, 'yes'],
  ['the other side', { hazard: 'rain', threshold: 30, month: 3, day: 15, days: 7 }, 'no'],
  // Almost a year long: last year's window, shifted by 3 weeks, runs past this year's sale date. Year labels alone would leak.
  ['a window near a year long', { hazard: 'rain', threshold: 2500, month: 3, day: 1, days: 350 }, 'yes'],
  ['a season across the new year', { hazard: 'cold', threshold: 3, season: { startMonth: 11, endMonth: 2 } }, 'yes'],
  ['per day, weekends', { hazard: 'rain', threshold: 15, season: { startMonth: 6, endMonth: 8 }, perDay: true, dows: [0, 6] }, 'yes'],
];

for (const [name, contract, side] of FORWARD_CASES) {
  test(`walk-forward no look-ahead: wrecking weather from a sale date on never moves that year's price (${name})`, () => {
    const city = noisyCity();
    const opts = { side, lossPerEvent: 1000, payoutPerEvent: 1000 };
    const base = replayCoverForward(city, contract, opts);
    assert.ok(base.rows.length >= 3, 'has years to test');
    assert.ok(base.rows.every((r) => r.historyYears >= 5));
    let moved = 0;
    for (const row of base.rows) {
      const { month, day } = contract.season ? { month: contract.season.startMonth, day: 1 } : contract;
      const sale = dateToIdx(city, row.year, month, day) - base.leadDays;
      const after = replayCoverForward(wreckFrom(city, sale), contract, opts).rows;
      for (const earlier of base.rows.filter((r) => r.year <= row.year)) {
        const same = after.find((r) => r.year === earlier.year);
        if (!same) continue; // a year's own window can go unsettled once its days are wrecked
        assert.equal(same.price, earlier.price, `${name}: selling ${earlier.year}, wrecked from ${row.year}`);
        assert.equal(same.chance, earlier.chance);
      }
      // Wrecking a year before the sale must move the price, or the check above proves nothing.
      const before = replayCoverForward(wreckFrom(city, sale - 800), contract, opts).rows.find((r) => r.year === row.year);
      if (before && before.price !== row.price) moved++;
    }
    assert.ok(moved > 0, 'prices do read the earlier weather');
  });
}

test('walk-forward: worked by hand on both sides, losing years named', () => {
  const city = makeCity();
  setDay(city, 'tmax', '2021-07-02', 40);
  setDay(city, 'tmax', '2023-07-03', 40);
  const contract = { hazard: 'heat', threshold: 35, month: 7, day: 1, days: 3, shift: 0 };
  const yes = replayCoverForward(city, contract, { lossPerEvent: 1000, payoutPerEvent: 1000, quote: () => 0.2 });
  assert.deepEqual(yes.rows.map((r) => r.year), [2020, 2021, 2022, 2023, 2024, 2025].filter((y) => y < 2025));
  const y2021 = yes.rows.find((r) => r.year === 2021);
  assert.deepEqual([y2021.payout, y2021.premium, y2021.fee, y2021.sellerNet, y2021.netWithCover], [1000, 202, 2, -800, -202]);
  assert.deepEqual(yes.lostYears, [2021, 2023]);
  // 5 years at $200 collected, $2,000 paid.
  assert.equal(yes.collected, 1000);
  assert.equal(yes.lossRatio, 2);
  // The no side pays in the years it stayed cool.
  const no = replayCoverForward(city, contract, { side: 'no', lossPerEvent: 1000, payoutPerEvent: 1000, quote: () => 0.8 });
  assert.deepEqual(no.rows.map((r) => r.hits), [1, 0, 1, 0, 1]);
  assert.deepEqual(no.lostYears, [2020, 2022, 2024]);
  // The history for 2021 holds 2015..2020, and 2020 stayed cool, so it prices 0 for yes and 1 for no.
  assert.equal(no.rows[1].chance, 1);
});

test('walk-forward: a per-day year charges every day that counts and pays only days with data', () => {
  const city = makeCity();
  setDay(city, 'rain', '2022-07-04', 30);
  setDay(city, 'rain', '2022-07-05', 30);
  const contract = { hazard: 'rain', threshold: 20, season: { startMonth: 7, endMonth: 7 }, perDay: true };
  city.rain = city.rain.slice();
  city.rain[dateToIdx(city, 2022, 7, 10)] = null;
  const yes = replayCoverForward(city, contract, { lossPerEvent: 100, payoutPerEvent: 100, quote: () => 0.1 }).rows.find((r) => r.year === 2022);
  assert.deepEqual([yes.counted, yes.hits, yes.payout], [31, 2, 200]);
  close(yes.premium, 31 * 100 * 0.1 * 1.01, 0.01);
  const no = replayCoverForward(city, contract, { side: 'no', lossPerEvent: 100, payoutPerEvent: 100, quote: () => 0.9 }).rows.find((r) => r.year === 2022);
  assert.equal(no.hits, 28); // 30 days with data, 2 of them wet
});

// ---------- the cost rule: cover should cost at most half of a bad year ----------

const realCity = (id) => JSON.parse(readFileSync(new URL(`./${cityTablePath(id)}`, import.meta.url)));
const BUSINESSES = ['Rooftop bar', 'Flood-repair contractor', 'Ski resort', 'Wheat farm', 'Home insurer', 'Delivery riders'];

function templateHedges(city, business) {
  const place = { name: city.name, lat: city.lat, lon: city.lon };
  return fallbackHedges({ business, place, climate: suggestThresholds(city) }).hedges
    .map((raw) => validateHedge(raw)).filter((c) => c.ok).map((c) => c.hedge);
}

test('cost rule on real tables: a suggested hedge never costs a whole bad year, and no line moved to or offered costs over half of one', () => {
  let checked = 0;
  let offers = 0;
  for (const id of ['tokyo', 'london', 'mumbai']) {
    const city = realCity(id);
    const opts = { years: 10, placeName: city.name };
    for (const business of BUSINESSES) {
      for (const hedge of templateHedges(city, business)) {
        const placed = placeLine(city, hedge, opts);
        if (!placed) continue;
        const where = `${id} ${business} ${hedge.hazard}`;
        const atLine = withLine(hedge, placed.threshold);
        const share = hedgeReplay(city, atLine, opts).costShare;
        if (!placed.dropped) {
          checked++;
          assert.ok(share === null || share < 1, `${where}: suggested at ${share} of a bad year`);
        }
        if (placed.movedForCost) assert.ok(share !== null && share <= MAX_COST_SHARE, `${where}: moved for cost, still ${share}`);
        const offer = lineAdvice(city, atLine, opts);
        if (!offer) continue;
        offers++;
        const offered = hedgeReplay(city, withLine(hedge, offer.line), opts).costShare;
        assert.ok(offered !== null && offered <= MAX_COST_SHARE, `${where}: offered line ${offer.line} costs ${offered}`);
      }
    }
  }
  assert.ok(checked > 20 && offers > 5, `hedges were checked: ${checked}, ${offers}`);
});

test('cost rule: a quote cost line and the cost share agree, so a cover over the limit cannot pass unflagged', () => {
  const city = makeCity();
  for (const y of [2017, 2020]) setDay(city, 'rain', `${y}-07-04`, 30);
  setDay(city, 'rain', '2020-07-11', 30); // worst year: 2 days
  // Per day on weekdays only: premium and quote cost must count the same days.
  const perDay = validateHedge({ hazard: 'rain', threshold: 20, monthFrom: 7, monthTo: 7, days: 'season', perDay: true, dows: [1, 2, 3, 4, 5, 6], side: 'yes', lossPerEvent: 100 }).hedge;
  const replay = hedgeReplay(city, perDay, { years: 10, placeName: 'X' });
  const fair = fairValue(city, perDay.contract, new Date(), null);
  const cost = quoteCost(replay.priceUsed, 0.01 * replay.priceUsed, 100, fair.seasonDays);
  const dearest = Math.max(...replay.rows.map((r) => r.premium));
  // A year can have 26 or 27 days that count; the quote uses the coming year's.
  assert.ok(Math.abs(cost - dearest) <= 100 * replay.priceUsed * 1.01 * 2, `${cost} vs ${dearest}`);
  close(quoteCostShare(dearest, replay), replay.costShare);
  // Past the limit: the replay says so, and a no-side cover that nearly always pays is caught too.
  const common = validateHedge({ hazard: 'heat', threshold: 35, monthFrom: 7, monthTo: 7, days: 'season', side: 'no', lossPerEvent: 1000 }).hedge;
  setDay(city, 'tmax', '2019-07-10', 40);
  const noReplay = hedgeReplay(city, common, { years: 10, placeName: 'X' });
  assert.ok(noReplay.costShare > MAX_COST_SHARE);
  assert.equal(overCostLimit(common, noReplay), true);
});

// ---------- the vault: $1 for every $1 ----------

test('vault: on real windows the most it can lose never passes the $1 per $1 it set aside, at any leverage', () => {
  const rng = makeRng(99);
  const pick = (xs) => xs[Math.floor(rng() * xs.length)];
  let taken = 0;
  let gaps = 0;
  for (const id of ['london', 'mumbai', 'tokyo']) {
    const city = realCity(id);
    for (let i = 0; i < 500; i++) {
      const h = pick(HAZARDS);
      const days = h.defaultWindowDays;
      const start = Math.floor(rng() * (city.n - days));
      const contract = { hazard: h.id, threshold: lineNear(h, rng), startDate: idxToDate(city, start).iso, days };
      const size = pick([50, 100, 1000]);
      const r = simulateFuture(city, contract, start, { side: pick(['long', 'short']), size, leverage: pick([2, 3, 5, 10]), reserve: pick([0, 0, 20]), leadDays: pick([0, 7, 14]) });
      if (!r) continue;
      assert.ok(r.vaultBacking >= size, `backing ${r.vaultBacking} on size ${size}`);
      if (!r.vault) continue;
      taken++;
      if (r.vault.gapLoss > 0) gaps++;
      assert.ok(r.vault.pnl >= -r.vaultBacking - 1e-6, `${id} ${h.id}: vault lost ${r.vault.pnl} on ${size}`);
    }
  }
  assert.ok(taken > 100 && gaps > 0, `real takeovers and gaps were tried: ${taken}, ${gaps}`);
});

function lineNear(h, rng) {
  const span = h.max - h.min;
  const steps = Math.round((rng() * span) / h.step / 3);
  const near = { heat: 30, cold: 0, rain: 30, dry: 20, snow: 5, wind: 60, calm: 20, monsoon: 300, drought: 200, swing: 8 }[h.id];
  const line = near + (rng() < 0.5 ? -1 : 1) * Math.min(steps, 6) * h.step;
  return Math.min(h.max, Math.max(h.min, line));
}

test('vault: a position bigger than the cash can back is refused, not run under-backed', () => {
  const city = makeCity();
  const contract = { hazard: 'heat', threshold: 35, startDate: '2019-07-01', days: 7 };
  const start = dateToIdx(city, 2019, 7, 1);
  assert.equal(simulateFuture(city, contract, start, { size: SIM_VAULT_CASH }).refused, undefined);
  const over = simulateFuture(city, contract, start, { size: SIM_VAULT_CASH + 1 });
  assert.equal(over.refused, true);
  assert.equal(over.path, undefined);
  assert.equal(simulateFuture(city, contract, start, { size: 101, vaultCash: 100 }).refused, true);
  assert.equal(vaultRoom(100, 40), 60);
  assert.equal(vaultRoom(100, 140), 0);
});

// ---------- burst contracts are not offered on this data ----------

test('bursts cannot reach a page: not suggested, not priced, not in the schema, for any business anywhere', () => {
  for (const hazard of ['burst1h', 'burst3h']) {
    assert.throws(() => getHazard(hazard));
    assert.equal(validateHedge({ ...goodHedge, hazard }).ok, false);
  }
  assert.ok(!buildSchema().properties.hedges.items.properties.hazard.enum.some((id) => id.startsWith('burst')));
  const words = 'bar farm roof flood insurer repair shop hotel airline courier stadium festival construction ski solar plumber something'.split(' ');
  for (const lat of [51, 19, -33]) for (const business of words) {
    const place = { name: 'X', lat, lon: 0 };
    for (const h of fallbackHedges({ business, place, climate: {} }).hedges) {
      assert.ok(validateHedge(h).ok, `${business}: ${h.hazard}`);
    }
  }
  const mock = JSON.parse(readFileSync(new URL('./public/mock-hedges.json', import.meta.url)));
  assert.ok(!JSON.stringify(mock).toLowerCase().includes('burst'));
});

// ---------- the one history setting ----------

test('long tables: only the latest years set the price, so old cold years cannot leak back in', () => {
  const long = noisyCity({ start: '2000-01-01', n: 9436 });
  long.poolYears = 10;
  const contract = { hazard: 'heat', threshold: 34, month: 7, day: 1, days: 7 };
  const base = fairValue(long, contract, '2026-01-10', null);
  assert.equal(base.years, 10);
  // Wrecking anything before the latest 10 years changes nothing. Inside them it does.
  const early = { ...long, tmax: long.tmax.map((v, i) => (i < dateToIdx(long, 2014, 1, 1) ? 55 : v)) };
  assert.equal(fairValue(early, contract, '2026-01-10', null).p, base.p);
  assert.equal(climateProb(early, 'heat', 34, 7, 1, 7).p, climateProb(long, 'heat', 34, 7, 1, 7).p);
  const recent = { ...long, tmax: long.tmax.map((v, i) => (i >= dateToIdx(long, 2020, 1, 1) ? 55 : v)) };
  assert.notEqual(fairValue(recent, contract, '2026-01-10', null).p, base.p);
  // Year by year it holds too: the walk-forward row for 2024 reads 10 years, none after its sale date.
  const row = replayCoverForward(long, contract, { lossPerEvent: 100, years: [2024] }).rows[0];
  assert.equal(row.historyYears, 10);
  assert.equal(replayCoverForward(early, contract, { lossPerEvent: 100, years: [2024] }).rows[0].price, row.price);
});

test('history setting: any-point history only asks our Worker, the Worker only asks NASA POWER, for the set span', async () => {
  // A request to a service that is not cleared would put the build back on non-commercial data without anyone noticing.
  const asked = [];
  const real = globalThis.fetch;
  try {
    globalThis.fetch = (url) => { asked.push(String(url)); return Promise.resolve({ ok: false, status: 503 }); };
    for (const viaServer of [false, true]) await fetchHistoryDetailed(35, 139, undefined, { viaServer });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(asked.length, 2);
  for (const url of asked) {
    assert.ok(url.startsWith('./api/history?'), url);
    assert.equal(new URL(url, 'https://x.test/').searchParams.get('history'), HISTORY_SETTING);
  }
  const upstream = new URL(historyDailyUrl(35, 139));
  assert.equal(upstream.host, 'power.larc.nasa.gov');
  assert.equal(upstream.searchParams.get('start'), HISTORY.start.replaceAll('-', ''));
  assert.equal(upstream.searchParams.get('end'), HISTORY.end.replaceAll('-', ''));
  assert.notEqual(historyServerPath(35, 139, 'power'), historyServerPath(35, 139, 'other'));
});

// ---------- the cleared build: no non-cleared source, no forecast ----------

test('guard: nothing the site serves or runs mentions open-meteo', () => {
  const hits = [];
  const walk = (url) => {
    for (const name of readdirSync(url)) {
      const child = new URL(name, url);
      if (statSync(child).isDirectory()) walk(new URL(`${name}/`, url));
      else if (readFileSync(child, 'latin1').toLowerCase().includes('open-meteo')) hits.push(child.pathname);
    }
  };
  walk(new URL('./public/', import.meta.url));
  walk(new URL('./src/', import.meta.url));
  if (readFileSync(new URL('./engine.js', import.meta.url), 'latin1').toLowerCase().includes('open-meteo')) hits.push('engine.js');
  assert.deepEqual(hits, []);
});

test('no forecast source: fetchEnsemble sends no request, so the price is past weather at every lead', async () => {
  assert.equal(FORECAST_SOURCE, 'none');
  let calls = 0;
  const real = globalThis.fetch;
  const city = noisyCity({ start: '2015-01-01', n: 4000 });
  try {
    globalThis.fetch = () => { calls++; return Promise.reject(new Error('should not be called')); };
    const forecast = await fetchEnsemble({ lat: 51.5, lon: -0.1, tz: 'Europe/London' });
    assert.equal(forecast, null);
    assert.equal(calls, 0);
    // Lead 0, inside a week, inside two weeks, and far out: all climate, none weighted to a forecast.
    for (const today of ['2025-07-01', '2025-06-28', '2025-06-20', '2025-03-01']) {
      const f = fairValue(city, { hazard: 'heat', threshold: 34, month: 7, day: 1, days: 7 }, today, forecast);
      assert.equal(f.source, 'climate', today);
      assert.equal(f.w, 0);
      assert.equal(f.p, f.climateP);
    }
  } finally {
    globalThis.fetch = real;
  }
});

const POWER_CACHE = new URL('../../data/cache/wxprice/power/', import.meta.url);

test('POWER tables: the shipped London table is what tableFromNasaDaily makes from the cached file, and what a live answer makes', { skip: !existsSync(new URL('london_c.npz', POWER_CACHE)) && 'no local POWER cache' }, async () => {
  // If the shipped file and the live path disagree, a click next to London and the London marker would price differently.
  const { powerJsonFromCache } = await import('./tools/build-power-tables.mjs');
  const json = powerJsonFromCache(new URL('london_c.npz', POWER_CACHE).pathname);
  const shipped = realCity('london');
  const made = tableFromNasaDaily(json, { id: 'london' });
  for (const k of [...FIELDS, 'start', 'n']) assert.deepEqual(shipped[k], made[k], k);
  assert.equal(shipped.start, HISTORY.start);
  assert.equal(shipped.poolYears, HISTORY.poolYears);
  // No hourly data: the burst columns are empty, and the wind hazard reads the day's top wind.
  assert.ok(shipped.r1h.every((v) => v === null) && shipped.r3h.every((v) => v === null));
  assert.deepEqual(shipped.gust, shipped.wind);
  // The live path: the same JSON through the Worker gives the same columns.
  const real = globalThis.fetch;
  try {
    globalThis.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(json) });
    const live = (await fetchHistoryDetailed(51.507, -0.128)).table;
    for (const k of [...FIELDS, 'start', 'n']) assert.deepEqual(live[k], shipped[k], k);
    assert.equal(live.poolYears, shipped.poolYears);
  } finally {
    globalThis.fetch = real;
  }
});

test('place search: local GeoNames list gives the right big city first, with a time zone, and never more than 5', () => {
  const places = parseGazetteer(JSON.parse(readFileSync(new URL('./data/places.json', import.meta.url), 'utf8')));
  const top = (term) => searchPlaces(places, term);
  const cases = [
    ['London', 'GB', 'Europe/London', 51.5, -0.13],
    ['New York', 'US', 'America/New_York', 40.7, -74.0],
    ['Sao Paulo', 'BR', 'America/Sao_Paulo', -23.5, -46.6], // ASCII spelling finds São Paulo
    ['Mumbai', 'IN', 'Asia/Kolkata', 19.1, 72.9],
  ];
  for (const [term, cc, tz, lat, lon] of cases) {
    const r = top(term);
    assert.ok(r.length >= 1 && r.length <= 5, term);
    assert.equal(r[0].country_code, cc, `${term}: ${r[0].name}, ${r[0].country}`);
    assert.equal(r[0].timezone, tz, term);
    assert.ok(Math.abs(r[0].latitude - lat) < 0.3 && Math.abs(r[0].longitude - lon) < 0.3, `${term}: ${r[0].latitude}, ${r[0].longitude}`);
    for (const x of r) assert.ok(Number.isFinite(x.latitude) && Number.isFinite(x.longitude) && typeof x.timezone === 'string' && typeof x.name === 'string', term);
  }
  // Names that start with the term come before names that only hold it.
  const mumbai = top('mumbai');
  const firstInside = mumbai.findIndex((x) => !x.name.toLowerCase().startsWith('mumbai'));
  if (firstInside >= 0) assert.ok(mumbai.slice(firstInside).every((x) => !x.name.toLowerCase().startsWith('mumbai')));
  assert.deepEqual(top('x'), []);
  assert.deepEqual(top('zzzzqqq'), []);
});

test('settlement data: the file the settlement page reads has what it needs, and its pooled numbers add up from its rows', () => {
  // A missing field shows "n/a" or breaks the page; a pooled number that is not the sum of its rows would mislead.
  const d = JSON.parse(readFileSync(new URL('./data/backtest.json', import.meta.url), 'utf8'));
  const ORDER = ['heat', 'cold', 'wet', 'dry', 'snow'];
  assert.match(d.meta.model_source, /NASA POWER/);
  assert.ok(d.rain_burst === null || Array.isArray(d.rain_burst?.stations));
  assert.ok(Array.isArray(d.rows) && d.rows.length > 0);
  const frac = (x) => x === null || (Number.isFinite(x) && x >= 0 && x <= 1);
  const ci = (c) => Array.isArray(c) && c.length === 2 && c.every(frac) && c[0] <= c[1];
  for (const r of d.rows) {
    const where = `${r.city} ${r.contract}`;
    assert.ok(ORDER.includes(r.contract) && typeof r.name === 'string' && typeof r.city === 'string', where);
    assert.ok(['ok', 'not_enough_data', 'not_applicable'].includes(r.status), where);
    assert.ok(Array.isArray(r.flags), where);
    if (r.status !== 'ok') { assert.ok(typeof r.reason === 'string' && r.reason.length > 0, where); continue; }
    assert.ok(Number.isFinite(r.threshold) && typeof r.unit === 'string' && typeof r.station_name === 'string' && Number.isFinite(r.distance_km), where);
    for (const m of [r, r.aligned]) {
      assert.ok(Number.isInteger(m.n_days) && m.n_days > 0, where);
      for (const k of ['base_rate_model', 'base_rate_station', 'mismatch', 'p_model_given_station', 'p_station_given_model']) assert.ok(frac(m[k]), `${where} ${k}`);
      for (const k of ['mismatch_ci', 'p_model_given_station_ci']) assert.ok(m[k] === null || ci(m[k]), `${where} ${k}`);
      assert.ok(m.n_both_pay <= Math.min(m.n_station_pays, m.n_model_pays), where);
    }
    assert.ok([-1, 0, 1].includes(r.aligned_shift), where);
  }
  for (const k of ORDER) {
    const pool = d.pooled[k];
    if (!pool) continue;
    const ok = d.rows.filter((r) => r.contract === k && r.status === 'ok');
    assert.equal(pool.shift0.n_cities, ok.length, k);
    for (const [key, sum] of [['n_days', 'n_days'], ['n_station_pays', 'n_station_pays'], ['n_model_pays', 'n_model_pays'], ['n_both_pay', 'n_both_pay']]) {
      assert.equal(pool.shift0[key], ok.reduce((a, r) => a + r[sum], 0), `${k} ${key}`);
    }
    for (const w of ['shift0', 'aligned']) {
      const p = pool[w];
      assert.ok(frac(p.mismatch) && frac(p.p_model_given_station) && frac(p.p_station_given_model) && frac(p.mismatch_share_of_pay_days), `${k} ${w}`);
      for (const c of ['mismatch', 'p_model_given_station', 'p_station_given_model']) assert.ok(ci(p.ci_year_month[c]), `${k} ${w} ${c}`);
      assert.ok(ci(p.ci_city_and_year_month.p_model_given_station), `${k} ${w}`);
    }
  }
});
