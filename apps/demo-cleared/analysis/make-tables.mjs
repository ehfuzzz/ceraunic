// Prints the report's tables from results/. Run: node make-tables.mjs
import { readFileSync } from 'node:fs';
const rd = (f) => JSON.parse(readFileSync(new URL(`results/${f}`, import.meta.url)));
const a = [...rd('mm-main.json'), ...rd('mm-extra.json'), ...rd('mm-extra2.json')];
const I = rd('instalments.json');
const get = (b, s, v, L, m) => a.find((x) => x.book === b && x.stress === s && x.variant === v && x.L === L && x.mode === m);
const pc = (v) => (100 * v).toFixed(v < 0.1 ? 2 : 1);
const NAMES = { 'one-city': 'One city, mixed hazards', five: '5 cities', all16: 'All 16 cities', 'one-city-one-hazard': 'One city, one hazard', 'five-small': '5 cities, 13 contracts', 'wet-three-cities': '3 cities, rain types only', 'wet-five-cities': '5 cities, rain types only' };
let o = '### TABLE main\n| Book | Leverage | Wiped in 14 days | Wiped in 90 days | 14-day shortfall: mean / 95th / worst | 90-day shortfall: mean (interval) / 95th / worst |\n|---|---|---|---|---|---|\n';
for (const b of ['one-city', 'five', 'all16', 'one-city-one-hazard', 'five-small', 'wet-three-cities']) for (const L of [1, 1.25, 1.5, 2, 3, 5]) {
  const x = get(b, 'base', 'real', L, 'none');
  o += `| ${NAMES[b]} | ${L}x | ${pc(x.w14)}% (${x.w14ci.map(pc).join(' to ')}) | ${pc(x.w90)}% (${x.w90ci.map(pc).join(' to ')}) | $${x.s14m.toFixed(3)} / $${x.s14p95.toFixed(2)} / $${x.s14max.toFixed(1)} | $${x.s90m.toFixed(3)} (${x.s90ci.map((v) => v.toFixed(3)).join(' to ')}) / $${x.s90p95.toFixed(2)} / $${x.s90max.toFixed(1)} |\n`;
}
o += '\n### TABLE stress\n| Book | Leverage | Climate path: 90-day wipe, mean shortfall | Forecast stress + bad flow, moderate: 14-day wipe, 90-day wipe, mean / 95th / worst | Same, severe: 90-day wipe, mean |\n|---|---|---|---|---|\n';
for (const b of ['one-city', 'five', 'all16', 'one-city-one-hazard', 'five-small', 'wet-three-cities', 'wet-five-cities']) for (const L of [1.5, 2, 3, 5]) {
  const x = get(b, 'base', 'real', L, 'none'), y = get(b, 'moderate', 'adverse', L, 'none'), z = get(b, 'severe', 'adverse', L, 'none');
  o += `| ${NAMES[b]} | ${L}x | ${pc(x.w90)}%, $${x.s90m.toFixed(3)} | ${pc(y.w14)}%, ${pc(y.w90)}%, $${y.s90m.toFixed(3)} / $${y.s90p95.toFixed(2)} / $${y.s90max.toFixed(1)} | ${z ? `${pc(z.w90)}%, $${z.s90m.toFixed(3)}` : 'not run'} |\n`;
}
o += '\n### TABLE ramp\n| Book | Leverage | No ramp | Ramp N=0 | N=2 | N=7 | N=14 | Engine marginRamp as is |\n|---|---|---|---|---|---|---|---|\n';
for (const b of ['one-city', 'five', 'one-city-one-hazard', 'five-small', 'wet-three-cities']) for (const L of [2, 3, 5]) {
  const c = (m) => { const x = get(b, 'moderate', 'adverse', L, m); return `$${x.s14m.toFixed(3)} / $${x.s90m.toFixed(3)}`; };
  o += `| ${NAMES[b]} | ${L}x | ${c('none')} | ${c('N0-walks')} | ${c('N2-walks')} | ${c('N7-walks')} | ${c('N14-walks')} | ${c('engine-walks')} |\n`;
}
o += '\n### TABLE realmargin\n| Headline leverage | No ramp | N=0 | N=2 | N=7 | N=14 | Engine marginRamp |\n|---|---|---|---|---|---|---|\n';
for (const L of [1.25, 1.5, 2, 3, 5]) {
  const c = (m) => { const r = get('five', 'base', 'real', L, m).rw; return `${(100 * r).toFixed(0)}% = ${(1 / r).toFixed(2)}x`; };
  o += `| ${L}x | ${c('none')} | ${c('N0-pays')} | ${c('N2-pays')} | ${c('N7-pays')} | ${c('N14-pays')} | ${c('engine-walks')} |\n`;
}
o += '\n### TABLE corr\n| Book | Leverage | Real weather: 90-day wipe, mean shortfall | Same contracts, weather shuffled between years | Priced from 2015-2019, tested 2020-2025 | Spread of 1 cent |\n|---|---|---|---|---|---|\n';
for (const b of ['one-city', 'five', 'all16']) for (const L of [3, 5]) {
  const c = (v) => { const x = get(b, 'base', v, L, 'none'); return `${pc(x.w90)}%, $${x.s90m.toFixed(3)}`; };
  o += `| ${NAMES[b]} | ${L}x | ${c('real')} | ${c('indep')} | ${c('forward')} | ${c('tight')} |\n`;
}
const DL = (D) => (D === 'inside' ? 'Halfway through the window' : `${D} days before`);
const SN = { 'priceAt only': 'priceAt only', moderate: 'Moderate forecast stress', severe: 'Severe forecast stress', 'moderate + seasonal': 'Moderate + small seasonal skill', 'knows outcome at last payment': 'Ceiling: customer knows the outcome at the last payment' };
o += '\n### TABLE plans\n| Last payment | Case | Maker loss per $100 payout (interval) | Share of premium | Contracts that walk | Unpaid premium, per $100 payout | Worst year |\n|---|---|---|---|---|---|---|\n';
for (const D of [30, 15, 7, 'inside']) for (const s of Object.keys(SN)) {
  const r = I.plans.find((x) => x.T === 90 && x.D === D && x.stress === s && x.rule === 'hedger');
  o += `| ${DL(D)} | ${SN[s]} | $${r.opt.toFixed(2)} (${r.ci.map((v) => v.toFixed(2)).join(' to ')}) | ${r.pctPrem.toFixed(1)}% | ${(100 * r.walk).toFixed(0)}% | $${r.unpaid.toFixed(2)} | $${r.worstYear.toFixed(2)} |\n`;
}
o += '\n### TABLE deposit\n| Last payment | Case | 10% | 25% | 40% | 50% | 60% | 75% |\n|---|---|---|---|---|---|---|---|\n';
for (const D of [30, 15, 7]) for (const s of ['moderate', 'severe', 'moderate + seasonal']) {
  o += `| ${DL(D)} | ${SN[s]} | ${[0.1, 0.25, 0.4, 0.5, 0.6, 0.75].map((d) => { const r = I.deposit.find((x) => x.D === D && x.stress === s && x.dep === d); return `$${r.opt.toFixed(2)} (${r.pctPrem.toFixed(1)}%)`; }).join(' | ')} |\n`;
}
o += '\n### TABLE bylen\n| Contract group | Last payment | priceAt only | Moderate | Severe | Contracts |\n|---|---|---|---|---|---|\n';
for (const g of ['7-day window', '30-day window', '90-day window', 'p under 15%', 'p 15% or more']) for (const D of [15, 7, 'inside']) {
  const c = (s) => { const r = I.byLen.find((x) => x.group === g && x.D === D && x.stress === s); return `$${r.opt.toFixed(2)} (${r.ci.map((v) => v.toFixed(2)).join(' to ')})`; };
  o += `| ${g} | ${DL(D)} | ${c('priceAt only')} | ${c('moderate')} | ${c('severe')} | ${I.byLen.find((x) => x.group === g && x.D === D).n} |\n`;
}
const R = rd('rfq-score.json');
o += `\n### TABLE rfq\n| Maker | Answered at all | Proposed score (2 s, 3 cents, $10k) | On hard requests | Tier reached |\n|---|---|---|---|---|\n`;
const tier = (s, h) => (s >= .9 && h >= .45 ? '3' : s >= .7 && h >= .35 ? '2' : s >= .5 && h >= .25 ? '1' : '0');
for (const x of R.rows) o += `| ${x.name} | ${(100 * x.answered).toFixed(0)}% | ${(100 * x.score).toFixed(0)}% | ${(100 * x.scary).toFixed(0)}% | ${tier(x.score, x.scary)} |\n`;
o += `\nrequests ${R.n}, near ${R.nNear}, hard ${R.nScary}, gaps ${R.gapPct.map((v) => v.toFixed(3))}, C lane ${R.makerCInLane.score} n ${R.makerCInLane.n}\n`;
const dep = I.deposit.filter((r) => r.D === 15 && r.dep === 0.4);
o += `\ndep40 D15: ${dep.map((r) => `${r.stress} ${r.opt.toFixed(2)} ci ${r.ci?.map((v) => v.toFixed(2))} wy ${r.worstYear?.toFixed(2)} walk ${(100 * r.walk).toFixed(0)} unp ${r.unpaid?.toFixed(2)} prem ${r.prem?.toFixed(1)}`).join(' ; ')}\n`;
console.log(o);
