// Turns the venue's event log into chain operations. Pure: no chain, no cast, no clock. The bridge (bridge.mjs)
// sends these operations to a chain; the parity script (parity.mjs) writes them to a fixture that a Foundry test
// replays. One translator for both, so the test checks the same mapping the bridge uses.
//
// Amounts are whole cents, as in the engine. Actors are named:
//   acct:<account>   a taker or depositor wallet          maker:<id>    an outside maker
//   vault            the CLP vault (the house)            partner:<code> a fee partner
//   treasury, defaultFund
//
// Operations
//   { op: 'time', date, ts }                        the chain clock moves to 00:00 UTC of a simulated date
//   { op: 'mint', actor, cents }                    test dollars appear (faucet, a maker's manual top-up)
//   { op: 'open', kind, contractKey, windowEnd, yes, no, size, yesPays, noPays, yesFee, noFee, partner, sender,
//       chainIds, engineIds }                       kind: house | maker | match
//   { op: 'close', chainId, engineId, counter, gross, fee, sender }
//   { op: 'mark', owed }                            the house posts what open house positions are owed, by its model
//   { op: 'deposit', actor, cents }
//   { op: 'withdraw_request', actor, shares }       shares in millionths of a share (a whole number)
//   { op: 'pay_withdrawals' }
//   { op: 'settle', contractKey, result, value }    result: hit | miss | void; value times 1e6 (0 for void)
//   { op: 'unsupported', type, text }               an engine event the chain version cannot follow yet
//
// A contract's window is over on the chain at 00:00 UTC of the day after its last date: the engine settles on
// the first clock day after the window ends.

import { isoToMs, addDays, toCents } from '../src/util.js';

export const ACCOUNT = (name) => `acct:${name}`;
export const MAKER = (id) => `maker:${id}`;
export const PARTNER = (code) => `partner:${code}`;
export const VAULT = 'vault';
export const TREASURY = 'treasury';
export const DEFAULT_FUND = 'defaultFund';

export const unixOf = (isoDate) => isoToMs(isoDate) / 1000;
export const windowEndOf = (contract) => unixOf(addDays(contract.window.end, 1));
export const sharesToMicro = (shares) => Math.round(shares * 1e6);
const counterOf = (maker) => (maker === 'house' ? VAULT : MAKER(maker));

// What open house positions are owed by the model, in cents: the number the vault's value subtracts.
export const owedBy = (vault) => vault.cash + vault.premiumsHeld - vault.value();

// What the chain should hold at the start, before any event: [{ actor, cents }] plus the vault's first deposit.
export function seedOf(venue) {
  const funds = [];
  for (const [account, cents] of venue.wallets) funds.push({ actor: ACCOUNT(account), cents });
  for (const maker of venue.makers.values()) funds.push({ actor: MAKER(maker.id), cents: maker.collateral + maker.balance });
  funds.push({ actor: DEFAULT_FUND, cents: venue.defaultFund.balance });
  return {
    funds,
    makers: [...venue.makers.keys()].map(MAKER),
    depositors: venue.approvedDepositors.map(ACCOUNT),
    publicDeposits: venue.publicDeposits,
    vaultSeed: [...venue.vault.holders].map(([account, shares]) => ({ actor: ACCOUNT(account), shares: sharesToMicro(shares) })),
    vaultCash: venue.vault.cash,
    date: venue.simDate,
  };
}

// The engine's ledgers, per actor, in cents: what the chain must show when it has caught up.
export function expectedOf(venue) {
  const wealth = new Map();
  for (const [account, cents] of venue.wallets) wealth.set(ACCOUNT(account), cents);
  for (const maker of venue.makers.values()) wealth.set(MAKER(maker.id), maker.collateral + maker.balance);
  for (const [code, cents] of venue.partners) wealth.set(PARTNER(code), cents);
  wealth.set(TREASURY, venue.treasury);
  wealth.set(DEFAULT_FUND, venue.defaultFund.balance);
  const ledgers = venue.ledgers();
  return {
    wealth,
    escrow: ledgers.escrow,
    vaultCash: venue.vault.cash,
    vaultLocked: venue.vault.locked(),
    vaultValue: venue.vault.value(),
    vaultShares: sharesToMicro(venue.vault.totalShares),
    total: ledgers.total,
  };
}

export class Translator {
  constructor(venue) {
    this.date = venue.simDate;
    this.paidOn = null; // simulated date whose due withdrawals have been sent to the chain
    this.chainIds = new Map(); // engine position id -> chain position id
    this.nextChainId = 1;
    this.takenOver = new Set(); // engine positions the house took over from a stopped maker: the chain cannot follow
  }

  // One engine log entry -> the operations that mirror it, in order.
  ops(entry, venue) {
    const out = [];
    if (entry.simDate > this.date) {
      this.date = entry.simDate;
      out.push({ op: 'time', date: entry.simDate, ts: unixOf(entry.simDate) });
    }
    const { type, data } = entry;
    const mark = () => out.push({ op: 'mark', owed: owedBy(venue.vault) });
    const unsupported = () => out.push({ op: 'unsupported', type, text: entry.text });

    if (type === 'faucet') {
      out.push({ op: 'mint', actor: ACCOUNT(data.account), cents: toCents(data.amount) });
    } else if (type === 'topup') {
      // A scripted maker moves its own balance into collateral: on the chain both are its one wallet.
      if (!data.scripted) out.push({ op: 'mint', actor: MAKER(data.maker), cents: toCents(data.amount) });
    } else if (type === 'trade') {
      const p = venue.positions.get(data.positionId);
      const taker = ACCOUNT(p.account);
      const counter = counterOf(p.maker);
      const isYes = p.side === 'yes';
      const chainId = this.assign(p.id);
      out.push({
        op: 'open', kind: p.maker === 'house' ? 'house' : 'maker', contractKey: p.key, windowEnd: windowEndOf(p.contract),
        yes: isYes ? taker : counter, no: isYes ? counter : taker, size: p.size,
        yesPays: isYes ? p.escrowPaid : p.size - p.escrowPaid, noPays: isYes ? p.size - p.escrowPaid : p.escrowPaid,
        yesFee: isYes ? p.fee : 0, noFee: isYes ? 0 : p.fee, partner: p.partner ? PARTNER(p.partner) : null, sender: taker,
        chainIds: [chainId], engineIds: [p.id],
      });
      if (p.maker === 'house') mark();
    } else if (type === 'match') {
      const pair = data.positionIds.map((id) => venue.positions.get(id)); // [incoming, resting]
      const yes = pair.find((p) => p.side === 'yes');
      const no = pair.find((p) => p.side === 'no');
      const incoming = pair[0];
      out.push({
        op: 'open', kind: 'match', contractKey: yes.key, windowEnd: windowEndOf(yes.contract),
        yes: ACCOUNT(yes.account), no: ACCOUNT(no.account), size: yes.size, yesPays: yes.escrowPaid, noPays: no.escrowPaid,
        yesFee: yes.fee, noFee: no.fee, partner: incoming.partner ? PARTNER(incoming.partner) : null, sender: ACCOUNT(incoming.account),
        chainIds: [this.assign(yes.id), this.assign(no.id)], engineIds: [yes.id, no.id],
      });
    } else if (type === 'close') {
      const p = venue.positions.get(data.positionId);
      if (this.takenOver.has(p.id)) return [...out, { op: 'unsupported', type, text: entry.text }];
      out.push({
        op: 'close', chainId: this.chainIds.get(p.id), engineId: p.id, counter: counterOf(data.maker),
        gross: toCents(data.received) + toCents(data.fee), fee: toCents(data.fee), sender: ACCOUNT(p.account),
      });
      if (data.maker === 'house') mark();
    } else if (type === 'deposit') {
      mark();
      out.push({ op: 'deposit', actor: ACCOUNT(data.account), cents: toCents(data.amount) });
    } else if (type === 'withdraw_request') {
      out.push({ op: 'withdraw_request', actor: ACCOUNT(data.account), shares: sharesToMicro(data.shares) });
    } else if (type === 'withdraw_paid') {
      // The engine pays every due request in one pass; so does one call on the chain.
      if (this.paidOn !== entry.simDate) {
        this.paidOn = entry.simDate;
        mark();
        out.push({ op: 'pay_withdrawals' });
      }
    } else if ((type === 'settle' || type === 'void') && !data.positionId) {
      // The contract-level line, logged once every position of the contract has been paid.
      const result = type === 'void' ? 'void' : data.hit ? 'hit' : 'miss';
      out.push({ op: 'settle', contractKey: data.contractKey, result, value: type === 'void' ? 0 : Math.round(data.value * 1e6) });
      mark();
    } else if (type === 'clock') {
      // A new day can move the model's chances, and with them what open house positions are owed.
      if (venue.vault.holdings.size > 0) mark();
    } else if (type === 'maker_stopped') {
      unsupported();
    } else if (type === 'default') {
      if (data.positionId) this.takenOver.add(data.positionId);
      unsupported();
    }
    // Not mirrored, because no money moves: request, quote, interest, interest_cancel, limit, margin_call,
    // and the per-position settle and void lines (the contract-level line covers them).
    return out;
  }

  assign(engineId) {
    const chainId = this.nextChainId++;
    this.chainIds.set(engineId, chainId);
    return chainId;
  }
}

// Every actor an operation names.
export function actorsOf(op) {
  return [op.actor, op.yes, op.no, op.partner, op.sender, op.counter].filter((a) => typeof a === 'string');
}
