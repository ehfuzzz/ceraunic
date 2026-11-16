// Public mode of the live testnet (API.md version 4.1), end to end on the fake POWER. The only network use is this
// test's own calls to servers on 127.0.0.1; anything else fails the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from '../server.js';
import { PowerSource } from '../src/live/power.js';
import { PUBLIC, CONTENT_POLICY, Visitors, visitorAddress, normalAddress, logLine } from '../src/live/public.js';
import { cellOf } from '../src/cells.js';
import { makeLive, fakePower, NAMED } from '../test-kit/live-kit.mjs';
import { pack, packList } from '../deploy/pack.mjs';

const VENUE = fileURLToPath(new URL('../', import.meta.url));
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('http://127.0.0.1:')) throw new Error(`a public-mode test tried to use the network: ${url}`);
  return realFetch(url, init);
};

// A public-mode server on the fake source. `from` names the visitor the way the tunnel does.
async function boot(config = {}, made = makeLive({ at: '2026-11-11T10:00:00Z', state: true })) {
  const lines = [];
  const server = createServer({ live: made.live, public: { log: (line) => lines.push(line), ...config } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { body, token, from, headers = {} } = {}) => {
    const all = { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(from ? { 'cf-connecting-ip': from } : {}), ...headers };
    const response = await fetch(base + path, { method, headers: all, body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined });
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* a page or a text file */ }
    return { status: response.status, headers: response.headers, text, body: json };
  };
  return { ...made, server, base, lines, get: (path, opts) => call('GET', path, opts), post: (path, opts) => call('POST', path, opts) };
}

const limited = (answer, about) => {
  assert.deepEqual([answer.status, answer.body?.error], [429, 'rate_limited'], JSON.stringify(answer.body));
  assert.match(answer.body.message, about);
  const wait = Number(answer.headers.get('retry-after'));
  assert.ok(Number.isInteger(wait) && wait >= 1 && wait <= 3600, `Retry-After ${answer.headers.get('retry-after')}`);
  return wait;
};
const HOUR = 3600000;

test('public: 600 calls an hour per visitor (shrunk to 5) trips, leaves other visitors and static files alone, and recovers', async () => {
  const t = await boot({ limits: { calls: 5 } });
  try {
    for (let i = 0; i < 5; i++) assert.equal((await t.get('/api/state', { from: '198.51.100.7' })).status, 200);
    const wait = limited(await t.get('/api/state', { from: '198.51.100.7' }), /Too many requests from your address.*5 an hour.*Try again in/);
    limited(await t.post('/api/session', { from: '198.51.100.7' }), /Too many requests/);
    // Not counted and not limited: the page, its files, robots.txt and the health check.
    for (const path of ['/', '/app.js', '/robots.txt', '/healthz']) assert.equal((await t.get(path, { from: '198.51.100.7' })).status, 200, path);
    assert.equal((await t.get('/api/state', { from: '198.51.100.8' })).status, 200, 'another visitor is not affected');
    // Just before the wait is over it still refuses; after it, it answers.
    t.clock.ms += (wait - 1) * 1000;
    limited(await t.get('/api/state', { from: '198.51.100.7' }), /Too many requests/);
    t.clock.ms += 1000;
    assert.equal((await t.get('/api/state', { from: '198.51.100.7' })).status, 200);
    t.clock.ms += HOUR;
    for (let i = 0; i < 5; i++) assert.equal((await t.get('/api/state', { from: '198.51.100.7' })).status, 200);
  } finally {
    t.server.close();
  }
});

test('public: 10 new sessions an hour per visitor (shrunk to 2) trips and recovers', async () => {
  const t = await boot({ limits: { sessions: 2 } });
  try {
    const first = (await t.post('/api/session', { from: '198.51.100.7' })).body;
    assert.match(first.token, /^[0-9a-f]{64}$/);
    assert.equal((await t.post('/api/session', { from: '198.51.100.7' })).status, 200);
    limited(await t.post('/api/session', { from: '198.51.100.7' }), /opened 2 new test accounts in the last hour/);
    assert.equal(t.venue.sessions.size, 2, 'a refused session opens no account');
    assert.equal((await t.get(`/api/accounts/${first.account}`, { from: '198.51.100.7', token: first.token })).status, 200, 'other calls still answer');
    assert.equal((await t.post('/api/session', { from: '198.51.100.9' })).status, 200);
    t.clock.ms += HOUR + 60000;
    assert.equal((await t.post('/api/session', { from: '198.51.100.7' })).status, 200);
  } finally {
    t.server.close();
  }
});

test('public: 20 loads an hour of cells not yet on disk per visitor (shrunk to 2) trips and recovers; loaded cells stay free', async () => {
  const t = await boot({ limits: { newCells: 2 } });
  try {
    const ask = (place, from = '198.51.100.7') => t.get(`/api/markets/RAIN?place=${place}&window=2026W48`, { from });
    assert.equal((await ask('40.5,-73.75')).status, 200);
    assert.equal((await ask('35.5,139.375')).status, 200);
    assert.equal(t.fake.calls.length, 2);
    limited(await ask('10,20'), /loaded 2 new weather records in the last hour/);
    assert.equal(t.fake.calls.length, 2, 'the refused load never reached the data source');
    assert.equal((await ask('40.5,-73.75')).status, 200, 'a cell already on disk costs nothing');
    assert.equal((await ask('newyork', '198.51.100.8')).status, 200);
    assert.equal((await ask('10,20', '198.51.100.8')).status, 200, 'another visitor has their own count');
    t.clock.ms += HOUR + 60000;
    assert.equal((await ask('-10,30')).status, 200);
    assert.equal(t.source.maxNewCellsPerHour, 120, 'the brake for everyone together stays');
  } finally {
    t.server.close();
  }
});

test('public: the table of visitors is bounded and the limits are numbers in one config object', () => {
  assert.deepEqual(PUBLIC.limits, { sessions: 10, calls: 2400, newCells: 20 });
  assert.deepEqual([PUBLIC.windowMs, PUBLIC.maxVisitors, PUBLIC.saveEveryMs, PUBLIC.dailyCopies], [HOUR, 20000, 2000, 7]);
  const visitors = new Visitors({ config: { ...PUBLIC, maxVisitors: 3 }, now: () => 0 });
  for (const id of ['a', 'b', 'c']) visitors.take(id, 'calls');
  visitors.take('a', 'calls'); // seen again: b is now the one seen longest ago
  visitors.take('d', 'calls');
  assert.deepEqual([...visitors.table.keys()], ['c', 'a', 'd']);
  // The hash is salted per start: the same address under two tables has two names, and neither holds the address.
  const other = new Visitors();
  assert.notEqual(visitors.idOf('198.51.100.7'), other.idOf('198.51.100.7'));
  assert.match(visitors.idOf('198.51.100.7'), /^[0-9a-f]{32}$/);
});

test('public: who the visitor is. The tunnel on loopback may name them; a forged header from any other peer is ignored', async () => {
  const req = (peer, headers = {}) => ({ socket: { remoteAddress: peer }, headers });
  // Loopback peer: the edge's own header, then CF-Connecting-IP, then the first X-Forwarded-For entry, then the socket.
  assert.equal(visitorAddress(req('127.0.0.1', { 'x-ceraunic-visitor': '203.0.113.1', 'cf-connecting-ip': '203.0.113.2', 'x-forwarded-for': '203.0.113.3' })), '203.0.113.1');
  assert.equal(visitorAddress(req('127.0.0.1', { 'cf-connecting-ip': '203.0.113.2', 'x-forwarded-for': '203.0.113.3, 10.0.0.1' })), '203.0.113.2');
  assert.equal(visitorAddress(req('::ffff:127.0.0.1', { 'x-forwarded-for': '203.0.113.3, 10.0.0.1' })), '203.0.113.3');
  assert.equal(visitorAddress(req('::1', {})), '0:0:0:0::/64');
  assert.equal(visitorAddress(req('127.0.0.1', { 'x-ceraunic-visitor': 'not an address', 'cf-connecting-ip': '203.0.113.2' })), '203.0.113.2', 'a header that is not an address is passed over');
  // Any other peer: its socket address, whatever it claims.
  for (const peer of ['203.0.113.50', '::ffff:203.0.113.50']) {
    assert.equal(visitorAddress(req(peer, { 'x-ceraunic-visitor': '198.51.100.1', 'cf-connecting-ip': '198.51.100.2', 'x-forwarded-for': '198.51.100.3' })), '203.0.113.50');
  }
  assert.equal(visitorAddress(req('127.0.0.2.evil', { 'cf-connecting-ip': '198.51.100.2' })), '127.0.0.2.evil');
  // One IPv6 visitor is a /64.
  assert.equal(normalAddress('2001:DB8:1:2:aaaa::1'), normalAddress('2001:db8:1:2::ffff'));
  assert.notEqual(normalAddress('2001:db8:1:2::1'), normalAddress('2001:db8:1:3::1'));

  // Over HTTP, from loopback: each named visitor has their own count, by any of the three headers.
  const t = await boot({ limits: { calls: 2 } });
  try {
    const hit = (headers) => t.get('/api/state', { headers });
    for (const headers of [{ 'x-ceraunic-visitor': '203.0.113.1' }, { 'cf-connecting-ip': '203.0.113.2' }, { 'x-forwarded-for': '203.0.113.3, 127.0.0.1' }]) {
      assert.deepEqual([(await hit(headers)).status, (await hit(headers)).status, (await hit(headers)).status], [200, 200, 429], JSON.stringify(headers));
    }
    // The edge header wins over CF-Connecting-IP: a fresh edge name with a used-up CF name is a fresh visitor.
    assert.equal((await hit({ 'x-ceraunic-visitor': '203.0.113.9', 'cf-connecting-ip': '203.0.113.2' })).status, 200);
    assert.equal((await hit({ 'x-ceraunic-visitor': '203.0.113.1', 'cf-connecting-ip': '203.0.113.77' })).status, 429);
  } finally {
    t.server.close();
  }
  // Over HTTP, as a peer that is not loopback: changing the headers buys nothing.
  const far = await boot({ limits: { calls: 2 }, peerAddress: () => '203.0.113.50' });
  try {
    const statuses = [];
    for (const name of ['198.51.100.1', '198.51.100.2', '198.51.100.3', '198.51.100.4']) {
      statuses.push((await far.get('/api/state', { headers: { 'x-ceraunic-visitor': name, 'cf-connecting-ip': name, 'x-forwarded-for': name } })).status);
    }
    assert.deepEqual(statuses, [200, 200, 429, 429]);
  } finally {
    far.server.close();
  }
});

test('public: the maker desk and vault deposits are closed, reads stay open, the outside makers keep quoting', async () => {
  const t = await boot();
  try {
    const meta = (await t.get('/api/meta')).body;
    assert.deepEqual(meta.features, { makerDesk: false, vaultDeposits: false, reset: false });
    const amy = (await t.post('/api/session')).body;
    assert.equal((await t.post('/api/faucet', { body: { account: amy.account }, token: amy.token })).body.wallet, 10000);

    const detail = (await t.get('/api/markets/RAIN?place=newyork&window=2026W49')).body;
    const rfq = (await t.post('/api/rfq', { token: amy.token, body: { account: amy.account, market: 'RAIN', place: 'newyork', line: detail.lines.at(-1).line, window: { code: '2026W49' }, side: 'yes', size: 200 } })).body;
    assert.ok(rfq.quotes.some((q) => q.maker === 'house'));
    assert.ok(rfq.quotes.some((q) => q.maker !== 'house' && q.maker !== 'match'), 'a built-in outside maker answered');

    // Acting as a maker or changing one: refused, with or without a token, before anything else is looked at.
    const closed = [
      ['/api/maker/quote', { maker: 'desk', requestId: rfq.requestId, price: 0.2, maxSize: 100 }],
      ['/api/maker/desk/topup', { amount: 500 }],
      [`/api/maker/${meta.makers[0].id}/topup`, { amount: 500 }],
      ['/api/maker/desk/settings', { maxSize: 1 }],
      ['/api/maker/desk', { name: 'Mine' }],
    ];
    const before = (await t.get('/api/makers')).body;
    for (const [path, body] of closed) {
      for (const token of [amy.token, undefined]) {
        const answer = await t.post(path, { body, token });
        assert.deepEqual([answer.status, answer.body], [403, { error: 'not_allowed', message: 'The maker desk is closed on the public testnet.' }], path);
      }
    }
    assert.deepEqual((await t.get('/api/makers')).body, before, 'no maker changed');
    assert.equal((await t.get(`/api/rfq/${rfq.requestId}`)).body.quotes.length, rfq.quotes.length, 'no quote was added');
    const deposit = await t.post('/api/vault/deposit', { body: { account: amy.account, amount: 100 }, token: amy.token });
    assert.deepEqual([deposit.status, deposit.body], [403, { error: 'not_allowed', message: 'Vault deposits are closed on the public testnet.' }]);
    await t.post('/api/reset').then((a) => assert.deepEqual([a.status, a.body.error], [403, 'not_allowed']));

    // Reads stay open, the maker ones included.
    for (const path of ['/api/makers', `/api/maker/${meta.makers[0].id}`, `/api/maker/requests?maker=${meta.makers[0].id}`, '/api/default-fund', '/api/vault', '/api/activity', '/api/state', '/api/markets']) {
      assert.equal((await t.get(path)).status, 200, path);
    }
    // And a visitor can still trade.
    const house = rfq.quotes.find((q) => q.maker === 'house');
    assert.equal((await t.post(`/api/rfq/${rfq.requestId}/accept`, { body: { quoteId: house.quoteId }, token: amy.token })).body.positions[0].status, 'open');
  } finally {
    t.server.close();
  }
});

test('local live mode is as before: features on, no public headers, no limits, the maker routes ask for a token', async () => {
  const made = makeLive({ at: '2026-11-11T10:00:00Z' });
  const server = createServer({ live: made.live });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const meta = await fetch(`${base}/api/meta`);
    assert.deepEqual((await meta.json()).features, { makerDesk: true, vaultDeposits: true, reset: false });
    for (const name of ['x-robots-tag', 'content-security-policy', 'x-frame-options', 'referrer-policy', 'x-content-type-options']) assert.equal(meta.headers.get(name), null, name);
    const topup = await fetch(`${base}/api/maker/desk/topup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"amount":10}' });
    assert.deepEqual([topup.status, (await topup.json()).error], [401, 'unauthorized']);
    assert.equal((await fetch(`${base}/robots.txt`)).status, 404);
    const health = await (await fetch(`${base}/healthz`)).json();
    assert.deepEqual([health.ok, health.mode, health.public], [true, 'live', false]);
    assert.deepEqual([made.live.saveEveryMs, made.live.dailyCopies], [0, 0]);
    assert.throws(() => createServer({ public: true }), /live mode only/);
  } finally {
    server.close();
  }
});

test('public: every answer carries the headers, robots.txt says no, and the page needs nothing the policy refuses', async () => {
  const t = await boot({ limits: { calls: 3 } });
  try {
    const answers = [await t.get('/'), await t.get('/app.js'), await t.get('/no-such-file.js'), await t.get('/api/state'), await t.get('/api/nothing'),
      await t.post('/api/maker/quote'), await t.get('/api/state'), await t.get('/healthz'), await t.get('/robots.txt'), await t.post('/')];
    assert.deepEqual(answers.map((a) => a.status), [200, 200, 404, 200, 404, 403, 429, 200, 200, 404]);
    for (const answer of answers) {
      assert.equal(answer.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.equal(answer.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(answer.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(answer.headers.get('x-frame-options'), 'DENY');
      assert.equal(answer.headers.get('content-security-policy'), CONTENT_POLICY);
    }
    // This origin and the two font hosts, nothing else, and no escape hatch.
    const outside = [...CONTENT_POLICY.matchAll(/https?:\/\/[^\s;]+/g)].map((m) => m[0]).sort();
    assert.deepEqual(outside, ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']);
    assert.ok(!/unsafe|data:|blob:|\*/.test(CONTENT_POLICY), CONTENT_POLICY);
    const robots = await t.get('/robots.txt');
    assert.equal(robots.text, 'User-agent: *\nDisallow: /\n');
    assert.match(robots.headers.get('content-type'), /^text\/plain/);
    // The page: no script or style written into it, no data: address, every file it names is served.
    const html = answers[0].text;
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'no inline script');
    assert.ok(!/<style|\sstyle=|\son[a-z]+=|(?:src|href)="data:/.test(html), 'no inline style, handler or data: address');
    for (const [, ref] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.equal((await t.get(`/${ref}`)).status, 200, ref);
    assert.match(html, /Testnet\. Test tokens have no value\. Balances carry over when the testnet is upgraded\./);
    assert.match(html, /Weather data: NASA Langley Research Center POWER project, funded through the NASA Earth Science Division\./);
    // No screen file writes a style attribute or markup as text (the policy would refuse the first).
    const screens = readdirSync(join(VENUE, 'public'), { recursive: true }).filter((f) => f.endsWith('.js'));
    for (const file of screens) assert.ok(!/setAttribute\(\s*['"]style|innerHTML|insertAdjacentHTML|\beval\(|new Function/.test(readFileSync(join(VENUE, 'public', file), 'utf8')), file);
  } finally {
    t.server.close();
  }
});

test('public: /healthz has its shape, is never limited and tells no secret', async () => {
  const t = await boot({ limits: { calls: 2 } });
  try {
    const amy = (await t.post('/api/session')).body;
    await t.get('/api/markets/RAIN?place=newyork&window=2026W49');
    for (let i = 0; i < 5; i++) assert.equal((await t.get('/healthz')).status, 200);
    const health = (await t.get('/healthz')).body;
    assert.deepEqual(Object.keys(health).sort(), ['accounts', 'cellsInMemory', 'cellsOnDisk', 'lastSettleCheck', 'lastSourceError', 'mode', 'ok', 'positionsOpen', 'public', 'today', 'uptimeSeconds', 'usage'].sort());
    assert.deepEqual(Object.keys(health.usage).sort(), ['fills', 'makers', 'outsideQuotes', 'positions', 'quotes', 'requests'].sort());
    assert.deepEqual([health.ok, health.mode, health.public, health.today, health.accounts, health.positionsOpen, health.cellsOnDisk, health.cellsInMemory, health.lastSettleCheck, health.lastSourceError],
      [true, 'live', true, '2026-11-11', 1, 0, 1, 1, '2026-11-11T10:00:00.000Z', null]);
    assert.ok(Number.isInteger(health.uptimeSeconds) && health.uptimeSeconds >= 0);
    assert.ok(!JSON.stringify(health).includes(amy.account) && !JSON.stringify(health).includes(amy.token));
    // A failed load shows up, in plain words, without the visitor.
    t.fake.down = true;
    t.clock.ms += HOUR + 60000;
    assert.equal((await t.get('/api/markets/RAIN?place=-10.2,20.3', { from: '198.51.100.7' })).status, 404);
    const after = (await t.get('/healthz')).body;
    assert.deepEqual(Object.keys(after.lastSourceError), ['at', 'what', 'message']);
    assert.match(after.lastSourceError.what, /^daily c:-10,20/);
    assert.ok(!JSON.stringify(after).includes('198.51.100.7'));
  } finally {
    t.server.close();
  }
});

test('public: the request log has one line per API call and holds no token, body or address', async () => {
  const t = await boot({ limits: { calls: 3 } });
  try {
    const amy = (await t.post('/api/session', { from: '198.51.100.7' })).body;
    await t.get(`/api/accounts/${amy.account}?token=${amy.token}&x=1`, { from: '198.51.100.7', token: amy.token });
    await t.post('/api/faucet', { from: '198.51.100.7', token: amy.token, body: { account: amy.account, note: 'secret-body-text' } });
    await t.get('/api/nothing?TOKEN=abc', { from: '2001:db8::7' });
    await t.get('/api/state', { from: '198.51.100.7' });
    await t.get('/', { from: '198.51.100.7' });
    await t.get('/healthz', { from: '198.51.100.7' });
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(t.lines.length, 5, t.lines.join('\n'));
    const rows = t.lines.map((line) => line.split(' '));
    for (const row of rows) {
      assert.equal(row.length, 6);
      assert.match(row[0], /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      assert.match(row[1], /^[0-9a-f]{10}$/);
      assert.match(row[5], /^\d+ms$/);
    }
    assert.deepEqual(rows.map((r) => r.slice(2, 5)), [
      ['POST', '/api/session', '200'], ['GET', `/api/accounts/${amy.account}?token=&x=1`, '200'], ['POST', '/api/faucet', '200'], ['GET', '/api/nothing?TOKEN=', '404'], ['GET', '/api/state', '429'],
    ]);
    assert.ok(rows[0][1] === rows[1][1] && rows[0][1] !== rows[3][1], 'one visitor, one name');
    const all = t.lines.join('\n');
    for (const secret of [amy.token, 'secret-body-text', '198.51.100.7', '2001:db8', 'Bearer']) assert.ok(!all.includes(secret), secret);
    assert.equal(logLine({ at: 0, visitor: 'abcdef0123456789', method: 'GET', url: new URL('http://x/api/state?a=1&token=zzz&b=2'), status: 200, ms: 3 }), '1970-01-01T00:00:00.000Z abcdef0123 GET /api/state?a=1&token=&b=2 200 3ms');
  } finally {
    t.server.close();
  }
});

test('public: state writes are coalesced, a stop writes at once, and dated copies are kept (newest 7)', async () => {
  const t = await boot({ saveEveryMs: 150 });
  try {
    const { live, statePath } = t;
    assert.deepEqual([live.saveEveryMs, live.dailyCopies], [150, 7]);
    await t.post('/api/session'); // the first change is written at once
    const saves = live.saves;
    assert.ok(saves >= 1 && existsSync(statePath) && !existsSync(`${statePath}.tmp`));
    for (let i = 0; i < 6; i++) await t.post('/api/session', { from: `198.51.100.${i}` });
    assert.equal(live.saves, saves, 'six changes inside the gap: no write yet');
    assert.equal(t.venue.dirty, true);
    await new Promise((resolve) => setTimeout(resolve, 260));
    assert.equal(live.saves, saves + 1, 'one write when the gap ended');
    assert.equal(t.venue.sessions.size, 7);
    assert.equal(JSON.parse(readFileSync(statePath, 'utf8')).sessions.length, 7);
    // A stop does not wait for the gap.
    await t.post('/api/session', { from: '198.51.100.99' });
    assert.equal(live.saves, saves + 1);
    live.stop();
    assert.equal(JSON.parse(readFileSync(statePath, 'utf8')).sessions.length, 8);
    assert.equal(live.saveTimer, null);

    // Dated copies: one a UTC day at that day's first write; the newest 7 stay.
    const dir = t.dir;
    const copies = () => readdirSync(dir).filter((name) => /^state-\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort();
    assert.deepEqual(copies(), ['state-2026-11-11.json']);
    writeFileSync(join(dir, 'state-notes.json'), '{}'); // not a dated copy: never removed
    for (let day = 12; day <= 20; day++) {
      t.clock.ms = Date.parse(`2026-11-${day}T09:00:00Z`);
      live.tick();
      live.openSession();
      live.save({ force: true });
      live.openSession();
      live.save({ force: true }); // a second write the same day makes no second copy
    }
    assert.deepEqual(copies(), ['state-2026-11-14.json', 'state-2026-11-15.json', 'state-2026-11-16.json', 'state-2026-11-17.json', 'state-2026-11-18.json', 'state-2026-11-19.json', 'state-2026-11-20.json']);
    assert.ok(existsSync(join(dir, 'state-notes.json')));
    assert.equal(JSON.parse(readFileSync(join(dir, 'state-2026-11-20.json'), 'utf8')).simDate, '2026-11-20');
  } finally {
    t.server.close();
  }
});

// ---------- the real process ----------

const freePort = () => new Promise((resolve) => {
  const probe = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

// Start `node server.js --mode live --public` in `cwd` and wait for /healthz. -> { child, base, out, stop() }
async function startProcess(cwd, dir) {
  const port = await freePort();
  const child = spawn(process.execPath, ['server.js', '--mode', 'live', '--public', '--port', String(port), '--state', join(dir, 'live-state.json'), '--cache', join(dir, 'cache')], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  const out = [];
  child.stdout.on('data', (chunk) => out.push(String(chunk)));
  child.stderr.on('data', (chunk) => out.push(String(chunk)));
  const exited = new Promise((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })));
  const base = `http://127.0.0.1:${port}`;
  let health = null;
  for (let i = 0; i < 100 && !health && child.exitCode === null; i++) {
    try { health = await (await fetch(`${base}/healthz`)).json(); } catch { await new Promise((resolve) => setTimeout(resolve, 100)); }
  }
  if (!health) {
    child.kill('SIGKILL');
    throw new Error(`the server did not start: ${out.join('')}`);
  }
  return { child, base, out, health, exited, stop: async (signal = 'SIGTERM') => { child.kill(signal); return exited; } };
}

test('public: the real process coalesces its writes and loses nothing on SIGTERM', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'venue-public-'));
  const run = await startProcess(VENUE, dir);
  const statePath = join(dir, 'live-state.json');
  try {
    assert.deepEqual([run.health.ok, run.health.mode, run.health.public, run.health.accounts], [true, 'live', true, 0]);
    const post = async (path, body, token) => (await fetch(run.base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body ?? {}) })).json();
    const made = [];
    for (let i = 0; i < 5; i++) made.push(await post('/api/session'));
    for (const account of made) assert.equal((await post('/api/faucet', { account: account.account }, account.token)).wallet, 10000);
    // All of that took well under two seconds: the file on disk is behind the server.
    const onDisk = JSON.parse(readFileSync(statePath, 'utf8'));
    assert.ok(onDisk.sessions.length < 5 || onDisk.faucetTotal < 5 * 1000000, 'the writes were held back');
    const end = await run.stop('SIGTERM');
    assert.deepEqual([end.code, end.signal], [0, null]);
    const saved = JSON.parse(readFileSync(statePath, 'utf8'));
    assert.equal(saved.sessions.length, 5);
    assert.equal(saved.faucetTotal, 5 * 1000000);
    assert.ok(!existsSync(`${statePath}.tmp`));
    assert.deepEqual(readdirSync(dir).filter((name) => /^live-state-\d{4}-\d{2}-\d{2}\.json$/.test(name)).length, 1, 'the dated copy sits beside the state file');
    // The log: API calls only, hashed visitor, and no token anywhere.
    const log = run.out.join('');
    assert.equal(log.split('\n').filter((line) => / POST \/api\/(session|faucet) 200 \d+ms$/.test(line)).length, 10);
    for (const account of made) assert.ok(!log.includes(account.token));
    assert.ok(!log.includes('127.0.0.1 ') && !/healthz/.test(log));
    // A restart knows the accounts.
    const again = await startProcess(VENUE, dir);
    try {
      assert.equal(again.health.accounts, 5);
      const me = await (await fetch(`${again.base}/api/accounts/${made[0].account}`, { headers: { authorization: `Bearer ${made[0].token}` } })).json();
      assert.equal(me.wallet, 10000);
    } finally {
      await again.stop('SIGINT');
    }
  } finally {
    if (run.child.exitCode === null) run.child.kill('SIGKILL');
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--public needs --mode live', () => {
  for (const args of [['--public'], ['--mode', 'replay', '--public']]) {
    assert.throws(() => execFileSync(process.execPath, ['server.js', ...args, '--port', '0'], { cwd: VENUE, stdio: 'pipe', timeout: 20000 }), /--public works with --mode live only/);
  }
});

test('deploy: the tarball holds only what a public live start needs, and starts from a temp folder without the left-out files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'venue-pack-'));
  try {
    const made = pack({ outDir: join(dir, 'out') });
    assert.match(made.name, /^ceraunic-testnet-[0-9a-f]{7,12}(-dirty)?\.tar\.gz$/);
    assert.match(made.sha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(pack({ outDir: join(dir, 'out2') }).sha256, made.sha256, 'the same tree packs to the same bytes');
    const list = packList().map((f) => f.path);
    for (const needed of ['venue/server.js', 'venue/package.json', 'venue/src/venue.js', 'venue/src/live/live.js', 'venue/src/live/power.js', 'venue/src/live/public.js', 'venue/public/index.html', 'venue/public/theme.js', 'venue/data/places.json', 'venue/deploy/install.sh', 'venue/deploy/ceraunic-testnet.service', 'demo-cleared/engine.js']) assert.ok(list.includes(needed), needed);
    assert.deepEqual(list.filter((f) => f.startsWith('venue/deploy/')).sort(), ['venue/deploy/ceraunic-testnet.service', 'venue/deploy/install.sh', 'venue/deploy/ops/ceraunic-backup.service', 'venue/deploy/ops/ceraunic-backup.timer', 'venue/deploy/ops/ceraunic-health.service', 'venue/deploy/ops/ceraunic-health.timer', 'venue/deploy/ops/ceraunic-ops.sh']);
    const leftOut = /src\/forecast\.js$|data\/(forecast|hourly|backtest|power)\/|dist-demo\/|(^|\/)(test|test-kit|tools|chain|var|node_modules)\/|\.md$/;
    assert.deepEqual(list.filter((f) => leftOut.test(f)), []);

    // Unpack with the system tar (as install.sh does) and compare with the list.
    const root = join(dir, 'release');
    mkdirSync(root);
    execFileSync('tar', ['-xzf', made.file, '-C', root]);
    const unpacked = readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(root.length + 1).split('\\').join('/')).sort();
    assert.deepEqual(unpacked, [...list].sort());
    assert.equal(readFileSync(join(root, 'venue/server.js'), 'utf8'), readFileSync(join(VENUE, 'server.js'), 'utf8'));
    for (const gone of ['venue/src/forecast.js', 'venue/data/forecast', 'venue/data/hourly', 'venue/data/backtest', 'venue/test', 'venue/tools', 'venue/chain', 'venue/var', 'venue/dist-demo', 'venue/API.md']) assert.ok(!existsSync(join(root, gone)), gone);

    // A cell record on disk, made by the fake source, so the process prices a contract without any network.
    const state = join(dir, 'state');
    const clock = { ms: Date.now() };
    const fake = fakePower({ clock });
    const source = new PowerSource({ dir: join(state, 'cache'), fetchText: fake.fetchText, now: () => clock.ms, sleep: async () => {} });
    const newYork = NAMED.find((p) => p.id === 'newyork');
    await source.ensure('daily', cellOf(newYork.lat, newYork.lon));

    const run = await startProcess(join(root, 'venue'), state);
    try {
      assert.deepEqual([run.health.ok, run.health.mode, run.health.public, run.health.cellsOnDisk, run.health.lastSourceError], [true, 'live', true, 1, null]);
      const get = async (path) => {
        const response = await fetch(run.base + path);
        return { status: response.status, headers: response.headers, body: await response.json() };
      };
      const meta = await get('/api/meta');
      assert.deepEqual(meta.body.features, { makerDesk: false, vaultDeposits: false, reset: false });
      assert.equal(meta.headers.get('content-security-policy'), CONTENT_POLICY);
      const window = meta.body.presets.find((p) => p.kind === 'week' && (Date.parse(p.start) - clock.ms) / 86400000 > 15).code;
      const detail = await get(`/api/markets/RAIN?place=40.713,-74.006&window=${window}`);
      assert.equal(detail.status, 200, JSON.stringify(detail.body));
      const price = await get(`/api/markets/RAIN/price?place=40.713,-74.006&line=${detail.body.lines.at(-1).line}&window=${window}`);
      assert.deepEqual([price.status, price.body.status, price.body.method, price.body.ask > 0 && price.body.ask < 1], [200, 'open', 'H-2.0', true], JSON.stringify(price.body).slice(0, 400));
      assert.equal((await (await fetch(`${run.base}/`)).text()).includes('Balances carry over when the testnet is upgraded.'), true);
      assert.equal((await (await fetch(`${run.base}/healthz`)).json()).lastSourceError, null, 'nothing was asked of the data source');
    } finally {
      const end = await run.stop();
      assert.equal(end.code, 0, run.out.join(''));
    }

    // The unit and the installer say what the contract says.
    const unit = readFileSync(join(root, 'venue/deploy/ceraunic-testnet.service'), 'utf8');
    for (const line of ['User=ceraunic', 'WorkingDirectory=/opt/ceraunic/current',
      'ExecStart=/opt/ceraunic/node/bin/node server.js --mode live --public --port 8796 --state /var/lib/ceraunic-testnet/live-state.json --cache /var/lib/ceraunic-testnet/cache --makers /var/lib/ceraunic-testnet/makers.json',
      'Restart=always', 'RestartSec=3', 'MemoryMax=400M', 'CPUQuota=50%', 'NoNewPrivileges=yes', 'ProtectSystem=strict', 'ProtectHome=yes', 'PrivateTmp=yes',
      'ReadWritePaths=/var/lib/ceraunic-testnet', 'IPAddressDeny=169.254.169.254', 'RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX']) assert.ok(unit.split('\n').includes(line), line);
    const install = readFileSync(join(root, 'venue/deploy/install.sh'), 'utf8');
    execFileSync('bash', ['-n', join(root, 'venue/deploy/install.sh')]);
    // Every absolute path the installer names is under its three places (plus the system's own tools and null device).
    const paths = [...install.split('\n').slice(1).join('\n').matchAll(/(?<![\w.$}:/])\/(?:opt|var|etc|usr|home|root|tmp|srv)\b[\w./-]*/g)].map((m) => m[0]);
    assert.ok(paths.length > 3);
    for (const path of paths) assert.ok(/^\/opt\/ceraunic(\/|$)|^\/var\/lib\/ceraunic-testnet(\/|$)|^\/etc\/systemd\/system(\/(ceraunic-testnet\.service|ceraunic-(backup|health)\.(service|timer))?)?$/.test(path), path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- the ticket's words against what the ticket sends ----------
// Failure modes: the sentence says "at least" for a reading the server settles as "at most"; the estimated cost uses
// the YES price for a NO ticket; a trigger level off the grid gets through; a quote row shows a different number of
// dollars from what accepting it takes from the wallet.
test('ticket words: the sentence, the estimate and the quote dollars agree with what is sent and charged', async () => {
  const { ruleOf, checkLevel, ticketSummary, quoteMoney } = await import('../public/words.js');
  const t = await boot();
  try {
    const meta = (await t.get('/api/meta')).body;
    const win = '2026W49';
    // The comparison read from each reading's sentence matches how the server prices it: for "at least" a higher
    // level is never more likely, for "at most" never less likely.
    let checked = 0;
    for (const reading of meta.readings.filter((r) => r.fillable !== false)) {
      const rule = ruleOf(reading.plain);
      if (!rule) continue;
      const d = await t.get(`/api/markets/${reading.id}?place=newyork&window=${win}`);
      const lines = (d.body?.lines ?? []).filter((l) => l.chance != null).sort((a, b) => a.line - b.line);
      if (d.status !== 200 || lines.length < 2) continue;
      const [lo, hi] = [lines[0], lines.at(-1)];
      if (rule.op === '>=') assert.ok(lo.chance >= hi.chance, `${reading.id}: "at least" but the chance rises with the level`);
      else assert.ok(lo.chance <= hi.chance, `${reading.id}: "at most" but the chance falls with the level`);
      checked++;
    }
    assert.ok(checked >= 5, `checked ${checked} readings`);

    const amy = (await t.post('/api/session')).body;
    await t.post('/api/faucet', { body: { account: amy.account }, token: amy.token });
    const detail = (await t.get(`/api/markets/RAIN?place=newyork&window=${win}`)).body;
    const line = detail.lines.at(-1).line, size = 200;
    const price = (await t.get(`/api/markets/RAIN/price?place=newyork&line=${line}&window=${win}`)).body;
    assert.ok(price.ask > 0 && price.bid > 0);
    const words = (side) => ticketSummary({ reading: detail.reading, price, placeName: price.place.name, window: price.window, unit: 'mm', leg: { line, side, size } });
    const yes = words('yes'), no = words('no');
    assert.equal(yes.perDollar, price.ask);
    assert.ok(Math.abs(no.perDollar - (1 - price.bid)) < 1e-9 && no.perDollar !== price.ask, 'a NO ticket is priced from the bid');
    for (const [s, level] of [[yes, `${line} mm or more`], [no, `under ${line} mm`]]) {
      assert.ok(Math.abs(s.cost - s.perDollar * size) < 1e-9);
      assert.ok(s.sentence.includes(` is ${level}, `), s.sentence);
      assert.ok(s.sentence.includes(`you get $${size}`) && s.sentence.includes('Otherwise you get nothing.'), s.sentence);
      const said = Number(/about \$([\d,.]+)/.exec(s.sentence)?.[1].replace(/,/g, ''));
      assert.ok(Math.abs(said - s.cost) < 0.5, `${s.sentence} (cost ${s.cost})`);
    }

    // A level off the allowed steps or outside the range is refused before anything is sent.
    const g = detail.lineGrid;
    assert.equal(checkLevel(String(line), g, 'mm'), line);
    assert.throws(() => checkLevel(String(g.min + g.step / 2), g, 'mm'), /steps of/);
    assert.throws(() => checkLevel(String(g.max + g.step), g, 'mm'), /runs from/);
    assert.throws(() => checkLevel('', g, 'mm'), /Enter a trigger level/);

    // The dollars on a quote row are price x payout + fee, and accepting takes exactly that from the wallet.
    const rfq = (await t.post('/api/rfq', { token: amy.token, body: { account: amy.account, market: 'RAIN', place: 'newyork', line, window: { code: win }, side: 'no', size } })).body;
    for (const q of rfq.quotes) {
      const m = quoteMoney(q, size);
      assert.ok(Math.abs(m.net - (q.price * m.fill + m.fee)) < 1e-9);
    }
    const house = rfq.quotes.find((q) => q.maker === 'house');
    const shown = quoteMoney(house, size);
    const before = (await t.get(`/api/accounts/${amy.account}`, { token: amy.token })).body.wallet;
    const took = await t.post(`/api/rfq/${rfq.requestId}/accept`, { body: { quoteId: house.quoteId, size: shown.fill }, token: amy.token });
    assert.equal(took.status, 200, JSON.stringify(took.body));
    assert.ok(Math.abs((before - took.body.wallet) - shown.net) < 0.005, `shown ${shown.net}, charged ${before - took.body.wallet}`);
  } finally {
    t.server.close();
  }
});
