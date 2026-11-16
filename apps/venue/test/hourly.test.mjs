import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeVenue, assertConserved, throwsCode, ask, buy, someLine, syntheticHourly } from '../test-kit/kit.mjs';
import { loadData } from '../src/catalogue.js';
import { getReading, meetsLine } from '../src/readings.js';
import { HOURLY_COLUMNS, cutHourly, hourIdx, hourlyStat } from '../src/hourly.js';

const HOURLY_READINGS = ['HEAT', 'COLD', 'RAIN', 'WIND', 'RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H'];
const HOURLY_ONLY = ['RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H'];
const HOUR = 3600000;

// The venue's places and daily tables, with the given hourly tables in place of the shipped ones.
const withHourly = (tables) => ({ ...loadData(), hourly: new Map(tables.map((t) => [t.place, t])) });
const copyHourly = (table) => ({ ...table, ...Object.fromEntries(HOURLY_COLUMNS.map((key) => [key, table[key].slice()])) });

test('shipped hourly tables: 20 US places, one regular UTC hour grid each, read lazily and once, folder under 25 MB', () => {
  const dir = fileURLToPath(new URL('../data/hourly/', import.meta.url));
  const { venue } = makeVenue();
  const places = venue.meta().places;
  const hourly = places.filter((p) => p.hourly).map((p) => p.id);
  assert.equal(hourly.length, 20);
  assert.deepEqual(hourly, loadData().cities.filter((c) => c.forecast === true).map((c) => c.id));
  assert.ok(places.filter((p) => !p.hourly).every((p) => !fs.existsSync(`${dir}${p.id}.json.gz`)));
  assert.ok(hourly.reduce((sum, id) => sum + fs.statSync(`${dir}${id}.json.gz`).size, 0) < 25e6);

  // Listing places, markets and presets, and a 400-day clock run with no hourly contract, read no hourly file.
  const store = venue.catalogue.hourly;
  const before = store.loads;
  venue.markets();
  venue.marketDetail('RAIN', { place: 'NYC', window: '2025W47' });
  venue.advance({ days: 400 });
  assert.equal(store.loads, before);

  const wantHours = (Date.UTC(2026, 10, 1) - Date.UTC(2015, 0, 1)) / HOUR;
  for (const id of hourly) {
    const raw = store.get(id);
    assert.equal(store.get(id), raw, 'the same object the second time');
    assert.deepEqual([raw.start, raw.n, raw.place], ['2015-01-01T00', wantHours, id]);
    assert.equal(raw.startMs, Date.UTC(2015, 0, 1));
    for (const key of HOURLY_COLUMNS) assert.equal(raw[key].length, wantHours, `${id}.${key}`);
    // Units: C, mm, km/h, hPa. A unit slip (F, inches, knots as km/h x 10, inches of mercury) lands outside these.
    const stats = (key) => {
      let n = 0, sum = 0, lo = Infinity, hi = -Infinity;
      for (const v of raw[key]) if (!Number.isNaN(v)) { n++; sum += v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      return { share: n / wantHours, mean: sum / n, lo, hi };
    };
    const [temp, rain, wind, gust, pres] = HOURLY_COLUMNS.map(stats);
    assert.ok(temp.share > 0.95 && temp.lo > -45 && temp.hi < 52 && temp.mean > 3 && temp.mean < 28, `${id} temp ${JSON.stringify(temp)}`);
    assert.ok(rain.share > 0.95 && rain.lo === 0 && rain.hi < 150 && rain.mean < 0.4, `${id} rain ${JSON.stringify(rain)}`);
    assert.ok(wind.share > 0.85 && wind.lo === 0 && wind.hi < 160 && wind.mean > 4 && wind.mean < 25, `${id} wind ${JSON.stringify(wind)}`);
    assert.ok(gust.share > 0.02 && gust.lo > 10 && gust.hi < 200, `${id} gust ${JSON.stringify(gust)}`);
    assert.ok(pres.share > 0.95 && pres.lo > 950 && pres.hi < 1060 && pres.mean > 1005 && pres.mean < 1022, `${id} pres ${JSON.stringify(pres)}`);
  }
  assert.equal(store.loads, before + 20, 'each file read once');
});

test('no look-ahead on hourly prices: blanking or faking every hour from 00:00Z of the clock changes nothing; a past hour does', () => {
  const simDate = '2025-11-10';
  const real = loadData().hourly.get('newyork');
  const cutAt = hourIdx(real, simDate, 0);
  assert.equal(cutAt, (Date.parse(`${simDate}T00:00:00Z`) - Date.UTC(2015, 0, 1)) / HOUR);
  const blank = copyHourly(real);
  const fake = copyHourly(real);
  for (let i = cutAt; i < real.n; i++) {
    for (const key of HOURLY_COLUMNS) blank[key][i] = NaN;
    fake.temp[i] = i % 2 ? 49 : -39;
    fake.rain[i] = 90;
    fake.wind[i] = i % 2 ? 140 : 0;
    fake.gust[i] = 190;
    fake.pres[i] = i % 3 ? 1050 : 955;
  }
  // The cut itself: a window that straddles 00:00Z of the clock is missing its later hours, whatever the table holds.
  for (const table of [real, fake]) {
    const cut = cutHourly(table, simDate);
    assert.equal(cut.n, cutAt);
    assert.equal(hourlyStat(cut, { field: 'temp', stat: 'max' }, cutAt - 3, 6), null);
    assert.equal(hourlyStat(cut, { field: 'temp', stat: 'max' }, cutAt - 6, 6), hourlyStat(cutHourly(real, simDate), { field: 'temp', stat: 'max' }, cutAt - 6, 6));
  }

  const venues = [real, blank, fake].map((table) => makeVenue({ simDate, data: withHourly([table]) }).venue);
  const windows = [{ window: '20251111H00x6' }, { window: '20251112H12x6' }, { start: '2025-11-11T00', hours: 72 }, { start: '2025-11-13T21', hours: 5 }];
  const dayWindows = [{ window: '20251111' }, { window: '2025W47' }, { start: '2025-11-11', days: 31 }];
  let quoted = 0;
  for (const id of HOURLY_READINGS) {
    const reading = getReading(id);
    for (const query of [...windows, ...(reading.hourlyOnly ? dayWindows : [])]) {
      const views = venues.map((v) => v.marketDetail(id, { place: 'NYC', ...query }));
      assert.deepEqual(views[1].lines, views[0].lines, `${id} ${JSON.stringify(query)} lines, blank`);
      assert.deepEqual(views[2].lines, views[0].lines, `${id} ${JSON.stringify(query)} lines, fake`);
      for (const line of [...views[0].lines.map((l) => l.line), reading.min + reading.step * 2]) {
        const prices = venues.map((v) => v.price(id, { place: 'NYC', line, ...query }));
        assert.equal(prices[0].method, 'HH-2.0');
        assert.deepEqual(prices[1], prices[0], `${id} ${line} ${JSON.stringify(query)} price, blank`);
        assert.deepEqual(prices[2], prices[0], `${id} ${line} ${JSON.stringify(query)} price, fake`);
        assert.ok(prices[0].history.length >= 5 && prices[0].history.every((r) => r.year < 2025), `history is earlier years only: ${id} ${JSON.stringify(query)} ${prices[0].history.map((r) => r.year)}`);
        const spec = query.window ?? (query.hours ? { start: query.start, hours: query.hours } : { start: query.start, days: query.days });
        const quotes = venues.map((v) => ask(v, { account: 'amy', market: id, place: 'NYC', line, window: spec, size: 250 }).quotes.map((q) => [q.maker, q.price, q.maxSize, q.parts, q.method]));
        assert.deepEqual(quotes[1], quotes[0]);
        assert.deepEqual(quotes[2], quotes[0]);
        quoted += quotes[0].length;
      }
    }
  }
  assert.ok(quoted > 60, `${quoted} quotes compared`);

  // The comparison has teeth: one changed hour a year earlier, inside the sample, does move the price.
  const past = copyHourly(real);
  past.temp[hourIdx(past, '2024-11-12', 14)] = 48;
  const moved = makeVenue({ simDate, data: withHourly([past]) }).venue.price('HEAT', { place: 'NYC', line: 40, window: '20251112H12x6' });
  const base = venues[0].price('HEAT', { place: 'NYC', line: 40, window: '20251112H12x6' });
  assert.equal(base.chance, 0);
  // HH-2.0 weighs the latest year most (0.5 ^ (years back / 7)): one window of about 306, in 2024, is about 0.0049.
  assert.ok(moved.chance > 0.0045 && moved.chance < 0.0053, `one 2024 window in about 306, year-weighted: ${moved.chance}`);
  assert.equal(moved.history.find((r) => r.year === 2024).value, 48);
});

test('method HH-1.0 (still an option) pools the same hours of the day, 15 days each way, in the latest 10 earlier years: about 300 samples', () => {
  const { venue } = makeVenue({ houseMethod: 'H-1.0' });
  for (const [id, code] of [['HEAT', '20251112H12x6'], ['RAIN-1H', '20251113H00x6'], ['PRESSURE-3H', '20251111H18x6']]) {
    const market = venue.market(id);
    const window = venue.price(id, { place: 'CHI', line: market.reading.min, window: code }).window;
    const sample = venue.catalogue.sample(market.reading, 'chicago', window, venue.simDate);
    assert.equal(sample.years, 10);
    assert.ok(sample.values.length > 290 && sample.values.length <= 310, `${id}: ${sample.values.length} samples`);
  }
  // Written out again for one line: the share of those windows (2015 to 2024, 28 Oct to 27 Nov, 12:00 to 18:00 UTC)
  // whose highest hourly temperature reached 15 C.
  const table = loadData().hourly.get('chicago');
  let hits = 0;
  let n = 0;
  for (let year = 2015; year <= 2024; year++) {
    for (let shift = -15; shift <= 15; shift++) {
      const first = (Date.UTC(year, 10, 12 + shift, 12) - Date.UTC(2015, 0, 1)) / HOUR;
      const hours = [...table.temp.slice(first, first + 6)].filter((v) => !Number.isNaN(v));
      if (hours.length < 6) continue; // one missing hour in six is over 10%
      n++;
      if (Math.max(...hours) >= 15) hits++;
    }
  }
  assert.equal(venue.price('HEAT', { place: 'CHI', line: 15, window: '20251112H12x6' }).chance, Math.round((hits / n) * 1e4) / 1e4);
});

// Two days of made-up hours from 2025-11-12T00, with gaps, laid over a synthetic table.
function plantedTable() {
  const table = syntheticHourly('newyork', { seed: 5 });
  const at = hourIdx(table, '2025-11-12', 0);
  const span = { temp: [], rain: [], wind: [], gust: [], pres: [] };
  for (let h = 0; h < 54; h++) {
    span.temp.push(Math.round((8 + 6 * Math.sin(h / 3.7) + (h % 5) * 0.7) * 10) / 10);
    span.rain.push(h % 7 === 3 ? Math.round((1.3 + (h % 4) * 2.1) * 100) / 100 : h % 11 === 0 ? 0.25 : 0);
    span.wind.push(Math.round((12 + 9 * Math.sin(h / 2.1) + (h % 3) * 4) * 10) / 10);
    span.gust.push(h % 4 === 1 ? Math.round((30 + (h % 9) * 3.5) * 10) / 10 : null);
    span.pres.push(Math.round((1012 - 0.9 * h + 5 * Math.sin(h / 1.9)) * 10) / 10);
  }
  for (const h of [30, 40]) for (const key of HOURLY_COLUMNS) span[key][h] = null; // 2 hours of 48 missing: under 10%
  span.wind[45] = null; // a reported gust with no wind speed still counts for the peak
  span.gust[45] = 66.6;
  for (const key of HOURLY_COLUMNS) for (let h = 0; h < 54; h++) table[key][at + h] = span[key][h] === null ? NaN : span[key][h];
  return { table, span };
}

// The settlement value of each hourly reading, recomputed here from plain lists (null = missing). No venue code.
const round6 = (x) => Math.round(x * 1e6) / 1e6;
const pairs = (xs, reach, move) => {
  let best = 0;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j <= i + reach && j < xs.length; j++) if (xs[i] !== null && xs[j] !== null) best = Math.max(best, move(xs[i], xs[j]));
  return best;
};
const RECOMPUTE = {
  HEAT: (s) => Math.max(...s.temp.filter((v) => v !== null)),
  COLD: (s) => Math.min(...s.temp.filter((v) => v !== null)),
  RAIN: (s) => (s.rain.filter((v) => v !== null).reduce((a, v) => a + v, 0) * s.rain.length) / s.rain.filter((v) => v !== null).length,
  WIND: (s) => Math.max(...s.gust.map((g, i) => g ?? s.wind[i]).filter((v) => v !== null)),
  'RAIN-1H': (s) => Math.max(...s.rain.filter((v) => v !== null)),
  'TEMP-3H': (s) => pairs(s.temp, 3, (a, b) => Math.abs(b - a)),
  'WIND-1H': (s) => pairs(s.wind, 1, (a, b) => b - a),
  'PRESSURE-3H': (s) => pairs(s.pres, 3, (a, b) => a - b),
};
const slice = (span, from, hours) => Object.fromEntries(HOURLY_COLUMNS.map((key) => [key, span[key].slice(from, from + hours)]));

test('settlement on the hourly table: each hourly reading, on hour windows and day windows, equals an independent recompute', () => {
  const { table, span } = plantedTable();
  const { venue } = makeVenue({ data: withHourly([table]) });
  venue.faucet({ account: 'amy' });
  // [market, window spec, first planted hour, hours, settles on]
  const cases = [];
  for (const id of HOURLY_READINGS) cases.push([id, { code: '20251112H06x6' }, 6, 6, '2025-11-13']);
  for (const id of HOURLY_ONLY) cases.push([id, { start: '2025-11-12', days: 2 }, 0, 48, '2025-11-14']);
  for (const id of ['HEAT', 'COLD', 'RAIN', 'WIND', 'PRESSURE-3H', 'TEMP-3H']) cases.push([id, { start: '2025-11-12T21', hours: 26 }, 21, 26, '2025-11-14']); // past midnight, with a missing hour
  cases.push(['TEMP-3H', { start: '2025-11-12T09', hours: 1 }, 9, 1, '2025-11-13']); // one hour holds no change

  const expected = new Map();
  for (const [id, window, from, hours, settlesOn] of cases) {
    const reading = getReading(id);
    const value = round6(RECOMPUTE[id](slice(span, from, hours)));
    // A line on the grid at or just under the value (or the nearest end of the grid), so both outcomes occur.
    const steps = Math.round((reading.max - reading.min) / reading.step);
    const k = Math.max(0, Math.min(steps, Math.floor((value - reading.min) / reading.step) + (cases.indexOf(cases.find((c) => c[0] === id && c[1] === window)) % 2)));
    const line = Math.round((reading.min + k * reading.step) * 1000) / 1000;
    const request = ask(venue, { account: 'amy', market: id, place: 'NYC', line, window, size: 100 });
    assert.equal(request.expiresIn, 120, `${id} quote life`);
    for (const quote of request.quotes.filter((q) => q.maker === 'house')) assert.deepEqual([quote.method, quote.tier], ['HH-2.0', 'B']);
    expected.set(request.legs[0].contractKey, { id, value, hit: meetsLine(reading, value, line), settlesOn });
  }
  assert.equal(expected.size, cases.length);
  assert.equal(expected.get('TEMP-3H@NYC:1:20251112H09x1').value, 0);
  assert.equal(round6(RECOMPUTE.WIND(slice(span, 21, 26))), 66.6);
  // One bought position, to see the money follow the hourly outcome.
  const heatLine = someLine(venue, 'HEAT', 'NYC', '20251112H12x6');
  const bought = buy(venue, { account: 'amy', market: 'HEAT', place: 'NYC', line: heatLine, window: '20251112H12x6', size: 100, maker: 'house' });
  assert.equal(venue.vaultView().exposure.byWindow[0].key, '2025-11', 'the window bucket is the month of the start');
  const heatValue = round6(RECOMPUTE.HEAT(slice(span, 12, 6)));
  expected.set(bought.position.contractKey, { id: 'HEAT', value: heatValue, hit: heatValue >= heatLine, settlesOn: '2025-11-13' });

  // Sale closes when the clock reaches the start date; nothing settles before the last hour has passed.
  const first = venue.advance({ days: 2 });
  assert.deepEqual([first.simDate, first.settled.length, first.voided.length], ['2025-11-12', 0, 0]);
  throwsCode(() => ask(venue, { account: 'amy', market: 'HEAT', place: 'NYC', line: 10, window: '20251112H18x6', size: 100 }), 'closed_for_sale');
  assert.equal(venue.price('HEAT', { place: 'NYC', line: heatLine, window: '20251112H12x6' }).status, 'running');
  const seen = new Map();
  for (const day of ['2025-11-13', '2025-11-14']) {
    const out = venue.advance({ days: 1 });
    assert.equal(out.voided.length, 0);
    for (const row of out.settled) seen.set(row.contractKey, { ...row, on: day });
  }
  assert.equal(seen.size, expected.size);
  let hits = 0;
  for (const [key, want] of expected) {
    const got = seen.get(key);
    assert.ok(got, `${key} did not settle`);
    assert.ok(Math.abs(got.value - want.value) < 1e-6, `${key}: settled at ${got.value}, recomputed ${want.value}`);
    assert.deepEqual([got.hit, got.on], [want.hit, want.settlesOn], key);
    hits += got.hit ? 1 : 0;
  }
  assert.ok(hits >= 5 && hits <= expected.size - 5, `${hits} of ${expected.size} hit: both outcomes are covered`);
  const position = venue.account('amy').positions.find((p) => p.id === bought.position.id);
  assert.deepEqual([position.status, position.payout], ['settled', expected.get(position.contractKey).hit ? 100 : 0]);
  assertConserved(venue);
});

test('an hourly contract is void when more than 10% of its hours are missing, and everyone is refunded', () => {
  const table = syntheticHourly('newyork', { seed: 6 });
  const at = hourIdx(table, '2025-11-12', 0);
  table.temp[at + 8] = NaN; // 1 of 6 hours in the 06:00 block: void. 1 of 24 on the day: fine.
  for (const h of [26, 30, 33, 41, 44]) table.rain[at + h] = NaN; // 5 of the 48 hours of 12 to 13 Nov: void. 4 of the first 42: fine.
  const { venue } = makeVenue({ data: withHourly([table]) });
  venue.faucet({ account: 'amy' });
  const walletBefore = venue.account('amy').wallet;
  const voided = buy(venue, { account: 'amy', market: 'COLD', place: 'NYC', line: someLine(venue, 'COLD', 'NYC', '20251112H06x6'), window: '20251112H06x6', size: 200, maker: 'house' });
  ask(venue, { account: 'amy', market: 'HEAT', place: 'NYC', line: 10, window: { start: '2025-11-12T00', hours: 24 }, size: 50 });
  ask(venue, { account: 'amy', market: 'RAIN-1H', place: 'NYC', line: 2, window: { start: '2025-11-12', days: 2 }, size: 50 });
  ask(venue, { account: 'amy', market: 'RAIN', place: 'NYC', line: 2, window: { start: '2025-11-12T00', hours: 42 }, size: 50 });
  assert.ok(venue.account('amy').wallet < walletBefore);
  const out = venue.advance({ days: 4 });
  assert.deepEqual(out.voided.map((v) => v.contractKey).sort(), [voided.position.contractKey, 'RAIN-1H@NYC:2:20251112D2'].sort());
  assert.deepEqual(out.settled.map((s) => s.contractKey).sort(), ['HEAT@NYC:10:20251112H00x24', 'RAIN@NYC:2:20251112H00x42']);
  const position = venue.account('amy').positions[0];
  assert.equal(position.status, 'void');
  assert.equal(venue.account('amy').wallet, walletBefore, 'price and fee came back');
  assertConserved(venue);
});

test('who takes hours: bad_request for a reading that does not, no_fill_tier where there is no hourly table, and the window limits', () => {
  const { venue } = makeVenue({ data: withHourly([syntheticHourly('newyork')]) });
  const leg = { account: 'amy', market: 'HEAT', place: 'NYC', line: 10, window: { start: '2025-11-12T06', hours: 6 }, side: 'yes', size: 100 };
  assert.equal(venue.rfq(leg).legs[0].contractKey, 'HEAT@NYC:10:20251112H06x6');
  assert.deepEqual(venue.meta().places.filter((p) => p.hourly).map((p) => p.id), ['newyork']);
  assert.deepEqual(venue.meta().readings.filter((r) => r.hours).map((r) => r.id).sort(), [...HOURLY_READINGS].sort());
  for (const id of HOURLY_ONLY) assert.equal(venue.meta().readings.find((r) => r.id === id).fillable, true);
  const refused = [
    [{ market: 'SNOW', line: 5 }, 'bad_request'], [{ market: 'HEAT-JUMP', line: 5 }, 'bad_request'], [{ market: 'RAIN-1DMAX', line: 5 }, 'bad_request'], [{ market: 'DRY-RUN', line: 5 }, 'bad_request'],
    [{ market: 'SNOW-1H', line: 5 }, 'no_fill_tier'], [{ market: 'LIGHTNING-RATE', line: 5 }, 'no_fill_tier'],
    // A place with no hourly table: an hourly reading on any window, and an hour window on any reading.
    [{ market: 'RAIN-1H', place: 'LON', line: 2, window: { code: '2025W47' } }, 'no_fill_tier'], [{ market: 'PRESSURE-3H', place: 'MIA', line: 2 }, 'no_fill_tier'], [{ place: 'LON' }, 'no_fill_tier'],
    // Window limits.
    [{ window: { start: '2025-11-12T06', hours: 73 } }, 'bad_request'], [{ window: { start: '2025-11-12T06', hours: 0 } }, 'bad_request'], [{ window: { start: '2025-11-12T24', hours: 2 } }, 'bad_request'],
    [{ window: { start: '2025-11-12', hours: 6 } }, 'bad_request'], [{ window: { code: '20251112H06x99' } }, 'bad_request'], [{ window: { start: '2025-11-12T06', hours: 6, days: 1 } }, 'bad_request'],
    [{ market: 'TEMP-3H', line: 3, window: { start: '2025-12-01', days: 32 } }, 'bad_request'], [{ market: 'WIND-1H', line: 4, window: { code: '2026Q1' } }, 'bad_request'],
    [{ window: { start: '2025-11-10T18', hours: 6 } }, 'closed_for_sale'], [{ window: { start: '2026-10-31T20', hours: 6 } }, 'closed_for_sale'],
  ];
  const contracts = venue.contracts.size;
  for (const [change, code] of refused) throwsCode(() => venue.rfq({ ...leg, ...change }), code);
  assert.equal(venue.contracts.size, contracts, 'a refused request leaves no contract');
  // Allowed: an hourly reading on a day, a week and a 31-day month; 1 hour and 72 hours.
  for (const window of [{ code: '20251112' }, { code: '2025W47' }, { code: '2025M12' }]) assert.equal(venue.rfq({ ...leg, market: 'RAIN-1H', line: 2, window }).legs[0].window.kind, window.code.includes('W') ? 'week' : window.code.includes('M') ? 'month' : 'day');
  assert.equal(venue.rfq({ ...leg, window: { start: '2025-11-12T23', hours: 1 } }).legs[0].window.label, '12 Nov 2025 23:00 to 13 Nov 2025 00:00 UTC (1 hour)');
  const long = venue.rfq({ ...leg, window: { start: '2025-11-11T00', hours: 72 } }).legs[0].window;
  assert.deepEqual([long.code, long.start, long.end, long.days, long.preset, long.startHour, long.hours], ['20251111H00x72', '2025-11-11', '2025-11-13', 3, false, 0, 72]);
  // Custom hours that equal a standard block are that preset; the same hours are the same contract.
  assert.equal(venue.rfq({ ...leg, window: { code: '20251112H06x6' } }).legs[0].window.preset, true);
  assert.equal(venue.contracts.has('HEAT@NYC:10:20251112H06x6'), true);
  // A day on the daily grid and the 24 hours of that day on the station table are different contracts.
  const day = venue.rfq({ ...leg, window: { code: '20251112' } }).legs[0];
  const day24 = venue.rfq({ ...leg, window: { start: '2025-11-12T00', hours: 24 } }).legs[0];
  assert.deepEqual([day.contractKey, day24.contractKey], ['HEAT@NYC:10:20251112', 'HEAT@NYC:10:20251112H00x24']);
  assert.match(venue.price('HEAT', { place: 'NYC', line: 10, window: '20251112' }).plain, /NASA POWER/);
  assert.match(venue.price('HEAT', { place: 'NYC', line: 10, window: '20251112H00x24' }).plain, /hourly station table/);

  // Read side: the price of a contract that cannot fill there says so, with no bid and no ask.
  const none = venue.price('RAIN-1H', { place: 'LON', line: 2, window: '2025W47' });
  assert.deepEqual([none.chance, none.bid, none.ask, none.tier, none.method], [null, null, null, 'C', null]);
  assert.match(none.tierReason, /no hourly station table/);
  assert.deepEqual(venue.marketDetail('RAIN-1H', { place: 'LON', window: '2025W47' }).lines, []);
  assert.match(venue.marketDetail('RAIN-1H', { place: 'NYC', window: '2025W47' }).source, /hourly station table/);
  assert.match(venue.marketDetail('RAIN', { place: 'NYC', start: '2025-11-12T06', hours: 6 }).source, /hourly station table/);
  assert.match(venue.marketDetail('RAIN', { place: 'NYC', window: '2025W47' }).source, /NASA POWER/);
  throwsCode(() => venue.price('SNOW', { place: 'NYC', line: 5, window: '20251112H06x6' }), 'bad_request');
  throwsCode(() => venue.marketDetail('TEMP-3H', { place: 'NYC', window: '2026Q1' }), 'bad_request');
  throwsCode(() => venue.price('HEAT', { place: 'NYC', line: 10, start: '2025-11-12T06', hours: 100 }), 'bad_request');
  // The forecast method is never asked about an hourly contract.
  const calls = [];
  venue.setForecast({ forecastPlaces: () => ['newyork'], forecastChance: (q) => { calls.push(q); return { chance: 0.5, disagree: 0, sources: ['a', 'b'] }; } });
  assert.equal(venue.price('HEAT', { place: 'NYC', line: 10, window: '20251112H06x6' }).method, 'HH-2.0');
  assert.equal(venue.price('RAIN-1H', { place: 'NYC', line: 2, window: '20251112' }).method, 'HH-2.0');
  assert.equal(calls.length, 0);
  assert.equal(venue.price('HEAT', { place: 'NYC', line: 10, window: '20251112' }).method, 'F-1.0');
});

test('hour presets: interest rests and matches on them, lapses when the day starts; four blocks in a row are a strip', () => {
  const { venue } = makeVenue({ data: withHourly([syntheticHourly('newyork')]) });
  for (const account of ['amy', 'bo']) venue.faucet({ account });
  const codes = venue.meta().presets.filter((w) => w.kind === 'hours').map((w) => w.code);
  assert.deepEqual(codes.slice(0, 5), ['20251111H00x6', '20251111H06x6', '20251111H12x6', '20251111H18x6', '20251112H00x6']);
  assert.equal(codes.length, 12);

  // Interest.
  const contract = { market: 'HEAT', place: 'NYC', line: 12, window: { code: '20251112H12x6' } };
  const rested = venue.postInterest({ account: 'amy', ...contract, side: 'yes', size: 200, limit: 0.3 });
  assert.deepEqual([rested.interest.window.kind, rested.interest.remaining, rested.matched.length], ['hours', 200, 0]);
  throwsCode(() => venue.postInterest({ account: 'amy', ...contract, window: { start: '2025-11-12T13', hours: 6 }, side: 'yes', size: 200, limit: 0.3 }), 'bad_request');
  throwsCode(() => venue.postInterest({ account: 'amy', ...contract, window: { code: '20251115H12x6' }, side: 'yes', size: 200, limit: 0.3 }), 'bad_request'); // a block, but not one of today's 12
  assert.deepEqual(venue.marketDetail('HEAT', { place: 'NYC', window: '20251112H12x6' }).windows, [{ code: '20251112H12x6', openInterest: 0, trades: 0, interestCount: 1 }]);
  const crossed = venue.postInterest({ account: 'bo', ...contract, side: 'no', size: 120, limit: 0.75 });
  assert.deepEqual([crossed.matched.length, crossed.matched[0].size, crossed.matched[0].pricePaid, crossed.matched[0].maker], [1, 120, 0.7, 'match']);
  // The 80 left is offered to a new request as a match quote.
  const hit = venue.rfq({ account: 'bo', ...contract, side: 'no', size: 50 });
  assert.equal(hit.quotes.find((q) => q.maker === 'match').price, 0.7);
  assertConserved(venue);
  // It lapses when the clock reaches the window's date.
  venue.advance({ days: 2 });
  assert.equal(venue.listInterest({}).interest.length, 0);
  assert.ok(venue.activity({ type: 'interest_cancel' }).events.some((e) => /lapsed/.test(e.text)));
  venue.advance({ days: 1 });
  assert.deepEqual(venue.account('amy').positions.map((p) => p.status), ['settled']);
  assertConserved(venue);

  // Strips. The presets have rolled: the blocks of 14, 15 and 16 November.
  const blocks = venue.meta().presets.filter((w) => w.kind === 'hours').map((w) => w.code);
  assert.equal(blocks[0], '20251114H00x6');
  const legs = (list, change = {}) => list.map((code) => ({ market: 'RAIN', place: 'NYC', line: 1, window: { code }, side: 'yes', size: 100, ...change }));
  const strip = venue.rfq({ account: 'amy', legs: legs(blocks.slice(2, 7)) }); // 12:00 on the 14th to 18:00 on the 15th, across midnight
  const house = strip.quotes.find((q) => q.maker === 'house');
  assert.deepEqual([house.strip, house.legs.every((l) => l.strip), house.method, house.tier], [true, true, 'HH-2.0', 'B']);
  assert.ok(house.stripDiscount >= 5 * 100 * 0.01 - 0.01, `strip discount ${house.stripDiscount}`);
  const alone = legs(blocks.slice(2, 7)).map((leg) => ask(venue, { account: 'amy', ...leg, window: leg.window.code }).quotes.find((q) => q.maker === 'house').price * 100);
  assert.ok(Math.abs(alone.reduce((a, b) => a + b, 0) - house.total - house.stripDiscount) < 0.011, 'the bundle costs the single prices less the discount');
  const taken = venue.accept(strip.requestId, { quoteId: house.quoteId });
  assert.equal(taken.positions.length, 5);
  // Not a strip: three in a row; four with a gap; four in a row of custom five-hour windows.
  const notStrip = [legs(blocks.slice(0, 3)), legs([blocks[0], blocks[1], blocks[3], blocks[4]]), [0, 5, 10, 15].map((h) => ({ market: 'RAIN', place: 'NYC', line: 2, window: { start: `2025-11-14T${String(h).padStart(2, '0')}`, hours: 5 }, side: 'yes', size: 100 }))];
  for (const list of notStrip) {
    const request = venue.rfq({ account: 'amy', legs: list.map((leg) => ({ ...leg, line: 3 })) });
    assert.ok(request.quotes.every((q) => q.strip === false && q.stripDiscount === 0));
  }
  venue.advance({ days: 6 });
  assert.ok(venue.account('amy').positions.every((p) => p.status === 'settled'));
  assertConserved(venue);
});
