// Readings: what a market measures. One market per reading (API.md version 3, rule 2a).
//
// The ten level readings come from the cleared demo's engine (labels, units, grids). The velocity readings and the
// no-data placeholders are defined here, because the engine is not ours to edit. The window statistic for every
// reading, the engine's ten included, is computed here by windowStat; a test holds it equal to the engine's own
// evalWindow for those ten.

import { HAZARDS } from '../../demo-cleared/engine.js';

export const FAMILIES = [
  { id: 'heat', label: 'Heat' }, { id: 'cold', label: 'Cold' }, { id: 'rain', label: 'Rain' }, { id: 'snow', label: 'Snow' },
  { id: 'wind', label: 'Wind' }, { id: 'dry', label: 'Dry weather' }, { id: 'humidity', label: 'Humidity' }, { id: 'pressure', label: 'Pressure' },
  { id: 'sun', label: 'Sunshine' }, { id: 'cloud', label: 'Cloud' }, { id: 'hail', label: 'Hail' }, { id: 'lightning', label: 'Lightning' },
];

// Family, measure and backtest status of the engine's ten. `tested` readings can be tier A.
const ENGINE = {
  heat: { family: 'heat', measure: 'level', tested: true },
  // COLD NO did not hold in the walk-forward backtest (data/backtest/REPORT-v2.md): under H-2.0 the house kept no
  // margin, 100.4% (98.5% to 102.2%) against Everyone and Picker B (H-1.0 lost, 102% to 103%), so that side is tier
  // B. failedSides: sides a backtest did not hold.
  cold: { family: 'cold', measure: 'level', tested: true, failedSides: ['no'] },
  rain: { family: 'rain', measure: 'level', tested: true }, dry: { family: 'dry', measure: 'level', tested: true },
  snow: { family: 'snow', measure: 'level', tested: true }, wind: { family: 'wind', measure: 'level', tested: true },
  calm: { family: 'wind', measure: 'level', tested: true }, monsoon: { family: 'rain', measure: 'level', tested: false },
  drought: { family: 'dry', measure: 'level', tested: true }, swing: { family: 'heat', measure: 'change', tested: false },
};

// A day counts as wet for the run readings at this much rain.
export const WET_DAY_MM = 1;

// stat: how one window becomes one number. max, min, mean, sum: over the days of `field`. rise, fall: the biggest
// day-to-day rise or fall of `field`, both days inside the window. wetrun, dryrun: the longest run of days with at
// least, or under, WET_DAY_MM of rain, inside the window.
const VELOCITY = [
  { id: 'RAIN-1DMAX', label: 'Wettest single day', unit: 'mm', family: 'rain', measure: 'intensity', field: 'rain', stat: 'max', min: 1, max: 300, step: 1, plain: 'The wettest single day in the window reaches the line.' },
  { id: 'SNOW-1DMAX', label: 'Biggest one-day snowfall', unit: 'cm', family: 'snow', measure: 'intensity', field: 'snow', stat: 'max', min: 1, max: 150, step: 1, plain: 'The biggest one-day snowfall in the window reaches the line.' },
  { id: 'HEAT-JUMP', label: 'Fast warm-up', unit: 'C', family: 'heat', measure: 'change', field: 'tmax', stat: 'rise', min: 1, max: 30, step: 1, plain: 'The biggest day-to-day rise in the high reaches the line.' },
  { id: 'COLD-DROP', label: 'Fast cool-down', unit: 'C', family: 'cold', measure: 'change', field: 'tmin', stat: 'fall', min: 1, max: 30, step: 1, plain: 'The biggest day-to-day fall in the low reaches the line.' },
  { id: 'WIND-JUMP', label: 'Fast wind rise', unit: 'km/h', family: 'wind', measure: 'change', field: 'gust', stat: 'rise', min: 5, max: 150, step: 5, plain: 'The biggest day-to-day rise in the top gust reaches the line.' },
  { id: 'RAIN-RUN', label: 'Run of wet days', unit: 'days', family: 'rain', measure: 'run', field: 'rain', stat: 'wetrun', min: 1, max: 120, step: 1, plain: `The longest run of days with ${WET_DAY_MM} mm of rain or more reaches the line.` },
  { id: 'DRY-RUN', label: 'Run of dry days', unit: 'days', family: 'dry', measure: 'run', field: 'rain', stat: 'dryrun', min: 1, max: 366, step: 1, plain: `The longest run of days with under ${WET_DAY_MM} mm of rain reaches the line.` },
];

// What the four level readings that take hour windows measure on the hourly station table (API.md 3.1).
const HOURLY_LEVEL = {
  heat: { field: 'temp', stat: 'max', rule: 'The highest hourly temperature reaches the line' },
  cold: { field: 'temp', stat: 'min', rule: 'The lowest hourly temperature falls to the line' },
  rain: { field: 'rain', stat: 'sum', rule: 'Total rain over the hours reaches the line' },
  wind: { field: 'peak', stat: 'max', rule: 'The peak hourly gust (or the wind speed, in an hour with no gust reported) reaches the line' },
};

// Hourly velocity readings: fillable only at places with an hourly station table, on hour windows and on day-based
// windows of up to HOURLY_MAX_DAYS days. hourly: { field, stat, span } for hourly.hourlyStat.
export const HOURLY_MAX_DAYS = 31;
const HOURLY_VELOCITY = [
  { id: 'RAIN-1H', label: 'Most rain in one hour', unit: 'mm', family: 'rain', measure: 'intensity', hourly: { field: 'rain', stat: 'max' }, min: 0.5, max: 100, step: 0.5, plain: 'The wettest single hour reaches the line.', missing: 'an hourly rain gauge feed for this place' },
  { id: 'TEMP-3H', label: 'Temperature change in 3 hours', unit: 'C', family: 'heat', measure: 'change', hourly: { field: 'temp', stat: 'change', span: 3 }, min: 1, max: 30, step: 1, plain: 'The temperature changes by at least the line, up or down, within three hours.', missing: 'an hourly temperature feed for this place' },
  { id: 'WIND-1H', label: 'Wind rise in one hour', unit: 'km/h', family: 'wind', measure: 'change', hourly: { field: 'wind', stat: 'rise', span: 1 }, min: 2, max: 100, step: 2, plain: 'The wind speed rises by at least the line from one hour to the next.', missing: 'an hourly wind feed for this place' },
  { id: 'PRESSURE-3H', label: 'Pressure fall in 3 hours', unit: 'hPa', family: 'pressure', measure: 'change', hourly: { field: 'pres', stat: 'fall', span: 3 }, min: 0.5, max: 30, step: 0.5, plain: 'The air pressure falls by at least the line within three hours.', missing: 'an hourly pressure feed for this place' },
];

// Listed so the menu shows them; no settlement source, so never fillable (tier C).
const NO_DATA = [
  { id: 'SNOW-1H', label: 'Most snow in one hour', unit: 'cm', family: 'snow', measure: 'intensity', plain: 'The snowiest single hour reaches the line.', missing: 'an hourly snowfall feed' },
  { id: 'LIGHTNING-RATE', label: 'Lightning flashes per hour', unit: 'flashes', family: 'lightning', measure: 'intensity', plain: 'The flash count within 10 km in one hour reaches the line.', missing: 'a lightning detection network feed' },
  { id: 'HAIL', label: 'Hail', unit: 'cm', family: 'hail', measure: 'level', plain: 'Hailstones at least as wide as the line fall on any day.', missing: 'a hail-size source (a radar hail product or a spotter network)' },
  { id: 'LIGHTNING', label: 'Lightning', unit: 'strikes', family: 'lightning', measure: 'level', plain: 'At least the line of lightning strikes land within 10 km on any day.', missing: 'a lightning detection network feed' },
  { id: 'HUMIDITY', label: 'Humidity', unit: '%', family: 'humidity', measure: 'level', plain: "Any day's average humidity reaches the line.", missing: 'a humidity reading (the daily table has no humidity column)' },
  { id: 'SUNSHINE', label: 'Sunshine', unit: 'hours', family: 'sun', measure: 'level', plain: 'Average daily sunshine stays at or under the line.', missing: 'a sunshine-duration source (a station sensor or a satellite product)' },
  { id: 'CLOUD', label: 'Cloud cover', unit: '%', family: 'cloud', measure: 'level', plain: 'Average cloud cover reaches the line.', missing: 'a cloud-cover source (a satellite product)' },
];

const finish = (list) => list.map((r) => ({ ...r, hourly: r.hourly ?? null, hourlyOnly: r.hourlyOnly === true, hours: Boolean(r.hourly), velocity: r.measure !== 'level' }));
const fromEngine = (h, hourlyLevel) => ({
  id: h.id.toUpperCase(), engineId: h.id, label: h.label, unit: h.unit, plain: `${h.plainName}.`, rule: h.plainName,
  ...ENGINE[h.id], fillable: true, field: h.field, stat: h.agg, op: h.op, min: h.min, max: h.max, step: h.step,
  hourly: hourlyLevel[h.id] ?? null,
});
const withRule = (r) => ({ ...r, engineId: null, rule: r.plain.slice(0, -1), tested: false, fillable: true, op: r.op ?? '>=' });

// The replay list (the local demo and the public demo build): the sky, air and storm readings have no column in
// the bundled tables, so they are listed and cannot be filled.
export const READINGS = finish([
  ...HAZARDS.map((h) => fromEngine(h, HOURLY_LEVEL)),
  ...VELOCITY.map(withRule),
  ...HOURLY_VELOCITY.map((r) => ({ ...withRule(r), hourlyOnly: true })),
  ...NO_DATA.map((r) => ({ ...r, engineId: null, tested: false, fillable: false })),
]);

// ---------- the live list (API.md version 4, part D) ----------
// Every reading here is priced and settled from NASA POWER, which is cleared for commercial use. Daily readings
// read a grid cell's daily table (local solar days); hour windows and the hourly velocity readings read the cell's
// hourly table (UTC hours). What each source can and cannot do is in data/live/NOTES.md.
//
// Sky and air, from columns the live cell tables add (src/live/power.js): rh (daily mean relative humidity at 2 m,
// %), cloud (daily cloud amount, %), sun (daily solar energy reaching the ground, kWh per square metre), pres
// (daily mean surface pressure, hPa).
const SKY = [
  { id: 'HUMIDITY', label: 'Humidity', unit: '%', family: 'humidity', measure: 'level', field: 'rh', stat: 'max', min: 30, max: 100, step: 1, plain: "Any day's average humidity reaches the line." },
  { id: 'SUNSHINE', label: 'Sunshine', unit: 'kWh/m2', family: 'sun', measure: 'level', field: 'sun', stat: 'mean', op: '<=', min: 0.1, max: 10, step: 0.1, plain: 'Average daily solar energy at the ground stays at or under the line.' },
  { id: 'CLOUD', label: 'Cloud cover', unit: '%', family: 'cloud', measure: 'level', field: 'cloud', stat: 'mean', min: 1, max: 100, step: 1, plain: 'Average cloud cover reaches the line.' },
  { id: 'CLOUD-JUMP', label: 'Fast cloud-over', unit: '%', family: 'cloud', measure: 'change', field: 'cloud', stat: 'rise', min: 5, max: 100, step: 5, plain: 'The biggest day-to-day rise in cloud cover reaches the line.' },
  { id: 'SUN-JUMP', label: 'Fast brightening', unit: 'kWh/m2', family: 'sun', measure: 'change', field: 'sun', stat: 'rise', min: 0.2, max: 9, step: 0.2, plain: 'The biggest day-to-day rise in daily solar energy at the ground reaches the line.' },
  { id: 'PRESSURE-DROP', label: 'Fast pressure fall', unit: 'hPa', family: 'pressure', measure: 'change', field: 'pres', stat: 'fall', min: 1, max: 50, step: 1, plain: 'The biggest day-to-day fall in the daily average air pressure reaches the line.' },
];

// Hour windows on the grid: POWER has no gust, so the wind level is the highest hourly wind speed.
const LIVE_HOURLY_LEVEL = { ...HOURLY_LEVEL, wind: { field: 'wind', stat: 'max', rule: 'The highest hourly wind speed reaches the line' } };
// The grid's hourly values are smoother than a station's (a cell about 50 km wide), so two grids are finer.
const LIVE_HOURLY_GRID = { 'RAIN-1H': { min: 0.2, max: 60, step: 0.2 }, 'WIND-1H': { min: 1, max: 60, step: 1 } };
const LIVE_HOURLY_VELOCITY = [
  ...HOURLY_VELOCITY.map((r) => ({ ...r, ...(LIVE_HOURLY_GRID[r.id] ?? {}) })),
  { id: 'SNOW-1H', label: 'Most snow in one hour', unit: 'cm', family: 'snow', measure: 'intensity', hourly: { field: 'snow', stat: 'max' }, min: 0.2, max: 20, step: 0.2, plain: 'The snowiest single hour reaches the line.' },
];
// Removed from the live build: no public, cleared, point-addressable source with history was found (part D).
export const LIVE_REMOVED = ['HAIL', 'LIGHTNING', 'LIGHTNING-RATE'];
// Snow in the live tables is a different column from the one the backtest read (data/live/NOTES.md), so the
// snow level is not counted as tested there.
const LIVE_UNTESTED = new Set(['SNOW']);

export const LIVE_READINGS = finish([
  ...HAZARDS.map((h) => fromEngine(h, LIVE_HOURLY_LEVEL)).map((r) => (LIVE_UNTESTED.has(r.id) ? { ...r, tested: false } : r)),
  ...VELOCITY.map(withRule),
  ...LIVE_HOURLY_VELOCITY.map((r) => ({ ...withRule(r), hourlyOnly: true })),
  ...SKY.map(withRule),
]);

const BY_ID = new Map(READINGS.map((r) => [r.id, r]));
export const getReading = (id) => BY_ID.get(id) ?? null;

// Categories and the three ways of measuring, as the screens group markets (API.md version 4, item 6).
const CATEGORY = {
  heat: ['temperature', 'Temperature'], cold: ['temperature', 'Temperature'], rain: ['precipitation', 'Precipitation'], snow: ['precipitation', 'Precipitation'],
  dry: ['dryness', 'Dryness'], wind: ['wind', 'Wind and pressure'], pressure: ['wind', 'Wind and pressure'], sun: ['sky', 'Sun and sky'], cloud: ['sky', 'Sun and sky'],
  humidity: ['air', 'Air'], hail: ['storms', 'Storms and disasters'], lightning: ['storms', 'Storms and disasters'],
};
const MEASURE_LABEL = { level: 'Level', intensity: 'How fast', change: 'How fast', run: 'How long' };

// The public shape of a reading. `hours`: it takes hour windows (settled on the place's hourly table).
export const readingView = (r) => ({
  id: r.id, label: r.label, unit: r.unit, plain: r.plain, family: r.family, measure: r.measure, fillable: r.fillable, velocity: r.velocity, hours: r.hours,
  category: CATEGORY[r.family]?.[0] ?? 'other', categoryLabel: CATEGORY[r.family]?.[1] ?? 'Other', measureLabel: MEASURE_LABEL[r.measure] ?? 'Level',
});

const round6 = (x) => Math.round(x * 1e6) / 1e6 + 0;

// One window's statistic for a reading, 6 decimals, or null when more than 10% of the window's values are missing
// (the void rule). Days outside the table count as missing. `table.n` bounds what may be read, so a table cut at
// the simulated date cannot leak later weather.
//   max, min, mean  over the days present
//   sum             total of the days present x (days / days present), so a gap cannot make a window look dry
//   rise, fall      biggest change between two neighbouring days that are both inside the window and both present; 0
//                   when there is none
//   wetrun, dryrun  longest run of neighbouring days inside the window; a missing day ends a run
export function windowStat(table, reading, startIdx, days) {
  const column = table[reading.field];
  const at = (i) => (i >= 0 && i < table.n && Number.isFinite(column[i]) ? column[i] : null);
  let present = 0;
  for (let i = startIdx; i < startIdx + days; i++) if (at(i) !== null) present++;
  if ((days - present) * 10 > days) return null;
  let value;
  if (reading.stat === 'rise' || reading.stat === 'fall') {
    value = 0;
    for (let i = startIdx + 1; i < startIdx + days; i++) {
      const a = at(i - 1);
      const b = at(i);
      if (a === null || b === null) continue;
      value = Math.max(value, reading.stat === 'rise' ? b - a : a - b);
    }
  } else if (reading.stat === 'wetrun' || reading.stat === 'dryrun') {
    value = 0;
    let run = 0;
    for (let i = startIdx; i < startIdx + days; i++) {
      const v = at(i);
      const counts = v !== null && (reading.stat === 'wetrun' ? v >= WET_DAY_MM : v < WET_DAY_MM);
      run = counts ? run + 1 : 0;
      value = Math.max(value, run);
    }
  } else {
    let total = 0;
    let most = -Infinity;
    let least = Infinity;
    for (let i = startIdx; i < startIdx + days; i++) {
      const v = at(i);
      if (v === null) continue;
      total += v;
      most = Math.max(most, v);
      least = Math.min(least, v);
    }
    if (reading.stat === 'max') value = most;
    else if (reading.stat === 'min') value = least;
    else if (reading.stat === 'mean') value = total / present;
    else value = (total * days) / present;
  }
  return round6(value);
}

export const meetsLine = (reading, value, line) => (reading.op === '>=' ? value >= line : value <= line);

// True when a line sits on the reading's grid (min, min + step, ... max).
export function onGrid(reading, line) {
  if (!Number.isFinite(line) || line < reading.min || line > reading.max) return false;
  const steps = (line - reading.min) / reading.step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}
