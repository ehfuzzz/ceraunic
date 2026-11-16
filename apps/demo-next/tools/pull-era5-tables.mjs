// Builds the long era5 tables for the 16 marked cities, one request each, into data/era5-long/. Only for after the arm E comparison.
// Open-Meteo is non-commercial: fine for this demo, not for the product.
// Arm E itself uses Open-Meteo's default model, so it does not produce these tables. This pull is separate and needs its own daily quota.
// node tools/pull-era5-tables.mjs            prints the requests and their weight, fetches nothing
// node tools/pull-era5-tables.mjs --go       fetches, stops on the first refusal, keeps what it has, and picks up from there on a rerun
import fs from 'node:fs';
import path from 'node:path';
import { HISTORY_SETTINGS, historyArchiveUrl, tableFromHourly } from '../engine.js';

const SETTING = 'era5-long';
const root = path.dirname(new URL(import.meta.url).pathname);
const outDir = path.join(root, '..', 'data', 'era5-long');
const go = process.argv.includes('--go');
const budget = Number(process.env.BUDGET ?? 6000);
const { start, end, poolYears } = HISTORY_SETTINGS[SETTING];
const cities = JSON.parse(fs.readFileSync(path.join(root, '..', 'data', 'cities.json'))).filter((c) => c.data !== false);
const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
const weight = 0.5 * (days / 14); // the archive's own count for 5 hourly variables at one point
const total = weight * cities.length;

console.log(`${cities.length} cities, ${start} to ${end}, about ${Math.round(weight)} units each, ${Math.round(total)} in total, budget ${budget}.`);
if (!go) {
  console.log(`Example request: ${historyArchiveUrl(cities[0].lat, cities[0].lon, SETTING)}`);
  console.log('Nothing fetched. Add --go after checking the daily limit has room.');
  process.exit(0);
}
fs.mkdirSync(outDir, { recursive: true });
let used = 0;
for (const c of cities) {
  const file = path.join(outDir, `${c.id}.json`);
  if (fs.existsSync(file)) continue;
  if (used + weight > budget) { console.log(`Budget reached at ${Math.round(used)} units. Rerun later to finish.`); process.exit(0); }
  const res = await fetch(historyArchiveUrl(c.lat, c.lon, SETTING));
  if (!res.ok) { console.log(`Stopped: ${c.id} got HTTP ${res.status}. Rerun later to finish.`); process.exit(1); }
  const table = tableFromHourly(await res.json(), { id: c.id, name: c.name, country: c.country, lat: c.lat, lon: c.lon, tz: c.tz });
  table.poolYears = poolYears;
  table.source = 'open-meteo era5';
  fs.writeFileSync(file, JSON.stringify(table));
  used += weight;
  console.log(`${c.id}: ${table.n} days, ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${Math.round(used)} units used`);
  await new Promise((r) => setTimeout(r, Math.max(20000, (weight * 3600 * 1000) / 4500))); // stays under the hourly limit
}
console.log('Done. Next: rerun tools/price-check.mjs on data/era5-long, change HISTORY_SETTING in engine.js, run build.sh.');
