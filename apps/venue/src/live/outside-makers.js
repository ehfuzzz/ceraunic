// Outside makers on the live testnet: firms the owner has let in to quote by API, each with its own key.
//
// The owner keeps a makers file (server flag --makers <file>), a JSON list:
//   [ { "id": "acme", "name": "Acme Trading", "keyHash": "<sha256 hex of the key>", "collateral": 50000 } ]
// tools/new-maker.mjs makes a key and prints the entry; the key itself is shown once and never stored here.
//
// Rules
// - An outside maker is an ordinary maker (full collateral), quotes only when it sends a quote, and answers to
//   POST /api/maker/quote with `Authorization: Maker <key>`, for its own id only. Top-ups stay closed in public mode.
// - Its starting collateral is minted once, the first time the server starts with the maker in the file, and
//   counted like a top-up, so the ledgers still add up. A restart does not mint it again: a maker already in the
//   state file is left as the state file has it.
// - Taking a maker out of the file while the state file still holds it stops the server at start (fail closed).
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { MAKER_SEED } from '../makers.js';
import { fail } from '../util.js';

export const MAX_START_COLLATERAL = 1000000; // test dollars
const ID = /^[a-z0-9][a-z0-9-]{2,23}$/;
const HEX64 = /^[0-9a-f]{64}$/;

export const hashMakerKey = (key) => createHash('sha256').update(String(key)).digest('hex');

// -> [{ id, name, keyHash, collateral }], checked. A missing file is an empty list (the server says so in its log).
export function readMakerFile(path) {
  if (!path || !existsSync(path)) return [];
  let list;
  try {
    list = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`The makers file ${path} cannot be read (${error.message}).`);
  }
  return checkMakers(list, path);
}

export function checkMakers(list, where = 'the makers list') {
  if (!Array.isArray(list)) throw new Error(`${where} must be a JSON list.`);
  const taken = new Set(MAKER_SEED.map((m) => m.id));
  return list.map((m, i) => {
    const at = `${where}, entry ${i + 1}`;
    if (!m || typeof m !== 'object') throw new Error(`${at} is not an object.`);
    if (!ID.test(String(m.id))) throw new Error(`${at}: id must be 3 to 24 lower-case letters, digits or dashes.`);
    if (taken.has(m.id)) throw new Error(`${at}: the id ${m.id} is already used.`);
    taken.add(m.id);
    if (typeof m.name !== 'string' || !m.name.trim() || m.name.length > 60) throw new Error(`${at}: name must be 1 to 60 characters.`);
    if (!HEX64.test(String(m.keyHash))) throw new Error(`${at}: keyHash must be 64 lower-case hex digits (tools/new-maker.mjs makes it).`);
    const collateral = Number(m.collateral ?? 0);
    if (!Number.isFinite(collateral) || collateral < 0 || collateral > MAX_START_COLLATERAL) throw new Error(`${at}: collateral must be 0 to ${MAX_START_COLLATERAL} test dollars.`);
    return { id: m.id, name: m.name.trim(), keyHash: m.keyHash, collateral: Math.round(collateral * 100) / 100 };
  });
}

// Maker seed entries for the Venue: they start at 0 and are funded once by fundNewMakers.
export const outsideSeeds = (makers) => makers.map((m) => ({
  id: m.id, name: m.name, keyHash: m.keyHash, collateral: 0, balance: 0, approved: false, answers: 0, spread: 0, noise: 0, maxSize: 0, families: null, scripted: false,
  style: 'Outside maker, full collateral. Quotes by API with its own key.',
}));

// Mint the starting collateral of each outside maker the restored state did not hold. known: ids in the state file.
export function fundNewMakers(venue, makers, known) {
  const funded = [];
  for (const m of makers) {
    if (known.has(m.id) || m.collateral <= 0) continue;
    venue.topup(m.id, { amount: m.collateral });
    funded.push(m.id);
  }
  return funded;
}

// The maker a `Maker <key>` header speaks for must be the maker the body names. -> the maker id.
export function authorizeMaker(venue, authorization, makerId) {
  const maker = venue.makers.get(String(makerId ?? ''));
  if (!maker?.keyHash) fail('not_allowed', `${makerId ?? 'That maker'} is not an outside maker with a key on this testnet.`);
  const m = /^Maker\s+([0-9a-f]{64})$/.exec(String(authorization ?? ''));
  if (!m) fail('unauthorized', 'This call needs the maker key: send "Authorization: Maker <key>".');
  const given = Buffer.from(hashMakerKey(m[1]), 'hex');
  if (!timingSafeEqual(given, Buffer.from(maker.keyHash, 'hex'))) fail('not_owner', 'That key does not belong to this maker.');
  return maker.id;
}
