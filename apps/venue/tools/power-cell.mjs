// Look at, or fill by hand, the live venue's cache of NASA POWER cell tables (var/cache/power). No network.
//   node tools/power-cell.mjs show <daily|hourly> <lat> <lon>            what the cache holds for the point's cell
//   node tools/power-cell.mjs import <daily|hourly> <lat> <lon> <file>   put a saved POWER CSV answer into the cache
// `import` is for answers already downloaded (the request is the one src/live/power.js sends, asked at the cell's
// centre), so a record is never asked for twice. Add --cache <folder> for another cache folder.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cellOf } from '../src/cells.js';
import { PowerSource, dailyTableFromCsv, hourlyTableFromCsv, DAILY_COLUMNS, HOURLY_CELL_COLUMNS } from '../src/live/power.js';

const argv = process.argv.slice(2);
const cacheAt = argv.indexOf('--cache');
const dir = cacheAt >= 0 ? argv.splice(cacheAt, 2)[1] : fileURLToPath(new URL('../var/cache/power', import.meta.url));
const [command, kind, lat, lon, file] = argv;
if (!['show', 'import'].includes(command) || !['daily', 'hourly'].includes(kind) || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon)) || (command === 'import' && !file)) {
  console.log('usage: node tools/power-cell.mjs show|import daily|hourly <lat> <lon> [<saved answer file>] [--cache <folder>]');
  process.exit(1);
}
const cell = cellOf(Number(lat), Number(lon));
const source = new PowerSource({ dir });
if (command === 'import') {
  const table = (kind === 'daily' ? dailyTableFromCsv : hourlyTableFromCsv)(readFileSync(file, 'utf8'), cell);
  if (!table) throw new Error(`${file} is not a POWER ${kind} CSV answer with the columns the venue reads`);
  source.save(kind, cell.id, table, { fetchedAt: Date.now(), refreshedAt: Date.now(), importedFrom: 'a saved answer' });
}
const table = source.get(kind, cell.id);
if (!table) {
  console.log(`${cell.id}: no ${kind} table in ${dir}`);
  process.exit(0);
}
const step = kind === 'daily' ? 86400000 : 3600000;
const startMs = kind === 'daily' ? Date.parse(`${table.start}T00:00:00Z`) : table.startMs;
const stamp = (i) => new Date(startMs + i * step).toISOString().slice(0, kind === 'daily' ? 10 : 13);
console.log(`${cell.id} ${kind}: ${table.n} ${kind === 'daily' ? 'days' : 'hours'} from ${table.start} to ${stamp(table.n - 1)}`);
for (const key of kind === 'daily' ? DAILY_COLUMNS : HOURLY_CELL_COLUMNS) {
  const column = table[key];
  let first = 0;
  while (first < table.n && Number.isNaN(column[first])) first++;
  let last = table.n - 1;
  while (last >= 0 && Number.isNaN(column[last])) last--;
  let gaps = 0;
  for (let i = first; i <= last; i++) if (Number.isNaN(column[i])) gaps++;
  console.log(`  ${key.padEnd(6)} ${last < 0 ? 'empty' : `${stamp(first)} to ${stamp(last)}, ${gaps} missing inside`}`);
}
