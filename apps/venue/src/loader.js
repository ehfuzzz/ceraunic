// The one place the engine reads files (Node). Engine modules import their data from here and import nothing
// Node-only themselves, so the public demo can swap this file for tools/demo-platform/loader.js (the same exports,
// reading with fetch) without touching any other module. Everything here is synchronous: a table is read from disk
// the first time a place needs it.

import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const PLATFORM = 'node';

const OWN_DATA = fileURLToPath(new URL('../data/', import.meta.url));
const DEMO_DATA = fileURLToPath(new URL('../../demo-cleared/data/', import.meta.url));

// The places list: the venue's own `data/places.json` when present, else the cleared demo's city list.
export function readPlaces() {
  const own = `${OWN_DATA}places.json`;
  const raw = JSON.parse(readFileSync(existsSync(own) ? own : `${DEMO_DATA}cities.json`, 'utf8'));
  return Array.isArray(raw) ? raw : raw.places ?? [];
}

// A place's daily table. The venue's own data folder wins over the demo's.
function tablePath(id) {
  if (!/^[\w-]+$/.test(id)) return null;
  for (const dir of [OWN_DATA, DEMO_DATA]) {
    const file = `${dir}power/${id}.json`;
    if (existsSync(file)) return file;
  }
  return null;
}
export const tableExists = (id) => tablePath(id) !== null;
// -> the parsed table file, or undefined when the place has none
export function readTable(id) {
  const file = tablePath(id);
  return file ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
}

// Hourly station tables: one folder of gzipped files, one per place.
export const HOURLY_DIR = `${OWN_DATA}hourly/`;
const hourlyPath = (dir, id) => (/^[\w-]+$/.test(String(id)) ? `${dir}${id}.json.gz` : null);
export function hourlyExists(dir, id) {
  const file = hourlyPath(dir, id);
  return file !== null && existsSync(file);
}
export const readHourlyDoc = (dir, id) => JSON.parse(gunzipSync(readFileSync(hourlyPath(dir, id))).toString('utf8'));

// True when the forecast method's file (src/forecast.js) exists. src/forecast-hook.js loads it then.
// A server started with `--mode live` never loads it: the forecast method's inputs are not cleared for commercial
// use and have no live feed, so the live testnet prices from past weather only (API.md version 4).
const startedLive = process.argv.some((arg, i) => arg === '--mode' && process.argv[i + 1] === 'live');
export const forecastFileExists = () => !startedLive && existsSync(fileURLToPath(new URL('./forecast.js', import.meta.url)));
