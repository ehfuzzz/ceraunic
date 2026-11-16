// Markets: the home screen. A search box, then one section per category; each row has three columns (name, how the
// weather is measured, status) and the whole row opens the market. Markets that cannot be traded are listed last and
// greyed, and only when the server still returns them; a market the server has removed is not listed at all.
import { api, mode, h, whole, groupByCategory, tradable, hourlyOnly, measureShort, lagText, lagLong, loading, errorNote, note } from '../lib.js';

const S = { q: '' }; // kept between visits so coming back from a market keeps the same search

// Open, open at some places only, or not available (no data source yet).
function statusOf(m) {
  if (!tradable(m)) return { text: 'No data yet', open: false };
  if (hourlyOnly(m.reading) && !mode.live) return mode.demo ? { text: 'Not in this demo', open: false } : { text: 'Open at hourly places', open: true };
  // Live: every place has hourly data, so these are plain "Open". A very slow source (cloud) is said next to it.
  if (mode.live && lagLong(m.reading)) return { text: `Open, settles ${lagText(m.reading)} late`, open: true };
  return { text: 'Open', open: true };
}
const byName = (a, b) => String(a.reading?.label ?? a.id).localeCompare(String(b.reading?.label ?? b.id));
const MEASURE_RANK = { Level: 0, 'How fast': 1, 'How long': 2 };

export default async function markets(root, _params, ctx) {
  let rows = [], timer = 0;
  ctx.onCleanup(() => clearTimeout(timer));
  const body = h('div', { class: 'cat-body' }, loading('Loading markets'));
  const search = h('input', { type: 'search', id: 'market-search', placeholder: 'Search markets', value: S.q, autocomplete: 'off', 'aria-label': 'Search markets',
    oninput: (e) => { clearTimeout(timer); timer = setTimeout(() => { S.q = e.target.value.trim(); draw(); }, 120); } });
  root.append(h('div', { class: 'page-head' }, h('div', { class: 'head-text' }, h('h1', {}, 'Markets'), h('p', { class: 'page-lede' }, 'Pick a kind of weather. Then say where, when and how much, and makers send you firm prices.')),
    h('form', { class: 'head-tools', role: 'search', onsubmit: (e) => e.preventDefault() }, search)), body);

  async function load() {
    body.replaceChildren(loading('Loading markets'));
    try {
      // The public demo lists only what can be traded in it (owner: a market with no data is removed).
      rows = ((await api('/markets')).markets ?? []).filter((m) => m.status !== 'removed' && !(mode.demo && !statusOf(m).open));
      draw();
    } catch (e) {
      body.replaceChildren(errorNote(e), h('button', { type: 'button', class: 'btn', onclick: load }, 'Try again'));
    }
  }

  const matches = (m) => {
    const q = S.q.toLowerCase();
    return !q || `${m.reading?.label ?? ''} ${m.id} ${m.reading?.plain ?? ''}`.toLowerCase().includes(q);
  };

  function tableOf(items, { quiet = false, head = true } = {}) {
    return h('table', { class: `grid-table markets-table${quiet ? ' quiet-table' : ''}${head ? '' : ' no-head'}` },
      h('colgroup', {}, h('col', { class: 'col-name' }), h('col', { class: 'col-what' }), h('col', { class: 'col-status' })),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'col-name' }, 'Market'), h('th', { scope: 'col', class: 'col-what' }, 'Measures'), h('th', { scope: 'col', class: 'col-status' }, 'Status'))),
      h('tbody', {}, items.map((m) => h('tr', { class: `click${quiet || !statusOf(m).open ? ' quiet' : ''}` },
        h('td', { class: 'col-name' }, h('a', { href: `#/market/${encodeURIComponent(m.id)}`, class: 'name' }, m.reading?.label ?? m.id)),
        h('td', { class: 'col-what' }, measureShort(m.reading)),
        h('td', { class: 'col-status' }, statusOf(m).text)))));
  }

  function draw() {
    const list = rows.filter(matches);
    if (!list.length) { body.replaceChildren(note('empty', S.q ? 'No markets match this search.' : 'No markets yet.')); return; }
    const open = list.filter((m) => statusOf(m).open), closed = list.filter((m) => !statusOf(m).open);
    const sections = groupByCategory(open).map((g, gi) => {
      const items = g.subs.flatMap((s) => s.items.sort(byName)).sort((a, b) => (MEASURE_RANK[measureShort(a.reading)] ?? 0) - (MEASURE_RANK[measureShort(b.reading)] ?? 0) || byName(a, b));
      return h('section', { class: 'cat', 'aria-labelledby': `cat-${g.cat.id}` },
        h('header', { class: 'cat-head' }, h('h2', { id: `cat-${g.cat.id}` }, g.cat.label), h('span', { class: 'count' }, `${whole(items.length)}`)),
        tableOf(items, { head: gi === 0 }));
    });
    if (closed.length) {
      sections.push(h('section', { class: 'cat cat-closed', 'aria-labelledby': 'cat-closed' },
        h('header', { class: 'cat-head' }, h('h2', { id: 'cat-closed' }, 'Not open yet'), h('span', { class: 'count' }, `${whole(closed.length)}`)),
        tableOf(closed.sort(byName), { quiet: true, head: false })));
    }
    body.replaceChildren(...sections);
  }

  await load();
}
