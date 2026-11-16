// The account's positions as one short table (the bottom of the market screen), and the "Close" flow both this table
// and the full Positions page use. A position is open, awaiting data (the window has ended and the reading is not
// published yet), settled, closed early or void.
import { api, h, fill, amt, unitHead, busy, sidePlain, contractNode, loading, errorNote, note, dateRange } from './lib.js';
import { quotePanel } from './quotes.js';

export const cost = (p) => (p.cost ?? (p.pricePaid ?? 0) * (p.size ?? 0)) + (p.feePaid ?? 0); // the price into escrow, plus the fee
const isLive = (p) => p.status === 'open' || p.status === 'awaiting_data';
export const makerText = (m) => (m === 'match' ? 'Matched user' : m === 'house' ? 'House' : m ?? '–');

// Status in plain words, and a second line when there is one.
export function statusText(p) {
  switch (p.status) {
    case 'open': return { text: 'Open', sub: p.window?.end ? `Ends ${dateRange(String(p.window.end).slice(0, 10))}` : '' };
    case 'awaiting_data': return { text: 'Waiting for data', sub: p.settlesAfter ? `Settles after ${dateRange(String(p.settlesAfter).slice(0, 10))}` : 'Settles when the reading is published' };
    case 'settled': return { text: p.payout > 0 ? 'Paid out' : 'Settled, no payout', sub: p.closedOn ? dateRange(String(p.closedOn).slice(0, 10)) : '' };
    case 'closed': return { text: 'Closed early', sub: p.closedOn ? dateRange(String(p.closedOn).slice(0, 10)) : '' };
    case 'void': return { text: 'Void, money back', sub: p.closedOn ? dateRange(String(p.closedOn).slice(0, 10)) : '' };
    default: return { text: p.status ?? '–', sub: '' };
  }
}
// What the position is worth, or what it paid: a model estimate while open, the real figure once it ended.
export const nowOf = (p) => (p.status === 'open' ? p.value : p.status === 'awaiting_data' ? null : p.payout);

// The closing-quotes box: ask(p, button) fetches closing quotes for an open position and shows them under the table.
export function closePanel({ ctx, meta, onClosed }) {
  const title = h('h3', {});
  const panel = quotePanel({ size: 0, closing: true, meta, onAccepted: () => { ctx.refreshTop(); onClosed?.(); } });
  ctx.onCleanup(() => panel.stop());
  const el = h('section', { class: 'close-box', hidden: true, 'aria-label': 'Closing quotes' }, title, panel.el);
  return {
    el,
    async ask(p, button) {
      el.hidden = false;
      fill(title, 'Closing quotes: ', contractNode(p, meta), `, ${amt(p.size)} payout, pays if `, sidePlain(p.side, { inSentence: true }));
      const msg = h('p', { class: 'msg' });
      panel.clear('Asking for closing prices…');
      await busy(button, msg, async () => {
        const r = await api(`/positions/${encodeURIComponent(p.id)}/close`, { account: ctx.account });
        panel.start(r, p.size);
      });
      if (msg.textContent) panel.clear(msg.textContent);
      el.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    },
  };
}

// positionsBox({ ctx, meta, limit }) -> { el, load(), addFresh(positions) }
export function positionsBox({ ctx, meta, limit = 8, onChanged }) {
  const body = h('div', { class: 'positions-body' }, loading('Loading your positions'));
  const closer = closePanel({ ctx, meta, onClosed: () => { load(); onChanged?.(); } });
  const el = h('section', { class: 'positions', 'aria-label': 'Your positions' },
    h('div', { class: 'section-head' }, h('h2', {}, 'Positions'), h('a', { href: '#/positions', class: 'hint' }, 'All positions and history')), body, closer.el);
  let list = [];
  const fresh = new Set();

  function draw() {
    if (!list.length) { fill(body, note('empty', 'No positions yet. Request quotes, then accept one.')); return; }
    const rank = (p) => (fresh.has(p.id) ? 0 : isLive(p) ? 1 : 2);
    const sorted = [...list].sort((a, b) => rank(a) - rank(b) || String(b.openedOn ?? '').localeCompare(String(a.openedOn ?? '')));
    const shown = sorted.slice(0, limit);
    const rows = shown.map((p) => {
      const st = statusText(p), done = !isLive(p);
      const close = p.status === 'open'
        ? h('button', { type: 'button', class: 'btn sm', 'aria-label': `Close this position: ${p.contractKey ?? p.id}`, onclick: (e) => closer.ask(p, e.currentTarget) }, 'Close') : null;
      return h('tr', { class: `${done ? 'done' : ''}${fresh.has(p.id) ? ' fresh' : ''}`.trim() || null, 'data-position': p.id },
        h('td', { class: 'what' }, contractNode(p, meta)),
        h('td', { class: 'hide-sm' }, sidePlain(p.side)),
        h('td', { class: 'num' }, amt(p.size)),
        h('td', { class: 'num hide-sm' }, amt(cost(p))),
        h('td', { class: 'num hide-sm', title: p.status === 'open' ? 'A model estimate, not a firm price' : null }, amt(nowOf(p))),
        h('td', { class: 'status' }, h('span', {}, st.text, fresh.has(p.id) ? h('b', { class: 'new-mark' }, ' New') : null), st.sub ? h('span', { class: 'sub' }, st.sub) : null),
        h('td', { class: 'act-cell' }, close));
    });
    fill(body,
      h('div', { class: 'scroll' }, h('table', { class: 'grid-table positions-table' },
        h('caption', { class: 'sr-only' }, 'Your positions'),
        h('thead', {}, h('tr', {},
          h('th', { scope: 'col' }, 'Contract'), h('th', { scope: 'col', class: 'hide-sm' }, 'Pays if'),
          h('th', { scope: 'col', class: 'num' }, `Payout${unitHead()}`), h('th', { scope: 'col', class: 'num hide-sm' }, `Paid${unitHead()}`),
          h('th', { scope: 'col', class: 'num hide-sm' }, `Value now${unitHead()}`), h('th', { scope: 'col' }, 'Status'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Action')))),
        h('tbody', {}, rows))),
      sorted.length > shown.length ? h('p', { class: 'hint' }, `Showing ${shown.length} of ${sorted.length}. `, h('a', { href: '#/positions' }, 'See all')) : null,
      h('p', { class: 'hint' }, 'Value now is a model estimate for open positions, not a firm price.'));
  }

  async function load() {
    try {
      const a = await api(`/accounts/${encodeURIComponent(ctx.account)}`);
      list = a.positions ?? [];
      draw();
    } catch (e) { fill(body, errorNote(e)); }
  }
  return {
    el, load,
    // Positions just bought, shown at once from the accept answer; the account is read again behind it.
    addFresh(ps) {
      for (const p of ps ?? []) { fresh.add(p.id); list = [p, ...list.filter((x) => x.id !== p.id)]; }
      draw();
      load();
    },
  };
}
