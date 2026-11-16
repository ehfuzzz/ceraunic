// Method G-1.0 (src/forecast-world.js): pull the GEOS FP archive for the fixed cells, join it to NASA POWER, fit
// and score the models under tools/WORLD-FORECAST-RULES.md, and write data/world-forecast/.
//   node tools/fit-world.mjs pull   GEOS 00Z runs the server lists (lattice requests, oldest first) and the
//                                   cells' POWER daily records; both cached, so a rerun asks only for what is new
//   node tools/fit-world.mjs fit    rows, hold-out and walk-forward scores, pass marks, models.json, REPORT.md
// Network only in `pull`: opendap.nccs.nasa.gov and power.larc.nasa.gov, one request at a time per host.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { GeosSource, daysFromHours, parseListing, listingUrl, runMsOf, runTimeText } from '../src/live/geos.js';
import { PowerSource } from '../src/live/power.js';
import { cellOf } from '../src/cells.js';
import { DAY_MS } from '../src/util.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(HERE, '..');
const OUT = join(ROOT, 'data', 'world-forecast');
const RUNS_DIR = join(OUT, 'runs');
const RULES = join(HERE, 'WORLD-FORECAST-RULES.md');
const VAR = join(ROOT, 'var', 'cache');
const LATTICE = { lat: '200:40:600', lon: '0:32:1120', lat0: 200, latStep: 40, lon0: 0, lonStep: 32, nlat: 11, nlon: 36 };
const log = (text) => console.log(`${new Date().toISOString()} ${text}`);

// The cells, read from the rules file itself (section 4), so the list cannot drift from what was registered.
export function rulesCells(text = readFileSync(RULES, 'utf8')) {
  const section = text.split('## 4.')[1].split('## 5.')[0];
  const body = section.split('Listed in this order; the order fixes the\nhold-out.')[1] ?? section;
  const list = body.split('Hold-out:')[0];
  const cells = [];
  for (const m of list.matchAll(/(-?\d+),(-?\d+)/g)) cells.push(cellOf(Number(m[1]), Number(m[2])));
  return cells.map((cell, p) => ({ ...cell, heldOut: p % 3 === 2 }));
}

function checkRules() {
  const want = readFileSync(join(OUT, 'RULES.sha256'), 'utf8').split(/\s+/)[0];
  const have = createHash('sha256').update(readFileSync(RULES)).digest('hex');
  if (want !== have) throw new Error(`tools/WORLD-FORECAST-RULES.md changed after registration (${have} != ${want}); record the deviation first`);
  return have;
}

// ---------- pull ----------

async function pull() {
  checkRules();
  const cells = rulesCells();
  log(`${cells.length} cells, ${cells.filter((c) => c.heldOut).length} held out`);
  mkdirSync(RUNS_DIR, { recursive: true });
  const geos = new GeosSource({ dir: join(VAR, 'geos-fit'), log });
  const power = new PowerSource({ dir: join(VAR, 'power'), log, maxNewCellsPerHour: 200 });

  const powerJob = (async () => {
    for (const cell of cells) {
      try {
        await power.ensure('daily', cell);
        await power.refresh('daily', cell);
      } catch (error) {
        log(`POWER ${cell.id} failed: ${error.message}`);
      }
    }
    log(`POWER done: ${power.stats.requests} requests`);
  })();

  const listed = [...parseListing(await geos.request(listingUrl()))].filter((id) => id.endsWith('_00')).sort();
  const flx = parseListing(await geos.request(listingUrl('tavg1_2d_flx_Nx')), 'tavg1_2d_flx_Nx');
  log(`GEOS lists ${listed.length} 00Z runs: ${listed[0]} to ${listed.at(-1)}`);
  writeFileSync(join(OUT, 'archive.json'), `${JSON.stringify({ checkedAt: new Date().toISOString(), runs00Z: listed, flxListed: listed.filter((id) => flx.has(id)) }, null, 1)}\n`);
  for (const runId of listed) {
    const file = join(RUNS_DIR, `${runId}.json`);
    if (existsSync(file)) continue;
    const runMs = runMsOf(runId);
    if (!flx.has(runId)) {
      log(`${runId}: no flx run listed, skipped`);
      continue;
    }
    const t = Date.now();
    const blocks = {};
    try {
      for (const v of ['t2m', 'prectot', 'u10m', 'v10m']) blocks[v] = await geos.hours(runId, v, LATTICE.lat, LATTICE.lon);
    } catch (error) {
      log(`${runId}: failed (${error.message}); a rerun asks again`);
      continue;
    }
    const out = { runId, runTime: runTimeText(runMs), cells: {} };
    for (const cell of cells) {
      const li = (Math.round((cell.lat + 90) * 4) - LATTICE.lat0) / LATTICE.latStep;
      const lj = (Math.round((cell.lon + 180) / 0.3125) - LATTICE.lon0) / LATTICE.lonStep;
      if (!Number.isInteger(li) || !Number.isInteger(lj)) throw new Error(`${cell.id} is not on the lattice`);
      const hourly = {};
      for (const [v, b] of Object.entries(blocks)) {
        const arr = new Array(b.nt);
        for (let k = 0; k < b.nt; k++) arr[k] = b.values[(k * b.nlat + li) * b.nlon + lj];
        hourly[v] = arr;
      }
      const days = daysFromHours({ runMs, lon: cell.lon, hourly });
      out.cells[cell.id] = { start: days.start, n: days.n, tmax: days.tmax, tmin: days.tmin, rain: days.rain, wind: days.wind };
    }
    writeFileSync(file, JSON.stringify(out, (k, v) => (typeof v === 'number' && Number.isNaN(v) ? null : v)));
    log(`${runId}: done in ${Math.round((Date.now() - t) / 1000)} s (${geos.stats.requests} requests so far, ${Math.round(geos.stats.bytes / 1e6)} MB)`);
  }
  await powerJob;
  log('pull done');
}

// ---------- fit ----------

const readRun = (file) => {
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const fix = (a) => a.map((v) => (v === null ? NaN : v));
  for (const c of Object.values(doc.cells)) for (const f of ['tmax', 'tmin', 'rain', 'wind']) c[f] = fix(c[f]);
  return { runMs: runMsOf(doc.runId), runId: doc.runId, cells: doc.cells };
};

async function fit() {
  const { buildRows, fitModels, scoreRows, brier, reliability, walkForward, knownBy } = await import('../src/forecast-world.js');
  const sha = checkRules();
  const cells = rulesCells();
  const power = new PowerSource({ dir: join(VAR, 'power'), fetchText: async () => { throw new Error('fit reads the cache only'); } });
  const runs = readdirSync(RUNS_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => readRun(join(RUNS_DIR, f)));
  const tables = new Map(cells.map((c) => [c.id, power.get('daily', c.id)]).filter(([, t]) => t));
  log(`${runs.length} runs, ${tables.size} of ${cells.length} cells with POWER records`);
  const powerEnd = Math.min(...[...tables.values()].map((t) => {
    let n = t.n;
    while (n > 0 && !Number.isFinite(t.tmax[n - 1])) n--;
    return Date.parse(`${t.start}T00:00:00Z`) + (n - 1) * DAY_MS;
  }));
  const fitDate = new Date(Date.now()).toISOString().slice(0, 10);
  const rows = buildRows({ cells, runs, tables });
  log(`${rows.length} rows; POWER complete to ${new Date(powerEnd).toISOString().slice(0, 10)}`);
  const runDays = [...new Set(rows.map((r) => r.simDate))].sort();
  const thin = runDays.length < 30;

  // Hold-out: fit on the non-held-out cells (every row known by the fit date), score on the held-out cells.
  const held = new Set(cells.filter((c) => c.heldOut).map((c) => c.id));
  const known = knownBy;
  const trainHO = rows.filter((r) => !held.has(r.placeId) && known(r, fitDate));
  const modelsHO = fitModels(trainHO);
  const scoredHO = scoreRows(rows.filter((r) => held.has(r.placeId)), () => modelsHO);

  // Walk-forward: for each run date D, fit on every cell's rows known by D; score the run of D.
  const { scored: scoredWF, days: wfDays } = walkForward(rows);

  // Pass marks (rules section 9).
  const readings = ['HEAT', 'COLD', 'RAIN', 'WIND'];
  const verdict = {};
  for (const id of readings) {
    const part = (set, lo, hi) => set.filter((r) => r.readingId === id && r.lead >= lo && r.lead <= hi);
    const mark = (set) => {
      const near = part(set, 1, 5);
      const far = part(set, 6, 9);
      const rel = reliability(near);
      const bad = rel.filter((b) => b.n >= 200 && Math.abs(b.chance - b.rate) > 0.1);
      return {
        rows: near.length, brierG: brier(near, 'g'), brierH: brier(near, 'h'),
        farRows: far.length, farBrierG: brier(far, 'g'), farBrierH: brier(far, 'h'),
        reliability: rel, badBins: bad.length,
        pass: near.length >= 200 && brier(near, 'g') < brier(near, 'h') && bad.length === 0,
        farPass: far.length >= 200 && brier(far, 'g') < brier(far, 'h'),
      };
    };
    const ho = mark(scoredHO);
    const wf = mark(scoredWF);
    const byLead = (set) => Array.from({ length: 9 }, (_, i) => {
      const s = part(set, i + 1, i + 1);
      return { lead: i + 1, n: s.length, g: brier(s, 'g'), h: brier(s, 'h') };
    });
    const served = ho.pass && wf.pass;
    verdict[id] = { holdOut: ho, walkForward: wf, byLeadHO: byLead(scoredHO), byLeadWF: byLead(scoredWF), served, maxLead: served ? (ho.farPass && wf.farPass ? 9 : 5) : 0 };
  }

  // Production set: all cells, rows known by the fit date. Only readings that passed.
  const prod = fitModels(rows.filter((r) => known(r, fitDate)));
  const models = {
    method: 'G-1.0', asOf: fitDate, rulesSha256: sha, thin, runDays: runDays.length, firstRunDay: runDays[0], lastRunDay: runDays.at(-1),
    note: `Fitted on ${runDays.length} run days of GEOS FP 00Z forecasts${thin ? ' (thin: fewer than 30)' : ''}. Prototype.`,
    readings: Object.fromEntries(readings.filter((id) => verdict[id].served && prod[id]).map((id) => [id, { model: prod[id], maxLead: verdict[id].maxLead }])),
  };
  writeFileSync(join(OUT, 'models.json'), `${JSON.stringify(models, null, 1)}\n`);
  writeFileSync(join(OUT, 'scores.json'), `${JSON.stringify({ fitDate, rows: rows.length, runDays, wfDays, cells: cells.length, heldOut: held.size, verdict }, null, 1)}\n`);
  writeFileSync(join(OUT, 'REPORT.md'), report({ verdict, models, rows, runs, runDays, wfDays, cells, held, tables, powerEnd, fitDate, sha }));
  log(`served: ${Object.keys(models.readings).join(', ') || 'none'}`);
  for (const id of readings) {
    const v = verdict[id];
    log(`${id}: HO ${v.holdOut.rows} rows G ${v.holdOut.brierG?.toFixed(4)} H ${v.holdOut.brierH?.toFixed(4)} bad ${v.holdOut.badBins}; WF ${v.walkForward.rows} rows G ${v.walkForward.brierG?.toFixed(4)} H ${v.walkForward.brierH?.toFixed(4)} bad ${v.walkForward.badBins}; served ${v.served} to lead ${v.maxLead}`);
  }
}

// ---------- the report ----------

const f4 = (x) => (x === null || x === undefined ? '-' : x.toFixed(4));
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function report({ verdict, models, rows, runs, runDays, wfDays, cells, held, tables, powerEnd, fitDate, sha }) {
  const archive = existsSync(join(OUT, 'archive.json')) ? JSON.parse(readFileSync(join(OUT, 'archive.json'), 'utf8')) : null;
  const N = runDays.length;
  const label = `measured on ${N} run days (${runDays[0]} to ${runDays.at(-1)})`;
  const ids = Object.keys(verdict);
  const out = [];
  out.push('# Method G-1.0: world forecast from NASA GEOS FP, fit and scores', '');
  out.push(`Written by \`node tools/fit-world.mjs fit\` on ${fitDate}. Rules: \`tools/WORLD-FORECAST-RULES.md\`, sha256 \`${sha}\` (unchanged since registration). Prototype: fitted on weeks of forecasts, not years. Every score below is ${label}.${models.thin ? ' **Thin: fewer than 30 run days; the models are marked "thin".**' : ''}`, '');
  out.push('## Sample', '');
  out.push(`- Archive: the server listed ${archive?.runs00Z.length ?? '?'} 00Z runs on ${archive?.checkedAt?.slice(0, 16) ?? '?'}Z, ${archive?.runs00Z[0] ?? '?'} to ${archive?.runs00Z.at(-1) ?? '?'} (the oldest run of any hour listed was 12Z on the day before the first 00Z run). Runs pulled: ${runs.length}.`);
  out.push(`- Outcomes: NASA POWER daily records of ${tables.size} of ${cells.length} cells, complete to ${iso(powerEnd)}; a window counts once POWER has every day of it, so runs after about ${iso(powerEnd - DAY_MS)} add no rows yet.`);
  out.push(`- Rows: ${rows.length} (cell x run x reading x window x line), on ${N} run days. ${held.size} cells held out entirely. Walk-forward scored ${wfDays.length} run days (${wfDays.map((d) => d.date).join(', ') || 'none'}).`);
  for (const id of ids) {
    const r = rows.filter((x) => x.readingId === id);
    out.push(`  - ${id}: ${r.length} rows, hit rate ${f4(r.reduce((a, x) => a + x.y, 0) / Math.max(1, r.length))}`);
  }
  out.push('', '## Pass marks (leads 1 to 5 pooled; lower Brier is better)', '');
  out.push('| Reading | Set | Rows | Brier G-1.0 | Brier H-2.0 | Bad bins (200+ rows, off > 10 pts) | Pass |', '|---|---|---|---|---|---|---|');
  for (const id of ids) {
    for (const [name, m] of [['hold-out cells', verdict[id].holdOut], ['walk-forward', verdict[id].walkForward]]) {
      out.push(`| ${id} | ${name} | ${m.rows} | ${f4(m.brierG)} | ${f4(m.brierH)} | ${m.badBins} | ${m.pass ? 'yes' : 'no'} |`);
    }
  }
  out.push('', `Leads 6 to 9 (pooled; served there only when G-1.0 also wins on both sets):`, '');
  out.push('| Reading | Set | Rows | Brier G-1.0 | Brier H-2.0 |', '|---|---|---|---|---|');
  for (const id of ids) {
    for (const [name, m] of [['hold-out cells', verdict[id].holdOut], ['walk-forward', verdict[id].walkForward]]) out.push(`| ${id} | ${name} | ${m.farRows} | ${f4(m.farBrierG)} | ${f4(m.farBrierH)} |`);
  }
  out.push('', '## What G-1.0 serves', '');
  for (const id of ids) {
    const v = verdict[id];
    out.push(`- ${id}: ${v.served ? `served, leads 1 to ${v.maxLead}` : 'NOT served: the house prices it as before (past weather, tier B)'}.`);
  }
  out.push('', `## Brier by lead (${label})`, '');
  out.push('| Reading | Lead | Hold-out rows | G-1.0 | H-2.0 | Walk-forward rows | G-1.0 | H-2.0 |', '|---|---|---|---|---|---|---|---|');
  for (const id of ids) {
    for (let i = 0; i < 9; i++) {
      const a = verdict[id].byLeadHO[i];
      const b = verdict[id].byLeadWF[i];
      out.push(`| ${id} | ${i + 1} | ${a.n} | ${f4(a.g)} | ${f4(a.h)} | ${b.n} | ${f4(b.g)} | ${f4(b.h)} |`);
    }
  }
  out.push('', `## Reliability, leads 1 to 5 (${label})`, '');
  for (const id of ids) {
    for (const [name, m] of [['hold-out cells', verdict[id].holdOut], ['walk-forward', verdict[id].walkForward]]) {
      out.push(`${id}, ${name}:`, '', '| G-1.0 chance | Rows | Mean chance | Hit rate |', '|---|---|---|---|');
      for (const b of m.reliability) out.push(`| ${b.bin} | ${b.n} | ${f4(b.chance)} | ${f4(b.rate)} |`);
      out.push('');
    }
  }
  out.push('## Measurements behind the method', '');
  out.push('- POWER\'s day (2026-11-13, six cells, September 2026, hourly UTC answers against daily answers): the daily value of local day D is the 24 UTC hours from D 00:00 minus round(longitude / 15) hours, halves rounded toward zero. Mean absolute gap of the daily low with that rule: 0.000 C at all six cells; one hour off: 0.02 to 0.15 C. Rain sums matched to 0.01 mm, highest hourly wind exactly.');
  out.push('- Publication delay: the server\'s import stamps put recent runs on line 8.6 h (18Z), 9.3 h (06Z), 9.6 h (12Z), 11.1 h and 11.4 h (00Z) after run time. The house reads a run only from run time + 12 h. Older runs carry a re-import stamp of 2026-11-06 and say nothing about their first publication.');
  out.push('- Cost of a request: the server spends roughly 0.25 to 0.4 s per hour of one variable, whatever the area asked; 48 hours of one variable answer in 10 to 20 s, 240 hours time out at its 60 s gateway. A full run for one live cell (four variables) is 20 requests, about 5 to 7 minutes; one reading needs one variable (two for wind), 5 to 10 requests.');
  out.push('', '## Limits, in plain words', '');
  out.push(`- ${N} run days in one season (late October to early November): northern autumn, southern spring. Nothing here says how the models do in summer heat or monsoon rain. Refit as the archive grows: the server keeps about two weeks of runs, so a refit must pull before runs drop off (the tool keeps every run it pulled in data/world-forecast/runs/).`);
  out.push('- Rows are not independent: windows of 1 to 7 days from one run overlap, the three lines of one window share an outcome, and cells 10 degrees apart share weather systems on the same dates. Row counts overstate the evidence.');
  out.push('- The walk-forward set is small: a model on date D may only use windows that ended four days before D, so the first scored dates train on a few days of short windows.');
  out.push('- Cells are model grid boxes (GEOS forecast, POWER outcome), not stations. Forecast wind is the speed of the hourly mean wind vector, a little lower than POWER\'s; the fitted intercept absorbs a steady bias, not a changing one.');
  out.push('- `disagree` (the Forecast doubt margin) is the gap between the G-1.0 chance and the past-weather chance: a stand-in until a second forecast product exists.');
  out.push('');
  return out.join('\n');
}

const mode = process.argv[2];
if (mode === 'pull') await pull();
else if (mode === 'fit') await fit();
else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log('usage: node tools/fit-world.mjs pull|fit');
