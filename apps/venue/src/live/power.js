// NASA POWER as the live venue's weather source (API.md version 4, parts B and D). Node only; the public demo build
// never ships this file.
//
// One grid cell, one record. A cell's record is asked for at the cell's centre, once, and kept on disk for good; a
// refresh asks only for the latest days and adds them. Requests go out one at a time, at least `gapMs` apart, to
// power.larc.nasa.gov only, with a plain client name and nothing else about who is asking.
//
// Daily table (local solar days, POWER's default, the same request the cleared demo's tables came from), from
// 1981-01-01: tmax, tmin (C), rain (mm), snow (cm; POWER's snowfall in mm of water, counted 1 mm = 1 cm), wind and
// gust (km/h; both the day's highest hourly wind speed), swing (C), rh (%), cloud (%), sun (kWh per square metre),
// pres (hPa). Hourly table (UTC hours), from 2015-01-01: temp (C), rain (mm in the hour), wind (km/h), pres (hPa),
// snow (cm in the hour, 1 mm of water = 1 cm); `gust` is empty, POWER has none.
// Missing values are NaN. The newest days are missing until POWER publishes them (data/live/NOTES.md has the
// measured delays): a table simply ends where the published values end.
//
// First published value stands: a refresh fills days that were missing and never changes a value already stored,
// so a contract cannot settle twice on two versions of a day.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { VenueError, DAY_MS, isoToMs, msToIso } from '../util.js';
import { HOUR_MS } from '../hourly.js';

export const POWER = {
  origin: 'https://power.larc.nasa.gov',
  client: 'venue-server/1.0',
  dailyStart: '1981-01-01',
  hourlyStart: '2015-01-01',
  daily: ['T2M_MAX', 'T2M_MIN', 'PRECTOTCORR', 'PRECSNO', 'WS10M_MAX', 'RH2M', 'CLOUD_AMT', 'ALLSKY_SFC_SW_DWN', 'PS'],
  hourly: ['T2M', 'PRECTOTCORR', 'WS10M', 'PS', 'PRECSNO'],
  gapMs: 2000,
  timeoutMs: 120000,
  refreshDays: { daily: 120, hourly: 12 }, // how far back a refresh asks: past the slowest column's delay
  minDays: 3650, // a daily record shorter than ten years is not a record
};
export const DAILY_COLUMNS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'swing', 'rh', 'cloud', 'sun', 'pres'];
export const HOURLY_CELL_COLUMNS = ['temp', 'rain', 'wind', 'gust', 'pres', 'snow'];
const FILE_VERSION = 1;

const compact = (iso) => iso.replaceAll('-', '');
const roundTo = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp + 0;

export function dailyUrl(cell, start, end) {
  const query = new URLSearchParams({ parameters: POWER.daily.join(','), community: 'RE', latitude: String(cell.lat), longitude: String(cell.lon), start: compact(start), end: compact(end), format: 'CSV' });
  return `${POWER.origin}/api/temporal/daily/point?${query}`;
}
export function hourlyUrl(cell, start, end) {
  const query = new URLSearchParams({ parameters: POWER.hourly.join(','), community: 'RE', latitude: String(cell.lat), longitude: String(cell.lon), start: compact(start), end: compact(end), format: 'CSV', 'time-standard': 'UTC' });
  return `${POWER.origin}/api/temporal/hourly/point?${query}`;
}

// POWER's CSV: a header block, then one line of column names, then one line per day or hour. -999 = missing.
// -> { names, rows } with rows of numbers (NaN = missing); null when the text is not such a file.
export function parsePowerCsv(text) {
  const lines = String(text).split(/\r?\n/);
  const at = lines.findIndex((line) => line.trim() === '-END HEADER-');
  if (at < 0 || at + 1 >= lines.length) return null;
  const names = lines[at + 1].split(',').map((name) => name.trim());
  const rows = [];
  for (let i = at + 2; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const row = lines[i].split(',').map(Number);
    if (row.length !== names.length) return null;
    rows.push(row.map((v) => (v === -999 || !Number.isFinite(v) ? NaN : v)));
  }
  return rows.length ? { names, rows } : null;
}

// Rows must be one per step, in order, with no gap; the table then is a fixed grid from its first row.
function gridColumns(parsed, keys, stepMs, msOf) {
  const { names, rows } = parsed;
  const col = Object.fromEntries(names.map((name, i) => [name, i]));
  for (const key of keys) if (!(key in col)) return null;
  const startMs = msOf(rows[0], col);
  for (let i = 0; i < rows.length; i++) if (msOf(rows[i], col) !== startMs + i * stepMs) return null;
  // The table ends at the last row that has any value.
  let n = rows.length;
  while (n > 0 && keys.every((key) => Number.isNaN(rows[n - 1][col[key]]))) n--;
  const read = (key, scale, dp) => {
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const v = rows[i][col[key]];
      out[i] = Number.isNaN(v) ? NaN : roundTo(v * scale, dp);
    }
    return out;
  };
  return { startMs, n, read };
}

const swingOf = (tmax) => {
  const out = new Float64Array(tmax.length).fill(NaN);
  for (let i = 1; i < tmax.length; i++) if (Number.isFinite(tmax[i]) && Number.isFinite(tmax[i - 1])) out[i] = roundTo(Math.abs(tmax[i] - tmax[i - 1]), 1);
  return out;
};

const cellMeta = (cell) => ({ id: cell.id, name: `grid cell ${cell.lat}, ${cell.lon}`, lat: cell.lat, lon: cell.lon, dataLat: cell.lat, dataLon: cell.lon });

// A daily answer -> a daily table in the engine's shape (the cleared demo's rounding: one decimal; wind in km/h),
// plus the sky and air columns. Null when the text is not a daily answer.
export function dailyTableFromCsv(text, cell) {
  const parsed = parsePowerCsv(text);
  if (!parsed) return null;
  const grid = gridColumns(parsed, POWER.daily, DAY_MS, (row, col) => Date.UTC(row[col.YEAR], row[col.MO] - 1, row[col.DY]));
  if (!grid || grid.n < 1) return null;
  const tmax = grid.read('T2M_MAX', 1, 1);
  const wind = grid.read('WS10M_MAX', 3.6, 1);
  return {
    ...cellMeta(cell), source: 'nasa-power', start: msToIso(grid.startMs), n: grid.n,
    tmax, tmin: grid.read('T2M_MIN', 1, 1), rain: grid.read('PRECTOTCORR', 1, 1), snow: grid.read('PRECSNO', 1, 1), wind, gust: wind, swing: swingOf(tmax),
    rh: grid.read('RH2M', 1, 1), cloud: grid.read('CLOUD_AMT', 1, 1), sun: grid.read('ALLSKY_SFC_SW_DWN', 1, 2), pres: grid.read('PS', 10, 1),
  };
}

// An hourly answer -> an hourly table in the shape src/hourly.js reads. Null when the text is not one.
export function hourlyTableFromCsv(text, cell) {
  const parsed = parsePowerCsv(text);
  if (!parsed) return null;
  const grid = gridColumns(parsed, POWER.hourly, HOUR_MS, (row, col) => Date.UTC(row[col.YEAR], row[col.MO] - 1, row[col.DY], row[col.HR]));
  if (!grid || grid.n < 1) return null;
  return {
    place: cell.id, station: null, source: 'nasa-power-hourly', pressureKind: 'surface', lat: cell.lat, lon: cell.lon,
    start: new Date(grid.startMs).toISOString().slice(0, 13), startMs: grid.startMs, n: grid.n,
    temp: grid.read('T2M', 1, 2), rain: grid.read('PRECTOTCORR', 1, 2), wind: grid.read('WS10M', 3.6, 1), gust: new Float64Array(grid.n).fill(NaN),
    pres: grid.read('PS', 10, 1), snow: grid.read('PRECSNO', 1, 2),
  };
}

const KINDS = {
  daily: { columns: DAILY_COLUMNS, stepMs: DAY_MS, startMs: (t) => isoToMs(t.start), fromCsv: dailyTableFromCsv, url: dailyUrl, first: POWER.dailyStart },
  hourly: { columns: HOURLY_CELL_COLUMNS, stepMs: HOUR_MS, startMs: (t) => t.startMs, fromCsv: hourlyTableFromCsv, url: hourlyUrl, first: POWER.hourlyStart },
};

// Add a newer answer to a stored table. Values already stored stay; missing ones are filled; the table grows.
// -> { table, changed }; the table is a new object when anything changed (caches keyed by the table then renew).
export function mergeTables(kind, old, fresh) {
  const { columns, stepMs, startMs } = KINDS[kind];
  const offset = Math.round((startMs(fresh) - startMs(old)) / stepMs);
  const n = Math.max(old.n, offset + fresh.n);
  let changed = n !== old.n;
  const next = { ...old, n };
  for (const key of columns) {
    if (kind === 'daily' && key === 'swing') continue;
    const column = new Float64Array(n).fill(NaN);
    column.set(old[key].subarray(0, old.n));
    for (let i = Math.max(0, -offset); i < fresh.n; i++) {
      const at = offset + i;
      if (Number.isNaN(column[at]) && !Number.isNaN(fresh[key][i])) {
        column[at] = fresh[key][i];
        changed = true;
      }
    }
    next[key] = column;
  }
  if (!changed) return { table: old, changed: false };
  if (kind === 'daily') {
    next.gust = next.wind;
    next.swing = swingOf(next.tmax);
  }
  return { table: next, changed: true };
}

function encode(kind, table, stamps) {
  const columns = {};
  for (const key of KINDS[kind].columns) columns[key] = Array.from(table[key].subarray(0, table.n), (v) => (Number.isNaN(v) ? null : v));
  return gzipSync(JSON.stringify({ version: FILE_VERSION, kind, cell: { id: table.id ?? table.place, lat: table.lat, lon: table.lon }, start: table.start, n: table.n, ...stamps, columns }));
}

function decode(kind, buffer) {
  const doc = JSON.parse(gunzipSync(buffer).toString('utf8'));
  if (doc.version !== FILE_VERSION || doc.kind !== kind) throw new Error('not a cell table of this kind and version');
  const column = (key) => Float64Array.from(doc.columns[key], (v) => (v === null ? NaN : v));
  const cols = Object.fromEntries(KINDS[kind].columns.map((key) => [key, column(key)]));
  if (kind === 'daily') return { table: { ...cellMeta(doc.cell), source: 'nasa-power', start: doc.start, n: doc.n, ...cols, gust: cols.wind }, doc };
  return { table: { place: doc.cell.id, station: null, source: 'nasa-power-hourly', pressureKind: 'surface', lat: doc.cell.lat, lon: doc.cell.lon, start: doc.start, startMs: Date.parse(`${doc.start}:00:00Z`), n: doc.n, ...cols }, doc };
}

async function defaultFetchText(url) {
  // Node's fetch asks for a compressed answer and unpacks it by itself.
  const res = await fetch(url, { headers: { 'user-agent': POWER.client, accept: 'text/csv' }, signal: AbortSignal.timeout(POWER.timeoutMs) });
  if (!res.ok) throw new Error(`the data source answered HTTP ${res.status}`);
  return res.text();
}

const unavailable = (cell, why) => new VenueError('data_unavailable', `There is no weather record for the grid cell at ${cell.lat}, ${cell.lon} right now (${why}), so it cannot be quoted. Try again in a minute.`);

export class PowerSource {
  // dir: where cell tables are kept (one small gzipped file per cell and kind). fetchText(url) -> the answer's text
  // (tests hand in a fake, so no test touches the network). now, sleep: the clock and the wait between requests.
  // maxNewCellsPerHour: a brake, so a visitor typing coordinates cannot turn the venue into a crawler.
  constructor({ dir, fetchText = defaultFetchText, now = Date.now, sleep = (ms) => new Promise((done) => setTimeout(done, ms)), gapMs = POWER.gapMs, maxNewCellsPerHour = 120, keep = { daily: 48, hourly: 12 }, log = () => {} }) {
    this.dir = dir;
    this.fetchText = fetchText;
    this.now = now;
    this.sleep = sleep;
    this.gapMs = gapMs;
    this.maxNewCellsPerHour = maxNewCellsPerHour;
    this.keep = keep;
    this.log = log;
    this.memory = { daily: new Map(), hourly: new Map() }; // cell id -> table, most recently used last
    this.onDisk = { daily: new Set(), hourly: new Set() };
    this.pending = new Map();
    this.queue = Promise.resolve();
    this.lastAt = -Infinity;
    this.newCells = [];
    this.stats = { requests: 0, bytes: 0, failures: 0 };
    this.lastError = null; // { at, what, message } of the last request the source failed, for GET /healthz
    // What the engine reads tables through: has(id) and get(id), like the replay's stores.
    this.tables = { has: (id) => this.has('daily', id), get: (id) => this.get('daily', id) };
    this.hourlyTables = { has: (id) => this.has('hourly', id), get: (id) => this.get('hourly', id) };
  }

  file(kind, id) {
    return join(this.dir, kind, `${id.replace(/^c:/, '').replace(',', '_')}.json.gz`);
  }

  // How many records are on disk, both kinds.
  diskCount() {
    let count = 0;
    for (const kind of ['daily', 'hourly']) {
      try {
        count += readdirSync(join(this.dir, kind)).filter((name) => name.endsWith('.json.gz')).length;
      } catch {
        // the folder is made with the first record
      }
    }
    return count;
  }

  noteError(what, error) {
    this.lastError = { at: new Date(this.now()).toISOString(), what, message: String(error.message).replace(/'\/[^']*'/g, "'(a file)'").slice(0, 200) }; // no host paths on /healthz
  }

  has(kind, id) {
    if (this.memory[kind].has(id) || this.onDisk[kind].has(id)) return true;
    if (!/^c:-?[\d.]+,-?[\d.]+$/.test(String(id)) || !existsSync(this.file(kind, id))) return false;
    this.onDisk[kind].add(id);
    return true;
  }

  // The table, from memory or from its file. Undefined when the cell has never been loaded.
  get(kind, id) {
    const memory = this.memory[kind];
    let table = memory.get(id);
    if (table) {
      memory.delete(id);
      memory.set(id, table);
      return table;
    }
    if (!this.has(kind, id)) return undefined;
    ({ table } = decode(kind, readFileSync(this.file(kind, id))));
    this.remember(kind, id, table);
    return table;
  }

  remember(kind, id, table) {
    const memory = this.memory[kind];
    memory.delete(id);
    memory.set(id, table);
    while (memory.size > this.keep[kind]) memory.delete(memory.keys().next().value);
  }

  save(kind, id, table, stamps) {
    mkdirSync(join(this.dir, kind), { recursive: true });
    const file = this.file(kind, id);
    writeFileSync(`${file}.tmp`, encode(kind, table, stamps));
    renameSync(`${file}.tmp`, file);
    this.onDisk[kind].add(id);
    this.remember(kind, id, table);
  }

  // One request at a time, at least gapMs after the one before.
  request(url) {
    const run = this.queue.then(async () => {
      const wait = this.lastAt + this.gapMs - this.now();
      if (wait > 0) await this.sleep(wait);
      this.stats.requests++;
      try {
        const text = await this.fetchText(url);
        this.stats.bytes += text.length;
        return text;
      } catch (error) {
        this.stats.failures++;
        throw error;
      } finally {
        this.lastAt = this.now();
      }
    });
    this.queue = run.catch(() => {});
    return run;
  }

  today() {
    return msToIso(this.now());
  }

  // The cell's table: from memory, from its file, or (once) from POWER. Throws data_unavailable when it cannot be had.
  async ensure(kind, cell) {
    if (this.has(kind, cell.id)) return this.get(kind, cell.id);
    const key = `${kind}|${cell.id}`;
    if (!this.pending.has(key)) {
      const hourAgo = this.now() - 3600000;
      this.newCells = this.newCells.filter((at) => at > hourAgo);
      if (this.newCells.length >= this.maxNewCellsPerHour) throw new VenueError('data_unavailable', 'The venue is loading many new grid cells right now. Try again in a few minutes, or pick a place that is already loaded.');
      this.newCells.push(this.now());
      const load = (async () => {
        let table;
        try {
          table = KINDS[kind].fromCsv(await this.request(KINDS[kind].url(cell, KINDS[kind].first, this.today())), cell);
        } catch (error) {
          this.log(`POWER ${kind} ${cell.id}: ${error.message}`);
          this.noteError(`${kind} ${cell.id}`, error);
          throw unavailable(cell, 'the data source did not answer');
        }
        if (!table || (kind === 'daily' && table.n < POWER.minDays)) throw unavailable(cell, 'the data source has no usable record for it');
        this.save(kind, cell.id, table, { fetchedAt: this.now(), refreshedAt: this.now() });
        this.log(`POWER ${kind} ${cell.id}: loaded ${table.n} ${kind === 'daily' ? 'days' : 'hours'} from ${table.start}`);
        return table;
      })().finally(() => this.pending.delete(key));
      this.pending.set(key, load);
    }
    return this.pending.get(key);
  }

  // Ask for the latest days of a stored cell and add what is new. -> true when the table gained anything.
  // A failure leaves the stored table as it is and answers false.
  async refresh(kind, cell) {
    const old = this.get(kind, cell.id);
    if (!old) return false;
    const today = this.today();
    // From far enough back to pass the slowest column's delay, and from before the table's end if the table has
    // not been refreshed for longer than that, so a refresh never leaves a gap.
    const tableEnd = KINDS[kind].startMs(old) + (old.n - 1) * KINDS[kind].stepMs;
    const from = msToIso(Math.min(isoToMs(today) - POWER.refreshDays[kind] * DAY_MS, tableEnd - (kind === 'daily' ? POWER.refreshDays.daily : 2) * DAY_MS));
    let fresh;
    try {
      fresh = KINDS[kind].fromCsv(await this.request(KINDS[kind].url(cell, from, today)), cell);
    } catch (error) {
      this.log(`POWER ${kind} refresh ${cell.id}: ${error.message}`);
      this.noteError(`${kind} refresh ${cell.id}`, error);
      return false;
    }
    if (!fresh) return false;
    const { table, changed } = mergeTables(kind, old, fresh);
    if (changed) this.save(kind, cell.id, table, { refreshedAt: this.now() });
    return changed;
  }
}
