import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from '../server.js';
import { Venue } from '../src/venue.js';
import { keccak256, contractId, addressOf } from '../chain/keccak.mjs';
import { Translator, expectedOf, owedBy, unixOf } from '../chain/ops.mjs';
import { buildFixture, scenarioVenue, playScenario, FIXTURE_PATH } from '../chain/parity.mjs';
import { ChainBridge, findTool, missingTools } from '../chain/bridge.mjs';

// Tests that need a chain start their own anvil on a free 127.0.0.1 port and stop it. Without Foundry they are skipped.
const noFoundry = missingTools().length ? `Foundry is not installed (${missingTools().join(', ')} missing)` : false;

async function boot(options) {
  const server = createServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body) => {
    const response = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, body: await response.json() };
  };
  return { server, get: (path) => call('GET', path), post: (path, body) => call('POST', path, body ?? {}) };
}

// ---------- no chain needed ----------

test('chain: keccak256 matches the published vectors', () => {
  assert.equal(keccak256(''), '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(keccak256('abc'), '0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  assert.equal(keccak256('testing'), '0x5f16f4c7f149ac4f9510d9cf8cf384038ad348b3bcdc01915f95de12df9d1b02');
  assert.equal(contractId('RAIN@NYC:58:2025W47'), keccak256(Buffer.from('RAIN@NYC:58:2025W47')));
  assert.match(addressOf('acct:amy'), /^0x[0-9a-f]{40}$/);
  assert.notEqual(addressOf('acct:amy'), addressOf('maker:amy'));
});

test('chain: default mode is off, the event hook is unset, and a listening hook changes nothing in the venue', async () => {
  const { server, get } = await boot({ forecast: null });
  try {
    assert.deepEqual((await get('/api/chain')).body, { mode: 'off', chainId: null, contracts: null, txs: [], inSync: null });
  } finally {
    server.close();
  }
  const play = (onEvent) => {
    const venue = new Venue({ now: () => 1000000, forecast: null, ...(onEvent ? { onEvent } : {}) });
    assert.equal(venue.onEvent, onEvent ?? null);
    venue.faucet({ account: 'amy' });
    const request = venue.rfq({ account: 'amy', market: 'RAIN', place: 'NYC', line: venue.marketDetail('RAIN', { place: 'NYC', window: '2025W47' }).lines.at(-1).line, window: { code: '2025W47' }, side: 'yes', size: 300 });
    venue.accept(request.requestId, { quoteId: request.quotes.find((q) => q.maker === 'house').quoteId });
    venue.advance({ days: 20 });
    return venue;
  };
  const heard = [];
  const plain = play(null);
  const hooked = play((entry, venue) => heard.push([entry.seq, venue.simDate]));
  assert.deepEqual(hooked.events, plain.events);
  assert.deepEqual(hooked.ledgers(), plain.ledgers());
  assert.deepEqual(heard.map(([seq]) => seq), plain.events.map((e) => e.seq), 'the hook hears every event once, in order');
});

test('chain: a house trade becomes one open and one mark, with the engine amounts', () => {
  let translator = null;
  const ops = [];
  const venue = new Venue({ now: () => 1000000, forecast: null, onEvent: (entry, v) => ops.push(...translator.ops(entry, v)) });
  translator = new Translator(venue);
  venue.faucet({ account: 'amy' });
  const line = venue.marketDetail('RAIN', { place: 'NYC', window: '2025W47' }).lines.at(-1).line;
  const request = venue.rfq({ account: 'amy', market: 'RAIN', place: 'NYC', line, window: { code: '2025W47' }, side: 'no', size: 300, partner: 'app' });
  const { positions } = venue.accept(request.requestId, { quoteId: request.quotes.find((q) => q.maker === 'house').quoteId });
  const [p] = positions;
  assert.deepEqual(ops.map((o) => o.op), ['mint', 'open', 'mark']);
  const open = ops[1];
  assert.deepEqual([open.kind, open.contractKey, open.yes, open.no, open.sender, open.partner], ['house', p.contractKey, 'vault', 'acct:amy', 'acct:amy', 'partner:app']);
  assert.deepEqual([open.size, open.noPays, open.yesPays, open.noFee, open.yesFee], [30000, Math.round(p.cost * 100), 30000 - Math.round(p.cost * 100), Math.round(p.feePaid * 100), 0]);
  assert.equal(open.windowEnd, unixOf('2025-11-24'), 'the window (17 to 23 Nov) is over at 00:00 UTC on the 24th');
  assert.equal(ops[2].owed, owedBy(venue.vault));
  assert.ok(ops[2].owed > 0 && ops[2].owed <= venue.vault.locked());
  // The clock moving makes a time operation before whatever a new day logs: the settlement day, then the last day.
  venue.advance({ days: 20 });
  assert.deepEqual(ops.slice(3).map((o) => o.op), ['time', 'settle', 'mark', 'time']);
  assert.equal(ops[6].ts, unixOf('2025-11-30'));
  assert.equal(ops[3].ts, unixOf('2025-11-24'));
  assert.ok(['hit', 'miss'].includes(ops[4].result));
});

test('chain: the parity scenario covers what the brief lists, conserves money, and the fixture has the shape Foundry reads', (t) => {
  const { fixture, summary } = buildFixture();
  assert.ok(summary.won > 0 && summary.lost > 0 && summary.void > 0 && summary.closed === 1);
  const kinds = new Set(fixture.steps.kind);
  for (const kind of [1, 2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(kinds.has(kind), `no step of kind ${kind}`);
  const n = fixture.steps.kind.length;
  for (const column of Object.values(fixture.steps)) assert.equal(column.length, n);
  assert.equal(fixture.expect.length, fixture.checkAfter.length * fixture.stride);
  assert.equal(fixture.checkLabels.length, fixture.checkAfter.length);
  assert.ok(fixture.expect.every((x) => Number.isInteger(x) && x >= 0));
  assert.deepEqual(fixture.contractIds, fixture.contractKeys.map((key) => keccak256(key)));
  // A match, a maker trade, a bundle (three opens in a row from one sender) and a house trade are all there.
  const opens = fixture.steps.kind.map((kind, i) => (kind === 2 ? i : -1)).filter((i) => i >= 0);
  const vault = fixture.actors.indexOf('vault');
  const makers = new Set(fixture.makers);
  const isCounter = (x) => x === vault || makers.has(x);
  assert.ok(opens.some((i) => !isCounter(fixture.steps.a[i]) && !isCounter(fixture.steps.b[i])), 'a match');
  assert.ok(opens.some((i) => makers.has(fixture.steps.a[i]) || makers.has(fixture.steps.b[i])), 'a maker trade');
  assert.ok(opens.some((i) => fixture.steps.a[i] === vault || fixture.steps.b[i] === vault), 'a house trade');
  // The file the Foundry test replays. It goes stale when prices change; that is a note, not a failure.
  if (!existsSync(FIXTURE_PATH)) t.diagnostic('contracts/test/fixtures/venue/parity.json is missing: run node chain/parity.mjs');
  else if (readFileSync(FIXTURE_PATH, 'utf8').trim() !== JSON.stringify(fixture)) t.diagnostic('the saved parity fixture differs from today\'s engine (prices changed?): run node chain/parity.mjs, then forge test --mc VenueParity');
});

// ---------- on a local anvil ----------

test('chain: on anvil, the whole scenario mirrors to the cent; then HTTP, reset, and a planted difference', { skip: noFoundry, timeout: 600000 }, async (t) => {
  const bridge = await ChainBridge.start();
  t.after(() => bridge.stop());
  assert.match(bridge.rpcUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
  const cast = (...args) => execFileSync(findTool('cast'), [...args, '--rpc-url', bridge.rpcUrl], { encoding: 'utf8' }).trim();

  await t.test('keccak256 agrees with cast', () => {
    for (const text of ['RAIN@NYC:58:2025W47', 'HEAT@MIA:35:20251120D3', 'x'.repeat(137)]) {
      assert.equal(keccak256(text), execFileSync(findTool('cast'), ['keccak', text], { encoding: 'utf8' }).trim());
    }
  });

  await t.test('every event of the parity scenario is mirrored and every ledger matches', async () => {
    const venue = scenarioVenue((entry, v) => bridge.onEvent(entry, v));
    bridge.attach(venue);
    let calls = 0;
    const summary = playScenario(venue, () => { calls++; });
    const status = await bridge.status();
    assert.equal(status.error, null);
    assert.deepEqual(status.txs.filter((tx) => !tx.ok), []);
    assert.deepEqual(status.diffs, []);
    assert.deepEqual(status.unsupported, []);
    assert.equal(status.inSync, true);
    assert.equal(status.pending, 0);
    assert.ok(calls > 15 && summary.void > 0 && summary.won > 0 && summary.lost > 0);
    assert.ok(status.ledgersCompared >= 16);
    for (const kind of ['deploy', 'mint', 'trade', 'match', 'close', 'mark', 'deposit', 'withdraw_request', 'withdraw_paid', 'report', 'finalize', 'settle', 'void']) {
      assert.ok(status.txs.some((tx) => tx.kind === kind), `no ${kind} transaction`);
    }
    assert.ok(Math.max(...status.txs.map((tx) => tx.gas ?? 0)) < 2000000, 'every call fits a 2M gas budget');
    assert.equal(expectedOf(venue).escrow, 0);
    t.diagnostic(`scenario on anvil: ${status.txCount} transactions, ${status.ledgersCompared} ledgers compared, in sync ${status.inSync}`);
    t.diagnostic(`gas by kind: ${JSON.stringify(status.gas)}`);
  });

  await t.test('node server.js --chain anvil: /api/chain shape, in sync after trades, a fresh chain after reset, and it notices a difference', async () => {
    const { server, get, post } = await boot({ chain: bridge, forecast: null });
    try {
      let chain = (await get('/api/chain')).body;
      assert.deepEqual([chain.mode, chain.chainId, chain.inSync], ['anvil', 31337, true]);
      assert.deepEqual(Object.keys(chain.contracts).sort(), ['escrow', 'lens', 'oracle', 'usdc', 'vault']);
      const firstEscrow = chain.contracts.escrow;

      await post('/api/faucet', { account: 'dana' });
      const detail = (await get('/api/markets/RAIN?place=NYC&window=2025W47')).body;
      const rfq = (await post('/api/rfq', { account: 'dana', market: 'RAIN', place: 'NYC', line: detail.lines.at(-1).line, window: { code: '2025W47' }, side: 'yes', size: 250, partner: 'app' })).body;
      const accept = await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: rfq.quotes.find((q) => q.maker === 'house').quoteId });
      assert.equal(accept.status, 200);
      await post('/api/vault/deposit', { account: 'investor-1', amount: 1234.56 });
      await post('/api/clock/advance', { days: 16 });
      chain = (await get('/api/chain')).body;
      assert.equal(chain.inSync, true, JSON.stringify(chain.diffs));
      assert.equal(chain.failed, 0);
      const trade = chain.txs.find((tx) => tx.kind === 'trade');
      assert.deepEqual(Object.keys(trade).sort(), ['account', 'block', 'contractKey', 'gas', 'hash', 'kind', 'ok', 'seq']);
      assert.deepEqual([trade.account, trade.contractKey, trade.ok], ['dana', accept.body.positions[0].contractKey, true]);
      assert.match(trade.hash, /^0x[0-9a-f]{64}$/);
      assert.ok(chain.txs.some((tx) => tx.kind === 'settle' && tx.contractKey === trade.contractKey));
      // The chain agrees with the engine on dana's wallet, read straight from the token.
      const wallet = (await get('/api/accounts/dana')).body.wallet;
      assert.equal(BigInt(cast('call', chain.contracts.usdc, 'balanceOf(address)(uint256)', addressOf('acct:dana')).split(' ')[0]), BigInt(Math.round(wallet * 100)) * 10000n);

      // Someone moves test dollars on the chain behind the engine's back: /api/chain says so.
      cast('send', chain.contracts.usdc, 'mint(address,uint256)', addressOf('acct:dana'), '10000', '--from', bridge.deployer, '--unlocked');
      chain = (await get('/api/chain')).body;
      assert.equal(chain.inSync, false);
      assert.deepEqual(chain.diffs, [{ ledger: 'acct:dana', engine: wallet, chain: wallet + 0.01 }]);

      // Reset: the chain is rolled back and the contracts are deployed again; the planted cent is gone.
      await post('/api/reset');
      chain = (await get('/api/chain')).body;
      assert.equal(chain.inSync, true, JSON.stringify(chain.diffs));
      assert.ok(chain.txs.every((tx) => tx.kind !== 'trade'));
      assert.equal(typeof chain.contracts.escrow, 'string');
      assert.equal(firstEscrow.length, chain.contracts.escrow.length);
    } finally {
      server.close();
    }
  });
});
