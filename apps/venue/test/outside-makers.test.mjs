// Outside makers with their own keys on the public testnet (src/live/outside-makers.js), end to end on the fake
// POWER source. How this could go wrong with money or access:
//   - a quote accepted without the maker's key, with another maker's key, or for a maker that has no key;
//   - a restart minting the starting collateral again (test dollars from nowhere, ledgers off);
//   - the ledgers not adding up after an outside maker's trade;
//   - top-ups opened to the public along with the quotes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server.js';
import { LiveVenue } from '../src/live/live.js';
import { PowerSource } from '../src/live/power.js';
import { checkMakers, hashMakerKey } from '../src/live/outside-makers.js';
import { fakePower, NAMED } from '../test-kit/live-kit.mjs';
import { assertConserved } from '../test-kit/kit.mjs';

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('http://127.0.0.1:')) throw new Error(`an outside-maker test tried to use the network: ${url}`);
  return realFetch(url, init);
};

const KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);
const MAKERS = checkMakers([
  { id: 'acme', name: 'Acme Trading', keyHash: hashMakerKey(KEY), collateral: 5000 },
  { id: 'zeta', name: 'Zeta Desk', keyHash: hashMakerKey(OTHER_KEY), collateral: 0 },
]);

async function start(dir, clock, outsideMakers = MAKERS) {
  const power = fakePower({ clock });
  const source = new PowerSource({ dir: join(dir, 'cache'), fetchText: power.fetchText, now: () => clock.ms, sleep: async () => {} });
  return LiveVenue.start({ source, statePath: join(dir, 'state.json'), cities: NAMED, now: () => clock.ms, outsideMakers });
}

async function serve(live) {
  const server = createServer({ live, public: { log: () => {} } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, { body, token, auth } = {}) => {
    const headers = { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(auth ? { authorization: auth } : {}) };
    const response = await fetch(base + path, { method: 'POST', headers, body: JSON.stringify(body ?? {}) });
    return { status: response.status, body: await response.json() };
  };
  const get = async (path) => (await fetch(base + path)).json();
  return { server, post, get };
}

test('outside makers: only the right key quotes for its own maker, top-ups stay closed, a restart mints nothing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'venue-outside-'));
  const clock = { ms: Date.parse('2026-11-11T10:00:00Z') };
  const live = await start(dir, clock);
  assert.equal(live.venue.makers.get('acme').collateral, 500000, 'starting collateral minted once, in cents');
  assert.equal(live.venue.makers.get('zeta').collateral, 0);
  assertConserved(live.venue, 'after funding');

  const t = await serve(live);
  let position;
  try {
    const amy = (await t.post('/api/session')).body;
    await t.post('/api/faucet', { body: { account: amy.account }, token: amy.token });
    const detail = await t.get('/api/markets/RAIN?place=newyork&window=2026W49');
    const rfq = (await t.post('/api/rfq', { token: amy.token, body: { account: amy.account, market: 'RAIN', place: 'newyork', line: detail.lines.at(-1).line, window: { code: '2026W49' }, side: 'yes', size: 200 } })).body;
    const quote = (maker, auth) => t.post('/api/maker/quote', { auth, body: { maker, requestId: rfq.requestId, price: 0.5, maxSize: 200 } });

    // Refused: no key (the desk stays closed), the token of a test account, a wrong key, another maker's key, a
    // maker that has no key at all.
    assert.deepEqual([(await quote('acme')).status, (await quote('acme')).body.error], [403, 'not_allowed']);
    assert.equal((await t.post('/api/maker/quote', { token: amy.token, body: { maker: 'acme', requestId: rfq.requestId, price: 0.5, maxSize: 200 } })).status, 403);
    assert.deepEqual([(await quote('acme', `Maker ${'c'.repeat(64)}`)).status, (await quote('acme', `Maker ${'c'.repeat(64)}`)).body.error], [403, 'not_owner']);
    assert.equal((await quote('acme', `Maker ${OTHER_KEY}`)).body.error, 'not_owner');
    assert.equal((await quote('desk', `Maker ${KEY}`)).body.error, 'not_allowed');
    assert.equal((await quote('acme', 'Maker short')).body.error, 'unauthorized');
    assert.equal((await t.get(`/api/rfq/${rfq.requestId}`)).quotes.filter((q) => q.maker === 'acme').length, 0, 'no refused quote was added');

    // Top-ups stay closed, even with the key.
    const topup = await t.post('/api/maker/acme/topup', { auth: `Maker ${KEY}`, body: { amount: 100 } });
    assert.deepEqual([topup.status, topup.body.error], [403, 'not_allowed']);

    // The right key quotes, and the trade keeps the ledgers whole.
    const ok = await quote('acme', `Maker ${KEY}`);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const accept = await t.post(`/api/rfq/${rfq.requestId}/accept`, { token: amy.token, body: { quoteId: ok.body.quote.quoteId, size: 200 } });
    assert.equal(accept.status, 200, JSON.stringify(accept.body));
    position = accept.body.positions[0];
    assert.equal(position.maker, 'acme');
    assertConserved(live.venue, 'after the outside maker trade');
    // The launch metric: quotes from outside makers are counted, and only the one that got in.
    const usage = (await t.get('/healthz')).usage;
    assert.deepEqual([usage.outsideQuotes, usage.makers, usage.fills], [1, 2, 1]);
    const view = await t.get('/api/maker/acme');
    assert.ok(!('keyHash' in view), 'the key hash is not shown');
  } finally {
    t.server.close();
  }

  // Restart from the state file: the maker and its trade are kept, nothing is minted again.
  live.save({ force: true });
  const collateral = live.venue.makers.get('acme').collateral;
  const topups = live.venue.topupTotal;
  const again = await start(dir, clock);
  assert.equal(again.venue.makers.get('acme').collateral, collateral);
  assert.equal(again.venue.topupTotal, topups);
  assert.ok(again.venue.positions.has(position.id));
  assertConserved(again.venue, 'after the restart');

  // A maker taken out of the file while the state still holds it: the server will not start.
  await assert.rejects(start(dir, clock, MAKERS.filter((m) => m.id !== 'acme')), /maker acme/);
});

test('outside makers: the makers file is checked before the server starts', () => {
  const good = { id: 'acme', name: 'Acme', keyHash: hashMakerKey(KEY), collateral: 10 };
  assert.throws(() => checkMakers([{ ...good, id: 'desk' }]), /already used/);
  assert.throws(() => checkMakers([good, { ...good }]), /already used/);
  assert.throws(() => checkMakers([{ ...good, keyHash: KEY.toUpperCase() }]), /keyHash/);
  assert.throws(() => checkMakers([{ ...good, collateral: 2000000 }]), /collateral/);
  assert.throws(() => checkMakers([{ ...good, collateral: -1 }]), /collateral/);
  assert.throws(() => checkMakers({}), /JSON list/);
});
