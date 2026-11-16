// Live mode (API.md version 4): grid cells, the NASA POWER source, the real clock, waiting for data, saved state,
// the risk read and the markets opened or removed in part D. No test here touches the network: a fake POWER
// (test-kit/live-kit.mjs) answers every request, and the global fetch is made to fail loudly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cellOf, cellFromId, coordsFrom } from '../src/cells.js';
import { PowerSource, mergeTables, dailyTableFromCsv } from '../src/live/power.js';
import { LiveVenue } from '../src/live/live.js';
import { LIVE_READINGS, LIVE_REMOVED } from '../src/readings.js';
import { Venue } from '../src/venue.js';
import { addDays } from '../src/util.js';
import { makeLive, fakePower, setClock, liveAsk, liveBuy, liveLine, fundedAccount, NAMED } from '../test-kit/live-kit.mjs';
import { makeVenue, assertConserved, throwsCode, buy, someLine } from '../test-kit/kit.mjs';

globalThis.fetch = async (url) => { throw new Error(`a live test tried to use the network: ${url}`); };

const r1 = (x) => Math.round(x * 10) / 10 + 0;
const r2 = (x) => Math.round(x * 100) / 100 + 0;
const r6 = (x) => Math.round(x * 1e6) / 1e6 + 0;
const daysFrom = (start, n) => Array.from({ length: n }, (_, i) => addDays(start, i));
const cents = (x) => Math.round(x * 100);
const rejectsCode = (promise, code) => assert.rejects(promise, (error) => error.code === code, `expected ${code}`);

test('live cells: a point belongs to the nearest cell centre, the id names that centre, and bad coordinates are refused', () => {
  assert.equal(cellOf(40.71, -74.01).id, 'c:40.5,-73.75');
  assert.equal(cellOf(40.6, -74.07).id, 'c:40.5,-74.375'); // 0.02 degrees west of the first point's cell edge
  assert.equal(cellOf(-33.869, 151.209).id, 'c:-34,151.25');
  assert.equal(cellOf(0.2, -0.3).id, 'c:0,0'); // no minus zero in an id
  assert.equal(cellOf(10, 179.9).id, cellOf(10, -179.9).id); // the date line is one cell
  for (const [lat, lon] of [[40.71, -74.01], [-89.9, 12.3], [63.2, -150.11]]) {
    const cell = cellOf(lat, lon);
    assert.match(cell.id, /^c:-?\d+(\.\d+)?,-?\d+(\.\d+)?$/);
    assert.ok(Math.abs(cell.lat - lat) <= 0.25 && Math.abs(cell.lon - lon) <= 0.3125, 'the centre is the nearest one');
    assert.deepEqual(cellFromId(cell.id), cell);
    assert.deepEqual(cellOf(cell.lat, cell.lon), cell);
  }
  assert.equal(cellFromId('c:40.6,-73.75'), null); // not a centre
  assert.deepEqual(coordsFrom('40.71, -74.01'), { lat: 40.71, lon: -74.01 });
  assert.deepEqual(coordsFrom('40.71 -74.01'), { lat: 40.71, lon: -74.01 });
  assert.equal(coordsFrom('new york'), null);
  throwsCode(() => coordsFrom('91,0'), 'bad_request');
  throwsCode(() => coordsFrom('10,-181'), 'bad_request');
});

test('live places: two points in one cell and the named place there are one contract; resolve answers names and points', async () => {
  const { live, venue, fake } = makeLive();
  const { account } = fundedAccount(live);
  const window = { code: '2026W48' };
  const line = await liveLine(live, 'RAIN', '40.71,-74.01', window);
  const a = await liveAsk(live, { account, market: 'RAIN', place: '40.71,-74.01', line, window, size: 100 });
  const b = await liveAsk(live, { account, market: 'RAIN', place: '40.62,-73.6', line, window, size: 100 });
  const c = await liveAsk(live, { account, market: 'RAIN', place: 'newyork', line, window, size: 100 });
  const d = await liveAsk(live, { account, market: 'RAIN', place: 'c:40.5,-73.75', line, window, size: 100 });
  const key = `RAIN@c:40.5,-73.75:${line}:2026W48`;
  assert.deepEqual([a, b, c, d].map((r) => r.legs[0].contractKey), [key, key, key, key]);
  assert.deepEqual([a.place.kind, a.place.id, c.place.kind, c.place.id, c.place.cell], ['point', 'c:40.5,-73.75', 'named', 'newyork', { lat: 40.5, lon: -73.75, widthKm: 50 }]);
  assert.equal(fake.calls.length, 1, 'one cell, one request');
  const other = await liveAsk(live, { account, market: 'RAIN', place: '40.6,-74.07', line, window, size: 100 });
  assert.equal(other.legs[0].contractKey, `RAIN@c:40.5,-74.375:${line}:2026W48`);

  // A position bought by name and one bought by point net on the same contract in the vault.
  venue.accept(a.requestId, { quoteId: a.quotes.find((q) => q.maker === 'house').quoteId });
  venue.accept(c.requestId, { quoteId: c.quotes.find((q) => q.maker === 'house').quoteId });
  assert.deepEqual(venue.vaultView().holdings.map((h) => [h.contractKey, h.yesSold]), [[key, 200]]);
  assert.deepEqual(venue.account(account).positions.map((p) => [p.contractKey, p.place]), [[key, 'c:40.5,-73.75'], [key, 'c:40.5,-73.75']]);

  // resolve: names (up to 8), points, nothing, and nonsense.
  assert.deepEqual(venue.resolve({ q: 'new' }).places.map((p) => [p.id, p.kind]), [['newyork', 'named']]);
  assert.deepEqual(venue.resolve({ q: 'zzz' }), { places: [] });
  const [point] = venue.resolve({ q: '35.7,139.7' }).places;
  assert.deepEqual([point.id, point.kind, point.lat, point.lon, point.cell], ['c:35.5,140', 'point', 35.7, 139.7, { lat: 35.5, lon: 140, widthKm: 50 }]);
  throwsCode(() => venue.resolve({ q: '95,10' }), 'bad_request');
  throwsCode(() => venue.resolve({ q: '40.7,' }), 'bad_request');
  // The engine never loads a cell by itself: a cell nobody prepared is data_unavailable, not a guess.
  throwsCode(() => venue.marketDetail('RAIN', { place: '10,10' }), 'data_unavailable');
  throwsCode(() => venue.rfq({ account, market: 'RAIN', place: 'nowhere', line, window, side: 'yes', size: 10 }), 'bad_request');
});

test('live source: one request per cell kept on disk for good, requests two seconds apart, failures are data_unavailable', async () => {
  const { live, source, fake, clock, waits, dir } = makeLive();
  const cells = [cellOf(51.5, 0), cellOf(40.71, -74.01), cellOf(35.69, 139.69)];
  const tables = await Promise.all(cells.map((cell) => source.ensure('daily', cell)));
  assert.equal(fake.calls.length, 3);
  assert.deepEqual(waits, [2000, 2000], 'the second and third request each waited for the gap');
  // The table ends where the published values end (three days behind), and holds nothing later.
  assert.deepEqual([tables[0].start, addDays(tables[0].start, tables[0].n - 1)], ['1981-01-01', '2026-11-08']);
  let lastCloud = tables[0].n - 1;
  while (Number.isNaN(tables[0].cloud[lastCloud])) lastCloud--;
  assert.equal(addDays(tables[0].start, lastCloud), '2026-08-28'); // cloud runs 75 days behind
  await source.ensure('daily', cells[0]);
  await live.prepare([{ place: 'london', market: 'RAIN' }, { place: '51.4,0.1', market: 'HEAT' }]);
  assert.equal(fake.calls.length, 3, 'a cell already held is never asked for again');
  // A new process with the same folder reads the files and asks for nothing.
  const again = new PowerSource({ dir: `${dir}/cache`, fetchText: fake.fetchText, now: () => clock.ms });
  const reread = await again.ensure('daily', cells[1]);
  assert.equal(fake.calls.length, 3);
  assert.deepEqual([reread.n, [...reread.rain.slice(-5)], [...reread.sun.slice(-12, -7)]], [tables[1].n, [...tables[1].rain.slice(-5)], [...tables[1].sun.slice(-12, -7)]]);

  // The source being down is data_unavailable; nothing is stored, and the next ask tries again.
  fake.down = true;
  await rejectsCode(source.ensure('daily', cellOf(10, 10)), 'data_unavailable');
  await rejectsCode(live.prepare([{ place: '10,10', market: 'RAIN' }]), 'data_unavailable');
  assert.equal(source.has('daily', 'c:10,10'), false);
  fake.down = false;
  assert.equal((await source.ensure('daily', cellOf(10, 10))).start, '1981-01-01');
  // An answer that is not a table is data_unavailable too.
  const broken = new PowerSource({ dir: `${dir}/broken`, fetchText: async () => '<html>busy</html>', now: () => clock.ms, sleep: async () => {} });
  await rejectsCode(broken.ensure('daily', cellOf(1, 1)), 'data_unavailable');
  // The brake on new cells.
  const braked = new PowerSource({ dir: `${dir}/braked`, fetchText: fake.fetchText, now: () => clock.ms, sleep: async () => {}, maxNewCellsPerHour: 1 });
  await braked.ensure('daily', cellOf(2, 2));
  await rejectsCode(braked.ensure('daily', cellOf(3, 3)), 'data_unavailable');
});

test('live source: a refresh adds new days and fills gaps, and a value once stored is never changed', async () => {
  const cell = cellOf(40.71, -74.01);
  const csv = (rows) => ['-BEGIN HEADER-', '-END HEADER-', 'YEAR,MO,DY,T2M_MAX,T2M_MIN,PRECTOTCORR,PRECSNO,WS10M_MAX,RH2M,CLOUD_AMT,ALLSKY_SFC_SW_DWN,PS', ...rows].join('\n');
  const old = dailyTableFromCsv(csv(['2026,11,1,10,5,1,0,3,70,50,2,101', '2026,11,2,11,6,-999,0,3,70,-999,2,101', '2026,11,3,-999,-999,-999,-999,-999,-999,-999,-999,-999']), cell);
  assert.deepEqual([old.start, old.n], ['2026-11-01', 2], 'days with no value at the end are not in the table');
  const fresh = dailyTableFromCsv(csv(['2026,11,1,99,5,1,0,3,70,50,2,101', '2026,11,2,11,6,4.44,0,3,70,60,2,101', '2026,11,3,14,7,0,0,5,60,40,3,100.5', '2026,11,4,-999,-999,-999,-999,-999,-999,-999,-999,-999']), cell);
  const { table, changed } = mergeTables('daily', old, fresh);
  assert.equal(changed, true);
  assert.deepEqual([table.n, [...table.tmax], [...table.rain], [...table.cloud], [...table.pres], [...table.swing].slice(1)], [3, [10, 11, 14], [1, 4.4, 0], [50, 60, 40], [1010, 1010, 1005], [1, 3]]);
  assert.equal(table.gust, table.wind);
  assert.deepEqual(mergeTables('daily', table, fresh), { table, changed: false });

  // End to end: a day that was missing is filled by a later refresh; the same request is small.
  const { source, fake, clock } = makeLive({ holes: new Set(['PRECTOTCORR|2026-11-05']) });
  const first = await source.ensure('daily', cell);
  const at = (t, date) => t.rain[Math.round((Date.parse(date) - Date.parse(t.start)) / 86400000)];
  assert.ok(Number.isNaN(at(first, '2026-11-05')) && at(first, '2026-11-06') === r1(fake.value('daily', cell, 'PRECTOTCORR', '2026-11-06')));
  fake.holes.clear();
  setClock(clock, '2026-11-13T09:00:00Z');
  assert.equal(await source.refresh('daily', cell), true);
  const second = source.get('daily', cell.id);
  assert.notEqual(second, first, 'a table that gained days is a new object, so caches keyed by it renew');
  assert.equal(at(second, '2026-11-05'), r1(fake.value('daily', cell, 'PRECTOTCORR', '2026-11-05')));
  assert.equal(addDays(second.start, second.n - 1), '2026-11-10');
  assert.ok(new URL(fake.calls.at(-1).url).searchParams.get('start') > '20260701', 'a refresh asks for the last months only');
  assert.equal(await source.refresh('daily', cell), false);
});

test('live clock: the date is the real UTC date, presets roll at 00:00, sales close, quotes die at midnight, nothing else moves time', async () => {
  const { live, venue, clock } = makeLive({ at: '2026-11-11T10:00:00Z' });
  const { account } = fundedAccount(live);
  const state = venue.state();
  assert.deepEqual([state.mode, state.today, 'simDate' in state, 'dataEnd' in state], ['live', '2026-11-11', false, false]);
  assert.deepEqual([venue.meta().presets[0].code, venue.meta().network], ['20261112', { name: 'Ceraunic testnet', token: 'tUSDC' }]);
  throwsCode(() => venue.advance({ days: 1 }), 'not_allowed');

  // A window that starts today is closed; tomorrow's is open (New York is west of Greenwich).
  const line = await liveLine(live, 'RAIN', 'newyork', '20261112');
  await rejectsCode(liveAsk(live, { account, market: 'RAIN', place: 'newyork', line, window: { code: '20261111' }, size: 50 }), 'closed_for_sale');
  setClock(clock, '2026-11-11T23:59:30Z');
  assert.equal(venue.tick().rolled, false);
  const late = await liveAsk(live, { account, market: 'RAIN', place: 'newyork', line, window: { code: '20261112' }, size: 50 });
  const lateQuote = late.quotes.find((q) => q.maker === 'house');
  assert.ok(lateQuote);

  setClock(clock, '2026-11-12T00:00:05Z');
  const rolled = venue.tick();
  assert.deepEqual([rolled.rolled, venue.state().today, venue.meta().presets[0].code], [true, '2026-11-12', '20261113']);
  // The quote taken 35 seconds earlier is dead: its window has started.
  throwsCode(() => venue.accept(late.requestId, { quoteId: lateQuote.quoteId }), 'quote_expired');
  await rejectsCode(liveAsk(live, { account, market: 'RAIN', place: 'newyork', line, window: { code: '20261112' }, size: 50 }), 'closed_for_sale');
  assert.equal(venue.tick().rolled, false, 'a second look on the same day changes nothing');

  // East of Greenwich the local day begins before 00:00 UTC: tomorrow's daily window is closed there, the day after
  // is open, and tomorrow's UTC hours are open (hours are measured in UTC).
  const tokyoLine = await liveLine(live, 'HEAT', 'tokyo', '20261114');
  await rejectsCode(liveAsk(live, { account, market: 'HEAT', place: 'tokyo', line: tokyoLine, window: { code: '20261113' }, size: 50 }), 'closed_for_sale');
  assert.equal(venue.price('HEAT', { place: 'tokyo', line: tokyoLine, window: '20261113' }).status, 'closed');
  assert.ok((await liveAsk(live, { account, market: 'HEAT', place: 'tokyo', line: tokyoLine, window: { code: '20261114' }, size: 50 })).quotes.length);
  const hours = { start: '2026-11-13T06', hours: 6 };
  const hourLine = await liveLine(live, 'HEAT', 'tokyo', hours);
  assert.ok((await liveAsk(live, { account, market: 'HEAT', place: 'tokyo', line: hourLine, window: hours, size: 50 })).quotes.length);

  // The faucet pays once per UTC day: it was used on the 11th, works again on the 12th, and then is locked.
  const wallet = venue.wallet(account);
  assert.equal(cents(venue.faucet({ account }).wallet), wallet + 1000000);
  throwsCode(() => venue.faucet({ account }), 'locked');
});

test('live settlement: a finished window waits for its reading, settles when the days are published, and is void after the grace period', async () => {
  const hole = 'PRECTOTCORR|2026-11-14';
  const { live, venue, clock, fake } = makeLive({ at: '2026-11-11T10:00:00Z', holes: new Set([hole]) });
  const { account } = fundedAccount(live);
  const cell = cellOf(40.713, -74.006);
  const before = venue.wallet(account);
  // Three contracts on RAIN in the New York cell: one day that will be published, one day that never is, and a
  // 20-day window with that one day missing (5%, under the 10% rule).
  const dayLine = await liveLine(live, 'RAIN', 'newyork', '20261113');
  const good = await liveBuy(live, { account, market: 'RAIN', place: 'newyork', line: dayLine, window: { code: '20261113' }, size: 100 });
  const lost = await liveBuy(live, { account, market: 'RAIN', place: 'newyork', line: dayLine, window: { code: '20261114' }, size: 100 });
  const long = { start: '2026-11-13', days: 20 };
  const longLine = await liveLine(live, 'RAIN', 'newyork', long);
  const wide = await liveBuy(live, { account, market: 'RAIN', place: 'newyork', line: longLine, window: long, side: 'no', size: 100 });
  const paid = before - venue.wallet(account);
  const view = (id) => venue.account(account).positions.find((p) => p.id === id);
  assert.equal(view(good.id).status, 'open');

  // The day after the window: nothing is published yet. The position waits; it is not settled, not void, not closable.
  setClock(clock, '2026-11-14T01:00:00Z');
  await live.cycle();
  assert.deepEqual([view(good.id).status, view(good.id).settlesAfter, view(good.id).value, view(good.id).payout], ['awaiting_data', '2026-11-16', null, null]);
  assert.equal(view(lost.id).status, 'open'); // its window is today
  throwsCode(() => venue.closePosition(good.id, { account }), 'closed_for_sale');
  assert.equal(venue.wallet(account), before - paid);
  assertConserved(venue, 'while waiting');

  // The source publishes a day three days later. On 16 November the 13th is there: the first contract settles to
  // the published value. The 14th never comes, so the second keeps waiting.
  setClock(clock, '2026-11-16T07:00:00Z');
  const out = await live.cycle();
  const rain13 = r1(fake.value('daily', cell, 'PRECTOTCORR', '2026-11-13'));
  assert.deepEqual(out.settled.map((s) => [s.contractKey, s.value, s.hit]), [[good.contractKey, rain13, rain13 >= dayLine]]);
  assert.deepEqual([view(good.id).status, view(good.id).payout, view(good.id).closedOn], ['settled', rain13 >= dayLine ? 100 : 0, '2026-11-16']);
  assert.deepEqual([view(lost.id).status, view(lost.id).settlesAfter], ['awaiting_data', '2026-11-17']);
  assertConserved(venue, 'after the first settlement');

  // Still missing a week later, with the source only 5 days past the window: it keeps waiting.
  setClock(clock, '2026-11-22T07:00:00Z');
  assert.deepEqual((await live.cycle()).voided, []);
  assert.equal(view(lost.id).status, 'awaiting_data');
  // Once the source has published 14 days past the window (the 28th is out on 1 December) the 10% rule decides:
  // the one-day window is void and everything paid for it comes back.
  setClock(clock, '2026-11-30T07:00:00Z');
  assert.deepEqual((await live.cycle()).voided, []);
  setClock(clock, '2026-12-01T07:00:00Z');
  const voided = await live.cycle();
  assert.deepEqual(voided.voided.map((v) => v.contractKey), [lost.contractKey]);
  assert.deepEqual([view(lost.id).status, view(lost.id).payout], ['void', r2(lost.cost + lost.feePaid)]);

  // The 20-day window ends on 2 December with one day in twenty missing. It waits for the source to pass it by 14
  // days, then settles on the 19 days that exist, scaled to 20 (the rule for a total).
  setClock(clock, '2026-12-10T07:00:00Z');
  await live.cycle();
  assert.equal(view(wide.id).status, 'awaiting_data');
  setClock(clock, '2026-12-19T07:00:00Z');
  await live.cycle();
  const present = daysFrom('2026-11-13', 20).filter((d) => d !== '2026-11-14').map((d) => r1(fake.value('daily', cell, 'PRECTOTCORR', d)));
  const total = r6((present.reduce((a, b) => a + b, 0) * 20) / 19);
  assert.deepEqual([venue.contracts.get(wide.contractKey).result.value, view(wide.id).status, view(wide.id).payout], [total, 'settled', total >= longLine ? 0 : 100]);
  assertConserved(venue, 'at the end');
  // The wallet (whole cents inside the engine) holds what it had, less what was paid, plus every payout and refund.
  const won = venue.account(account).positions.reduce((sum, p) => sum + cents(p.payout ?? 0), 0);
  assert.equal(venue.wallet(account), before - paid + won);
});

test('live settlement: if the source goes quiet for good, a waiting contract is void 150 days after its window', async () => {
  const { live, venue, clock, fake } = makeLive({ at: '2026-11-11T10:00:00Z' });
  const { account } = fundedAccount(live);
  const before = venue.wallet(account);
  const line = await liveLine(live, 'HEAT', 'london', '20261113');
  const position = await liveBuy(live, { account, market: 'HEAT', place: 'london', line, window: { code: '20261113' }, size: 100 });
  fake.down = true;
  setClock(clock, '2027-04-12T07:00:00Z'); // 150 days after 13 November
  await live.cycle();
  assert.equal(venue.account(account).positions[0].status, 'awaiting_data');
  setClock(clock, '2027-04-13T07:00:00Z');
  const out = await live.cycle();
  assert.deepEqual(out.voided.map((v) => v.contractKey), [position.contractKey]);
  assert.deepEqual([venue.account(account).positions[0].status, venue.wallet(account)], ['void', before]);
  assertConserved(venue);
});

// What each newly opened market must settle to, worked out here from the source's raw numbers, never through the
// engine's own statistic: [market, window, the value].
const rise = (xs) => xs.reduce((best, x, i) => (i ? Math.max(best, x - xs[i - 1]) : best), 0);
const fall = (xs) => xs.reduce((best, x, i) => (i ? Math.max(best, xs[i - 1] - x) : best), 0);
const within = (xs, span, move) => {
  let best = 0;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j <= i + span && j < xs.length; j++) best = Math.max(best, move(xs[i], xs[j]));
  return best;
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('live part D: every newly sourced market settles to an independent recompute from the source numbers', async () => {
  const { live, venue, clock, fake } = makeLive({ at: '2026-11-11T10:00:00Z' });
  const { account } = fundedAccount(live);
  const cell = cellOf(40.713, -74.006);
  const days = daysFrom('2026-11-13', 5);
  const daily = (name, list = days) => list.map((d) => fake.value('daily', cell, name, d));
  const hours = (date, from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${date}T00:00:00Z`) + (from + i) * 3600000).toISOString().slice(0, 13));
  const hourly = (name, list) => list.map((h) => fake.value('hourly', cell, name, h));
  const five = { start: '2026-11-13', days: 5 };
  const january = daysFrom('2027-01-11', 7);
  const oneDay = hours('2026-11-13', 0, 24);
  const block = hours('2026-11-13', 12, 6);
  const cases = [
    ['HUMIDITY', five, Math.max(...daily('RH2M').map(r1))],
    ['SUNSHINE', five, mean(daily('ALLSKY_SFC_SW_DWN').map(r2))],
    ['CLOUD', five, mean(daily('CLOUD_AMT').map(r1))],
    ['CLOUD-JUMP', five, rise(daily('CLOUD_AMT').map(r1))],
    ['SUN-JUMP', five, rise(daily('ALLSKY_SFC_SW_DWN').map(r2))],
    ['PRESSURE-DROP', five, fall(daily('PS').map((kpa) => r1(kpa * 10)))],
    ['SNOW', { code: '2027W02' }, daily('PRECSNO', january).map(r1).reduce((a, b) => a + b, 0)],
    ['SNOW-1H', { start: '2027-01-11', days: 7 }, Math.max(...hourly('PRECSNO', january.flatMap((d) => hours(d, 0, 24))))],
    ['RAIN-1H', { code: '20261113' }, Math.max(...hourly('PRECTOTCORR', oneDay))],
    ['TEMP-3H', { code: '20261113' }, within(hourly('T2M', oneDay), 3, (a, b) => Math.abs(b - a))],
    ['WIND-1H', { code: '20261113' }, within(hourly('WS10M', oneDay).map((ms) => r1(ms * 3.6)), 1, (a, b) => b - a)],
    ['PRESSURE-3H', { code: '20261113' }, within(hourly('PS', oneDay).map((kpa) => r1(kpa * 10)), 3, (a, b) => a - b)],
    ['HEAT', { start: '2026-11-13T12', hours: 6 }, Math.max(...hourly('T2M', block))],
    ['WIND', { start: '2026-11-13T12', hours: 6 }, Math.max(...hourly('WS10M', block).map((ms) => r1(ms * 3.6)))],
  ];
  const bought = [];
  for (const [market, window, value] of cases) {
    const line = await liveLine(live, market, 'newyork', window);
    const position = await liveBuy(live, { account, market, place: 'newyork', line, window, size: 60 });
    bought.push({ market, position, line, value: r6(value) });
  }
  assert.ok(bought.every((b) => b.position.contractKey.includes('@c:40.5,-73.75:')));
  // Cloud is published about 75 days late and sunshine about 9: by mid February everything above is out.
  setClock(clock, '2027-02-15T07:00:00Z');
  await live.cycle();
  for (const { market, position, line, value } of bought) {
    const { result, reading } = venue.contracts.get(position.contractKey);
    assert.equal(result?.void, false, `${market} settled`);
    assert.equal(result.value, value, `${market} value`);
    const hit = reading.op === '>=' ? value >= line : value <= line;
    const after = venue.account(account).positions.find((p) => p.id === position.id);
    assert.deepEqual([after.status, after.payout], ['settled', hit ? 60 : 0], `${market} payout`);
  }
  assertConserved(venue);
});

test('live part D: the markets with no source are gone, the sourced ones are open, and the replay list is as it was', () => {
  const { venue } = makeLive();
  const live = venue.markets().markets;
  for (const id of LIVE_REMOVED) assert.ok(!live.some((m) => m.id === id) && !venue.meta().readings.some((r) => r.id === id), `${id} is not listed`);
  throwsCode(() => venue.marketDetail('HAIL', {}), 'not_found');
  assert.ok(live.every((m) => m.status === 'open' && m.reading.fillable), 'every listed live market can be filled');
  for (const id of ['HUMIDITY', 'SUNSHINE', 'CLOUD', 'CLOUD-JUMP', 'SUN-JUMP', 'PRESSURE-DROP', 'SNOW-1H', 'RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H']) assert.ok(live.some((m) => m.id === id), id);
  assert.equal(live.length, LIVE_READINGS.length);
  for (const m of live) {
    assert.ok(['temperature', 'precipitation', 'dryness', 'wind', 'sky', 'air', 'storms'].includes(m.reading.category), `${m.id} category`);
    assert.ok(m.reading.categoryLabel && ['Level', 'How fast', 'How long'].includes(m.reading.measureLabel), `${m.id} labels`);
  }
  // Replay: the same list as before, with the no-data readings listed and not fillable.
  const replay = makeVenue().venue.markets().markets;
  assert.deepEqual(replay.filter((m) => m.status === 'listed').map((m) => m.id).sort(), ['CLOUD', 'HAIL', 'HUMIDITY', 'LIGHTNING', 'LIGHTNING-RATE', 'SNOW-1H', 'SUNSHINE']);
  assert.equal(replay.length, 28);
});

test('live pricing: the forecast method is off, close-in contracts are tier B from past weather, and a later day in the table changes nothing', async () => {
  const at = '2026-11-11T10:00:00Z';
  const honest = makeLive({ at, lag: { daily: 1, hourly: 1, ALLSKY_SFC_SW_DWN: 1, CLOUD_AMT: 1 } }); // published through yesterday
  const leaky = makeLive({ at, lag: { daily: 0, hourly: 0, ALLSKY_SFC_SW_DWN: 0, CLOUD_AMT: 0 } }); // a source that already holds today (the server never asks past today)
  const ask = async ({ live }) => {
    const { account } = fundedAccount(live);
    const out = [];
    for (const [market, window] of [['RAIN', { code: '2026W47' }], ['HEAT', { code: '20261112' }], ['SUNSHINE', { code: '2026W47' }], ['TEMP-3H', { start: '2026-11-12T06', hours: 6 }]]) {
      const line = await liveLine(live, market, 'newyork', window);
      const request = await liveAsk(live, { account, market, place: 'newyork', line, window, size: 80 });
      const query = { market, place: 'newyork', line, size: 80, ...(window.code ? { window: window.code } : { start: window.start, hours: window.hours }) };
      out.push({ line, quotes: request.quotes.map((q) => [q.maker, q.price, q.method, q.tier]), risk: live.venue.risk(query) });
    }
    return out;
  };
  const a = await ask(honest);
  const b = await ask(leaky);
  const lastDay = (t) => addDays(t.start, t.n - 1);
  assert.deepEqual([lastDay(honest.source.get('daily', 'c:40.5,-73.75')), lastDay(leaky.source.get('daily', 'c:40.5,-73.75'))], ['2026-11-10', '2026-11-11']);
  assert.deepEqual(b, a, 'weather dated today or later is never read');
  for (const row of a) {
    const house = row.quotes.find((q) => q[0] === 'house');
    assert.ok(['H-2.0', 'HH-2.0'].includes(house[2]) && house[3] === 'B', 'past-weather method, tier B inside 14 days');
  }
  assert.equal(honest.venue.forecast, null);
  assert.ok(honest.venue.meta().places.every((p) => p.forecast === false));
});

test('live risk: years, range, months and the replay add up, for either side, and use only days before today', async () => {
  const { live, venue } = makeLive({ at: '2026-11-11T10:00:00Z' });
  const window = '2026W48';
  const line = await liveLine(live, 'RAIN', '40.71,-74.01', window);
  const price = venue.price('RAIN', { place: '40.71,-74.01', line, window });
  for (const side of ['yes', 'no']) {
    const risk = venue.risk({ market: 'RAIN', place: '40.71,-74.01', line, size: 250, side, window });
    assert.deepEqual([risk.place.kind, risk.place.id, risk.window.code, risk.line, risk.unit], ['point', 'c:40.5,-73.75', '2026W48', line, 'mm']);
    assert.deepEqual(risk.years, price.history);
    assert.ok(risk.years.length >= 40 && risk.years.every((y) => y.year <= 2025), 'the same week in every past year, none of it from this year');
    assert.deepEqual([risk.hitYears, risk.totalYears], [risk.years.filter((y) => y.hit).length, risk.years.length]);
    const sorted = risk.years.map((y) => y.value).sort((x, y) => x - y);
    const p = risk.percentiles;
    assert.ok(sorted[0] <= p.p5 && p.p5 <= p.p25 && p.p25 <= p.p50 && p.p50 <= p.p75 && p.p75 <= p.p95 && p.p95 <= sorted.at(-1));
    assert.equal(p.p50, Math.round(sorted[(sorted.length - 1) / 2] * 1000) / 1000); // 45 years: the middle one
    assert.deepEqual(risk.byMonth.map((m) => m.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.ok(risk.byMonth.every((m) => m.chance >= 0 && m.chance <= 1 && m.samples > 1000));
    assert.deepEqual(risk.price, { ask: price.ask, bid: price.bid });
    // The replay: every year costs today's price for that side plus the 1% fee, and pays the size when that side won.
    const unit = side === 'yes' ? price.ask : Math.round((1 - price.bid) * 1000) / 1000;
    const cost = cents(250 * unit) + Math.round(cents(250 * unit) * 0.01);
    const { replay } = risk;
    assert.deepEqual([replay.size, replay.price, replay.years.length], [250, unit, risk.years.length]);
    replay.years.forEach((y, i) => {
      const won = (side === 'yes') === risk.years[i].hit;
      assert.deepEqual([y.year, cents(y.cost), y.payout, cents(y.net)], [risk.years[i].year, cost, won ? 250 : 0, (won ? 25000 : 0) - cost]);
    });
    assert.equal(cents(replay.totalCost), replay.years.reduce((sum, y) => sum + cents(y.cost), 0));
    assert.equal(cents(replay.totalPayout), replay.years.reduce((sum, y) => sum + cents(y.payout), 0));
    const nets = replay.years.map((y) => y.net);
    assert.deepEqual([replay.worstYear.net, replay.bestYear.net], [Math.min(...nets), Math.max(...nets)]);
    assert.equal(replay.years.find((y) => y.year === replay.worstYear.year).net, replay.worstYear.net);
  }
  // Chance by month is the plain share of past windows: recount January here from the table.
  const table = live.source.get('daily', 'c:40.5,-73.75');
  let hits = 0;
  let samples = 0;
  for (let year = 1981; year <= 2026; year++) {
    for (let day = 1; day <= 31; day++) {
      const start = Math.round((Date.UTC(year, 0, day) - Date.parse(table.start)) / 86400000);
      if (start + 7 > table.n) continue;
      samples++;
      if (r6([...table.rain.slice(start, start + 7)].reduce((a, b) => a + b, 0)) >= line) hits++;
    }
  }
  const january = venue.risk({ market: 'RAIN', place: 'newyork', line, window }).byMonth[0];
  assert.deepEqual([january.samples, january.chance], [samples, Math.round((hits / samples) * 10000) / 10000]);
  throwsCode(() => venue.risk({ market: 'RAIN', place: 'newyork', line: 0.123, window }), 'bad_request');
  throwsCode(() => venue.risk({ market: 'RAIN', place: 'newyork', line, window, side: 'maybe' }), 'bad_request');
});

// A venue's whole visible state, for comparing a venue with its restored copy.
const picture = (venue, accounts) => ({
  state: venue.state(), accounts: accounts.map((a) => venue.account(a)), vault: venue.vaultView(), makers: venue.makerList(),
  interest: venue.listInterest({}), activity: venue.activity({ limit: 1000 }), fund: venue.defaultFundView(), markets: venue.markets(),
});

test('live state: a snapshot written to the file and read by a new server gives the same venue, to the cent, and it carries on the same', async () => {
  const first = makeLive({ at: '2026-11-11T10:00:00Z', state: true });
  const { live, venue, clock, fake, dir, statePath } = first;
  const amy = fundedAccount(live);
  const ben = fundedAccount(live);
  const week = { code: '2026W48' };
  const rainLine = await liveLine(live, 'RAIN', 'newyork', week);
  await liveBuy(live, { account: amy.account, market: 'RAIN', place: 'newyork', line: rainLine, window: week, size: 300 });
  const early = await liveBuy(live, { account: amy.account, market: 'HEAT', place: 'london', line: await liveLine(live, 'HEAT', 'london', week), window: week, size: 200 });
  const closing = venue.closePosition(early.id, { account: amy.account });
  venue.accept(closing.requestId, { quoteId: closing.quotes[0].quoteId });
  await liveBuy(live, { account: ben.account, market: 'TEMP-3H', place: '40.71,-74.01', line: await liveLine(live, 'TEMP-3H', '40.71,-74.01', { code: '20261113' }), window: { code: '20261113' }, size: 100 });
  // Resting interest, one matched pair, and a request left open with live quotes.
  await live.prepare([{ place: 'newyork', market: 'RAIN', window: week }]);
  venue.postInterest({ account: amy.account, market: 'RAIN', place: 'newyork', line: rainLine + 5, window: week, side: 'yes', size: 150, limit: 0.3 });
  const matched = venue.postInterest({ account: ben.account, market: 'RAIN', place: 'newyork', line: rainLine + 5, window: week, side: 'no', size: 100, limit: 0.75 });
  assert.equal(matched.matched.length, 1);
  const open = await liveAsk(live, { account: ben.account, market: 'RAIN', place: 'newyork', line: rainLine, window: week, side: 'no', size: 120 });
  // Two days later the hourly contract has settled.
  setClock(clock, '2026-11-16T07:00:00Z');
  await live.cycle();
  assert.ok(venue.account(ben.account).positions.some((p) => p.status === 'settled'));
  const reopened = await liveAsk(live, { account: ben.account, market: 'RAIN', place: 'newyork', line: rainLine, window: week, side: 'no', size: 120 });
  live.save();
  assertConserved(venue);

  const accounts = [amy.account, ben.account, 'investor-1'];
  const snap = JSON.parse(JSON.stringify(venue.snapshot()));
  assert.ok(!JSON.stringify(snap).includes(amy.token) && !JSON.stringify(snap).includes(ben.token), 'the state file holds no token');

  // A new process: same folder, same clock, nothing asked from the source.
  const calls = fake.calls.length;
  const source = new PowerSource({ dir: `${dir}/cache`, fetchText: fake.fetchText, now: () => clock.ms, sleep: async () => {} });
  const second = await LiveVenue.start({ source, statePath, cities: NAMED, now: () => clock.ms });
  assert.equal(fake.calls.length, calls, 'the cells came from the disk');
  assert.deepEqual(picture(second.venue, accounts), picture(venue, accounts));
  assert.deepEqual(JSON.parse(JSON.stringify(second.venue.snapshot())), snap);
  assert.deepEqual(second.venue.ledgers(), venue.ledgers());
  assert.equal(second.accountOf(`Bearer ${amy.token}`), amy.account);
  assert.equal(second.accountOf(`Bearer ${'0'.repeat(64)}`), null);

  // Both carry on the same: the quote that was open before the restart fills on both, and a new request gets the
  // same quotes with the same ids.
  const fill = (v) => v.accept(reopened.requestId, { quoteId: reopened.quotes.find((q) => q.maker === 'house').quoteId });
  assert.deepEqual(fill(second.venue), fill(venue));
  const next = (v) => v.rfq({ account: amy.account, market: 'HEAT', place: 'london', line: 10, window: { code: '2026W49' }, side: 'yes', size: 90 });
  await live.prepare([{ place: 'london', market: 'HEAT' }]);
  assert.deepEqual(next(second.venue), next(venue));
  assert.deepEqual(picture(second.venue, accounts), picture(venue, accounts));
  assert.equal(open.status, 'open');
  assertConserved(second.venue);

  // A state file from another mode, or a damaged one, is refused and left alone.
  assert.throws(() => makeVenue().venue.restore(snap), /live mode/);
  const { writeFileSync, readFileSync } = await import('node:fs');
  writeFileSync(statePath, '{ not json');
  await assert.rejects(LiveVenue.start({ source, statePath, cities: NAMED, now: () => clock.ms }), /cannot be read/);
  assert.equal(readFileSync(statePath, 'utf8'), '{ not json');
});

test('replay state: snapshot and restore give the same venue there too, through settlement', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  buy(venue, { account: 'amy', market: 'RAIN', place: 'NYC', line: someLine(venue, 'RAIN', 'NYC', '2025W47'), window: '2025W47', size: 400 });
  buy(venue, { account: 'amy', market: 'HEAT', place: 'LON', line: someLine(venue, 'HEAT', 'LON', '2025M12'), window: '2025M12', size: 300, side: 'no' });
  venue.withdraw({ account: 'foundation', shares: 1000 });
  venue.advance({ days: 3 });
  const snap = JSON.parse(JSON.stringify(venue.snapshot()));
  const { venue: copy } = makeVenue();
  copy.restore(snap);
  const accounts = ['amy', 'foundation', 'investor-1'];
  assert.deepEqual(picture(copy, accounts), picture(venue, accounts));
  assert.deepEqual(copy.advance({ days: 40 }), venue.advance({ days: 40 }));
  assert.deepEqual(picture(copy, accounts), picture(venue, accounts));
  assertConserved(copy);
  assert.throws(() => makeLive().venue.restore(snap), /replay mode/);
});

test('live money: every ledger adds up after each step of a session with trades, a match, an early exit, settlements and a void', async () => {
  const { live, venue, clock } = makeLive({ at: '2026-11-11T10:00:00Z', holes: new Set(['T2M_MAX|2026-11-15']) });
  const amy = fundedAccount(live).account;
  const ben = fundedAccount(live).account;
  const step = (label) => assertConserved(venue, label);
  step('after the faucet');
  const week = { code: '2026W48' };
  for (const [market, place, window, side] of [['RAIN', 'newyork', week, 'yes'], ['HEAT', 'london', { code: '20261115' }, 'yes'], ['HUMIDITY', '35.7,139.7', week, 'no'], ['RAIN-1H', 'newyork', { code: '20261113' }, 'yes'], ['DRY-RUN', 'london', { code: '2026M12' }, 'yes']]) {
    await liveBuy(live, { account: amy, market, place, line: await liveLine(live, market, place, window), window, side, size: 150 });
    step(`after buying ${market}`);
  }
  const makerQuote = async () => {
    for (let n = 0; n < 12; n++) {
      const request = await liveAsk(live, { account: ben, market: 'RAIN', place: 'newyork', line: await liveLine(live, 'RAIN', 'newyork', week), window: week, size: 100 + n });
      const quote = request.quotes.find((q) => q.maker !== 'house' && q.maker !== 'match');
      if (quote) return venue.accept(request.requestId, { quoteId: quote.quoteId, size: Math.min(100, quote.maxSize) });
    }
    return null;
  };
  assert.ok(await makerQuote(), 'an outside maker quoted within twelve asks');
  step('after a maker trade');
  const line = await liveLine(live, 'COLD', 'london', week);
  venue.postInterest({ account: amy, market: 'COLD', place: 'london', line, window: week, side: 'yes', size: 200, limit: 0.4 });
  venue.postInterest({ account: ben, market: 'COLD', place: 'london', line, window: week, side: 'no', size: 200, limit: 0.65 });
  step('after a match');
  const mine = venue.account(amy).positions.find((p) => p.market === 'DRY-RUN');
  const closing = venue.closePosition(mine.id, { account: amy });
  venue.accept(closing.requestId, { quoteId: closing.quotes[0].quoteId });
  step('after an early exit');
  for (const at of ['2026-11-14T03:00:00Z', '2026-11-17T03:00:00Z', '2026-12-02T03:00:00Z', '2026-12-20T03:00:00Z']) {
    setClock(clock, at);
    await live.cycle();
    step(`on ${at.slice(0, 10)}`);
  }
  const statuses = venue.account(amy).positions.map((p) => [p.market, p.status]);
  assert.deepEqual(statuses.find(([market]) => market === 'HEAT'), ['HEAT', 'void'], 'the day that was never published is void');
  assert.ok(statuses.filter(([, status]) => status === 'settled').length >= 3);
  assert.ok(venue.state().ledgers.total === venue.state().ledgers.expected);
  // Wording: live sentences name the test token, never dollars.
  assert.ok(venue.activity({ limit: 1000 }).events.every((e) => !/\$\d|test dollars|simulated/.test(e.text)), 'no dollars or simulation words in live events');
  assert.ok(venue.activity({ type: 'trade' }).events[0].text.includes('tUSDC'));
});
