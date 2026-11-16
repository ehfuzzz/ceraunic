// NASA GMAO GEOS FP forecasts as the live house's forecast source (method G-1.0, src/forecast-world.js). Node only;
// the public demo build never ships this file.
//
// What is read. The 00Z forecast runs (240 hourly means, about 10 days) on NASA's public GrADS data server, at the
// GEOS grid point that sits at a POWER cell's centre (every POWER centre is a GEOS point: lat index (lat + 90) x 4,
// lon index (lon + 180) / 0.3125). Collections: tavg1_2d_slv_Nx (t2m in K, u10m and v10m in m/s) and
// tavg1_2d_flx_Nx (prectot in kg per square metre per second = mm per second).
//
// What a day is. POWER's daily table holds local solar days. Measured against POWER on 2026-11-13 (hourly UTC
// answers against daily answers at six cells, data/world-forecast/REPORT.md): local day D is the 24 UTC hours from
// D 00:00 UTC minus `off` hours, off = longitude / 15 rounded to the nearest hour with halves rounded toward zero.
// GEOS hour k is the mean over run time + k h .. + k+1 h, which is POWER's UTC hour starting at run time + k h. A
// forecast day counts only when all 24 of its hours are in the run.
//
// Politeness: at most 4 requests in flight at once, their starts at least `gapMs` apart, to opendap.nccs.nasa.gov
// only, with a plain client name and nothing else about who is asking; timeouts; bounded retries; every answer that
// is complete is kept on disk, so no value is asked for twice. A run, once published, does not change.
//
// Speed (measured 2026-11-13, one cell, 240 hours of t2m): the server spends about 10 to 20 s on a request of 12 to
// 60 hours whatever its size in space, so the hours are asked in 4 pieces of 60 at once (about 15 to 25 s for a
// cell) instead of 5 pieces of 48 one after another (about 90 s). Two variables in one request cost nearly as much as
// two requests, so each variable is its own request.
//
// Two kinds of work share the 4 slots. A visitor's load goes first: its requests jump every queued background
// request, and a background load a visitor asks for is promoted. Background loads (loading ahead, `loadMany`) use
// one slot at most, pause `backgroundPauseMs` after each request, and ask for many cells at once: one request covers
// a box of cells (every POWER centre is an even GEOS index, so a stride-2 box holds whole cells only), and each
// cell's hours are kept on disk as the answer a one-cell request would have had.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { VenueError, DAY_MS } from '../util.js';

const HOUR_MS = 3600000;

export const GEOS = {
  origin: 'https://opendap.nccs.nasa.gov',
  base: '/dods/GEOS-5/fp/0.25_deg/fcast',
  client: 'venue-server/1.0',
  gapMs: 500, // between the starts of two requests
  concurrent: 4, // requests in flight at once, all kinds
  backgroundConcurrent: 1, // of those, background requests
  backgroundPauseMs: 2000, // after each background request
  boxMaxPoints: 400, // grid points in one background box request (a 20 x 20 cell box at most)
  timeoutMs: 90000, // the server's own gateway gives up after 60 s
  retries: 2, // per request, after the first try
  stepsPerRequest: 60, // hours per request: 60 hours of one variable answer in 10 to 25 s, 4 at once; 240 time out
  legacySteps: [48], // piece sizes older versions kept on disk; read when every piece of one is there
  runHours: 240,
  delayHours: 12, // measured 8.6 to 11.4 h from run time to the server's import stamp (2026-11-13); never under 6
  maxRunAgeHours: 48,
  listingMs: 30 * 60000, // how long a fetched run list is trusted
};
// Which collection holds each variable, and which variables each reading needs.
export const COLLECTION = { t2m: 'tavg1_2d_slv_Nx', u10m: 'tavg1_2d_slv_Nx', v10m: 'tavg1_2d_slv_Nx', prectot: 'tavg1_2d_flx_Nx' };
export const VARS_FOR = { HEAT: ['t2m'], COLD: ['t2m'], RAIN: ['prectot'], WIND: ['u10m', 'v10m'] };
export const DAY_FIELDS = ['tmax', 'tmin', 'rain', 'wind'];
const FILL = 1e14; // the server's fill value is 1e15

const pad = (n) => String(n).padStart(2, '0');
const roundTo = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp + 0;

// ---------- runs and grid ----------

// "20261112_00" <-> ms of the run time.
export const runIdOf = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}_${pad(d.getUTCHours())}`;
};
export function runMsOf(id) {
  const m = /^(\d{4})(\d{2})(\d{2})_(\d{2})$/.exec(String(id));
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4])) : NaN;
}
export const runTimeText = (ms) => `${new Date(ms).toISOString().slice(0, 13)}:00Z`;

// May a maker read this run at `nowMs`? Run time + delay <= now, and the run not older than maxRunAgeHours.
export const readable = (runMs, nowMs, delayHours = GEOS.delayHours) => runMs + Math.max(6, delayHours) * HOUR_MS <= nowMs && nowMs - runMs <= GEOS.maxRunAgeHours * HOUR_MS;

// The 00Z runs a maker could read at `nowMs`, newest first. listed: the run ids the server lists (null: the clock
// alone decides). Never a run issued after now - delay.
export function readableRuns(nowMs, listed = null) {
  const out = [];
  const today = Math.floor(nowMs / DAY_MS) * DAY_MS;
  for (let ms = today; ms >= today - 3 * DAY_MS; ms -= DAY_MS) {
    if (!readable(ms, nowMs)) continue;
    if (listed && !listed.has(runIdOf(ms))) continue;
    out.push(ms);
  }
  return out;
}

// The server's run list (an HTML page) -> Set of run ids, e.g. "20261112_00".
export function parseListing(html, collection = 'tavg1_2d_slv_Nx') {
  const out = new Set();
  const re = new RegExp(`${collection}\\.(\\d{8}_\\d{2})`, 'g');
  for (const m of String(html).matchAll(re)) out.add(m[1]);
  return out;
}

// GEOS grid indices of a POWER cell centre (or any point on the GEOS grid).
export const latIndex = (lat) => Math.round((lat + 90) * 4);
export const lonIndex = (lon) => Math.round((lon + 180) / 0.3125);

// POWER's local-day offset in hours for a longitude: lon / 15 to the nearest hour, halves toward zero.
export function powerDayOffset(lon) {
  const x = lon / 15;
  const r = Math.round(Math.abs(x));
  const half = Math.abs(Math.abs(x) - Math.trunc(Math.abs(x)) - 0.5) < 1e-9;
  return Math.sign(x) * (half ? Math.trunc(Math.abs(x)) : r) + 0;
}

// One ASCII request. latSpec, lonSpec: "523" or "200:40:600" (start:stride:stop).
export function asciiUrl(runId, variable, t0, t1, latSpec, lonSpec) {
  const collection = COLLECTION[variable];
  if (!collection) throw new Error(`no GEOS collection for ${variable}`);
  const sel = `${variable}[${t0}:${t1}][${latSpec}][${lonSpec}]`.replaceAll('[', '%5B').replaceAll(']', '%5D');
  return `${GEOS.origin}${GEOS.base}/${collection}/${collection}.${runId}.ascii?${sel}`;
}
export const listingUrl = (collection = 'tavg1_2d_slv_Nx') => `${GEOS.origin}${GEOS.base}/${collection}`;

// A GrADS ASCII answer -> { [variable]: { dims: [nt, nlat, nlon], values: Float64Array (row-major, NaN = missing) } }.
// Null when the text holds no array. Map arrays (time, lat, lon) after the data are skipped.
export function parseAscii(text) {
  const lines = String(text).split(/\r?\n/);
  const out = {};
  let current = null;
  for (const line of lines) {
    const head = /^(\w+), \[(\d+)\](?:\[(\d+)\])?(?:\[(\d+)\])?\s*$/.exec(line);
    if (head) {
      const dims = [head[2], head[3], head[4]].filter((x) => x !== undefined).map(Number);
      if (dims.length === 3) {
        current = { name: head[1], dims, values: new Float64Array(dims[0] * dims[1] * dims[2]).fill(NaN), seen: 0 };
        out[head[1]] = current;
      } else current = null; // a map array
      continue;
    }
    if (!current) continue;
    const row = /^\[(\d+)\]\[(\d+)\],\s*(.*)$/.exec(line);
    if (!row) continue;
    const [nt, nlat, nlon] = current.dims;
    const t = Number(row[1]);
    const la = Number(row[2]);
    const vals = row[3].split(',').map((v) => Number(v.trim()));
    if (t >= nt || la >= nlat || vals.length !== nlon) return null;
    for (let j = 0; j < nlon; j++) current.values[(t * nlat + la) * nlon + j] = Number.isFinite(vals[j]) && Math.abs(vals[j]) < FILL ? vals[j] : NaN;
    current.seen++;
  }
  for (const name of Object.keys(out)) {
    const v = out[name];
    if (v.seen !== v.dims[0] * v.dims[1]) return null;
    delete v.seen;
  }
  return Object.keys(out).length ? out : null;
}

// ---------- hours -> POWER days ----------

// hourly: { t2m?, u10m?, v10m?, prectot? }, each an array of up to 240 hourly values (index k = run time + k h),
// NaN where missing; a variable left out gives NaN days for the fields it feeds.
// -> { start: first local day (YYYY-MM-DD), n, tmax, tmin, rain, wind } (arrays of n days, NaN = not covered),
//    one decimal like the daily table. Only days whose 24 hours are all in the run and all present have a value.
export function daysFromHours({ runMs, lon, hourly }) {
  const off = powerDayOffset(lon);
  const K = Math.max(0, ...Object.values(hourly).map((a) => a?.length ?? 0));
  const runDay = Math.floor(runMs / DAY_MS) * DAY_MS;
  // Local day D starts at D - off h (UTC). The first day that can be covered and the last.
  const startMs = (day) => day - off * HOUR_MS;
  let first = runDay - DAY_MS;
  while (startMs(first) < runMs) first += DAY_MS;
  const days = [];
  for (let day = first; startMs(day) + 24 * HOUR_MS <= runMs + K * HOUR_MS; day += DAY_MS) days.push(day);
  const n = days.length;
  const out = { start: new Date(first).toISOString().slice(0, 10), n, tmax: [], tmin: [], rain: [], wind: [] };
  const window = (arr, k0) => {
    if (!arr) return null;
    const v = [];
    for (let k = k0; k < k0 + 24; k++) {
      const x = arr[k];
      if (!Number.isFinite(x)) return null;
      v.push(x);
    }
    return v;
  };
  for (const day of days) {
    const k0 = Math.round((startMs(day) - runMs) / HOUR_MS);
    const t = window(hourly.t2m, k0);
    const p = window(hourly.prectot, k0);
    const u = window(hourly.u10m, k0);
    const w = window(hourly.v10m, k0);
    out.tmax.push(t ? roundTo(Math.max(...t) - 273.15, 1) : NaN);
    out.tmin.push(t ? roundTo(Math.min(...t) - 273.15, 1) : NaN);
    out.rain.push(p ? roundTo(p.reduce((a, x) => a + Math.max(0, x), 0) * 3600, 1) : NaN);
    out.wind.push(u && w ? roundTo(Math.max(...u.map((x, i) => Math.hypot(x, w[i]))) * 3.6, 1) : NaN);
  }
  return out;
}

// ---------- the source ----------

async function defaultFetchText(url) {
  const res = await fetch(url, { headers: { 'user-agent': GEOS.client }, signal: AbortSignal.timeout(GEOS.timeoutMs) });
  if (!res.ok) throw new Error(`the forecast server answered HTTP ${res.status}`);
  return res.text();
}

export const forecastUnavailable = (why, retryAfter = null) => {
  const error = new VenueError('data_unavailable', `A weather forecast for this place is not available right now (${why}), so the house cannot price a contract that starts within the forecast's reach. Try again${retryAfter ? ` in about ${Math.max(1, Math.round(retryAfter / 60))} minute${retryAfter >= 90 ? 's' : ''}` : ' later'}.`, 503);
  if (retryAfter) error.retryAfter = retryAfter;
  return error;
};

// The text a one-point request for these hours would have had (what `block` keeps on disk and `parseAscii` reads).
// values: the hours of one variable at one point. Null when a value is missing: an incomplete answer is never kept.
export function pointAnswer(variable, values) {
  if (!values.length || !values.every(Number.isFinite)) return null;
  const lines = [`${variable}, [${values.length}][1][1]`];
  values.forEach((v, k) => lines.push(`[${k}][0], ${v}`));
  return `${lines.join('\n')}\n`;
}

// Cells -> boxes for background requests: [{ lat0, lat1, lon0, lon1 (GEOS indices, stride 2), cells }], each box
// at most maxPoints grid points. Greedy: a cell joins the first box it fits in.
export function boxesOf(cells, maxPoints = GEOS.boxMaxPoints) {
  const boxes = [];
  const sorted = [...cells].sort((a, b) => latIndex(a.lat) - latIndex(b.lat) || lonIndex(a.lon) - lonIndex(b.lon));
  for (const cell of sorted) {
    const i = latIndex(cell.lat);
    const j = lonIndex(cell.lon);
    if (i % 2 || j % 2) {
      boxes.push({ lat0: i, lat1: i, lon0: j, lon1: j, cells: [cell] }); // not a POWER centre: on its own
      continue;
    }
    const fits = (b) => {
      if (b.lat0 % 2 || b.lon0 % 2) return false;
      const la = (Math.max(b.lat1, i) - Math.min(b.lat0, i)) / 2 + 1;
      const lo = (Math.max(b.lon1, j) - Math.min(b.lon0, j)) / 2 + 1;
      return la * lo <= maxPoints;
    };
    const box = boxes.find(fits);
    if (box) {
      Object.assign(box, { lat0: Math.min(box.lat0, i), lat1: Math.max(box.lat1, i), lon0: Math.min(box.lon0, j), lon1: Math.max(box.lon1, j) });
      box.cells.push(cell);
    } else boxes.push({ lat0: i, lat1: i, lon0: j, lon1: j, cells: [cell] });
  }
  return boxes;
}

// 0..steps-1 in pieces of `size` hours: [[t0, t1], ...].
export function cutHours(steps = GEOS.runHours, size = GEOS.stepsPerRequest) {
  const out = [];
  for (let t0 = 0; t0 < steps; t0 += size) out.push([t0, Math.min(steps, t0 + size) - 1]);
  return out;
}

const VISITOR = 0;
const BACKGROUND = 1;

export class GeosSource {
  // dir: where answers are kept (one gzipped file per request, by the request's hash). fetchText(url) -> text
  // (tests hand in a fake; no test touches the network). now, sleep: the clock and the wait between requests.
  // maxNewCellsPerHour: a brake on visitors' loads of a cell's run that is not on disk yet (background loads have
  // their own caps, in src/live/live.js). concurrent, backgroundConcurrent, backgroundPauseMs: see GEOS.
  constructor({ dir, fetchText = defaultFetchText, now = Date.now, sleep = (ms) => new Promise((done) => setTimeout(done, ms)), gapMs = GEOS.gapMs, maxNewCellsPerHour = 30, keep = 400, log = () => {},
    concurrent = GEOS.concurrent, backgroundConcurrent = GEOS.backgroundConcurrent, backgroundPauseMs = GEOS.backgroundPauseMs }) {
    if (fetchText === defaultFetchText && !(gapMs >= 250 && concurrent <= 4 && backgroundPauseMs >= 1000)) throw new Error('forecast requests must start at least 0.25 s apart, at most 4 at once, background ones at least 1 s apart');
    this.dir = dir;
    this.fetchText = fetchText;
    this.now = now;
    this.sleep = sleep;
    this.gapMs = gapMs;
    this.concurrent = concurrent;
    this.backgroundConcurrent = Math.min(backgroundConcurrent, concurrent);
    this.backgroundPauseMs = backgroundPauseMs;
    this.maxNewCellsPerHour = maxNewCellsPerHour;
    this.keep = keep;
    this.log = log;
    this.waiting = []; // queued requests: { url, ctx: { priority }, seq, done, failed }
    this.seq = 0;
    this.inFlight = 0; // requests started (or waiting out their gap), all kinds
    this.backgroundInFlight = 0;
    this.nextStartAt = -Infinity; // the planned start of the last request taken from the queue
    this.backgroundEndAt = -Infinity; // when the last background request ended
    this.newLoads = [];
    this.pending = new Map(); // `${cell id}|${run id}|${vars}` -> promise, with .ctx and .startedAt
    this.records = new Map(); // `${cell id}` -> Map(run id -> { runMs, cell, vars:Set, hourly, days })
    this.listed = null; // { at, runs: Set }
    this.stats = { requests: 0, bytes: 0, failures: 0, fromDisk: 0 };
    this.lastError = null; // { at, what, message }
    this.newestRun = null; // the newest run time any cell has loaded, for GET /healthz
  }

  noteError(what, error) {
    this.lastError = { at: new Date(this.now()).toISOString(), what, message: String(error.message).replace(/'\/[^']*'/g, "'(a file)'").slice(0, 200) }; // no host paths on /healthz
  }

  cacheFile(url) {
    return join(this.dir, 'answers', `${createHash('sha256').update(url).digest('hex').slice(0, 32)}.txt.gz`);
  }

  // A request to the forecast server, queued. ctx: { priority } (0 visitor, 1 background), shared by every request
  // of one load so the load can be promoted while it waits. -> the answer's text.
  request(url, ctx = { priority: VISITOR }) {
    if (!url.startsWith(`${GEOS.origin}/`)) throw new Error(`a forecast request may go to ${GEOS.origin} only`);
    return new Promise((done, failed) => {
      this.waiting.push({ url, ctx, seq: this.seq++, done, failed });
      this.pump();
    });
  }

  // Start what may start: a visitor's request whenever a slot is free; a background one only when no visitor's
  // request waits, fewer than backgroundConcurrent background ones are out, and its pause has passed.
  pump() {
    while (this.inFlight < this.concurrent && this.waiting.length) {
      let pick = -1;
      for (let i = 0; i < this.waiting.length; i++) {
        const w = this.waiting[i];
        if (pick < 0 || w.ctx.priority < this.waiting[pick].ctx.priority || (w.ctx.priority === this.waiting[pick].ctx.priority && w.seq < this.waiting[pick].seq)) pick = i;
      }
      const job = this.waiting[pick];
      const background = job.ctx.priority >= BACKGROUND;
      if (background && this.backgroundInFlight >= this.backgroundConcurrent) return;
      this.waiting.splice(pick, 1);
      this.inFlight++;
      if (background) this.backgroundInFlight++;
      const now = this.now();
      const startAt = Math.max(now, this.nextStartAt + this.gapMs, background ? this.backgroundEndAt + this.backgroundPauseMs : -Infinity);
      this.nextStartAt = startAt;
      this.run(job, startAt - now, background);
    }
  }

  async run(job, wait, background) {
    try {
      if (wait > 0) await this.sleep(wait);
      this.stats.requests++;
      const text = await this.fetchText(job.url);
      this.stats.bytes += text.length;
      job.done(text);
    } catch (error) {
      this.stats.failures++;
      job.failed(error);
    } finally {
      this.inFlight--;
      if (background) {
        this.backgroundInFlight--;
        this.backgroundEndAt = this.now();
      }
      this.pump();
    }
  }

  // A data answer: from disk, or from the server with bounded retries. A complete answer (no missing value) is
  // kept on disk for good (keep: false for big background boxes, whose cells are kept one by one instead); an
  // answer with missing values is used but asked for again next time. The file is written whole under another
  // name and renamed, so a load cut off half way leaves no file, or the old one.
  async block(url, ctx, { keep = true } = {}) {
    const file = this.cacheFile(url);
    if (existsSync(file)) {
      const parsed = parseAscii(gunzipSync(readFileSync(file)).toString('utf8'));
      if (parsed) {
        this.stats.fromDisk++;
        return parsed;
      }
    }
    let lastError = null;
    for (let attempt = 0; attempt <= GEOS.retries; attempt++) {
      try {
        const text = await this.request(url, ctx);
        const parsed = parseAscii(text);
        if (!parsed) throw new Error('the forecast server sent something that is not a data answer');
        const complete = Object.values(parsed).every((v) => v.values.every(Number.isFinite));
        if (complete && keep) this.keepText(file, text);
        return parsed;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  }

  keepText(file, text) {
    mkdirSync(join(this.dir, 'answers'), { recursive: true });
    writeFileSync(`${file}.tmp`, gzipSync(text));
    renameSync(`${file}.tmp`, file);
  }

  // The pieces (t0, t1) the hours of a run are asked in: the current size, or an older size when every piece of it
  // is on disk already (answers kept by an older version stay readable).
  pieces(runId, variable, latSpec, lonSpec, steps) {
    for (const size of GEOS.legacySteps) {
      const old = cutHours(steps, size);
      if (old.every(([t0, t1]) => existsSync(this.cacheFile(asciiUrl(runId, variable, t0, t1, latSpec, lonSpec))))) return old;
    }
    return cutHours(steps);
  }

  // The hourly values of one variable of one run over a lat/lon selection, 240 hours, asked in pieces at once.
  // -> Float64Array [hour][lat][lon] and the selection's sizes.
  async hours(runId, variable, latSpec, lonSpec, steps = GEOS.runHours, ctx = { priority: VISITOR }, options = {}) {
    const pieces = await Promise.all(this.pieces(runId, variable, latSpec, lonSpec, steps).map(([t0, t1]) => this.block(asciiUrl(runId, variable, t0, t1, latSpec, lonSpec), ctx, options).then((p) => p[variable])));
    const [, nlat, nlon] = pieces[0].dims;
    const values = new Float64Array(steps * nlat * nlon);
    let at = 0;
    for (const p of pieces) {
      values.set(p.values, at);
      at += p.values.length;
    }
    return { values, nt: steps, nlat, nlon };
  }

  // The run list, fetched at most every listingMs. A failure keeps the last list (or none: the clock decides).
  async listing() {
    if (this.listed && this.now() - this.listed.at < GEOS.listingMs) return this.listed.runs;
    try {
      const runs = parseListing(await this.request(listingUrl()));
      if (runs.size) this.listed = { at: this.now(), runs };
    } catch (error) {
      this.noteError('run list', error);
      this.log(`GEOS run list: ${error.message}`);
    }
    return this.listed?.runs ?? null;
  }

  // ---------- one cell ----------

  // The newest readable run on record for a cell: { runMs, runTime, days: { start, n, tmax, tmin, rain, wind },
  // vars } or null. Synchronous: what the engine reads (through src/forecast-world.js) after `ensure`.
  runFor(cellId, nowMs = this.now()) {
    const runs = this.records.get(cellId);
    if (!runs) return null;
    let best = null;
    for (const rec of runs.values()) if (readable(rec.runMs, nowMs) && (!best || rec.runMs > best.runMs)) best = rec;
    return best ? { runMs: best.runMs, runTime: runTimeText(best.runMs), days: best.days, vars: [...best.vars] } : null;
  }

  hasRun(cellId, runMs, vars) {
    const rec = this.records.get(cellId)?.get(runIdOf(runMs));
    return Boolean(rec && vars.every((v) => rec.vars.has(v)));
  }

  // Is a load for this cell running now? -> { since (ms), vars } of the oldest such load, or null.
  loadingFor(cellId) {
    let out = null;
    for (const [key, job] of this.pending) if (key.startsWith(`${cellId}|`) && (!out || job.startedAt < out.since)) out = { since: job.startedAt, vars: key.split('|')[2].split(',') };
    return out;
  }

  // Load what a cell needs from the newest readable run (the one before it when the newest cannot be had).
  // vars: GEOS variables (VARS_FOR). background: a load ahead of time (lowest priority, not counted against
  // visitors). -> the record. Throws data_unavailable when no readable run can be loaded.
  async ensure(cell, vars, { background = false } = {}) {
    const now = this.now();
    const listed = await this.listing();
    const runs = readableRuns(now, listed);
    if (!runs.length) throw forecastUnavailable('the forecast server lists no run that is out yet');
    let lastError = null;
    for (const runMs of runs) {
      if (this.hasRun(cell.id, runMs, vars)) return this.runFor(cell.id, now);
      try {
        await this.load(cell, runMs, vars, { background });
        return this.runFor(cell.id, now);
      } catch (error) {
        lastError = error;
        if (error instanceof VenueError && /many new/.test(error.message)) throw error;
      }
    }
    throw lastError instanceof VenueError ? lastError : forecastUnavailable('the forecast server did not answer');
  }

  // Put a cell's hours of one run on record (merged with what is there: two loads of different variables of one
  // cell may run at once).
  keepRecord(cell, runMs, hourly) {
    const runId = runIdOf(runMs);
    const runs = this.records.get(cell.id) ?? new Map();
    const merged = { ...(runs.get(runId)?.hourly ?? {}), ...hourly };
    const days = daysFromHours({ runMs, lon: cell.lon, hourly: merged });
    runs.set(runId, { runMs, cell, vars: new Set(Object.keys(merged)), hourly: merged, days });
    // Keep the two newest runs of a cell; and at most `keep` cells in memory (the answers stay on disk).
    for (const id of [...runs.keys()].sort().slice(0, -2)) runs.delete(id);
    this.records.delete(cell.id);
    this.records.set(cell.id, runs);
    while (this.records.size > this.keep) this.records.delete(this.records.keys().next().value);
    if (!this.newestRun || runMs > this.newestRun) this.newestRun = runMs;
    return days;
  }

  load(cell, runMs, vars, { background = false } = {}) {
    const runId = runIdOf(runMs);
    const key = `${cell.id}|${runId}|${[...vars].sort().join(',')}`;
    const pending = this.pending.get(key);
    if (pending) {
      if (!background && pending.ctx.priority !== VISITOR) {
        pending.ctx.priority = VISITOR; // a visitor wants it now: its queued requests jump the background ones
        this.pump();
      }
      return pending;
    }
    if (!background) {
      const hourAgo = this.now() - HOUR_MS;
      this.newLoads = this.newLoads.filter((at) => at > hourAgo);
      if (this.newLoads.length >= this.maxNewCellsPerHour) throw forecastUnavailable('the venue is loading many new forecasts', 600);
      this.newLoads.push(this.now());
    }
    const ctx = { priority: background ? BACKGROUND : VISITOR };
    const job = (async () => {
      const have = this.records.get(cell.id)?.get(runId)?.hourly ?? {};
      const hourly = {};
      // Every variable's pieces are asked at once (the queue keeps at most `concurrent` in flight); the first
      // variable's pieces are queued first.
      await Promise.all(vars.filter((v) => !have[v]).map(async (v) => {
        try {
          hourly[v] = Array.from((await this.hours(runId, v, String(latIndex(cell.lat)), String(lonIndex(cell.lon)), GEOS.runHours, ctx)).values);
        } catch (error) {
          this.noteError(`${v} ${cell.id} ${runId}`, error);
          this.log(`GEOS ${v} ${cell.id} ${runId}: ${error.message}`);
          throw forecastUnavailable('the forecast server did not answer', 120);
        }
      }));
      const days = this.keepRecord(cell, runMs, hourly);
      this.log(`GEOS ${cell.id} ${runId}: ${[...vars].join(',')} loaded${background ? ' ahead' : ''}, ${days.n} days`);
    })().finally(() => this.pending.delete(key));
    job.ctx = ctx;
    job.startedAt = this.now();
    job.catch(() => {}); // the caller sees the failure; nothing unhandled when nobody waits
    this.pending.set(key, job);
    return job;
  }

  // ---------- many cells, in the background ----------

  // Is every piece of a cell's run of `variable` on disk?
  onDisk(runId, variable, cell) {
    const [la, lo] = [String(latIndex(cell.lat)), String(lonIndex(cell.lon))];
    return this.pieces(runId, variable, la, lo, GEOS.runHours).every(([t0, t1]) => existsSync(this.cacheFile(asciiUrl(runId, variable, t0, t1, la, lo))));
  }

  // Load one run for many cells at background priority, a box of cells per request (boxesOf). Cells already on
  // record are skipped, cells whose answers are all on disk are read from disk. Each cell's hours are kept on disk
  // as one-cell answers, so a visitor's later load of the cell reads them. One failed box does not stop the others.
  // -> { loaded, failed, requests } (cells, cells, requests sent).
  async loadMany(cells, runMs, vars, { maxPoints = GEOS.boxMaxPoints } = {}) {
    const runId = runIdOf(runMs);
    const before = this.stats.requests;
    let loaded = 0;
    let failed = 0;
    const todo = [];
    for (const cell of cells) {
      if (this.hasRun(cell.id, runMs, vars)) continue;
      if (vars.every((v) => this.onDisk(runId, v, cell))) {
        await this.load(cell, runMs, vars, { background: true }).then(() => loaded++, () => failed++);
      } else todo.push(cell);
    }
    const ctx = { priority: BACKGROUND };
    for (const box of boxesOf(todo, maxPoints)) {
      const latSpec = box.lat0 === box.lat1 ? String(box.lat0) : `${box.lat0}:2:${box.lat1}`;
      const lonSpec = box.lon0 === box.lon1 ? String(box.lon0) : `${box.lon0}:2:${box.lon1}`;
      const hourly = new Map(box.cells.map((c) => [c.id, {}]));
      try {
        for (const v of vars) {
          const pieces = cutHours();
          const parts = await Promise.all(pieces.map(([t0, t1]) => this.block(asciiUrl(runId, v, t0, t1, latSpec, lonSpec), ctx, { keep: false }).then((p) => p[v])));
          for (const cell of box.cells) {
            const li = (latIndex(cell.lat) - box.lat0) / (box.lat0 === box.lat1 ? 1 : 2);
            const lj = (lonIndex(cell.lon) - box.lon0) / (box.lon0 === box.lon1 ? 1 : 2);
            const all = [];
            parts.forEach((p, n) => {
              const [nt, nlat, nlon] = p.dims;
              const own = [];
              for (let k = 0; k < nt; k++) own.push(p.values[(k * nlat + li) * nlon + lj]);
              const text = pointAnswer(v, own);
              const [t0, t1] = pieces[n];
              if (text) this.keepText(this.cacheFile(asciiUrl(runId, v, t0, t1, String(latIndex(cell.lat)), String(lonIndex(cell.lon)))), text);
              all.push(...own);
            });
            hourly.get(cell.id)[v] = all;
          }
        }
      } catch (error) {
        failed += box.cells.length;
        this.noteError(`box ${box.cells.length} cells ${runId}`, error);
        this.log(`GEOS box of ${box.cells.length} cells ${runId}: ${error.message}`);
        continue;
      }
      for (const cell of box.cells) this.keepRecord(cell, runMs, hourly.get(cell.id));
      loaded += box.cells.length;
    }
    return { loaded, failed, requests: this.stats.requests - before };
  }
}
