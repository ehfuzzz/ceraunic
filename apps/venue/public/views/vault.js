// Vault (CLP): value, share price, limits, exposure, holdings, and deposit / withdraw for approved depositors.
import { api, mode, h, money, shares, signedPct, whole, delta, busy, figures, kv, table, contractNode, loading, errorNote, note } from '../lib.js';
import { lineChart, liveChart } from '../charts.js';

// Exposure rows are { key, label, locked }; the label is the plain name.
const rows = (list) => (list ?? []).map((x) => ({ label: x.label ?? x.key ?? '?', amount: x.locked ?? 0 }));

// A thin single-line meter: the fill is the share used; at 70% and over the figure turns bold, at 90% it is marked.
const bar = (p, label) => h('span', { class: `meter${p >= 90 ? ' hot' : p >= 70 ? ' warm' : ''}`, role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(p)) },
  h('i', { style: `width:${Math.min(100, Math.max(0, p)).toFixed(1)}%` }));

function limitsTable(limits) {
  const pctOf = (l) => (l.limit > 0 ? (l.used / l.limit) * 100 : 0);
  return h('div', { class: 'scroll' }, table([
    { label: 'Limit', cls: 'wrap-sm', get: (l) => h('span', {}, l.name, l.where ? h('span', { class: 'muted' }, ` ${l.where}`) : null) },
    { label: 'Used', num: true, get: (l) => money(l.used) },
    { label: 'Of', num: true, get: (l) => money(l.limit) },
    { label: 'Share used', cls: 'meter-cell', get: (l) => bar(pctOf(l), l.name) },
    { label: '', num: true, get: (l) => h('span', { class: pctOf(l) >= 70 ? 'strong' : null }, `${pctOf(l).toFixed(1)}%`) },
  ], limits, { caption: 'Vault limits' }));
}

function exposureTable(title, list) {
  const r = rows(list).sort((a, b) => b.amount - a.amount);
  const max = Math.max(1, ...r.map((x) => Math.abs(x.amount)));
  return h('div', { class: 'expo' }, h('h3', {}, title), r.length
    ? h('div', { class: 'scroll' }, table([
      { label: 'Name', cls: 'wrap-sm', get: (x) => x.label },
      { label: 'Share of the largest', cls: 'meter-cell', get: (x) => bar((Math.abs(x.amount) / max) * 100, x.label) },
      { label: 'Locked', num: true, get: (x) => money(x.amount) },
    ], r, { caption: title }))
    : note('empty', 'Nothing open.'));
}

let flash = ''; // the result of the last deposit or withdrawal, shown once after the page reloads

export default async function vault(root, _params, ctx) {
  root.append(h('div', { class: 'page-head' }, h('h1', {}, 'Vault (CLP)')),
    h('details', { class: 'how' }, h('summary', {}, 'How this works'),
      h('p', {}, 'The community vault stands behind every house quote. When the house sells a contract the vault takes the price and locks the payout; when it settles the vault pays or keeps.' + (mode.live ? ' Test tokens have no value.' : ' Test dollars, simulated weather.'))));
  const box = h('div', { class: 'stack' }, loading('Loading the vault'));
  root.append(box);

  let v, me, meta = null;
  try { [v, me] = await Promise.all([api('/vault'), api(`/accounts/${encodeURIComponent(ctx.account)}`)]); } catch (e) {
    box.replaceChildren(errorNote(e)); return;
  }
  meta = await ctx.meta().catch(() => null);
  const approved = v.approvedDepositors ?? [];
  const isApproved = me.vault?.mayDeposit ?? approved.includes(ctx.account);
  const cash = v.cash ?? 0, locked = v.locked ?? 0, free = v.free ?? cash - locked;
  const lockedPct = cash > 0 ? (locked / cash) * 100 : 0;
  const hist = (v.history ?? []).map((p) => ({ simDate: p.simDate, value: p.value }));

  box.replaceChildren(
    meta?.features?.vaultDeposits === false ? h('p', { class: 'notice' }, h('b', {}, 'Deposits are closed on the public testnet. '), 'The vault is funded by the company and its investors.')
    : h('p', { class: 'notice' }, h('b', {}, 'Deposits are open to approved depositors only. '),
      `The company and its investors fund the vault first; public deposits are ${v.publicDeposits ? 'on' : 'off'}. `,
      approved.length ? `Approved: ${approved.join(', ')}. ` : '',
      h('b', {}, isApproved ? `${ctx.account} is on the list.` : `${ctx.account} is not on the list, so a deposit will be refused.`)),
    figures([
      ['Vault value', money(v.value)],
      ['Share price', money(v.sharePrice), { hint: `${shares(v.shares)} shares` }],
      [mode.live ? 'Return' : 'Return (simulated)', delta(v.returnPct, signedPct)],
      ['Worst fall', delta(v.worstFallPct ? -Math.abs(v.worstFallPct) : 0, signedPct)],
      ['Size cap', money(v.cap)],
      ['Withdrawal wait', `${whole(v.lockupDays)} days`],
      ['Depositors', whole(v.depositors)]]),
    h('section', { class: 'tbl-section' }, h('h2', {}, 'Value over time'),
      hist.length > 1 ? liveChart((w) => lineChart(hist, { label: mode.live ? 'Vault value by date' : 'Vault value by simulated date', format: (x) => money(x).replace(/\.\d\d$/, ''), width: w }))
        : note('empty', mode.live ? 'Not enough history yet.' : 'Not enough history yet. Move the clock forward.')),
    h('div', { class: 'two' },
      h('section', { class: 'tbl-section' }, h('h2', {}, 'Cash'),
        h('div', { class: 'stack-bar', role: 'img', 'aria-label': `Locked ${money(locked)}, free ${money(free)}` },
          h('i', { class: 'locked', style: `width:${Math.min(100, lockedPct).toFixed(1)}%` })),
        kv([['Cash', h('span', { class: 'num' }, money(cash))], ['Locked behind open contracts', h('span', { class: 'num' }, money(locked))], ['Free', h('span', { class: 'num' }, money(free))]])),
      h('section', { class: 'tbl-section' }, h('h2', {}, 'Limits'),
        (v.limits ?? []).length ? limitsTable(v.limits) : note('empty', 'No limits reported.'))),
    h('section', { class: 'tbl-section' }, h('h2', {}, 'Open risk (payout locked)'),
      h('div', { class: 'expo-grid' },
        exposureTable('By weather type', v.exposure?.byReading), exposureTable('By place', v.exposure?.byPlace),
        exposureTable('By window', v.exposure?.byWindow), exposureTable('By tier', v.exposure?.byTier))),
    h('section', { class: 'tbl-section' }, h('h2', {}, 'Every contract the vault holds'),
      (v.holdings ?? []).length ? h('div', { class: 'scroll' }, table([
        { label: 'Contract', get: (x) => contractNode(x, meta) },
        { label: 'YES sold', num: true, get: (x) => money(x.yesSold) },
        { label: 'NO sold', num: true, get: (x) => money(x.noSold) },
        { label: 'Locked', num: true, get: (x) => money(x.locked) },
        { label: mode.live ? 'Value' : 'Value (sim.)', num: true, get: (x) => money(x.value) },
      ], v.holdings)) : note('empty', 'The vault holds no open contracts.')),
    moneyForms(ctx, me, v, meta?.features?.vaultDeposits !== false));
}

function moneyForms(ctx, me, v, deposits = true) {
  const amount = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: 'any', required: true });
  const dMsg = h('p', { class: 'msg', 'aria-live': 'polite' });
  const dBtn = h('button', { type: 'submit', class: 'btn primary' }, 'Deposit');
  const sh = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', required: true });
  const wMsg = h('p', { class: 'msg', 'aria-live': 'polite' });
  const wBtn = h('button', { type: 'submit', class: 'btn' }, 'Request withdrawal');
  const pending = Array.isArray(me.vault?.pending) ? me.vault.pending : []; // waiting withdrawals, when the server lists them
  const reload = (text) => { flash = text; ctx.refreshTop(); ctx.rerender(); };

  const done = flash ? h('p', { class: 'ok', role: 'status' }, flash) : null;
  flash = '';
  return h('section', { class: 'tbl-section' }, h('h2', {}, `Your stake (${ctx.account})`), done,
    figures([['Shares', shares(me.vault?.shares ?? 0)], ['Worth', money(me.vault?.value ?? 0)], [mode.live ? 'Balance' : 'Wallet', money(me.wallet)]]),
    pending.length ? h('p', { class: 'hint' }, `Waiting withdrawals: ${pending.map((w) => `${shares(w.shares)} shares, paid on or after ${w.claimableOn}`).join('; ')}.`) : null,
    typeof me.vault?.pending === 'number' && me.vault.pending > 0 ? h('p', { class: 'hint' }, `Waiting withdrawals: ${shares(me.vault.pending)} shares.`) : null,
    h('div', { class: 'two' },
      !deposits ? null : h('form', { class: 'mini-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(dBtn, dMsg, async () => {
        const n = Number(amount.value);
        if (!(n > 0)) throw new Error('Enter an amount above zero.');
        const r = await api('/vault/deposit', { account: ctx.account, amount: n });
        reload(`Deposit done: bought ${shares(r.shares)} shares at ${money(r.sharePrice)}. Balance now ${money(r.wallet)}.`);
      }); } },
      h('label', { class: 'field' }, h('span', {}, `Deposit (${mode.live ? mode.token : 'test dollars'})`), amount), dBtn, dMsg),
      h('form', { class: 'mini-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(wBtn, wMsg, async () => {
        const n = Number(sh.value);
        if (!(n > 0)) throw new Error('Enter a number of shares above zero.');
        const r = await api('/vault/withdraw', { account: ctx.account, shares: n });
        reload(`Withdrawal requested. It is paid at that day's share price, on the first clock step on or after ${r.claimableOn}.`);
      }); } },
      h('label', { class: 'field' }, h('span', {}, 'Withdraw (shares)'), sh), wBtn,
      h('p', { class: 'hint' }, `A withdrawal waits ${whole(v.lockupDays)} days and never takes money locked behind open contracts.`), wMsg)));
}
