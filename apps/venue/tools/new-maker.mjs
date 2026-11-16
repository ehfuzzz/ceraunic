// Make a key for an outside maker on the live testnet (src/live/outside-makers.js).
//
//   node tools/new-maker.mjs --id acme --name "Acme Trading" --collateral 50000
//
// Prints the key once (give it to the maker by a private channel; it is not stored anywhere) and the entry to add
// to the makers file the server reads with --makers. The server mints the starting collateral the first time it
// starts with the entry; restart the service after editing the file.
import { randomBytes } from 'node:crypto';
import { checkMakers, hashMakerKey } from '../src/live/outside-makers.js';

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const key = randomBytes(32).toString('hex');
let entry;
try {
  [entry] = checkMakers([{ id: arg('--id'), name: arg('--name'), keyHash: hashMakerKey(key), collateral: Number(arg('--collateral') ?? 0) }], 'the arguments');
} catch (error) {
  console.error(error.message);
  console.error('usage: node tools/new-maker.mjs --id <id> --name <name> [--collateral <test dollars>]');
  process.exit(2);
}
console.log(`Maker key for ${entry.id} (shown once, give it to the maker privately):\n\n  ${key}\n`);
console.log('Add this entry to the makers file (a JSON list), then restart the service:\n');
console.log(`  ${JSON.stringify(entry)}`);
