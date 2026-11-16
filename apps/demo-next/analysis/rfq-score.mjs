// Tests quality measures for a direct-quote market against honest and gaming makers. Quotes from the engine's made-up makers.
// Run: node rfq-score.mjs <instances.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { quoteRFQ, makeRng } from '../engine.js';
import { forecastDraw, STRESS, skill } from './forecast-proxy.mjs';
const [path, outPath] = process.argv.slice(2);
const all = JSON.parse(readFileSync(path));
const rng = makeRng(5);
const SIZES = [1000, 5000, 10000, 25000, 50000, 100000];
const pick = (a) => a[Math.floor(rng() * a.length)];
// A request: contract, lead, size, side. Near = window inside forecast reach.
function request() {
  const x = pick(all), lead = pick([3, 7, 10, 14, 21, 30, 45, 60, 90]), size = pick(SIZES), side = rng() < 0.8 ? 'yes' : 'no';
  const f = lead <= 15 ? forecastDraw(x.p0, x.out, skill(STRESS.moderate, lead, x.d), rng()) : x.p0;
  return { x, lead, size, side, f, near: lead <= 15, scary: f >= 2 * x.p0 && f > 0.2 };
}
const honest = (q, side) => (q.declined ? null : { ms: q.responseMs, px: side === 'yes' ? q.ask : q.bid, maxSize: q.maxSize });
const GAMERS = {
  'Wide, always answers': (r, best, fairQ) => ({ ms: 100, px: r.side === 'yes' ? Math.min(.99, r.f + .15) : Math.max(.01, r.f - .15), maxSize: 100000 }),
  'Tight but $100 size': (r, best) => ({ ms: 100, px: best, maxSize: 100 }),
  'Only safe requests': (r, best) => (r.near || r.size > 10000 ? null : { ms: 150, px: best, maxSize: 100000 }),
  'Quits when weather turns': (r, best) => (r.scary ? null : { ms: 150, px: best + (r.side === 'yes' ? 0.01 : -0.01), maxSize: 100000 }),
  'Slow on purpose (30 s)': (r, best) => ({ ms: 30000, px: best, maxSize: 100000 }),
};
const reqs = [];
for (let i = 0; i < 20000; i++) {
  const r = request();
  const fair = { p: r.f, n: 150, leadDays: r.lead };
  const contract = { hazard: r.x.h, threshold: r.x.t, days: r.x.d };
  r.q = quoteRFQ(contract, fair, { size: r.size, side: r.side }, Math.floor(rng() * 1e9));
  const px = r.q.filter((q) => !q.declined && q.maxSize >= Math.min(r.size, 25000)).map((q) => (r.side === 'yes' ? q.ask : q.bid));
  r.best = px.length ? (r.side === 'yes' ? Math.min(...px) : Math.max(...px)) : r.f;
  reqs.push(r);
}
const answers = (name, r) => {
  if (GAMERS[name]) return GAMERS[name](r, r.best);
  return honest(r.q.find((q) => q.mm === name), r.side);
};
const names = ['Maker A', 'Maker B', 'Maker C', 'Maker D', ...Object.keys(GAMERS)];
const good = (a, r, { T, X, S }) => a && a.ms <= T && a.maxSize >= Math.min(r.size, S) && Math.abs(a.px - r.best) <= X;
const score = (name, list, cfg) => { let g = 0; for (const r of list) if (good(answers(name, r), r, cfg)) g++; return g / list.length; };
const anyAnswer = (name, list) => list.filter((r) => answers(name, r)).length / list.length;
const near = reqs.filter((r) => r.near), scary = reqs.filter((r) => r.scary);
const out = { n: reqs.length, nNear: near.length, nScary: scary.length, rows: [], grid: [] };
const main = { T: 2000, X: 0.03, S: 10000 };
for (const nm of names) out.rows.push({ name: nm, answered: anyAnswer(nm, reqs), score: score(nm, reqs, main), near: score(nm, near, main), scary: score(nm, scary, main), medGap: (() => { const g = reqs.map((r) => answers(nm, r)).map((a, i) => a ? Math.abs(a.px - reqs[i].best) : null).filter((v) => v !== null).sort((a, b) => a - b); return g[Math.floor(g.length / 2)]; })() });
for (const T of [1000, 2000, 5000]) for (const X of [0.02, 0.03, 0.05]) for (const S of [5000, 10000, 25000]) {
  const cfg = { T, X, S };
  out.grid.push({ T, X, S, scores: Object.fromEntries(names.map((nm) => [nm, score(nm, reqs, cfg)])) });
}
const gaps = reqs.flatMap((r) => r.q.filter((q) => !q.declined).map((q) => Math.abs((r.side === 'yes' ? q.ask : q.bid) - r.best))).sort((a, b) => a - b);
out.gapPct = [.5, .75, .9].map((p) => gaps[Math.floor(p * gaps.length)]);
const lane = reqs.filter((r) => ['burst1h', 'burst3h', 'rain', 'monsoon'].includes(r.x.h));
out.makerCInLane = { n: lane.length, score: score('Maker C', lane, main) };
writeFileSync(outPath, JSON.stringify(out));
console.log('C lane', out.makerCInLane);
for (const r of out.rows) console.log(r.name.padEnd(26), 'answered', (100 * r.answered).toFixed(0), 'score', (100 * r.score).toFixed(0), 'near', (100 * r.near).toFixed(0), 'scary', (100 * r.scary).toFixed(0), 'medgap', r.medGap?.toFixed(3));
console.log('gaps', out.gapPct, out.n, out.nNear, out.nScary);
for (const g of out.grid.filter((g) => g.S === 10000)) console.log(g.T, g.X, g.S, Object.entries(g.scores).slice(0, 4).map(([k, v]) => (100 * v).toFixed(0)).join(' '));
