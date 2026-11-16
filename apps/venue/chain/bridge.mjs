// Chain bridge: mirrors the venue's money on a local test chain (anvil), through Foundry's `cast` and `forge` run
// as child processes. Nothing here is imported unless the server is started with `--chain anvil`.
//
// How it works
// - The venue calls `onEvent` for every line of its activity log. chain/ops.mjs turns each line into chain
//   operations; they wait in a queue and are sent one at a time, so the venue never waits for the chain.
// - The engine stays the source of truth for prices. The chain is the source of truth for money: `status()`
//   compares every ledger of the engine with the chain, to the cent, once the queue is empty.
// - Keys: none are held, read or written. The chain must be an anvil on this machine. Role transactions (deploy,
//   house quoter, reporter) are sent and signed by anvil's own unlocked dev accounts through its RPC
//   (`eth_sendTransaction`, `eth_signTypedData_v4`); takers and makers are plain addresses derived from their
//   names, sent from by anvil's impersonation. None of that works, or is meant to work, on a public network.
// - Clock: the chain's time follows the simulated date. Each block is one second after the last; when the
//   venue's date moves, the next block is stamped 00:00 UTC of that date.

import { spawn, execFile } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Translator, seedOf, expectedOf, unixOf, VAULT, TREASURY } from './ops.mjs';
import { addressOf, contractId } from './keccak.mjs';

const CONTRACTS_DIR = fileURLToPath(new URL('../../../contracts/', import.meta.url));
const FOUNDRY_BIN = join(homedir(), '.foundry', 'bin');
const CENT = 10000n; // token units in one cent (6 decimals)
const MAX_UINT = (1n << 256n) - 1n;
const DISPUTE_WINDOW_S = 60;
const GAS_MONEY = '0x56BC75E2D63100000'; // 100 test ether, for an impersonated address to pay gas
const QUOTE_LIFE_S = 600;
const MAX_TXS_SHOWN = 500;
const LOCAL_RPC = /^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/;

const QUOTE_TUPLE = '(bytes32,address,address,uint256,uint256,uint256,uint256,uint256,address,uint64,uint64,uint256)';
const CLOSE_TUPLE = '(uint256,uint256,uint256,uint64,uint256)';
const REPORT_TUPLE = '(bytes32,int256,bool,bool,uint16,uint64)';
const DOMAIN_TYPE = [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }];
const fields = (spec) => spec.split(',').map((f) => ({ type: f.split(' ')[0], name: f.split(' ')[1] }));
const TYPES = {
  Quote: fields('bytes32 contractId,address yesParty,address noParty,uint256 size,uint256 yesPays,uint256 noPays,uint256 yesFee,uint256 noFee,address partner,uint64 windowEnd,uint64 deadline,uint256 nonce'),
  CloseQuote: fields('uint256 positionId,uint256 gross,uint256 fee,uint64 deadline,uint256 nonce'),
  Report: fields('bytes32 contractId,int256 value,bool hit,bool isVoid,uint16 revision,uint64 asOf'),
};
const ZERO = '0x0000000000000000000000000000000000000000';
const units = (cents) => (BigInt(cents) * CENT).toString();

// Path of a Foundry tool, from PATH or ~/.foundry/bin; null when it is not installed.
export function findTool(name) {
  for (const dir of [...(process.env.PATH ?? '').split(delimiter), FOUNDRY_BIN]) {
    if (dir && existsSync(join(dir, name))) return join(dir, name);
  }
  return null;
}
export const missingTools = () => ['anvil', 'cast', 'forge'].filter((name) => !findTool(name));

function run(file, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { maxBuffer: 32 * 1024 * 1024, ...options }, (error, stdout, stderr) => {
      if (error) reject(new Error(`${stdout}${stderr}`.trim().slice(0, 1500) || error.message));
      else resolve(stdout.trim());
    });
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

export class ChainBridge {
  // rpcUrl: attach to an anvil already running on this machine. Left out, one is started on a free port and stopped
  // by stop(). An attached anvil is not stopped, but its state is rolled back on every venue reset.
  static async start({ rpcUrl = null, log = () => {} } = {}) {
    const missing = missingTools();
    if (missing.length) throw new Error(`Chain mode needs Foundry (${missing.join(', ')} not found). Install it from https://getfoundry.sh, or start without --chain.`);
    const bridge = new ChainBridge(log);
    if (rpcUrl) {
      if (!LOCAL_RPC.test(rpcUrl)) throw new Error('Chain mode only talks to an anvil on this machine (http://127.0.0.1:<port>).');
      bridge.rpcUrl = rpcUrl.replace(/\/$/, '');
    } else {
      const port = await freePort();
      bridge.rpcUrl = `http://127.0.0.1:${port}`;
      // Genesis at second 1, so the chain clock can be moved forward to any simulated date.
      bridge.anvil = spawn(findTool('anvil'), ['--port', String(port), '--host', '127.0.0.1', '--timestamp', '1', '--auto-impersonate', '--silent'], { stdio: 'ignore' });
      bridge.anvil.once('exit', () => { bridge.anvil = null; });
    }
    await bridge.waitForRpc();
    const version = await bridge.rpc('web3_clientVersion');
    if (!String(version).toLowerCase().startsWith('anvil')) throw new Error(`Chain mode needs anvil; ${bridge.rpcUrl} answers as ${version}.`);
    bridge.chainId = Number(await bridge.cast(['chain-id']));
    await bridge.rpc('anvil_autoImpersonateAccount', true);
    await bridge.rpc('anvil_setBlockTimestampInterval', 1);
    const accounts = await bridge.rpc('eth_accounts');
    [bridge.deployer, bridge.quoter, bridge.reporter] = accounts; // anvil's own dev accounts #0, #1, #2
    bridge.snapshot = await bridge.rpc('evm_snapshot');
    return bridge;
  }

  constructor(log) {
    this.log = log;
    this.castPath = findTool('cast');
    this.anvil = null;
    this.venue = null;
    this.queue = [];
    this.running = null;
    this.reset();
  }

  reset() {
    this.contracts = null;
    this.txs = [];
    this.txSeq = 0;
    this.failed = 0;
    this.unsupported = [];
    this.ready = new Set(); // actors that can pay: gas money and allowances done
    this.known = new Set(); // every actor seen
    this.nonce = 0;
    this.opCount = 0;
    this.fatal = null;
  }

  // ---------- cast ----------

  cast(args) {
    return run(this.castPath, [...args, '--rpc-url', this.rpcUrl]);
  }

  async rpc(method, ...params) {
    const out = await this.cast(['rpc', method, ...params.map((p) => (typeof p === 'string' ? p : JSON.stringify(p)))]);
    return out === '' ? null : JSON.parse(out);
  }

  async waitForRpc() {
    for (let i = 0; i < 100; i++) {
      try {
        await this.cast(['chain-id']);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    throw new Error(`No anvil answered at ${this.rpcUrl}.`);
  }

  async timestamp() {
    return Number(await this.cast(['block', 'latest', '-f', 'timestamp']));
  }

  // Stamp the next block `ts` and mine it, so the chain's latest time is `ts`.
  async setTime(ts) {
    await this.rpc('evm_setNextBlockTimestamp', ts);
    await this.rpc('evm_mine');
  }

  // Send one transaction and log it. A revert is logged as a failed tx; the queue goes on.
  async send(kind, from, to, signature, args, note = {}) {
    const entry = { seq: ++this.txSeq, kind, hash: null, block: null, contractKey: note.contractKey ?? null, account: note.account ?? null, gas: null, ok: false };
    this.txs.push(entry);
    try {
      const receipt = JSON.parse(await this.cast(['send', to, signature, ...args.map(String), '--from', from, '--unlocked', '--json']));
      if (receipt.success === false || receipt.status !== '0x1') throw new Error(receipt.errors?.[0]?.message ?? 'the transaction reverted');
      Object.assign(entry, { hash: receipt.transactionHash, block: Number(receipt.blockNumber), gas: Number(receipt.gasUsed), ok: true });
    } catch (error) {
      this.failed++;
      entry.error = String(error.message).split('\n')[0].slice(0, 400);
      this.log(`chain: ${kind} failed: ${entry.error}`);
    }
    return entry;
  }

  // An EIP-712 signature from one of anvil's own accounts. No key leaves anvil.
  signTyped(account, verifyingContract, name, primaryType, message) {
    return this.rpc('eth_signTypedData_v4', account, {
      types: { EIP712Domain: DOMAIN_TYPE, [primaryType]: TYPES[primaryType] }, primaryType,
      domain: { name, version: '1', chainId: this.chainId, verifyingContract }, message,
    });
  }

  // ---------- actors ----------

  address(actor) {
    if (actor === null || actor === undefined) return ZERO;
    this.known.add(actor);
    return actor === VAULT ? this.contracts.vault : addressOf(actor);
  }

  // Gas money and allowances for an address that pays. Its consent to be charged is this allowance.
  async ensurePayer(actor) {
    if (actor === VAULT || this.ready.has(actor)) return;
    this.ready.add(actor);
    const address = this.address(actor);
    await this.rpc('anvil_setBalance', address, GAS_MONEY);
    for (const spender of [this.contracts.escrow, this.contracts.vault]) {
      await this.send('setup', address, this.contracts.usdc, 'approve(address,uint256)', [spender, MAX_UINT], { account: actor });
    }
  }

  // ---------- venue hook and queue ----------

  // A new venue (server start or reset): fresh contracts, seeded like the venue.
  attach(venue) {
    this.venue = venue;
    this.queue = [];
    this.reset();
    this.translator = new Translator(venue);
    const seed = seedOf(venue);
    this.enqueue(() => this.deploy(seed));
  }

  onEvent(entry, venue) {
    if (venue !== this.venue) return;
    for (const op of this.translator.ops(entry, venue)) {
      this.opCount++;
      this.enqueue(() => this.play(op));
    }
  }

  enqueue(job) {
    this.queue.push(job);
    if (!this.running) this.running = this.drain();
  }

  async drain() {
    while (this.queue.length) {
      const job = this.queue.shift();
      try {
        if (!this.fatal) await job();
      } catch (error) {
        this.fatal = String(error.message).slice(0, 600);
        this.log(`chain: stopped: ${this.fatal}`);
      }
    }
    this.running = null;
  }

  // Resolves when every queued operation has been sent.
  async idle() {
    while (this.running) await this.running;
  }

  // ---------- deploy and seed ----------

  async deploy(seed) {
    // Back to the empty chain, then forward to the venue's date.
    if (!(await this.rpc('evm_revert', this.snapshot))) throw new Error('Could not roll the chain back to its start.');
    this.snapshot = await this.rpc('evm_snapshot');
    await this.rpc('anvil_autoImpersonateAccount', true);
    await this.rpc('anvil_setBlockTimestampInterval', 1);
    const start = unixOf(seed.date);
    if ((await this.timestamp()) > start) throw new Error(`The chain clock is already past ${seed.date}. Start a fresh anvil (the bridge starts one itself when no RPC is given).`);
    await this.setTime(start);

    // The same script the owner would run on a test network (contracts/script/venue/DeployVenue.s.sol).
    const book = `venue-${this.chainId}-local-${this.rpcUrl.split(':').pop()}`;
    const bookPath = join(CONTRACTS_DIR, 'deployments', `${book}.json`);
    const env = {
      ...process.env, PATH: `${process.env.PATH ?? ''}${delimiter}${FOUNDRY_BIN}`, FOUNDRY_PROFILE: 'default', VENUE_BOOK: book,
      QUOTER: this.quoter, MATCH_OPERATOR: this.quoter, REPORTER: this.reporter, TREASURY: addressOf(TREASURY),
      DISPUTE_WINDOW_S: String(DISPUTE_WINDOW_S), PUBLIC_DEPOSITS: String(seed.publicDeposits),
      DEPOSITORS: seed.depositors.map(addressOf).join(','), MAKERS: seed.makers.map(addressOf).join(','), MAKER_QUOTERS: seed.makers.map(() => this.quoter).join(','),
    };
    for (const name of ['USDC', 'VOID_GRACE_S', 'VAULT_CAP']) delete env[name];
    let written;
    try {
      await run(findTool('forge'), ['script', 'script/venue/DeployVenue.s.sol', '--rpc-url', this.rpcUrl, '--broadcast', '--unlocked', '--sender', this.deployer], { cwd: CONTRACTS_DIR, env });
      written = JSON.parse(readFileSync(bookPath, 'utf8'));
    } finally {
      rmSync(bookPath, { force: true }); // the address file of a throwaway chain is not kept
    }
    this.contracts = { usdc: written.usdc, vault: written.vault, escrow: written.escrow, oracle: written.oracle, lens: written.lens };
    this.txs.push({ seq: ++this.txSeq, kind: 'deploy', hash: null, block: Number(await this.cast(['block-number'])), contractKey: null, account: 'deployer', gas: null, ok: true });

    for (const { actor, cents } of seed.funds) await this.mint(actor, cents);
    for (const maker of seed.makers) await this.ensurePayer(maker);
    for (const { actor } of seed.vaultSeed) {
      // The engine seeds the vault with one deposit at a share price of 1.
      await this.mint(actor, seed.vaultCash);
      await this.ensurePayer(actor);
      await this.send('deposit', this.address(actor), this.contracts.vault, 'deposit(uint256)', [units(seed.vaultCash)], { account: actor });
    }
    this.log(`chain: venue contracts deployed on ${this.rpcUrl} (chain ${this.chainId})`);
  }

  mint(actor, cents) {
    return this.send('mint', this.deployer, this.contracts.usdc, 'mint(address,uint256)', [this.address(actor), units(cents)], { account: actor });
  }

  // ---------- one operation ----------

  async play(op) {
    const { vault, escrow, oracle } = this.contracts;
    if (op.op === 'time') {
      if (op.ts > (await this.timestamp())) await this.setTime(op.ts);
    } else if (op.op === 'mint') {
      await this.mint(op.actor, op.cents);
    } else if (op.op === 'open') {
      for (const actor of [op.yes, op.no]) await this.ensurePayer(actor);
      const q = {
        contractId: contractId(op.contractKey), yesParty: this.address(op.yes), noParty: this.address(op.no), size: units(op.size),
        yesPays: units(op.yesPays), noPays: units(op.noPays), yesFee: units(op.yesFee), noFee: units(op.noFee), partner: this.address(op.partner),
        windowEnd: String(op.windowEnd), deadline: String((await this.timestamp()) + QUOTE_LIFE_S), nonce: String(++this.nonce),
      };
      // The house quoter key signs for the vault; in this local mirror it also stands in for the scripted makers'
      // quoters and for the match operator.
      const signature = await this.signTyped(this.quoter, escrow, 'ceraunic-venue', 'Quote', q);
      const tuple = `(${TYPES.Quote.map((f) => q[f.name]).join(',')})`;
      await this.send(op.kind === 'match' ? 'match' : 'trade', this.address(op.sender), escrow, `open(${QUOTE_TUPLE},bytes)`, [tuple, signature], { contractKey: op.contractKey, account: op.sender });
    } else if (op.op === 'close') {
      const c = { positionId: String(op.chainId), gross: units(op.gross), fee: units(op.fee), deadline: String((await this.timestamp()) + QUOTE_LIFE_S), nonce: String(++this.nonce) };
      const signature = await this.signTyped(this.quoter, escrow, 'ceraunic-venue', 'CloseQuote', c);
      const tuple = `(${TYPES.CloseQuote.map((f) => c[f.name]).join(',')})`;
      await this.send('close', this.address(op.sender), escrow, `close(${CLOSE_TUPLE},bytes)`, [tuple, signature], { account: op.sender });
    } else if (op.op === 'mark') {
      await this.send('mark', this.quoter, vault, 'setMark(uint256)', [units(op.owed)], { account: 'house quoter' });
    } else if (op.op === 'deposit') {
      await this.ensurePayer(op.actor);
      await this.send('deposit', this.address(op.actor), vault, 'deposit(uint256)', [units(op.cents)], { account: op.actor });
    } else if (op.op === 'withdraw_request') {
      await this.send('withdraw_request', this.address(op.actor), vault, 'requestWithdraw(uint256)', [op.shares], { account: op.actor });
    } else if (op.op === 'pay_withdrawals') {
      await this.send('withdraw_paid', this.deployer, vault, 'processWithdrawals(uint256)', [1000], { account: 'keeper' });
    } else if (op.op === 'settle') {
      // Report, wait out the dispute window, finalize, pay.
      const id = contractId(op.contractKey);
      const now = await this.timestamp();
      const r = { contractId: id, value: String(op.value), hit: op.result === 'hit', isVoid: op.result === 'void', revision: 0, asOf: String(now) };
      const signature = await this.signTyped(this.reporter, oracle, 'ceraunic-venue-oracle', 'Report', r);
      const tuple = `(${TYPES.Report.map((f) => r[f.name]).join(',')})`;
      const note = { contractKey: op.contractKey, account: 'reporter' };
      await this.send('report', this.deployer, oracle, `post(${REPORT_TUPLE},bytes)`, [tuple, signature], note);
      await this.rpc('evm_setNextBlockTimestamp', now + DISPUTE_WINDOW_S + 2);
      await this.send('finalize', this.deployer, oracle, 'finalize(bytes32)', [id], { ...note, account: 'keeper' });
      await this.send(op.result === 'void' ? 'void' : 'settle', this.deployer, escrow, 'settle(bytes32)', [id], { ...note, account: 'keeper' });
    } else if (op.op === 'unsupported') {
      this.unsupported.push({ type: op.type, text: op.text });
    }
  }

  // ---------- compare ----------

  // The chain's ledgers next to the engine's, in cents. Run only when the queue is empty.
  async compare(expected) {
    const actors = [...new Set([...expected.wealth.keys(), ...this.known])].filter((a) => a !== VAULT);
    const out = JSON.parse(await this.cast(['call', this.contracts.lens, 'snapshot(address[])(uint256[],uint256[9])', `[${actors.map((a) => this.address(a)).join(',')}]`, '--json']));
    const [wealths, core] = out.map((list) => list.map((x) => BigInt(String(x).split(' ')[0])));
    const diffs = [];
    const check = (ledger, engineCents, chainUnits) => {
      if (BigInt(engineCents) * CENT !== chainUnits) diffs.push({ ledger, engine: Number(engineCents) / 100, chain: Number(chainUnits) / 1e6 });
    };
    actors.forEach((actor, i) => check(actor, expected.wealth.get(actor) ?? 0, wealths[i]));
    check('escrow', expected.escrow, core[0]);
    check('vault cash', expected.vaultCash, core[1]);
    check('vault locked', expected.vaultLocked, core[2]);
    check('vault value', expected.vaultValue, core[3]);
    if (BigInt(expected.vaultShares) !== core[4]) diffs.push({ ledger: 'vault shares', engine: expected.vaultShares / 1e6, chain: Number(core[4]) / 1e6 });
    return { diffs, ledgersCompared: actors.length + 5 };
  }

  gasByKind() {
    const out = {};
    for (const tx of this.txs) {
      if (!tx.ok || tx.gas === null || tx.kind === 'setup') continue;
      const row = (out[tx.kind] ??= { calls: 0, min: Infinity, max: 0, total: 0 });
      row.calls++;
      row.total += tx.gas;
      row.min = Math.min(row.min, tx.gas);
      row.max = Math.max(row.max, tx.gas);
    }
    return Object.fromEntries(Object.entries(out).map(([kind, r]) => [kind, { calls: r.calls, min: r.min, avg: Math.round(r.total / r.calls), max: r.max }]));
  }

  // What GET /api/chain returns.
  async status() {
    let result = { diffs: [], ledgersCompared: 0 };
    let settled = false;
    for (let i = 0; i < 5 && !settled && !this.fatal; i++) {
      await this.idle();
      if (this.fatal || !this.contracts) break;
      const seen = this.opCount;
      const venue = this.venue;
      result = await this.compare(expectedOf(venue));
      settled = seen === this.opCount && venue === this.venue && !this.running; // nothing moved while we read the chain
    }
    return {
      mode: 'anvil', chainId: this.chainId, rpcUrl: this.rpcUrl, contracts: this.contracts,
      txs: this.txs.slice(-MAX_TXS_SHOWN).map(({ seq, kind, hash, block, contractKey, account, gas, ok, error }) => ({ seq, kind, hash, block, contractKey, account: account?.replace(/^acct:/, '') ?? null, gas, ok, ...(error ? { error } : {}) })),
      txCount: this.txs.length, pending: this.queue.length, failed: this.failed, unsupported: this.unsupported, error: this.fatal,
      inSync: settled && !this.fatal && this.failed === 0 && this.unsupported.length === 0 && result.diffs.length === 0,
      ledgersCompared: result.ledgersCompared, diffs: result.diffs, gas: this.gasByKind(),
    };
  }

  // Stop the anvil this bridge started. An attached anvil is left running.
  async stop() {
    this.queue = [];
    await this.idle().catch(() => {});
    if (this.anvil) {
      const gone = new Promise((resolve) => this.anvil.once('exit', resolve));
      this.anvil.kill('SIGTERM');
      await gone;
    }
  }
}

// What GET /api/chain returns when the server runs without a chain.
export const OFF_STATUS = { mode: 'off', chainId: null, contracts: null, txs: [], inSync: null };
