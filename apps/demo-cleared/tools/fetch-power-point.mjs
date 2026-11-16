// Fetches NASA POWER daily data for a marked city at the demo's own coordinates, one request per city, and caches
// the raw answer. Used when the pricing lane's cache point sits in a different POWER grid cell from the demo's point.
// node tools/fetch-power-point.mjs <id> [<id> ...]
//   Sends exactly the request the Worker sends (historyDailyUrl, 'power' setting, lat/lon rounded to 2 decimals like
//   the Worker). Writes ../../data/cache/wxprice/power-demo/<id>.json. Skips a city already cached. Waits 12 s between
//   requests. Then run tools/build-power-tables.mjs, which prefers these files over the .npz cache.
import fs from 'node:fs';
import path from 'node:path';
import { historyDailyUrl } from '../engine.js';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const outDir = path.join(root, '..', '..', 'data', 'cache', 'wxprice', 'power-demo');
const cities = JSON.parse(fs.readFileSync(path.join(root, 'data', 'cities.json'), 'utf8'));
const ids = process.argv.slice(2);
if (!ids.length) { console.log('usage: node tools/fetch-power-point.mjs <id> [<id> ...]'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
let first = true;
for (const id of ids) {
  const c = cities.find((x) => x.id === id);
  if (!c) { console.log(`${id}: not in data/cities.json`); continue; }
  const file = path.join(outDir, `${id}.json`);
  if (fs.existsSync(file)) { console.log(`${id}: already cached`); continue; }
  if (!first) await new Promise((r) => setTimeout(r, 12000));
  first = false;
  const lat = Math.round(c.lat * 100) / 100;
  const lon = Math.round(c.lon * 100) / 100;
  const res = await fetch(historyDailyUrl(lat, lon), { signal: AbortSignal.timeout(120000) });
  if (!res.ok) { console.log(`${id}: HTTP ${res.status}, nothing written`); continue; }
  const json = await res.json();
  if (!json?.properties?.parameter?.T2M_MAX) { console.log(`${id}: answer has no data, nothing written`); continue; }
  fs.writeFileSync(file, JSON.stringify(json));
  console.log(`${id}: ${lat},${lon} cached, ${Object.keys(json.properties.parameter.T2M_MAX).length} days`);
}
