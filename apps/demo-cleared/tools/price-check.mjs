// Walk-forward price check across the marked cities, on the real engine. Writes the numbers the price-check page shows.
// node tools/price-check.mjs <tables dir> <out.json> [--pool N] [--start YYYY-MM-DD] [--end YYYY-MM-DD] [--recent-from YEAR] [--rows rows.csv]
// --rows also writes one line per forward contract (city, hazard, start, year, line, ask, chance, paid), to compare two runs.
// Book: one simple YES contract per city, hazard and start date (1st and 15th of each month), sold 30 days ahead at $10,000.
// Each year's line is the one nearest a 15% chance, and each year's price is the best simulated ask, both from weather known
// before that year's sale date. The same book with the test year left in the history shows how much that flatters a price.
import fs from 'node:fs';
import path from 'node:path';
import * as E from '../engine.js';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const [dir, out] = args;
const pool = flag('--pool') ? Number(flag('--pool')) : undefined;
const start = flag('--start');
const end = flag('--end');
const COLUMNS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'r1h', 'r3h', 'swing'];
const DAY = 86400000;
const SIZE = 10000;
const LEAD = 30;
const MIN_YEARS = 5;
const SHIFT = 21;
const DRAWS = 4000;
const NO_NOISE = () => 0.5;

const cities = JSON.parse(fs.readFileSync(new URL('../data/cities.json', import.meta.url)));

// The tables can be cut, to try a shorter or longer span of a longer source.
function load(id) {
  const t = JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`)));
  const from = start ? Math.max(0, Math.round((Date.parse(start) - Date.parse(t.start)) / DAY)) : 0;
  const to = end ? Math.min(t.n, Math.round((Date.parse(end) - Date.parse(t.start)) / DAY) + 1) : t.n;
  const cut = { ...t, start: new Date(Date.parse(t.start) + from * DAY).toISOString().slice(0, 10), n: to - from };
  for (const c of COLUMNS) cut[c] = t[c].slice(from, to);
  if (pool) cut.poolYears = pool;
  return cut;
}

const hits = (h, value, line) => (h.op === '>=' ? value >= line : value <= line);

// The line nearest a 15% chance from these windows, the rule the page uses. One pass per window, then a count per line.
function pickLine(city, h, windows) {
  const values = [];
  for (const w of windows) {
    const r = E.evalWindow(city, h, h.min, w, h.defaultWindowDays);
    if (r) values.push(r.value);
  }
  if (!values.length) return null;
  let best = null;
  for (let t = h.min; t <= h.max + 1e-9; t += h.step) {
    const line = Math.round(t * 1000) / 1000;
    const p = values.filter((v) => hits(h, v, line)).length / values.length;
    if (p < 0.05 || p > 0.6) continue;
    if (!best || Math.abs(p - 0.15) < Math.abs(best.p - 0.15)) best = { line, p };
  }
  return best;
}

function labelRange(t) {
  const first = Number(t.start.slice(0, 4));
  const last = E.idxToDate(t, t.n - 1).year;
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

const rows = []; // { city, hazard, year, paid, collected, hit, ask, chance, kind }
for (const c of cities) {
  if (c.data === false) continue;
  const t = load(c.id);
  const labels = labelRange(t);
  for (const h of E.HAZARDS) {
    const days = h.defaultWindowDays;
    for (let m = 1; m <= 12; m++) for (const d of [1, 15]) {
      const contract = { hazard: h.id, month: m, day: d, days };
      for (const Y of labels) {
        const si = E.dateToIdx(t, Y, m, d);
        if (si < 0 || si + days > t.n) continue;
        const sale = si - LEAD;
        // Weather known before the sale date, as the engine counts it.
        const earlier = labels.filter((y) => E.dateToIdx(t, y, m, d) + days <= sale);
        const used = pool ? earlier.slice(-pool) : earlier;
        if (used.length >= MIN_YEARS) {
          const windows = used.flatMap((y) => {
            const base = E.dateToIdx(t, y, m, d);
            return Array.from({ length: 2 * SHIFT + 1 }, (_, i) => base + i - SHIFT).filter((w) => w + days <= sale);
          });
          const best = pickLine(t, h, windows);
          if (best) {
            const c1 = { ...contract, threshold: best.line };
            const f = E.replayCoverForward(t, c1, { side: 'yes', lossPerEvent: SIZE, payoutPerEvent: SIZE, leadDays: LEAD, minYears: MIN_YEARS, years: [Y] });
            const r = f.rows[0];
            if (r) rows.push({ kind: 'forward', city: c.id, hazard: h.id, month: m, day: d, line: best.line, year: Y, paid: r.payout, collected: r.premium - r.fee, hit: r.hits, ask: r.price, chance: r.chance });
          }
        }
        // The same contract with the test year left in the history: what the old replay did.
        const all = labels.flatMap((y) => {
          const base = E.dateToIdx(t, y, m, d);
          return Array.from({ length: 2 * SHIFT + 1 }, (_, i) => base + i - SHIFT);
        });
        const inTable = pool ? null : pickLine(t, h, all);
        if (inTable) {
          const c2 = { ...contract, threshold: inTable.line };
          const fair = { ...E.fairValue(t, c2, new Date(Date.UTC(Y, m - 1, d) - LEAD * DAY).toISOString().slice(0, 10), null), leadDays: LEAD };
          const ask = E.bestQuotePrice(c2, fair, 'yes', SIZE, NO_NOISE);
          const hit = E.evalWindow(t, h, inTable.line, si, days);
          if (ask !== null && hit) rows.push({ kind: 'sameYears', city: c.id, hazard: h.id, year: Y, paid: hit.hit ? SIZE : 0, collected: ask * SIZE, hit: hit.hit ? 1 : 0, ask, chance: fair.p });
        }
      }
    }
  }
  process.stderr.write(`${c.id} `);
}
process.stderr.write('\n');

// Paid per $1 collected, with a range from resampling whole years: one bad year hits every city at once.
function summary(list, years) {
  const byYear = new Map(years.map((y) => [y, { paid: 0, collected: 0 }]));
  for (const r of list) {
    const b = byYear.get(r.year);
    b.paid += r.paid;
    b.collected += r.collected;
  }
  const blocks = [...byYear.values()].filter((b) => b.collected > 0);
  const sum = (bs, k) => bs.reduce((a, b) => a + b[k], 0);
  const lossRatio = sum(blocks, 'paid') / sum(blocks, 'collected');
  const rng = E.makeRng(20261103);
  const draws = [];
  for (let i = 0; i < DRAWS; i++) {
    const pick = blocks.map(() => blocks[Math.floor(rng() * blocks.length)]);
    const c = sum(pick, 'collected');
    if (c > 0) draws.push(sum(pick, 'paid') / c);
  }
  draws.sort((a, b) => a - b);
  const low = draws[Math.floor(0.025 * draws.length)];
  const high = draws[Math.floor(0.975 * draws.length)];
  const mean = (k) => list.reduce((a, r) => a + r[k], 0) / list.length;
  return {
    contracts: list.length,
    lossRatio: Number(lossRatio.toFixed(3)), low: Number(low.toFixed(3)), high: Number(high.toFixed(3)),
    verdict: low > 1 ? 'lost' : high < 1 ? 'kept' : 'close',
    hitRate: Number(mean('hit').toFixed(3)), chancePriced: Number(mean('chance').toFixed(3)), meanAsk: Number(mean('ask').toFixed(3)),
  };
}

const forward = rows.filter((r) => r.kind === 'forward');
const sameYears = rows.filter((r) => r.kind === 'sameYears');
const years = [...new Set(forward.map((r) => r.year))].sort((a, b) => a - b);
const group = (key, ids) => ids.map((id) => ({ [key]: id, ...summary(forward.filter((r) => r[key] === id), years) }));
const byYear = years.map((year) => {
  const list = forward.filter((r) => r.year === year);
  const paid = list.reduce((a, r) => a + r.paid, 0);
  const collected = list.reduce((a, r) => a + r.collected, 0);
  return { year, contracts: list.length, lossRatio: Number((paid / collected).toFixed(3)) };
});
const inYears = sameYears.filter((r) => years.includes(r.year));
const result = {
  simulated: true,
  note: 'Written by tools/price-check.mjs. Simple YES contracts, line nearest a 15% chance, 30 days ahead, $10,000, best simulated ask, fee left out.',
  firstYear: years[0], lastYear: years[years.length - 1], cities: new Set(forward.map((r) => r.city)).size,
  overall: summary(forward, years),
  sameYearsLossRatio: inYears.length ? summary(inYears, years).lossRatio : null,
  byYear,
  byHazard: group('hazard', E.HAZARDS.map((h) => h.id).filter((id) => forward.some((r) => r.hazard === id))).sort((a, b) => b.lossRatio - a.lossRatio),
  byCity: group('city', [...new Set(forward.map((r) => r.city))]).sort((a, b) => b.lossRatio - a.lossRatio),
};
// --recent-from YEAR adds the later years on their own, to compare a long table with a short one on the same years.
const recentFrom = flag('--recent-from') ? Number(flag('--recent-from')) : null;
if (recentFrom) {
  const list = forward.filter((r) => r.year >= recentFrom);
  const recentYears = years.filter((y) => y >= recentFrom);
  result.recent = {
    from: recentFrom,
    overall: summary(list, recentYears),
    byHazard: E.HAZARDS.map((h) => h.id).filter((id) => list.some((r) => r.hazard === id))
      .map((hazard) => ({ hazard, ...summary(list.filter((r) => r.hazard === hazard), recentYears) })),
  };
}
fs.writeFileSync(out, `${JSON.stringify(result, null, 1)}\n`);
if (flag('--rows')) {
  const head = 'city,hazard,month,day,year,line,ask,chance,paid,collected';
  const lines = forward.map((r) => [r.city, r.hazard, r.month, r.day, r.year, r.line, r.ask, r.chance, r.paid, r.collected].join(','));
  fs.writeFileSync(flag('--rows'), `${head}\n${lines.join('\n')}\n`);
}
console.log(JSON.stringify({ ...result, byCity: undefined, byYear: undefined, byHazard: result.byHazard.map((h) => `${h.hazard} ${h.lossRatio} (${h.low}-${h.high}) ${h.verdict} n=${h.contracts}`) }, null, 0));
