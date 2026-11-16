// Pack the public testnet for the host: node deploy/pack.mjs [--out <folder>]   (default: apps/venue/dist-testnet)
// Writes ceraunic-testnet-<git short sha>.tar.gz and prints its size and sha256. Runs nothing against any host.
//
// In the tarball, only what `node server.js --mode live --public` needs, laid out as in the repo so the engine's
// own relative imports work unchanged:
//   venue/server.js, package.json          venue/src/**   (without src/forecast.js)
//   venue/public/**                        venue/data/places.json, venue/data/world-forecast/models.json
//   venue/deploy/install.sh, ceraunic-testnet.service
//   demo-cleared/engine.js, package.json   (the cleared engine file the venue's modules import)
// Left out: src/forecast.js, data/forecast/, data/hourly/, data/backtest/, data/power/ (live mode reads cells from
// its cache, not these), dist-demo/, test/, test-kit/, tools/, chain/, var/, the rest of deploy/, every *.md.
// The tar file is written here (ustar, fixed dates and owners), so the same tree always gives the same bytes.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const VENUE = fileURLToPath(new URL('../', import.meta.url));
const APPS = fileURLToPath(new URL('../../', import.meta.url));

const walk = (dir, under = '') => readdirSync(join(dir, under), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((e) => (e.isDirectory() ? walk(dir, `${under}${e.name}/`) : [`${under}${e.name}`]));

// -> [{ path (in the tarball), from (on disk), mode }]
export function packList() {
  const keep = (name) => !name.endsWith('.md') && !name.endsWith('.DS_Store');
  const venue = [
    'server.js', 'package.json', 'data/places.json',
    'data/world-forecast/models.json', // method G-1.0's fitted models; without the file the server prices close-in dates from past weather
    ...walk(VENUE, 'src/').filter((f) => f !== 'src/forecast.js'),
    ...walk(VENUE, 'public/'),
    'deploy/install.sh', 'deploy/ceraunic-testnet.service',
    ...walk(VENUE, 'deploy/ops/'), // backup and health timers, installed by install.sh
  ].filter(keep);
  const files = venue.map((f) => ({ path: `venue/${f}`, from: join(VENUE, f), mode: f.endsWith('.sh') ? 0o755 : 0o644 }));
  files.push({ path: 'demo-cleared/engine.js', from: join(APPS, 'demo-cleared', 'engine.js'), mode: 0o644 });
  // Only `"type": "module"` is needed of the demo's package file; its dependency list stays behind.
  files.push({ path: 'demo-cleared/package.json', text: '{\n  "private": true,\n  "type": "module"\n}\n', mode: 0o644 });
  const banned = /(^|\/)(forecast\.js|test|test-kit|tools|chain|var|dist-demo)(\/|$)|data\/(forecast|hourly|backtest|power)\/|\.md$/;
  for (const f of files) if (banned.test(f.path.replace(/^venue\//, '')) || f.path.length > 99) throw new Error(`pack: ${f.path} must not be shipped`);
  return files;
}

// One ustar entry: a 512-byte header, the bytes, padding to 512.
function tarEntry(path, data, mode, mtime) {
  const header = Buffer.alloc(512);
  const put = (text, at, length) => header.write(text, at, length, 'utf8');
  const octal = (n, length) => n.toString(8).padStart(length - 1, '0');
  put(path, 0, 100);
  put(octal(mode, 8), 100, 8);
  put(octal(0, 8), 108, 8);
  put(octal(0, 8), 116, 8);
  put(octal(data.length, 12), 124, 12);
  put(octal(mtime, 12), 136, 12);
  header.fill(' ', 148, 156); // the checksum field counts as spaces while it is summed
  put('0', 156, 1);
  put('ustar', 257, 6);
  put('00', 263, 2);
  put('root', 265, 32);
  put('root', 297, 32);
  put(`${header.reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, '0')}\0 `, 148, 8);
  return Buffer.concat([header, data, Buffer.alloc((512 - (data.length % 512)) % 512)]);
}

const git = (...args) => execFileSync('git', args, { cwd: VENUE, encoding: 'utf8' }).trim();

// -> { file, name, bytes, sha256, files }
export function pack({ outDir = join(VENUE, 'dist-testnet') } = {}) {
  let sha = 'nogit', mtime = 0;
  try {
    sha = git('rev-parse', '--short', 'HEAD');
    mtime = Number(git('log', '-1', '--format=%ct'));
    // Files that differ from that commit are in the tarball too; the name says so.
    if (git('status', '--porcelain', '--', '.', '../demo-cleared/engine.js')) sha += '-dirty';
  } catch {
    // not a git checkout: the name says so
  }
  const files = packList();
  const tar = Buffer.concat([...files.map((f) => tarEntry(f.path, f.text !== undefined ? Buffer.from(f.text) : readFileSync(f.from), f.mode, mtime)), Buffer.alloc(1024)]);
  const bytes = gzipSync(tar, { level: 9 });
  bytes[9] = 255; // the "made on" byte differs by system otherwise
  const name = `ceraunic-testnet-${sha}.tar.gz`;
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, name);
  writeFileSync(file, bytes);
  return { file, name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), files: files.map((f) => f.path) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const at = process.argv.indexOf('--out');
  const made = pack(at >= 0 ? { outDir: process.argv[at + 1] } : {});
  console.log(`${made.file}\n${made.files.length} files, ${made.bytes} bytes (${(made.bytes / 1024).toFixed(1)} KB)\nsha256 ${made.sha256}`);
}
