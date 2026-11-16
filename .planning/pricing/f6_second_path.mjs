// F6: Book W main cell on real engine.js for 3 cities, labels 2015-2025: real fairValue picks the line by the betterLine rule, real quoteRFQ (rng 0.5) prices it, real evalWindow settles it.
import fs from 'fs';
const [,, enginePath, dataDir, out] = process.argv;
const E = await import(new URL(enginePath, import.meta.url).href);
const FIELDS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'r1h', 'r3h', 'swing'], DAY = 86400000;
const HZ = ['heat', 'cold', 'rain', 'dry', 'snow', 'wind', 'calm', 'monsoon', 'drought', 'swing'];
const SHIFT = +(process.env.SHIFT ?? 7);
const res = [];
for (const cid of ['london', 'singapore', 'denver']) {
  const full = JSON.parse(fs.readFileSync(`${dataDir}/${cid}.json`));
  for (let Y = 2015; Y <= 2025; Y++) for (let m = 1; m <= 12; m++) for (const d of [1, 15]) {
    const sale = new Date(Date.UTC(Y, m - 1, d) - 30 * DAY).toISOString().slice(0, 10);
    const lo = E.dateToIdx(full, Y - 10, m, d) - SHIFT, hi = Math.round((Date.parse(sale) - Date.parse(full.start)) / DAY) - 1;
    const t = { ...full };
    for (const f of FIELDS) { const c = new Array(full.n).fill(null); for (let i = Math.max(0, lo); i <= hi; i++) c[i] = full[f][i]; t[f] = c; }
    for (const hid of HZ) {
      const h = E.getHazard(hid), base = { hazard: hid, month: m, day: d, days: h.defaultWindowDays, startDate: `${Y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, shift: SHIFT };
      const si = E.dateToIdx(full, Y, m, d); if (si + h.defaultWindowDays - 1 >= full.n) continue;
      let best = null;
      for (let x = h.min; x <= h.max + 1e-9; x += h.step) {
        const line = Math.round(x * 1000) / 1000, p = E.fairValue(t, { ...base, threshold: line }, sale, null).p;
        if (p === null || p < 0.05 || p > 0.6) continue;
        if (!best || Math.abs(p - 0.15) < Math.abs(best.p - 0.15)) best = { line, p };
      }
      if (!best) continue;
      const fair = E.fairValue(t, { ...base, threshold: best.line }, sale, null);
      const q = E.quoteRFQ({ ...base, threshold: best.line }, fair, { size: 10000, side: 'yes' }, () => 0.5).filter((x) => !x.declined && x.maxSize >= 10000);
      const r = E.evalWindow(full, hid, best.line, si, h.defaultWindowDays);
      if (!r || !q.length) continue;
      res.push([cid, hid, Y, m, d, best.line, fair.p, Math.min(...q.map((x) => x.ask)), r.hit ? 1 : 0].join(','));
    }
  }
}
fs.writeFileSync(out, 'city,hazard,label,month,day,line,p,ask,hit\n' + res.join('\n') + '\n');
console.log('F6-DONE', res.length);
