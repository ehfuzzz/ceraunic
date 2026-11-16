// Maker book under leverage. Simulation on simulated prices. Run: node mm-sim.mjs <instances.json> <out.json>
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { makeRng, marginRamp } from '../engine.js';
import { forecastDraw, normCdf, gauss, STRESS, skill, bootCI } from './forecast-proxy.mjs';

const LEVS = [1, 1.25, 1.5, 2, 3, 5];
const MODES = [
  { id: 'none', ramp: null, how: 'none' },
  ...[0, 2, 7, 14].flatMap((N) => [{ id: `N${N}-pays`, ramp: N, how: 'pays' }, { id: `N${N}-walks`, ramp: N, how: 'walks' }]),
  { id: 'engine-walks', ramp: 'engine', how: 'walks' },
];
const CITIES16 = ['delhi','dubai','lagos','london','madrid','mexicocity','miami','mumbai','newyork','paris','saopaulo','seoul','singapore','sydney','tokyo','toronto'];
const LEADS = [7, 14, 30, 60];
const WET = ['rain', 'burst1h', 'burst3h', 'monsoon'];
const H = 90, MAKERS = 10, STEP = 14;

function runTask({ path, book, stressId, variant }) {
  const all = JSON.parse(readFileSync(path));
  const rng = makeRng(1234 + book.length * 97 + stressId.length * 13 + (variant ? variant.length * 1009 : 0));
  const st = STRESS[stressId];
  const byCW = new Map();
  for (const x of all) { const k = `${x.c}|${x.week}`; (byCW.get(k) || byCW.set(k, []).get(k)).push(x); }
  const byKey = new Map(all.map((x) => [`${x.c}|${x.h}|${x.week}`, x]));
  // Forecast noise, one rank per contract, with a shared part per city and week.
  if (st) {
    const zc = new Map();
    for (const x of all) {
      const k = `${x.c}|${x.week}`;
      if (!zc.has(k)) zc.set(k, gauss(rng));
      x.u = normCdf(Math.sqrt(0.7) * zc.get(k) + Math.sqrt(0.3) * gauss(rng));
      x.f15 = forecastDraw(x.p0, x.out, skill(st, 15, x.d), x.u);
      x.f7 = forecastDraw(x.p0, x.out, skill(st, 7, x.d), x.u);
    }
  }
  const mark = (src, s, t) => {
    if (t >= s + src.end) return src.out;
    if (t >= s) {
      const k = t - s, px = src.path[Math.min(k, src.path.length - 1)];
      if (!st) return px;
      if (px === 0 || px === 1) return px;
      const w = k / src.d;
      return (1 - w) * src.f7 + w * px;
    }
    if (!st) return src.p0;
    if (t >= s - 7) return src.f7;
    if (t >= s - 15) return src.f15;
    return src.p0;
  };
  const weeks = 565, n = 3957;
  const res = new Map();
  const push = (key, y, r) => { let e = res.get(key); if (!e) res.set(key, e = { byYear: {}, rows: [] }); (e.byYear[y] ||= []).push(r); };
  for (let mk = 0; mk < MAKERS; mk++) {
    let cities, fixedH = null;
    if (book === 'one-city') cities = [CITIES16[mk % 16]];
    else if (book === 'one-city-one-hazard') { cities = [CITIES16[Math.floor(rng() * 16)]]; const opts = all.filter((x) => x.c === cities[0]).map((x) => x.h); fixedH = opts[Math.floor(rng() * opts.length)]; }
    else if (book === 'wet-five-cities') { const c = [...CITIES16]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } cities = c.slice(0, 5); }
    else if (book === 'wet-three-cities') { const c = [...CITIES16]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } cities = c.slice(0, 3); }
    else if (book === 'five' || book === 'five-small') { const c = [...CITIES16]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } cities = c.slice(0, 5); }
    else cities = CITIES16;
    const perWeek = book === 'five-small' ? 2 : 6;
    const cons = [];
    for (let w = 0; w < weeks; w++) for (let j = 0; j < perWeek; j++) {
      const city = cities[Math.floor(rng() * cities.length)];
      let list = byCW.get(`${city}|${w}`); if (!list) continue;
      if (fixedH) list = list.filter((x) => x.h === fixedH);
      if (book.startsWith('wet-')) list = list.filter((x) => WET.includes(x.h));
      if (!list.length) continue;
      let x = list[Math.floor(rng() * list.length)];
      const s = x.s, lead = LEADS[Math.floor(rng() * 4)];
      if (variant === 'adverse' && lead <= 15) { // customers pick the contract the forecast likes most, out of 3
        for (let q = 0; q < 2; q++) { const y = list[Math.floor(rng() * list.length)]; if (mark(y, y.s, y.s - lead) > mark(x, x.s, x.s - lead)) x = y; }
      }
      let src = x;
      if (variant === 'indep') { // same contract, same time of year, a random other year: removes shared weather
        const k = Math.floor(rng() * 11) - 5; const o = byKey.get(`${x.c}|${x.h}|${x.week + 52 * k}`);
        if (o && k !== 0) src = o;
      }
      const soldAt = s - lead; if (soldAt < 0) continue;
      let fair = mark(src, s, soldAt);
      if (variant === 'forward') { if (x.fw === null) continue; fair = x.fw; }
      if (variant === 'adverse') fair = 0.5 * x.p0 + 0.5 * fair; // maker only half moves its price for the forecast
      const hs = variant === 'tight' ? 0.01 : Math.max(0.005, x.half + 0.0003 * (lead - 30));
      const price = Math.min(0.99, fair + hs);
      cons.push({ s, d: x.d, lead, soldAt, settle: s + src.end, src, price, w: 1 - price, out: src.out });
    }
    cons.sort((a, b) => a.soldAt - b.soldAt);
    for (let t0 = variant === 'forward' ? 1826 + 70 : 70; t0 + 14 < n - 95; t0 += STEP) {
      const year = 2015 + Math.floor(t0 / 365.25);
      const act = cons.filter((c) => c.soldAt <= t0 + H && c.settle > t0);
      const ni = act.length; if (!ni) continue;
      const marks = new Float32Array(ni * (H + 1));
      const sale = new Float64Array(ni), wc = new Float64Array(ni), final = new Float64Array(ni);
      act.forEach((c, i) => { sale[i] = c.price; wc[i] = c.w; final[i] = c.price - c.out; for (let d = 0; d <= H; d++) marks[i * (H + 1) + d] = mark(c.src, c.s, t0 + d); });
      let W0 = 0, open0 = 0; for (let i = 0; i < ni; i++) if (act[i].soldAt <= t0) { W0 += wc[i]; open0++; }
      if (W0 < 1e-6) continue;
      for (const L of LEVS) for (const mode of MODES) {
        if (variant && variant !== 'adverse' && mode.id !== 'none') continue;
        const mar = (c, t) => {
          if (mode.ramp === null) return 1 / L;
          if (mode.ramp === 'engine') return marginRamp(c.s + c.d - t, c.lead + c.d, L);
          const x = Math.min(1, Math.max(0, (t - (c.s - mode.ramp - 7)) / 7));
          return 1 / L + (1 - 1 / L) * x * x * (3 - 2 * x);
        };
        let R0 = 0; const on = new Uint8Array(ni);
        for (let i = 0; i < ni; i++) if (act[i].soldAt <= t0) { on[i] = 1; R0 += wc[i] * mar(act[i], t0); }
        let cash = R0, wipe = -1, def = -1, sf = 0, sfRes = 0, eq = R0, eq14 = null, topups = 0;
        for (let d = 0; d <= H; d++) {
          const t = t0 + d;
          let e = cash, R = 0, opn = 0;
          for (let i = 0; i < ni; i++) {
            const c = act[i];
            if (!on[i]) {
              if (c.soldAt !== t) continue;
              if (mode.how !== 'pays') { // sale only if margin still covers it (checked on yesterday's equity)
                let Rp = 0; for (let q = 0; q < ni; q++) if (on[q] && act[q].settle > t) Rp += wc[q] * mar(act[q], t);
                if (eq < Rp + wc[i] * mar(c, t)) continue;
              }
              on[i] = 1;
            }
            e += sale[i] - marks[i * (H + 1) + d];
            if (c.settle > t) { R += wc[i] * mar(c, t); opn++; }
          }
          eq = e;
          if (d === 14) eq14 = e - cash;
          if (e <= 1e-9) {
            wipe = d; let f = cash; for (let i = 0; i < ni; i++) if (on[i]) f += final[i];
            sf = Math.max(0, -f); sfRes = sf; break;
          }
          if (mode.how === 'pays' && e < R) { cash += R - e; topups += R - e; eq = R; }
          else if (mode.how === 'walks' && e < R - 1e-9) {
            def = d; let f = cash; for (let i = 0; i < ni; i++) if (on[i]) f += final[i];
            sf = Math.max(0, -f); sfRes = Math.max(0, -(e - 0.03 * opn)); break;
          }
        }
        const stop = wipe >= 0 ? wipe : def;
        const k = 100 / W0;
        push(`${L}|${mode.id}`, year, {
          w14: wipe >= 0 && wipe <= 14 ? 1 : 0, w90: wipe >= 0 ? 1 : 0, d14: def >= 0 && def <= 14 ? 1 : 0, d90: def >= 0 ? 1 : 0,
          s14: stop >= 0 && stop <= 14 ? sf * k : 0, s90: stop >= 0 ? sf * k : 0, r90: stop >= 0 ? sfRes * k : 0, rw: R0 / W0, open: open0, pnl: stop < 0 ? (eq - R0 - topups) * k : 0, W0,
        });
      }
    }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const out = [];
  const brng = makeRng(99);
  for (const [key, e] of res) {
    const [L, mode] = key.split('|');
    const rows = Object.values(e.byYear).flat();
    const ci = (f) => bootCI(e.byYear, (pool) => mean(pool.flat().map(f)), 300, brng);
    const srt = (f) => rows.map(f).sort((a, b) => a - b);
    const q = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
    const s14 = srt((r) => r.s14), s90 = srt((r) => r.s90), pnl = rows.map((r) => r.pnl), m = mean(pnl);
    out.push({
      book, stress: stressId, variant: variant || 'real', L: +L, mode, n: rows.length, years: Object.keys(e.byYear).length,
      w14: mean(rows.map((r) => r.w14)), w14ci: ci((r) => r.w14), w90: mean(rows.map((r) => r.w90)), w90ci: ci((r) => r.w90),
      d14: mean(rows.map((r) => r.d14)), d90: mean(rows.map((r) => r.d90)),
      s14m: mean(s14), s14ci: ci((r) => r.s14), s14p95: q(s14, .95), s14max: s14[s14.length - 1],
      s90m: mean(s90), s90ci: ci((r) => r.s90), s90p95: q(s90, .95), s90max: s90[s90.length - 1],
      r90m: mean(rows.map((r) => r.r90)), rw: mean(rows.map((r) => r.rw)), open: mean(rows.map((r) => r.open)),
      pnl90: m, pnlSd: Math.sqrt(mean(pnl.map((x) => (x - m) ** 2))),
    });
  }
  return out;
}

if (isMainThread) {
  const [path, outPath, set] = process.argv.slice(2);
  const tasks = [];
  if (set === 'extra') { // stress and gaming checks, added after the first look showed forecast stress alone lowers wipes
    for (const stressId of ['base', 'moderate']) tasks.push({ path, book: 'wet-three-cities', stressId });
    for (const book of ['one-city', 'one-city-one-hazard', 'five', 'five-small', 'all16', 'wet-three-cities']) { tasks.push({ path, book, stressId: 'moderate', variant: 'adverse' }); tasks.push({ path, book, stressId: 'severe', variant: 'adverse' }); }
    for (const book of ['one-city', 'five', 'all16']) tasks.push({ path, book, stressId: 'base', variant: 'tight' });
  } else if (set === 'extra2') {
    tasks.push({ path, book: 'wet-five-cities', stressId: 'base' }, { path, book: 'wet-five-cities', stressId: 'moderate', variant: 'adverse' });
  } else {
  for (const book of ['one-city', 'one-city-one-hazard', 'five', 'five-small', 'all16']) for (const stressId of ['base', 'moderate', 'severe']) tasks.push({ path, book, stressId });
  for (const book of ['one-city', 'five', 'all16']) for (const variant of ['indep', 'forward']) tasks.push({ path, book, stressId: 'base', variant });
  }
  let next = 0, done = 0; const rows = []; const t0 = Date.now();
  const spawn = () => {
    if (next >= tasks.length) return;
    const task = tasks[next++];
    const w = new Worker(new URL(import.meta.url), { workerData: task });
    w.on('message', (r) => { rows.push(...r); done++; console.log(task.book, task.stressId, task.variant || '', r.length, Math.round((Date.now() - t0) / 1000) + 's'); writeFileSync(outPath, JSON.stringify(rows)); });
    w.on('error', (e) => { console.error(task, e); });
    w.on('exit', spawn);
  };
  for (let i = 0; i < 6; i++) spawn();
} else parentPort.postMessage(runTask(workerData));
