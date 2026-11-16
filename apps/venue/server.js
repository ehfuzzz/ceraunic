// Ceraunic venue server. Plain node:http, JSON API from API.md, static files from public/. Listens on 127.0.0.1 only.
// Run: node server.js [--port 8790] [--mode replay|live] [--public] [--state <file>] [--cache <folder>] [--makers <file>] [--chain anvil [--chain-rpc URL]]
//   --mode replay (the default): test dollars, a simulated clock over past weather, all state in memory (API.md version 3).
//   --mode live: the testnet of API.md version 4. Real UTC dates, test accounts with tokens, any point on the NASA
//     POWER grid, contracts that settle when the real reading is published. State is kept in --state (default
//     var/live-state.json) and weather records in --cache (default var/cache/power); both survive a restart.
//   --public (with --mode live only): the testnet behind a tunnel for anyone with the link (API.md version 4.1).
//     Limits per visitor, the maker desk and vault deposits closed, strict headers, a request log, fewer state writes.
//   --chain anvil also mirrors the venue's money on a local test chain (chain/bridge.mjs; needs Foundry). Replay only.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Venue } from './src/venue.js';
import { VenueError, fail, liveText } from './src/util.js';
import { PUBLIC, PUBLIC_HEADERS, ROBOTS_TXT, MAKER_DESK_CLOSED, DEPOSITS_CLOSED, Visitors, visitorAddress, logLine } from './src/live/public.js';
import { authorizeMaker } from './src/live/outside-makers.js';

const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
const DEFAULT_PORT = 8790;
const MAX_BODY_BYTES = 100000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const PLACEHOLDER = '<!doctype html><meta charset="utf-8"><title>Ceraunic venue prototype</title><p>Prototype, test money, simulated. The screens are not built yet; the API is under <a href="/api/state">/api/state</a>.</p>';

// Live mode only. `who` names the account a call acts for ('*': any test account); the caller must hold its token.
// `needs` lists the places a call names, so their weather records are loaded before the engine runs.
const legNeeds = (body) => (Array.isArray(body.legs) ? body.legs : [body]).filter((leg) => leg && typeof leg === 'object').map((leg) => ({ place: leg.place, market: leg.market, window: leg.window }));
const viewNeeds = (market, q) => [{ place: q.place, market, window: q.window || (q.hours !== undefined ? { start: q.start, hours: Number(q.hours) } : q.start !== undefined ? { start: q.start, days: Number(q.days) } : null) }];
// A buy-back is priced like a sale: the position's contract needs its forecast run loaded first (method G-1.0).
const closeNeeds = (venue, id) => {
  const contract = venue.positions.get(id)?.contract;
  if (!contract) return [];
  return [{ place: contract.placeId, market: contract.reading.id, window: { code: contract.window.code } }];
};
const LIVE_RULES = {
  'GET /api/markets/:id': { needs: (p, q) => viewNeeds(p.id, q) },
  'GET /api/markets/:id/price': { needs: (p, q) => viewNeeds(p.id, q) },
  'GET /api/risk': { needs: (p, q) => viewNeeds(q.market, q) },
  'POST /api/rfq': { who: (v, p, body) => body.account, needs: (p, q, body) => legNeeds(body) },
  'POST /api/rfq/:requestId/accept': { who: (v, p) => v.requests.get(p.requestId)?.account ?? '*' },
  'POST /api/positions/:id/close': { who: (v, p, body) => body.account, needs: (p, q, body, v) => closeNeeds(v, p.id) },
  'POST /api/interest': { who: (v, p, body) => body.account, needs: (p, q, body) => legNeeds(body) },
  'POST /api/interest/:id/cancel': { who: (v, p, body) => body.account },
  'GET /api/accounts/:account': { who: (v, p) => p.account },
  'POST /api/faucet': { who: (v, p, body) => body.account },
  'POST /api/vault/deposit': { who: (v, p, body) => body.account },
  'POST /api/vault/withdraw': { who: (v, p, body) => body.account },
  'POST /api/maker/quote': { who: () => '*' },
  'POST /api/maker/:maker/topup': { who: () => '*' },
};

// [method, path pattern, handler(venue, path params, query, body)]
const ROUTES = [
  ['GET', '/api/state', (v) => v.state()],
  ['GET', '/api/meta', (v) => v.meta()],
  ['GET', '/api/markets', (v, p, query) => v.markets(query)],
  ['GET', '/api/markets/:id', (v, p, query) => v.marketDetail(p.id, query)],
  ['GET', '/api/markets/:id/price', (v, p, query) => v.price(p.id, query)],
  ['POST', '/api/rfq', (v, p, q, body) => v.rfq(body)],
  ['GET', '/api/rfq/:requestId', (v, p) => v.getRfq(p.requestId)],
  ['POST', '/api/rfq/:requestId/accept', (v, p, q, body) => v.accept(p.requestId, body)],
  ['POST', '/api/positions/:id/close', (v, p, q, body) => v.closePosition(p.id, body)],
  ['POST', '/api/interest', (v, p, q, body) => v.postInterest(body)],
  ['GET', '/api/interest', (v, p, query) => v.listInterest(query)],
  ['POST', '/api/interest/:id/cancel', (v, p, q, body) => v.cancelInterest(p.id, body)],
  ['GET', '/api/accounts/:account', (v, p) => v.account(p.account)],
  ['POST', '/api/faucet', (v, p, q, body) => v.faucet(body)],
  ['GET', '/api/vault', (v) => v.vaultView()],
  ['POST', '/api/vault/deposit', (v, p, q, body) => v.deposit(body)],
  ['POST', '/api/vault/withdraw', (v, p, q, body) => v.withdraw(body)],
  ['GET', '/api/maker/requests', (v, p, query) => v.makerRequests(query)],
  ['POST', '/api/maker/quote', (v, p, q, body) => v.makerQuote(body)],
  ['GET', '/api/makers', (v) => v.makerList()],
  ['GET', '/api/maker/:maker', (v, p) => v.makerView(p.maker)],
  ['POST', '/api/maker/:maker/topup', (v, p, q, body) => v.topup(p.maker, body)],
  ['GET', '/api/default-fund', (v) => v.defaultFundView()],
  ['GET', '/api/activity', (v, p, query) => v.activity(query)],
  ['POST', '/api/clock/advance', (v, p, q, body) => v.advance(body)],
  // API version 4. In replay mode these answer not_found (the engine says so), as a version 3 server would.
  ['GET', '/api/places/resolve', (v, p, query) => v.resolve(query)],
  ['GET', '/api/risk', (v, p, query) => (v.live ? v.risk(query) : fail('not_found', 'There is no GET /api/risk in replay mode.'))],
].map(([method, pattern, handler]) => ({ method, pattern, parts: pattern.split('/'), handler, rule: LIVE_RULES[`${method} ${pattern}`] ?? {} }));

function matchRoute(method, pathname) {
  const parts = pathname.split('/');
  for (const route of ROUTES) {
    if (route.method !== method || route.parts.length !== parts.length) continue;
    const params = {};
    const ok = route.parts.every((part, i) => {
      if (!part.startsWith(':')) return part === parts[i];
      params[part.slice(1)] = decodeURIComponent(parts[i]);
      return parts[i] !== '';
    });
    if (ok) return { handler: route.handler, rule: route.rule, params };
  }
  return null;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) fail('bad_request', 'The request body is too large.');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // fall through to the error below
  }
  return fail('bad_request', 'The request body must be a JSON object.');
}

function sendJson(res, status, payload) {
  const text = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text), 'cache-control': 'no-store' });
  res.end(text);
}

async function sendStatic(res, pathname) {
  const relative = normalize(decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const file = join(PUBLIC_DIR, relative);
  if (!file.startsWith(PUBLIC_DIR) || relative.includes(`..${sep}`)) return sendJson(res, 404, { error: 'not_found', message: 'There is no such page.' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': data.length, 'cache-control': 'no-store' });
    return res.end(data);
  } catch {
    if (pathname === '/') {
      res.writeHead(200, { 'content-type': TYPES['.html'] });
      return res.end(PLACEHOLDER);
    }
    return sendJson(res, 404, { error: 'not_found', message: 'There is no such page.' });
  }
}

const CHAIN_OFF = { mode: 'off', chainId: null, contracts: null, txs: [], inSync: null };

// options are passed to the Venue (now, seed, publicDeposits, data, forecast, makers). Reset builds a fresh venue from the same options.
// options.chain: a started ChainBridge (chain/bridge.mjs). It hears every venue event and answers GET /api/chain.
// options.live: a started LiveVenue (src/live/live.js). The server then runs the live testnet of API.md version 4:
// the venue is the LiveVenue's, every call first brings it up to the real date, account-changing calls need a
// token, new grid cells are loaded before the engine is asked, and the state file is written after every change.
// options.public (live only): true, or an object laid over PUBLIC (src/live/public.js) to change its numbers, plus
// `log` (where request lines go; left out: stdout) and `peerAddress(req)` (tests: stand in for the socket's peer).
export function createServer({ chain = null, live = null, public: publicMode = false, ...options } = {}) {
  if (live && chain) throw new Error('The chain bridge works with replay mode only.');
  if (publicMode && !live) throw new Error('Public mode works with live mode only.');
  if (live) return createLiveServer(live, publicMode ? publicConfig(publicMode) : null);
  const makeVenue = () => {
    if (!chain) return new Venue(options);
    const made = new Venue({ ...options, onEvent: (entry, from) => chain.onEvent(entry, from) });
    chain.attach(made);
    return made;
  };
  let venue = makeVenue();
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') fail('not_found', 'There is no such page.');
        return await sendStatic(res, url.pathname);
      }
      if (req.method === 'POST' && url.pathname === '/api/reset') {
        venue = makeVenue();
        return sendJson(res, 200, { ok: true, simDate: venue.simDate });
      }
      if (req.method === 'GET' && url.pathname === '/api/chain') return sendJson(res, 200, chain ? await chain.status() : CHAIN_OFF);
      const route = matchRoute(req.method, url.pathname) ?? fail('not_found', `There is no ${req.method} ${url.pathname}.`);
      const body = req.method === 'POST' ? await readBody(req) : {};
      return sendJson(res, 200, route.handler(venue, route.params, Object.fromEntries(url.searchParams), body));
    } catch (error) {
      if (error instanceof VenueError) return sendJson(res, error.status, { error: error.code, message: error.message });
      if (error instanceof URIError) return sendJson(res, 400, { error: 'bad_request', message: 'The address is not valid.' });
      console.error(error);
      return sendJson(res, 500, { error: 'internal', message: 'The server hit an unexpected problem.' });
    }
  });
  return server;
}

const publicConfig = (given) => {
  const over = given === true ? {} : given;
  return { ...PUBLIC, log: console.log, peerAddress: null, ...over, limits: { ...PUBLIC.limits, ...over.limits } };
};

// pub: null (local live mode, as before), or the public-mode config.
function createLiveServer(live, pub) {
  const { venue } = live;
  const startedAt = Date.now();
  const visitors = pub ? new Visitors({ config: pub, now: live.now }) : null;
  if (pub) {
    venue.publicMode = true;
    live.saveEveryMs = pub.saveEveryMs;
    live.dailyCopies = pub.dailyCopies;
  }
  const server = http.createServer(async (req, res) => {
    const began = Date.now();
    let visitor = null;
    try {
      if (pub) for (const [name, value] of Object.entries(PUBLIC_HEADERS)) res.setHeader(name, value);
      const url = new URL(req.url, 'http://127.0.0.1');
      if (req.method === 'GET' && url.pathname === '/healthz') {
        return sendJson(res, 200, { ok: true, mode: 'live', public: Boolean(pub), ...live.health(), uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) });
      }
      if (pub && (req.method === 'GET' || req.method === 'HEAD') && url.pathname === '/robots.txt') {
        res.writeHead(200, { 'content-type': TYPES['.txt'], 'content-length': Buffer.byteLength(ROBOTS_TXT), 'cache-control': 'no-store' });
        return res.end(req.method === 'HEAD' ? undefined : ROBOTS_TXT);
      }
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') fail('not_found', 'There is no such page.');
        return await sendStatic(res, url.pathname);
      }
      if (pub) {
        visitor = visitors.idOf(visitorAddress(req, pub.peerAddress ? pub.peerAddress(req) : req.socket.remoteAddress));
        res.on('finish', () => pub.log(logLine({ at: began, visitor, method: req.method, url, status: res.statusCode, ms: Date.now() - began })));
        visitors.take(visitor, 'calls');
      }
      if (req.method === 'GET' && url.pathname === '/api/chain') return sendJson(res, 200, CHAIN_OFF);
      try {
        live.tick();
        if (req.method === 'POST' && url.pathname === '/api/reset') fail('not_allowed', 'The live testnet cannot be reset from the page.');
        if (req.method === 'POST' && url.pathname === '/api/session') {
          await readBody(req);
          if (pub) visitors.take(visitor, 'sessions');
          return sendJson(res, 200, live.openSession());
        }
        if (pub && req.method === 'POST') {
          // Every call that acts as a maker or changes one. Reads (GET) stay open.
          // The one exception: an outside maker's own quote, with its own key (checked below, after the body is read).
          const keyedQuote = url.pathname === '/api/maker/quote' && /^Maker\s/.test(String(req.headers.authorization ?? ''));
          if (!keyedQuote && (url.pathname.startsWith('/api/maker/') || url.pathname.startsWith('/api/makers'))) fail('not_allowed', MAKER_DESK_CLOSED);
          if (url.pathname === '/api/vault/deposit') fail('not_allowed', DEPOSITS_CLOSED);
        }
        const route = matchRoute(req.method, url.pathname) ?? fail('not_found', `There is no ${req.method} ${url.pathname}.`);
        const query = Object.fromEntries(url.searchParams);
        const body = req.method === 'POST' ? await readBody(req) : {};
        // A quote for an outside maker (one with a key) needs that maker's key, in every live mode; public mode
        // lets no other maker quote at all (above).
        if (req.method === 'POST' && url.pathname === '/api/maker/quote' && (pub || venue.makers.get(String(body.maker ?? ''))?.keyHash)) authorizeMaker(venue, req.headers.authorization, body.maker);
        else if (route.rule.who) live.authorize(req.headers.authorization, route.rule.who(venue, route.params, body));
        if (route.rule.needs) {
          await live.prepare(route.rule.needs(route.params, query, body, venue), pub ? { onNewCell: () => visitors.take(visitor, 'newCells') } : {});
          live.tick(); // loading may have taken a while
        }
        return sendJson(res, 200, route.handler(venue, route.params, query, body));
      } finally {
        live.save();
      }
    } catch (error) {
      if (error instanceof VenueError) {
        if (error.retryAfter) res.setHeader('retry-after', String(error.retryAfter));
        return sendJson(res, error.status, { error: error.code, message: liveText(error.message) });
      }
      if (error instanceof URIError) return sendJson(res, 400, { error: 'bad_request', message: 'The address is not valid.' });
      console.error(error);
      return sendJson(res, 500, { error: 'internal', message: 'The server hit an unexpected problem.' });
    }
  });
  server.on('close', () => live.stop());
  return server;
}

const argOf = (argv, flag) => (argv.indexOf(flag) >= 0 ? argv[argv.indexOf(flag) + 1] : null);

// Where live mode keeps what it fetched. With --cache <folder> everything goes under that folder (the host lets the
// service write nowhere else): past weather in it, forecast runs in <folder>/geos. Without it, under var/cache.
export const liveDirs = (argv, root) => {
  const cache = argOf(argv, '--cache');
  return cache ? { power: cache, geos: join(cache, 'geos') } : { power: join(root, 'cache', 'power'), geos: join(root, 'cache', 'geos') };
};

// --mode live [--state file] [--cache folder] -> a started LiveVenue with its timer running, or null in replay mode.
async function liveFromArgs(argv) {
  const mode = argOf(argv, '--mode') ?? 'replay';
  if (mode !== 'live' && mode !== 'replay') throw new Error('--mode takes replay or live');
  if (mode === 'replay') return null;
  const { LiveVenue } = await import('./src/live/live.js');
  const { PowerSource } = await import('./src/live/power.js');
  const root = fileURLToPath(new URL('./var/', import.meta.url));
  const log = (text) => console.log(`${new Date().toISOString()} ${text}`);
  const dirs = liveDirs(argv, root);
  const source = new PowerSource({ dir: dirs.power, log });
  // Method G-1.0: GEOS FP forecast runs (cached under dirs.geos) and the fitted models. No models file: no forecast.
  const { GeosSource } = await import('./src/live/geos.js');
  const modelsFile = fileURLToPath(new URL('./data/world-forecast/models.json', import.meta.url));
  let forecastModels = null;
  try {
    forecastModels = JSON.parse(await readFile(modelsFile, 'utf8'));
  } catch (error) {
    log(`no forecast models (${error.code ?? error.message}): close-in contracts are priced from past weather`);
  }
  const forecastSource = forecastModels ? new GeosSource({ dir: dirs.geos, log }) : null;
  // --makers <file>: the outside makers let in to quote by API (src/live/outside-makers.js). A missing file: none.
  const { readMakerFile } = await import('./src/live/outside-makers.js');
  const makersFile = argOf(argv, '--makers');
  const outsideMakers = readMakerFile(makersFile);
  if (makersFile && !outsideMakers.length) log(`no outside makers in ${makersFile}`);
  const live = await LiveVenue.start({ source, forecastSource, forecastModels, outsideMakers, statePath: argOf(argv, '--state') ?? join(root, 'live-state.json'), log });
  live.startTimer();
  return live;
}

function portFromArgs(argv) {
  const at = argv.indexOf('--port');
  const port = at >= 0 ? Number(argv[at + 1]) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('--port needs a number from 0 to 65535');
  return port;
}

// --chain anvil [--chain-rpc URL] -> a started bridge, or null when the flag is absent.
async function chainFromArgs(argv) {
  const at = argv.indexOf('--chain');
  if (at < 0) return null;
  if (argv[at + 1] !== 'anvil') throw new Error('--chain takes one value: anvil (a local test chain)');
  const rpcAt = argv.indexOf('--chain-rpc');
  const { ChainBridge } = await import('./chain/bridge.mjs');
  return ChainBridge.start({ rpcUrl: rpcAt >= 0 ? argv[rpcAt + 1] : null, log: console.log });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const port = portFromArgs(argv);
  const isPublic = argv.includes('--public');
  if (isPublic && argOf(argv, '--mode') !== 'live') throw new Error('--public works with --mode live only');
  const live = await liveFromArgs(argv);
  const chain = await chainFromArgs(argv);
  const server = createServer({ chain, live, public: isPublic });
  server.listen(port, '127.0.0.1', () => {
    if (live) console.log(`Ceraunic testnet${isPublic ? ', public mode' : ''} (test tokens, real dates, date ${live.venue.simDate} UTC) on http://127.0.0.1:${port}; state in ${live.statePath}`);
    else console.log(`Ceraunic venue prototype (test dollars, simulated clock) on http://127.0.0.1:${port}${chain ? `, mirrored on a local test chain at ${chain.rpcUrl}` : ''}`);
  });
  if (chain || live) {
    const stop = () => {
      live?.stop(); // the state file first, whatever happens to the connections
      server.closeAllConnections?.();
      server.close(() => (chain ? chain.stop() : Promise.resolve()).then(() => process.exit(0)));
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
}
