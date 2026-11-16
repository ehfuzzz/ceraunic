// Walk-forward backtest of the house's own past-weather prices, methods H-1.0 / HH-1.0 and H-2.0 / HH-2.0 side by
// side. SIMULATION ONLY: no real trade, buyer, maker or money, no network. The rules are frozen in
// tools/BACKTEST-RULES.md (rules 1 to 11 plus addendum 1); this tool refuses to run when that file's sha256 is not
// the one recorded in the first line of data/backtest/summary-v2.json. The first run's summary.json and REPORT.md
// (H-1.0 only) are kept and never written by this tool.
//
//   node tools/backtest.mjs                      the full run -> data/backtest/summary-v2.json and REPORT-v2.md
//   node tools/backtest.mjs --places denver,london --every 8 --out <folder>     a slice, written somewhere else
//
// It reports; it tunes nothing. Every price comes from the venue's own functions (src/), called as
// Venue.housePricing calls them, with no forecast. One place's table is in memory at a time.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Catalogue, windowOf, hourWindow, hourSpan } from '../src/catalogue.js';
import { READINGS, FAMILIES, windowStat, meetsLine } from '../src/readings.js';
import { housePrice, chanceOf, cutTable, idxOf, FEE, METHOD } from '../src/pricing.js';
import { H2_METHOD, HH2_METHOD } from '../src/chance-v2.js';
import { HH_METHOD, HH_SHIFT_DAYS, HH_INDEPENDENT_DAYS, HOUR_MS, cutHourly, hourIdx, hourlyStat, decodeHourly } from '../src/hourly.js';
import { addDays, diffDays } from '../src/util.js';
import { dateToIdx } from '../../demo-cleared/engine.js';
import { Venue } from '../src/venue.js';

const HERE = (rel) => fileURLToPath(new URL(rel, import.meta.url));
export const RULES_FILE = HERE('./BACKTEST-RULES.md');
export const OUT_DIR = HERE('../data/backtest/');
const OWN_DATA = HERE('../data/');
const DEMO_DATA = HERE('../../demo-cleared/data/');
const LAPGOV = `${process.env.HOME}/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh`;

// ---------- the frozen settings (BACKTEST-RULES.md) ----------

export const SEED = 20261111;
export const SIZE_CENTS = 10000; // $100 of payout
export const SIZE_REF_CENTS = 500000; // 2% of the fresh 250,000 vault: the per-contract limit size is measured against
export const DAILY_SALES = { first: '2012-01-01', last: '2026-09-30', step: 7 };
export const HOURLY_SALES = { first: '2021-01-01', last: '2026-09-30', step: 7 };
export const PICKER_SHIFT_DAYS = 30;
export const PICKER_B = { years: 5, shiftDays: 15 }; // addendum 1: the second selective buyer
export const DRAWS = 2000;
export const MIN_TAKEN = 100;
export const LOOKAHEAD_CONTRACTS = 200;
export const LEAK_MIN_FLAGGED = 100;
export const SHUFFLES = 5;
export const SHUFFLE_CELLS = 20;
export const SHUFFLE_LIMIT_POINTS = 1;
export const PARITY_CONTRACTS = 40;
const EPOCH = '2000-01-01';

export const KINDS = ['a', 'b', 'c', 'd', 'e'];
export const KIND_TEXT = {
  a: '7 days starting 21 days after the sale date',
  b: '30 days starting 30 days after the sale date',
  c: '7 days starting 3 days after the sale date (close-in)',
  d: '6 hours from 12:00 UTC two days after the sale date',
  e: '24 hours from 00:00 UTC two days after the sale date',
};
export const SIDES = ['yes', 'no'];
export const BUYERS = ['everyone', 'picker', 'pickerB']; // picker = Picker A (rule 7), pickerB = addendum 1
export const METHODS = ['H-1.0', 'H-2.0']; // HH-1.0 and HH-2.0 on hourly tables
// The method the venue itself prices by today; check (v) compares that method's prices with a real Venue.
export const VENUE_METHOD = METHOD.version === '2.0' ? 1 : 0;
export const MARKETS = READINGS.filter((r) => r.fillable); // the 21 tradable readings
const MARKET_INDEX = new Map(MARKETS.map((r, i) => [r.id, i]));
const DAILY_MARKETS = MARKETS.filter((r) => !r.hourlyOnly); // 10 level + 7 daily velocity
const HOURLY_VELOCITY = MARKETS.filter((r) => r.hourlyOnly); // RAIN-1H, TEMP-3H, WIND-1H, PRESSURE-3H
const HOUR_WINDOW_MARKETS = MARKETS.filter((r) => r.hours); // the four above plus HEAT, COLD, RAIN, WIND
const FAMILY_IDS = FAMILIES.map((f) => f.id).filter((id) => MARKETS.some((r) => r.family === id));

export function windowFor(kind, saleDate) {
  if (kind === 'a') return windowOf(addDays(saleDate, 21), 7);
  if (kind === 'b') return windowOf(addDays(saleDate, 30), 30);
  if (kind === 'c') return windowOf(addDays(saleDate, 3), 7);
  if (kind === 'd') return hourWindow(addDays(saleDate, 2), 12, 6);
  return hourWindow(addDays(saleDate, 2), 0, 24);
}

export function saleDates({ first, last, step }, every = 1) {
  const out = [];
  for (let d = first, k = 0; d <= last; d = addDays(d, step), k++) if (k % every === 0) out.push(d);
  return out;
}

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

// ---------- data: one place's table in memory at a time ----------

function dailyPath(id) {
  for (const dir of [OWN_DATA, DEMO_DATA]) if (fs.existsSync(`${dir}power/${id}.json`)) return `${dir}power/${id}.json`;
  return null;
}
const hourlyPath = (id) => `${OWN_DATA}hourly/${id}.json.gz`;

// has/get like the venue's stores, but only the last table asked for is kept.
class OneAtATime {
  constructor(pathOf, read) {
    this.pathOf = pathOf;
    this.read = read;
    this.id = null;
    this.table = null;
  }

  has(id) {
    const file = /^[\w-]+$/.test(String(id)) ? this.pathOf(id) : null;
    return file !== null && fs.existsSync(file);
  }

  get(id) {
    if (this.id !== id) {
      if (!this.has(id)) return undefined;
      this.table = null;
      this.table = this.read(this.pathOf(id));
      this.id = id;
    }
    return this.table;
  }
}

export function openData() {
  const own = `${OWN_DATA}places.json`;
  const raw = JSON.parse(fs.readFileSync(fs.existsSync(own) ? own : `${DEMO_DATA}cities.json`, 'utf8'));
  const cities = Array.isArray(raw) ? raw : raw.places ?? [];
  const tables = new OneAtATime(dailyPath, (file) => JSON.parse(fs.readFileSync(file, 'utf8')));
  const hourly = new OneAtATime(hourlyPath, (file) => decodeHourly(JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8'))));
  return { cities, tables, hourly };
}

// ---------- pricing one window, the venue's way ----------

// The picker's wider pool: every earlier year in which the same calendar window had fully ended before the cut,
// each slid 30 days either way in whole days. Same statistic and the same void rule as the house.
// Picker B (addendum 1) is the same with the latest 5 such years and 15 days each way.
export function pickerSample(cat, placeId, reading, window, cutDate, { maxYears = Infinity, shiftDays = PICKER_SHIFT_DAYS } = {}) {
  const values = [];
  let years = 0;
  const [winYear, month, day] = window.start.split('-').map(Number);
  if (cat.usesHourly(reading, window)) {
    const cut = cutHourly(cat.hourly.get(placeId), cutDate);
    const span = hourSpan(window);
    const firstYear = new Date(cut.startMs).getUTCFullYear();
    for (let year = winYear; year >= firstYear && years < maxYears; year--) {
      const base = Math.round((Date.UTC(year, month - 1, day, span.startHour) - cut.startMs) / HOUR_MS);
      if (base < 0 || base + span.hours > cut.n) continue;
      let found = false;
      for (let s = -shiftDays; s <= shiftDays; s++) {
        const start = base + s * 24;
        if (start < 0 || start + span.hours > cut.n) continue;
        const value = hourlyStat(cut, reading.hourly, start, span.hours);
        if (value === null) continue;
        values.push(value);
        found = true;
      }
      if (found) years++;
    }
  } else {
    const cut = cutTable(cat.tables.get(placeId), cutDate);
    const firstYear = Number(cut.start.slice(0, 4));
    for (let year = winYear; year >= firstYear && years < maxYears; year--) {
      const base = dateToIdx(cut, year, month, day);
      if (base < 0 || base + window.days > cut.n) continue;
      let found = false;
      for (let s = -shiftDays; s <= shiftDays; s++) {
        const start = base + s;
        if (start < 0 || start + window.days > cut.n) continue;
        const value = windowStat(cut, reading, start, window.days);
        if (value === null) continue;
        values.push(value);
        found = true;
      }
      if (found) years++;
    }
  }
  return { values: Float64Array.from(values).sort(), years };
}

// One place, reading, window and sale date -> { skip: reason } or
// { tier, years, lines: [{ line, chance, yes, no, pick, chance2, yes2, no2, pickB }] }: chance and pick (Picker A's
// YES chance) as whole ten-thousandths (pick -1 = none), yes and no as the house price in thousandths per $1 (0 =
// not offered). chance, yes, no are method H-1.0 (HH-1.0); chance2, yes2, no2 are H-2.0 (HH-2.0) on the same line;
// pickB is Picker B's YES chance.
// leakCut is only for check (ii-a): a deliberately leaky cut date for the samples.
export function priceWindow(cat, placeId, reading, window, simDate, { leakCut = null } = {}) {
  if (cat.refusal(reading, placeId, window)) return { skip: 'refused' };
  if (window.start <= simDate) return { skip: 'closed' };
  if (window.end > cat.lastDataDay(reading, placeId, window)) return { skip: 'afterData' };
  const lineList = cat.suggestedLines(reading, placeId, window, simDate);
  if (!lineList.length) return { skip: 'noLines' };
  const cutDate = leakCut ?? simDate;
  const sample = cat.sample(reading, placeId, window, cutDate);
  const hourly = cat.usesHourly(reading, window);
  const tier = hourly ? 'B' : cat.tierOf(reading, window, simDate);
  const sampling = hourly ? { days: Math.max(HH_INDEPENDENT_DAYS, hourSpan(window).hours / 24), shiftDays: HH_SHIFT_DAYS } : { days: window.days };
  const common = { years: sample.years, sizeCents: SIZE_CENTS, sizeRefCents: SIZE_REF_CENTS, lean: 0, leadDays: diffDays(window.start, simDate), tier, ...sampling, ...(hourly ? { method: HH_METHOD } : {}) };
  let picker = null;
  let pickerB = null;
  const milli = (quote) => (quote.quotable ? quote.priceMilli : 0);
  const lines = [];
  for (const line of lineList) {
    const chance = chanceOf(sample, reading, line);
    if (chance === null) return { skip: 'noChance' };
    picker ??= pickerSample(cat, placeId, reading, window, cutDate);
    pickerB ??= pickerSample(cat, placeId, reading, window, cutDate, { maxYears: PICKER_B.years, shiftDays: PICKER_B.shiftDays });
    const yes = housePrice({ ...common, chance, side: 'yes' });
    const no = housePrice({ ...common, chance, side: 'no' });
    const pick = chanceOf(picker, reading, line);
    const pickB = chanceOf(pickerB, reading, line);
    // H-2.0 / HH-2.0 on the same line. Its pool contains the H-1.0 pool, so it has a chance whenever H-1.0 has one.
    const v2 = cat.basisV2(reading, placeId, line, window, cutDate);
    if (v2 === null) throw new Error(`H-2.0 gave no chance where H-1.0 did: ${reading.id} ${placeId} ${window.code} ${simDate}`);
    const common2 = { ...common, years: v2.years, chance: v2.chance, envelope: v2, method: hourly ? HH2_METHOD : H2_METHOD };
    lines.push({
      line, chance: Math.round(chance * 1e4), yes: milli(yes), no: milli(no), pick: pick === null ? -1 : Math.round(pick * 1e4),
      chance2: Math.round(v2.chance * 1e4), yes2: milli(housePrice({ ...common2, side: 'yes' })), no2: milli(housePrice({ ...common2, side: 'no' })),
      pickB: pickB === null ? -1 : Math.round(pickB * 1e4),
    });
  }
  return { tier, years: sample.years, lines };
}

// The settlement value of a window on the full table (the venue's statistic), or null when the venue would void it.
export function outcomeOf(cat, placeId, reading, window) {
  if (cat.usesHourly(reading, window)) {
    const table = cat.hourly.get(placeId);
    const span = hourSpan(window);
    return hourlyStat(table, reading.hourly, hourIdx(table, span.start, span.startHour), span.hours);
  }
  const table = cat.tables.get(placeId);
  return windowStat(table, reading, idxOf(table, window.start), window.days);
}

// The picker takes a side when its chance for that side is above price x (1 + fee), strictly. Whole numbers only:
// pick in ten-thousandths, price in thousandths, fee 1%.
const FEE_HUNDREDTHS = Math.round(FEE * 100);
export function pickerTakes(pick, priceMilli, side) {
  if (pick < 0 || priceMilli <= 0) return false;
  const mine = side === 'yes' ? pick : 10000 - pick;
  return mine * 10 > priceMilli * (100 + FEE_HUNDREDTHS);
}
const sideWins = (reading, value, line, side) => meetsLine(reading, value, line) === (side === 'yes');

// ---------- the row list and the running cell totals ----------

class Rows {
  constructor(size = 1 << 16) {
    this.n = 0;
    this.size = size;
    this.place = new Uint8Array(size);
    this.market = new Uint8Array(size);
    this.kind = new Uint8Array(size);
    this.sale = new Int32Array(size); // days since 2000-01-01
    this.year = new Uint16Array(size); // calendar year of the window start
    this.month = new Uint8Array(size);
    this.tier = new Uint8Array(size); // 0 = A, 1 = B
    this.years = new Uint8Array(size);
    this.lines = new Uint8Array(size);
    this.value = new Float64Array(size);
    this.line = new Float64Array(size * 3);
    this.chance = new Uint16Array(size * 3);
    this.yes = new Uint16Array(size * 3);
    this.no = new Uint16Array(size * 3);
    this.pick = new Int16Array(size * 3);
    this.chance2 = new Uint16Array(size * 3);
    this.yes2 = new Uint16Array(size * 3);
    this.no2 = new Uint16Array(size * 3);
    this.pickB = new Int16Array(size * 3);
  }

  // The house price of a side under a method (0 = H-1.0, 1 = H-2.0), in thousandths; 0 = not offered.
  price(at, side, method) {
    return method === 0 ? (side === 0 ? this.yes[at] : this.no[at]) : side === 0 ? this.yes2[at] : this.no2[at];
  }

  // A picker's YES chance (buyer 1 = Picker A, 2 = Picker B).
  pickOf(at, buyer) {
    return buyer === 2 ? this.pickB[at] : this.pick[at];
  }

  grow() {
    const size = this.size * 2;
    for (const [key, per] of [['place', 1], ['market', 1], ['kind', 1], ['sale', 1], ['year', 1], ['month', 1], ['tier', 1], ['years', 1], ['lines', 1], ['value', 1], ['line', 3], ['chance', 3], ['yes', 3], ['no', 3], ['pick', 3], ['chance2', 3], ['yes2', 3], ['no2', 3], ['pickB', 3]]) {
      const next = new this[key].constructor(size * per);
      next.set(this[key]);
      this[key] = next;
    }
    this.size = size;
  }

  push({ place, market, kind, sale, year, month, value, priced }) {
    if (this.n === this.size) this.grow();
    const w = this.n++;
    this.place[w] = place;
    this.market[w] = market;
    this.kind[w] = kind;
    this.sale[w] = sale;
    this.year[w] = year;
    this.month[w] = month;
    this.tier[w] = priced.tier === 'A' ? 0 : 1;
    this.years[w] = priced.years;
    this.lines[w] = priced.lines.length;
    this.value[w] = value;
    priced.lines.forEach((l, s) => {
      this.line[w * 3 + s] = l.line;
      this.chance[w * 3 + s] = l.chance;
      this.yes[w * 3 + s] = l.yes;
      this.no[w * 3 + s] = l.no;
      this.pick[w * 3 + s] = l.pick; // -1 or 0 to 10000
      this.chance2[w * 3 + s] = l.chance2;
      this.yes2[w * 3 + s] = l.yes2;
      this.no2[w * 3 + s] = l.no2;
      this.pickB[w * 3 + s] = l.pickB;
    });
    return w;
  }

  // What priceWindow returned for row w, rebuilt from the stored numbers.
  priced(w) {
    const lines = [];
    for (let s = 0; s < this.lines[w]; s++) lines.push({ line: this.line[w * 3 + s], chance: this.chance[w * 3 + s], yes: this.yes[w * 3 + s], no: this.no[w * 3 + s], pick: this.pick[w * 3 + s], chance2: this.chance2[w * 3 + s], yes2: this.yes2[w * 3 + s], no2: this.no2[w * 3 + s], pickB: this.pickB[w * 3 + s] });
    return { tier: this.tier[w] === 0 ? 'A' : 'B', years: this.years[w], lines };
  }
}

// Cell groups: base (market x kind), pooled (market x windows a and b), family x kind, family pooled over a and b.
const N_M = MARKETS.length;
const N_F = FAMILY_IDS.length;
const N_K = KINDS.length;
const G_BASE = 0;
const G_POOLED = G_BASE + N_M * N_K;
const G_FAMILY = G_POOLED + N_M;
const G_FAMILY_POOLED = G_FAMILY + N_F * N_K;
const N_GROUPS = G_FAMILY_POOLED + N_F;
const FAMILY_OF_MARKET = MARKETS.map((r) => FAMILY_IDS.indexOf(r.family));
const YEAR0 = 2012;
const N_YEARS = 16; // 2012 to 2027
const METRICS = 4; // offered, taken, collected (cents), paid (cents)
const N_B = BUYERS.length;
const N_METHODS = METHODS.length;
const cellIndex = (group, side, buyer, method) => ((group * 2 + side) * N_B + buyer) * N_METHODS + method;
const N_CELLS = N_GROUPS * 2 * N_B * N_METHODS;

function groupsOf(market, kind) {
  const family = FAMILY_OF_MARKET[market];
  const out = [G_BASE + market * N_K + kind, G_FAMILY + family * N_K + kind];
  if (kind <= 1) out.push(G_POOLED + market, G_FAMILY_POOLED + family);
  return out;
}

// Keys of the H-1.0 cells are the first run's keys (so their interval seeds are the same); H-2.0 cells end in |H2.
export function cellKey(cell) {
  const method = cell % N_METHODS;
  const buyer = BUYERS[Math.floor(cell / N_METHODS) % N_B];
  const side = SIDES[Math.floor(cell / (N_METHODS * N_B)) % 2];
  const group = Math.floor(cell / (N_METHODS * N_B * 2));
  const tail = `${side}|${buyer}${method === 1 ? '|H2' : ''}`;
  if (group >= G_FAMILY_POOLED) return `FP|${FAMILY_IDS[group - G_FAMILY_POOLED]}|ab|${tail}`;
  if (group >= G_FAMILY) return `F|${FAMILY_IDS[Math.floor((group - G_FAMILY) / N_K)]}|${KINDS[(group - G_FAMILY) % N_K]}|${tail}`;
  if (group >= G_POOLED) return `MP|${MARKETS[group - G_POOLED].id}|ab|${tail}`;
  return `M|${MARKETS[Math.floor(group / N_K)].id}|${KINDS[group % N_K]}|${tail}`;
}

// ---------- the run: prices, picker chances and outcomes, place by place ----------

const rssMb = () => Math.round(process.memoryUsage.rss() / 1048576);

function waitForLaptop(log) {
  if (!fs.existsSync(LAPGOV)) return;
  for (;;) {
    try {
      execFileSync(LAPGOV, { stdio: 'ignore' });
      return;
    } catch {
      log('laptop gate says wait; trying again in 30 s');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000);
    }
  }
}

// -> { data, cat, places, rows, totals (Float64Array per cell x year x metric), counts, peakMb }
export function run({ places = null, every = 1, markets = null, log = () => {}, gate = false } = {}) {
  const data = openData();
  const cat = new Catalogue(data);
  const placeIds = [...cat.places.keys()].filter((id) => !places || places.includes(id));
  const keep = (r) => !markets || markets.includes(r.id);
  const rows = new Rows();
  const totals = new Float64Array(N_CELLS * N_YEARS * METRICS);
  // sidesOffered and pickerTaken are H-1.0 with Picker A, as in the first run; byMethod has every method and picker.
  const counts = { windowsPriced: 0, contracts: 0, sidesOffered: 0, pickerTaken: 0, byMethod: METHODS.map(() => ({ sidesOffered: 0, pickerATaken: 0, pickerBTaken: 0 })), voidWindows: 0, skipped: { refused: 0, closed: 0, afterData: 0, noLines: 0, noChance: 0 } };
  let peakMb = rssMb();

  const one = (placeIdx, placeId, reading, kindIdx, saleDate, saleDay) => {
    const window = windowFor(KINDS[kindIdx], saleDate);
    const priced = priceWindow(cat, placeId, reading, window, saleDate);
    if (priced.skip) {
      counts.skipped[priced.skip]++;
      return;
    }
    const value = outcomeOf(cat, placeId, reading, window);
    if (value === null) {
      counts.voidWindows++;
      return;
    }
    const market = MARKET_INDEX.get(reading.id);
    const year = Number(window.start.slice(0, 4));
    rows.push({ place: placeIdx, market, kind: kindIdx, sale: saleDay, year, month: Number(window.start.slice(5, 7)), value, priced });
    counts.windowsPriced++;
    counts.contracts += priced.lines.length;
    const groups = groupsOf(market, kindIdx);
    for (const l of priced.lines) {
      for (let method = 0; method < N_METHODS; method++) {
        for (let side = 0; side < 2; side++) {
          const priceMilli = method === 0 ? (side === 0 ? l.yes : l.no) : side === 0 ? l.yes2 : l.no2;
          if (!priceMilli) continue;
          counts.byMethod[method].sidesOffered++;
          const collected = (SIZE_CENTS * priceMilli) / 1000;
          const paid = sideWins(reading, value, l.line, SIDES[side]) ? SIZE_CENTS : 0;
          const takes = [true, pickerTakes(l.pick, priceMilli, SIDES[side]), pickerTakes(l.pickB, priceMilli, SIDES[side])];
          if (takes[1]) counts.byMethod[method].pickerATaken++;
          if (takes[2]) counts.byMethod[method].pickerBTaken++;
          for (const group of groups) {
            for (let buyer = 0; buyer < N_B; buyer++) {
              const at = (cellIndex(group, side, buyer, method) * N_YEARS + (year - YEAR0)) * METRICS;
              totals[at]++;
              if (takes[buyer]) {
                totals[at + 1]++;
                totals[at + 2] += collected;
                totals[at + 3] += paid;
              }
            }
          }
        }
      }
    }
    counts.sidesOffered = counts.byMethod[0].sidesOffered;
    counts.pickerTaken = counts.byMethod[0].pickerATaken;
  };

  const dailySales = saleDates(DAILY_SALES, every);
  const hourlySales = saleDates(HOURLY_SALES, every);
  placeIds.forEach((placeId) => {
    const placeIdx = [...cat.places.keys()].indexOf(placeId);
    if (gate) waitForLaptop(log);
    const before = counts.windowsPriced;
    for (const saleDate of dailySales) {
      const saleDay = diffDays(saleDate, EPOCH);
      for (const kindIdx of [0, 1, 2]) for (const reading of DAILY_MARKETS) if (keep(reading)) one(placeIdx, placeId, reading, kindIdx, saleDate, saleDay);
    }
    if (cat.places.get(placeId).hourly) {
      for (const saleDate of hourlySales) {
        const saleDay = diffDays(saleDate, EPOCH);
        for (const kindIdx of [3, 4]) for (const reading of HOUR_WINDOW_MARKETS) if (keep(reading)) one(placeIdx, placeId, reading, kindIdx, saleDate, saleDay);
        for (const reading of HOURLY_VELOCITY) if (keep(reading)) one(placeIdx, placeId, reading, 0, saleDate, saleDay);
      }
    }
    peakMb = Math.max(peakMb, rssMb());
    log(`${placeId}: ${counts.windowsPriced - before} windows priced, ${rssMb()} MB`);
  });
  return { data, cat, places: [...cat.places.keys()], rows, totals, counts, peakMb };
}

// ---------- checks ----------

const dateOfSale = (rows, w) => addDays(EPOCH, rows.sale[w]);

// A catalogue over one place's (possibly edited) tables.
function catalogueFor(result, placeId, { daily, hourly }) {
  const city = result.data.cities.filter((c) => c.id === placeId);
  return new Catalogue({ cities: city, tables: new Map([[placeId, daily]]), hourly: new Map(hourly ? [[placeId, hourly]] : []) });
}

const DAILY_COLUMNS = (table) => Object.keys(table).filter((key) => Array.isArray(table[key]) && table[key].length === table.n);
const HOURLY_COLUMNS = ['temp', 'rain', 'wind', 'gust', 'pres'];

// A copy of the table the contract is priced on, with change(column, isHourly) applied to each column copy.
function editedTables(result, placeId, usesHourly, change) {
  const daily = result.data.tables.get(placeId);
  if (!usesHourly) {
    const copy = { ...daily };
    for (const key of DAILY_COLUMNS(daily)) {
      copy[key] = [...daily[key]];
      change(copy[key], copy, false);
    }
    return { daily: copy, hourly: null };
  }
  const table = result.data.hourly.get(placeId);
  const copy = { ...table };
  for (const key of HOURLY_COLUMNS) {
    copy[key] = Float64Array.from(table[key]);
    change(copy[key], copy, true);
  }
  return { daily: result.data.tables.get(placeId), hourly: copy };
}

// Draw `count` contracts at random from the row list; returns the distinct rows (windows) they sit in, by place.
function drawRows(rows, count, seed) {
  const random = rng(seed);
  const picked = [];
  for (let guard = 0; picked.length < count && guard < count * 1000; guard++) {
    const w = Math.floor(random() * rows.n);
    const slot = Math.floor(random() * 3);
    if (slot < rows.lines[w]) picked.push({ w, slot });
  }
  return picked.sort((x, y) => rows.place[x.w] - rows.place[y.w] || x.w - y.w);
}

const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

// Checks (i), (ii-a) and (ii-b) on `count` random contracts.
export function lookaheadChecks(result, { count = LOOKAHEAD_CONTRACTS, seed = SEED, leakMin = LEAK_MIN_FLAGGED } = {}) {
  const { rows, cat, places } = result;
  const picked = drawRows(rows, count, seed);
  let changedByBlanking = 0;
  let storedMismatch = 0;
  let leakFlagged = 0;
  let literalChanged = 0;
  const failures = [];
  for (const { w } of picked) {
    const placeId = places[rows.place[w]];
    const reading = MARKETS[rows.market[w]];
    const saleDate = dateOfSale(rows, w);
    const window = windowFor(KINDS[rows.kind[w]], saleDate);
    const usesHourly = cat.usesHourly(reading, window);
    const stored = rows.priced(w);
    const real = priceWindow(cat, placeId, reading, window, saleDate);
    if (!same(real, stored)) storedMismatch++;
    // (i) blank everything dated on or after the sale date
    const blank = editedTables(result, placeId, usesHourly, (column, table, isHourly) => {
      const from = isHourly ? hourIdx(table, saleDate, 0) : idxOf(table, saleDate);
      for (let i = Math.max(0, from); i < column.length; i++) column[i] = isHourly ? NaN : null;
    });
    const blankCat = catalogueFor(result, placeId, blank);
    const blind = priceWindow(blankCat, placeId, reading, window, saleDate);
    if (!same(blind, real)) {
      changedByBlanking++;
      if (failures.length < 5) failures.push({ place: placeId, market: reading.id, window: window.code, saleDate, real, blind });
    }
    // (ii-a) a leaky cut (the day after the window ends) must be caught by the same comparison
    const leakCut = addDays(window.end, 1);
    const leakyReal = priceWindow(cat, placeId, reading, window, saleDate, { leakCut });
    const leakyBlind = priceWindow(catalogueFor(result, placeId, blank), placeId, reading, window, saleDate, { leakCut });
    if (!same(leakyReal, leakyBlind)) leakFlagged++;
    // (ii-b) the job's literal plant: the window's own values copied into the days ending the day before the sale date
    const planted = editedTables(result, placeId, usesHourly, (column, table, isHourly) => {
      const span = hourSpan(window);
      const from = isHourly ? hourIdx(table, span.start, span.startHour) : idxOf(table, window.start);
      const length = isHourly ? span.hours : window.days;
      const cut = isHourly ? hourIdx(table, saleDate, 0) : idxOf(table, saleDate);
      for (let k = 0; k < length; k++) if (cut - length + k >= 0) column[cut - length + k] = column[from + k];
    });
    if (!same(priceWindow(catalogueFor(result, placeId, planted), placeId, reading, window, saleDate), real)) literalChanged++;
  }
  return {
    contracts: picked.length, changedByBlanking, storedMismatch, leakFlagged, leakMin, literalPlantChanged: literalChanged, failures,
    passI: picked.length === count && changedByBlanking === 0 && storedMismatch === 0,
    passII: leakFlagged >= leakMin,
  };
}

// Check (iii). taker(rows, w, slot, side, shuffledValue) says whether the buyer takes; the default is a picker
// (buyer 1 = Picker A, 2 = Picker B) against one method's prices (0 = H-1.0, 1 = H-2.0), which does not look at the
// value. Returns the largest cells with their differences in percentage points.
export function shuffledControl(result, { shuffles = SHUFFLES, cells = SHUFFLE_CELLS, limit = SHUFFLE_LIMIT_POINTS, seed = SEED, taker = null, method = 0, buyer = 1 } = {}) {
  const { rows } = result;
  const takes = taker ?? ((r, w, slot, side) => pickerTakes(r.pickOf(w * 3 + slot, buyer), r.price(w * 3 + slot, side, method), SIDES[side]));
  // shuffle groups: reading, place, window kind, calendar month of the window start
  const groups = new Map();
  for (let w = 0; w < rows.n; w++) {
    const key = ((rows.market[w] * 64 + rows.place[w]) * 8 + rows.kind[w]) * 16 + rows.month[w];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(w);
  }
  const groupOf = new Int32Array(rows.n);
  const members = [...groups.values()];
  members.forEach((list, g) => list.forEach((w) => { groupOf[w] = g; }));
  const baseCell = (w, side) => (rows.market[w] * N_K + rows.kind[w]) * 2 + side;
  const nBase = N_M * N_K * 2;
  // the share of a row's shuffle group whose value makes YES win at this line (the matched sample), kept once
  const yesShare = new Float32Array(rows.n * 3).fill(-1);
  const shareOf = (w, slot, side) => {
    const at = w * 3 + slot;
    if (yesShare[at] < 0) {
      const reading = MARKETS[rows.market[w]];
      const list = members[groupOf[w]];
      let hits = 0;
      for (const other of list) if (meetsLine(reading, rows.value[other], rows.line[at])) hits++;
      yesShare[at] = hits / list.length;
    }
    return side === 0 ? yesShare[at] : 1 - yesShare[at];
  };
  const taken = new Float64Array(nBase);
  const hit = new Float64Array(nBase);
  const matched = new Float64Array(nBase);
  const realTaken = new Float64Array(nBase);
  const realHit = new Float64Array(nBase);
  const realMatched = new Float64Array(nBase);
  const score = (value, nArr, hitArr, matchedArr) => {
    for (let w = 0; w < rows.n; w++) {
      const reading = MARKETS[rows.market[w]];
      for (let slot = 0; slot < rows.lines[w]; slot++) {
        for (let side = 0; side < 2; side++) {
          if (!rows.price(w * 3 + slot, side, method)) continue;
          if (!takes(rows, w, slot, side, value[w])) continue;
          const cell = baseCell(w, side);
          nArr[cell]++;
          if (sideWins(reading, value[w], rows.line[w * 3 + slot], SIDES[side])) hitArr[cell]++;
          matchedArr[cell] += shareOf(w, slot, side);
        }
      }
    }
  };
  score(rows.value, realTaken, realHit, realMatched);
  const shuffled = new Float64Array(rows.n);
  for (let k = 1; k <= shuffles; k++) {
    const random = rng(seed + k);
    for (const list of members) {
      const order = list.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      list.forEach((w, i) => { shuffled[w] = rows.value[order[i]]; });
    }
    score(shuffled, taken, hit, matched);
  }
  const ranked = [...taken.keys()].filter((c) => taken[c] > 0).sort((x, y) => taken[y] - taken[x] || x - y).slice(0, cells);
  const out = ranked.map((c) => ({
    market: MARKETS[Math.floor(c / 2 / N_K)].id, kind: KINDS[Math.floor(c / 2) % N_K], side: SIDES[c % 2],
    takenPerShuffle: taken[c] / shuffles,
    shuffledDiffPoints: (100 * (hit[c] - matched[c])) / taken[c],
    realDiffPoints: realTaken[c] > 0 ? (100 * (realHit[c] - realMatched[c])) / realTaken[c] : null,
  }));
  const largest = out.reduce((m, c) => Math.max(m, Math.abs(c.shuffledDiffPoints)), 0);
  return { method: METHODS[method], buyer: BUYERS[buyer], shuffles, limitPoints: limit, groups: members.length, cells: out, largestAbsPoints: largest, pass: out.length > 0 && largest <= limit };
}

// Addendum 1: the control for each picker against each method's prices. Every one of the four must pass.
export function shuffledControls(result, options = {}) {
  const runs = [];
  for (let method = 0; method < N_METHODS; method++) for (const buyer of [1, 2]) runs.push(shuffledControl(result, { ...options, method, buyer }));
  // Addendum 1a: a pair in which nothing is taken (Picker A against H-2.0, by construction) has no cell to test.
  const empty = (r) => r.cells.length === 0 && r.buyer === 'picker' && r.method === 'H-2.0';
  return { runs, limitPoints: runs[0].limitPoints, largestAbsPoints: Math.max(...runs.map((r) => r.largestAbsPoints)), pass: runs.every((r) => r.pass || empty(r)) };
}

// Check (iv): the cell totals kept during the run against totals recomputed from the row list by other code.
export function recomputeTotals(rows) {
  const map = new Map();
  const add = (key, year, taken, collected, paid) => {
    const k = `${key}|${year}`;
    let t = map.get(k);
    if (!t) map.set(k, (t = [0, 0, 0, 0]));
    t[0]++;
    if (taken) {
      t[1]++;
      t[2] += collected;
      t[3] += paid;
    }
  };
  for (let w = 0; w < rows.n; w++) {
    const reading = MARKETS[rows.market[w]];
    const kind = KINDS[rows.kind[w]];
    for (let slot = 0; slot < rows.lines[w]; slot++) {
      const at = w * 3 + slot;
      const hitYes = meetsLine(reading, rows.value[w], rows.line[at]);
      for (const method of METHODS) {
        const v2 = method === 'H-2.0';
        for (const side of SIDES) {
          const priceMilli = side === 'yes' ? (v2 ? rows.yes2[at] : rows.yes[at]) : v2 ? rows.no2[at] : rows.no[at];
          if (priceMilli === 0) continue;
          const collected = priceMilli * 10;
          const paid = (side === 'yes') === hitYes ? 10000 : 0;
          for (const buyer of BUYERS) {
            const taken = buyer === 'everyone' || pickerTakes(buyer === 'picker' ? rows.pick[at] : rows.pickB[at], priceMilli, side);
            const tail = `${side}|${buyer}${v2 ? '|H2' : ''}`;
            add(`M|${reading.id}|${kind}|${tail}`, rows.year[w], taken, collected, paid);
            add(`F|${reading.family}|${kind}|${tail}`, rows.year[w], taken, collected, paid);
            if (kind === 'a' || kind === 'b') {
              add(`MP|${reading.id}|ab|${tail}`, rows.year[w], taken, collected, paid);
              add(`FP|${reading.family}|ab|${tail}`, rows.year[w], taken, collected, paid);
            }
          }
        }
      }
    }
  }
  return map;
}

export function moneyCheck(result) {
  const again = recomputeTotals(result.rows);
  let compared = 0;
  let different = 0;
  const seen = new Set();
  for (let cell = 0; cell < N_CELLS; cell++) {
    for (let y = 0; y < N_YEARS; y++) {
      const at = (cell * N_YEARS + y) * METRICS;
      const key = `${cellKey(cell)}|${YEAR0 + y}`;
      const other = again.get(key) ?? [0, 0, 0, 0];
      seen.add(key);
      if (result.totals[at] === 0 && other[0] === 0) continue;
      compared++;
      for (let m = 0; m < METRICS; m++) if (result.totals[at + m] !== other[m]) { different++; break; }
    }
  }
  for (const key of again.keys()) if (!seen.has(key)) different++;
  return { cellYearsCompared: compared, different, pass: compared > 0 && different === 0 };
}

// Check (v): a real Venue on the sale date, no forecast, asked through rfq; and its suggested lines. The prices
// compared are those of the method the venue prices by (VENUE_METHOD).
export function parityCheck(result, { count = PARITY_CONTRACTS, seed = SEED + 77 } = {}) {
  const { rows, places, data } = result;
  const picked = drawRows(rows, count, seed);
  let different = 0;
  const failures = [];
  for (const { w, slot } of picked) {
    const placeId = places[rows.place[w]];
    const reading = MARKETS[rows.market[w]];
    const saleDate = dateOfSale(rows, w);
    const window = windowFor(KINDS[rows.kind[w]], saleDate);
    const spec = window.kind === 'hours' ? { start: `${window.start}T${String(window.startHour).padStart(2, '0')}`, hours: window.hours } : { start: window.start, days: window.days };
    const venue = new Venue({ data, now: () => 1000000, forecast: null, simDate: saleDate });
    const stored = rows.priced(w);
    const lines = venue.marketDetail(reading.id, { place: placeId, ...spec }).lines.map((l) => l.line);
    let ok = same(lines, stored.lines.map((l) => l.line));
    for (const side of SIDES) {
      // A side the backtest did not hold (reading.failedSides, added 2026-11-16 after REPORT-v2) is priced as tier B on
      // purpose, so the venue no longer matches the frozen run there. Only that side is skipped.
      if (reading.failedSides?.includes(side)) continue;
      const answer = venue.rfq({ account: 'backtest', market: reading.id, place: placeId, line: stored.lines[slot].line, window: spec, side, size: SIZE_CENTS / 100 });
      const house = answer.quotes.find((q) => q.maker === 'house');
      const mine = stored.lines[slot][VENUE_METHOD === 1 ? `${side}2` : side];
      if ((house ? Math.round(house.price * 1000) : 0) !== mine) ok = false;
      if (house && house.tier !== stored.tier) ok = false;
    }
    if (!ok) {
      different++;
      if (failures.length < 5) failures.push({ place: placeId, market: reading.id, window: window.code, saleDate });
    }
  }
  return { contracts: picked.length, different, failures, pass: picked.length === count && different === 0 };
}

// ---------- loss ratios (only after every gate has passed) ----------

const r4 = (x) => (x === null ? null : Math.round(x * 1e4) / 1e4);

function ratioStats(key, yearSums) { // yearSums: [{ year, offered, taken, collected, paid }]
  const used = yearSums.filter((y) => y.offered > 0);
  const total = (k) => used.reduce((s, y) => s + y[k], 0);
  const out = { years: used.length, offered: total('offered'), taken: total('taken'), collected: total('collected') / 100, paid: total('paid') / 100 };
  out.lossRatio = out.collected > 0 ? r4(out.paid / out.collected) : null;
  out.interval = null;
  if (used.length > 0 && out.collected > 0) {
    const random = rng(SEED ^ fnv1a(key));
    const draws = [];
    for (let d = 0; d < DRAWS; d++) {
      let paid = 0;
      let collected = 0;
      for (let i = 0; i < used.length; i++) {
        const y = used[Math.floor(random() * used.length)];
        paid += y.paid;
        collected += y.collected;
      }
      if (collected > 0) draws.push(paid / collected);
    }
    if (draws.length >= DRAWS / 2) {
      draws.sort((x, y) => x - y);
      out.interval = [r4(draws[Math.floor(0.025 * draws.length)]), r4(draws[Math.min(draws.length - 1, Math.floor(0.975 * draws.length))])];
    }
  }
  if (out.taken < MIN_TAKEN) out.word = 'too few';
  else if (out.interval && out.interval[0] > 1) out.word = 'house lost';
  else if (out.interval && out.interval[1] < 1) out.word = 'house kept a margin';
  else out.word = 'cannot tell';
  return out;
}

export function cellStats(result) {
  const cells = [];
  for (let cell = 0; cell < N_CELLS; cell++) {
    const yearSums = [];
    for (let y = 0; y < N_YEARS; y++) {
      const at = (cell * N_YEARS + y) * METRICS;
      yearSums.push({ year: YEAR0 + y, offered: result.totals[at], taken: result.totals[at + 1], collected: result.totals[at + 2], paid: result.totals[at + 3] });
    }
    if (!yearSums.some((y) => y.offered > 0)) continue;
    const key = cellKey(cell);
    const [type, name, kind, side, buyer, v2] = key.split('|');
    const stats = ratioStats(key, yearSums);
    const entry = { key, type: { M: 'market x window', MP: 'market, windows a+b', F: 'family x window', FP: 'family, windows a+b' }[type], name, window: kind, side, buyer, method: v2 ? 'H-2.0' : 'H-1.0', ...stats };
    if (type === 'MP' || type === 'FP') {
      const ex = ratioStats(`${key}|ex2026`, yearSums.filter((y) => y.year !== 2026));
      entry.without2026 = { taken: ex.taken, lossRatio: ex.lossRatio, interval: ex.interval, word: ex.word };
    }
    cells.push(entry);
  }
  return cells;
}

// Rule 10 as amended by addendum 1 (A3): what the pooled cells would imply for each market's tier under one method,
// judged on Everyone and one picker (Picker B is the verdict; Picker A is the first run's reading). A suggestion only.
export function verdicts(cells, { method = 'H-1.0', picker = 'picker' } = {}) {
  return MARKETS.map((reading) => {
    const four = cells.filter((c) => c.key.startsWith(`MP|${reading.id}|`) && c.method === method && (c.buyer === 'everyone' || c.buyer === picker));
    if (four.length === 0) return { market: reading.id, family: reading.family, verdict: 'no contracts', failing: [], thin: [] };
    const label = (c) => `${c.side.toUpperCase()} vs ${BUYER_TEXT[c.buyer]}`;
    const failing = four.filter((c) => c.word === 'house lost' || (c.word === 'cannot tell' && !(c.lossRatio < 1))).map(label);
    const thin = four.filter((c) => c.word === 'too few').map(label);
    const verdict = failing.length ? 'does not hold' : thin.length || four.length < 4 ? 'not judged' : 'holds';
    return { market: reading.id, family: reading.family, velocity: reading.velocity, verdict, failing, thin };
  });
}

// The adoption rule (addendum 1, A3), on the pooled a+b market cells.
export function adoption(cells) {
  const pooled = (method, buyer) => cells.filter((c) => c.key.startsWith('MP|') && c.method === method && c.buyer === buyer);
  const count = (list, word) => list.filter((c) => c.word === word).length;
  const names = (list, word) => list.filter((c) => c.word === word).map((c) => `${c.name} ${c.side.toUpperCase()}`);
  const everyone = { h1: pooled('H-1.0', 'everyone'), h2: pooled('H-2.0', 'everyone') };
  const pickerB = { h1: pooled('H-1.0', 'pickerB'), h2: pooled('H-2.0', 'pickerB') };
  const out = {
    everyoneLostH1: names(everyone.h1, 'house lost'), everyoneLostH2: names(everyone.h2, 'house lost'),
    everyoneKeptH1: count(everyone.h1, 'house kept a margin'), everyoneKeptH2: count(everyone.h2, 'house kept a margin'),
    pickerBLostH1: names(pickerB.h1, 'house lost'), pickerBLostH2: names(pickerB.h2, 'house lost'),
  };
  out.part1 = everyone.h2.length > 0 && out.everyoneLostH2.length === 0 && out.everyoneKeptH2 >= out.everyoneKeptH1;
  out.part2 = pickerB.h2.length > 0 && out.pickerBLostH2.length < out.pickerBLostH1.length;
  out.adopt = out.part1 && out.part2;
  return out;
}

// ---------- the report ----------

const pct = (x) => (x === null || x === undefined ? '-' : `${(x * 100).toFixed(1)}%`);
const ratioText = (c) => (!c || c.lossRatio === null ? '-' : `${pct(c.lossRatio)}${c.interval ? ` (${pct(c.interval[0])} to ${pct(c.interval[1])})` : ''}`);
const num = (n) => Math.round(n).toLocaleString('en-US');
const BUYER_TEXT = { everyone: 'Everyone', picker: 'Picker A', pickerB: 'Picker B' };
const WORD_RANK = { 'house kept a margin': 0, 'cannot tell': 1, 'too few': 1, 'house lost': 2 };

export function reportText(summary) {
  const { cells, checks, counts, rules, adoption: rule } = summary;
  const byKey = new Map(cells.map((c) => [c.key, c]));
  const h1Cells = (type) => cells.filter((c) => c.key.startsWith(`${type}|`) && c.method === 'H-1.0');
  const other = (c) => byKey.get(`${c.key}|H2`);
  const order = (list) => list.slice().sort((x, y) => MARKET_ORDER(x.name) - MARKET_ORDER(y.name) || SIDES.indexOf(x.side) - SIDES.indexOf(y.side) || BUYERS.indexOf(x.buyer) - BUYERS.indexOf(y.buyer));
  const HEAD = ['| market | side | buyer | H-1.0 taken | H-1.0 loss ratio, simulated (95%) | H-1.0 word | H-2.0 taken | H-2.0 loss ratio, simulated (95%) | H-2.0 word |', '|---|---|---|---|---|---|---|---|---|'];
  const row = (c, name = c.name) => {
    const d = other(c);
    return `| ${name} | ${c.side.toUpperCase()} | ${BUYER_TEXT[c.buyer]} | ${num(c.taken)} | ${ratioText(c)} | ${c.word} | ${d ? num(d.taken) : '-'} | ${ratioText(d)} | ${d ? d.word : '-'} |`;
  };
  const pooled = order(h1Cells('MP'));
  const cellText = (c) => `${c.name} ${c.side.toUpperCase()} vs ${BUYER_TEXT[c.buyer]}: ${ratioText(c)}`;
  const lostList = (type, method, keep = () => true) => cells.filter((c) => c.key.startsWith(`${type}|`) && c.method === method && c.word === 'house lost' && keep(c));
  const verdictLine = (list) => {
    const of = (v) => list.filter((x) => x.verdict === v);
    return `holds (${of('holds').length}): ${of('holds').map((v) => v.market).join(', ') || 'none'}. Does not hold (${of('does not hold').length}): ${of('does not hold').map((v) => `${v.market} (${v.failing.join('; ')})`).join(', ') || 'none'}. Not judged, a cell had too few contracts (${of('not judged').length}): ${of('not judged').map((v) => `${v.market} (thin: ${v.thin.join('; ')})`).join(', ') || 'none'}.`;
  };
  const out = [];
  out.push('# Pricing fix H-2.0 beside H-1.0: walk-forward backtest, all 21 markets');
  out.push('');
  out.push('**Everything here is SIMULATED.** No real trade, buyer, maker or money. Prices are the venue\'s own past-weather prices, forecast off, replayed over past weather, by two methods on the same contracts: H-1.0 / HH-1.0 (today\'s) and H-2.0 / HH-2.0 (the fix: 20-year weighted pool, warming shift for HEAT and COLD, envelope against selective buying). Loss ratio = paid out / collected, simulated; over 100% means the house lost. The interval is 95%, from resampling whole calendar years.');
  out.push('');
  out.push(`Rules: \`tools/BACKTEST-RULES.md\` with addendum 1, sha256 \`${rules.sha256}\`, frozen ${rules.frozenAtUtc}, before any H-2.0 price or outcome was computed. Run started ${summary.startedAtUtc}, finished ${summary.finishedAtUtc}. The method, the backtest and the adoption rule were fixed before the run; nothing was tuned and no variant was tried. The first run (H-1.0 only) is kept in \`REPORT.md\` and \`summary.json\`.`);
  out.push('');
  out.push('## The answer (simulated)');
  out.push('');
  out.push(`**Adoption rule: ${rule.adopt ? 'PASSED. H-2.0 / HH-2.0 meets the rule.' : 'FAILED. H-1.0 stays the default.'}** Pooled over windows a and b, 21 markets x 2 sides.`);
  out.push('');
  out.push(`- Part 1, against Everyone: H-2.0 cells that say "house lost": ${rule.everyoneLostH2.length}${rule.everyoneLostH2.length ? ` (${rule.everyoneLostH2.join(', ')})` : ''} (needs 0; H-1.0 has ${rule.everyoneLostH1.length}${rule.everyoneLostH1.length ? `: ${rule.everyoneLostH1.join(', ')}` : ''}). Cells that say "house kept a margin": H-2.0 ${rule.everyoneKeptH2}, H-1.0 ${rule.everyoneKeptH1} (needs at least as many). **${rule.part1 ? 'Met' : 'Not met'}.**`);
  out.push(`- Part 2, against Picker B: cells that say "house lost": H-2.0 ${rule.pickerBLostH2.length}${rule.pickerBLostH2.length ? ` (${rule.pickerBLostH2.join(', ')})` : ''}, H-1.0 ${rule.pickerBLostH1.length}${rule.pickerBLostH1.length ? ` (${rule.pickerBLostH1.join(', ')})` : ''} (needs strictly fewer). **${rule.part2 ? 'Met' : 'Not met'}.**`);
  out.push('');
  out.push('**Which markets hold** (pooled a+b; YES and NO against Everyone and against Picker B; a suggestion for the owner, no tier was changed):');
  out.push('');
  out.push(`- H-1.0: ${verdictLine(summary.verdicts.h1)}`);
  out.push(`- H-2.0: ${verdictLine(summary.verdicts.h2)}`);
  out.push('');
  out.push('For comparison only, the same reading with Picker A in place of Picker B (Picker A is the first run\'s picker; under H-2.0 it is the house\'s own broad estimate, so it cannot beat the envelope by much):');
  out.push('');
  out.push(`- H-1.0: ${verdictLine(summary.verdicts.h1PickerA)}`);
  out.push(`- H-2.0: ${verdictLine(summary.verdicts.h2PickerA)}`);
  out.push('');
  out.push('**Where the house lost (simulated, interval wholly above 100%), windows a and b pooled:**');
  out.push('');
  for (const method of METHODS) out.push(`- ${method}: ${lostList('MP', method).map(cellText).join('; ') || 'no cell'}.`);
  out.push('');
  out.push('## Where H-2.0 is worse than H-1.0 (simulated, pooled a+b)');
  out.push('');
  const worseWord = pooled.filter((c) => other(c) && WORD_RANK[other(c).word] > WORD_RANK[c.word]);
  out.push(`- Cells whose word got worse: ${worseWord.map((c) => `${c.name} ${c.side.toUpperCase()} vs ${BUYER_TEXT[c.buyer]} (${c.word}, ${ratioText(c)} -> ${other(c).word}, ${ratioText(other(c))})`).join('; ') || 'none'}.`);
  for (const buyer of ['pickerB', 'picker']) {
    const worse = pooled.filter((c) => c.buyer === buyer && other(c) && other(c).lossRatio !== null && c.lossRatio !== null && other(c).lossRatio > c.lossRatio);
    out.push(`- Against ${BUYER_TEXT[buyer]}, the house's loss ratio is higher under H-2.0 in ${worse.length} of ${pooled.filter((c) => c.buyer === buyer).length} cells: ${worse.map((c) => `${c.name} ${c.side.toUpperCase()} ${pct(c.lossRatio)} -> ${pct(other(c).lossRatio)}`).join('; ') || 'none'}.`);
  }
  const everyone = pooled.filter((c) => c.buyer === 'everyone' && other(c));
  const dearer = everyone.filter((c) => other(c).lossRatio < c.lossRatio);
  out.push(`- Cost to an ordinary buyer: against Everyone a lower loss ratio means buyers got less back per dollar paid. H-2.0 pays Everyone back less than H-1.0 in ${dearer.length} of ${everyone.length} cells, and more in ${everyone.filter((c) => other(c).lossRatio > c.lossRatio).length}. Mean price per $1 of payout, all offered sides: ${SIDES.map((side) => { const list = everyone.filter((c) => c.side === side); const mean = (pick) => list.reduce((s, c) => s + pick(c).collected, 0) / list.reduce((s, c) => s + pick(c).offered, 0) / (SIZE_CENTS / 100); return `${side.toUpperCase()} H-1.0 ${mean((c) => c).toFixed(3)}, H-2.0 ${mean(other).toFixed(3)}`; }).join('; ')}.`);
  const fewer = everyone.filter((c) => other(c).offered < c.offered);
  out.push(`- Sides the house could not quote (price would cross its own fair at the 0.01 to 0.99 band): H-2.0 offers fewer sides than H-1.0 in ${fewer.length} of ${everyone.length} cells; in total H-1.0 offered ${num(everyone.reduce((s, c) => s + c.offered, 0))} pooled sides and H-2.0 ${num(everyone.reduce((s, c) => s + other(c).offered, 0))}.`);
  out.push('');
  out.push('## Buyers');
  out.push('');
  out.push('- **Everyone** buys every contract the house offers on that side.');
  out.push('- **Picker A** buys only when its own chance beats the price plus the 1% fee. Its chance: every earlier year, the window slid 30 days either way. Under H-2.0 this is the house\'s own broad estimate, so it is inside the envelope and shown for comparison only.');
  out.push('- **Picker B** buys by the same rule. Its chance: the latest 5 earlier years, the window slid 15 days either way. It is not inside the house\'s envelope, so it is the fair test. Neither picker has a forecast.');
  out.push('');
  out.push('## Windows a and b pooled, both methods side by side, one table per family (simulated)');
  out.push('');
  for (const family of FAMILY_IDS) {
    const label = FAMILIES.find((f) => f.id === family).label;
    const markets = MARKETS.filter((r) => r.family === family).map((r) => r.id);
    out.push(`### ${label}`);
    out.push('');
    out.push(...HEAD);
    out.push(...pooled.filter((c) => markets.includes(c.name)).map((c) => row(c)));
    out.push(...h1Cells('FP').filter((c) => c.name === family).map((c) => row(c, `**all ${label.toLowerCase()} markets**`)));
    out.push('');
    const tier = (list) => list.filter((x) => x.family === family).map((x) => `${x.market} ${x.verdict}`).join('; ');
    out.push(`Tier reading (Everyone and Picker B): H-1.0: ${tier(summary.verdicts.h1)}. H-2.0: ${tier(summary.verdicts.h2)}.`);
    out.push('');
  }
  out.push('## The same pooled cells without windows starting in 2026 (second read, not the verdict)');
  out.push('');
  out.push('| market | side | buyer | H-1.0 loss ratio (95%) | H-1.0 word | H-2.0 loss ratio (95%) | H-2.0 word |');
  out.push('|---|---|---|---|---|---|---|');
  out.push(...pooled.map((c) => `| ${c.name} | ${c.side.toUpperCase()} | ${BUYER_TEXT[c.buyer]} | ${ratioText(c.without2026)} | ${c.without2026.word} | ${ratioText(other(c)?.without2026)} | ${other(c)?.without2026.word ?? '-'} |`));
  out.push('');
  const differ = cells.filter((c) => c.key.startsWith('MP|') && c.without2026 && c.without2026.word !== c.word);
  out.push(`Cells whose word differs between the two reads: ${differ.map((c) => `${c.name} ${c.side.toUpperCase()} vs ${BUYER_TEXT[c.buyer]} ${c.method} (${c.word} -> ${c.without2026.word})`).join('; ') || 'none'}.`);
  out.push('');
  for (const kind of ['a', 'b', 'c', 'd', 'e']) {
    out.push(`## Window ${kind}: ${KIND_TEXT[kind]} (simulated)`);
    out.push('');
    if (kind === 'c') out.push('Kept to measure a past-weather price close in. No forecast buyer is in this test, so these numbers are the easy case.', '');
    if (kind === 'd' || kind === 'e') out.push('The 20 hourly places; sale dates from 2021 only. HH-1.0 beside HH-2.0. Does not enter the verdict.', '');
    out.push(...HEAD);
    out.push(...order(h1Cells('M').filter((c) => c.window === kind)).map((c) => row(c)));
    out.push('');
    out.push(`House lost in window ${kind}: ${METHODS.map((method) => `${method}: ${lostList('M', method, (c) => c.window === kind).map(cellText).join('; ') || 'no cell'}`).join('. ')}.`);
    out.push('');
  }
  out.push('## Checks, all passed before any loss ratio was added up');
  out.push('');
  out.push(`- **(i) No look-ahead:** ${checks.lookahead.contracts} random contracts; blanking every value on or after the sale date changed ${checks.lookahead.changedByBlanking} of them (lines, both methods' chances, prices and offers, both pickers' chances); ${checks.lookahead.storedMismatch} differed from what the run stored.`);
  out.push(`- **(ii) The check can fail:** a leaky copy of the pricing (every sample cut after the window ends) was flagged on ${checks.lookahead.leakFlagged} of ${checks.lookahead.contracts} (needed ${checks.lookahead.leakMin}). The job's literal plant (the outcome copied into the days just before the sale date) changed ${checks.lookahead.literalPlantChanged}.`);
  out.push(`- **(iii) Shuffled control**, each picker against each method, the 20 largest cells each (limit ${checks.shuffled.limitPoints.toFixed(2)} points): ${checks.shuffled.runs.map((r) => (r.cells.length ? `${BUYER_TEXT[r.buyer]} vs ${r.method} largest ${r.largestAbsPoints.toFixed(2)}` : `${BUYER_TEXT[r.buyer]} vs ${r.method} took nothing, so there is no cell to test (addendum 1a)`)).join('; ')}.`);
  out.push(`- **(iv) Money:** ${num(checks.money.cellYearsCompared)} cell-years recomputed from the row list; ${checks.money.different} differed.`);
  out.push(`- **(v) Parity with the venue:** ${checks.parity.contracts} random contracts quoted by a real Venue through rfq (${METHODS[checks.parity.method]} prices, the method the venue priced by during the run); ${checks.parity.different} differed. The other method has no venue path in this run.`);
  if (summary.firstRun) out.push(`- **First run reproduced (reported, not a gate):** ${num(summary.firstRun.compared)} H-1.0 cells of Everyone and Picker A compared with \`summary.json\` (offered, taken, collected, paid, loss ratio, interval, word); ${summary.firstRun.different} differed.`);
  out.push('');
  out.push('## Counts (simulated)');
  out.push('');
  out.push(`- Windows priced: ${num(counts.windowsPriced)}. Contracts (window x line): ${num(counts.contracts)}.`);
  out.push(`- **Trial count: ${num(counts.byMethod[0].sidesOffered + counts.byMethod[1].sidesOffered)} contract sides offered** (H-1.0 ${num(counts.byMethod[0].sidesOffered)}, H-2.0 ${num(counts.byMethod[1].sidesOffered)}). One full run.`);
  out.push(`- Taken: ${counts.byMethod.map((m, i) => `${METHODS[i]}: Picker A ${num(m.pickerATaken)}, Picker B ${num(m.pickerBTaken)}`).join('; ')}.`);
  out.push(`- Void windows dropped: ${num(counts.voidWindows)}. Skipped: ${Object.entries(counts.skipped).map(([k, n]) => `${k} ${num(n)}`).join(', ')}.`);
  out.push('');
  out.push('## Limits');
  out.push('');
  out.push('- Simulated. There is no real demand here: real buyers choose what to ask for, and nobody knows what they would choose.');
  out.push('- Neither picker has a forecast. The earlier study found a past-weather price loses to a forecast reader at every lead from 1 to 10 days. Windows c, d and e start 2 to 3 days after the sale date, so their numbers are the easy case.');
  out.push('- Picker B is one selective buyer, fixed before the run. A different buyer (another pool, a trend of its own, a forecast) may find what Picker B does not. Passing against Picker B is not passing against every buyer.');
  out.push('- Picker A against H-2.0 is not a test: its estimate is one end of the house\'s envelope.');
  out.push('- The daily tables are NASA POWER grid cells, not stations. The earlier study found POWER rain jumps from January 2026 and that October 2026 is off in every field; the second-read table leaves 2026 out.');
  out.push('- The hourly tables start in 2015, so HH-2.0 has no trend shift (fewer than 15 yearly means) and pools the same years as HH-1.0; it differs by the year weights and the envelope only. Hourly cells rest on 6 calendar years.');
  out.push('- The sample margin is fed the H-2.0 pool\'s year count (up to 20), though the year weights make it worth about 15 equal years (addendum 1, interpretation e).');
  out.push('- Windows from one sale date and the next overlap for window b, and places share weather. Resampling whole years covers the first; it does not cover everything places share within a year.');
  out.push('- One size ($100), a fresh vault, no inventory. Lines are the three H-1.0 suggested lines only.');
  out.push('- Many cells were read at once. A few "house lost" or "kept a margin" words can be chance; the pooled rows are the ones to lean on.');
  out.push('- The hourly station tables came through an archive whose terms are not cleared for commercial use (data/hourly/SOURCES.md). Prototype only.');
  out.push('');
  return `${out.join('\n')}`;
}
const MARKET_ORDER = (name) => { const i = MARKET_INDEX.get(name); return i === undefined ? 1000 + FAMILY_IDS.indexOf(name) : i; };

// ---------- main ----------

export const SUMMARY_FILE = 'summary-v2.json';
export const REPORT_FILE = 'REPORT-v2.md';

export function rulesHash() {
  return crypto.createHash('sha256').update(fs.readFileSync(RULES_FILE)).digest('hex');
}

// The frozen rules record: the first line of data/backtest/summary-v2.json.
export function frozenRecord() {
  const file = `${OUT_DIR}${SUMMARY_FILE}`;
  if (!fs.existsSync(file)) throw new Error(`data/backtest/${SUMMARY_FILE} is missing: freeze the rules first (its first line holds the rules hash and time).`);
  const firstLine = fs.readFileSync(file, 'utf8').split('\n')[0];
  return JSON.parse(`${firstLine.replace(/,\s*$/, '')}}`).rules;
}

function frozenRules() {
  const rules = frozenRecord();
  const now = rulesHash();
  if (rules.sha256 !== now) throw new Error(`tools/BACKTEST-RULES.md has sha256 ${now}, but ${rules.sha256} was frozen. Write a dated addendum and record the new hash before running.`);
  return rules;
}

// The H-1.0 cells of Everyone and Picker A against the first run's summary.json. Reported, not a gate.
function compareFirstRun(cells) {
  const file = `${OUT_DIR}summary.json`;
  if (!fs.existsSync(file)) return null;
  const first = new Map(JSON.parse(fs.readFileSync(file, 'utf8')).cells.map((c) => [c.key, c]));
  let compared = 0;
  let different = 0;
  for (const c of cells) {
    if (c.method !== 'H-1.0' || c.buyer === 'pickerB') continue;
    compared++;
    const old = first.get(c.key);
    if (!old || !same([old.offered, old.taken, old.collected, old.paid, old.lossRatio, old.interval, old.word], [c.offered, c.taken, c.collected, c.paid, c.lossRatio, c.interval, c.word])) different++;
  }
  return { compared, firstRunCells: first.size, different };
}

function main() {
  const args = process.argv.slice(2);
  const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const places = arg('--places')?.split(',') ?? null;
  const every = Number(arg('--every') ?? 1);
  const full = !places && every === 1;
  const outDir = arg('--out') ? `${arg('--out').replace(/\/$/, '')}/` : OUT_DIR;
  if (!full && outDir === OUT_DIR) throw new Error('A slice must be written somewhere else: pass --out <folder>.');
  const rules = frozenRules();
  const log = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`);
  const startedAtUtc = new Date().toISOString();
  log(`rules ${rules.sha256} frozen ${rules.frozenAtUtc}; ${full ? 'full run' : 'slice'}`);

  const result = run({ places, every, log, gate: full });
  log(`run done: ${result.rows.n} windows, peak ${result.peakMb} MB. Checks next; no loss ratio has been added up.`);
  const scale = full ? {} : { count: Math.min(LOOKAHEAD_CONTRACTS, 60), leakMin: 30 };
  const lookahead = lookaheadChecks(result, scale);
  log(`(i) no look-ahead: ${lookahead.changedByBlanking} changed, ${lookahead.storedMismatch} stored mismatches of ${lookahead.contracts}: ${lookahead.passI ? 'pass' : 'FAIL'}`);
  log(`(ii) planted leak flagged on ${lookahead.leakFlagged} (need ${lookahead.leakMin}): ${lookahead.passII ? 'pass' : 'FAIL'}; literal plant changed ${lookahead.literalPlantChanged}`);
  // A slice has small cells, so one shuffle is noisy: a slice pools 200 shuffles. The full run uses the frozen 5.
  const shuffled = shuffledControls(result, full ? {} : { shuffles: 200 });
  for (const r of shuffled.runs) log(`(iii) shuffled control, ${BUYER_TEXT[r.buyer]} vs ${r.method}: largest ${r.largestAbsPoints.toFixed(3)} points in ${r.cells.length} cells: ${r.pass ? 'pass' : r.cells.length ? 'FAIL' : 'nothing taken, no cell to test'}`);
  log(`(iii) gate: ${shuffled.pass ? 'pass' : 'FAIL'}`);
  const money = moneyCheck(result);
  log(`(iv) money: ${money.different} of ${money.cellYearsCompared} cell-years differ: ${money.pass ? 'pass' : 'FAIL'}`);
  const parity = { ...parityCheck(result, full ? {} : { count: 12 }), method: VENUE_METHOD };
  log(`(v) parity with the venue (${METHODS[VENUE_METHOD]}): ${parity.different} of ${parity.contracts} differ: ${parity.pass ? 'pass' : 'FAIL'}`);
  const peakMb = Math.max(result.peakMb, rssMb());
  const checks = { lookahead, shuffled, money, parity };
  const passed = lookahead.passI && lookahead.passII && shuffled.pass && money.pass && parity.pass && peakMb < 1400;
  if (!passed) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(`${outDir}CHECKS-FAILED.json`, `${JSON.stringify({ rules, startedAtUtc, peakMb, checks }, null, 1)}\n`);
    console.error(`A check failed (or memory went over 1,400 MB: peak ${peakMb} MB). No results written. See ${outDir}CHECKS-FAILED.json`);
    process.exit(2);
  }

  const cells = cellStats(result);
  const summary = {
    note: 'SIMULATED. No real trade, buyer, maker or money. Walk-forward backtest of the house\'s own past-weather prices, methods H-1.0 / HH-1.0 and H-2.0 / HH-2.0 side by side, forecast off. Rules: tools/BACKTEST-RULES.md with addendum 1.',
    slice: full ? null : { places, every },
    startedAtUtc, finishedAtUtc: new Date().toISOString(), peakMb,
    settings: { sizeDollars: SIZE_CENTS / 100, vault: 250000, fee: FEE, dailySales: DAILY_SALES, hourlySales: HOURLY_SALES, windows: KIND_TEXT, pickerShiftDays: PICKER_SHIFT_DAYS, pickerB: PICKER_B, methods: METHODS, draws: DRAWS, seed: SEED, minTaken: MIN_TAKEN },
    places: { daily: result.places.filter((id) => !places || places.includes(id)).length, hourly: result.places.filter((id) => (!places || places.includes(id)) && result.cat.places.get(id).hourly).length },
    counts: result.counts, trialCount: result.counts.byMethod[0].sidesOffered + result.counts.byMethod[1].sidesOffered,
    checks, firstRun: full ? compareFirstRun(cells) : null,
    adoption: adoption(cells),
    verdicts: {
      h1: verdicts(cells, { method: 'H-1.0', picker: 'pickerB' }), h2: verdicts(cells, { method: 'H-2.0', picker: 'pickerB' }),
      h1PickerA: verdicts(cells, { method: 'H-1.0', picker: 'picker' }), h2PickerA: verdicts(cells, { method: 'H-2.0', picker: 'picker' }),
    },
    cells,
  };
  fs.mkdirSync(outDir, { recursive: true });
  const body = JSON.stringify(summary, null, 1);
  fs.writeFileSync(`${outDir}${SUMMARY_FILE}`, `{"rules":${JSON.stringify(rules)},\n${body.slice(1).replace(/^\n/, '')}\n`);
  fs.writeFileSync(`${outDir}${REPORT_FILE}`, `${reportText({ ...summary, rules })}\n`);
  if (fs.existsSync(`${outDir}CHECKS-FAILED.json`)) fs.rmSync(`${outDir}CHECKS-FAILED.json`);
  log(`wrote ${outDir}${SUMMARY_FILE} and ${REPORT_FILE}; ${summary.trialCount} contract sides; adoption rule ${summary.adoption.adopt ? 'PASSED' : 'FAILED'}; peak ${peakMb} MB`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
