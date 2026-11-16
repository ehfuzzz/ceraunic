// Ceraunic demo engine. Browser ES module, no dependencies.
// Everything here is a simulation: nothing is live, every market maker and the vault are made up.
//
// Conventions
// - A table is { start: 'YYYY-MM-DD', n, tmax: [], tmin: [], rain: [], snow: [], wind: [], gust: [], r1h: [], r3h: [], swing: [] }.
//   City files and forecast members share this shape, so one evaluator works on both.
// - Index i means start + i days. Days of week: 0 = Sunday ... 6 = Saturday.
// - A price is dollars per $1 of payout. Bid and ask are always prices of the YES side:
//   buying YES costs the ask, buying NO costs 1 - bid.
// - A contract is:
//     { hazard: 'heat', threshold: 35,
//       month: 7, day: 1, days: 10,            // calendar window, or use startDate: '2027-07-01'
//       season: { startMonth: 5, endMonth: 9 }, // optional, whole months, replaces month/day/days
//       dows: [0, 6],                          // optional, only these days of the week count
//       perDay: true,                          // optional, pays once per qualifying day
//       shift: 7,                              // optional, climate start-date spread in days
//       thin: 1 }                              // optional, thin-market multiplier for quotes

// Per-contract fee: 1% of the premium. Buyer's all-in price = price x (1 + FEE).
export const FEE = 0.01;
// Paid to the vault when it takes over a position: 0.5% of size.
export const LIQUIDATION_FEE = 0.005;
// The small simulated vault starts at full collateral: $1 set aside for every $1 of cover it stands behind.
// Premium it might collect doesn't count. The walk-forward test can't measure a 1-in-100 year, so no lower figure is used.
export const VAULT_BACKING_PER_DOLLAR = 1;
// Made-up money. A position only opens if the vault can back all of it.
export const SIM_VAULT_CASH = 100000;
// The most cover this cash can stand behind at full collateral.
export const vaultRoom = (cash = SIM_VAULT_CASH, openCover = 0) => Math.max(0, cash / VAULT_BACKING_PER_DOLLAR - openCover);

const DAY_MS = 86400000;
// Pool 3 weeks either side so the line and price don't chase the same few windows (.planning/PRICING-WALKFORWARD.md).
const DEFAULT_SHIFT = 21;
const PRICE_MIN = 0.01;
const PRICE_MAX = 0.99;
// Maintenance margin starts at this share of the initial margin, then ramps to 100%.
const MAINTENANCE_SHARE = 0.5;
// Half-spread added to the base rate when replayCover is not given a price.
const REPLAY_HALF_SPREAD = 0.02;

// ---------- which weather history the demo uses: one setting ----------
// Open-Meteo is non-commercial: fine for this demo or a paper, not for the product.
// To switch: wait for the arm E comparison, run tools/pull-era5-tables.mjs, change HISTORY_SETTING, run build.sh.
//   start, end  what the archive request asks for
//   models      null is Open-Meteo's default, which changes model under the same request (the table jumps in
//               .planning/PRICING-WALKFORWARD.md). 'era5' pins it.
//   poolYears   null prices from every year in the table. A number prices from only the latest years: long history
//               priced worse than 10 years in the walk-forward test, because old years run too cold.
//   dataDir     where the 16 marked cities' tables are served from
//   hourlyTimeoutMs  how long the Worker waits for the hourly archive before it uses the daily backup
export const HISTORY_SETTINGS = {
  current: { start: '2015-01-01', end: '2025-10-31', models: null, poolYears: null, dataDir: 'data', hourlyTimeoutMs: 8000, directTimeoutMs: 8000 },
  'era5-long': { start: '2000-01-01', end: '2026-10-25', models: 'era5', poolYears: 10, dataDir: 'data/era5-long', hourlyTimeoutMs: 20000, directTimeoutMs: 20000 },
};
export const HISTORY_SETTING = 'current';
export const HISTORY = HISTORY_SETTINGS[HISTORY_SETTING];
export const cityTablePath = (id, setting = HISTORY_SETTING) => `${HISTORY_SETTINGS[setting].dataDir}/${encodeURIComponent(id)}.json`;

export const HAZARDS = [
  {
    id: 'heat', label: 'Heat', plainName: "Any day's high reaches the line",
    field: 'tmax', agg: 'max', op: '>=', unit: 'C', defaultWindowDays: 7, min: -10, max: 55, step: 1, defaultThreshold: 35,
    whoBuysYes: 'An outdoor crew or event that loses work on very hot days wants paying if it happens.',
    whoBuysNo: 'An air-conditioning installer earns more in a heat wave, so it can sell that side.',
  },
  {
    id: 'cold', label: 'Cold', plainName: "Any day's low falls to the line",
    field: 'tmin', agg: 'min', op: '<=', unit: 'C', defaultWindowDays: 7, min: -50, max: 30, step: 1, defaultThreshold: 0,
    whoBuysYes: 'An orchard or a water utility wants paying if a hard freeze hits.',
    whoBuysNo: 'A heating-oil seller earns more in a cold snap, so it can sell that side.',
  },
  {
    id: 'rain', label: 'Rain', plainName: 'Total rain over the window reaches the line',
    field: 'rain', agg: 'sum', op: '>=', unit: 'mm', defaultWindowDays: 7, min: 1, max: 500, step: 1, defaultThreshold: 50,
    whoBuysYes: 'A builder or an outdoor venue wants paying if a wet spell stops work.',
    whoBuysNo: 'A cinema or a delivery app gets busier in the rain, so it can sell that side.',
  },
  {
    id: 'dry', label: 'Dry spell', plainName: 'Total rain over the window stays at or under the line',
    field: 'rain', agg: 'sum', op: '<=', unit: 'mm', defaultWindowDays: 30, min: 0, max: 200, step: 5, defaultThreshold: 10,
    whoBuysYes: 'A farmer wants paying if the rain does not come.',
    whoBuysNo: 'A paving or roofing firm gets more work days when it is dry, so it can sell that side.',
  },
  {
    id: 'snow', label: 'Snow', plainName: 'Total snow over the window reaches the line',
    field: 'snow', agg: 'sum', op: '>=', unit: 'cm', defaultWindowDays: 7, min: 1, max: 200, step: 1, defaultThreshold: 10,
    whoBuysYes: 'A city road department wants paying if plowing costs jump.',
    whoBuysNo: 'A ski resort or a plow contractor earns more when it snows, so it can sell that side.',
  },
  {
    id: 'wind', label: 'Wind', plainName: 'The peak gust reaches the line',
    field: 'gust', agg: 'max', op: '>=', unit: 'km/h', defaultWindowDays: 7, min: 20, max: 200, step: 5, defaultThreshold: 70,
    whoBuysYes: 'A crane operator or a port wants paying if high winds stop the work.',
    whoBuysNo: 'A roof-repair firm earns more after a wind storm, so it can sell that side.',
  },
  {
    id: 'calm', label: 'Calm', plainName: 'The average daily top wind stays at or under the line',
    field: 'wind', agg: 'mean', op: '<=', unit: 'km/h', defaultWindowDays: 7, min: 2, max: 60, step: 1, defaultThreshold: 15,
    whoBuysYes: 'A wind farm wants paying if the air goes still and output drops.',
    whoBuysNo: 'A crane operator works more days when it is calm, so it can sell that side.',
  },
  {
    id: 'monsoon', label: 'Monsoon', plainName: 'Total rain over a long season reaches the line',
    field: 'rain', agg: 'sum', op: '>=', unit: 'mm', defaultWindowDays: 90, min: 50, max: 3000, step: 25, defaultThreshold: 500,
    whoBuysYes: 'A brick kiln or a road builder wants paying if a heavy season stops work.',
    whoBuysNo: 'A rice farmer or a hydro plant does well in a heavy season, so it can sell that side.',
  },
  {
    id: 'drought', label: 'Drought', plainName: 'Total rain over a long season stays at or under the line',
    field: 'rain', agg: 'sum', op: '<=', unit: 'mm', defaultWindowDays: 90, min: 0, max: 1000, step: 10, defaultThreshold: 100,
    whoBuysYes: 'A farmer or a hydro plant wants paying if the season fails.',
    whoBuysNo: 'A solar farm or a builder does well in a dry season, so it can sell that side.',
  },
  {
    id: 'swing', label: 'Temperature swing', plainName: 'The biggest day-to-day change in the high reaches the line',
    field: 'swing', agg: 'max', op: '>=', unit: 'C', defaultWindowDays: 7, min: 1, max: 30, step: 1, defaultThreshold: 12,
    whoBuysYes: 'A power grid operator or a greenhouse wants paying if a sudden swing throws off its plans.',
    whoBuysNo: 'A power trader with spare capacity can earn on sudden swings, so it can sell that side.',
  },
];

// ---------- small helpers ----------

const roundTo = (x, dp = 6) => {
  const f = 10 ** dp;
  return Math.round(x * f) / f + 0; // + 0 turns -0 into 0
};
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const sumOf = (xs) => xs.reduce((a, b) => a + b, 0);
const isoDiffDays = (a, b) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);

// Accepts a hazard id or a hazard object.
export function getHazard(hazard) {
  if (hazard && typeof hazard === 'object') return hazard;
  const found = HAZARDS.find((h) => h.id === hazard);
  if (!found) throw new Error(`Unknown hazard: ${hazard}`);
  return found;
}

const startMs = (table) => Date.parse(`${table.start}T00:00:00Z`);

// Day count from table.start, so leap days are counted correctly. Feb 29 in a non-leap year rolls to Mar 1.
export function dateToIdx(table, year, month, day) {
  return Math.round((Date.UTC(year, month - 1, day) - startMs(table)) / DAY_MS);
}

export function idxToDate(table, idx) {
  const d = new Date(startMs(table) + idx * DAY_MS);
  return {
    year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
    dow: d.getUTCDay(), iso: d.toISOString().slice(0, 10),
  };
}

const tableLength = (table) => table.n ?? table.tmax?.length ?? 0;

function valueAt(table, field, idx) {
  if (idx < 0 || idx >= tableLength(table)) return null;
  const v = table[field]?.[idx];
  return Number.isFinite(v) ? v : null;
}

// Values of the days that count in a window (number or null), after the day-of-week filter.
function windowValues(table, hazard, startIdx, days, dows) {
  const firstDow = new Date(startMs(table)).getUTCDay();
  const out = [];
  for (let i = startIdx; i < startIdx + days; i++) {
    if (dows && !dows.includes((((firstDow + i) % 7) + 7) % 7)) continue;
    out.push(valueAt(table, hazard.field, i));
  }
  return out;
}

// How many days of a window count after the day-of-week filter, data or no data.
function countedDays(table, startIdx, days, dows) {
  if (!dows) return days;
  let count = 0;
  for (let i = startIdx; i < startIdx + days; i++) if (dows.includes(idxToDate(table, i).dow)) count++;
  return count;
}

const tooManyMissing = (missing, total) => total === 0 || missing * 5 > total; // over 20%

// Rounding first stops float noise deciding an edge case (0.1 + 0.2 must count as <= 0.3).
const meetsLine = (hazard, value, threshold) =>
  hazard.op === '>=' ? roundTo(value) >= threshold : roundTo(value) <= threshold;

// max/min/mean use the days present.
// sum = total of present days x (days / days present), so a data gap cannot make a window look dry.
function evaluate(hazard, threshold, values) {
  const present = values.filter((v) => v !== null);
  if (tooManyMissing(values.length - present.length, values.length)) return null;
  let value;
  if (hazard.agg === 'max') value = Math.max(...present);
  else if (hazard.agg === 'min') value = Math.min(...present);
  else if (hazard.agg === 'mean') value = sumOf(present) / present.length;
  else value = (sumOf(present) * values.length) / present.length;
  value = roundTo(value);
  return { value, hit: meetsLine(hazard, value, threshold) };
}

// ---------- window evaluation ----------

// -> { value, hit }, or null when over 20% of the counted days are missing (days outside the data count as missing).
export function evalWindow(city, hazard, threshold, startIdx, days, { dows } = {}) {
  return evaluate(getHazard(hazard), threshold, windowValues(city, getHazard(hazard), startIdx, days, dows));
}

// One set of windows -> base rate.
// Single window: p = hits / n, where n is valid windows. Windows overlap, so `years` is the honest sample size.
// perDay: each day is its own test. p = qualifying days / days with data; expectedDays = p x average days that count per season.
function baseRate(table, hazard, threshold, windows, { dows, perDay }) {
  const years = new Set();
  let n = 0;
  let hits = 0;
  let presentDays = 0;
  let eligibleDays = 0;
  for (const w of windows) {
    const values = windowValues(table, hazard, w.startIdx, w.days, dows);
    if (perDay) {
      const present = values.filter((v) => v !== null);
      if (tooManyMissing(values.length - present.length, values.length)) continue;
      hits += present.filter((v) => meetsLine(hazard, v, threshold)).length;
      presentDays += present.length;
      eligibleDays += values.length;
    } else {
      const result = evaluate(hazard, threshold, values);
      if (!result) continue;
      if (result.hit) hits++;
    }
    n++;
    years.add(w.year);
  }
  if (perDay) {
    const p = presentDays ? roundTo(hits / presentDays) : null;
    const expectedDays = presentDays ? roundTo((hits / presentDays) * (eligibleDays / n), 4) : null;
    return { p, n, hits, years: years.size, perDay: true, expectedDays, seasonDays: n ? roundTo(eligibleDays / n, 2) : null };
  }
  return { p: n ? roundTo(hits / n) : null, n, hits, years: years.size };
}

function yearRange(table) {
  const first = idxToDate(table, 0).year;
  const last = idxToDate(table, Math.max(tableLength(table) - 1, 0)).year;
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

// Base rate across all years, window start shifted within +/- shift days.
// opts: shift (default 7), dows, perDay (one window per year, no shift), excludeYear.
// -> { p, n, hits, years } plus { perDay, expectedDays, seasonDays } in perDay mode. p is null with no valid window.
export function climateProb(city, hazard, threshold, month, day, days, opts = {}) {
  const { shift = DEFAULT_SHIFT, dows, perDay = false, excludeYear } = opts;
  const h = getHazard(hazard);
  const reach = perDay ? 0 : shift;
  const windows = [];
  const labels = city.poolYears ? poolLabels(city, { hazard: h.id, month, day, days }, tableLength(city) - 1) : yearRange(city);
  for (const year of labels) {
    if (year === excludeYear) continue;
    const base = dateToIdx(city, year, month, day);
    for (let s = -reach; s <= reach; s++) windows.push({ year, startIdx: base + s, days });
  }
  return baseRate(city, h, threshold, windows, { dows, perDay });
}

// ---------- contracts ----------

const usesFixedSeason = (contract) => Boolean(contract.season);

function contractMonthDay(contract) {
  if (contract.season) return { month: contract.season.startMonth, day: 1 };
  if (contract.startDate) {
    const [, m, d] = contract.startDate.split('-').map(Number);
    return { month: m, day: d };
  }
  return { month: contract.month, day: contract.day };
}

// Window length. Seasons are whole months and can wrap the new year (Nov-Mar), so a leap year adds a day.
function contractDays(city, contract, year) {
  if (contract.season) {
    const { startMonth, endMonth } = contract.season;
    const endYear = endMonth < startMonth ? year + 1 : year;
    return dateToIdx(city, endYear, endMonth + 1, 1) - dateToIdx(city, year, startMonth, 1);
  }
  return contract.days ?? getHazard(contract.hazard).defaultWindowDays;
}

function contractSpan(city, contract, year) {
  const { month, day } = contractMonthDay(contract);
  return { year, startIdx: dateToIdx(city, year, month, day), days: contractDays(city, contract, year) };
}

// The latest years of history, when the table asks for that (table.poolYears). A year only counts if its window
// fits before the cut-off, or inside the table when there is none.
function poolLabels(city, contract, lastIdx) {
  const usable = yearRange(city).filter((year) => {
    const span = contractSpan(city, contract, year);
    return span.startIdx + span.days - 1 <= lastIdx;
  });
  return city.poolYears ? usable.slice(-city.poolYears) : usable;
}

// knownBeforeIdx: only windows whose last day is before this day count. That is what stops a walk-forward price seeing
// the future. Going by year labels alone isn't enough: last year's window, shifted and long, can run past the sale date.
function contractClimate(city, contract, { excludeYear, knownBeforeIdx } = {}) {
  const hazard = getHazard(contract.hazard);
  const reach = usesFixedSeason(contract) || contract.perDay ? 0 : contract.shift ?? DEFAULT_SHIFT;
  const lastIdx = knownBeforeIdx === undefined ? tableLength(city) - 1 : knownBeforeIdx - 1;
  const windows = [];
  const labels = knownBeforeIdx === undefined && !city.poolYears ? yearRange(city) : poolLabels(city, contract, lastIdx);
  for (const year of labels) {
    if (year === excludeYear) continue;
    const span = contractSpan(city, contract, year);
    for (let s = -reach; s <= reach; s++) {
      const startIdx = span.startIdx + s;
      if (knownBeforeIdx !== undefined && startIdx + span.days > knownBeforeIdx) continue;
      windows.push({ ...span, startIdx });
    }
  }
  return baseRate(city, hazard, contract.threshold, windows, { dows: contract.dows, perDay: Boolean(contract.perDay) });
}

// ---------- forecast ----------

const membersOf = (table) => (Array.isArray(table) ? table : table?.members ?? []);

// Same evaluation on each ensemble member. startIdx counts from the first forecast day.
// p = members that hit / members with enough data. opts: dows, perDay (p = share of member-days that qualify).
export function forecastProb(membersTable, hazard, threshold, startIdx, days, opts = {}) {
  const h = getHazard(hazard);
  const members = membersOf(membersTable);
  if (opts.perDay) {
    let valid = 0;
    let hits = 0;
    let present = 0;
    for (const m of members) {
      const values = windowValues(m, h, startIdx, days, opts.dows);
      const known = values.filter((v) => v !== null);
      if (tooManyMissing(values.length - known.length, values.length)) continue;
      valid++;
      present += known.length;
      hits += known.filter((v) => meetsLine(h, v, threshold)).length;
    }
    return { p: present ? roundTo(hits / present) : null, members: valid, hits };
  }
  let valid = 0;
  let hits = 0;
  for (const m of members) {
    const result = evaluate(h, threshold, windowValues(m, h, startIdx, days, opts.dows));
    if (!result) continue;
    valid++;
    if (result.hit) hits++;
  }
  return { p: valid ? roundTo(hits / valid) : null, members: valid, hits };
}

const ENSEMBLE_URL = 'https://ensemble-api.open-meteo.com/v1/ensemble';
const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
const HOURLY_VARS = ['temperature_2m', 'precipitation', 'snowfall', 'wind_speed_10m', 'wind_gusts_10m'];
const MIN_HOURS_PER_DAY = 20; // a day with over 20% of its 24 hours missing is null

function dailyStat(values, stat) {
  const present = values.filter(Number.isFinite);
  return present.length < MIN_HOURS_PER_DAY ? null : roundTo(stat(present), 1);
}

// Biggest total over 3 hours in a row ENDING in the day, so a run can start the evening before (the data files do this).
// Missing hours and the start of the series add nothing, which keeps r3h >= r1h on every day.
function biggestThreeHours(series, hours) {
  let best = null;
  for (const i of hours) {
    const present = [series[i - 2], series[i - 1], series[i]].filter(Number.isFinite);
    if (present.length) best = Math.max(best ?? 0, sumOf(present));
  }
  return best;
}

// Hour positions per local date, with every date from first to last present, so a gap in the response
// becomes null days instead of sliding later days to the wrong index.
function hoursByDate(time) {
  const byDate = new Map();
  time.forEach((t, i) => {
    const date = String(t).slice(0, 10);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push(i);
  });
  const known = [...byDate.keys()].sort();
  const count = isoDiffDays(known[known.length - 1], known[0]) + 1;
  const dates = Array.from({ length: count }, (_, i) =>
    new Date(Date.parse(`${known[0]}T00:00:00Z`) + i * DAY_MS).toISOString().slice(0, 10));
  return { dates, byDate };
}

// One hourly series set -> daily columns. suffix is '' or '_member01'.
//   tmax, tmin, wind, gust, r1h = biggest or smallest hourly value of the local day
//   rain, snow = sum of the day; r3h = biggest 3 hours in a row ending in the day
//   swing = |high today - high yesterday|, null on the first day
function dailyColumns(hourly, suffix, { dates, byDate }) {
  const onDay = (name, date) => (byDate.get(date) ?? []).map((i) => hourly[`${name}${suffix}`]?.[i] ?? null);
  const column = (name, stat) => dates.map((date) => dailyStat(onDay(name, date), stat));
  const biggest = (v) => Math.max(...v);
  const tmax = column('temperature_2m', biggest);
  return {
    tmax,
    tmin: column('temperature_2m', (v) => Math.min(...v)),
    rain: column('precipitation', sumOf),
    snow: column('snowfall', sumOf),
    wind: column('wind_speed_10m', biggest),
    gust: column('wind_gusts_10m', biggest),
    r1h: column('precipitation', biggest),
    r3h: dates.map((date) => {
      const enough = onDay('precipitation', date).filter(Number.isFinite).length >= MIN_HOURS_PER_DAY;
      const best = enough ? biggestThreeHours(hourly[`precipitation${suffix}`] ?? [], byDate.get(date)) : null;
      return best === null ? null : roundTo(best, 1);
    }),
    swing: tmax.map((v, i) => (i > 0 && v !== null && tmax[i - 1] !== null ? roundTo(Math.abs(v - tmax[i - 1]), 1) : null)),
  };
}

// Open-Meteo hourly response -> one table, same shape as data/<id>.json. Null if the response has no hours.
// meta (all optional): id, name, country, lat, lon, tz. lat, lon and tz fall back to the response.
export function tableFromHourly(json, meta = {}) {
  const hourly = json?.hourly;
  if (!Array.isArray(hourly?.time) || hourly.time.length === 0) return null;
  const hours = hoursByDate(hourly.time);
  return {
    id: meta.id ?? null,
    name: meta.name ?? null,
    country: meta.country ?? null,
    lat: meta.lat ?? json.latitude ?? null,
    lon: meta.lon ?? json.longitude ?? null,
    tz: meta.tz ?? json.timezone ?? null,
    start: hours.dates[0],
    n: hours.dates.length,
    ...dailyColumns(hourly, '', hours),
  };
}

// NASA POWER daily response -> the same table shape, for when the hourly archive is busy. It has no hours, so the
// r1h and r3h columns stay null, and wind and gust both use the day's top wind. Snow: 1 mm of water counted as 1 cm.
export function tableFromNasaDaily(json, meta = {}) {
  const p = json?.properties?.parameter;
  const days = Object.keys(p?.T2M_MAX ?? {}).sort();
  if (!days.length) return null;
  const fill = json?.header?.fill_value ?? -999;
  const col = (name, scale = 1) => days.map((d) => {
    const v = p[name]?.[d];
    return Number.isFinite(v) && v !== fill ? roundTo(v * scale, 1) : null;
  });
  const tmax = col('T2M_MAX');
  const wind = col('WS10M_MAX', 3.6);
  const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  return {
    id: meta.id ?? null,
    name: meta.name ?? null,
    country: meta.country ?? null,
    lat: meta.lat ?? null,
    lon: meta.lon ?? null,
    tz: meta.tz ?? null,
    start: iso(days[0]),
    n: days.length,
    tmax,
    tmin: col('T2M_MIN'),
    rain: col('PRECTOTCORR'),
    snow: col('PRECSNOLAND'),
    wind,
    gust: wind,
    r1h: days.map(() => null),
    r3h: days.map(() => null),
    swing: tmax.map((v, i) => (i > 0 && v !== null && tmax[i - 1] !== null ? roundTo(Math.abs(v - tmax[i - 1]), 1) : null)),
  };
}

// Any point on the map -> a city table from the archive, with the reason when it fails.
// Returns { table, status }. status is the HTTP code, 0 for a network error or a bad lat/lon, -1 if aborted.
// viaServer asks our own Worker, which caches the answer, for when the archive is limiting this visitor's address.
export async function fetchHistoryDetailed(lat, lon, signal, { viaServer = false, setting = HISTORY_SETTING } = {}) {
  try {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { table: null, status: 0 };
    const url = viaServer ? historyServerPath(lat, lon, setting) : historyArchiveUrl(lat, lon, setting);
    const res = await fetch(url, { signal });
    if (!res.ok) return { table: null, status: res.status };
    const json = await res.json();
    const meta = { id: 'custom', name: 'Selected location', lat, lon };
    const table = json?.properties?.parameter ? tableFromNasaDaily(json, meta) : tableFromHourly(json, meta);
    if (table && HISTORY_SETTINGS[setting].poolYears) table.poolYears = HISTORY_SETTINGS[setting].poolYears;
    return { table, status: table ? 200 : 0 };
  } catch (err) {
    return { table: null, status: err?.name === 'AbortError' ? -1 : 0 };
  }
}

// The Worker's cached copy. A different setting is a different address, so a browser never reuses a table from the other one.
export function historyServerPath(lat, lon, setting = HISTORY_SETTING) {
  return `./api/history?lat=${lat}&lon=${lon}${setting === 'current' ? '' : `&history=${setting}`}`;
}

// The archive request for one point.
export function historyArchiveUrl(lat, lon, setting = HISTORY_SETTING) {
  const { start, end, models } = HISTORY_SETTINGS[setting];
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    start_date: start,
    end_date: end,
    hourly: HOURLY_VARS.join(','),
    timezone: 'auto',
    ...(models ? { models } : {}),
  });
  return `${ARCHIVE_URL}?${params}`;
}

// The daily backup request for one point, for the Worker.
export function historyDailyUrl(lat, lon, setting = HISTORY_SETTING) {
  const { start, end } = HISTORY_SETTINGS[setting];
  const params = new URLSearchParams({
    parameters: 'T2M_MAX,T2M_MIN,PRECTOTCORR,PRECSNOLAND,WS10M_MAX',
    community: 'RE',
    latitude: String(lat),
    longitude: String(lon),
    start: start.replaceAll('-', ''),
    end: end.replaceAll('-', ''),
    format: 'JSON',
  });
  return `https://power.larc.nasa.gov/api/temporal/daily/point?${params}`;
}

// Any point on the map -> a city table from the archive. Fail soft: any error returns null.
export async function fetchHistory(lat, lon, signal) {
  return (await fetchHistoryDetailed(lat, lon, signal)).table;
}

const WET_DAY_MM = 1; // a wet day has at least 1 mm of rain

// Percentile by straight line between ranks, the same method as cities.json: position = q x (count - 1).
// p90 of 1..10: position 8.1, so 9 + 0.1 x (10 - 9) = 9.1. Rounded to 1 decimal. Null if there are no values.
function percentile(values, q) {
  const sorted = values.filter(Number.isFinite).sort((x, y) => x - y);
  if (sorted.length === 0) return null;
  const position = q * (sorted.length - 1);
  const low = Math.floor(position);
  const high = Math.min(low + 1, sorted.length - 1);
  return roundTo(sorted[low] + (position - low) * (sorted[high] - sorted[low]), 1);
}

function snapToHazard(id, value) {
  const h = getHazard(id);
  if (value === null) return h.defaultThreshold;
  return roundTo(clamp(Math.round(value / h.step) * h.step, h.min, h.max));
}

// Sensible default lines for any location, from its own history.
// Flat numbers are raw daily percentiles. byHazard is the same number snapped to that hazard's slider
// (hazard default if there are no values, e.g. no wet days at all).
// rain is a one-day figure: over a long window a total of that size is an easy line, so scale it up for long windows.
export function suggestThresholds(table) {
  const wet = (table.rain ?? []).map((v, i) => (Number.isFinite(v) && v >= WET_DAY_MM ? i : -1)).filter((i) => i >= 0);
  const tmaxP90 = percentile(table.tmax ?? [], 0.9);
  const tminP10 = percentile(table.tmin ?? [], 0.1);
  const rainWetP90 = percentile(wet.map((i) => table.rain[i]), 0.9);
  const gustP90 = percentile(table.gust ?? [], 0.9);
  return {
    tmaxP90, tminP10, rainWetP90, gustP90,
    byHazard: {
      heat: snapToHazard('heat', tmaxP90),
      cold: snapToHazard('cold', tminP10),
      rain: snapToHazard('rain', rainWetP90),
      wind: snapToHazard('wind', gustP90),
    },
  };
}

// Open-Meteo ensemble response -> { start, n, dates, members: [table, ...] }.
// `temperature_2m` with no suffix is the control run, kept as a member next to member01..member30.
export function ensembleToTables(json) {
  const hourly = json?.hourly;
  if (!Array.isArray(hourly?.time) || hourly.time.length === 0) return null;
  const suffixes = Object.keys(hourly)
    .filter((k) => k.startsWith('temperature_2m'))
    .map((k) => k.slice('temperature_2m'.length));
  if (suffixes.length === 0) return null;
  const hours = hoursByDate(hourly.time);
  const members = suffixes.map((suffix) => ({
    member: suffix ? suffix.slice(1) : 'control',
    start: hours.dates[0],
    n: hours.dates.length,
    ...dailyColumns(hourly, suffix, hours),
  }));
  return { start: hours.dates[0], n: hours.dates.length, dates: hours.dates, members };
}

// Fail soft: any error returns null and the page falls back to climate.
export async function fetchEnsemble(city, signal) {
  try {
    const params = new URLSearchParams({
      latitude: String(city.lat),
      longitude: String(city.lon),
      hourly: HOURLY_VARS.join(','),
      timezone: city.tz || 'auto', // days must be local days, like the city files
      models: 'gfs_seamless',
      forecast_days: '16',
    });
    const res = await fetch(`${ENSEMBLE_URL}?${params}`, { signal });
    if (!res.ok) return null;
    return ensembleToTables(await res.json());
  } catch {
    return null;
  }
}

// Forecast weight by how many days ahead the LAST day of the window is:
// 1 up to day 7, straight line to 0.3 at day 15, 0 beyond. Day 11 = 1 - 0.7 x 4/8 = 0.65.
export function forecastWeight(daysAhead) {
  if (daysAhead <= 7) return 1;
  if (daysAhead <= 15) return roundTo(1 - (0.7 * (daysAhead - 7)) / 8);
  return 0;
}

function localIso(now, tz) {
  if (typeof now === 'string') return now.slice(0, 10);
  const date = now ?? new Date();
  if (tz) {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
    } catch {
      // Unknown time zone: fall through to UTC.
    }
  }
  return date.toISOString().slice(0, 10);
}

// The contract's startDate, or the next time its month/day comes around on or after today.
function nextStartIso(contract, today) {
  if (contract.startDate) return contract.startDate;
  const { month, day } = contractMonthDay(contract);
  const year = Number(today.slice(0, 4));
  const iso = (y) => new Date(Date.UTC(y, month - 1, day)).toISOString().slice(0, 10);
  return iso(year) >= today ? iso(year) : iso(year + 1);
}

// p = w x membersP + (1 - w) x climateP. n = w x members + (1 - w) x climate n, rounded.
// The forecast counts only if every day of the window is inside its range.
// `now` is a Date or 'YYYY-MM-DD'; forecast is fetchEnsemble's result or null.
// -> { p, source, w, n, membersP, climateP, leadDays, days, startDate, years } plus expectedDays/seasonDays for perDay.
export function fairValue(city, contract, now, forecast) {
  const hazard = getHazard(contract.hazard);
  const today = localIso(now, city.tz);
  const startDate = nextStartIso(contract, today);
  const days = contractDays(city, contract, Number(startDate.slice(0, 4)));
  const leadDays = Math.max(0, isoDiffDays(startDate, today));
  const climate = contractClimate(city, contract);
  const climateP = climate.p;

  let membersP = null;
  let memberCount = 0;
  let w = 0;
  if (forecast) {
    const offset = isoDiffDays(startDate, forecast.start);
    if (offset >= 0 && offset + days <= forecast.n) {
      const f = forecastProb(forecast, hazard, contract.threshold, offset, days, { dows: contract.dows, perDay: contract.perDay });
      if (f.p !== null) {
        membersP = f.p;
        memberCount = f.members;
        w = forecastWeight(isoDiffDays(startDate, today) + days - 1);
      }
    }
  }
  if (climateP === null && membersP !== null) w = 1; // no history: the forecast is all there is

  const usedForecast = membersP !== null && w > 0;
  const p = usedForecast ? roundTo(w * membersP + (1 - w) * (climateP ?? 0)) : climateP;
  const source = !usedForecast ? 'climate' : w === 1 ? 'forecast' : 'blend';
  const n = usedForecast ? Math.round(w * memberCount + (1 - w) * climate.n) : climate.n;
  const result = {
    p, source, w: usedForecast ? w : 0, n, membersP: usedForecast ? membersP : null, climateP,
    leadDays, days, startDate, years: climate.years,
  };
  if (contract.perDay) {
    const [y, m, d] = startDate.split('-').map(Number);
    result.seasonDays = countedDays(city, dateToIdx(city, y, m, d), days, contract.dows);
    result.expectedDays = p === null ? null : roundTo(p * result.seasonDays, 4);
  }
  return result;
}

// ---------- simulated quotes ----------

// Seedable random number generator (mulberry32): makeRng(42) returns a function giving 0 <= x < 1.
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEAD_CAP_DAYS = 45;
const SAMPLE_WEIGHT = 0.25;
const PER_DAY_SAMPLE_WEIGHT = 0.5;
// Rainy or hot days bunch up: about this many days in a row count as one independent draw.
const PER_DAY_CLUSTER = 5;

// How many independent draws of this contract the history holds.
function independentYears(contract, fair) {
  const years = Math.max(1, fair?.years ?? 1);
  const days = Math.max(1, fair?.days ?? 1);
  if (contract.perDay) return years * Math.max(1, (fair?.seasonDays ?? days) / PER_DAY_CLUSTER);
  if (contract.season) return years;
  return years * (1 + (2 * (contract.shift ?? DEFAULT_SHIFT)) / days);
}
const RAIN_LANE = ['rain', 'monsoon'];

// base = own half-spread. appetite scales the risk terms. limit = biggest size it will quote at thin = 1.
const MAKERS = [
  { mm: 'Maker A', style: 'Tight but small', base: 0.008, appetite: 1, limit: 25000, ms: [120, 400], declineChance: 0 },
  { mm: 'Maker B', style: 'Wide but deep', base: 0.03, appetite: 0.8, limit: 500000, ms: [300, 800], declineChance: 0 },
  { mm: 'Maker C', style: 'Rain specialist', base: 0.03, appetite: 1.5, limit: 40000, ms: [200, 600], declineChance: 0,
    lane: { hazards: RAIN_LANE, base: 0.008, appetite: 0.7, limit: 100000 } },
  { mm: 'Maker D', style: 'Slow, sometimes declines', base: 0.02, appetite: 1.1, limit: 150000, ms: [1500, 5000], declineChance: 0.25 },
];

// Single window or season: half-spread = thin x (base + appetite x (sample + lead + size))
// Per day: half-spread = thin x (shrink x (base + appetite x (lead + size)) + appetite x sample)
//   sample = SAMPLE_WEIGHT x sqrt(p(1-p) / independent years). Overlapping windows are not more years: n counts them, this does not.
//     single window: years x (1 + 2 x shift / days), season: years, per day: years x days / PER_DAY_CLUSTER
//   lead   = 0.0003 x lead days          30 days -> 0.009, capped at 45 days (past forecast range the odds stop changing)
//   size   = 0.02 x size / limit          capped at 2 x limit
//   shrink = 1 / sqrt(days / PER_DAY_CLUSTER), at most 1: a buyer pays the spread on every day of the season, so per-day quotes can't carry a one-window spread.
// All of this is still a simulation. Walk-forward results and what they can't show are in the report.
// mid = p + small maker noise (+/- 0.002) + a lean against the client's side (a quarter of the size term).
// fair = fairValue() output; options: size (dollars of payout), side 'yes'|'no', thin. rng: function or seed.
// Each quote also carries feePerDollar (FEE x the price on the client's side) and fee (dollars on the quoted size). bid/ask leave the fee out.
export function quoteRFQ(contract, fair, { size = 1000, side, thin } = {}, rng = 1) {
  const random = typeof rng === 'function' ? rng : makeRng(rng);
  const hazardId = getHazard(contract.hazard).id;
  const thinness = Math.max(1, thin ?? contract.thin ?? 1);
  const p = fair?.p ?? null;
  const n = fair?.n ?? 0;
  const lead = Math.min(fair?.leadDays ?? 0, LEAD_CAP_DAYS);
  const sign = side === 'yes' ? 1 : side === 'no' ? -1 : 0;

  return MAKERS.map((maker) => {
    // Every maker always draws three numbers, so a decline never changes the others' quotes.
    const drawMs = random();
    const drawMid = random();
    const drawDecline = random();

    const style = maker.lane?.hazards.includes(hazardId) ? { ...maker, ...maker.lane } : maker;
    const responseMs = Math.round(maker.ms[0] + drawMs * (maker.ms[1] - maker.ms[0]));
    const decline = (reason) => ({ mm: maker.mm, style: maker.style, responseMs, bid: null, ask: null, maxSize: 0, declined: true, reason, feePerDollar: FEE, fee: 0 });

    if (p === null) return decline('No data for this window');
    if (n < 5) return decline('Not enough history to price this');
    if (drawDecline < maker.declineChance) return decline('Desk passed on this one');

    const sizeRatio = Math.min(size / style.limit, 2);
    const drawCount = independentYears(contract, fair);
    const sampleWeight = contract.perDay ? PER_DAY_SAMPLE_WEIGHT : SAMPLE_WEIGHT;
    const sample = sampleWeight * Math.sqrt((p * (1 - p)) / drawCount);
    const leadTerm = 0.0003 * lead;
    const sizeTerm = 0.02 * sizeRatio;
    const shrink = contract.perDay ? Math.min(1, 1 / Math.sqrt(Math.max(1, (fair?.seasonDays ?? 1) / PER_DAY_CLUSTER))) : 1;
    const half = thinness * (shrink * (style.base + style.appetite * (leadTerm + sizeTerm)) + style.appetite * sample);
    const mid = p + (drawMid - 0.5) * 0.004 + sign * 0.25 * style.appetite * sizeTerm;

    const maxSize = Math.max(1, Math.round(style.limit / thinness));
    const filled = Math.min(size, maxSize);
    const bid = roundTo(clamp(mid - half, PRICE_MIN, PRICE_MAX - 0.01), 3);
    const ask = roundTo(clamp(mid + half, PRICE_MIN + 0.01, PRICE_MAX), 3);
    const feePerDollar = roundTo(FEE * (side === 'no' ? 1 - bid : ask), 6);
    return {
      mm: maker.mm,
      style: maker.style,
      responseMs,
      bid,
      ask,
      maxSize,
      declined: false,
      reason: null,
      partial: size > maxSize,
      feePerDollar,
      fee: roundTo(feePerDollar * filled, 2),
    };
  });
}

// ---------- business replay ----------

const std = (xs, mean) => Math.sqrt(sumOf(xs.map((x) => (x - mean) ** 2)) / xs.length);

// What the cover would have done, year by year, at one fixed price.
// Single window: hits is 0 or 1. perDay: hits = qualifying days, and missing days do not pay.
//   notional    = payout (single) or payout x days that count in that year (perDay)
//   premium     = price x (1 + FEE) x notional, fee included
//   netWithCover = payout received - premium - lossNoCover
// Summary numbers are year P&L, so a loss is negative. Std divides by the number of years.
// options: lossPerEvent, payoutPerEvent or notional, price (default: base rate + 0.02), years (last N, or a list).
// The default price uses all years, so it knows the outcome of the years it replays. replayCoverForward doesn't.
export function replayCover(city, contract, { lossPerEvent = 0, payoutPerEvent, notional, price, years } = {}) {
  const hazard = getHazard(contract.hazard);
  const payoutEach = payoutPerEvent ?? notional ?? 0;
  const priceUsed = price ?? clamp(roundTo((contractClimate(city, contract).p ?? 0) + REPLAY_HALF_SPREAD), PRICE_MIN, PRICE_MAX);

  const rows = [];
  const skippedYears = [];
  for (const year of yearRange(city)) {
    const { startIdx, days } = contractSpan(city, contract, year);
    const values = windowValues(city, hazard, startIdx, days, contract.dows);
    const present = values.filter((v) => v !== null);
    if (tooManyMissing(values.length - present.length, values.length)) {
      skippedYears.push(year);
      continue;
    }
    const hits = contract.perDay
      ? present.filter((v) => meetsLine(hazard, v, contract.threshold)).length
      : evaluate(hazard, contract.threshold, values).hit ? 1 : 0;
    const yearNotional = contract.perDay ? payoutEach * values.length : payoutEach;
    const lossNoCover = hits * lossPerEvent;
    const payout = hits * payoutEach;
    const fee = FEE * priceUsed * yearNotional;
    const premium = priceUsed * yearNotional + fee;
    rows.push({
      year, hits,
      lossNoCover: roundTo(lossNoCover, 2),
      payout: roundTo(payout, 2),
      premium: roundTo(premium, 2),
      fee: roundTo(fee, 2),
      netWithCover: roundTo(payout - premium - lossNoCover, 2),
    });
  }

  const wanted = Array.isArray(years) ? rows.filter((r) => years.includes(r.year))
    : Number.isFinite(years) ? rows.slice(-years) : rows;
  const noCover = wanted.map((r) => -r.lossNoCover);
  const withCover = wanted.map((r) => r.netWithCover);
  const avgNo = wanted.length ? sumOf(noCover) / wanted.length : null;
  const avgWith = wanted.length ? sumOf(withCover) / wanted.length : null;
  return {
    simulated: true,
    price: priceUsed,
    rows: wanted,
    skippedYears,
    summary: {
      worstYearNo: wanted.length ? Math.min(...noCover) : null,
      worstYearWith: wanted.length ? Math.min(...withCover) : null,
      avgNo: wanted.length ? roundTo(avgNo, 2) : null,
      avgWith: wanted.length ? roundTo(avgWith, 2) : null,
      stdNo: wanted.length ? roundTo(std(noCover, avgNo), 2) : null,
      stdWith: wanted.length ? roundTo(std(withCover, avgWith), 2) : null,
    },
  };
}

// A year of cover as a share of a bad year: the dearest year's premium over the worst year's loss in these rows.
// null when no year had a loss, so there is no bad year to compare with.
export function coverCostShare(rows) {
  const worstLoss = Math.max(0, ...rows.map((r) => r.lossNoCover));
  if (!(worstLoss > 0)) return null;
  return Math.max(...rows.map((r) => r.premium)) / worstLoss;
}

// The cheapest simulated quote that can fill the whole size, or the biggest size anyone quotes. Price of the client's side, no fee.
export function bestQuotePrice(contract, fair, side, size, rng) {
  const live = quoteRFQ(contract, fair, { size, side }, rng).filter((q) => !q.declined);
  if (!live.length) return null;
  const biggest = Math.max(...live.map((q) => q.maxSize));
  const fits = live.filter((q) => q.maxSize >= Math.min(size, biggest));
  return Math.min(...fits.map((q) => (side === 'no' ? 1 - q.bid : q.ask)));
}

// ---------- walk-forward replay ----------

const FORWARD_LEAD_DAYS = 30;
const FORWARD_MIN_YEARS = 5;
// Quotes are worked out with no maker noise and no declines, so a year's price doesn't depend on a random draw.
const MID_DRAW = () => 0.5;

// What happened in one year of a contract: days that count, and how many paid on this side. Null if too much is missing.
function settleYear(city, contract, year, side) {
  const hazard = getHazard(contract.hazard);
  const { startIdx, days } = contractSpan(city, contract, year);
  const values = windowValues(city, hazard, startIdx, days, contract.dows);
  const present = values.filter((v) => v !== null);
  if (tooManyMissing(values.length - present.length, values.length)) return null;
  const counted = contract.perDay ? values.length : 1;
  const happened = contract.perDay
    ? present.filter((v) => meetsLine(hazard, v, contract.threshold)).length
    : evaluate(hazard, contract.threshold, values).hit ? 1 : 0;
  const known = contract.perDay ? present.length : 1;
  return { counted, hits: side === 'no' ? known - happened : happened };
}

// The replay priced as a seller would have priced each year: on a sale date leadDays before the window,
// from weather known before that date only. No forecast. Years with under minYears of earlier history are left out.
// A row's price is for the client's side, fee left out. sellerNet = what the seller kept that year, without the fee.
// quote(fair) overrides the simulated makers' best price. options: years (a list) limits which years are priced.
// Settles on the same data it prices from, so it says nothing about a station disagreeing with the grid.
export function replayCoverForward(city, contract, { side = 'yes', lossPerEvent = 0, payoutPerEvent, leadDays = FORWARD_LEAD_DAYS, minYears = FORWARD_MIN_YEARS, quote, years } = {}) {
  const payoutEach = payoutPerEvent ?? lossPerEvent;
  const priceFor = quote ?? ((fair) => bestQuotePrice(contract, fair, side, Math.max(payoutEach, 1), MID_DRAW));
  const rows = [];
  const skippedYears = [];
  for (const year of yearRange(city)) {
    if (years && !years.includes(year)) continue;
    const span = contractSpan(city, contract, year);
    const saleIdx = span.startIdx - leadDays;
    const climate = contractClimate(city, contract, { knownBeforeIdx: saleIdx });
    if (climate.p === null || climate.years < minYears) continue;
    const outcome = settleYear(city, contract, year, side);
    if (!outcome) {
      skippedYears.push(year);
      continue;
    }
    const fair = { ...climate, days: span.days, leadDays, source: 'climate', ...(contract.perDay ? { seasonDays: outcome.counted } : {}) };
    const price = priceFor(fair);
    if (price === null || price === undefined) continue;
    const notional = payoutEach * outcome.counted;
    const fee = FEE * price * notional;
    const premium = price * notional + fee;
    const payout = outcome.hits * payoutEach;
    const lossNoCover = outcome.hits * lossPerEvent;
    rows.push({
      year, price: roundTo(price, 4), chance: side === 'no' ? roundTo(1 - climate.p) : climate.p, historyYears: climate.years,
      hits: outcome.hits, counted: outcome.counted,
      lossNoCover: roundTo(lossNoCover, 2), payout: roundTo(payout, 2), premium: roundTo(premium, 2), fee: roundTo(fee, 2),
      netWithCover: roundTo(payout - premium - lossNoCover, 2),
      sellerNet: roundTo(premium - fee - payout, 2),
    });
  }
  const paid = sumOf(rows.map((r) => r.payout));
  const collected = sumOf(rows.map((r) => r.premium - r.fee));
  return {
    simulated: true, forward: true, side, leadDays, rows, skippedYears,
    paid: roundTo(paid, 2), collected: roundTo(collected, 2),
    lossRatio: collected > 0 ? roundTo(paid / collected, 4) : null,
    lostYears: rows.filter((r) => r.sellerNet < 0).map((r) => r.year),
    totalHits: sumOf(rows.map((r) => r.hits)),
  };
}

// ---------- a hedge's line and what a year of it costs ----------

// A year of cover should cost at most this share of a bad year. Above it the line moves if one fits, or the page warns.
export const MAX_COST_SHARE = 0.5;
export const LINE_TOO_RARE = 0.02;
export const LINE_TOO_COMMON = 0.8;
const LINE_TARGET = 0.15;

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// The chance the event happens in this window, from past weather only.
export function climateChance(table, contract) {
  try {
    return fairValue(table, contract, new Date(), null).p;
  } catch {
    return null;
  }
}

// How often this cover pays: a no-side hedge pays when the event stays away.
export const paysChance = (hedge, p) => (hedge.side === 'no' ? 1 - p : p);

export const withLine = (hedge, line) => ({ ...hedge, threshold: line, contract: { ...hedge.contract, threshold: line } });

// The price a customer would get on an ordinary day, no forecast in it.
function ordinaryDayPrice(table, hedge, placeName) {
  const { contract, side, lossPerEvent: size } = hedge;
  const fair = fairValue(table, contract, new Date(), null);
  return bestQuotePrice(contract, fair, side, size, makeRng(hashSeed(`${placeName}|${JSON.stringify(contract)}|${side}|${size}|1`)));
}

// The last `years` years at today's simulated price. replayCover prices the yes side. A no-side hedge pays in the years
// the event did not happen, so it is worked out from the same rows.
export function hedgeReplay(table, hedge, { years = 10, placeName = '' } = {}) {
  const quoted = ordinaryDayPrice(table, hedge, placeName);
  const base = replayCover(table, hedge.contract, {
    lossPerEvent: hedge.lossPerEvent, payoutPerEvent: hedge.lossPerEvent, years,
    price: hedge.side === 'no' ? undefined : quoted ?? undefined,
  });
  const size = hedge.lossPerEvent;
  let rows = base.rows;
  let priceUsed = base.price;
  if (hedge.side === 'no') {
    priceUsed = quoted ?? Math.min(0.99, Math.max(0.01, 1 - base.price + 0.04));
    rows = base.rows.map((r) => {
      // Days that count that year: one window normally, or each counted day when it pays per day.
      const counted = size > 0 ? Math.round(r.premium / (base.price * (1 + FEE) * size)) : 1;
      const paid = Math.max(0, counted - r.hits);
      const lossNoCover = paid * size;
      const payout = paid * size;
      const premium = priceUsed * (1 + FEE) * size * counted;
      return { year: r.year, hits: paid, lossNoCover, payout, premium, netWithCover: payout - premium - lossNoCover };
    });
  }
  const noCover = rows.map((r) => -r.lossNoCover);
  const withCover = rows.map((r) => r.netWithCover);
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    rows, priceUsed,
    hits: rows.reduce((a, r) => a + r.hits, 0),
    costShare: coverCostShare(rows),
    skippedYears: base.skippedYears,
    worstNo: rows.length ? Math.min(...noCover) : null,
    worstWith: rows.length ? Math.min(...withCover) : null,
    avgNo: avg(noCover),
    avgWith: avg(withCover),
  };
}

export const overCostLimit = (hedge, replay) => hedge.lossPerEvent > 0 && (replay.costShare === null || replay.costShare > MAX_COST_SHARE);

// The dollars on a quote's cost line. Same sum as a replay's premium, so the two can't disagree about a price.
export const quoteCost = (price, feePerDollar, filled, countedDays = 1) => filled * (price + feePerDollar) * countedDays;

// What a quote's cost is against the worst year in a replay. null when no year had a loss.
export function quoteCostShare(cost, replay) {
  const worst = Math.max(0, ...replay.rows.map((r) => r.lossNoCover));
  return worst > 0 ? cost / worst : null;
}

// The line in this hazard's range that pays nearest the usual rarity for this kind of cover.
export function betterLine(table, hedge) {
  const hazard = getHazard(hedge.hazard);
  let best = null;
  for (let t = hazard.min; t <= hazard.max + 1e-9; t += hazard.step) {
    const line = Math.round(t * 1000) / 1000;
    const chance = climateChance(table, { ...hedge.contract, threshold: line });
    if (chance === null) continue;
    const p = paysChance(hedge, chance);
    const [lo, hi, target] = hedge.contract.perDay ? [0.02, 0.5, 0.05] : [0.05, 0.6, LINE_TARGET];
    if (p < lo || p > hi) continue;
    if (!best || Math.abs(p - target) < Math.abs(best.p - target)) best = { line, p };
  }
  return best;
}

// The nearest rarer line where a year of cover costs at most MAX_COST_SHARE of the worst year, and at least one year paid.
// Only rarer: a more common line can pass by growing the bad year, while the buyer pays more.
export function fitCostLine(table, hedge, { years = 10, placeName = '' } = {}) {
  const hazard = getHazard(hedge.hazard);
  const current = hedge.contract.threshold;
  const nowChance = climateChance(table, hedge.contract);
  const nowPays = nowChance === null ? null : paysChance(hedge, nowChance);
  const lines = [];
  for (let t = hazard.min; t <= hazard.max + 1e-9; t += hazard.step) lines.push(Math.round(t * 1000) / 1000);
  lines.sort((a, b) => Math.abs(a - current) - Math.abs(b - current));
  for (const line of lines) {
    const candidate = withLine(hedge, line);
    const chance = climateChance(table, candidate.contract);
    if (chance === null) continue;
    const p = paysChance(hedge, chance);
    if (p < LINE_TOO_RARE || p > LINE_TOO_COMMON) continue;
    if (nowPays !== null && p >= nowPays) continue;
    // A single window can't cost less than the chance it pays.
    if (!hedge.contract.perDay && p > MAX_COST_SHARE) continue;
    const share = hedgeReplay(table, { ...candidate, lossPerEvent: hedge.lossPerEvent || 1000 }, { years, placeName }).costShare;
    if (share !== null && share <= MAX_COST_SHARE) return { line, p };
  }
  return null;
}

// The line to offer a visitor instead of this one. With a loss set, a line over the cost limit is never offered.
export function lineAdvice(table, hedge, options) {
  const fit = fitCostLine(table, hedge, options);
  if (fit) return fit;
  const better = betterLine(table, hedge);
  if (!better || !(hedge.lossPerEvent > 0)) return better;
  const share = hedgeReplay(table, withLine(hedge, better.line), options).costShare;
  return share !== null && share <= MAX_COST_SHARE ? better : null;
}

// Where a suggested hedge's line ends up: moved if this place's history can't price it, then moved again if a rarer line
// brings the cost inside the limit. dropped: even so, a year of it costs at least a whole bad year, so it isn't suggested.
// Returns null when the history can't price it at all.
export function placeLine(table, hedge, { adjusted = false, ...options } = {}) {
  const chance = climateChance(table, hedge.contract);
  if (chance === null) return null;
  let threshold = hedge.threshold;
  let moved = adjusted;
  const pays = paysChance(hedge, chance);
  if (pays < LINE_TOO_RARE || pays > LINE_TOO_COMMON) {
    const better = betterLine(table, hedge);
    if (better) {
      threshold = better.line;
      moved = true;
    }
  }
  const atLine = withLine(hedge, threshold);
  const replay = hedgeReplay(table, atLine, options);
  if (!overCostLimit(atLine, replay)) return { threshold, adjusted: moved, movedForCost: false, dropped: false };
  const fit = fitCostLine(table, atLine, options);
  if (fit) return { threshold: fit.line, adjusted: false, movedForCost: true, dropped: false };
  return { threshold, adjusted: moved, movedForCost: false, dropped: replay.costShare !== null && replay.costShare >= 1 };
}

// ---------- futures style ----------

// Exact outcome once no remaining weather can change it, else null. Weather totals cannot go down:
// max >= and min <=: one day past the line is a YES. sum >=: total past the line is a YES.
// sum <=: total over the line is a NO. mean <=: total over line x all days is a NO.
function certainOutcome(hazard, threshold, knownValues, totalDays) {
  const known = knownValues.filter((v) => v !== null);
  if (known.length === 0) return null;
  const total = roundTo(sumOf(known));
  if (hazard.agg === 'max' && hazard.op === '>=' && Math.max(...known) >= threshold) return 1;
  if (hazard.agg === 'min' && hazard.op === '<=' && Math.min(...known) <= threshold) return 1;
  if (hazard.agg === 'sum' && hazard.op === '>=' && total >= threshold) return 1;
  if (hazard.agg === 'sum' && hazard.op === '<=' && total > threshold) return 0;
  if (hazard.agg === 'mean' && hazard.op === '<=' && total > threshold * totalDays) return 0;
  return null;
}

function windowLengthAt(city, contract, startIdx) {
  return contractDays(city, contract, idxToDate(city, startIdx).year);
}

// Price of YES for a real past window, knowing only the first dayOffset days of it.
// dayOffset <= 0: climate base rate. dayOffset >= days: the settled outcome, 0 or 1.
// In between: share of analog windows where (actual days so far + analog's remaining days) would hit.
// Analogs are all other years with the start shifted (shift, default 7; seasons use 0). The window's own year
// is left out so the price cannot see its own outcome. Other years may be later ones: this is climate, not a backtest.
// Exactly 0 or 1 only when the outcome is certain; otherwise the price stays inside [0.01, 0.99].
// Always a single-outcome price: perDay is ignored here. Returns null with no usable data.
export function priceAt(city, contract, windowStartIdx, dayOffset) {
  const hazard = getHazard(contract.hazard);
  const { threshold, dows } = contract;
  const days = windowLengthAt(city, contract, windowStartIdx);
  const k = clamp(Math.floor(dayOffset), 0, days);
  const settled = () => {
    const result = evaluate(hazard, threshold, windowValues(city, hazard, windowStartIdx, days, dows));
    return result ? (result.hit ? 1 : 0) : null;
  };
  if (k >= days) return settled();

  const known = windowValues(city, hazard, windowStartIdx, k, dows);
  if (k > 0 && windowValues(city, hazard, windowStartIdx + k, days - k, dows).length === 0) return settled();
  const certain = certainOutcome(hazard, threshold, known, windowValues(city, hazard, windowStartIdx, days, dows).length);
  if (certain !== null) return certain;

  const target = idxToDate(city, windowStartIdx);
  const reach = usesFixedSeason(contract) ? 0 : contract.shift ?? DEFAULT_SHIFT;
  let n = 0;
  let hits = 0;
  for (const year of yearRange(city)) {
    if (year === target.year) continue;
    const base = dateToIdx(city, year, target.month, target.day);
    for (let s = -reach; s <= reach; s++) {
      const rest = windowValues(city, hazard, base + s + k, days - k, dows);
      const result = evaluate(hazard, threshold, known.concat(rest));
      if (!result) continue;
      n++;
      if (result.hit) hits++;
    }
  }
  return n ? roundTo(clamp(hits / n, PRICE_MIN, PRICE_MAX)) : null;
}

// Required margin as a share of full collateral.
// Flat at 1/maxLev until half the time is left, then a smooth curve up to 1,
// which is reached when max(1 day, 20% of total) is left, so 100% always comes before the outcome window ends.
// curve: 3x^2 - 2x^3, where x runs 0 to 1 across the ramp.
export function marginRamp(daysToExpiry, totalDays, maxLev) {
  const base = 1 / Math.max(1, maxLev);
  const fullAt = Math.max(1, 0.2 * totalDays);
  const rampStart = Math.max(fullAt, 0.5 * totalDays);
  if (daysToExpiry <= fullAt) return 1;
  if (daysToExpiry >= rampStart) return base;
  const x = (rampStart - daysToExpiry) / (rampStart - fullAt);
  return base + (1 - base) * x * x * (3 - 2 * x);
}

// A leveraged position on a real past window, day by day.
//   full collateral at price P: long = size x P, short = size x (1 - P). That is all you can still lose.
//   initial margin = full collateral at entry x max(1/leverage, marginRamp at the start)
//   equity = collateral + side x size x (P - entry)
//   margin required = full collateral at P x marginRamp(days left, total, leverage / 0.5)
//     (maintenance starts at half the initial margin; a fully paid position can never be liquidated)
// When equity is under the requirement: draw on `reserve` (extra cash the trader set aside, default 0). If still short:
//   the vault takes the position at P. Trader gets back max(equity - fee, 0), fee = 0.5% of size.
//   gapLoss = max(-equity, 0): the price jumped past all the equity and the vault eats the rest.
//   vault P&L = equity - trader's refund + side x size x (settle - P). Trader + vault always equals the position's P&L.
// A position ends early, in settle, as soon as the outcome is certain. A window with too much missing data ends in void.
// options: side 'long'|'short' ('yes'|'no' also work), size ($ of payout), leverage, entry (default base rate),
//   reserve, leadDays (days of trading before the window, default 0), vaultCash (default SIM_VAULT_CASH).
// The vault may have to take the position, so the position needs its full backing up front. Too big: { refused: true, room }.
// The most the vault can lose on a position is its size, even after a gap, so $1 per $1 always covers it.
// Row: { day, price, marginRequired, equity, status, topUp, vaultPnl }, day = days of the window already known (negative = before).
// On the liquidation row equity is the real figure, negative on a gap. After it, equity is the trader's refund.
// status: 'open' | 'liquidated' | 'vault' | 'settled' | 'void'.
export function simulateFuture(city, contract, windowStartIdx, { side = 'long', size = 1, leverage = 1, entry, reserve = 0, leadDays = 0, vaultCash = SIM_VAULT_CASH } = {}) {
  const basePrice = priceAt(city, contract, windowStartIdx, 0);
  if (basePrice === null) return null;
  const room = vaultRoom(vaultCash);
  if (size > room) return { simulated: true, refused: true, size, room };

  const sign = side === 'short' || side === 'no' ? -1 : 1;
  const lev = Math.max(1, leverage);
  const days = windowLengthAt(city, contract, windowStartIdx);
  const total = leadDays + days;
  const entryPrice = clamp(entry ?? basePrice, PRICE_MIN, PRICE_MAX);
  const fullCollateral = (px) => size * (sign > 0 ? px : 1 - px);
  const initialMargin = fullCollateral(entryPrice) * Math.max(1 / lev, marginRamp(total, total, lev));

  const path = [];
  const row = (day, price, marginRequired, equity, status, topUp, vaultPnl) => path.push({
    day, price, marginRequired: roundTo(marginRequired, 4), equity: roundTo(equity, 4), status, topUp: roundTo(topUp, 4), vaultPnl: roundTo(vaultPnl, 4),
  });

  let collateral = initialMargin;
  let reserveLeft = reserve;
  let lastPrice = basePrice;
  let liquidation = null;
  let settlePrice = null;
  let outcome = 'void';
  let traderPnl = 0;

  for (let day = 0 - leadDays; day <= days; day++) { // 0 - x, because -0 prints badly
    const raw = priceAt(city, contract, windowStartIdx, day);
    const price = raw ?? lastPrice;
    lastPrice = price;
    const certain = raw === 0 || raw === 1;
    const positionPnl = sign * size * (price - entryPrice);

    if (liquidation) {
      const vaultPnl = liquidation.vaultCash + sign * size * (price - liquidation.price);
      if (certain) {
        settlePrice = price;
        row(day, price, 0, liquidation.refund, 'settled', 0, vaultPnl);
        break;
      }
      if (day === days) {
        row(day, price, 0, liquidation.refund, 'void', 0, liquidation.vaultCash);
        break;
      }
      row(day, price, 0, liquidation.refund, 'vault', 0, vaultPnl);
      continue;
    }

    // Once the outcome is certain there is no more risk to margin: only a real shortfall (equity under 0) matters.
    const required = certain ? 0 : marginRamp(days - day, total, lev / MAINTENANCE_SHARE) * fullCollateral(price);
    let equity = collateral + positionPnl;
    let topUp = 0;
    if (equity < required) {
      topUp = Math.min(required - equity, reserveLeft);
      reserveLeft -= topUp;
      collateral += topUp;
      equity += topUp;
    }

    if (equity < required - 1e-9) {
      const refund = Math.max(equity - LIQUIDATION_FEE * size, 0);
      const vaultCash = equity - refund;
      liquidation = { day, price, refund, vaultCash, gapLoss: Math.max(-equity, 0), fee: Math.max(vaultCash, 0) };
      outcome = 'liquidated';
      traderPnl = refund - collateral;
      if (certain) settlePrice = price;
      row(day, price, required, equity, certain ? 'settled' : 'liquidated', topUp, vaultCash);
      if (certain) break;
      continue;
    }

    if (certain) {
      outcome = 'settled';
      settlePrice = price;
      traderPnl = positionPnl;
      row(day, price, 0, equity, 'settled', topUp, 0);
      break;
    }
    if (day === days) {
      // Fail closed: too much data missing to settle. Everyone gets their collateral back.
      row(day, price, 0, collateral, 'void', topUp, 0);
      break;
    }
    row(day, price, required, equity, 'open', topUp, 0);
  }

  let vault = null;
  if (liquidation) {
    const positionPnl = settlePrice === null ? 0 : sign * size * (settlePrice - liquidation.price);
    vault = {
      day: liquidation.day,
      price: liquidation.price,
      refund: roundTo(liquidation.refund, 4),
      fee: roundTo(liquidation.fee, 4),
      gapLoss: roundTo(liquidation.gapLoss, 4),
      positionPnl: roundTo(positionPnl, 4),
      pnl: roundTo(liquidation.vaultCash + positionPnl, 4),
    };
  }

  return {
    simulated: true,
    side: sign > 0 ? 'long' : 'short',
    size,
    leverage: lev,
    vaultBacking: size * VAULT_BACKING_PER_DOLLAR,
    entry: entryPrice,
    initialMargin: roundTo(initialMargin, 4),
    reserveUsed: roundTo(reserve - reserveLeft, 4),
    outcome,
    settlePrice,
    traderPnl: roundTo(traderPnl, 4),
    vault,
    path,
  };
}

// ---------- suggested hedges ----------

const MAX_LOSS_PER_EVENT = 1e9;
const MAX_TEXT = 500;

// Text is for display only: remove angle brackets and control characters, cap the length.
const cleanText = (x) => (typeof x === 'string' ? x.replace(/[<>\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_TEXT) : '');

const isMonth = (m) => Number.isInteger(m) && m >= 1 && m <= 12;

// Checks a machine-suggested hedge before it can reach pricing. Trusts nothing in obj.
// Input: { hazard, threshold, monthFrom, monthTo, days: number | 'season' | 0, dows, side: 'yes'|'no', lossPerEvent,
//          why, otherSide, title, lossAssumption, perDay }. days 0 also means season. An empty dows means every day.
// Only an unknown hazard or bad fields fail. An out-of-range threshold is clamped to the hazard's min/max and flagged.
// -> { ok, hedge, errors }. hedge is null unless ok. hedge.contract is ready for fairValue, quoteRFQ and replayCover.
// Season: whole months monthFrom..monthTo, may wrap the new year. A number of days: starts on the 1st of monthFrom, and monthTo is not used.
export function validateHedge(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, hedge: null, errors: ['Hedge is not an object'] };
  const errors = [];

  // Only a known id gets through, never a hazard object supplied by the caller.
  const hazard = typeof obj.hazard === 'string' ? HAZARDS.find((h) => h.id === obj.hazard) : undefined;
  if (!hazard) errors.push(`Unknown hazard: ${cleanText(String(obj.hazard))}`);

  if (typeof obj.threshold !== 'number' || !Number.isFinite(obj.threshold)) errors.push('Threshold must be a number');
  if (!isMonth(obj.monthFrom)) errors.push('monthFrom must be a whole number from 1 to 12');

  const isSeason = obj.days === 'season' || obj.days === 0;
  if (isSeason && !isMonth(obj.monthTo)) errors.push('monthTo must be a whole number from 1 to 12');
  if (!isSeason && !(Number.isInteger(obj.days) && obj.days >= 1 && obj.days <= 366)) errors.push("days must be 1 to 366, or 'season' or 0 for the whole season");

  let dows;
  if (obj.dows !== undefined && obj.dows !== null) {
    if (!Array.isArray(obj.dows) || !obj.dows.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
      errors.push('dows must be a list of whole numbers from 0 (Sunday) to 6 (Saturday)');
    } else if (obj.dows.length > 0) {
      dows = [...new Set(obj.dows)].sort((a, b) => a - b);
    }
  }

  if (obj.side !== 'yes' && obj.side !== 'no') errors.push("side must be 'yes' or 'no'");
  const loss = obj.lossPerEvent;
  if (typeof loss !== 'number' || !Number.isFinite(loss) || loss < 0 || loss > MAX_LOSS_PER_EVENT) {
    errors.push('lossPerEvent must be a number from 0 to 1,000,000,000');
  }
  if (errors.length) return { ok: false, hedge: null, errors };

  const threshold = clamp(obj.threshold, hazard.min, hazard.max);
  const contract = { hazard: hazard.id, threshold };
  if (isSeason) contract.season = { startMonth: obj.monthFrom, endMonth: obj.monthTo };
  else Object.assign(contract, { month: obj.monthFrom, day: 1, days: obj.days });
  if (dows) contract.dows = dows;
  if (obj.perDay === true) contract.perDay = true;

  return {
    ok: true,
    errors: [],
    hedge: {
      hazard: hazard.id,
      threshold,
      thresholdClamped: threshold !== obj.threshold,
      monthFrom: obj.monthFrom,
      monthTo: isSeason ? obj.monthTo : null,
      days: isSeason ? 'season' : obj.days,
      dows: dows ?? null,
      side: obj.side,
      lossPerEvent: loss,
      perDay: obj.perDay === true,
      title: cleanText(obj.title),
      lossAssumption: cleanText(obj.lossAssumption),
      why: cleanText(obj.why),
      otherSide: cleanText(obj.otherSide),
      contract,
    },
  };
}
