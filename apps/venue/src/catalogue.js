// Places, tables, windows and markets. A market is one reading and nothing else (API.md version 3): it has no
// window and does not open or close. Timing, place, line, side and size belong to the quote request; a contract
// (market + place + line + window) is made by the venue the first time it is quoted.

import { readPlaces, tableExists, readTable, HOURLY_DIR } from './loader.js';
import { READINGS, HOURLY_MAX_DAYS } from './readings.js';
import { HourlyStore, HOUR_MS, cutHourly, buildHourlySample, lastDay } from './hourly.js';
import { buildSample, chanceOf, cutTable, pickLines, idxOf } from './pricing.js';
import { samplesV2, basisOfV2, chanceOfV2 } from './chance-v2.js';
import { DAY_MS, addDays, diffDays, isoToMs, msToIso, isIsoDate } from './util.js';
import { cellOf, cellFromId } from './cells.js';

// Short place codes for contract keys. A place file may carry its own `code`; otherwise three letters of the id.
const PLACE_CODES = {
  london: 'LON', paris: 'PAR', madrid: 'MAD', tokyo: 'TYO', seoul: 'SEL', singapore: 'SIN', mumbai: 'BOM', delhi: 'DEL',
  dubai: 'DXB', sydney: 'SYD', saopaulo: 'SAO', lagos: 'LOS', mexicocity: 'MEX', toronto: 'YTO', newyork: 'NYC', miami: 'MIA',
};

// Tier A needs this much lead; a custom window longer than CUSTOM_LONG_DAYS is tier B at any lead.
export const TIER_A_LEAD_DAYS = 14;
export const CUSTOM_LONG_DAYS = 100;
export const CUSTOM_MAX_DAYS = 366;
export const MAX_WINDOW_HOURS = 72;
export const HOUR_BLOCK = 6; // the standard hour window: 00, 06, 12 and 18 UTC, six hours each

export const TIER_TEXT = {
  A: 'Tier A: priced from past weather, and that price passed a walk-forward backtest for this lead. Normal margin and size.',
  B: 'Tier B: data exists but no price has yet held up for this reading, lead or window. The house adds a surcharge and backs it with a small vault limit.',
  C: 'Tier C: no settlement source is named yet. Listed for the menu only; nobody can fill it.',
};

// How many standard windows of each kind are offered as presets ahead of the clock.
export const PRESETS = { day: 14, week: 6, month: 6, season: 4, hourDays: 3 };
export const WINDOW_KINDS = [
  { kind: 'day', label: 'One day' }, { kind: 'week', label: 'Week' }, { kind: 'month', label: 'Month' },
  { kind: 'season', label: 'Season (calendar quarter)' }, { kind: 'custom', label: 'Custom dates' }, { kind: 'hours', label: 'Hours (UTC)' },
];

// ---------- data ----------

// Daily tables, read through the loader the first time a place is asked for.
class TableStore {
  constructor() {
    this.cache = new Map();
  }

  has(id) {
    return this.cache.has(id) || tableExists(id);
  }

  get(id) {
    if (!this.cache.has(id)) {
      const table = readTable(id);
      if (table === undefined) return undefined;
      this.cache.set(id, table);
    }
    return this.cache.get(id);
  }
}

let cached = null;
// Places and their tables, through the loader (src/loader.js): the venue's own places list when present, else the
// cleared demo's city list. `hourly` holds the hourly station tables, each read only when first needed.
export function loadData() {
  if (!cached) cached = { cities: readPlaces(), tables: new TableStore(), hourly: new HourlyStore(HOURLY_DIR) };
  return cached;
}

// ---------- windows ----------

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => msToIso(Date.UTC(y, m - 1, d));
const compact = (date) => date.replaceAll('-', '');
const dayLabel = (date) => {
  const d = new Date(isoToMs(date));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
};

// Day-based windows carry null hour fields (API.md 3.1).
const NO_HOURS = { startHour: null, hours: null };

// A run of whole UTC hours. `start` and `end` are the dates of its first and last hour; `days` counts the calendar
// days it touches. The four standard six-hour blocks of a day are presets; any other run is custom.
export function hourWindow(date, startHour, hours) {
  const firstMs = isoToMs(date) + startHour * HOUR_MS;
  const end = msToIso(firstMs + (hours - 1) * HOUR_MS);
  const until = new Date(firstMs + hours * HOUR_MS);
  const untilDate = until.toISOString().slice(0, 10);
  const untilText = `${untilDate === date ? '' : `${dayLabel(untilDate)} `}${pad(until.getUTCHours())}:00`;
  return {
    kind: 'hours', code: `${compact(date)}H${pad(startHour)}x${hours}`,
    label: `${dayLabel(date)} ${pad(startHour)}:00 to ${untilText} UTC (${hours} hour${hours === 1 ? '' : 's'})`,
    start: date, end, days: diffDays(end, date) + 1, preset: hours === HOUR_BLOCK && startHour % HOUR_BLOCK === 0, startHour, hours,
  };
}

// The hours a window covers, for the hourly table: { start, startHour, hours }. A day-based window is all its hours.
export const hourSpan = (window) => (window.kind === 'hours' ? { start: window.start, startHour: window.startHour, hours: window.hours } : { start: window.start, startHour: 0, hours: window.days * 24 });

// True when `next` starts exactly where `prev` ends (strips).
export function follows(prev, next) {
  if (prev.kind !== next.kind) return false;
  if (prev.kind !== 'hours') return next.start === addDays(prev.end, 1);
  return isoToMs(next.start) + next.startHour * HOUR_MS === isoToMs(prev.start) + (prev.startHour + prev.hours) * HOUR_MS;
}

function dayWindow(date) {
  const label = `${WEEKDAYS[new Date(isoToMs(date)).getUTCDay()]} ${dayLabel(date)}`;
  return { kind: 'day', code: compact(date), label, start: date, end: date, days: 1, preset: true, ...NO_HOURS };
}

// ISO week (Monday to Sunday) holding a date.
function weekWindow(date) {
  const ms = isoToMs(date);
  const monday = ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY_MS;
  const thursday = new Date(monday + 3 * DAY_MS);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS)) + 1;
  const start = msToIso(monday);
  return { kind: 'week', code: `${year}W${pad(week)}`, label: `Week ${week} of ${year}`, start, end: addDays(start, 6), days: 7, preset: true, ...NO_HOURS };
}

function monthWindow(year, month) {
  const start = iso(year, month, 1);
  const end = iso(year, month + 1, 0);
  return { kind: 'month', code: `${year}M${pad(month)}`, label: `${MONTHS[month - 1]} ${year}`, start, end, days: diffDays(end, start) + 1, preset: true, ...NO_HOURS };
}

// A season is a calendar quarter.
function seasonWindow(year, quarter) {
  const firstMonth = quarter * 3 - 2;
  const start = iso(year, firstMonth, 1);
  const end = iso(year, firstMonth + 3, 0);
  const label = `${MONTHS[firstMonth - 1].slice(0, 3)} to ${MONTHS[firstMonth + 1].slice(0, 3)} ${year}`;
  return { kind: 'season', code: `${year}Q${quarter}`, label, start, end, days: diffDays(end, start) + 1, preset: true, ...NO_HOURS };
}

const nextMonth = (y, m) => (m === 12 ? [y + 1, 1] : [y, m + 1]);
const nextQuarter = (y, q) => (q === 4 ? [y + 1, 1] : [y, q + 1]);

// The presets on a simulated date: each of the next 14 days, the next 6 weeks, the next 6 months, the next
// 4 seasons, and the four six-hour UTC blocks of each of the next 3 days. Every one starts after `simDate`. A year
// is a strip of the four seasons, not a window.
export function presetWindows(simDate) {
  const windows = [];
  for (let k = 1; k <= PRESETS.day; k++) windows.push(dayWindow(addDays(simDate, k)));
  const thisWeek = weekWindow(simDate);
  for (let k = 1; k <= PRESETS.week; k++) windows.push(weekWindow(addDays(thisWeek.start, 7 * k)));
  let [y, m] = simDate.split('-').map(Number);
  let q = Math.ceil(m / 3);
  let qy = y;
  for (let k = 0; k < PRESETS.month; k++) {
    [y, m] = nextMonth(y, m);
    windows.push(monthWindow(y, m));
  }
  for (let k = 0; k < PRESETS.season; k++) {
    [qy, q] = nextQuarter(qy, q);
    windows.push(seasonWindow(qy, q));
  }
  for (let k = 1; k <= PRESETS.hourDays; k++) {
    for (let h = 0; h < 24; h += HOUR_BLOCK) windows.push(hourWindow(addDays(simDate, k), h, HOUR_BLOCK));
  }
  return windows;
}

// Any run of dates as a window. Dates with a standard shape (one day, an ISO week, a calendar month, a calendar
// quarter) get that standard code, so the same dates are always the same contract; anything else is custom.
export function windowOf(start, days) {
  const end = addDays(start, days - 1);
  if (days === 1) return dayWindow(start);
  for (const standard of [weekWindow(start), monthWindow(Number(start.slice(0, 4)), Number(start.slice(5, 7))), seasonWindow(Number(start.slice(0, 4)), Math.ceil(Number(start.slice(5, 7)) / 3))]) {
    if (standard.start === start && standard.days === days) return standard;
  }
  return { kind: 'custom', code: `${compact(start)}D${days}`, label: `${dayLabel(start)} to ${dayLabel(end)} (${days} days)`, start, end, days, preset: false, ...NO_HOURS };
}

// A window from a code (20251118, 2025W47, 2025M12, 2026Q1, custom 20251120D3, or hours 20251112H06x6), or null
// when it is not one.
export function windowFromCode(code) {
  const text = String(code ?? '');
  let m;
  if ((m = /^(\d{4})(\d{2})(\d{2})H(\d{2})x(\d{1,2})$/.exec(text))) return hoursFrom(`${m[1]}-${m[2]}-${m[3]}`, Number(m[4]), Number(m[5]));
  if ((m = /^(\d{4})(\d{2})(\d{2})(?:D(\d{1,3}))?$/.exec(text))) {
    const start = `${m[1]}-${m[2]}-${m[3]}`;
    const days = m[4] === undefined ? 1 : Number(m[4]);
    return isIsoDate(start) && days >= 1 && days <= CUSTOM_MAX_DAYS ? windowOf(start, days) : null;
  }
  if ((m = /^(\d{4})W(\d{2})$/.exec(text))) {
    const first = weekWindow(`${m[1]}-01-04`); // 4 January is always in ISO week 1
    const win = weekWindow(addDays(first.start, 7 * (Number(m[2]) - 1)));
    return win.code === text ? win : null;
  }
  if ((m = /^(\d{4})M(\d{2})$/.exec(text))) return Number(m[2]) >= 1 && Number(m[2]) <= 12 ? monthWindow(Number(m[1]), Number(m[2])) : null;
  if ((m = /^(\d{4})Q([1-4])$/.exec(text))) return seasonWindow(Number(m[1]), Number(m[2]));
  return null;
}

function hoursFrom(date, startHour, hours) {
  if (!isIsoDate(date) || !Number.isInteger(startHour) || startHour < 0 || startHour > 23) return null;
  return Number.isInteger(hours) && hours >= 1 && hours <= MAX_WINDOW_HOURS ? hourWindow(date, startHour, hours) : null;
}

// What a request, a query or a route may send for timing -> a window, or null.
// { code }, a bare code, { start, days }, or hours: { start: "YYYY-MM-DDTHH", hours } (UTC, 1 to 72 hours).
export function windowFromSpec(spec) {
  if (typeof spec === 'string') return windowFromCode(spec);
  if (!spec || typeof spec !== 'object') return null;
  if (spec.code !== undefined && spec.code !== null && spec.code !== '') return windowFromCode(spec.code);
  if (spec.hours !== undefined && spec.hours !== null && spec.hours !== '') {
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})(?::00(?::00)?)?Z?$/.exec(String(spec.start ?? ''));
    return m && spec.days === undefined ? hoursFrom(m[1], Number(m[2]), Number(spec.hours)) : null;
  }
  const days = Number(spec.days);
  if (!isIsoDate(spec.start) || !Number.isInteger(days) || days < 1 || days > CUSTOM_MAX_DAYS) return null;
  return windowOf(spec.start, days);
}

// ---------- catalogue ----------

// Samples are cached per table for one cut date at a time, so memory stays flat as the clock moves.
const sampleCache = new WeakMap();
function sampleFor(table, simDate, reading, win) {
  const cutIdx = idxOf(table, simDate);
  let entry = sampleCache.get(table);
  if (!entry || entry.cutIdx !== cutIdx) {
    entry = { cutIdx, cut: cutTable(table, simDate), samples: new Map() };
    sampleCache.set(table, entry);
  }
  const key = `${reading.id}|${win.start}|${win.days}`;
  if (!entry.samples.has(key)) entry.samples.set(key, buildSample(entry.cut, reading, win));
  return entry.samples.get(key);
}

// The same for hourly tables: samples for one cut at a time.
const hourlySampleCache = new WeakMap();
function hourlySampleFor(table, simDate, reading, win) {
  let entry = hourlySampleCache.get(table);
  if (!entry || entry.simDate !== simDate) {
    entry = { simDate, cut: cutHourly(table, simDate), samples: new Map() };
    hourlySampleCache.set(table, entry);
  }
  const key = `${reading.id}|${win.code}`;
  if (!entry.samples.has(key)) entry.samples.set(key, buildHourlySample(entry.cut, reading.hourly, hourSpan(win)));
  return entry.samples.get(key);
}

const LINE_CACHE_MAX = 5000;

// How long after a day (or an hour) NASA POWER publishes it, in days, as measured on 2026-11-11
// (data/live/NOTES.md). `lag` is the normal delay, shown on every live reading as `settleLagDays`; `tell` is the
// date offered to a holder whose window has ended (`settlesAfter`), a day or two longer than the measured delay.
// Settlement itself waits for the values, however long they take. One table: the screens and the holder's date
// both read it.
export const LIVE_DELAY_DAYS = {
  daily: { lag: 3, tell: 3 }, hourly: { lag: 2, tell: 3 }, sun: { lag: 8, tell: 9 }, cloud: { lag: 73, tell: 75 },
};
// Live settlement (API.md version 4, item 5). A contract settles once every value of its window is published. If
// values are still missing when the source has published GRACE days past the window, the 10% rule decides (settle
// on what is there, or void). If the source falls silent, the same rule is applied HARD_STOP days after the window.
export const LIVE_GRACE_DAYS = 14;
export const LIVE_HARD_STOP_DAYS = 150;

export class Catalogue {
  // hourly: has(id) and get(id) for hourly tables (a Map works). Left out, the venue's own hourly folder.
  // readings: the list of readings (replay: READINGS; live: LIVE_READINGS).
  // live: places are grid cells (src/cells.js). `cities` are then names for cells; `tables` and `hourly` hold cell
  // tables by cell id, and a cell becomes a place the first time it is asked for (cellPlace).
  constructor({ cities, tables, hourly, readings = READINGS, live = false }) {
    this.live = live;
    this.readings = readings;
    this.tables = tables;
    this.hourly = hourly ?? (live ? new Map() : loadData().hourly);
    this.places = new Map(); // id -> { id, code, name, country, lat, lon, hourly }
    this.placeByCode = new Map();
    this.named = []; // live only: the named places, each an alias of the cell it lies in
    for (const c of cities) {
      if (!c?.id || (!live && !tables.has(c.id))) continue; // replay: a place with no daily table cannot be priced or settled
      if (live && !(Number.isFinite(c.lat) && Number.isFinite(c.lon))) continue;
      let code = String(c.code ?? PLACE_CODES[c.id] ?? c.id.replace(/[^a-z0-9]/gi, '').slice(0, 3)).toUpperCase();
      for (let n = 2; this.placeByCode.has(code); n++) code = `${code.replace(/\d+$/, '')}${n}`;
      if (live) {
        const named = { id: c.id, code, name: c.name ?? c.id, country: c.country ?? '', lat: c.lat, lon: c.lon, tz: c.tz ?? null, cell: cellOf(c.lat, c.lon) };
        this.named.push(named);
        this.placeByCode.set(code, named);
        continue;
      }
      const place = { id: c.id, code, name: c.name ?? c.id, country: c.country ?? '', lat: c.lat ?? null, lon: c.lon ?? null, hourly: Boolean(this.hourly.has(c.id)) };
      this.places.set(place.id, place);
      this.placeByCode.set(code, place);
    }
    // One market per reading. Activity is counted here as trades happen.
    this.markets = new Map(readings.map((reading) => [reading.id, {
      id: reading.id, reading, requests: 0, trades: 0,
      byPlace: new Map(), // place id -> { openInterest (cents), trades }
      windows: new Map(), // preset code -> { openInterest (cents), trades }
    }]));
    this.lineCache = new Map(); // `${reading}|${place}|${window code}` -> suggested lines
    if (live) {
      this.dataEnd = null; // live tables grow; a window may end after them and settles when its days arrive
      return;
    }
    const first = this.places.values().next().value;
    const anyTable = tables.get(first.id);
    this.dataEnd = addDays(anyTable.start, anyTable.n - 1);
  }

  // Live: a named place by id or code, or null.
  namedPlace(ref) {
    const text = String(ref ?? '');
    return this.named.find((n) => n.id === text) ?? (this.live ? this.placeByCode.get(text.toUpperCase()) ?? null : null);
  }

  // Live: the place for a grid cell, made the first time the cell is asked for. Contracts are keyed by it, so every
  // name and every point in the cell is the same contract. Null when the id is not a cell's.
  cellPlace(cellId) {
    const known = this.places.get(cellId);
    if (known) return known;
    const cell = cellFromId(cellId);
    if (!cell) return null;
    const alias = this.named.find((n) => n.cell.id === cell.id) ?? null;
    const place = {
      id: cell.id, code: cell.id, name: alias ? `${alias.name} (grid cell ${cell.lat}, ${cell.lon})` : `grid cell ${cell.lat}, ${cell.lon}`,
      country: alias?.country ?? '', lat: cell.lat, lon: cell.lon, hourly: true, cell, alias: alias?.id ?? null,
    };
    this.places.set(place.id, place);
    return place;
  }

  // The first date on which a contract can no longer be bought: its window's start. Live daily tables hold local
  // solar days, and east of Greenwich the local day begins before 00:00 UTC, so there a day-based window closes one
  // UTC day earlier; nobody can then buy a day that has already begun where it is measured.
  saleCloseDate(reading, placeId, window) {
    if (!this.live || this.usesHourly(reading, window)) return window.start;
    return (this.places.get(placeId)?.lon ?? 0) > 0 ? addDays(window.start, -1) : window.start;
  }

  // Live: the delay row of a reading on a window: hourly readings and hour windows read the hourly table, the sky
  // readings their own daily column, everything else the ordinary daily record. No window: the reading alone.
  delayRow(reading, window) {
    if (window ? this.usesHourly(reading, window) : reading.hourlyOnly) return LIVE_DELAY_DAYS.hourly;
    return LIVE_DELAY_DAYS[reading.field] ?? LIVE_DELAY_DAYS.daily;
  }

  // Live: about how many days after its window a contract settles (the date a holder is told).
  settleDelayDays(reading, window) {
    return this.delayRow(reading, window).tell;
  }

  // Live: how many days after a window ends the source normally publishes its last reading (Reading.settleLagDays).
  settleLagDays(reading) {
    return this.delayRow(reading, null).lag;
  }

  get(id) {
    return this.markets.get(id) ?? null;
  }

  // A place by id or by its short code.
  place(ref) {
    return this.places.get(ref) ?? this.placeByCode.get(String(ref ?? '').toUpperCase()) ?? null;
  }

  // True when a contract on this reading and window is priced and settled on the hourly station table.
  usesHourly(reading, window) {
    return reading.hourlyOnly || window.kind === 'hours';
  }

  // May this reading, place and window be quoted at all? -> null when it may, else { code, message }.
  // bad_request: the reading does not take that window. no_fill_tier: no settlement source (at that place).
  refusal(reading, placeId, window) {
    if (!reading.fillable) return { code: 'no_fill_tier', message: `${reading.id} is tier C: it has no settlement source yet, so nobody can quote or fill it.` };
    if (window.kind === 'hours' && !reading.hours) return { code: 'bad_request', message: `${reading.id} does not take hour windows. Hour windows are for ${this.readings.filter((r) => r.hours).map((r) => r.id).join(', ')}.` };
    if (reading.hourlyOnly && window.kind !== 'hours' && window.days > HOURLY_MAX_DAYS) return { code: 'bad_request', message: `${reading.id} is measured hour by hour: it takes hour windows and day-based windows of up to ${HOURLY_MAX_DAYS} days.` };
    if (this.usesHourly(reading, window) && !this.hourly.has(placeId)) {
      if (this.live) return { code: 'no_fill_tier', message: `The hourly record for ${this.places.get(placeId)?.name ?? placeId} is not loaded, so ${reading.id} over ${window.label} cannot be priced there yet.` };
      return { code: 'no_fill_tier', message: `${this.places.get(placeId)?.name ?? placeId} has no hourly station table, so ${reading.id} over ${window.label} has no settlement source there. Hourly contracts fill only at places marked hourly.` };
    }
    return null;
  }

  // The last date a contract's window may end on: the end of the table it settles on.
  lastDataDay(reading, placeId, window) {
    if (this.live) return '9999-12-31'; // live: a window may end after the data; it settles when its days are published
    const table = this.usesHourly(reading, window) ? this.hourly.get(placeId) : null;
    return table ? (lastDay(table) < this.dataEnd ? lastDay(table) : this.dataEnd) : this.dataEnd;
  }

  // Past values of the window's statistic, from the daily table or, for an hourly contract, the hourly table.
  // -> { values, years }, empty when the reading, place and window cannot be priced.
  sample(reading, placeId, window, simDate) {
    if (this.refusal(reading, placeId, window)) return { values: new Float64Array(0), years: 0 };
    if (this.usesHourly(reading, window)) return hourlySampleFor(this.hourly.get(placeId), simDate, reading, window);
    return sampleFor(this.tables.get(placeId), simDate, reading, window);
  }

  // The past-weather chance of YES today for one place, line and window. Null for a reading with no data and for
  // too little history.
  chance(reading, placeId, line, window, simDate) {
    if (!reading.fillable) return null;
    return chanceOf(this.sample(reading, placeId, window, simDate), reading, line);
  }

  // Methods H-2.0 and HH-2.0 (src/chance-v2.js) for one place, line and window: { chance, high, low, broad, years,
  // slope }, or null when the contract cannot be priced. high and low are the envelope housePrice takes.
  basisV2(reading, placeId, line, window, simDate) {
    if (this.refusal(reading, placeId, window)) return null;
    const hourly = this.usesHourly(reading, window);
    const table = hourly ? this.hourly.get(placeId) : this.tables.get(placeId);
    return basisOfV2(samplesV2(table, simDate, reading, hourly ? hourSpan(window) : window, hourly), reading, line);
  }

  // The H-2.0 / HH-2.0 chance alone, { chance, years }, without building the envelope's broad sample (basisV2 gives
  // the same chance). Null when the contract cannot be priced.
  chanceV2(reading, placeId, line, window, simDate) {
    if (this.refusal(reading, placeId, window)) return null;
    const hourly = this.usesHourly(reading, window);
    const table = hourly ? this.hourly.get(placeId) : this.tables.get(placeId);
    const { sample } = samplesV2(table, simDate, reading, hourly ? hourSpan(window) : window, hourly);
    const chance = chanceOfV2(sample, reading, line);
    return chance === null ? null : { chance, years: sample.years };
  }

  // Suggested lines for a place and window, near a 5%, 15% and 40% chance. They are picked from weather dated
  // before 1 January of the year before the window starts (never after the clock), so they do not move as the
  // clock moves and do not depend on when somebody first looked.
  suggestedLines(reading, placeId, window, simDate) {
    if (this.refusal(reading, placeId, window)) return [];
    const key = `${reading.id}|${placeId}|${window.code}`;
    if (!this.lineCache.has(key)) {
      const anchor = `${Number(window.start.slice(0, 4)) - 1}-01-01`;
      const cutDate = anchor < simDate ? anchor : simDate;
      const sample = this.usesHourly(reading, window)
        ? buildHourlySample(cutHourly(this.hourly.get(placeId), cutDate), reading.hourly, hourSpan(window))
        : buildSample(cutTable(this.tables.get(placeId), cutDate), reading, window);
      if (this.lineCache.size >= LINE_CACHE_MAX) this.lineCache.clear();
      this.lineCache.set(key, pickLines(sample, reading).map((l) => l.line));
    }
    return this.lineCache.get(key);
  }

  // The tier of a contract on a given simulated date.
  // A: a tested level reading, window starting 14 or more days ahead, and not a custom window over 100 days.
  // B: every other reading with data, and anything closer or longer than that. C: no settlement source.
  // An hourly contract (an hour window, or an hourly velocity reading) is always B.
  tierOf(reading, window, simDate) {
    if (!reading.fillable) return 'C';
    if (!reading.tested || this.usesHourly(reading, window)) return 'B';
    if (diffDays(window.start, simDate) < TIER_A_LEAD_DAYS) return 'B';
    return !window.preset && window.days > CUSTOM_LONG_DAYS ? 'B' : 'A';
  }

  // The base tier of a market, from the reading alone, and the plain reason.
  // Live: true when a window is closed for sale only because its first day has already begun at the place's local
  // time (east of Greenwich, see saleCloseDate) while its UTC start date is still ahead.
  localDayStarted(reading, placeId, window, today) {
    return this.live && window.start > today && this.saleCloseDate(reading, placeId, window) <= today;
  }

  localDayStartedText(window) {
    return window.kind === 'day' ? 'Closed: this day has already started at that place.' : 'Closed: the first day of this window has already started at that place.';
  }

  marketTier(reading) {
    const label = reading.label.toLowerCase();
    if (!reading.fillable) return { tier: 'C', reason: `No fill: ${label} has no settlement source yet. It needs ${reading.missing}.` };
    if (reading.hourlyOnly && this.live) return { tier: 'B', reason: `Tier B: ${label} is an hourly velocity reading, priced from past hours of the grid cell's hourly record (method HH). No backtest has passed yet, so the house adds a surcharge and a small limit.` };
    if (reading.hourlyOnly) return { tier: 'B', reason: `Tier B: ${label} is an hourly velocity reading, priced from past hours of a station table (method HH). It fills only at places with an hourly station table; no backtest has passed yet, so the house adds a surcharge and a small limit.` };
    if (reading.tested) return { tier: 'A', reason: `Tier A: ${label} priced from past weather passed a walk-forward backtest for windows that start 14 or more days out. A contract that starts sooner, or runs over custom dates longer than ${CUSTOM_LONG_DAYS} days, is tier B.` };
    if (reading.velocity) return { tier: 'B', reason: `Tier B: ${label} is a velocity reading. Data exists but no backtest has passed yet, so the house adds a surcharge and a small limit.` };
    return { tier: 'B', reason: `Tier B: data exists for ${label} but no backtest has passed yet, so the house adds a surcharge and a small limit.` };
  }

  // Tier of a contract and the plain reason for it.
  tier(reading, window, simDate) {
    const tier = this.tierOf(reading, window, simDate);
    const base = this.marketTier(reading);
    const label = reading.label.toLowerCase();
    if (tier === 'B' && window.kind === 'hours' && !reading.hourlyOnly) return { tier, reason: `Tier B: ${label} over an hour window is priced from past hours of ${this.live ? "the grid cell's hourly record" : "the place's station table"} (method HH). No backtest has passed for hour windows yet, so the house adds a surcharge and a small limit.` };
    if (tier === base.tier && tier !== 'A') return base;
    if (tier === 'A') return { tier, reason: `Tier A: ${label} priced from past weather passed a walk-forward backtest for windows that start 14 or more days out.` };
    const lead = diffDays(window.start, simDate);
    if (lead < TIER_A_LEAD_DAYS) {
      const when = lead > 0 ? `starts in ${lead} day${lead === 1 ? '' : 's'}` : 'has already started';
      return { tier, reason: `Tier B: the window ${when}. Past-weather prices lose to forecast readers inside 14 days, and no forecast price has yet held against the best-informed buyer, so the house adds a surcharge and a small limit.` };
    }
    return { tier, reason: `Tier B: custom dates longer than ${CUSTOM_LONG_DAYS} days have no backtest yet, so the house adds a surcharge and a small limit.` };
  }
}
