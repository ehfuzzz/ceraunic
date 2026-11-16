// Small inline SVG charts. Colours come from CSS classes, so both looks work.
// width: the pixel width the chart will be shown at, so its labels keep their real size.
const NS = 'http://www.w3.org/2000/svg';

function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs ?? {})) if (v != null) el.setAttribute(k, v);
  for (const kid of kids.flat(Infinity)) if (kid != null) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const fmt = (x) => (Math.abs(x) >= 1000 ? `${Math.round(x / 100) / 10}k` : String(Math.round(x * 10) / 10));

// Bars: the reading in the same window in past years, the line across, hit years marked.
export function historyChart(history, line, unit, label, width = 640, height = 210) {
  const W = Math.max(280, Math.round(width)), H = height, L = 44, R = 10, T = 28, B = 30; // T leaves a strip above the plot for the line's label
  const values = history.map((d) => d.value).filter(Number.isFinite);
  const lo = Math.min(0, line, ...values), hi = Math.max(line, ...values) * 1.08 || 1;
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const bw = (W - L - R) / Math.max(history.length, 1);
  const every = Math.ceil(history.length / Math.max(3, Math.floor((W - L) / 56)));
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label },
    s('line', { x1: L, x2: W - R, y1: y(lo), y2: y(lo), class: 'axis' }),
    [hi, (hi + lo) / 2].map((v) => [s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'gridline' }),
      s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'tick' }, fmt(v))]),
    history.map((d, i) => {
      const x = L + i * bw, v = Number.isFinite(d.value) ? d.value : lo;
      return [s('rect', { x: x + bw * 0.15, width: Math.max(bw * 0.7, 1), y: Math.min(y(v), y(lo)), height: Math.abs(y(lo) - y(v)) || 1, class: d.hit ? 'bar hit' : 'bar' },
        s('title', {}, `${d.year}: ${d.value} ${unit}${d.hit ? ', trigger level reached' : ''}`)),
      i % every === 0 ? s('text', { x: x + bw / 2, y: H - 10, 'text-anchor': 'middle', class: 'tick' }, d.year) : null];
    }),
    s('line', { x1: L, x2: W - R, y1: y(line), y2: y(line), class: 'lineref' }),
    s('text', { x: W - R, y: 12, 'text-anchor': 'end', class: 'tick strong' }, `trigger level ${line} ${unit}`)); // above the plot, never over a bar
}

// A line over time, with first and last date and the low and high value.
export function lineChart(points, { label, format = fmt, width = 640 } = {}) {
  const W = Math.max(280, Math.round(width)), H = 200, L = 64, R = 10, T = 12, B = 26;
  const vals = points.map((p) => p.value);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.01 || 1;
  const y = (v) => T + (H - T - B) * (1 - (v - lo + pad) / (hi - lo + 2 * pad));
  const x = (i) => L + (W - L - R) * (points.length > 1 ? i / (points.length - 1) : 0.5);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label },
    [hi, lo].map((v) => [s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'gridline' }),
      s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'tick' }, format(v))]),
    s('path', { d: `${d}L${x(points.length - 1)},${H - B}L${x(0)},${H - B}Z`, class: 'area' }),
    s('path', { d, class: 'trace' }),
    s('text', { x: L, y: H - 6, class: 'tick' }, points[0]?.simDate ?? ''),
    s('text', { x: W - R, y: H - 6, 'text-anchor': 'end', class: 'tick' }, points.at(-1)?.simDate ?? ''));
}

// A box that draws a chart at its own width, and draws it again when the box changes size or the look is switched.
// draw(width) returns the SVG. Stops watching once the box has left the page.
export function liveChart(draw) {
  const box = document.createElement('div');
  box.className = 'chart-box';
  let drawn = 0;
  const stop = () => { ro.disconnect(); window.removeEventListener('venue:theme', paint); };
  function paint() {
    if (!box.isConnected) { stop(); return; }
    const w = Math.floor(box.clientWidth);
    if (w < 1) return; // hidden: it is drawn when it becomes visible
    drawn = w;
    box.replaceChildren(draw(w));
  }
  const ro = new ResizeObserver(() => { if (!box.isConnected) stop(); else if (Math.floor(box.clientWidth) !== drawn) paint(); });
  ro.observe(box);
  window.addEventListener('venue:theme', paint);
  return box;
}

// The same figure for every month of the year: twelve cells, the chance as text and as shade (one ink at several
// strengths, so the dark look gets greys). byMonth: [ { month: 1 to 12, chance: 0 to 1 } ]. mark: the month the window starts in.
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function monthStrip(byMonth, { label, width = 640, mark = null } = {}) {
  const W = Math.max(280, Math.round(width)), H = 58, gap = 2, cw = (W - gap * 11) / 12;
  const cells = Array.from({ length: 12 }, (_, i) => {
    const hit = byMonth.find((m) => Number(m.month) === i + 1) ?? (Number.isInteger(Number(byMonth[i]?.month)) ? null : byMonth[i]);
    return { i, chance: Number.isFinite(hit?.chance) ? hit.chance : null };
  });
  const top = Math.max(0.01, ...cells.map((c) => c.chance ?? 0));
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label },
    cells.map(({ i, chance }) => {
      const x = i * (cw + gap), on = mark === i + 1;
      return [
        s('rect', { x, y: 14, width: cw, height: 34, class: on ? 'cell now' : 'cell', 'fill-opacity': chance == null ? 0 : 0.08 + 0.37 * (chance / top) },
          s('title', {}, `${MON3[i]}: ${chance == null ? 'no figure' : `${Math.round(chance * 100)}%`}`)),
        s('text', { x: x + cw / 2, y: 10, 'text-anchor': 'middle', class: on ? 'tick strong' : 'tick' }, MON3[i]),
        s('text', { x: x + cw / 2, y: 36, 'text-anchor': 'middle', class: 'cell-text' }, chance == null ? '–' : `${Math.round(chance * 100)}%`),
      ];
    }));
}

// What each past year would have netted: bars up for a gain (solid), down for a loss (outlined). years: [ { year, net } ]
export function netBars(years, { label, width = 640, unit = '' } = {}) {
  const W = Math.max(280, Math.round(width)), H = 84, L = 4, R = 4, T = 6, B = 16;
  const nets = years.map((d) => d.net).filter(Number.isFinite);
  const hi = Math.max(0, ...nets), lo = Math.min(0, ...nets), span = hi - lo || 1;
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / span);
  const bw = (W - L - R) / Math.max(years.length, 1), zero = y(0);
  const every = Math.ceil(years.length / Math.max(2, Math.floor((W - L) / 64)));
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label },
    years.map((d, i) => {
      const x = L + i * bw, v = Number.isFinite(d.net) ? d.net : 0, up = v >= 0;
      return [s('rect', { x: x + bw * 0.15, width: Math.max(bw * 0.7, 1), y: up ? y(v) : zero, height: Math.max(Math.abs(y(v) - zero), 1), class: up ? 'bar hit' : 'bar' },
        s('title', {}, `${d.year}: ${v >= 0 ? '+' : '-'}${Math.abs(Math.round(v * 100) / 100).toLocaleString('en-US')}${unit}`)),
        i % every === 0 ? s('text', { x: x + bw / 2, y: H - 3, 'text-anchor': 'middle', class: 'tick' }, d.year) : null];
    }),
    s('line', { x1: L, x2: W - R, y1: zero, y2: zero, class: 'axis' }));
}
