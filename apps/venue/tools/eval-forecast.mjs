// Simulated evidence for the forecast method -> data/forecast/eval.json and a printed table. No network.
// node tools/eval-forecast.mjs      (needs the full-history run files: python3 -I tools/export-forecast-runs.py full)
//
// Out-of-sample only: a contract sold on a simulated date in 2025 is priced with the 2025 model set (fitted on
// windows that ended before 2024-12-18), one sold in 2026 with the 2026 set (before 2025-12-18). This is exactly
// what src/forecast.js serves; every chance here comes from its `detail` call.
// Contracts: all forecast places; windows of 1, 3 and 7 days ending by the last table day; leads 1, 2, 3, 5, 7, 10;
// lines near a 5%, 15% and 40% past-weather chance.
// Skill: Brier score (mean squared error of the chance; lower is better) of the past-weather chance, each product's
// model and the served chance. Intervals: 95%, resampling calendar months of the window start, 1,000 draws.
// Money (15% line, YES side, $100 of payout, empty vault book, venue's own housePrice, tier B):
//   replay 1  house prices from past weather; the buyer takes when the served forecast chance > ask x (1 + fee)
//   replay 2  house prices from the served forecast chance, with the forecast margin part (half the gap between the
//             two products, or a flat 0.02 when only one priced the contract); the buyer takes when the
//             past-weather chance > ask x (1 + fee)
//   loss ratio = paid out / collected (the ask; the fee is not counted as collected).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadData } from '../src/catalogue.js';
import { housePrice, FEE } from '../src/pricing.js';
import { addDays } from '../src/util.js';
import { makeForecast, runFiles, loadModels, METHOD, CHANCE_MIN, CHANCE_MAX } from '../src/forecast.js';
import { testWindows, memoryMb, FULL_RUNS_DIR, OUT_DIR, LAPGOV, READING_IDS, LEADS } from './forecast-rows.mjs';

const FIRST_SALE = '2025-01-01';
const DRAWS = 1000;
const SIZE_CENTS = 10000; // $100 of payout, the venue's indicative size
const SIZE_REF_CENTS = 500000; // 2% of the 250,000 seed vault: the per-contract limit a fresh venue measures size against
const MONEY_TARGET = 15;

if (fs.existsSync(LAPGOV)) execFileSync(LAPGOV, { stdio: 'inherit' });

const { cities, tables } = loadData();
const places = cities.filter((c) => c.forecast === true).map((c) => c.id);
const anyTable = tables.get(places[0]);
const lastDate = addDays(anyTable.start, anyTable.n - 1);
const models = loadModels();
if (!models) throw new Error('data/forecast/models.json is missing; run tools/fit-forecast.mjs');

// Per cell and month, sums of:
const S = ['nServed', 'sePastServed', 'seServed', 'nNBE', 'sePastNBE', 'seNBE', 'nMEX', 'sePastMEX', 'seMEX', 'nNotServed',
  'r1Offered', 'r1Taken', 'r1Collected', 'r1Paid', 'r2Offered', 'r2Taken', 'r2Collected', 'r2Paid'];
const I = Object.fromEntries(S.map((name, i) => [name, i]));
const cells = new Map(); // `${reading}|${lead}` -> Map(month -> sums)
const months = new Set();
function add(readingId, lead, month, values) {
  months.add(month);
  for (const key of [`${readingId}|${lead}`, `ALL|${lead}`, `${readingId}|ALL`, 'ALL|ALL']) {
    if (!cells.has(key)) cells.set(key, new Map());
    const byMonth = cells.get(key);
    if (!byMonth.has(month)) byMonth.set(month, new Float64Array(S.length));
    const sums = byMonth.get(month);
    for (const [name, v] of values) sums[I[name]] += v;
  }
}

const clip = (p) => Math.max(CHANCE_MIN, Math.min(CHANCE_MAX, p));
const round4 = (x) => Math.round(x * 1e4) / 1e4;
const sq = (x) => x * x;
const readRuns = runFiles(FULL_RUNS_DIR);

for (const placeId of places) {
  const table = tables.get(placeId);
  const runs = readRuns(placeId);
  if (!runs) throw new Error(`${placeId}: no full-history run file in ${FULL_RUNS_DIR}`);
  const fc = makeForecast({ places: [placeId], tables, runs: () => runs, models });
  for (const w of testWindows(table, FIRST_SALE, lastDate)) {
    const month = w.start.slice(0, 7);
    for (const lead of LEADS) {
      const simDate = addDays(w.start, -lead);
      if (simDate < FIRST_SALE) continue;
      for (const l of w.lines) {
        const d = fc.detail({ placeId, readingId: w.readingId, line: l.line, start: w.start, days: w.days, simDate });
        if (!d) { add(w.readingId, lead, month, [['nNotServed', 1]]); continue; }
        const past = d.pastChance;
        const served = d.served.chance;
        const values = [['nServed', 1], ['sePastServed', sq(past - l.hit)], ['seServed', sq(served - l.hit)]];
        if (d.chances.NBE !== undefined) values.push(['nNBE', 1], ['sePastNBE', sq(past - l.hit)], ['seNBE', sq(clip(d.chances.NBE) - l.hit)]);
        if (d.chances.MEX !== undefined) values.push(['nMEX', 1], ['sePastMEX', sq(past - l.hit)], ['seMEX', sq(clip(d.chances.MEX) - l.hit)]);
        if (l.target === MONEY_TARGET) {
          const common = { years: d.years, days: w.days, leadDays: lead, tier: 'B', side: 'yes', sizeCents: SIZE_CENTS, sizeRefCents: SIZE_REF_CENTS, lean: 0 };
          const q1 = housePrice({ ...common, chance: past, disagree: null });
          if (q1.quotable) {
            values.push(['r1Offered', 1]);
            if (served > q1.price * (1 + FEE)) values.push(['r1Taken', 1], ['r1Collected', q1.price], ['r1Paid', l.hit]);
          }
          const q2 = housePrice({ ...common, chance: round4(served), disagree: round4(d.served.disagree), products: d.served.sources.length, method: METHOD });
          if (q2.quotable) {
            values.push(['r2Offered', 1]);
            if (past > q2.price * (1 + FEE)) values.push(['r2Taken', 1], ['r2Collected', q2.price], ['r2Paid', l.hit]);
          }
        }
        add(w.readingId, lead, month, values);
      }
    }
  }
  console.log(`${placeId}: done, ${memoryMb()} MB`);
}

// ---------- statistics ----------

const RATIOS = {
  brierPast: ['sePastServed', 'nServed'], brierServed: ['seServed', 'nServed'],
  brierNBE: ['seNBE', 'nNBE'], brierPastOnNBERows: ['sePastNBE', 'nNBE'],
  brierMEX: ['seMEX', 'nMEX'], brierPastOnMEXRows: ['sePastMEX', 'nMEX'],
  lossRatio1: ['r1Paid', 'r1Collected'], lossRatio2: ['r2Paid', 'r2Collected'],
};
const monthList = [...months].sort();
function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = rng(20261111);
const draws = Array.from({ length: DRAWS }, () => monthList.map(() => monthList[Math.floor(random() * monthList.length)]));
const r5 = (x) => (x === null ? null : Math.round(x * 1e5) / 1e5);

function stats(byMonth) {
  const total = (pick) => {
    const sums = new Float64Array(S.length);
    for (const m of pick) {
      const row = byMonth.get(m);
      if (row) for (let i = 0; i < S.length; i++) sums[i] += row[i];
    }
    return sums;
  };
  const value = (sums, [num, den]) => (sums[I[den]] > 0 ? sums[I[num]] / sums[I[den]] : null);
  const diff = (sums) => (sums[I.nServed] > 0 ? (sums[I.seServed] - sums[I.sePastServed]) / sums[I.nServed] : null);
  const all = total(monthList);
  const boot = draws.map((pick) => total(pick));
  const interval = (fn) => {
    const xs = boot.map(fn).filter((x) => x !== null).sort((a, b) => a - b);
    return xs.length < DRAWS / 2 ? null : [r5(xs[Math.floor(0.025 * xs.length)]), r5(xs[Math.min(xs.length - 1, Math.floor(0.975 * xs.length))])];
  };
  const out = { counts: Object.fromEntries(S.filter((s) => /^n|Offered|Taken/.test(s)).map((s) => [s, all[I[s]]])) };
  for (const [name, pair] of Object.entries(RATIOS)) out[name] = { value: r5(value(all, pair)), interval: interval((sums) => value(sums, pair)) };
  out.servedMinusPast = { value: r5(diff(all)), interval: interval(diff) };
  return out;
}

const result = {
  note: 'SIMULATED. No real maker, buyer or trade. Out-of-sample scores of the forecast method (src/forecast.js); see tools/eval-forecast.mjs for the rules.',
  method: METHOD,
  period: { firstSaleDate: FIRST_SALE, lastWindowEnd: lastDate, months: monthList.length },
  places: places.length,
  money: { line: 'near a 15% past-weather chance', side: 'yes', sizeDollars: SIZE_CENTS / 100, fee: FEE, tier: 'B' },
  intervals: `95%, resampling ${monthList.length} calendar months, ${DRAWS} draws`,
  cells: [],
};
for (const readingId of [...READING_IDS, 'ALL']) {
  for (const lead of [...LEADS, 'ALL']) {
    const byMonth = cells.get(`${readingId}|${lead}`);
    if (byMonth) result.cells.push({ reading: readingId, lead, ...stats(byMonth) });
  }
}
fs.writeFileSync(`${OUT_DIR}eval.json`, `${JSON.stringify(result, null, 1)}\n`);

// ---------- printed tables ----------

const f4 = (s) => (s?.value === null || s === undefined ? '-' : `${s.value.toFixed(4)}${s.interval ? ` (${s.interval[0].toFixed(4)} to ${s.interval[1].toFixed(4)})` : ''}`);
const pct = (s) => (s?.value === null || s === undefined ? '-' : `${Math.round(s.value * 100)}%${s.interval ? ` (${Math.round(s.interval[0] * 100)} to ${Math.round(s.interval[1] * 100)})` : ''}`);
console.log('\nBrier score, lower is better (95% interval). "past" = past-weather chance on the same rows.');
console.log('| reading | lead | served rows | not served | past | served | served minus past | NBE rows | NBE | past on NBE rows | MEX rows | MEX | past on MEX rows |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const c of result.cells) {
  console.log(`| ${c.reading} | ${c.lead} | ${c.counts.nServed} | ${c.counts.nNotServed} | ${f4(c.brierPast)} | ${f4(c.brierServed)} | ${f4(c.servedMinusPast)} | ${c.counts.nNBE} | ${f4(c.brierNBE)} | ${f4(c.brierPastOnNBERows)} | ${c.counts.nMEX} | ${f4(c.brierMEX)} | ${f4(c.brierPastOnMEXRows)} |`);
}
console.log('\nMoney replays, 15% line, YES side. Loss ratio = paid out / collected (95% interval). Over 100% = the house lost.');
console.log('| reading | lead | 1: offered | 1: taken | 1: loss ratio (house on past weather, forecast buyer) | 2: offered | 2: taken | 2: loss ratio (house on forecast, past-weather buyer) |');
console.log('|---|---|---|---|---|---|---|---|');
for (const c of result.cells) {
  console.log(`| ${c.reading} | ${c.lead} | ${c.counts.r1Offered} | ${c.counts.r1Taken} | ${pct(c.lossRatio1)} | ${c.counts.r2Offered} | ${c.counts.r2Taken} | ${pct(c.lossRatio2)} |`);
}
console.log(`\nwrote ${OUT_DIR}eval.json, peak ${memoryMb()} MB`);
