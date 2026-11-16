// Stats: the venue's numbers from /api/state as plain lists, and the money ledgers with a check that nothing was created or lost.
import { api, mode, h, money, whole, pct, signedPct, delta, kv, table, loading, errorNote } from '../lib.js';

const LEDGERS = [
  ['wallets', 'Wallets', mode.live ? 'Everyone’s spare test tokens' : 'Everyone’s spare test dollars'], ['escrow', 'Escrow', 'Prices held per contract until it settles'],
  ['vault', 'Vault', 'The community vault’s cash'], ['makers', 'Makers', 'Outside makers’ collateral'],
  ['defaultFund', 'Default fund', 'Paid in by approved makers'], ['treasury', 'Treasury', 'Fees'], ['partners', 'Partners', 'Partner shares of fees'],
];

export default async function stats(root) {
  root.append(h('div', { class: 'page-head' }, h('h1', {}, 'Stats')),
    h('details', { class: 'how' }, h('summary', {}, 'How this works'), h('p', {}, mode.live ? 'The whole venue in numbers. Test tokens have no value.' : 'The whole venue in numbers. Test dollars on a simulated clock.')));
  const box = h('div', { class: 'stack' }, loading('Loading stats'));
  root.append(box);
  let s;
  try { s = await api('/state'); } catch (e) { box.replaceChildren(errorNote(e)); return; }
  const c = s.counts ?? {}, st = s.stats ?? {}, led = s.ledgers ?? {};
  const same = typeof led.total === 'number' && typeof led.expected === 'number' && Math.abs(led.total - led.expected) < 0.005;
  const rows = [...LEDGERS.map(([key, label, what]) => ({ label, what, amount: led[key] })),
    { label: 'Total', what: 'All ledgers added up', amount: led.total, strong: true },
    { label: 'Expected', what: 'Starting money plus faucet and maker top-ups', amount: led.expected, strong: true }];

  box.replaceChildren(
    h('div', { class: 'cols-3' },
      h('section', {}, h('h2', {}, 'Markets and contracts'), kv([
        ['Weather markets', whole(c.markets)], ['Can be filled', whole(c.fillable)], ['Velocity markets', whole(c.velocity)],
        ['Standard date ranges', whole(c.presets)], ['Market and date pairs', whole(c.marketWindows)],
        ['Places', whole(c.places)], ['Contracts traded', whole(c.contractsTraded)], ['Contracts open', whole(c.contractsOpen)]].map(([k, v]) => [k, h('span', { class: 'num' }, v)]))),
      h('section', {}, h('h2', {}, 'Trading'), kv([
        ['Requests', whole(st.requests)], ['Quotes', whole(st.quotes)], ['Trades', whole(st.trades)], ['Matched with other users', whole(st.matched)],
        ['Fill rate', pct(st.fillRate)], ['Premium paid', money(st.premium)], ['Payouts', money(st.payouts)], ['Fees', money(st.fees)]].map(([k, v]) => [k, h('span', { class: 'num' }, v)]))),
      h('section', {}, h('h2', {}, 'Vault'), kv([[mode.live ? 'Vault return' : 'Vault return (simulated)', delta(st.vaultReturnPct, signedPct)],
        [mode.live ? 'Today (UTC)' : 'Simulated date', h('span', { class: 'num' }, s.today ?? s.simDate)], ['Weather data runs to', h('span', { class: 'num' }, s.dataEnd ?? '–')]]))),
    h('section', { class: 'tbl-section' }, h('h2', {}, mode.live ? `Where the ${mode.token} are` : 'Where the test dollars are'),
      h('div', { class: 'scroll' }, table([
        { label: 'Ledger', get: (r) => (r.strong ? h('b', {}, r.label) : r.label) },
        { label: 'What it holds', cls: 'wrap', get: (r) => r.what },
        { label: mode.live ? mode.token : 'Test dollars', num: true, get: (r) => (r.strong ? h('b', {}, money(r.amount)) : money(r.amount)) },
      ], rows, { caption: 'Ledgers' })),
      h('p', { class: `ledger-check ${same ? 'ok-text' : 'msg-error'}`, role: 'status' }, typeof led.total !== 'number' ? 'The server sent no ledger total.'
        : same ? 'Total equals expected: yes. Nothing was created or lost, apart from the faucet and maker top-ups.'
          : `Total equals expected: NO. The ledgers are off by ${money(led.total - led.expected)}.`)));
}
