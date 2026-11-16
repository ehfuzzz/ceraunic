// The venue API in the page. It answers the same calls the screens make to the server (API.md), by running the
// venue engine here: same paths, same JSON in and out, same error codes and messages, state in memory (one reload
// and the sandbox starts again from the seed; `POST /api/reset` does the same without a reload).
//
// This file imports nothing. boot.js hands it the engine (`Venue`, `VenueError`) and the loader, so the same code
// runs in a page and in a Node test. The route table below mirrors server.js; test/static-demo.test.mjs plays one
// scripted session through both and compares every answer.
//
// The engine reads weather synchronously, a browser fetches asynchronously. So before a call runs, the places it
// names are fetched (the loader keeps each table after the first fetch); if the engine still asks for a table that is
// not there, the loader throws `needData`, the table is fetched and the call is asked again. `watchLoading(fn)` tells
// the page which places are being fetched, for a short "Loading weather for ..." line.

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
].map(([method, pattern, handler]) => ({ method, parts: pattern.split('/'), handler }));

const MAX_BODY_BYTES = 100000;
const MAX_RETRIES = 40;

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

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
    if (ok) return { handler: route.handler, params };
  }
  return null;
}

// options are passed to every Venue (a reset builds a fresh one from the same options).
export function createLocalApi({ Venue, VenueError, loader, options = {} }) {
  let venue = null;
  const stats = { calls: 0, loads: 0, retries: 0 };

  // Fetch the places list and the table list, then the first place's table (the engine reads it to learn where the
  // weather data ends), then build the venue.
  const ready = (async () => {
    await loader.init();
    const first = loader.readPlaces().find((c) => c?.id && loader.tableExists(c.id));
    if (first) await loader.loadTable(first.id);
    venue = new Venue(options);
  })();

  // The place ids a request names (a place id or code in the query, the body, or a bundle's legs).
  function placesOf(query, body) {
    const refs = [query.place, body.place, ...(Array.isArray(body.legs) ? body.legs.map((l) => l?.place) : [])];
    const ids = new Set();
    for (const ref of refs) {
      if (typeof ref !== 'string') continue;
      const id = venue.catalogue.place(ref)?.id;
      if (id) ids.add(id);
    }
    return [...ids];
  }

  async function load(ids) {
    const before = stats.loads;
    try {
      await Promise.all(ids.map((id) => loader.loadTable(id)));
    } catch (error) {
      throw new HttpError(503, 'unavailable', error.message);
    }
    stats.loads = before + ids.length;
  }

  // -> { status, body }, the way the server answers. `target` is a path with its query, like /api/markets?family=rain.
  async function request(method, target, payload) {
    stats.calls++;
    try {
      await ready;
      const url = new URL(target, 'http://venue.local');
      if (!url.pathname.startsWith('/api/')) throw new VenueError('not_found', 'There is no such page.');
      if (method === 'POST' && url.pathname === '/api/reset') {
        venue = new Venue(options);
        return { status: 200, body: { ok: true, simDate: venue.simDate } };
      }
      const route = matchRoute(method, url.pathname);
      if (!route) throw new VenueError('not_found', `There is no ${method} ${url.pathname}.`);
      let body = {};
      if (method === 'POST') {
        const text = payload === undefined ? '' : JSON.stringify(payload);
        if (text.length > MAX_BODY_BYTES) throw new VenueError('bad_request', 'The request body is too large.');
        body = text === '' ? {} : JSON.parse(text);
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new VenueError('bad_request', 'The request body must be a JSON object.');
      }
      const query = Object.fromEntries(url.searchParams);
      await load(placesOf(query, body));
      for (let attempt = 0; ; attempt++) {
        try {
          return { status: 200, body: JSON.parse(JSON.stringify(route.handler(venue, route.params, query, body))) };
        } catch (error) {
          const need = error?.needData;
          if (!need || attempt >= MAX_RETRIES) throw error;
          stats.retries++;
          if (need.what === 'table') await load([need.id]);
          else await ready;
        }
      }
    } catch (error) {
      if (error instanceof HttpError) return { status: error.status, body: { error: error.code, message: error.message } };
      if (error instanceof VenueError) return { status: error.status, body: { error: error.code, message: error.message } };
      if (error instanceof URIError) return { status: 400, body: { error: 'bad_request', message: 'The address is not valid.' } };
      console.error(error);
      return { status: 500, body: { error: 'internal', message: 'The venue hit an unexpected problem.' } };
    }
  }

  return { ready, request, stats, watchLoading: (fn) => loader.watch(fn), get venue() { return venue; } };
}
