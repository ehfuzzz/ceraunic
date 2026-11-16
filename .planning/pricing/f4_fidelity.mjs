// F4: real engine.js fairValue + quoteRFQ against the Python p, n, bid, ask. rng fixed at 0.5. Reads rows from a JSON made by f4_make.py
import fs from 'fs';
import * as E from '../../apps/demo/engine.js';
const [,, rowsFile, dataDir] = process.argv; const rows = JSON.parse(fs.readFileSync(rowsFile)); const cache = {}; const DAY = 86400000;
const FIELDS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'r1h', 'r3h', 'swing'];
let n = 0, maxdp = 0, maxask = 0, maxbid = 0, nbad = 0, maxn = 0;
for (const r of rows) {
  const full = (cache[r.city] ??= JSON.parse(fs.readFileSync(`${dataDir}/${r.city}.json`)));
  const m = r.month, d = r.day, Y = r.label, h = E.getHazard(r.hazard);
  const sale = new Date(Date.UTC(Y, m - 1, d) - 30 * DAY).toISOString().slice(0, 10);
  // Only labels Y-10..Y-1 may be seen: keep from label Y-10's first shifted day up to the day before the sale, null everything else.
  const lo = E.dateToIdx(full, Y - 10, m, d) - 7, hi = Math.round((Date.parse(sale) - Date.parse(full.start)) / DAY) - 1;
  const t = { ...full };
  for (const f of FIELDS) { const c = new Array(full.n).fill(null); for (let i = Math.max(0, lo); i <= hi; i++) c[i] = full[f][i]; t[f] = c; }
  const contract = { hazard: r.hazard, threshold: r.line, month: m, day: d, days: h.defaultWindowDays, startDate: `${Y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
  const fair = E.fairValue(t, contract, sale, null);
  const q = E.quoteRFQ(contract, fair, { size: 10000, side: 'yes' }, () => 0.5).filter((x) => !x.declined);
  const ask = Math.min(...q.filter((x) => x.maxSize >= 10000).map((x) => x.ask));
  const qn = E.quoteRFQ(contract, fair, { size: 10000, side: 'no' }, () => 0.5).filter((x) => !x.declined);
  const nop = Math.min(...qn.filter((x) => x.maxSize >= 10000).map((x) => 1 - x.bid));
  const dp = Math.abs(fair.p - r.p), da = Math.abs(ask - r.ask), db = Math.abs(nop - r.nop);
  maxdp = Math.max(maxdp, dp); maxask = Math.max(maxask, da); maxbid = Math.max(maxbid, db); maxn = Math.max(maxn, Math.abs(fair.n - r.n)); n++;
  if (dp > 1e-6 || da > 0.0011) { nbad++; console.log('GAP', r.city, r.hazard, r.label, m, d, r.line, r.p, r.n, r.ask, fair.p, fair.n, ask); }
}
console.log(JSON.stringify({ n, maxdp, maxask, maxnop: maxbid, maxn, nbad }));
