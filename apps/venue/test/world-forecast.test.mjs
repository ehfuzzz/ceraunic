// Method G-1.0 (src/forecast-world.js) and its GEOS FP source (src/live/geos.js), on made-up runs: no test touches
// the network. What could lose money or corrupt data, and is tested here:
//   - hours put into the wrong local day (POWER's day is not the UTC day), so the forecast compares unlike days;
//   - a run read before a maker could have read it;
//   - a near-dated contract sold at the past-weather price because its forecast could not be loaded;
//   - far-dated prices moved by the forecast wiring;
//   - a walk-forward model that saw a window ending after the date it is used on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GeosSource, daysFromHours, runIdOf } from '../src/live/geos.js';
import { walkForward, knownBy, fitModels } from '../src/forecast-world.js';
import { PowerSource } from '../src/live/power.js';
import { LiveVenue } from '../src/live/live.js';
import { cellOf } from '../src/cells.js';
import { addDays } from '../src/util.js';
import { fakePower, fundedAccount, liveLine, NAMED } from '../test-kit/live-kit.mjs';

globalThis.fetch = async (url) => { throw new Error(`a forecast test tried to use the network: ${url}`); };

const HOUR = 3600000;
const DAY = 86400000;

// A stand-in for the GEOS server: the run list and ASCII answers for one point, values from `value(variable, runMs,
// k)` (k = hour of the run). Records every run id asked for. listed: run ids the list shows.
function fakeGeos({ value, listed }) {
  const fake = { asked: [], down: false };
  fake.fetchText = async (url) => {
    assert.ok(url.startsWith('https://opendap.nccs.nasa.gov/dods/GEOS-5/fp/0.25_deg/fcast/'), `a request left for ${url}`);
    if (fake.down) throw new Error('the fake forecast server is down');
    if (!url.includes('.ascii?')) return listed.map((id, i) => `<b>${i + 1}: \ntavg1_2d_slv_Nx.${id}:</b>&nbsp;GEOS5 FP`).join('\n');
    const m = /\.(\d{8}_\d{2})\.ascii\?(\w+)%5B(\d+):(\d+)%5D%5B(\d+)%5D%5B(\d+)%5D$/.exec(url);
    assert.ok(m, `an unexpected request ${url}`);
    const [, runId, variable, t0, t1] = m;
    fake.asked.push(runId);
    const runMs = Date.UTC(Number(runId.slice(0, 4)), Number(runId.slice(4, 6)) - 1, Number(runId.slice(6, 8)), Number(runId.slice(9, 11)));
    const lines = [`${variable}, [${t1 - t0 + 1}][1][1]`];
    for (let k = Number(t0); k <= Number(t1); k++) lines.push(`[${k - t0}][0], ${value(variable, runMs, k)}`, '');
    lines.push('', `time, [${t1 - t0 + 1}]`, '739932.02, 739932.06', 'lat, [1]', '0.0', 'lon, [1]', '0.0');
    return lines.join('\n');
  };
  return fake;
}

const geosAt = (clock, fake, dir) => new GeosSource({ dir, fetchText: fake.fetchText, now: () => clock.ms, sleep: async () => {} });

test('POWER days: hours of a run land in the cell\'s local solar day, not the UTC day, east and west of Greenwich', async () => {
  const runMs = Date.UTC(2026, 10, 10);
  const R = (n) => addDays('2026-11-10', n);
  // Sydney's cell (lon 151.25): POWER's local day D is UTC D-1 14:00 to D 14:00. Hour k is run time + k h.
  const east = (variable, _run, k) => {
    if (variable === 't2m') return k === 39 ? 300.15 : 280.15; // R+1 15:00 UTC = R+2 01:00 local
    if (variable === 'prectot') return k >= 14 && k <= 37 ? 1 / 3600 : 0; // exactly local day R+1: 1 mm an hour
    if (variable === 'u10m') return k === 40 ? 6 : 3;
    return k === 40 ? 8 : 4; // v10m: 5 m/s, and 10 m/s in R+1 16:00 UTC (local R+2)
  };
  const dir = mkdtempSync(join(tmpdir(), 'geos-'));
  const clock = { ms: runMs + 13 * HOUR };
  const fake = fakeGeos({ value: east, listed: [runIdOf(runMs)] });
  const source = geosAt(clock, fake, dir);
  const run = await source.ensure(cellOf(-33.87, 151.21), ['t2m', 'prectot', 'u10m', 'v10m']);
  const d = run.days;
  assert.equal(d.start, R(1), 'local day R starts at R-1 14:00 UTC, before the run: not covered');
  assert.equal(d.n, 9, 'local day R+10 ends at R+10 14:00 UTC, after the run\'s 240 hours: not covered');
  assert.deepEqual([d.tmax[0], d.tmax[1], d.tmin[1]], [7, 27, 7], 'the 15:00 UTC spike is in local day R+2');
  assert.deepEqual([d.rain[0], d.rain[1]], [24, 0]);
  assert.deepEqual([d.wind[0], d.wind[1]], [18, 36]);

  // A cell at lon -97.5: lon / 15 = -6.5, and POWER rounds the half toward zero, so local day D is D 06:00 to D+1 06:00
  // UTC (measured against POWER, data/world-forecast/REPORT.md).
  const west = daysFromHours({ runMs, lon: -97.5, hourly: { t2m: Array.from({ length: 240 }, (_, k) => (k === 29 ? 300.15 : 280.15)) } });
  assert.equal(west.start, R(0));
  assert.deepEqual([west.tmax[0], west.tmax[1]], [27, 7], 'R+1 05:00 UTC is still local day R');
  assert.ok(Number.isNaN(west.rain[0]), 'a variable that was not loaded gives no value, not zero rain');
  // Asked again (a restart, same folder): every answer comes from disk.
  const again = geosAt(clock, fake, dir);
  const before = fake.asked.length;
  await again.ensure(cellOf(-33.87, 151.21), ['t2m', 'prectot', 'u10m', 'v10m']);
  assert.equal(fake.asked.length, before, 'no value is asked for twice');
});

// ---------- the live house ----------

// A model that leans hard on the forecast: chance rises with (statistic - line).
const MODELS = { method: 'G-1.0', asOf: '2026-01-01', readings: { HEAT: { maxLead: 9, model: { mu: [0, 0, 0, 0], sd: [1, 1, 1, 1], b: [0, 0.05, 0, 1, 0] } } } };
const HOT = (variable, runMs, k) => (variable === 't2m' ? 273.15 + 40 + (runMs / DAY) % 3 : 0); // 40-42 C every hour

function liveWithForecast({ at, listed, value = HOT, models = MODELS }) {
  const dir = mkdtempSync(join(tmpdir(), 'venue-world-'));
  const clock = { ms: Date.parse(at) };
  const power = fakePower({ clock });
  const source = new PowerSource({ dir: join(dir, 'cache'), fetchText: power.fetchText, now: () => clock.ms, sleep: async () => {} });
  const geos = fakeGeos({ value, listed });
  const forecastSource = geosAt(clock, geos, join(dir, 'geos'));
  const live = new LiveVenue({ source, forecastSource, forecastModels: models, cities: NAMED, now: () => clock.ms });
  return { live, venue: live.venue, clock, geos, forecastSource, power, dir };
}
function liveWithout({ at }) {
  const dir = mkdtempSync(join(tmpdir(), 'venue-world-'));
  const clock = { ms: Date.parse(at) };
  const power = fakePower({ clock });
  const source = new PowerSource({ dir: join(dir, 'cache'), fetchText: power.fetchText, now: () => clock.ms, sleep: async () => {} });
  return { live: new LiveVenue({ source, cities: NAMED, now: () => clock.ms }), clock };
}
const ask = async (live, leg) => {
  await live.prepare([{ place: leg.place, market: leg.market, window: leg.window }]);
  return live.venue.rfq({ side: 'yes', size: 100, ...leg });
};
const PLACE = '-33.87,151.21';

test('live G-1.0: a run issued less than 12 hours ago is never read, even when the server already lists it', async () => {
  const runs = ['20261109_00', '20261110_00', '20261111_00'];
  const { live, clock, geos } = liveWithForecast({ at: '2026-11-11T11:00:00Z', listed: runs });
  const { account } = fundedAccount(live);
  const window = { start: '2026-11-14', days: 2 };
  const line = await liveLine(live, 'HEAT', PLACE, window);
  const early = await ask(live, { account, market: 'HEAT', place: PLACE, line, window });
  const house = early.quotes.find((q) => q.maker === 'house');
  assert.equal(house.method, 'G-1.0');
  assert.equal(house.forecast.runTime, '2026-11-10T00:00Z', 'at 11:00 UTC the newest run a maker could read is the day before\'s');
  assert.ok(!geos.asked.includes('20261111_00'), 'the 00Z run of today was not even asked for');
  assert.ok(house.parts.some((p) => p.name === 'forecast' && p.value >= 0.02));

  clock.ms = Date.parse('2026-11-11T12:00:00Z');
  const late = await ask(live, { account, market: 'HEAT', place: PLACE, line, window });
  assert.equal(late.quotes.find((q) => q.maker === 'house').forecast.runTime, '2026-11-11T00:00Z', 'at 12:00 UTC today\'s run is read');
  assert.ok(geos.asked.includes('20261111_00'));
});

test('live G-1.0: with no loadable forecast a near-dated contract is refused, not sold at the past-weather price; far-dated prices do not move', async () => {
  const at = '2026-11-11T13:00:00Z';
  const { live, venue, geos } = liveWithForecast({ at, listed: ['20261110_00', '20261111_00'] });
  geos.down = true;
  const { account } = fundedAccount(live);
  const near = { start: '2026-11-14', days: 2 };
  const line = await liveLine(live, 'HEAT', PLACE, near);
  await assert.rejects(ask(live, { account, market: 'HEAT', place: PLACE, line, window: near }), (error) => error.code === 'data_unavailable' && error.retryAfter > 0);
  assert.equal(venue.requests.size, 0, 'the refused request left nothing behind');
  const price = venue.price('HEAT', { place: PLACE, line, start: near.start, days: near.days });
  assert.deepEqual([price.bid, price.ask, price.forecastMissing], [null, null, true]);
  assert.match(live.health().forecast.lastError.message, /down/);

  // A reading G-1.0 does not serve (RAIN, not in the models) and a far-dated window are priced as without it.
  const plain = liveWithout({ at });
  const other = fundedAccount(plain.live);
  const far = { start: '2026-11-30', days: 3 };
  for (const [market, window] of [['HEAT', far], ['RAIN', near]]) {
    const l = await liveLine(live, market, PLACE, window);
    const a = await ask(live, { account, market, place: PLACE, line: l, window });
    const b = await ask(plain.live, { account: other.account, market, place: PLACE, line: l, window });
    const pa = a.quotes.find((q) => q.maker === 'house');
    const pb = b.quotes.find((q) => q.maker === 'house');
    assert.ok(pa && pb, `${market} was quoted`);
    assert.deepEqual([pa.price, pa.method, pa.forecast], [pb.price, pb.method, undefined], `${market} ${window.start} priced as before`);
  }

  // The server comes back: the same near-dated contract is sold, from the forecast.
  geos.down = false;
  const ok = await ask(live, { account, market: 'HEAT', place: PLACE, line, window: near });
  assert.equal(ok.quotes.find((q) => q.maker === 'house').method, 'G-1.0');
});

test('walk-forward: the model used on a date never saw a window that ended (plus publication) after it', () => {
  // Rows on 30 dates; the outcome of every row is planted so that a model trained on the future would differ.
  const rows = [];
  const first = '2026-10-01';
  for (let d = 0; d < 30; d++) {
    const simDate = addDays(first, d);
    for (let i = 0; i < 60; i++) {
      const lead = 1 + (i % 9);
      const days = 1 + (i % 3);
      const start = addDays(simDate, lead);
      const stat = ((i * 7919 + d * 31) % 100) / 10 - 5;
      rows.push({ placeId: 'c:0,0', readingId: 'HEAT', simDate, start, days, end: addDays(start, days - 1), lead, line: 0, x: [stat, 1, 0, lead], h: 0.5, y: stat > 0 ? 1 : 0 });
    }
  }
  const base = walkForward(rows, 50);
  assert.ok(base.days.length > 5);
  // Flip every outcome; for each scored date D, only rows known by D are flipped in a second copy. The scores of D
  // must then match the fully flipped run: rows not yet known on D did not count.
  for (const { date } of base.days.slice(0, 4)) {
    const partial = rows.map((r) => (knownBy(r, date) ? { ...r, y: 1 - r.y } : r));
    const full = rows.map((r) => ({ ...r, y: 1 - r.y }));
    const g = (set) => walkForward(set, 50).scored.filter((r) => r.simDate === date).map((r) => r.g);
    assert.deepEqual(g(partial), g(full), `the model for ${date} read only rows known by ${date}`);
    for (const r of rows.filter((x) => knownBy(x, date))) assert.ok(addDays(r.end, 4) <= date);
  }
  assert.ok(Object.keys(fitModels(rows.filter((r) => knownBy(r, first)))).length === 0, 'nothing is known on the first date');
});
