// The live testnet over HTTP (API.md version 4), on made-up weather from the fake POWER. The only network use is
// this test's own calls to the server on 127.0.0.1; anything else fails the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from '../server.js';
import { LiveVenue } from '../src/live/live.js';
import { PowerSource } from '../src/live/power.js';
import { makeLive, setClock, NAMED } from '../test-kit/live-kit.mjs';

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('http://127.0.0.1:')) throw new Error(`a live test tried to use the network: ${url}`);
  return realFetch(url, init);
};

async function boot(made = makeLive({ at: '2026-11-11T10:00:00Z', state: true })) {
  const server = createServer({ live: made.live });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const headers = { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) };
    const response = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, body: await (path.startsWith('/api/') ? response.json() : response.text()) };
  };
  const expect = async (promise, status, code) => {
    const answer = await promise;
    assert.deepEqual([answer.status, answer.body.error], [status, code], JSON.stringify(answer.body));
    assert.ok(answer.body.message.length > 10 && !/\$\d|simulated|test dollars/.test(answer.body.message), 'a plain message in live words');
    return answer.body;
  };
  return { ...made, server, base, get: (path, token) => call('GET', path, undefined, token), post: (path, body, token) => call('POST', path, body ?? {}, token), expect };
}

const keys = (object) => Object.keys(object).sort();

test('live HTTP: session, tokens, faucet, a point, risk, quote, trade, restart, with the shapes of API version 4', async () => {
  const made = await boot();
  const { server, get, post, expect, clock, fake, statePath } = made;
  try {
    // 1, 2: state and meta.
    const state = (await get('/api/state')).body;
    assert.deepEqual([state.mode, state.today, state.simDate, state.dataEnd], ['live', '2026-11-11', undefined, undefined]);
    const meta = (await get('/api/meta')).body;
    assert.deepEqual(meta.network, { name: 'Ceraunic testnet', token: 'tUSDC' });
    assert.deepEqual(meta.places.map((p) => [p.id, p.kind]), [['london', 'named'], ['newyork', 'named'], ['tokyo', 'named']]);
    assert.deepEqual(keys(meta.places[0]), ['cell', 'code', 'country', 'forecast', 'hourly', 'id', 'kind', 'lat', 'lon', 'name', 'source', 'tz']);
    assert.deepEqual(meta.places[0].cell, { lat: 51.5, lon: 0, widthKm: 50 });

    // 13: the markets list. Removed markets are absent; every row has id, reading, status.
    const markets = (await get('/api/markets')).body.markets;
    assert.ok(markets.every((m) => m.id && m.reading && m.status === 'open' && m.reading.fillable !== false));
    assert.ok(!markets.some((m) => ['HAIL', 'LIGHTNING', 'LIGHTNING-RATE'].includes(m.id)) && markets.some((m) => m.id === 'SUNSHINE'));
    for (const key of ['category', 'categoryLabel', 'measureLabel']) assert.ok(markets.every((m) => typeof m.reading[key] === 'string'), key);
    await expect(get('/api/markets/LIGHTNING'), 404, 'not_found');

    // 3: sessions and tokens.
    const amy = (await post('/api/session')).body;
    const ben = (await post('/api/session')).body;
    assert.match(amy.account, /^0x[0-9a-f]{40}$/);
    assert.match(amy.token, /^[0-9a-f]{64}$/);
    assert.notEqual(amy.account, ben.account);
    assert.equal((await get(`/api/accounts/${amy.account}`, amy.token)).body.wallet, 0);
    await expect(get(`/api/accounts/${amy.account}`), 401, 'unauthorized');
    await expect(get(`/api/accounts/${amy.account}`, 'f'.repeat(64)), 401, 'unauthorized');
    await expect(get(`/api/accounts/${amy.account}`, ben.token), 403, 'not_owner');
    await expect(post('/api/faucet', { account: amy.account }), 401, 'unauthorized');
    await expect(post('/api/faucet', { account: amy.account }, ben.token), 403, 'not_owner');

    // 4: the faucet, once per UTC day.
    assert.equal((await post('/api/faucet', { account: amy.account }, amy.token)).body.wallet, 10000);
    const locked = await expect(post('/api/faucet', { account: amy.account }, amy.token), 429, 'locked');
    assert.match(locked.message, /once per UTC day/);
    assert.equal((await post('/api/faucet', { account: ben.account }, ben.token)).body.wallet, 10000);

    // 5, 6: resolve.
    const found = (await get('/api/places/resolve?q=40.71,-74.01')).body.places;
    assert.deepEqual(found.map((p) => [p.id, p.kind, p.name, p.cell]), [['c:40.5,-73.75', 'point', '40.71, -74.01', { lat: 40.5, lon: -73.75, widthKm: 50 }]]);
    assert.deepEqual((await get('/api/places/resolve?q=tok')).body.places.map((p) => p.id), ['tokyo']);
    assert.deepEqual((await get('/api/places/resolve?q=atlantis')).body, { places: [] });
    await expect(get('/api/places/resolve?q=95,200'), 400, 'bad_request');
    assert.equal(fake.calls.length, 0, 'resolving loads nothing');

    // 7, 8: a market for a point (the page sends the cell centre). The first ask loads the cell, once.
    const detail = (await get('/api/markets/RAIN?place=40.5,-73.75&window=2026W48')).body;
    assert.equal(fake.calls.length, 1);
    assert.deepEqual([detail.place.id, detail.place.kind, detail.window.code, detail.lines.length >= 2], ['c:40.5,-73.75', 'point', '2026W48', true]);
    assert.match(detail.source, /NASA POWER daily data for the grid cell centred 40\.5, -73\.75/);
    const line = detail.lines.at(-1).line;
    const price = (await get(`/api/markets/RAIN/price?place=40.5,-73.75&line=${line}&window=2026W48`)).body;
    assert.deepEqual([price.contractKey, price.place.id, price.status, price.tier], [`RAIN@c:40.5,-73.75:${line}:2026W48`, 'c:40.5,-73.75', 'open', 'B']); // 12 days ahead: inside 14, so tier B
    assert.equal((await get(`/api/markets/RAIN/price?place=40.5,-73.75&line=${line}&window=2026W49`)).body.tier, 'A'); // 19 days ahead
    assert.match(price.plain, /pays 1 tUSDC per 1 tUSDC of size/);

    // 9: risk.
    const risk = (await get(`/api/risk?market=RAIN&place=40.5,-73.75&line=${line}&size=500&side=yes&window=2026W48`)).body;
    for (const key of ['place', 'window', 'line', 'unit', 'years', 'hitYears', 'totalYears', 'percentiles', 'byMonth', 'price', 'replay']) assert.ok(key in risk, key);
    assert.deepEqual([risk.place.id, risk.byMonth.length, risk.replay.size, keys(risk.replay.years[0])], ['c:40.5,-73.75', 12, 500, ['cost', 'net', 'payout', 'year']]);
    assert.deepEqual(keys(risk.replay), ['bestYear', 'feeRate', 'price', 'size', 'totalCost', 'totalPayout', 'worstYear', 'years']);
    const custom = (await get(`/api/risk?market=RAIN&place=newyork&line=${line}&start=2026-11-20&days=7`)).body;
    assert.deepEqual([custom.place.id, custom.place.kind, custom.window.code], ['newyork', 'named', '20261120D7']);

    // A quote and a trade. The request needs the account's own token.
    const leg = { account: amy.account, market: 'RAIN', place: '40.5,-73.75', line, window: { code: '2026W48' }, side: 'yes', size: 200 };
    await expect(post('/api/rfq', leg), 401, 'unauthorized');
    await expect(post('/api/rfq', leg, ben.token), 403, 'not_owner');
    const rfq = (await post('/api/rfq', leg, amy.token)).body;
    assert.deepEqual([rfq.legs[0].contractKey, rfq.legs[0].place, rfq.place.id, rfq.place.kind], [price.contractKey, 'c:40.5,-73.75', 'c:40.5,-73.75', 'point']);
    const house = rfq.quotes.find((q) => q.maker === 'house');
    // 15: every part of the house price has a plain label.
    assert.deepEqual(house.parts.map((p) => p.label), ['Fair value', 'Base margin', 'Few past years', 'Time to start', 'Size', 'Vault balance', 'Untested market', 'Forecast doubt', 'Selective buying']);
    assert.equal(house.method, 'H-2.0');
    await expect(post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: house.quoteId }), 401, 'unauthorized');
    await expect(post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: house.quoteId }, ben.token), 403, 'not_owner');
    const accepted = (await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: house.quoteId }, amy.token)).body;
    assert.deepEqual([accepted.positions[0].contractKey, accepted.positions[0].place, accepted.positions[0].status], [price.contractKey, 'c:40.5,-73.75', 'open']);
    assert.ok(accepted.wallet < 10000);
    // The same contract by name: the same key.
    const byName = (await post('/api/rfq', { ...leg, account: ben.account, place: 'newyork', side: 'no' }, ben.token)).body;
    assert.deepEqual([byName.legs[0].contractKey, byName.place.id], [price.contractKey, 'newyork']);
    // A one-day hourly contract that will be waiting for data in two days.
    const hourly = (await get('/api/markets/RAIN-1H?place=newyork&window=20261112')).body;
    assert.equal(fake.calls.length, 2, 'the hourly record was loaded for the first hourly ask');
    const soon = (await post('/api/rfq', { account: ben.account, market: 'RAIN-1H', place: 'newyork', line: hourly.lines.at(-1).line, window: { code: '20261112' }, side: 'yes', size: 100 }, ben.token)).body;
    assert.equal(soon.quotes.find((q) => q.maker === 'house').method, 'HH-2.0');
    await post(`/api/rfq/${soon.requestId}/accept`, { quoteId: soon.quotes.find((q) => q.maker === 'house').quoteId }, ben.token);
    await expect(post(`/api/positions/${accepted.positions[0].id}/close`, { account: ben.account }, ben.token), 403, 'not_owner');
    await expect(post(`/api/positions/${accepted.positions[0].id}/close`, { account: amy.account }, ben.token), 403, 'not_owner');

    // No data: a cell the source cannot give.
    fake.down = true;
    const none = await expect(get('/api/markets/RAIN?place=-10.2,20.3'), 404, 'data_unavailable');
    assert.match(none.message, /grid cell at -10, 20/);
    await expect(post('/api/rfq', { ...leg, place: '-10.2,20.3' }, amy.token), 404, 'data_unavailable');
    fake.down = false;

    // 11 and the rest: no clock control, no reset; the other routes keep answering.
    await expect(post('/api/clock/advance', { days: 1 }), 403, 'not_allowed');
    await expect(post('/api/reset'), 403, 'not_allowed');
    await expect(post('/api/maker/desk/topup', { amount: 10 }), 401, 'unauthorized');
    for (const path of ['/api/vault', '/api/activity', '/api/makers', '/api/default-fund', '/api/interest', '/api/chain']) assert.equal((await get(path)).status, 200, path);
    assert.match((await get('/')).body, /<html/i);

    // 10: two days on, the hourly window has ended and its hours are not published: awaiting_data.
    setClock(clock, '2026-11-13T02:00:00Z');
    const waiting = (await get(`/api/accounts/${ben.account}`, ben.token)).body.positions[0];
    assert.deepEqual([waiting.status, waiting.settlesAfter, waiting.value], ['awaiting_data', '2026-11-15', null]);
    assert.equal((await get('/api/state')).body.today, '2026-11-13');
    assert.equal((await post('/api/faucet', { account: amy.account }, amy.token)).body.wallet, Math.round((accepted.wallet + 10000) * 100) / 100);
    // The timer's turn: a day later the hours are out and the position settles.
    setClock(clock, '2026-11-14T08:00:00Z');
    await made.live.cycle();
    const after = (await get(`/api/accounts/${ben.account}`, ben.token)).body;
    assert.equal(after.positions[0].status, 'settled');
    const ledgers = (await get('/api/state')).body.ledgers;
    assert.equal(ledgers.total, ledgers.expected);

    // The state file is written after every change. A new server on the same folder knows the accounts, the
    // tokens and the balances, and asks the source for nothing.
    assert.ok(existsSync(statePath));
    const saved = JSON.parse(readFileSync(statePath, 'utf8'));
    assert.equal(saved.positions.length, 2);
    const before = { amy: (await get(`/api/accounts/${amy.account}`, amy.token)).body, ben: after, state: (await get('/api/state')).body };
    const calls = fake.calls.length;
    const source = new PowerSource({ dir: `${made.dir}/cache`, fetchText: fake.fetchText, now: () => clock.ms, sleep: async () => {} });
    const restarted = await boot({ ...made, live: await LiveVenue.start({ source, statePath, cities: NAMED, now: () => clock.ms }) });
    try {
      assert.deepEqual((await restarted.get(`/api/accounts/${amy.account}`, amy.token)).body, before.amy);
      assert.deepEqual((await restarted.get(`/api/accounts/${ben.account}`, ben.token)).body, before.ben);
      assert.deepEqual((await restarted.get('/api/state')).body, before.state);
      assert.equal(fake.calls.length, calls);
    } finally {
      restarted.server.close();
    }
  } finally {
    server.close();
  }
});

test('live HTTP: every reading says how many days after a window its last value is published, and a day that began locally says so', async () => {
  const made = await boot();
  const { server, get } = made;
  try {
    // The cloud column is published about 11 weeks late and the hourly record in 2 days: a screen that showed the
    // ordinary 3 days for a cloud contract would promise a settlement 10 weeks too early.
    const lag = (readings) => Object.fromEntries(readings.map((r) => [r.id, r.settleLagDays]));
    const fromMeta = lag((await get('/api/meta')).body.readings);
    const fromList = lag((await get('/api/markets')).body.markets.map((m) => m.reading));
    assert.deepEqual(fromList, fromMeta);
    assert.deepEqual([fromMeta.CLOUD, fromMeta['CLOUD-JUMP'], fromMeta.SUNSHINE, fromMeta['SUN-JUMP'], fromMeta.RAIN, fromMeta.HUMIDITY, fromMeta['RAIN-1H'], fromMeta['SNOW-1H']], [73, 73, 8, 8, 3, 3, 2, 2]);
    assert.ok(Object.values(fromMeta).every((d) => Number.isInteger(d) && d >= 2));
    assert.equal((await get('/api/markets/CLOUD?place=newyork&window=2026W48')).body.reading.settleLagDays, 73);
    // East of Greenwich tomorrow's day window is closed for sale because the local day has begun: a distinct message.
    const tokyo = (await get('/api/markets/HEAT/price?place=tokyo&line=20&window=20261112')).body;
    assert.deepEqual([tokyo.status, tokyo.closedMessage], ['closed', 'Closed: this day has already started at that place.']);
    const newYork = (await get('/api/markets/HEAT/price?place=newyork&line=20&window=20261112')).body;
    assert.deepEqual([newYork.status, newYork.closedMessage], ['open', undefined]);
  } finally {
    server.close();
  }
});

test('replay HTTP: the version 4 routes are not there, so the page keeps its version 3 behaviour', async () => {
  const server = createServer({ forecast: null });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (path, method = 'GET') => {
    const response = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
    return { status: response.status, body: await response.json() };
  };
  try {
    const state = (await get('/api/state')).body;
    assert.deepEqual([state.mode, state.simDate, state.today], ['replay', '2025-11-10', undefined]);
    assert.equal((await get('/api/meta')).body.network, undefined);
    assert.ok((await get('/api/meta')).body.readings.every((r) => !('settleLagDays' in r)), 'replay readings are unchanged');
    for (const [path, method] of [['/api/places/resolve?q=london', 'GET'], ['/api/risk?market=RAIN&place=NYC&line=20&window=2025W47', 'GET'], ['/api/session', 'POST']]) {
      const answer = await get(path, method);
      assert.deepEqual([answer.status, answer.body.error], [404, 'not_found'], path);
    }
    assert.equal((await get('/api/clock/advance', 'POST')).status, 400); // still there: it wants a number of days
  } finally {
    server.close();
  }
});
