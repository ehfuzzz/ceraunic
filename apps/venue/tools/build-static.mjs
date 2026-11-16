// Build the public demo: a self-contained folder that runs the venue in the visitor's browser.
//   node tools/build-static.mjs [--out <folder>]        default: apps/venue/dist-demo
//
// What goes in (and what never does):
//   - the screens (public/), minus nothing; index.html gets <meta name="venue-mode" content="static">;
//   - the engine modules the page imports, found by following the imports from src/venue.js. Two of them are
//     replaced by their browser versions from tools/demo-platform/: loader.js (reads with fetch) and
//     forecast-hook.js (always null). src/forecast.js, the forecast run files and the hourly station files are
//     not shipped: their sources are not cleared for commercial use (data/forecast/SOURCES.md, data/hourly/SOURCES.md);
//   - the cleared demo engine file the engine imports (../demo-cleared/engine.js);
//   - the places list (with forecast marks and station ids removed) and every place's NASA POWER daily table.
// Layout mirrors the repo, so the engine's own relative paths and imports work unchanged:
//   <out>/index.html, app.js, ...      the screens
//   <out>/engine/venue/src/*.js        the engine          <out>/engine/demo-cleared/engine.js
//   <out>/engine/venue/data/           places.json, tables.json, power/<id>.json
//   <out>/engine/demo-cleared/data/    power/<id>.json for the places the venue's own folder lacks
// The browser needs no build step and no server code: any static file host will do.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const VENUE = fileURLToPath(new URL('../', import.meta.url));
const MARKER = '.venue-demo-build';

// Engine files swapped for their browser versions.
const SWAP = {
  'src/loader.js': 'tools/demo-platform/loader.js',
  'src/forecast-hook.js': 'tools/demo-platform/forecast-hook.js',
};
const ENTRY = 'src/venue.js';
const EXTRA_ENTRIES = ['src/util.js']; // boot.js imports it for the error class

// Relative import specifiers in a module: `from './x.js'`, `import './x.js'`, `import('./x.js')`.
export function importsOf(source) {
  const found = new Set();
  const re = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+|[^'"]*\.m?js)\1/g;
  for (let m; (m = re.exec(source));) found.add(m[2]);
  return [...found];
}

// Every `node:` import (any form) in a module.
export const nodeImportsOf = (source) => [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(node:[^'"]+)\1/g)].map((m) => m[2]);

function engineModules() {
  const files = new Map(); // venue-relative path -> source text actually shipped
  const queue = [ENTRY, ...EXTRA_ENTRIES];
  while (queue.length) {
    const rel = queue.shift();
    if (files.has(rel)) continue;
    const from = SWAP[rel] ?? rel;
    const text = readFileSync(join(VENUE, from), 'utf8');
    files.set(rel, text);
    for (const spec of importsOf(text)) {
      if (!spec.startsWith('.')) continue;
      const target = resolve(join(VENUE, dirname(rel)), spec);
      queue.push(relative(VENUE, target).split(sep).join('/'));
    }
  }
  return files;
}

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)).map((f) => join(e.name, f)) : [e.name]));

// -> { out, files: [{ path, bytes }], bytes, byGroup: { screens, engine, data } }
export function buildStatic({ out = join(VENUE, 'dist-demo') } = {}) {
  out = resolve(out);
  if (existsSync(out)) {
    // Never wipe a folder this tool did not make.
    if (!existsSync(join(out, MARKER)) && readdirSync(out).length) throw new Error(`${out} exists and was not made by this tool; not touching it.`);
    rmSync(out, { recursive: true, force: true });
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, MARKER), 'Built by apps/venue/tools/build-static.mjs. Safe to delete.\n');

  // Screens.
  const pub = join(VENUE, 'public');
  cpSync(pub, out, { recursive: true });
  const indexPath = join(out, 'index.html');
  const html = readFileSync(indexPath, 'utf8');
  const flagged = html.replace('<meta name="venue-mode" content="auto">', '<meta name="venue-mode" content="static">');
  if (flagged === html) throw new Error('public/index.html has no venue-mode meta tag to switch to "static".');
  writeFileSync(indexPath, flagged);

  // Engine modules, found by following imports from src/venue.js. That includes the cleared demo engine file
  // (../demo-cleared/engine.js), which lands at engine/demo-cleared/engine.js because the layout mirrors the repo.
  const modules = engineModules();
  for (const [rel, text] of modules) {
    const target = join(out, 'engine', 'venue', rel);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }

  // Places: every place, marked as having no forecast and no station (the demo has neither).
  const dataOut = join(out, 'engine', 'venue', 'data');
  mkdirSync(join(dataOut, 'power'), { recursive: true });
  const rawPlaces = JSON.parse(readFileSync(join(VENUE, 'data', 'places.json'), 'utf8'));
  const placeList = Array.isArray(rawPlaces) ? rawPlaces : rawPlaces.places;
  const places = placeList.map(({ station, ...rest }) => ({ ...rest, forecast: false }));
  writeFileSync(join(dataOut, 'places.json'), `${JSON.stringify(places)}\n`);

  // Daily tables (NASA POWER). The venue's own folder wins over the cleared demo's, as in the engine.
  const own = join(VENUE, 'data', 'power'), cleared = join(VENUE, '..', 'demo-cleared', 'data', 'power');
  const index = { own: [], cleared: [] };
  for (const place of places) {
    const id = place.id;
    if (!/^[\w-]+$/.test(id)) throw new Error(`place id ${id} is not a plain name`);
    const from = existsSync(join(own, `${id}.json`)) ? 'own' : existsSync(join(cleared, `${id}.json`)) ? 'cleared' : null;
    if (!from) throw new Error(`no daily table for place ${id}`);
    const dest = from === 'own' ? join(dataOut, 'power') : join(out, 'engine', 'demo-cleared', 'data', 'power');
    mkdirSync(dest, { recursive: true });
    cpSync(join(from === 'own' ? own : cleared, `${id}.json`), join(dest, `${id}.json`));
    index[from].push(id);
  }
  writeFileSync(join(dataOut, 'tables.json'), `${JSON.stringify(index)}\n`);

  // Static host hints (honoured by Cloudflare static assets; ignored elsewhere).
  writeFileSync(join(out, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex\n  Referrer-Policy: no-referrer\n');

  // Follow every import in the shipped screens and engine: each target must exist in the folder.
  for (const file of walk(out).filter((f) => f.endsWith('.js'))) {
    const text = readFileSync(join(out, file), 'utf8');
    for (const spec of importsOf(text)) {
      if (spec.startsWith('.') && !existsSync(resolve(out, dirname(file), spec))) throw new Error(`${file} imports ${spec}, which is not in the build.`);
    }
    const bad = nodeImportsOf(text);
    if (bad.length) throw new Error(`${file} imports ${bad.join(', ')}: Node-only modules cannot ship.`);
  }

  // Sizes.
  const files = walk(out).map((path) => ({ path: path.split(sep).join('/'), bytes: statSync(join(out, path)).size }));
  const sum = (list) => list.reduce((n, f) => n + f.bytes, 0);
  const byGroup = {
    data: sum(files.filter((f) => f.path.includes('/data/'))),
    engine: sum(files.filter((f) => f.path.startsWith('engine/') && !f.path.includes('/data/'))),
  };
  byGroup.screens = sum(files) - byGroup.data - byGroup.engine;
  return { out, files, bytes: sum(files), byGroup };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const at = process.argv.indexOf('--out');
  const result = buildStatic(at >= 0 ? { out: process.argv[at + 1] } : {});
  const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
  console.log(`Demo build written to ${result.out}`);
  console.log(`${result.files.length} files, ${mb(result.bytes)} in all: weather tables ${mb(result.byGroup.data)}, engine ${mb(result.byGroup.engine)}, screens ${mb(result.byGroup.screens)}`);
}
