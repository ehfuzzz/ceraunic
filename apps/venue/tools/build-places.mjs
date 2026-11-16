// Builds data/places.json and data/power/<id>.json for the venue. Safe to run again.
// node tools/build-places.mjs [--fetch] [--only <placeId>]
//   --only rebuilds one place's table and leaves places.json and the other tables alone.
//   The 16 places of the cleared demo are kept as they are (their tables stay in ../demo-cleared/data/power).
//   The 18 extra US places sit at their forecast station's coordinates. A table comes from the local NASA POWER cache
//   (../../data/cache/wxprice/power/<id>_c.npz) when the city is there AND the cached point lies in the same NASA grid
//   cell as the station (Denver's cached point is downtown, a different cell from its airport station, so Denver is
//   asked for at the station point). Otherwise, only with --fetch, the daily table is
//   asked from NASA POWER with the same request ../demo-cleared/tools/fetch-power-point.mjs sends: one place per
//   request, 13 s apart, at most 20 requests. The raw answer is kept in the scratch folder and never asked twice.
// Every table goes through the engine's own tableFromNasaDaily, so it has exactly the cleared demo's table shape.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HISTORY_SETTINGS, tableFromNasaDaily, historyDailyUrl } from '../../demo-cleared/engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const venue = path.join(here, '..');
const demo = path.join(venue, '..', 'demo-cleared');
const cacheDir = path.join(venue, '..', '..', 'data', 'cache', 'wxprice', 'power');
const SCRATCH = process.env.VENUE_FORECAST_SCRATCH ?? '/private/tmp/claude-501/-Users-ehfuzzz-Desktop/a0eb69f6-70f8-45a7-9e53-5878bfff568f/scratchpad/venue-forecast';
const rawDir = path.join(SCRATCH, 'power-raw');
const PYTHON = process.env.PYTHON ?? '/opt/anaconda3/bin/python3';
const helper = path.join(demo, 'tools', 'power_npz_to_json.py');
const WAIT_MS = 13000;
const MAX_REQUESTS = 20;
const { start, end, poolYears } = HISTORY_SETTINGS.power;

const CODES = {
  london: 'LON', paris: 'PAR', madrid: 'MAD', tokyo: 'TYO', seoul: 'SEL', singapore: 'SIN', mumbai: 'BOM', delhi: 'DEL',
  dubai: 'DXB', sydney: 'SYD', saopaulo: 'SAO', lagos: 'LOS', mexicocity: 'MEX', toronto: 'YTO', newyork: 'NYC', miami: 'MIA',
};
// The two demo places that have a forecast station.
const DEMO_STATIONS = { newyork: 'KNYC', miami: 'KMIA' };
// The other 18 forecast stations. lat and lon are the station's (airport) coordinates.
const US = [
  ['chicago', 'CHI', 'Chicago', 'KMDW', 41.786, -87.752, 'America/Chicago'],
  ['austin', 'AUS', 'Austin', 'KAUS', 30.183, -97.68, 'America/Chicago'],
  ['denver', 'DEN', 'Denver', 'KDEN', 39.847, -104.656, 'America/Denver'],
  ['philadelphia', 'PHL', 'Philadelphia', 'KPHL', 39.873, -75.227, 'America/New_York'],
  ['losangeles', 'LAX', 'Los Angeles', 'KLAX', 33.938, -118.389, 'America/Los_Angeles'],
  ['houston', 'HOU', 'Houston', 'KIAH', 29.98, -95.36, 'America/Chicago'],
  ['phoenix', 'PHX', 'Phoenix', 'KPHX', 33.428, -112.004, 'America/Phoenix'],
  ['seattle', 'SEA', 'Seattle', 'KSEA', 47.445, -122.314, 'America/Los_Angeles'],
  ['boston', 'BOS', 'Boston', 'KBOS', 42.361, -71.01, 'America/New_York'],
  ['atlanta', 'ATL', 'Atlanta', 'KATL', 33.63, -84.442, 'America/New_York'],
  ['dallas', 'DFW', 'Dallas', 'KDFW', 32.898, -97.019, 'America/Chicago'],
  ['minneapolis', 'MSP', 'Minneapolis', 'KMSP', 44.883, -93.229, 'America/Chicago'],
  ['washingtondc', 'DCA', 'Washington DC', 'KDCA', 38.848, -77.034, 'America/New_York'],
  ['lasvegas', 'LAS', 'Las Vegas', 'KLAS', 36.072, -115.163, 'America/Los_Angeles'],
  ['sanfrancisco', 'SFO', 'San Francisco', 'KSFO', 37.62, -122.365, 'America/Los_Angeles'],
  ['detroit', 'DTW', 'Detroit', 'KDTW', 42.231, -83.331, 'America/Detroit'],
  ['neworleans', 'MSY', 'New Orleans', 'KMSY', 29.993, -90.251, 'America/Chicago'],
  ['saltlakecity', 'SLC', 'Salt Lake City', 'KSLC', 40.778, -111.969, 'America/Denver'],
].map(([id, code, name, station, lat, lon, tz]) => ({ id, code, name, country: 'USA', lat, lon, tz, forecast: true, station }));

// NASA POWER's weather grid (MERRA-2): 0.5 degrees of latitude by 0.625 of longitude.
const cell = (lat, lon) => `${Math.round((lat + 90) / 0.5)}:${Math.round((((lon + 180) % 360) + 360) % 360 / 0.625)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const mayFetch = process.argv.includes('--fetch');
  const onlyAt = process.argv.indexOf('--only');
  const only = onlyAt >= 0 ? process.argv[onlyAt + 1] : null;
  if (only && !US.some((p) => p.id === only)) throw new Error(`--only needs one of: ${US.map((p) => p.id).join(', ')}`);
  fs.mkdirSync(path.join(venue, 'data', 'power'), { recursive: true });
  fs.mkdirSync(rawDir, { recursive: true });
  const demoCities = JSON.parse(fs.readFileSync(path.join(demo, 'data', 'cities.json'), 'utf8'));
  const places = demoCities.map((c) => ({
    id: c.id, code: CODES[c.id], name: c.name, country: c.country, lat: c.lat, lon: c.lon, tz: c.tz,
    forecast: c.id in DEMO_STATIONS, ...(DEMO_STATIONS[c.id] ? { station: DEMO_STATIONS[c.id] } : {}),
  }));
  const wantDays = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
  let requests = 0;
  for (const p of US) {
    const npz = path.join(cacheDir, `${p.id}_c.npz`);
    const raw = path.join(rawDir, `${p.id}.json`);
    let json;
    let from;
    if (only && p.id !== only) continue;
    if (fs.existsSync(npz)) {
      json = JSON.parse(execFileSync(PYTHON, ['-I', helper, npz], { maxBuffer: 64 * 1024 * 1024 }));
      from = 'local cache';
      const [cachedLon, cachedLat] = json.geometry.coordinates;
      if (cell(p.lat, p.lon) !== cell(cachedLat, cachedLon)) {
        console.log(`${p.id}: the local cache point ${cachedLat},${cachedLon} is in a different grid cell from the station; using the station point instead`);
        json = null;
      }
    }
    if (!json) {
      if (!fs.existsSync(raw)) {
        if (!mayFetch) { console.log(`${p.id}: not in the local cache and no saved answer; run with --fetch. Left out.`); continue; }
        if (requests >= MAX_REQUESTS) { console.log(`${p.id}: request cap of ${MAX_REQUESTS} reached. Left out.`); continue; }
        if (requests > 0) await sleep(WAIT_MS);
        requests++;
        const res = await fetch(historyDailyUrl(Math.round(p.lat * 100) / 100, Math.round(p.lon * 100) / 100), { signal: AbortSignal.timeout(120000) });
        if (!res.ok) { console.log(`${p.id}: HTTP ${res.status}, nothing written. Left out.`); continue; }
        const answer = await res.json();
        if (!answer?.properties?.parameter?.T2M_MAX) { console.log(`${p.id}: the answer has no data. Left out.`); continue; }
        fs.writeFileSync(raw, JSON.stringify(answer));
      }
      json = JSON.parse(fs.readFileSync(raw, 'utf8'));
      from = 'NASA POWER request at the station point';
    }
    const table = tableFromNasaDaily(json, { id: p.id, name: p.name, country: p.country, lat: p.lat, lon: p.lon, tz: p.tz });
    if (!table || table.start !== start || table.n !== wantDays) throw new Error(`${p.id}: table runs ${table?.start} for ${table?.n} days, the setting asks ${start} to ${end}`);
    const [dataLon, dataLat] = json.geometry.coordinates;
    fs.writeFileSync(path.join(venue, 'data', 'power', `${p.id}.json`), JSON.stringify({ ...table, poolYears, source: 'nasa-power', dataLat, dataLon }));
    places.push(p);
    console.log(`${p.id}: ${table.n} days from ${from}, data point ${dataLat},${dataLon}${cell(p.lat, p.lon) === cell(dataLat, dataLon) ? '' : ', IN A DIFFERENT GRID CELL from the station'}`);
  }
  if (only) { console.log(`--only ${only}: places.json left as it is; ${requests} request(s) sent`); return; }
  fs.writeFileSync(path.join(venue, 'data', 'places.json'), `[\n${places.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
  console.log(`places.json: ${places.length} places, ${places.filter((p) => p.forecast).length} with a forecast station; ${requests} request(s) sent`);
}

main();
