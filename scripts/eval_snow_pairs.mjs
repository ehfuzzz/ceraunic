// Snow-pair hedge check. Rules: reports/eval-snow-pairs/RULES.md (frozen before any value was read).
// Usage: node scripts/eval_snow_pairs.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { PowerSource } from '../apps/venue/src/live/power.js';
import { cellOf } from '../apps/venue/src/cells.js';
import { DAY_MS, isoToMs, msToIso } from '../apps/venue/src/util.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'reports/eval-snow-pairs');
const CACHE = join(OUT, 'cache');
mkdirSync(join(CACHE, 'csv'), { recursive: true });

const PAIRS = [
  ['Vail / Denver', 39.64, -106.37, 39.74, -104.99],
  ['Park City / Salt Lake City', 40.65, -111.50, 40.76, -111.89],
  ['Killington / Boston', 43.63, -72.80, 42.36, -71.06],
  ['Whistler / Vancouver', 50.12, -122.95, 49.28, -123.12],
  ['Chamonix / Lyon', 45.92, 6.87, 45.76, 4.84],
  ['Niseko / Sapporo', 42.80, 140.69, 43.06, 141.35],
  ['Mammoth Lakes / Reno', 37.65, -118.97, 39.53, -119.81],
  ['Stowe / New York', 44.47, -72.69, 40.71, -74.01],
];
const FIRST = 1981, LAST = 2024, TRAIN_END = 2002; // winter label = start year
const SEED = 20261113, DRAWS = 2000;

// ---------- statistics ----------
const sum = (a) => a.reduce((s, x) => s + x, 0);
const mean = (a) => sum(a) / a.length;
const pvar = (a) => { const m = mean(a); return sum(a.map((x) => (x - m) ** 2)) / a.length; };
function quantile(sorted, p) { // type 7
  if (!sorted.length) return NaN;
  const h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}
const sortedCopy = (a) => [...a].sort((x, y) => x - y);
const median = (a) => quantile(sortedCopy(a), 0.5);
function pearson(x, y) {
  if (x.length < 3) return NaN;
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN;
}
function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}
const spearman = (x, y) => pearson(ranks(x), ranks(y));
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const fitB = (E, X) => { const d = sum(X.map((x) => x * x)); return d > 0 ? sum(E.map((e, i) => e * X[i])) / d : 0; };
// HE over groups (a group = one winter's test rows); resample groups for the bootstrap.
function heOf(groups, b) {
  const res = [], ee = [];
  for (const g of groups) for (const r of g) { res.push(r.E - b * r.X); ee.push(r.E); }
  const v = pvar(ee);
  return v > 0 ? 1 - pvar(res) / v : NaN;
}
function heWithInterval(groups, b, rng) {
  const he = heOf(groups, b);
  const draws = []; let skipped = 0;
  for (let d = 0; d < DRAWS; d++) {
    const pick = [];
    for (let i = 0; i < groups.length; i++) pick.push(groups[Math.floor(rng() * groups.length)]);
    const h = heOf(pick, b);
    if (Number.isNaN(h)) skipped++; else draws.push(h);
  }
  draws.sort((x, y) => x - y);
  return { he, lo: draws.length ? quantile(draws, 0.05) : NaN, hi: draws.length ? quantile(draws, 0.95) : NaN, skipped, b };
}

// ---------- data ----------
const cellsNeeded = new Map();
const pairCells = PAIRS.map(([name, rl, ro, cl, co]) => {
  const r = cellOf(rl, ro), c = cellOf(cl, co);
  cellsNeeded.set(r.id, r); cellsNeeded.set(c.id, c);
  return { name, r, c };
});
if (cellsNeeded.size > 16) throw new Error('more than 16 cells');
const source = new PowerSource({ dir: join(CACHE, 'power'), log: (m) => console.error(m) });
const cellData = new Map(); // id -> {start, snow[]} or {error}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [id, cell] of cellsNeeded) {
  const csv = join(CACHE, 'csv', `${id.replace(/^c:/, '').replace(',', '_')}.csv`);
  let table = null, err = null;
  for (let attempt = 0; attempt < 2 && !table; attempt++) {
    try { table = await source.ensure('daily', cell); } catch (e) { err = e.message; if (attempt === 0) await sleep(30000); }
  }
  if (!table) { cellData.set(id, { error: err }); continue; }
  if (!existsSync(csv)) {
    const lines = ['date,snow_cm'];
    for (let i = 0; i < table.n; i++) lines.push(`${msToIso(isoToMs(table.start) + i * DAY_MS)},${Number.isNaN(table.snow[i]) ? '' : table.snow[i]}`);
    writeFileSync(csv, lines.join('\n') + '\n');
  }
  cellData.set(id, { start: table.start, n: table.n, snow: table.snow });
}
// read back from the CSVs so the statistics use exactly what was saved
function readCsv(id) {
  const csv = join(CACHE, 'csv', `${id.replace(/^c:/, '').replace(',', '_')}.csv`);
  const map = new Map();
  for (const line of readFileSync(csv, 'utf8').split('\n').slice(1)) {
    if (!line) continue;
    const [d, v] = line.split(',');
    map.set(d, v === '' ? NaN : Number(v));
  }
  return map;
}

function winterDays(y) { // ISO dates 1 Dec y .. 31 Mar y+1
  const out = [];
  for (let t = isoToMs(`${y}-12-01`); t <= isoToMs(`${y + 1}-03-31`); t += DAY_MS) out.push(msToIso(t));
  return out;
}
function winterWeeks(y) { // Mon-Sun weeks fully inside the window: arrays of 7 dates
  const days = winterDays(y), set = new Set(days), weeks = [];
  for (const d of days) {
    const t = isoToMs(d);
    if (new Date(t).getUTCDay() !== 1) continue;
    const wk = Array.from({ length: 7 }, (_, k) => msToIso(t + k * DAY_MS));
    if (wk.every((x) => set.has(x))) weeks.push(wk);
  }
  return weeks;
}

const results = [];
for (const pc of pairCells) {
  const rd = cellData.get(pc.r.id), cd = cellData.get(pc.c.id);
  if (rd.error || cd.error) { results.push({ pair: pc.name, dropped: true, why: rd.error || cd.error }); console.error(`DROP ${pc.name}`); continue; }
  const R = readCsv(pc.r.id), C = readCsv(pc.c.id);
  const droppedWinters = [], winters = [];
  for (let y = FIRST; y <= LAST; y++) {
    const days = winterDays(y);
    const miss = (M) => days.filter((d) => !Number.isFinite(M.get(d))).length;
    if (miss(R) > 0.1 * days.length || miss(C) > 0.1 * days.length) { droppedWinters.push(`${y}/${String(y + 1).slice(2)}`); continue; }
    const tot = (M) => sum(days.map((d) => M.get(d)).filter(Number.isFinite));
    const weeks = [];
    for (const wk of winterWeeks(y)) {
      const rv = wk.map((d) => R.get(d)), cv = wk.map((d) => C.get(d));
      if (rv.every(Number.isFinite) && cv.every(Number.isFinite)) weeks.push({ r: sum(rv), c: sum(cv) });
    }
    winters.push({ y, r: tot(R), c: tot(C), weeks });
  }
  const train = winters.filter((w) => w.y <= TRAIN_END), test = winters.filter((w) => w.y > TRAIN_END);
  const A = { n: winters.length, pearson: pearson(winters.map((w) => w.r), winters.map((w) => w.c)), spearman: spearman(winters.map((w) => w.r), winters.map((w) => w.c)) };
  const allWeeks = winters.flatMap((w) => w.weeks);
  const B = { n: allWeeks.length, pearson: pearson(allWeeks.map((w) => w.r), allWeeks.map((w) => w.c)) };
  // C
  const mR = median(train.map((w) => w.r)), mC = median(train.map((w) => w.c));
  const Etr = train.map((w) => Math.max(mR - w.r, 0));
  const bC = fitB(Etr, train.map((w) => Math.max(mC - w.c, 0)));
  const bCown = fitB(Etr, Etr);
  const gC = test.map((w) => [{ E: Math.max(mR - w.r, 0), X: Math.max(mC - w.c, 0) }]);
  const gCown = test.map((w) => [{ E: Math.max(mR - w.r, 0), X: Math.max(mR - w.r, 0) }]);
  // D
  const trW = train.flatMap((w) => w.weeks);
  const qR = quantile(sortedCopy(trW.map((w) => w.r)), 0.8), qC = quantile(sortedCopy(trW.map((w) => w.c)), 0.8);
  const Dtr = trW.map((w) => Math.max(w.c - qC, 0));
  const bD = fitB(Dtr, trW.map((w) => Math.max(w.r - qR, 0)));
  const bDown = fitB(Dtr, Dtr);
  const gD = test.map((w) => w.weeks.map((k) => ({ E: Math.max(k.c - qC, 0), X: Math.max(k.r - qR, 0) })));
  const gDown = test.map((w) => w.weeks.map((k) => ({ E: Math.max(k.c - qC, 0), X: Math.max(k.c - qC, 0) })));
  const rng = mulberry32(SEED);
  const C_ = { cross: heWithInterval(gC, bC, rng), own: heWithInterval(gCown, bCown, rng), medianResort: mR, medianCity: mC, trainWinters: train.length, testWinters: test.length };
  const D_ = { cross: heWithInterval(gD, bD, rng), own: heWithInterval(gDown, bDown, rng), p80Resort: qR, p80City: qC, trainWeeks: trW.length, testWeeks: gD.reduce((s, g) => s + g.length, 0) };
  const meanSnow = { resort: mean(winters.map((w) => w.r)), city: mean(winters.map((w) => w.c)) };
  results.push({ pair: pc.name, dropped: false, resortCell: pc.r.id, cityCell: pc.c.id, droppedWinters, A, B, C: C_, D: D_, meanWinterSnowCm: meanSnow });
}

// ---------- pooled ----------
const ok = results.filter((r) => !r.dropped);
const med = (f) => { const v = ok.map(f).filter(Number.isFinite); return v.length ? median(v) : null; };
const pooled = {
  pairsUsed: ok.length, pairsDropped: results.length - ok.length,
  medianA_pearson: med((r) => r.A.pearson), medianA_spearman: med((r) => r.A.spearman), medianB_pearson: med((r) => r.B.pearson),
  medianHE_C: med((r) => r.C.cross.he), medianHE_C_own: med((r) => r.C.own.he),
  medianHE_D: med((r) => r.D.cross.he), medianHE_D_own: med((r) => r.D.own.he),
  pairsHE_C_ge_0_5: ok.filter((r) => r.C.cross.he >= 0.5).length,
  pairsHE_D_ge_0_5: ok.filter((r) => r.D.cross.he >= 0.5).length,
};
pooled.markOneContractServesBothSides = pooled.medianHE_C !== null && pooled.medianHE_D !== null && pooled.medianHE_C >= 0.5 && pooled.medianHE_D >= 0.5;
const rulesSha = createHash('sha256').update(readFileSync(join(OUT, 'RULES.md'))).digest('hex');
writeFileSync(join(OUT, 'results.json'), JSON.stringify({ label: 'measured, past weather, NASA POWER grid cells', rulesSha256: rulesSha, requests: source.stats, pooled, pairs: results }, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? null : v), 2));
console.log(JSON.stringify(pooled), JSON.stringify(source.stats));
