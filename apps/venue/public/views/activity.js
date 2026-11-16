// Activity: every request, quote, trade, match, settlement, margin call and vault move, newest first, paged.
import { api, mode, qs, h, whole, selectField, table, keyedText, loading, errorNote, note } from '../lib.js';

const TYPES = {
  request: 'Requests', quote: 'Quotes', trade: 'Trades', match: 'Matches', close: 'Early closes', settle: 'Settlements', void: 'Voids',
  limit: 'Limits hit', interest: 'Resting interest', interest_cancel: 'Resting interest cancelled',
  deposit: 'Vault deposits', withdraw_request: 'Withdrawal requests', withdraw_paid: 'Withdrawals paid', faucet: 'Faucet', clock: 'Clock moves',
  margin_call: 'Margin calls', maker_stopped: 'Makers stopped', default: 'Defaults', topup: 'Maker top-ups',
};
const S = { type: '', limit: '100', offset: 0 };

export default async function activity(root, _params, ctx) {
  const list = h('section', { class: 'tbl-section' }, loading('Loading activity'));
  const pager = h('div', { class: 'pager' });
  const refresh = h('button', { type: 'button', class: 'btn', onclick: () => load() }, 'Refresh');
  root.append(
    h('div', { class: 'page-head' }, h('h1', {}, 'Activity'),
      h('form', { class: 'head-tools', onsubmit: (e) => e.preventDefault() },
        selectField('Type', Object.entries(TYPES).map(([id, label]) => ({ id, label })), { value: S.type, anyLabel: 'All types', onchange: (e) => { S.type = e.target.value; S.offset = 0; load(); } }),
        selectField('Per page', ['100', '200', '500'].map((n) => ({ id: n, label: n })), { value: S.limit, onchange: (e) => { S.limit = e.target.value; S.offset = 0; load(); } }),
        refresh)),
    list, pager);

  let seq = 0, meta = null;
  try { meta = await ctx.meta(); } catch { /* keys stay as the server wrote them */ }
  async function load() {
    const my = ++seq;
    refresh.disabled = true;
    list.classList.add('is-loading');
    try {
      const r = await api(`/activity${qs({ type: S.type, limit: S.limit, offset: S.offset })}`);
      if (my !== seq) return;
      const events = r.events ?? [], total = r.total ?? events.length, step = Number(S.limit);
      if (S.offset > 0 && !events.length && total > 0) { S.offset = Math.max(0, total - step); return load(); }
      list.replaceChildren(events.length ? h('div', { class: 'scroll' }, table([
        { label: mode.live ? 'Date' : 'Sim. date', get: (e) => e.simDate ?? e.date ?? '–' },
        { label: 'Time', get: (e) => (e.at ? new Date(e.at).toLocaleTimeString() : '–') },
        { label: 'Type', get: (e) => TYPES[e.type] ?? e.type },
        { label: 'What happened', cls: 'wrap', get: (e) => keyedText(e.text, meta) },
      ], events)) : note('empty', S.type ? 'Nothing of this type yet.' : 'Nothing has happened yet.'));
      const to = S.offset + events.length;
      const go = (off) => { S.offset = Math.max(0, off); load(); };
      pager.replaceChildren(...(events.length ? [
        h('button', { type: 'button', class: 'btn', disabled: S.offset === 0, onclick: () => go(S.offset - step) }, '← Newer'),
        h('span', { class: 'num' }, `Events ${whole(S.offset + 1)}–${whole(to)} of ${whole(total)}`),
        h('button', { type: 'button', class: 'btn', disabled: to >= total, onclick: () => go(S.offset + step) }, 'Older →')] : []));
    } catch (e) {
      if (my === seq) { list.replaceChildren(errorNote(e)); pager.replaceChildren(); }
    } finally {
      if (my === seq) { refresh.disabled = false; list.classList.remove('is-loading'); }
    }
  }
  await load();
}
