// History and risk for the contract on the ticket: the same dates in past years, the usual range, the chance by
// month, and "if you had bought this every year at today's price". Data from GET /api/risk (version 4). Where the
// server has no such route the panel keeps the past-years bars and the hit count (from the price call) and hides the rest.
import { api, h, fill, qs, features, money, amt, unitHead, pct, whole, unitText, windowQuery, placeSend, loading, note } from './lib.js';
import { historyChart, monthStrip, netBars, liveChart } from './charts.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const num = (x) => { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };
const signed = (x) => `${x >= 0 ? '+' : '-'}${amt(Math.abs(x))}`;

// riskPanel({ ctx, reading }) -> { el, update(args), setSize(n), onSize(fn) }
// update({ place, win, line, side, size, unit, label, history (the price call's past years), start (the window's first date) })
export function riskPanel({ ctx, meta, reading }) {
  const sizeIn = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: '1', value: '1000', 'aria-label': 'Payout size for the replay' });
  const histBox = h('div', { class: 'risk-hist' });
  const monthsBox = h('div', { class: 'risk-months' });
  const replayBox = h('div', { class: 'risk-replay' });
  const head = h('div', { class: 'section-head' }, h('h2', {}, 'History and risk'), h('p', { class: 'hint risk-sub' }));
  const el = h('section', { class: 'risk', 'aria-label': 'History and risk' }, head, h('div', { class: 'risk-grid' }, h('div', { class: 'risk-left' }, histBox, monthsBox), replayBox));
  const sub = head.querySelector('.risk-sub');
  let key = '', seq = 0, timer = 0, data = null, args = null, hasRisk = false, sizeFn = null;
  ctx.onCleanup(() => clearTimeout(timer));

  const sizeNow = () => { const v = Number(sizeIn.value); return v > 0 ? v : null; };
  sizeIn.addEventListener('input', () => { drawReplay(); sizeFn?.(sizeIn.value); });

  function drawHist(d) {
    const years = (d.years ?? []).filter((y) => Number.isFinite(y.value)), unit = args.unit ?? d.unit ?? '';
    const hit = d.hitYears ?? years.filter((y) => y.hit).length, total = d.totalYears ?? years.length;
    if (!years.length) { fill(histBox, note('empty', 'No past years before today for these dates.')); return; }
    const p = d.percentiles;
    fill(histBox,
      liveChart((w) => historyChart(years, args.line, unit, `Past values of ${reading?.label ?? 'this reading'} for these dates, with the trigger level at ${unitText(args.line, unit)}`, w, 180)),
      h('p', { class: 'risk-line' }, h('b', { class: 'num' }, `Reached in ${whole(hit)} of ${whole(total)} years`), total ? ` (${pct(hit / total)}). Solid bars are years the trigger level was reached.` : '.'),
      hasRisk && p && [p.p5, p.p95].every(Number.isFinite)
        ? h('p', { class: 'risk-line' }, `In most years this window had between ${num(p.p5)} and ${num(p.p95)} ${unit}${Number.isFinite(p.p50) ? `; the middle year had ${num(p.p50)}` : ''}.`) : null);
  }

  function drawMonths(d) {
    const by = d.byMonth ?? [];
    if (!hasRisk || by.length < 12) { monthsBox.replaceChildren(); return; }
    const m = args.start ? Number(String(args.start).slice(5, 7)) : null;
    fill(monthsBox, h('h3', {}, 'Chance by month'), h('p', { class: 'hint' }, 'The same trigger level over dates this long, starting in each month.'),
      liveChart((w) => monthStrip(by, { label: `Chance of reaching ${unitText(args.line, args.unit)} by month: ${by.map((x) => `${MONTHS[(x.month ?? 1) - 1]} ${Math.round((x.chance ?? 0) * 100)}%`).join(', ')}`, width: w, mark: m })));
  }

  // The replay for the size in the box. The server answers for one size; the figures scale with size, so a new size
  // is shown at once from the same answer (no new request).
  function drawReplay() {
    const r = data?.replay, size = sizeNow();
    if (!hasRisk || !r?.years?.length) { replayBox.replaceChildren(); return; }
    const k = r.size > 0 && size ? size / r.size : 1;
    const years = r.years.map((y) => ({ year: y.year, cost: y.cost * k, payout: y.payout * k, net: (y.net ?? y.payout - y.cost) * k }));
    const paid = years.reduce((a, y) => a + y.cost, 0), got = years.reduce((a, y) => a + y.payout, 0);
    const worst = years.reduce((a, y) => (y.net < a.net ? y : a)), best = years.reduce((a, y) => (y.net > a.net ? y : a));
    const fig = (k2, v, sub2) => h('div', { class: 'fig' }, h('dt', {}, k2), h('dd', {}, v), sub2 ? h('dd', { class: 'fig-sub' }, sub2) : null);
    fill(replayBox,
      h('h3', {}, 'If you had bought this every year at today’s price'),
      h('label', { class: 'field inline replay-size' }, h('span', {}, `Payout size${unitHead()}`), sizeIn),
      h('dl', { class: 'figures figs-sm' },
        fig('Paid', amt(paid)), fig('Received', amt(got)),
        fig('Worst year', signed(worst.net), `${worst.year}`), fig('Best year', signed(best.net), `${best.year}`)),
      liveChart((w) => netBars(years, { label: `Net result in each past year for a payout of ${money(size ?? r.size)}`, width: w })),
      h('p', { class: 'hint' }, 'Net = received less paid, in each past year. Solid bars are gains. A model estimate from past weather, not a promise.'));
  }

  async function fetchRisk(a) {
    const my = ++seq;
    const win = a.win ? windowQuery(a.win) : {};
    try {
      const d = await api(`/risk${qs({ market: a.market, place: placeSend(a.place), line: a.line, side: a.side, size: sizeNow() ?? a.size, ...win })}`);
      if (my !== seq) return;
      data = d; hasRisk = true;
      drawAll();
    } catch (e) {
      if (my !== seq) return;
      if (e.status === 404 && e.code === 'not_found' && a.history?.length) { // this server has no /api/risk after all: the bars and the hit count
        hasRisk = false; data = { years: a.history, hitYears: a.hitYears, totalYears: a.totalYears };
        drawAll();
        return;
      }
      fill(histBox, note('error', e.message)); monthsBox.replaceChildren(); replayBox.replaceChildren();
    }
  }
  function drawAll() {
    el.classList.remove('is-loading');
    sub.textContent = args.label ?? '';
    drawHist(data); drawMonths(data); drawReplay();
  }

  return {
    el,
    setSize(v) { sizeIn.value = v; drawReplay(); },
    onSize(fn) { sizeFn = fn; },
    // Call whenever the place, dates, line or side change. The same inputs do nothing; a size change is not an input here.
    update(a) {
      args = a;
      const feat = features(meta);
      const k = [placeSend(a.place), JSON.stringify(a.win), a.line, a.side, feat.risk].join('|');
      if (k === key && data) { sub.textContent = a.label ?? ''; return; }
      key = k;
      clearTimeout(timer);
      if (!feat.risk) { // no /api/risk: the bars and the hit count from the price call
        hasRisk = false;
        data = { years: a.history ?? [], hitYears: a.hitYears, totalYears: a.totalYears };
        if (!data.years.length) { fill(histBox, note('empty', 'No past years before today for these dates.')); monthsBox.replaceChildren(); replayBox.replaceChildren(); sub.textContent = a.label ?? ''; return; }
        drawAll();
        return;
      }
      el.classList.add('is-loading');
      if (!data) fill(histBox, loading('Loading past years'));
      timer = setTimeout(() => fetchRisk(a), 250);
    },
  };
}
