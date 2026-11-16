// Loading GEOS FP forecasts fast and ahead of time (src/live/geos.js, src/live/live.js), on a made-up server that
// answers only when the test lets it: no test touches the network. What could go wrong, and is tested here:
//   - background loads starving a visitor (the visitor waits minutes for a price while NASA serves our prefetch);
//   - more requests at once than the stated cap (a public server made to hammer NASA);
//   - a load cut off half way leaving an answer on disk that a restart reads as a complete run (wrong days priced);
//   - a box request's hours put on the wrong cell (another place's forecast priced);
//   - a price answer that says "not available" while the forecast is loading, or "loading" after it landed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GeosSource, runIdOf } from '../src/live/geos.js';
import { PowerSource } from '../src/live/power.js';
import { LiveVenue, LIVE } from '../src/live/live.js';
import { cellOf } from '../src/cells.js';
import { fakePower, fundedAccount, NAMED } from '../test-kit/live-kit.mjs';

globalThis.fetch = async (url) => { throw new Error(`a forecast test tried to use the network: ${url}`); };

const HOUR = 3600000;
const RUN = Date.UTC(2026, 10, 12);
const NOW = RUN + 14 * HOUR;
const flush = () => new Promise((done) => setImmediate(done));

// The GEOS server, for any lat/lon selection ("523" or "200:2:240"). value(variable, k, latIndex, lonIndex).
// hold: answers wait in `held` until released. cut(url): true to send a truncated answer. down(url): true to fail.
function fakeServer({ value, hold = false, cut = () => false, down = () => false }) {
  // out: the requests in flight; atStart: a copy of it at each start.
  const fake = { held: [], started: [], out: new Set(), atStart: [], hold };
  const range = (spec) => {
    const [a, s, b] = spec.split(':').map(Number);
    if (s === undefined) return [a];
    const out = [];
    for (let i = a; i <= b; i += s) out.push(i);
    return out;
  };
  const answer = (url) => {
    const m = /\.(\d{8}_\d{2})\.ascii\?(\w+)%5B(\d+):(\d+)%5D%5B([\d:]+)%5D%5B([\d:]+)%5D$/.exec(url);
    assert.ok(m, `an unexpected request ${url}`);
    const [, , variable, t0, t1, latSpec, lonSpec] = m;
    const lats = range(latSpec);
    const lons = range(lonSpec);
    const nt = t1 - t0 + 1;
    const lines = [`${variable}, [${nt}][${lats.length}][${lons.length}]`];
    for (let k = 0; k < nt; k++) lats.forEach((li, a) => lines.push(`[${k}][${a}], ${lons.map((lj) => value(variable, Number(t0) + k, li, lj)).join(', ')}`));
    lines.push('', `time, [${nt}]`, '1.0', `lat, [${lats.length}]`, '0.0', `lon, [${lons.length}]`, '0.0');
    const text = lines.join('\n');
    return cut(url) ? text.slice(0, Math.floor(text.length / 2)) : text;
  };
  fake.fetchText = async (url) => {
    assert.ok(url.startsWith('https://opendap.nccs.nasa.gov/'), `a request left for ${url}`);
    if (!url.includes('.ascii?')) return `<b>1: \ntavg1_2d_slv_Nx.${runIdOf(RUN)}:</b>`;
    const call = { url };
    fake.started.push(url);
    fake.out.add(call);
    fake.atStart.push([...fake.out].map((c) => c.url));
    try {
      if (fake.hold) await new Promise((release, fail) => fake.held.push({ url, release, fail }));
      if (down(url)) throw new Error('the fake forecast server failed');
      return answer(url);
    } finally {
      fake.out.delete(call);
    }
  };
  // Let every held answer go, again and again, until nothing is held for a few turns.
  fake.drain = async () => {
    for (let quiet = 0; quiet < 5;) {
      await flush();
      if (fake.held.length) {
        quiet = 0;
        for (const h of fake.held.splice(0)) h.release();
      } else quiet++;
    }
  };
  return fake;
}

const T2M = (variable, k, li, lj) => 260 + li * 0.01 + lj * 0.001 + (k % 24) * 0.5;
const source = (fake, dir, clock = { ms: NOW }) => new GeosSource({ dir, fetchText: fake.fetchText, now: () => clock.ms, sleep: async () => {}, gapMs: 0, backgroundPauseMs: 0 });
const tmp = () => mkdtempSync(join(tmpdir(), 'geos-load-'));

test('a visitor\'s load jumps queued background requests, and no more than 4 requests (1 background) are ever out at once', async () => {
  const fake = fakeServer({ value: T2M, hold: true });
  const geos = source(fake, tmp());
  geos.listed = { at: NOW, runs: new Set([runIdOf(RUN)]) };
  // Background: three far-apart cells (three boxes), three variables, four pieces each.
  const far = [cellOf(51.5, 0), cellOf(-33.9, 151.2), cellOf(19.4, -99.1)];
  const ahead = geos.loadMany(far, RUN, ['t2m', 'u10m', 'v10m']);
  await flush();
  assert.equal(fake.started.length, 1, 'background work takes one request at a time');
  // A visitor asks for a fourth cell's wind (two variables, eight pieces).
  const visitor = cellOf(40.7, -74);
  const askedAt = fake.started.length;
  const own = geos.ensure(visitor, ['u10m', 'v10m']);
  await flush();
  const isVisitor = (url) => url.includes(`%5B${Math.round((visitor.lat + 90) * 4)}%5D%5B${Math.round((visitor.lon + 180) / 0.3125)}%5D`);
  // Release answers one at a time, the oldest first, until the visitor's load lands.
  let landed = false;
  own.then(() => { landed = true; });
  for (let turns = 0; !landed; turns++) {
    assert.ok(turns < 500, 'the visitor\'s load never landed');
    await flush();
    fake.held.shift()?.release();
  }
  const lastVisitor = fake.started.findLastIndex(isVisitor);
  const between = fake.started.slice(askedAt, lastVisitor + 1).filter((u) => !isVisitor(u));
  assert.deepEqual(between, [], 'no background request started while the visitor\'s requests waited');
  assert.equal(fake.started.filter(isVisitor).length, 8);
  assert.ok(geos.runFor(visitor.id), 'the visitor\'s run is on record');
  fake.hold = false;
  await fake.drain();
  const out = await ahead;
  assert.equal(out.loaded, 3);
  const most = Math.max(...fake.atStart.map((out) => out.length));
  const mostBackground = Math.max(...fake.atStart.map((out) => out.filter((u) => !isVisitor(u)).length));
  assert.ok(most <= 4, `${most} requests were out at once`);
  assert.ok(mostBackground <= 1, `${mostBackground} background requests were out at once`);
});

test('a box request\'s hours land on the right cells, and a restart reads them from disk as one-cell answers', async () => {
  const dir = tmp();
  const fake = fakeServer({ value: T2M });
  const geos = source(fake, dir);
  // Neighbouring cells (one box) and one far away.
  const cells = [cellOf(-33.5, 151.25), cellOf(-34, 150.625), cellOf(-35, 151.875), cellOf(48.5, 2.5)];
  const out = await geos.loadMany(cells, RUN, ['t2m']);
  assert.deepEqual([out.loaded, out.failed], [4, 0]);
  assert.equal(out.requests, 8, 'two boxes, four pieces each: one request covers the three neighbours');
  // The truth: each cell loaded on its own, from a fresh folder.
  const alone = source(fakeServer({ value: T2M }), tmp());
  alone.listed = { at: NOW, runs: new Set([runIdOf(RUN)]) };
  const offline = source(fakeServer({ value: T2M, down: () => true }), dir);
  offline.listed = alone.listed;
  for (const cell of cells) {
    const truth = (await alone.ensure(cell, ['t2m'])).days;
    assert.deepEqual(geos.runFor(cell.id).days, truth, `${cell.id} from the box`);
    assert.deepEqual((await offline.ensure(cell, ['t2m'])).days, truth, `${cell.id} from disk with the server down`);
  }
});

test('a load that fails or is cut off half way leaves nothing on disk that a restart reads as a complete run', async () => {
  const dir = tmp();
  const listed = { at: NOW, runs: new Set([runIdOf(RUN)]) };
  const cell = cellOf(35.5, 140);
  // One piece fails outright, another arrives cut in half; the rest arrive whole.
  const broken = fakeServer({ value: T2M, down: (url) => url.includes('t2m%5B120:'), cut: (url) => url.includes('t2m%5B60:') });
  const first = source(broken, dir);
  first.listed = listed;
  await assert.rejects(first.ensure(cell, ['t2m']), (error) => error.code === 'data_unavailable');
  assert.equal(first.runFor(cell.id), null, 'no record of a run that did not load whole');
  // A box with a missing value at one cell (the server's fill value): that cell is not kept as complete.
  const holey = fakeServer({ value: (v, k, li, lj) => (lj === Math.round((2.5 + 180) / 0.3125) && k === 100 ? 1e15 : T2M(v, k, li, lj)) });
  const boxed = source(holey, dir);
  await boxed.loadMany([cellOf(48.5, 2.5), cellOf(48.5, 3.125)], RUN, ['t2m']);
  // A one-cell load with a missing value: used now (that day has no value), never kept as complete.
  const gap = cellOf(10, 20);
  const gappy = source(fakeServer({ value: (v, k, li, lj) => (k === 200 ? 1e15 : T2M(v, k, li, lj)) }), dir);
  gappy.listed = listed;
  assert.ok((await gappy.ensure(gap, ['t2m'])).days.tmax.some(Number.isNaN));
  // A restart with the server down: nothing reads as complete.
  const restart = source(fakeServer({ value: T2M, down: () => true }), dir);
  restart.listed = listed;
  await assert.rejects(restart.ensure(cell, ['t2m']), (error) => error.code === 'data_unavailable', 'the failed run is not read from disk');
  await assert.rejects(restart.ensure(cellOf(48.5, 2.5), ['t2m']), (error) => error.code === 'data_unavailable', 'the cell with a hole is not read from disk');
  await assert.rejects(restart.ensure(gap, ['t2m']), (error) => error.code === 'data_unavailable', 'the answer with a missing value is not read from disk');
  assert.ok(await restart.ensure(cellOf(48.5, 3.125), ['t2m']), 'the holey cell\'s whole neighbour is');
  // The server comes back: the run loads, and its days match a clean load.
  const again = source(fakeServer({ value: T2M }), dir);
  again.listed = listed;
  const clean = source(fakeServer({ value: T2M }), tmp());
  clean.listed = listed;
  assert.deepEqual((await again.ensure(cell, ['t2m'])).days, (await clean.ensure(cell, ['t2m'])).days);
});

// ---------- the live house ----------

const MODELS = { method: 'G-1.0', asOf: '2026-01-01', readings: { HEAT: { maxLead: 9, model: { mu: [0, 0, 0, 0], sd: [1, 1, 1, 1], b: [0, 0.05, 0, 1, 0] } } } };
const PLACE = '-33.87,151.21';

function liveWith(fake) {
  const dir = tmp();
  const clock = { ms: NOW };
  const power = fakePower({ clock });
  const src = new PowerSource({ dir: join(dir, 'cache'), fetchText: power.fetchText, now: () => clock.ms, sleep: async () => {} });
  const forecastSource = source(fake, join(dir, 'geos'), clock);
  const live = new LiveVenue({ source: src, forecastSource, forecastModels: MODELS, cities: NAMED, now: () => clock.ms });
  return { live, venue: live.venue, forecastSource };
}

test('live: the price says "loading" while the forecast loads, a price once it lands, and "not available" when it fails', async (t) => {
  const wait = LIVE.forecastWaitMs;
  LIVE.forecastWaitMs = 20;
  const awake = setInterval(() => {}, 1000); // the wait's own timer does not keep the process up
  t.after(() => { LIVE.forecastWaitMs = wait; clearInterval(awake); });
  const fake = fakeServer({ value: (v, k) => 273.15 + 40 + (k % 3), hold: true });
  const { live, venue } = liveWith(fake);
  const { account } = fundedAccount(live);
  const near = { start: '2026-11-15', days: 2 };
  const ask = () => live.prepare([{ place: PLACE, market: 'HEAT', window: near }]);
  const priceNow = (line = 30) => venue.price('HEAT', { place: PLACE, line, start: near.start, days: near.days });

  await ask(); // the load is held: the call answers after the wait
  const loading = priceNow();
  assert.deepEqual([loading.bid, loading.ask, loading.forecastMissing, loading.forecastLoading], [null, null, true, true]);
  assert.ok(loading.retryAfter > 0 && loading.retryAfter <= 30);
  assert.throws(() => venue.rfq({ account, market: 'HEAT', place: PLACE, line: 30, window: near, side: 'yes', size: 100 }),
    (error) => error.code === 'data_unavailable' && error.retryAfter > 0 && /loading/.test(error.message), 'not sold at the past-weather price while loading');
  await ask(); // asking again while it loads opens nothing new
  fake.hold = false;
  await fake.drain();
  await ask();
  const priced = priceNow();
  assert.equal(priced.forecastLoading, undefined);
  assert.equal(priced.forecastMissing, undefined);
  assert.equal(priced.method, 'G-1.0');
  assert.ok(priced.ask > 0);

  // A server that fails: once the load has failed, the answer says "not available", not "loading".
  const down = fakeServer({ value: T2M, down: () => true });
  const other = liveWith(down);
  await other.live.prepare([{ place: PLACE, market: 'HEAT', window: near }]);
  await flush();
  const failed = other.venue.price('HEAT', { place: PLACE, line: 30, start: near.start, days: near.days });
  assert.deepEqual([failed.forecastMissing, failed.forecastLoading], [true, undefined]);
});

test('live: loading ahead covers asked cells and named places, at most LIVE.aheadMaxCells a run, then a price needs no wait', async (t) => {
  const cap = LIVE.aheadMaxCells;
  LIVE.aheadMaxCells = 2;
  t.after(() => { LIVE.aheadMaxCells = cap; });
  const fake = fakeServer({ value: (v, k) => 273.15 + 40 + (k % 3) });
  const { live, venue, forecastSource } = liveWith(fake);
  forecastSource.listed = { at: NOW, runs: new Set([runIdOf(RUN)]) };
  const sydney = cellOf(-33.87, 151.21);
  live.asked.set(sydney.id, { cell: sydney, at: NOW });
  const out = await live.forecastAhead();
  assert.equal(out.loaded, 2);
  assert.ok(forecastSource.hasRun(sydney.id, RUN, ['t2m']), 'the asked cell came first');
  assert.equal(await live.forecastAhead(), null, 'the cap for this run is reached');
  // A price at the asked cell needs no load now.
  const before = fake.started.length;
  await live.prepare([{ place: PLACE, market: 'HEAT', window: { start: '2026-11-15', days: 2 } }]);
  assert.equal(fake.started.length, before);
  assert.equal(venue.price('HEAT', { place: PLACE, line: 30, start: '2026-11-15', days: 2 }).method, 'G-1.0');
});
