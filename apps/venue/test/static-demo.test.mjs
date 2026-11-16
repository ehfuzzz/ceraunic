// The public demo build (tools/build-static.mjs): what ships, and that the engine in the browser answers like the server.
// Failure modes this guards: a data file whose source is not cleared for commercial use ending up in the public
// folder; a page that imports a file the folder does not have; the in-page engine answering differently from the
// server (a price, an error message, a ledger); the demo pricing from forecast or hourly data it must not have.

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildStatic, importsOf, nodeImportsOf } from '../tools/build-static.mjs';
import { createServer } from '../server.js';
import { loadData } from '../src/catalogue.js';
import { Venue } from '../src/venue.js';

const VENUE = fileURLToPath(new URL('../', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'venue-demo-test-'));
after(() => rmSync(work, { recursive: true, force: true }));

const out = join(work, 'dist');
const built = buildStatic({ out });
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const shipped = walk(out);
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

test('static demo: no forecast file, no hourly file and no mention of their names is in the build', () => {
  const forbiddenDirs = ['forecast', 'hourly'].map((d) => join(VENUE, 'data', d));
  const forbiddenFiles = forbiddenDirs.flatMap((d) => readdirSync(d).map((name) => join(d, name)));
  assert.ok(forbiddenFiles.length > 30, 'the uncleared data folders were found');
  const forbiddenHashes = new Set(forbiddenFiles.map(sha));
  const powerNames = new Set(readdirSync(join(VENUE, 'data', 'power')).concat(readdirSync(join(VENUE, '..', 'demo-cleared', 'data', 'power'))));
  // File names that only the uncleared folders have (the forecast folder also has a file per place, named like the daily table).
  const onlyThere = [...new Set(forbiddenFiles.map((f) => basename(f)))].filter((name) => !powerNames.has(name));
  const needles = [...onlyThere, '.json.gz', 'data/forecast', 'data/hourly', 'data\\forecast', 'data\\hourly'];
  assert.ok(onlyThere.includes('models.json') && onlyThere.includes('SOURCES.md') && onlyThere.some((n) => n.endsWith('.json.gz')));
  for (const file of shipped) {
    const rel = file.slice(out.length + 1);
    assert.ok(!rel.split(sep).some((part) => part === 'forecast' || part === 'hourly'), `${rel} sits in a forecast or hourly folder`);
    assert.ok(!forbiddenHashes.has(sha(file)), `${rel} is a copy of an uncleared file`);
    const text = readFileSync(file, 'utf8');
    for (const needle of needles) assert.ok(!text.includes(needle), `${rel} mentions ${needle}`);
  }
  assert.ok(!shipped.some((f) => /forecast\.js$/.test(f)), 'the forecast method is not shipped');
  // The places list says no place has a forecast and no place has a station (the hourly source).
  const places = JSON.parse(readFileSync(join(out, 'engine/venue/data/places.json'), 'utf8'));
  assert.equal(places.length, 34);
  assert.ok(places.every((p) => p.forecast === false && !('station' in p)));
  const tables = JSON.parse(readFileSync(join(out, 'engine/venue/data/tables.json'), 'utf8'));
  assert.equal(tables.own.length + tables.cleared.length, 34, 'every place has a daily table');
});

test('static demo: every module and file the page loads is in the folder, none needs Node', () => {
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(html.includes('name="venue-mode" content="static"'));
  assert.ok(html.includes('Demo build: prices come from past daily weather only. Forecast and hourly features are switched off here.'));
  // Same-origin files named by the page itself.
  for (const [, , ref] of html.matchAll(/(?:src|href)=(["'])([^"':]+?)\1/g)) {
    if (ref.startsWith('#') || !/\.(js|css)$/.test(ref)) continue;
    assert.ok(statSync(join(out, ref), { throwIfNoEntry: false }), `index.html names ${ref}, which is missing`);
  }
  // Fonts are the only outside address the page loads. The feedback form is a link the visitor may open, never loaded.
  // (www.w3.org is only the XML namespace inside the inline icon, not an address the page loads.)
  const outside = [...html.matchAll(/https?:\/\/[^"'\s)]+/g)].map((m) => new URL(m[0]).origin).filter((o) => o !== 'http://www.w3.org');
  assert.deepEqual([...new Set(outside)].sort(), ['https://docs.google.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com']);
  assert.deepEqual([...html.matchAll(/<(?:script|link|img)[^>]*docs\.google\.com/g)], [], 'the form is only ever a link');
  let checked = 0;
  for (const file of shipped.filter((f) => f.endsWith('.js'))) {
    const text = readFileSync(file, 'utf8');
    assert.deepEqual(nodeImportsOf(text), [], `${file} imports a Node-only module`);
    for (const spec of importsOf(text)) {
      checked++;
      assert.ok(statSync(resolve(dirname(file), spec), { throwIfNoEntry: false })?.isFile(), `${file.slice(out.length + 1)} imports ${spec}, which is missing`);
    }
    assert.ok(!/\bfetch\(\s*['"`]\/api/.test(text) || file.endsWith('boot.js') || file.endsWith('lib.js'), `${file} calls /api outside the two files that decide the mode`);
  }
  assert.ok(checked > 40, `followed ${checked} imports`);
});

test('static demo: size is reported and the weather tables dominate it', (t) => {
  const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
  t.diagnostic(`demo build: ${built.files.length} files, ${mb(built.bytes)} (weather tables ${mb(built.byGroup.data)}, engine ${mb(built.byGroup.engine)}, screens ${mb(built.byGroup.screens)})`);
  assert.ok(built.bytes < 30 * 1048576, `build is ${mb(built.bytes)}`);
  assert.ok(built.byGroup.data > 0.9 * built.bytes);
  assert.equal(built.bytes, shipped.reduce((n, f) => n + statSync(f).size, 0));
});

test('static demo: the build refuses to wipe a folder it did not make', () => {
  const stranger = join(work, 'not-ours');
  rmSync(stranger, { recursive: true, force: true });
  writeFileSync(join(work, 'x.txt'), 'x');
  assert.throws(() => buildStatic({ out: work }), /not touching it/);
});

// ---------- the engine in the page answers like the server ----------

const FIXED_NOW = 1700000000000;
async function demoApi() {
  writeFileSync(join(out, 'package.json'), '{"type":"module"}'); // so Node reads the copied files as modules
  const at = (p) => import(pathToFileURL(join(out, p)).href);
  const [{ Venue }, { VenueError }, loader, { createLocalApi }] = await Promise.all([at('engine/venue/src/venue.js'), at('engine/venue/src/util.js'), at('engine/venue/src/loader.js'), at('local-api.js')]);
  const fetched = [];
  loader.setFetch(async (url) => {
    const file = fileURLToPath(url);
    fetched.push(basename(file));
    try {
      const text = readFileSync(file, 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(text) };
    } catch {
      return { ok: false, status: 404, json: async () => null };
    }
  });
  const make = () => createLocalApi({ Venue, VenueError, loader, options: { now: () => FIXED_NOW } });
  return { api: make(), make, fetched, loader };
}

test('static demo: the in-page engine answers every call exactly like the server (demo data rules), without retries', async () => {
  const { api, fetched } = await demoApi();
  // The reference: the real server code, with no forecast method and no hourly tables (what the demo has).
  const real = loadData();
  const server = createServer({ now: () => FIXED_NOW, forecast: null, data: { ...real, hourly: new Map() } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  after(() => server.close());

  const both = async (method, path, body, expectStatus) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined });
    const want = { status: res.status, body: await res.json() };
    const got = await api.request(method, path, method === 'POST' ? (body ?? {}) : undefined);
    assert.deepEqual(got, want, `${method} ${path}`);
    if (expectStatus !== undefined) assert.equal(got.status, expectStatus, `${method} ${path}: ${got.body.message ?? ''}`);
    return got.body;
  };
  const get = (p, s) => both('GET', p, undefined, s);
  const post = (p, b, s) => both('POST', p, b, s);

  const state = await get('/api/state', 200);
  const meta = await get('/api/meta', 200);
  assert.ok(meta.places.length === 34 && meta.places.every((p) => p.forecast === false && p.hourly === false), 'every place is reported with no forecast and no hourly data');
  assert.deepEqual(fetched.filter((n) => n.endsWith('.json') && !['places.json', 'tables.json'].includes(n)).length, 1, 'only the first place was fetched before it was needed');

  await get('/api/markets?family=rain', 200);
  const detail = await get('/api/markets/RAIN?place=miami&window=2025W47', 200);
  const line = detail.lines[1].line;
  await get(`/api/markets/RAIN/price?place=MIA&line=${line}&window=2025W47`, 200);
  // Close in at a US place: the full venue prices this from the forecast, the demo from past weather.
  const closeIn = '/api/markets/COLD/price?place=chicago&line=-5&start=2025-11-12&days=3';
  const demoPrice = await get(closeIn, 200);
  const fullVenue = new Venue({ now: () => FIXED_NOW });
  const fullPrice = fullVenue.price('COLD', { place: 'chicago', line: '-5', start: '2025-11-12', days: '3' });
  assert.ok(fullPrice.method.startsWith('F-'), 'the full venue prices this one from the forecast');
  assert.ok(demoPrice.method.startsWith('H-'), 'the demo prices it from past daily weather');
  await get('/api/markets/RAIN-1H/price?place=chicago&line=5&window=20251112', 200); // an hourly velocity market: no price in the demo
  const hourWin = await post('/api/rfq', { account: 'alice', market: 'HEAT', place: 'chicago', line: 10, window: { start: '2025-11-12T06', hours: 6 }, side: 'yes', size: 50 });
  assert.equal(hourWin.error, 'no_fill_tier');

  // The first sale: faucet, request, accept, account.
  await post('/api/faucet', { account: 'alice' }, 200);
  await post('/api/faucet', { account: 'alice' }, 409); // once per simulated day
  await post('/api/faucet', { account: 'bob' }, 200);
  const rfq = await post('/api/rfq', { account: 'alice', market: 'RAIN', place: 'miami', line, window: { code: '2025W47' }, side: 'yes', size: 100 }, 200);
  assert.ok(rfq.quotes.length >= 2 && rfq.quotes.every((q) => !String(q.method ?? '').startsWith('F')));
  await get(`/api/rfq/${rfq.requestId}`, 200);
  const maker = (await get('/api/makers', 200)).makers[0].maker;
  await get(`/api/maker/${maker}`, 200);
  await get(`/api/maker/requests?maker=${maker}`, 200);
  const accepted = await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: rfq.quotes[0].quoteId }, 200);
  await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: rfq.quotes[0].quoteId }, 409); // single use: the same words as the server
  const position = accepted.positions[0];
  await get('/api/accounts/alice', 200);

  // Resting interest, then a match from a second account.
  const rest = await post('/api/interest', { account: 'alice', market: 'RAIN', place: 'miami', line, window: { code: '2025W48' }, side: 'no', size: 40, limit: 0.8 }, 200);
  await get('/api/interest?market=RAIN', 200);
  const ask = await post('/api/rfq', { account: 'bob', market: 'RAIN', place: 'miami', line, window: { code: '2025W48' }, side: 'yes', size: 40 }, 200);
  const matchQuote = ask.quotes.find((q) => q.maker === 'match');
  assert.ok(matchQuote, 'bob is offered alice\'s resting price');
  await post(`/api/rfq/${ask.requestId}/accept`, { quoteId: matchQuote.quoteId }, 200);
  await post(`/api/interest/${rest.interest.id}/cancel`, { account: 'alice' }, 404); // already filled: same refusal as the server
  await post('/api/interest', { account: 'alice', market: 'RAIN', place: 'miami', line, window: { start: '2025-12-02', days: 3 }, side: 'no', size: 40, limit: 0.8 }, 400);

  // A strip bundle.
  const quarters = ['2025M12', '2026M01', '2026M02', '2026M03']; // four months in a row, as in DEMO.md
  const bundle = await post('/api/rfq', { account: 'bob', legs: quarters.map((code) => ({ market: 'HEAT', place: 'madrid', line: 30, window: { code }, side: 'yes', size: 50 })) }, 200);
  assert.ok(bundle.quotes.some((q) => q.strip === true));
  await post(`/api/rfq/${bundle.requestId}/accept`, { quoteId: bundle.quotes[0].quoteId }, 200);

  // Closing a position, the vault, makers, the activity log.
  const closing = await post(`/api/positions/${position.id}/close`, { account: 'alice' }, 200);
  await post(`/api/rfq/${closing.requestId}/accept`, { quoteId: closing.quotes[0].quoteId }, 200);
  await get('/api/vault', 200);
  await post('/api/vault/deposit', { account: 'alice', amount: 100 }, 403);
  await post('/api/vault/deposit', { account: 'investor-1', amount: 1000 }, 200);
  await post('/api/vault/withdraw', { account: 'investor-1', shares: 1 }, 200);
  await post(`/api/maker/${maker}/topup`, { amount: 100 }, 200);
  await get('/api/default-fund', 200);
  await get('/api/activity?limit=20', 200);
  const open = await post('/api/rfq', { account: 'bob', market: 'RAIN', place: 'miami', line, window: { code: '2025W50' }, side: 'yes', size: 30 }, 200);
  const asked = await get(`/api/maker/requests?maker=${maker}`, 200);
  assert.ok(asked.requests.some((r) => r.requestId === open.requestId));
  await post('/api/maker/quote', { maker, requestId: open.requestId, price: 0.5, maxSize: 30 });

  // Time moves; windows settle on past weather; the ledger still balances.
  const moved = await post('/api/clock/advance', { days: 30 }, 200);
  assert.ok(moved.settled.length >= 1);
  const after30 = await get('/api/state', 200);
  assert.equal(after30.ledgers.total, after30.ledgers.expected);
  await get('/api/accounts/alice', 200);
  await get('/api/accounts/bob', 200);

  // Errors and odd input read the same.
  await get('/api/nothing-here', 404);
  await post('/api/rfq', { account: 'alice' }, 404);
  await get('/api/markets/NOPE', 404);
  await get('/api/markets?sort=weird', 400);
  assert.deepEqual(await api.request('GET', '/index.html'), { status: 404, body: { error: 'not_found', message: 'There is no such page.' } });
  assert.deepEqual((await api.request('GET', '/api/accounts/%E0%A4%A')).status, 400);

  // Reset restores the seed.
  const seedState = await post('/api/reset', {}, 200);
  assert.equal(seedState.simDate, state.simDate);
  const fresh = await get('/api/state', 200);
  assert.deepEqual(fresh.stats, state.stats);
  assert.equal(fresh.ledgers.total, state.ledgers.total);

  assert.equal(api.stats.retries, 0, 'every place was fetched before the engine asked for it');
  const tablesFetched = fetched.filter((n) => /^[a-z]+\.json$/.test(n) && !['places.json', 'tables.json'].includes(n));
  assert.ok(tablesFetched.length < 12, `weather loaded on first use only (${tablesFetched.length} of 34 places)`);
  assert.equal(new Set(tablesFetched).size, tablesFetched.length, 'each table is fetched once');
});

test('static demo: two sandboxes share nothing, and a failed weather download is a plain error', async () => {
  const { api, make, loader } = await demoApi();
  const other = make(); // a second visitor: its own venue, the same cached weather
  await api.request('POST', '/api/faucet', { account: 'carol' });
  await api.request('POST', '/api/clock/advance', { days: 3 });
  assert.equal((await api.request('GET', '/api/accounts/carol')).body.wallet, 10000);
  assert.equal((await other.request('GET', '/api/accounts/carol')).body.wallet, 0);
  assert.notEqual((await api.request('GET', '/api/state')).body.simDate, (await other.request('GET', '/api/state')).body.simDate);
  // Weather that cannot be fetched: an error the screens can show, and the next try works again.
  loader.setFetch(async () => ({ ok: false, status: 503, json: async () => null }));
  const failed = await other.request('GET', '/api/markets/RAIN/price?place=tokyo&line=5&window=2025W47');
  assert.deepEqual([failed.status, failed.body.error], [503, 'unavailable']);
  assert.match(failed.body.message, /could not be loaded/);
  await api.request('POST', '/api/reset', {});
  assert.equal((await api.request('GET', '/api/accounts/carol')).body.wallet, 0);
});
