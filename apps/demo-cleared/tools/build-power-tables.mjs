// Builds the marked cities' history tables from the cached NASA POWER files. No network. Safe to run again.
// node tools/build-power-tables.mjs [cache dir]
//   cache dir defaults to ../../data/cache/wxprice/power (the pricing lane's cache, one <id>_c.npz per city centre)
//   A raw answer at the demo's own point, ../../data/cache/wxprice/power-demo/<id>.json (tools/fetch-power-point.mjs),
//   is used instead of the .npz when it exists. It is the same JSON NASA POWER sends the Worker.
// For each city in data/cities.json: tools/power_npz_to_json.py turns the cache back into the JSON NASA POWER sent,
// then the engine's own tableFromNasaDaily makes the table, so it is the same table the live path would make.
// One city is held in memory at a time. Writes data/power/<id>.json and updates the "defaults" in data/cities.json
// from the new tables. A city with no cache file is marked "data": false and left out; nothing is fetched for it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { HISTORY_SETTINGS, tableFromNasaDaily, suggestThresholds } from '../engine.js';

const SETTING = 'power';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const cacheDir = path.resolve(process.argv[2] ?? path.join(root, '..', '..', 'data', 'cache', 'wxprice', 'power'));
const outDir = path.join(root, HISTORY_SETTINGS[SETTING].dataDir);
const citiesFile = path.join(root, 'data', 'cities.json');
const helper = path.join(root, 'tools', 'power_npz_to_json.py');
const pointDir = path.join(path.dirname(cacheDir), 'power-demo');
const { start, end, poolYears } = HISTORY_SETTINGS[SETTING];

// NASA POWER's weather grid (MERRA-2) is 0.5 degrees of latitude by 0.625 of longitude. Two points in different
// cells can get different weather, so say when the cached point and the city's own point are not in the same cell.
const cell = (lat, lon) => `${Math.round((lat + 90) / 0.5)}:${Math.round((((lon + 180) % 360) + 360) % 360 / 0.625)}`;

// The cache file as the JSON NASA POWER sent. Exported for the test.
export function powerJsonFromCache(file) {
  const raw = execFileSync('python3', ['-I', helper, file], { maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(raw);
}

// One city's table, in the engine's shape, plus where its data really came from.
export function powerTable(city, file) {
  const json = file.endsWith('.json') ? JSON.parse(fs.readFileSync(file, 'utf8')) : powerJsonFromCache(file);
  const table = tableFromNasaDaily(json, { id: city.id, name: city.name, country: city.country, lat: city.lat, lon: city.lon, tz: city.tz });
  if (!table) throw new Error(`${city.id}: the cache file has no days`);
  const [dataLon, dataLat] = json.geometry.coordinates;
  return { table: { ...table, poolYears, source: 'nasa-power', dataLat, dataLon }, sameCell: cell(city.lat, city.lon) === cell(dataLat, dataLon) };
}

function main() {
  const cities = JSON.parse(fs.readFileSync(citiesFile, 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });
  const report = [];
  for (const c of cities) {
    const point = path.join(pointDir, `${c.id}.json`);
    const file = fs.existsSync(point) ? point : path.join(cacheDir, `${c.id}_c.npz`);
    if (!fs.existsSync(file)) {
      c.data = false;
      report.push(`${c.id}: NOT IN CACHE, left out (data: false)`);
      continue;
    }
    const { table, sameCell } = powerTable(c, file);
    if (table.start !== start || table.n !== Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1) {
      throw new Error(`${c.id}: table runs ${table.start} for ${table.n} days, the setting asks ${start} to ${end}`);
    }
    fs.writeFileSync(path.join(outDir, `${c.id}.json`), JSON.stringify(table));
    const s = suggestThresholds(table);
    // r1h_wet_p90 needs hourly rain, which NASA POWER does not have.
    c.defaults = { wet_day_mm: 1.0, tmax_p90: s.tmaxP90, tmin_p10: s.tminP10, rain_wet_p90: s.rainWetP90, gust_p90: s.gustP90, r1h_wet_p90: null };
    c.data = true;
    const km = Math.round(Math.hypot((table.dataLat - c.lat) * 111, (table.dataLon - c.lon) * 111 * Math.cos((c.lat * Math.PI) / 180)) * 10) / 10;
    report.push(`${c.id}: ${table.n} days from ${path.basename(file)}, cached point ${table.dataLat},${table.dataLon} is ${km} km from the city point${sameCell ? '' : ', IN A DIFFERENT GRID CELL'}`);
  }
  fs.writeFileSync(citiesFile, JSON.stringify(cities));
  console.log(report.join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
