// Positions (the full page, under More): the balance, open and waiting positions (bundles grouped), resting requests,
// finished positions and account events. The short version of the open ones sits at the bottom of every market screen.
import { api, mode, h, fill, money, amt, unitHead, cents, shares, delta, busy, figures, table, sidePlain, contractNode, loading, errorNote, note } from '../lib.js';
import { limitsBlock } from '../limits.js';
import { cost, statusText, nowOf, makerText, closePanel } from '../positions.js';

const signed = (x) => delta(x, amt);

export default async function positions(root, _params, ctx) {
  const meta = await ctx.meta().catch(() => null);
  const summary = h('div', { class: 'summary' });
  const limitsBox = h('div', { class: 'limits-box' });
  const open = h('section', { class: 'tbl-section' });
  const resting = h('section', { class: 'tbl-section' });
  const hist = h('section', { class: 'tbl-section' });
  const log = h('section', { class: 'tbl-section' });
  const closer = closePanel({ ctx, meta, onClosed: () => load() });
  const closeBox = closer.el;

  root.append(
    h('div', { class: 'page-head' }, h('h1', {}, 'Positions'), h('p', { class: 'head-tools' }, h('span', { class: 'who' }, 'Account ', h('b', { class: 'num' }, ctx.account)))),
    summary, limitsBox, closeBox, open, resting, hist, log);
  summary.append(loading('Loading the account'));

  const openCols = [
    { label: 'Contract', get: (p) => contractNode(p, meta) },
    { label: 'Pays if', get: (p) => sidePlain(p.side) },
    { label: `Payout${unitHead()}`, num: true, get: (p) => amt(p.size) },
    { label: `Paid${unitHead()}`, num: true, get: (p) => amt(cost(p)) },
    { label: `Value now${unitHead()}`, num: true, get: (p) => amt(nowOf(p)) },
    { label: 'Gain or loss', num: true, get: (p) => (p.status === 'open' ? signed((p.value ?? 0) - cost(p)) : '–') },
    { label: 'Opened', get: (p) => p.openedOn ?? '–' },
    { label: 'Seller', get: (p) => makerText(p.maker) },
    { label: 'Status', get: (p) => { const s = statusText(p); return h('span', {}, s.text, s.sub ? h('span', { class: 'sub' }, s.sub) : null); } },
    { label: 'Action', get: (p) => (p.status === 'open' ? h('button', { type: 'button', class: 'btn sm', onclick: (e) => closer.ask(p, e.currentTarget) }, 'Close') : '') },
  ];

  // Open and waiting positions; the legs of one bundle sit together under a heading row.
  function openTable(list) {
    const groups = new Map(), singles = [];
    for (const p of list) {
      if (p.bundleId) { if (!groups.has(p.bundleId)) groups.set(p.bundleId, []); groups.get(p.bundleId).push(p); } else singles.push(p);
    }
    const head = h('tr', {}, openCols.map((c) => h('th', { scope: 'col', class: c.num ? 'num' : null }, c.label)));
    const row = (p) => h('tr', {}, openCols.map((c) => h('td', { class: c.num ? 'num' : c.label === 'Status' ? 'status' : null }, c.get(p))));
    const body = [];
    for (const p of singles) body.push(row(p));
    for (const [bid, ps] of groups) {
      const c = ps.reduce((s, p) => s + cost(p), 0), v = ps.reduce((s, p) => s + (p.value ?? 0), 0);
      body.push(h('tr', { class: 'group' }, h('th', { colspan: String(openCols.length), scope: 'colgroup' },
        h('span', {}, `Bundle ${bid}`), ' ', h('span', { class: 'muted' }, `${ps.length} legs, paid ${amt(c)}, value now ${amt(v)} (model estimate), `), signed(v - c))));
      for (const p of ps) body.push(row(p));
    }
    return h('div', { class: 'scroll' }, h('table', { class: 'grid-table' }, h('caption', { class: 'sr-only' }, 'Open positions'), h('thead', {}, head), h('tbody', {}, body)));
  }

  async function load() {
    let a;
    try { a = await api(`/accounts/${encodeURIComponent(ctx.account)}`); } catch (e) {
      summary.replaceChildren(errorNote(e)); for (const s of [limitsBox, open, resting, hist, log]) s.replaceChildren(); return;
    }
    const mine = a.positions ?? [];
    const live = mine.filter((p) => p.status === 'open' || p.status === 'awaiting_data'), history = mine.filter((p) => p.status !== 'open' && p.status !== 'awaiting_data');
    const events = a.events ?? [], interest = a.interest ?? [];
    const openValue = live.reduce((s, p) => s + (p.value ?? 0), 0);
    const pending = a.vault?.pending;
    const pendingText = Array.isArray(pending) ? pending.map((w) => `${shares(w.shares)} shares on ${w.claimableOn ?? '?'}`).join('; ') : typeof pending === 'number' ? money(pending) : '';
    fill(summary, figures([
      [mode.live ? `Balance (${mode.token})` : 'Wallet (test dollars)', money(a.wallet)],
      ['Open positions, value', money(openValue), { hint: 'A model estimate, not a firm price' }],
      ['Total paid', money(a.totals?.paid)],
      ['Total received', money(a.totals?.received)],
      ['Received less paid', delta((a.totals?.received ?? 0) - (a.totals?.paid ?? 0), money)],
      a.vault?.shares ? ['Vault shares', shares(a.vault.shares), { hint: `Worth ${money(a.vault.value)}` }] : null,
      pendingText ? ['Vault withdrawals waiting', Array.isArray(pending) ? String(pending.length) : pendingText, { hint: Array.isArray(pending) ? pendingText : undefined }] : null]));

    fill(limitsBox, limitsBlock({ limits: a.takerLimits, meta }));

    fill(open, h('h2', {}, 'Open and waiting'), live.length ? openTable(live) : note('empty', 'No open positions. Find a market and request quotes.'));

    fill(resting, h('h2', {}, 'Resting requests'),
      h('p', { class: 'hint' }, 'Requests waiting at your price. No money is taken until one matches.'),
      interest.length ? h('div', { class: 'scroll' }, table([
        { label: 'Contract', get: (i) => contractNode(i, meta) },
        { label: 'Pays if', get: (i) => sidePlain(i.side) },
        { label: `Payout left${unitHead()}`, num: true, get: (i) => amt(i.remaining) },
        { label: `Of payout${unitHead()}`, num: true, get: (i) => amt(i.size) },
        { label: 'My price per $1', num: true, get: (i) => cents(i.limit) },
        { label: 'Posted', get: (i) => i.postedOn ?? '–' },
        { label: 'Action', get: (i) => cancelButton(i) },
      ], interest)) : note('empty', 'Nothing is resting. Leave a request at your own price from a market screen (Advanced).'));

    fill(hist, h('h2', {}, 'Settled and closed'), history.length ? h('div', { class: 'scroll' }, table([
      { label: 'Contract', get: (p) => contractNode(p, meta) },
      { label: 'Pays if', get: (p) => sidePlain(p.side) },
      { label: `Payout${unitHead()}`, num: true, get: (p) => amt(p.size) },
      { label: 'How it ended', get: (p) => statusText(p).text },
      { label: `Paid${unitHead()}`, num: true, get: (p) => amt(cost(p)) },
      { label: `Received${unitHead()}`, num: true, get: (p) => amt(p.payout) },
      { label: 'Gain or loss', num: true, get: (p) => signed((p.payout ?? 0) - cost(p)) },
      { label: 'Ended', get: (p) => p.closedOn ?? '–' },
    ], history)) : note('empty', mode.live ? 'Nothing settled or closed yet. A window settles when its reading is published.' : 'Nothing settled or closed yet. Move the clock forward (More) to settle windows.'));

    fill(log, h('h2', {}, 'Account events'), events.length ? h('div', { class: 'scroll' }, table([
      { label: mode.live ? 'Date' : 'Sim. date', get: (e) => e.simDate ?? e.date ?? '–' },
      { label: 'Type', get: (e) => e.type ?? '' },
      { label: 'What happened', cls: 'wrap', get: (e) => e.text },
    ], events.slice(0, 50))) : note('empty', 'Nothing yet.'));
  }

  function cancelButton(i) {
    const msg = h('span', { class: 'msg inline' });
    const b = h('button', { type: 'button', class: 'btn sm', onclick: () => busy(b, msg, async () => {
      await api(`/interest/${encodeURIComponent(i.id)}/cancel`, { account: ctx.account });
      ctx.refreshTop(); await load();
    }) }, 'Cancel');
    return h('span', {}, b, msg);
  }

  await load();
}
