// Hourly station tables: loading, the window statistic on hours, and house pricing method HH (API.md, version 3.1
// addendum). Prototype only: the tables come from a university archive whose terms are not cleared for commercial
// use (the hourly data notes).
//
// A table is a fixed UTC grid, one value per hour per column from `start`: temp (C), rain (mm in that hour), wind
// (speed, km/h), gust (reported gust, km/h; mostly empty, a station reports a gust only when it is gusty), pres
// (hPa). NaN = missing. The value of hour H is the routine station report nearest H:00 (tools/build-hourly.py).
//
// No look-ahead: every function here is given a table cut at the simulated date (cutHourly). hourlyStat reads a
// table only up to `table.n`, so an hour at or after 00:00Z of the simulated date does not exist for it.
//
// Chance rule (method HH 1.0):
// - Take the latest HH_POOL_YEARS calendar years in which the same calendar window (same date, same UTC start hour,
//   same length) had fully ended before the cut.
// - In each of those years slide the window start from -HH_SHIFT_DAYS to +HH_SHIFT_DAYS in whole days, so every
//   sample covers the same hours of the day. A slid window that runs past the cut, or has more than 10% of its
//   hours missing, is left out.
// - chance of YES = share of those windows whose statistic meets the line.
// With 10 years and 15 days each way a window has up to 310 samples.

import { hourlyExists, readHourlyDoc } from './loader.js';

export const HOUR_MS = 3600000;
export const HH_METHOD = 'HH-1.0';
export const HH_POOL_YEARS = 10;
export const HH_SHIFT_DAYS = 15;
// Samples a few days apart sit in the same weather system. The sample margin counts one independent sample per
// this many days of shift (and never less than the window's own length).
export const HH_INDEPENDENT_DAYS = 3;
export const HOURLY_COLUMNS = ['temp', 'rain', 'wind', 'gust', 'pres'];

const START = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})$/;

function startMsOf(start) {
  const m = START.exec(String(start));
  const ms = m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4])) : NaN;
  if (Number.isNaN(ms)) throw new Error(`hourly table: start "${start}" is not YYYY-MM-DDTHH`);
  return ms;
}

// A table file (tools/build-hourly.py: whole numbers x scale, null = missing) -> a table.
export function decodeHourly(doc) {
  const table = { place: doc.place, station: doc.station ?? null, source: doc.source ?? null, pressureKind: doc.pressureKind ?? 'mslp', start: doc.start, startMs: startMsOf(doc.start), n: doc.n };
  if (!Number.isInteger(doc.n) || doc.n < 1) throw new Error(`hourly table ${doc.place}: bad length`);
  for (const key of HOURLY_COLUMNS) {
    const list = doc[key];
    if (!Array.isArray(list) || list.length !== doc.n) throw new Error(`hourly table ${doc.place}: column ${key} does not have ${doc.n} hours`);
    const scale = doc.scale?.[key] ?? 1;
    const column = new Float64Array(doc.n);
    for (let i = 0; i < doc.n; i++) column[i] = list[i] === null ? NaN : list[i] / scale;
    table[key] = column;
  }
  return table;
}

// A table from plain numbers (null or NaN = missing), for tests and tools. A column left out is all missing.
export function makeHourlyTable({ place, station = 'TEST', start, n, ...columns }) {
  const length = n ?? Math.max(...HOURLY_COLUMNS.map((key) => columns[key]?.length ?? 0));
  const table = { place, station, source: 'synthetic', pressureKind: 'mslp', start, startMs: startMsOf(start), n: length };
  for (const key of HOURLY_COLUMNS) {
    const column = new Float64Array(length).fill(NaN);
    const given = columns[key] ?? [];
    for (let i = 0; i < Math.min(length, given.length); i++) if (given[i] !== null && given[i] !== undefined) column[i] = given[i];
    table[key] = column;
  }
  return table;
}

// Hourly tables in one folder, each read through the loader the first time it is asked for, once.
export class HourlyStore {
  constructor(dir) {
    this.dir = dir;
    this.cache = new Map();
    this.loads = 0;
  }

  has(id) {
    return this.cache.has(id) || hourlyExists(this.dir, id);
  }

  get(id) {
    if (!this.cache.has(id)) {
      if (!this.has(id)) return undefined;
      this.cache.set(id, decodeHourly(readHourlyDoc(this.dir, id)));
      this.loads++;
    }
    return this.cache.get(id);
  }
}

// Index of an hour: date "YYYY-MM-DD" plus a UTC hour (which may run past 23).
export const hourIdx = (table, date, hour = 0) => Math.round((Date.parse(`${date}T00:00:00Z`) + hour * HOUR_MS - table.startMs) / HOUR_MS);
// The ISO date of the table's last hour.
export const lastDay = (table) => new Date(table.startMs + (table.n - 1) * HOUR_MS).toISOString().slice(0, 10);

// A view of the table holding only hours before 00:00Z of simDate. The arrays are shared, not copied.
export function cutHourly(table, simDate) {
  return { ...table, n: Math.max(0, Math.min(table.n, hourIdx(table, simDate, 0))) };
}

// How a field is read at one hour: a number, or null when missing or outside the table.
// `peak` is the hour's reported gust, or its wind speed when no gust was reported.
function reader(table, field) {
  const ok = (column, i) => i >= 0 && i < table.n && Number.isFinite(column[i]);
  if (field === 'peak') {
    const { gust, wind } = table;
    return (i) => (ok(gust, i) ? gust[i] : ok(wind, i) ? wind[i] : null);
  }
  const column = table[field];
  return (i) => (ok(column, i) ? column[i] : null);
}

const round6 = (x) => Math.round(x * 1e6) / 1e6 + 0;

// One window's statistic over `hours` hours from `startIdx`, 6 decimals, or null when more than 10% of the window's
// hours are missing (the void rule). spec: { field, stat, span }.
//   max, min     over the hours present
//   sum          total of the hours present x (hours / hours present), so a gap cannot make a window look dry
//   rise         biggest rise from one hour to an hour up to `span` hours later
//   fall         biggest fall, the same way
//   change       biggest change either way, the same way
// For rise, fall and change both hours must lie inside the window and be present; 0 when there is no such pair.
export function hourlyStat(table, spec, startIdx, hours) {
  const at = reader(table, spec.field);
  const end = startIdx + hours;
  let present = 0;
  for (let i = startIdx; i < end; i++) if (at(i) !== null) present++;
  if ((hours - present) * 10 > hours) return null;
  let value;
  if (spec.stat === 'rise' || spec.stat === 'fall' || spec.stat === 'change') {
    value = 0;
    const span = spec.span ?? 1;
    for (let i = startIdx; i < end; i++) {
      const a = at(i);
      if (a === null) continue;
      for (let j = i + 1; j <= i + span && j < end; j++) {
        const b = at(j);
        if (b === null) continue;
        const move = spec.stat === 'rise' ? b - a : spec.stat === 'fall' ? a - b : Math.abs(b - a);
        if (move > value) value = move;
      }
    }
  } else {
    let total = 0;
    let most = -Infinity;
    let least = Infinity;
    for (let i = startIdx; i < end; i++) {
      const v = at(i);
      if (v === null) continue;
      total += v;
      if (v > most) most = v;
      if (v < least) least = v;
    }
    if (spec.stat === 'max') value = most;
    else if (spec.stat === 'min') value = least;
    else value = (total * hours) / present;
  }
  return round6(value);
}

// Past values of the same hours: { values (sorted ascending), years }. span is { start: "YYYY-MM-DD", startHour, hours }.
export function buildHourlySample(cut, spec, span) {
  const [winYear, month, day] = span.start.split('-').map(Number);
  const firstYear = new Date(cut.startMs).getUTCFullYear();
  const values = [];
  let years = 0;
  for (let year = winYear; year >= firstYear && years < HH_POOL_YEARS; year--) {
    const base = Math.round((Date.UTC(year, month - 1, day, span.startHour) - cut.startMs) / HOUR_MS);
    if (base < 0 || base + span.hours > cut.n) continue; // this year's window had not ended before the cut
    let found = false;
    for (let s = -HH_SHIFT_DAYS; s <= HH_SHIFT_DAYS; s++) {
      const start = base + s * 24;
      if (start < 0 || start + span.hours > cut.n) continue;
      const value = hourlyStat(cut, spec, start, span.hours);
      if (value === null) continue;
      values.push(value);
      found = true;
    }
    if (found) years++;
  }
  return { values: Float64Array.from(values).sort(), years };
}
