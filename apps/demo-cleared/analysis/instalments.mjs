// Value of a customer's walk-away option on an instalment plan. Simulation on simulated prices.
// Run: node instalments.mjs <instances.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { makeRng } from '../engine.js';
import { forecastDraw, normCdf, gauss, STRESS, skill, bootCI } from './forecast-proxy.mjs';
const [path, outPath] = process.argv.slice(2);
const all = JSON.parse(readFileSync(path));
const rng = makeRng(77);
const zc = new Map();
for (const x of all) {
  const k = `${x.c}|${x.week}`;
  if (!zc.has(k)) zc.set(k, gauss(rng));
  x.u = normCdf(Math.sqrt(0.7) * zc.get(k) + Math.sqrt(0.3) * gauss(rng));
}
const value = (x, st, lead, last) => {
  if (lead < 0) { const k = -lead; if (k >= x.end) return x.out; return x.path[Math.min(k, x.path.length - 1)]; }
  if (st === 'bound') return last ? x.out : x.p0;
  if (!st) return x.p0;
  return forecastDraw(x.p0, x.out, skill(st, lead, x.d), x.u);
};
function planRow(x, { T, D, dep, st, rule, addOn }) {
  const lastLead = D === 'inside' ? -Math.floor(x.d / 2) : D;
  const half = Math.max(0.005, x.half + 0.0003 * (T - 30));
  const prem = Math.min(0.99, x.p0 + half + addOn);
  const leads = [];
  for (let l = lastLead; l < T - 10; l += 30) leads.unshift(l); // furthest first
  const m = leads.length, r = (1 - dep) * prem / m;
  for (let j = 0; j < m; j++) {
    const rem = r * (m - j);
    const v = value(x, st, leads[j], j === m - 1);
    const reb = rule === 'hedger' ? Math.max(0.005, x.half + 0.0003 * (Math.max(leads[j], 0) - 30)) : 0; // rebuying costs today's spread
    if (rem > v + reb) {
      const gain = rem - x.out; // what the walk is worth, on the real outcome
      return { walk: 1, gain, unpaid: rem, released: x.out, prem, atJ: j, m, atLast: j === m - 1 ? 1 : 0, gross: rem - v + 0.02 };
    }
  }
  return { walk: 0, gain: 0, unpaid: 0, released: 0, prem, m, atLast: 0, gross: 0 };
}
const mean = (a) => { let s = 0; for (const v of a) s += v; return s / (a.length || 1); };
function evalPlan(list, cfg) {
  const byYear = {};
  let g = 0, wk = 0, unp = 0, rel = 0, pr = 0, lastW = 0, gross = 0, n = 0;
  for (const x of list) {
    const r = planRow(x, cfg);
    (byYear[x.y] ||= []).push(r.gain);
    g += r.gain; wk += r.walk; unp += r.unpaid; rel += r.released; pr += r.prem; lastW += r.atLast; gross += r.gross; n++;
  }
  const yearMeans = Object.entries(byYear).map(([y, a]) => [+y, mean(a)]);
  const ci = bootCI(byYear, (pool) => mean(pool.flat()), 300, rng);
  return { n, years: yearMeans.length, opt: 100 * g / n, ci: ci.map((v) => 100 * v), walk: wk / n, walkLast: lastW / n, unpaid: 100 * unp / n, released: 100 * rel / n, prem: 100 * pr / n, pctPrem: 100 * (g / n) / (pr / n), hedgedLoss: 100 * gross / n, worstYear: 100 * Math.max(...yearMeans.map((r) => r[1])) };
}
const stresses = { 'priceAt only': null, moderate: { ...STRESS.moderate, seasonal: 0 }, severe: { ...STRESS.severe, seasonal: 0 }, 'moderate + seasonal': STRESS.moderate, 'knows outcome at last payment': 'bound' };
const out = { plans: [], addOn: [], deposit: [], byLen: [], checks: {} };
const sample = all.filter((_, i) => i % 3 === 0);
out.deposit40bound = { D15: evalPlan(sample, { T: 90, D: 15, dep: 0.4, st: 'bound', rule: 'hedger', addOn: 0 }).opt, D7: evalPlan(sample, { T: 90, D: 7, dep: 0.4, st: 'bound', rule: 'hedger', addOn: 0 }).opt }; // every third contract: enough, and fast
for (const T of [90, 180]) for (const D of [30, 15, 7, 'inside']) for (const [sn, st] of Object.entries(stresses)) for (const rule of ['hedger', 'value']) {
  out.plans.push({ T, D, stress: sn, rule, dep: 0.25, ...evalPlan(sample, { T, D, dep: 0.25, st, rule, addOn: 0 }) });
}
for (const T of [90]) for (const D of [30, 15, 7]) for (const [sn, st] of Object.entries(stresses)) {
  for (const dep of [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1]) {
    if (dep === 1) { out.deposit.push({ T, D, stress: sn, dep, opt: 0, pctPrem: 0, walk: 0 }); continue; }
    out.deposit.push({ T, D, stress: sn, dep, ...evalPlan(sample, { T, D, dep, st, rule: 'hedger', addOn: 0 }) });
  }
  for (const a of [0, 0.0025, 0.005, 0.01, 0.015, 0.02, 0.03, 0.04, 0.05, 0.075, 0.1]) out.addOn.push({ T, D, stress: sn, a, ...evalPlan(sample, { T, D, dep: 0.25, st, rule: 'hedger', addOn: a }) });
}
const groups = { 'p under 15%': (x) => x.p0 < 0.15, 'p 15% or more': (x) => x.p0 >= 0.15, '7-day window': (x) => x.d === 7, '30-day window': (x) => x.d === 30, '90-day window': (x) => x.d === 90 };
for (const [g, f] of Object.entries(groups)) for (const D of [30, 15, 7, 'inside']) for (const [sn, st] of Object.entries(stresses)) {
  out.byLen.push({ group: g, T: 90, D, stress: sn, ...evalPlan(sample.filter(f), { T: 90, D, dep: 0.25, st, rule: 'hedger', addOn: 0 }) });
}
out.checks.randomDefault = (() => { let a = 0, b = 0; for (const x of sample) { const half = Math.max(0.005, x.half + 0.018), prem = x.p0 + half, r = 0.75 * prem / 3; for (const j of [0, 1, 2]) { a += r * (3 - j) - x.p0; b += r * (3 - j); } } return { netPerDefault: 100 * a / (3 * sample.length), unpaid: 100 * b / (3 * sample.length) }; })();
out.checks.calibration = { meanP0: mean(all.map((x) => x.p0)), hitRate: mean(all.map((x) => x.out)), meanHalf: mean(all.map((x) => x.half)), n: all.length };
const fwd = all.filter((x) => x.fw !== null);
out.checks.forward = { n: fwd.length, meanFw: mean(fwd.map((x) => x.fw)), hit: mean(fwd.map((x) => x.out)), byHazard: Object.fromEntries([...new Set(fwd.map((x) => x.h))].map((h) => { const a = fwd.filter((x) => x.h === h); return [h, [a.length, mean(a.map((x) => x.fw)), mean(a.map((x) => x.out))]]; })) };
writeFileSync(outPath, JSON.stringify(out));
const fmt = (r) => `${r.T} ${r.D} ${r.stress} ${r.rule || ''} opt ${r.opt.toFixed(2)} [${r.ci.map((v) => v.toFixed(2))}] ${r.pctPrem.toFixed(1)}%prem walk ${(100 * r.walk).toFixed(0)}% unpaid ${r.unpaid.toFixed(1)} rel ${r.released.toFixed(1)} n ${r.n}`;
out.plans.filter((r) => r.T === 90).forEach((r) => console.log(fmt(r)));
console.log(JSON.stringify(out.checks));
