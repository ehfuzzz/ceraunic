// Book H: the demo's real hedge flow, walk-forward. Real engine.js and fallback.js; line logic ported from public/app.js (betterLine, fitCostLine, hedgeReplay).
// usage: node bookh.mjs <engineUrl> <dataDir> <out.csv> <firstLabel> <lastLabel> <cities,comma> [histYears=10.83]
import fs from 'fs';
import { fallbackHedges } from '../../apps/demo/src/fallback.js';
const [,, enginePath, dataDir, outCsv, firstS, lastS, cityList, histS] = process.argv;
const E = await import(new URL(enginePath, import.meta.url).href);
const first = +firstS, last = +lastS, cities = cityList.split(','), HIST_DAYS = Math.round(365.25 * (+(histS ?? 10.83)));
const REPLAY_YEARS = 10, LINE_TOO_RARE = 0.02, LINE_TOO_COMMON = 0.8, LINE_TARGET = 0.15, MAX_COST_SHARE = E.MAX_COST_SHARE ?? 0.5, LEAD = +(process.env.LEAD ?? 30);
const BUSINESSES = ['bar', 'pool', 'event', 'farm', 'ski', 'solar farm', 'wind farm', 'construction', 'roof', 'insurer', 'flood repair', 'retail', 'hotel', 'airline', 'delivery', ''];
const FIELDS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'r1h', 'r3h', 'swing'];
const DAY = 86400000, isoAdd = (iso, d) => new Date(Date.parse(iso + 'T00:00:00Z') + d * DAY).toISOString().slice(0, 10);
const hashSeed = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
const paysChance = (hedge, p) => (hedge.side === 'no' ? 1 - p : p);
const withLine = (hedge, line) => ({ ...hedge, threshold: line, contract: { ...hedge.contract, threshold: line } });
const quotePrice = (q, side) => (side === 'no' ? 1 - q.bid : q.ask);
function trim(full, endIso, days) {
  const startIso = isoAdd(endIso, -days), i0 = Math.round((Date.parse(startIso) - Date.parse(full.start)) / DAY), i1 = Math.round((Date.parse(endIso) - Date.parse(full.start)) / DAY);
  const a = Math.max(0, i0), o = { ...full, start: a === i0 ? startIso : full.start, n: i1 + 1 - a };
  for (const f of FIELDS) o[f] = full[f].slice(a, i1 + 1);
  return o;
}
function mk(table, name, now) {
  const climateChance = (contract) => { try { return E.fairValue(table, contract, now, null).p; } catch { return null; } };
  function replayQuotePrice(hedge) {
    const { contract, side, lossPerEvent: size } = hedge;
    const fair = E.fairValue(table, contract, now, null);
    const seed = hashSeed(`${name}|${JSON.stringify(contract)}|${side}|${size}|1`);
    const live = E.quoteRFQ(contract, fair, { size, side }, E.makeRng(seed)).filter((q) => !q.declined);
    if (!live.length) return null;
    const biggest = Math.max(...live.map((q) => q.maxSize));
    const fits = live.filter((q) => q.maxSize >= Math.min(size, biggest));
    return Math.min(...fits.map((q) => quotePrice(q, side)));
  }
  function hedgeReplay(hedge, on = table) {
    const quoted = replayQuotePrice(hedge);
    const base = E.replayCover(on, hedge.contract, { lossPerEvent: hedge.lossPerEvent, payoutPerEvent: hedge.lossPerEvent, years: REPLAY_YEARS, price: hedge.side === 'no' ? undefined : quoted ?? undefined });
    const size = hedge.lossPerEvent; let rows = base.rows, priceUsed = base.price;
    if (hedge.side === 'no') {
      priceUsed = quoted ?? Math.min(0.99, Math.max(0.01, 1 - base.price + 0.04));
      rows = base.rows.map((r) => {
        const counted = size > 0 ? Math.round(r.premium / (base.price * (1 + E.FEE) * size)) : 1;
        const paid = Math.max(0, counted - r.hits);
        return { year: r.year, hits: paid, lossNoCover: paid * size, payout: paid * size, premium: priceUsed * (1 + E.FEE) * size * counted };
      });
    }
    return { rows, priceUsed, costShare: E.coverCostShare(rows) };
  }
  const overCostLimit = (hedge, replay) => hedge.lossPerEvent > 0 && (replay.costShare === null || replay.costShare > MAX_COST_SHARE);
  function betterLine(hedge) {
    const hazard = E.getHazard(hedge.hazard); let best = null;
    for (let t = hazard.min; t <= hazard.max + 1e-9; t += hazard.step) {
      const line = Math.round(t * 1000) / 1000, chance = climateChance({ ...hedge.contract, threshold: line });
      if (chance === null) continue;
      const p = paysChance(hedge, chance);
      const [lo, hi, target] = hedge.contract.perDay ? [0.02, 0.5, 0.05] : [0.05, 0.6, LINE_TARGET];
      if (p < lo || p > hi) continue;
      if (!best || Math.abs(p - target) < Math.abs(best.p - target)) best = { line, p };
    }
    return best;
  }
  function fitCostLine(hedge) {
    const hazard = E.getHazard(hedge.hazard), current = hedge.contract.threshold, lines = [];
    for (let t = hazard.min; t <= hazard.max + 1e-9; t += hazard.step) lines.push(Math.round(t * 1000) / 1000);
    lines.sort((a, b) => Math.abs(a - current) - Math.abs(b - current));
    for (const line of lines) {
      const candidate = withLine(hedge, line), chance = climateChance(candidate.contract);
      if (chance === null) continue;
      const p = paysChance(hedge, chance);
      if (p < LINE_TOO_RARE || p > LINE_TOO_COMMON) continue;
      if (!hedge.contract.perDay && p > MAX_COST_SHARE) continue;
      const share = hedgeReplay({ ...candidate, lossPerEvent: hedge.lossPerEvent || 1000 }).costShare;
      if (share !== null && share <= MAX_COST_SHARE) return { line, p };
    }
    return null;
  }
  return { climateChance, replayQuotePrice, hedgeReplay, overCostLimit, betterLine, fitCostLine };
}
// One real year's outcome on the full table: events = values that meet the line, in the contract's window of label Y, side-aware.
function yearValues(full, contract, Y) {
  const h = E.getHazard(contract.hazard);
  const startM = contract.season ? contract.season.startMonth : contract.month, startD = contract.season ? 1 : contract.day;
  const si = E.dateToIdx(full, Y, startM, startD);
  const days = contract.season ? (E.dateToIdx(full, contract.season.endMonth < contract.season.startMonth ? Y + 1 : Y, contract.season.endMonth + 1, 1) - si) : (contract.days ?? h.defaultWindowDays);
  const firstDow = new Date(Date.parse(full.start + 'T00:00:00Z')).getUTCDay(), out = [];
  for (let i = si; i < si + days; i++) {
    if (contract.dows && !contract.dows.includes(((firstDow + i) % 7 + 7) % 7)) continue;
    const v = i >= 0 && i < full.n ? full[h.field][i] : null; out.push(Number.isFinite(v) ? v : null);
  }
  return { values: out, si, days };
}
function aggValue(h, vals) { const p = vals.filter((v) => v !== null); if (!p.length || (vals.length - p.length) * 5 > vals.length) return null; if (h.agg === 'max') return Math.max(...p); if (h.agg === 'min') return Math.min(...p); const s = p.reduce((a, b) => a + b, 0); return h.agg === 'mean' ? s / p.length : (s * vals.length) / p.length; }
const meets = (h, v, t) => (h.op === '>=' ? Math.round(v * 1e6) / 1e6 >= t : Math.round(v * 1e6) / 1e6 <= t);
// events = per-contract count on the buyer's side (yes hit, or no-side: did not happen), with severity = 1 + overshoot / sd.
function outcome(full, hedge, line, Y, sd, reqLine) {
  const c = hedge.contract, h = E.getHazard(hedge.hazard), { values } = yearValues(full, c, Y);
  const present = values.filter((v) => v !== null);
  if (!present.length || (values.length - present.length) * 5 > values.length) return null;
  if (c.perDay) {
    let hits = 0, sev = 0;
    for (const v of present) { const m = meets(h, v, line), ev = hedge.side === 'no' ? !m : m; if (ev) { hits++; sev += 1 + (sd > 0 ? Math.abs(v - reqLine) / sd : 0); } }
    return { hits, sev, counted: values.length };
  }
  const v = aggValue(h, values), m = meets(h, v, line), ev = hedge.side === 'no' ? !m : m;
  return { hits: ev ? 1 : 0, sev: ev ? 1 + (sd > 0 ? Math.abs(v - reqLine) / sd : 0) : 0, counted: 1 };
}
const out = fs.createWriteStream(outCsv);
out.write('city,biz,idx,hazard,side,perDay,season,label,t0,t_rar,t_fin,status,p_fin,price_rar,price_fin,loss,counted,hits_rar,hits_fin,sev_rar,sev_fin,share_rar,share_fin\n');
for (const cid of cities) {
  const full = JSON.parse(fs.readFileSync(`${dataDir}/${cid}.json`));
  const name = full.name;
  for (let Y = first; Y <= last; Y++) for (const biz of BUSINESSES) {
    let figTable = null, hedges = null, idx = 0;
    const startMonths = new Set();
    // Template lines come from the climate figures at the sale; season months depend only on latitude, so a Jan-1 sale view is enough to enumerate them.
    const scoutEnd = `${Y - 1}-10-01`; const scout = trim(full, scoutEnd, HIST_DAYS);
    const cl0 = E.suggestThresholds(scout);
    const raws = fallbackHedges({ business: biz, place: { name, lat: full.lat }, climate: cl0 }).hedges;
    for (const raw of raws) {
      const ix = idx++;
      const days = raw?.days === null || raw?.days === undefined ? 'season' : raw.days;
      const startIso = `${Y}-${String(raw.monthFrom).padStart(2, '0')}-01`;
      const sale = isoAdd(startIso, -LEAD), histEnd = isoAdd(sale, -1);
      if (Date.parse(histEnd) >= Date.parse(full.start) + (full.n - 1) * DAY) continue;
      const table = trim(full, histEnd, HIST_DAYS);
      if (table.n < 365 * 4) continue;
      const clim = E.suggestThresholds(table);
      const rawNow = fallbackHedges({ business: biz, place: { name, lat: full.lat }, climate: clim }).hedges[ix];
      const checked = E.validateHedge({ ...rawNow, days, perDay: rawNow?.perDay === true });
      if (!checked.ok) continue;
      const m = mk(table, name, sale), H = checked.hedge;
      const chance = m.climateChance(H.contract);
      if (chance === null) continue;
      const t0 = H.threshold; let threshold = t0, status = 'untouched';
      const pays = paysChance(H, chance);
      if (pays < LINE_TOO_RARE || pays > LINE_TOO_COMMON) { const b = m.betterLine(H); if (b) { threshold = b.line; status = 'moved_rarity'; } }
      const atLine = withLine(H, threshold);
      const rep = m.hedgeReplay(atLine); let shareFin = rep.costShare, tFin = threshold;
      if (m.overCostLimit(atLine, rep)) {
        const fit = m.fitCostLine(atLine);
        if (fit) { tFin = fit.line; status = status === 'moved_rarity' ? 'moved_rarity_cost' : 'moved_cost'; shareFin = m.hedgeReplay(withLine(H, tFin)).costShare; } else status = status === 'moved_rarity' ? 'moved_rarity_warn' : 'warned';
      }
      const finH = withLine(H, tFin);
      const priceRar = m.replayQuotePrice(atLine), priceFin = m.replayQuotePrice(finH);
      const pFin = m.climateChance(finH.contract);
      // Severity scale: spread of daily or window values in history at this place and season.
      const hz = E.getHazard(H.hazard); const hist = [];
      for (let y = Y - 10; y < Y; y++) { const { values } = yearValues(table, H.contract, y); if (H.contract.perDay) for (const v of values) { if (v !== null) hist.push(v); } else { const a = aggValue(hz, values); if (a !== null) hist.push(a); } }
      const mean = hist.reduce((a, b) => a + b, 0) / Math.max(1, hist.length), sd = Math.sqrt(hist.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, hist.length));
      const a = outcome(full, atLine, threshold, Y, sd, threshold), b = outcome(full, finH, tFin, Y, sd, threshold);
      if (!a || !b) continue;
      const seas = H.contract.season ? 1 : 0, r = [cid, JSON.stringify(biz), ix, H.hazard, H.side, H.perDay ? 1 : 0, seas, Y, t0, threshold, tFin, status, pFin, priceRar, priceFin, H.lossPerEvent, a.counted, a.hits, b.hits, a.sev.toFixed(3), b.sev.toFixed(3), rep.costShare === null ? '' : rep.costShare.toFixed(4), shareFin === null ? '' : shareFin.toFixed(4)];
      out.write(r.join(',') + '\n');
    }
  }
  console.log('done', cid);
}
out.end(); console.log('BOOKH-DONE');
