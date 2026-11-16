// Parity fixture. Plays one fixed scenario through the JS engine and writes, for the Foundry test
// contracts/test/venue/VenueParity.t.sol, the chain operations it turns into and the balances the engine ends each
// step with. The Foundry test replays the operations on the venue contracts and must match every balance to the cent.
//
// Run from apps/venue:   node chain/parity.mjs            (writes contracts/test/fixtures/venue/parity.json)
//                        node chain/parity.mjs --print    (prints a summary, writes nothing)
// Run it again whenever prices or the scenario change: the amounts in the fixture come from the engine's prices.
//
// The scenario: single trades with the house (both sides of one contract, so they net), a trade with an outside
// maker, a match between two takers, a bundle, an early close, a vault deposit and withdrawals (one paid while
// money is locked, one after results), and settlement with hits, misses and a void.

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { Venue } from '../src/venue.js';
import { loadData } from '../src/catalogue.js';
import { isoToMs, DAY_MS } from '../src/util.js';
import { Translator, seedOf, expectedOf, actorsOf, unixOf, TREASURY, DEFAULT_FUND } from './ops.mjs';
import { contractId } from './keccak.mjs';

export const FIXTURE_PATH = fileURLToPath(new URL('../../../contracts/test/fixtures/venue/parity.json', import.meta.url));
const VOID_PLACE = 'london';
const VOID_DAY = '2025-11-18';

// The venue's data with one day of London's daily high blanked, so a one-day HEAT contract there goes void.
function scenarioData() {
  const data = loadData();
  const table = data.tables.get(VOID_PLACE);
  const tmax = [...table.tmax];
  tmax[Math.round((isoToMs(VOID_DAY) - isoToMs(table.start)) / DAY_MS)] = null;
  const patched = { ...table, tmax };
  const tables = { has: (id) => data.tables.has(id), get: (id) => (id === VOID_PLACE ? patched : data.tables.get(id)) };
  return { ...data, tables };
}

// A venue for the scenario. `onEvent` is the chain hook. The wall clock stands still, so no quote runs out.
export function scenarioVenue(onEvent) {
  return new Venue({ data: scenarioData(), now: () => 1000000, forecast: null, onEvent });
}

// Play the scenario. `step(label)` is called after every engine call that moved money.
export function playScenario(venue, step = () => {}) {
  const line = (market, place, window, pick = -1) => venue.marketDetail(market, { place, window }).lines.at(pick).line;
  const ask = (leg) => venue.rfq({ ...leg, window: { code: leg.window } });
  const buy = (label, leg, maker = 'house') => {
    const request = ask(leg);
    const quote = request.quotes.find((q) => q.maker === maker);
    if (!quote) throw new Error(`scenario: no ${maker} quote for ${label}`);
    const { positions } = venue.accept(request.requestId, { quoteId: quote.quoteId, size: Math.min(leg.size, quote.maxSize) });
    step(label);
    return positions[0];
  };
  const deskSells = (label, price, leg) => {
    const request = ask(leg);
    const { quote } = venue.makerQuote({ maker: 'desk', requestId: request.requestId, price, maxSize: leg.size });
    const { positions } = venue.accept(request.requestId, { quoteId: quote.quoteId });
    step(label);
    return positions[0];
  };

  for (const account of ['amy', 'bo', 'cy']) {
    venue.faucet({ account });
    step(`faucet ${account}`);
  }

  // Single trades with the house on one contract, both sides: the vault's lock nets.
  const rain = { market: 'RAIN', place: 'newyork', line: line('RAIN', 'newyork', '2025W47'), window: '2025W47' };
  const first = buy('amy buys YES from the house, with a partner', { account: 'amy', ...rain, side: 'yes', size: 400, partner: 'app' });
  buy('bo buys NO from the house on the same contract', { account: 'bo', ...rain, side: 'no', size: 250 });
  buy('cy buys YES from the house on the same contract', { account: 'cy', ...rain, side: 'yes', size: 150 });

  // An outside maker with full collateral.
  const wind = { market: 'WIND', place: 'sydney', line: line('WIND', 'sydney', '2025W47'), window: '2025W47' };
  deskSells('cy buys YES from an outside maker', 0.31, { account: 'cy', ...wind, side: 'yes', size: 300 });
  deskSells('amy buys NO from the outside maker', 0.62, { account: 'amy', ...wind, side: 'no', size: 120 });

  // A match between two takers: amy rests NO at 0.8, bo takes the YES side at 0.2.
  const heat = { market: 'HEAT', place: 'toronto', line: line('HEAT', 'toronto', '2025W48'), window: '2025W48' };
  venue.postInterest({ account: 'amy', ...heat, window: { code: heat.window }, side: 'no', size: 400, limit: 0.8 });
  const matchRequest = ask({ account: 'bo', ...heat, side: 'yes', size: 300, partner: 'app' });
  venue.accept(matchRequest.requestId, { quoteId: matchRequest.quotes.find((q) => q.maker === 'match').quoteId });
  step('bo is matched with amy');

  // A bundle from the house: three legs, all or nothing.
  const legs = [
    { market: 'COLD', place: 'mumbai', window: '2025W48', side: 'yes', size: 200 },
    { market: 'WIND', place: 'sydney', window: '2025M12', side: 'no', size: 300 },
    { market: 'RAIN-1DMAX', place: 'newyork', window: '2025W48', side: 'yes', size: 100 },
  ].map((leg) => ({ ...leg, line: line(leg.market, leg.place, leg.window), window: { code: leg.window } }));
  const bundle = venue.rfq({ account: 'cy', legs, partner: 'app' });
  venue.accept(bundle.requestId, { quoteId: bundle.quotes.find((q) => q.maker === 'house').quoteId });
  step('cy buys a bundle of three from the house');

  // Three positions on a contract that will go void: house, outside maker, and a matched pair.
  const voided = { market: 'HEAT', place: VOID_PLACE, line: line('HEAT', VOID_PLACE, '20251118'), window: '20251118' };
  buy('bo buys YES from the house on a contract that will go void', { account: 'bo', ...voided, side: 'yes', size: 200, partner: 'app' });
  deskSells('amy buys NO from the outside maker on it', 0.55, { account: 'amy', ...voided, side: 'no', size: 100 });
  venue.postInterest({ account: 'cy', ...voided, window: { code: voided.window }, side: 'yes', size: 150, limit: 0.4 });
  const voidMatch = ask({ account: 'bo', ...voided, side: 'no', size: 150 });
  venue.accept(voidMatch.requestId, { quoteId: voidMatch.quotes.find((q) => q.maker === 'match').quoteId });
  step('bo is matched with cy on it');

  // An early close against the house.
  const closing = venue.closePosition(first.id, { account: 'amy' });
  venue.accept(closing.requestId, { quoteId: closing.quotes.find((q) => q.maker === 'house').quoteId });
  step('amy closes her first position early');

  // The vault: a deposit, then withdrawals. The first is paid while money is still locked behind positions.
  venue.deposit({ account: 'investor-1', amount: 50000 });
  step('investor-1 deposits 50,000');
  venue.withdraw({ account: 'foundation', shares: 30000 });
  step('foundation asks to withdraw 30,000 shares');
  venue.advance({ days: 5 });
  step('clock +5 days: the first withdrawal is paid');
  venue.withdraw({ account: 'investor-1', shares: venue.account('investor-1').vault.shares });
  step('investor-1 asks to withdraw everything');
  const second = venue.advance({ days: 4 });
  step('clock +4 days: the void contract is refunded, the second withdrawal is paid');
  const third = venue.advance({ days: 12 });
  step('clock +12 days: the weekly contracts settle');
  venue.withdraw({ account: 'foundation', shares: 10000.5 });
  step('foundation asks to withdraw 10,000.5 shares');
  const last = venue.advance({ days: 40 });
  step('clock +40 days: the monthly contract settles, the last withdrawal is paid');

  const settled = [...second.settled, ...third.settled, ...last.settled].filter((row) => row.paid > 0 || venue.contracts.get(row.contractKey).positions.length > 0);
  const positions = [...venue.positions.values()];
  const summary = {
    positions: positions.length,
    won: positions.filter((p) => p.status === 'settled' && p.payout > 0).length,
    lost: positions.filter((p) => p.status === 'settled' && p.payout === 0).length,
    void: positions.filter((p) => p.status === 'void').length,
    closed: positions.filter((p) => p.status === 'closed').length,
    contractsSettled: settled.length,
    contractsVoid: second.voided.length + third.voided.length + last.voided.length,
  };
  if (!summary.won || !summary.lost || !summary.void || !summary.closed || positions.some((p) => p.status === 'open')) {
    throw new Error(`scenario: it must end with hits, misses, a void and a close, and nothing open: ${JSON.stringify(summary)}`);
  }
  return summary;
}

const KIND = { mint: 1, open: 2, close: 3, mark: 4, deposit: 5, withdraw_request: 6, time: 7, pay_withdrawals: 8, settle: 9 };
const RESULT = { hit: 1, miss: 2, void: 3 };
const ZERO32 = `0x${'0'.repeat(64)}`;

// -> { fixture, summary }. The fixture is plain numbers in parallel arrays, which Foundry's JSON reader takes as is.
export function buildFixture() {
  const actors = ['none']; // index 0 means "nobody"
  const idx = (name) => {
    if (name === null || name === undefined) return 0;
    if (!actors.includes(name)) actors.push(name);
    return actors.indexOf(name);
  };
  const ops = [];
  let translator = null;
  const venue = scenarioVenue((entry, v) => {
    for (const op of translator.ops(entry, v)) {
      if (op.op === 'unsupported') throw new Error(`scenario: the chain cannot mirror "${op.text}"`);
      actorsOf(op).forEach(idx);
      ops.push(op);
    }
  });
  translator = new Translator(venue);
  const seed = seedOf(venue);
  seed.funds.forEach((f) => idx(f.actor));
  seed.vaultSeed.forEach((s) => idx(s.actor));
  [TREASURY, DEFAULT_FUND].forEach(idx);

  const checks = []; // { after: number of ops played, label, expected }
  const summary = playScenario(venue, (label) => checks.push({ after: ops.length, label, expected: expectedOf(venue) }));

  const columns = { kind: [], a: [], b: [], c: [], d: [], n1: [], n2: [], n3: [], n4: [], n5: [], n6: [], key: [], iv: [] };
  const keys = [];
  for (const op of ops) {
    const row = { kind: KIND[op.op], a: 0, b: 0, c: 0, d: 0, n1: 0, n2: 0, n3: 0, n4: 0, n5: 0, n6: 0, key: ZERO32, iv: 0 };
    if (op.contractKey && !keys.includes(op.contractKey)) keys.push(op.contractKey);
    if (op.op === 'mint' || op.op === 'deposit') Object.assign(row, { a: idx(op.actor), n1: op.cents });
    else if (op.op === 'open') Object.assign(row, { a: idx(op.yes), b: idx(op.no), c: idx(op.partner), d: idx(op.sender), n1: op.size, n2: op.yesPays, n3: op.noPays, n4: op.yesFee, n5: op.noFee, n6: op.windowEnd, key: contractId(op.contractKey) });
    else if (op.op === 'close') Object.assign(row, { a: idx(op.counter), d: idx(op.sender), n1: op.chainId, n2: op.gross, n3: op.fee });
    else if (op.op === 'mark') row.n1 = op.owed;
    else if (op.op === 'withdraw_request') Object.assign(row, { a: idx(op.actor), n1: op.shares });
    else if (op.op === 'time') row.n1 = op.ts;
    else if (op.op === 'settle') Object.assign(row, { n1: RESULT[op.result], key: contractId(op.contractKey), iv: op.value });
    for (const [name, value] of Object.entries(row)) columns[name].push(value);
  }

  // Expected ledgers at each check: one row of [wealth of actor 1..N, escrow, vault cash, vault locked, vault shares].
  const checkAfter = [];
  const expect = [];
  for (const check of checks) {
    if (checkAfter.at(-1) === check.after) expect.splice(-(actors.length + 3)); // a later check on the same op count wins
    else checkAfter.push(check.after);
    for (const actor of actors.slice(1)) expect.push(actor === 'vault' ? 0 : check.expected.wealth.get(actor) ?? 0);
    expect.push(check.expected.escrow, check.expected.vaultCash, check.expected.vaultLocked, check.expected.vaultShares);
  }
  const ledgers = venue.ledgers();
  if (ledgers.total !== ledgers.expected) throw new Error('scenario: the engine did not conserve money');

  const fixture = {
    note: 'Written by apps/venue/chain/parity.mjs. Amounts in cents; shares in millionths. Do not edit by hand.',
    startTs: unixOf(seed.date),
    actors,
    makers: seed.makers.map(idx),
    depositors: seed.depositors.map(idx),
    seedActor: seed.funds.map((f) => idx(f.actor)),
    seedCents: seed.funds.map((f) => f.cents),
    vaultSeedActor: idx(seed.vaultSeed[0].actor),
    vaultSeedCents: seed.vaultCash,
    contractKeys: keys,
    contractIds: keys.map(contractId),
    steps: columns,
    checkAfter,
    checkLabels: checks.filter((c, i) => checks[i + 1]?.after !== c.after).map((c) => c.label),
    expect,
    stride: actors.length + 3,
    finalTotalCents: ledgers.total,
  };
  return { fixture, summary: { ...summary, ops: ops.length, checks: checkAfter.length, actors: actors.length - 1, balancesCompared: expect.length } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { fixture, summary } = buildFixture();
  if (!process.argv.includes('--print')) {
    mkdirSync(dirname(FIXTURE_PATH), { recursive: true });
    writeFileSync(FIXTURE_PATH, `${JSON.stringify(fixture)}\n`);
    console.log(`wrote ${FIXTURE_PATH}`);
  }
  console.log(JSON.stringify(summary));
}
