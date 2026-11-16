// Builds every contract instance (line, price path inside the window, outcome) on a weekly grid. Simulation only.
// Run: node build-instances.mjs <out.json>   Uses worker threads, one per city group.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { HAZARDS, priceAt, evalWindow, climateProb, quoteRFQ, idxToDate } from '../engine.js';

const CITIES = ['delhi','dubai','lagos','london','madrid','mexicocity','miami','mumbai','newyork','paris','saopaulo','seoul','singapore','sydney','tokyo','toronto'];
const dataDir = new URL('../data/', import.meta.url);
const load = (id) => JSON.parse(readFileSync(new URL(`${id}.json`, dataDir)));
const SIZE = 10000;

function quantile(s, q) { const pos = q * (s.length - 1), lo = Math.floor(pos), hi = Math.min(lo + 1, s.length - 1); return s[lo] + (pos - lo) * (s[hi] - s[lo]); }

function buildCity(id) {
  const city = load(id);
  const early = { ...city, n: 1826 }; // 2015-2019 only, for the forward price
  const out = [];
  const last = city.n;
  // Lines by month, fitted on the years with the opposite parity to the test year.
  const lines = new Map();
  const lineFor = (h, month, parity, target) => {
    const key = `${h.id}|${month}|${parity}|${target}`;
    if (lines.has(key)) return lines.get(key);
    const vals = [];
    for (let y = 2015; y <= 2025; y++) {
      if (y % 2 === parity) continue; // parity = test parity: fit on the others
      for (const day of [1, 8, 15, 22]) {
        const idx = Math.round((Date.UTC(y, month - 1, day) - Date.UTC(2015, 0, 1)) / 86400000);
        const r = evalWindow(city, h, h.op === '>=' ? h.max : h.min, idx, h.defaultWindowDays);
        if (r) vals.push(r.value);
      }
    }
    let t = null;
    if (vals.length >= 8) {
      vals.sort((a, b) => a - b);
      const raw = quantile(vals, h.op === '>=' ? 1 - target : target);
      t = Math.min(h.max, Math.max(h.min, Math.round(raw / h.step) * h.step));
    }
    lines.set(key, t);
    return t;
  };
  for (let startIdx = 0, week = 0; startIdx < last; startIdx += 7, week++) {
    const when = idxToDate(city, startIdx);
    HAZARDS.forEach((h, hi) => {
      const d = h.defaultWindowDays;
      if (startIdx + d > last) return;
      const target = (week + hi) % 2 ? 0.25 : 0.1;
      const threshold = lineFor(h, when.month, when.year % 2, target);
      if (threshold === null) return;
      const contract = { hazard: h.id, threshold, days: d, shift: 7 };
      const p0 = priceAt(city, contract, startIdx, 0);
      if (p0 === null || p0 < 0.02 || p0 > 0.6) return;
      const step = d >= 90 ? 7 : d >= 30 ? 3 : 1;
      const path = [p0];
      let end = d, y = null;
      for (let k = step; k <= d + step - 1; k += step) {
        const kk = Math.min(k, d);
        const px = priceAt(city, contract, startIdx, kk);
        if (px === null) { y = null; break; }
        for (let j = kk - step + 1; j < kk; j++) if (j > 0) path[j] = path[j - 1];
        path[kk] = px;
        if (px === 0 || px === 1) { end = kk; y = px; break; }
        if (kk === d) break;
      }
      if (y === null) { const final = priceAt(city, contract, startIdx, d); if (final !== 0 && final !== 1) return; y = final; }
      const clim = climateProb(city, h, threshold, when.month, when.day, d, { excludeYear: when.year, shift: 7 });
      const q = quoteRFQ(contract, { p: p0, n: clim.n, leadDays: 30 }, { size: SIZE, side: 'yes' }, startIdx * 31 + hi + 7);
      const asks = q.filter((x) => !x.declined).map((x) => x.ask);
      if (!asks.length) return;
      const half = Math.max(0.005, Math.min(...asks) - p0);
      const fw = when.year >= 2020 ? climateProb(early, h, threshold, when.month, when.day, d, { shift: 7 }).p : null;
      out.push({ c: id, h: h.id, hi, y: when.year, m: when.month, s: startIdx, week, d, t: threshold, target, p0, half, fw, end, out: y, path: path.map((v) => +v.toFixed(4)) });
    });
  }
  return out;
}

if (isMainThread) {
  const outPath = process.argv[2];
  const POOL = 5;
  let next = 0, done = 0;
  const all = [];
  const t0 = Date.now();
  const spawn = () => {
    if (next >= CITIES.length) return;
    const id = CITIES[next++];
    const w = new Worker(new URL(import.meta.url), { workerData: { id } });
    w.on('message', (rows) => { all.push(...rows); done++; console.log(id, rows.length, Math.round((Date.now() - t0) / 1000) + 's'); });
    w.on('error', (e) => { console.error(id, e); process.exit(1); });
    w.on('exit', () => { spawn(); if (done === CITIES.length) { writeFileSync(outPath, JSON.stringify(all)); console.log('total', all.length); } });
  };
  for (let i = 0; i < POOL; i++) spawn();
} else {
  parentPort.postMessage(buildCity(workerData.id));
}
