// The browser version of src/loader.js (the demo build ships this file in its place; same exports).
// The engine reads data synchronously, a browser cannot, so a table is fetched ahead of use: `loadTable(id)` fetches
// and keeps it, and `readTable(id)` then answers from memory. Asking for a table that has not arrived throws
// NeedData; local-api.js catches it, fetches, and asks again.
// The demo build ships the NASA POWER daily tables only: there are no hourly station tables and no forecast runs, so
// `hourlyExists` is always false and the forecast hook answers null.

export const PLATFORM = 'browser';
export const HOURLY_DIR = '';

// Where the files are, relative to this file (src/): the venue's own data first, then the cleared demo's.
const OWN = new URL('../data/', import.meta.url);
const CLEARED = new URL('../../demo-cleared/data/', import.meta.url);

export class NeedData extends Error {
  constructor(what, id = '') {
    super(`The weather data for ${id || what} has not been loaded yet.`);
    this.needData = { what, id };
  }
}

let places = null; // the places list, parsed
let index = null; // { own: [ids], cleared: [ids] } from tables.json: which folder holds each place's table
const tables = new Map(); // id -> parsed table
const inflight = new Map(); // id -> Promise
const watchers = new Set();
let fetcher = (...args) => globalThis.fetch(...args);

// Tests (and any host that wants to) can swap the fetch function.
export function setFetch(fn) {
  fetcher = fn;
}
// Called with the list of place ids being fetched, each time it changes (an empty list when idle).
export function watch(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}
const announce = () => watchers.forEach((fn) => fn([...inflight.keys()]));

async function getJson(url) {
  let res;
  try {
    res = await fetcher(url);
  } catch {
    throw new Error('The weather data could not be loaded. Check the connection and try again.');
  }
  if (!res.ok) throw new Error(`The weather data could not be loaded (${res.status}).`);
  return res.json();
}

// Fetch the places list and the table index. Call once before building a venue.
export async function init() {
  if (places && index) return;
  [places, index] = await Promise.all([getJson(new URL('places.json', OWN)), getJson(new URL('tables.json', OWN))]);
}

export function readPlaces() {
  if (!places) throw new NeedData('places');
  return Array.isArray(places) ? places : places.places ?? [];
}

export function tableExists(id) {
  if (!index) throw new NeedData('the table list');
  return /^[\w-]+$/.test(id) && (index.own.includes(id) || index.cleared.includes(id));
}

export const hasTable = (id) => tables.has(id);

// -> the parsed table, undefined when the place has none; throws NeedData when it has one that is not loaded yet
export function readTable(id) {
  if (!tableExists(id)) return undefined;
  if (!tables.has(id)) throw new NeedData('table', id);
  return tables.get(id);
}

// Fetch one place's table (once, shared by concurrent callers).
export function loadTable(id) {
  if (tables.has(id) || !tableExists(id)) return Promise.resolve();
  if (!inflight.has(id)) {
    const dir = index.own.includes(id) ? OWN : CLEARED;
    const job = getJson(new URL(`power/${id}.json`, dir)).then((doc) => { tables.set(id, doc); }).finally(() => { inflight.delete(id); announce(); });
    inflight.set(id, job);
    announce();
  }
  return inflight.get(id);
}

// No hourly station tables in this build.
export const hourlyExists = () => false;
export const readHourlyDoc = () => undefined;
// No forecast runs in this build.
export const forecastFileExists = () => false;
