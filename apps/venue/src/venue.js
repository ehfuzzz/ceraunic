// The venue: simulated clock, RFQ flow, bundles, matching, custody ledgers, makers' margin, activity log.
// All state is in memory. Contract with the screens: API.md version 3 and its 3.1 addendum (hours).
//
// Words: a market is one reading. A contract is a market plus a place, a line and a window (a preset or custom
// dates); it is made the first time it is quoted and closes for sale when its window starts. Positions, settlement,
// vault netting and limits are keyed by contract.
//
// Ledgers (whole cents). Their sum changes only by the faucet and by maker top-ups:
//   wallets        one per account, outside the venue in spirit: takers hold no venue balance
//   escrow         one per open position: the price its holder paid
//   vault.cash     CLP
//   makers         each outside maker's collateral, plus a scripted maker's own balance
//   defaultFund    paid in by approved makers; pays after a maker's collateral and before the vault
//   treasury       the company's share of fees
//   partners       one per partner code
//
// Trade rule: on accept the taker's wallet pays price + fee. The price goes to the position's escrow, the fee is
// split, and whoever stands behind the position locks the payout: the vault (full payout per contract, net of the
// opposite side), an ordinary maker (payout less the escrowed price), an approved maker (its `required` collateral
// over its whole book), or, in a match, the other taker's escrow.

import { READINGS, LIVE_READINGS, FAMILIES, HOURLY_MAX_DAYS, readingView, windowStat, meetsLine, onGrid } from './readings.js';
import { Catalogue, TIER_TEXT, TIER_A_LEAD_DAYS, WINDOW_KINDS, CUSTOM_MAX_DAYS, MAX_WINDOW_HOURS, LIVE_GRACE_DAYS, LIVE_HARD_STOP_DAYS, loadData, presetWindows, windowFromSpec, hourSpan, follows } from './catalogue.js';
import { FEE, METHOD, H1_METHOD, PRICE_MIN, PRICE_MAX, housePrice, cutTable, idxOf } from './pricing.js';
import { H2_METHOD, HH2_METHOD } from './chance-v2.js';
import { HH_METHOD, HH_SHIFT_DAYS, HH_INDEPENDENT_DAYS, HOUR_MS, cutHourly, hourlyStat, hourIdx } from './hourly.js';
import { Vault, VAULT_CAP_CENTS, LOCKUP_DAYS, LIMITS, TAKER_LIMITS } from './vault.js';
import { seedMakers, scriptedQuotes, requiredCollateral, bookMove, DEFAULT_FUND_FEE_CENTS } from './makers.js';
import { settleDue } from './settle.js';
import { defaultForecast } from './forecast-hook.js';
import { addDays, diffDays, msToIso, toCents, toDollars, fmt, costOf, fail, liveText, VenueError } from './util.js';
import { cellOf, cellFromId, coordsFrom, cellView, pointName } from './cells.js';
import { riskOf } from './risk.js';

export const SEED_DATE = '2025-11-10';
export const FAUCET_CENTS = 1000000; // 10,000 test dollars, once per simulated day
export const VAULT_SEED_CENTS = 25000000; // 250,000 from the foundation
export const INVESTOR_SEED_CENTS = 10000000; // investor-1 starts with 100,000 in its wallet
export const APPROVED_DEPOSITORS = ['foundation', 'investor-1'];
export const PARTNER_FEE_SHARE = 0.3;
export const BUNDLE_MIN_LEGS = 2;
export const BUNDLE_MAX_LEGS = 60;
export const STRIP_MIN_LEGS = 4;
// Method G-1.0 (live): a contract inside the forecast's reach whose forecast could not be had is not sold.
const FORECAST_MISSING_TEXT = (key) => `A weather forecast for ${key} is not available right now, and its window starts inside the forecast's reach, so the house will not price it from past weather alone. Try again in a few minutes.`;
const FORECAST_MISSING_REASON = 'No price: the window starts inside the weather forecast\'s reach and the forecast for this place is not available right now, so the house does not sell it from past weather alone. Try again in a few minutes.';
const FORECAST_LOADING_TEXT = (key) => `The weather forecast for ${key} is loading now (this usually takes under a minute), and its window starts inside the forecast's reach, so the house will not price it from past weather alone. Ask again in a few seconds.`;
const FORECAST_LOADING_REASON = 'No price yet: the weather forecast for this place is loading now, which usually takes under a minute. Ask again in a few seconds.';
const FORECAST_SOURCE_NAMES = { GEOS: 'NASA GEOS FP', NBE: 'NWS national blend', MEX: 'NWS extended guidance' };
const QUOTE_LIFE_NEAR_MS = 120000; // window starts within 14 days, a forecast price, or an hourly (method HH) price
const QUOTE_LIFE_FAR_MS = 600000;
const INDICATIVE_SIZE_CENTS = 10000;
const MAX_SIZE_CENTS = 1000000000;
const MIN_QUOTE_CENTS = 100; // nobody quotes less than a dollar of payout
const MAX_EVENTS = 20000;
const LIVE_MAX_EVENTS = 3000; // live state is written to a file after every change, so the log is kept short
const LIVE_HISTORY_PER_ACCOUNT = 50;
const REQUEST_KEEP_MS = 3600000; // live: a dead request is forgotten an hour after it expired
export const NETWORK = { name: 'Ceraunic testnet', token: 'tUSDC' };
export const SNAPSHOT_VERSION = 1;
const MAX_MATCH_QUOTES = 5;
const HOUSE_NAME = 'House (CLP vault)';
const MATCH_NAME = 'Matched interest';
const CONTRACT_LIMIT_SHARE = LIMITS.find((l) => l.key === 'contract').share;
const PLACE_READING_SHARE = LIMITS.find((l) => l.key === 'placeReading').share;
const READING_SHARE = LIMITS.find((l) => l.key === 'reading').share;
// The house's past-weather methods. The default is pricing.METHOD (H-2.0, with HH-2.0 on hourly tables); the
// `houseMethod` option takes either daily name and brings its hourly partner with it.
export const HOUSE_METHODS = { [H1_METHOD]: { daily: H1_METHOD, hourly: HH_METHOD, v2: false }, [H2_METHOD]: { daily: H2_METHOD, hourly: HH2_METHOD, v2: true } };
export const DEFAULT_HOUSE_METHOD = `${METHOD.id}-${METHOD.version}`;

const isName = (x) => typeof x === 'string' && /^[\w.@-]{1,64}$/.test(x);
const sum = (values) => {
  let total = 0;
  for (const v of values) total += v;
  return total;
};
const round = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp + 0;
const other = (side) => (side === 'yes' ? 'no' : 'yes');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Mark the legs that sit in a strip: 4 or more legs with the same place, reading, line and side on consecutive
// preset windows of one kind (four seasons in a row are a year; four six-hour blocks in a row are a day).
function markStrips(legs) {
  const groups = new Map();
  for (const leg of legs) {
    if (!leg.window.preset) continue;
    const key = `${leg.place.id}|${leg.market.id}|${leg.line}|${leg.side}|${leg.window.kind}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(leg);
  }
  for (const group of groups.values()) {
    const at = (w) => `${w.start}T${String(w.startHour ?? 0).padStart(2, '0')}`;
    group.sort((a, b) => (at(a.window) < at(b.window) ? -1 : 1));
    let run = [];
    const flush = () => {
      if (run.length >= STRIP_MIN_LEGS) for (const leg of run) leg.strip = true;
    };
    for (const leg of group) {
      if (run.length && !follows(run[run.length - 1].window, leg.window)) {
        flush();
        run = [];
      }
      run.push(leg);
    }
    flush();
  }
}

export class Venue {
  // data: { cities, tables, hourly } (hourly: has(id) and get(id) for hourly station tables; left out, the venue's hourly folder). now: wall clock in ms, used only for quote life. seed: drives the scripted makers.
  // publicDeposits: false keeps vault deposits to the approved list (owner's rule: company and investors first).
  // forecast: { forecastChance, forecastPlaces } to price from; left out, src/forecast.js is used when it exists.
  // makers: a maker seed list in place of makers.MAKER_SEED.
  // houseMethod: 'H-2.0' (the default: H-2.0 and HH-2.0) or 'H-1.0' (H-1.0 and HH-1.0), the house's past-weather method.
  // onEvent: called with (log entry, venue) right after every event is logged, e.g. by the chain bridge (chain/). It
  // must not change the venue.
  // mode: 'replay' (the default: a simulated clock over past weather, API.md version 3) or 'live' (API.md version 4:
  // the date is the real UTC date read from `now`, places are grid cells, `data` is { cities, tables, hourly } with
  // cell tables by cell id, and nothing moves the clock but time; call tick() before a request and on a timer).
  // takerLimits: numbers to use in place of vault.TAKER_LIMITS (any of its fields), the house cover one account may hold.
  constructor({ data, now = Date.now, seed = 'ceraunic-venue', simDate = SEED_DATE, publicDeposits = false, forecast, makers, houseMethod = DEFAULT_HOUSE_METHOD, onEvent = null, mode = 'replay', takerLimits = {} } = {}) {
    if (!HOUSE_METHODS[houseMethod]) throw new Error(`Unknown house method ${houseMethod}; use ${Object.keys(HOUSE_METHODS).join(' or ')}.`);
    if (mode !== 'replay' && mode !== 'live') throw new Error(`Unknown mode ${mode}; use replay or live.`);
    this.mode = mode;
    this.live = mode === 'live';
    if (this.live && !data) throw new Error('Live mode needs its data handed in: { cities, tables, hourly } with cell tables.');
    this.houseMethod = HOUSE_METHODS[houseMethod];
    this.takerLimits = { ...TAKER_LIMITS, ...takerLimits };
    this.now = now;
    this.onEvent = onEvent;
    this.seed = seed;
    this.simDate = this.live ? msToIso(now()) : simDate;
    this.publicDeposits = publicDeposits;
    this.approvedDepositors = [...APPROVED_DEPOSITORS];
    this.catalogue = new Catalogue({ ...(data ?? loadData()), live: this.live, readings: this.live ? LIVE_READINGS : READINGS });
    this.readings = this.catalogue.readings;
    this.dataEnd = this.catalogue.dataEnd;
    // Live: the forecast method is off unless one is handed in. Its inputs are not cleared for commercial use and
    // there is no live feed of them, so close-in contracts are priced from past weather (tier B).
    this.forecast = this.live ? forecast ?? null : forecast === undefined ? defaultForecast() : forecast;
    this.sessions = new Map(); // live: token hash -> account (the server makes and checks tokens)
    this.dataVersion = 0; // live: goes up when a cell table gains days
    this.settleMark = null;
    this.dirty = false; // set by every event; the live server saves the state when it is set
    this.publicMode = false; // set by the live server started with --public: the maker desk and vault deposits are closed
    this.basisCache = new Map(); // contract key -> pricing basis, for one simulated day
    this.basisDay = simDate;

    this.wallets = new Map([['investor-1', INVESTOR_SEED_CENTS]]);
    this.faucetDay = new Map(); // account -> simDate of its last faucet
    this.faucetTotal = 0;
    this.topupTotal = 0;
    this.treasury = 0;
    this.partners = new Map();
    this.defaultFund = { balance: 0, paidIn: [], uses: [] };
    this.makers = seedMakers(makers);
    for (const maker of this.makers.values()) {
      if (!maker.approved) continue;
      const pay = Math.min(maker.collateral, DEFAULT_FUND_FEE_CENTS);
      maker.collateral -= pay;
      maker.defaultFundPaid = pay;
      this.defaultFund.balance += pay;
      this.defaultFund.paidIn.push({ maker: maker.id, amount: pay });
    }
    this.vault = new Vault({
      describe: (key) => this.infoOf(this.contracts.get(key)),
      chanceOf: (key) => this.basis(this.contracts.get(key)).chance,
    });
    this.vault.deposit('foundation', VAULT_SEED_CENTS);
    this.vault.snapshot(this.simDate);
    this.seedTotal = VAULT_SEED_CENTS + INVESTOR_SEED_CENTS + this.defaultFund.balance
      + sum([...this.makers.values()].map((m) => m.collateral + m.balance));

    this.contracts = new Map(); // key -> contract
    this.unsettled = []; // contracts whose window has not been settled yet
    this.positions = new Map();
    this.houseCover = new Map(); // account -> Set of its open positions the house vault wrote (taker limits)
    this.requests = new Map();
    this.quotes = new Map();
    this.interests = new Map(); // id -> resting interest
    this.events = [];
    this.accountHistory = new Map();
    this.seq = { event: 0, request: 0, quote: 0, position: 0, interest: 0, bundle: 0 };
    this.stats = { requests: 0, quotes: 0, trades: 0, filled: 0, premium: 0, payouts: 0, fees: 0, matched: 0 };
  }

  // Swap the forecast method in or out (tests, and a later job that builds src/forecast.js).
  setForecast(forecast) {
    this.forecast = forecast ?? null;
    this.basisCache.clear();
  }

  // ---------- small internals ----------

  wallet(account) {
    return this.wallets.get(account) ?? 0;
  }

  credit(account, cents) {
    this.wallets.set(account, this.wallet(account) + cents);
  }

  // One log line. Every event carries one plain sentence. Events naming an account (data.account, or data.accounts
  // for a match) also go to that account's history.
  event(type, text, data = {}) {
    const entry = { seq: ++this.seq.event, simDate: this.simDate, at: this.now(), type, text: this.live ? liveText(text) : text, data };
    this.events.push(entry);
    this.dirty = true;
    if (this.events.length > (this.live ? LIVE_MAX_EVENTS : MAX_EVENTS)) this.events.shift();
    for (const account of data.accounts ?? (data.account ? [data.account] : [])) {
      if (!this.accountHistory.has(account)) this.accountHistory.set(account, []);
      const history = this.accountHistory.get(account);
      history.push(entry);
      if (this.live && history.length > LIVE_HISTORY_PER_ACCOUNT) history.shift();
    }
    if (this.onEvent) this.onEvent(entry, this);
    return entry;
  }

  market(id) {
    return this.catalogue.get(id) ?? fail('not_found', `There is no market ${id}.`);
  }

  placeOf(ref) {
    if (this.live) return this.resolvePlace(ref, 'bad_request').place;
    return this.catalogue.place(ref) ?? fail('bad_request', `There is no listed place "${ref}". Pick one from the place list.`);
  }

  // Live: what a place reference means. `ref` is a named place (id or code), coordinates ("40.71,-74.01") or a cell
  // id ("c:40.5,-73.75"). -> { cell, named, at } without touching any table; null when it is none of these.
  locate(ref) {
    const text = String(ref ?? '').trim();
    const named = this.catalogue.namedPlace(text);
    if (named) return { cell: named.cell, named, at: null };
    const at = cellFromId(text) ?? coordsFrom(text);
    return at ? { cell: cellOf(at.lat, at.lon), named: null, at } : null;
  }

  // Live: -> { place, view }. `place` is the grid cell's place, which contracts are keyed by; `view` is the Place
  // the caller named (a named place or a point). The cell's daily table must already be loaded (the server loads
  // it before the call, src/live/live.js); if it is not, the answer is data_unavailable.
  resolvePlace(ref, missing = 'bad_request') {
    const found = this.locate(ref) ?? fail(missing, `There is no listed place "${ref}". Pick one from the list, or send coordinates like 40.71,-74.01.`);
    const { cell, named, at } = found;
    if (!this.catalogue.tables.has(cell.id)) fail('data_unavailable', `The weather record for the grid cell at ${cell.lat}, ${cell.lon} is not loaded yet. Ask again in a moment.`);
    const place = this.catalogue.cellPlace(cell.id);
    return { place, view: named ? this.namedView(named) : this.pointView(cell, at) };
  }

  // A named place as a Place (API.md version 4). It is an alias of the cell it lies in.
  namedView(named) {
    return {
      id: named.id, code: named.code, kind: 'named', name: named.name, country: named.country, lat: named.lat, lon: named.lon, tz: named.tz,
      forecast: false, hourly: true, cell: cellView(named.cell), source: this.cellSource(named.cell),
    };
  }

  // A point as a Place: its id is its cell's. `at` is the point that was asked for (left out: the cell's centre).
  pointView(cell, at = null) {
    const alias = this.catalogue.named.find((n) => n.cell.id === cell.id);
    const exact = at && (at.lat !== cell.lat || at.lon !== cell.lon);
    return {
      id: cell.id, code: cell.id, kind: 'point', name: exact || !alias ? pointName(at?.lat ?? cell.lat, at?.lon ?? cell.lon) : alias.name, country: alias?.country ?? '',
      lat: at?.lat ?? cell.lat, lon: at?.lon ?? cell.lon, forecast: false, hourly: true, cell: cellView(cell), source: this.cellSource(cell),
    };
  }

  cellSource(cell) {
    return `NASA POWER daily data for the grid cell centred ${cell.lat}, ${cell.lon} (about 50 km wide; cleared for commercial use).`;
  }

  // GET /api/places/resolve?q= (live): a name fragment -> up to 8 named places; coordinates -> the point's Place.
  // Nothing is loaded here: the first quote in a new cell loads its record.
  resolve({ q } = {}) {
    if (!this.live) fail('not_found', 'There is no GET /api/places/resolve in replay mode. Pick a place from the list.');
    const text = String(q ?? '').trim();
    const at = cellFromId(text) ?? coordsFrom(text);
    if (at) return { places: [this.pointView(cellOf(at.lat, at.lon), at)] };
    if (/^[\s\d.,+-]+$/.test(text) && /\d/.test(text) && /[,\s]/.test(text)) fail('bad_request', 'Coordinates are a latitude and a longitude, like 40.71,-74.01.');
    const needle = text.toLowerCase();
    const rank = (n) => (n.name.toLowerCase().startsWith(needle) || n.code.toLowerCase() === needle ? 0 : 1);
    const hits = this.catalogue.named.filter((n) => !needle || `${n.name} ${n.country} ${n.code} ${n.id}`.toLowerCase().includes(needle));
    return { places: hits.map((n, i) => [rank(n), i, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8).map(([, , n]) => this.namedView(n)) };
  }

  // The presets on today's clock, by code.
  presets() {
    if (this.presetDay !== this.simDate) {
      this.presetDay = this.simDate;
      this.presetMap = new Map(presetWindows(this.simDate).map((w) => [w.code, w]));
    }
    return this.presetMap;
  }

  // The contract for a market, place, line and window. `create` registers it (a contract exists once it is
  // quoted); otherwise an unregistered stand-in is returned for indicative prices.
  contractFor(market, place, line, window, create = false) {
    const key = `${market.id}@${place.code}:${line}:${window.code}`;
    const existing = this.contracts.get(key);
    if (existing) return existing;
    const contract = { key, market, reading: market.reading, placeId: place.id, line, window, createdOn: this.simDate, result: null, positions: [], interests: [], trades: 0 };
    if (create) {
      this.contracts.set(key, contract);
      this.unsettled.push(contract);
    }
    return contract;
  }

  // open: for sale. closed: never quoted and its window has started or ends beyond the weather data.
  // running: quoted, window started, not settled yet. settled, void: judged.
  contractStatus(contract) {
    if (contract.result) return contract.result.void ? 'void' : 'settled';
    if (this.simDate < this.catalogue.saleCloseDate(contract.reading, contract.placeId, contract.window)) return contract.window.end > this.catalogue.lastDataDay(contract.reading, contract.placeId, contract.window) ? 'closed' : 'open';
    return this.contracts.has(contract.key) ? 'running' : 'closed';
  }

  // What a price needs to know about a contract today: the chance of YES, the method it came from, and the tier.
  // The forecast method wins when it covers the contract; such a contract stays in tier B. Cached for one clock day.
  basis(contract) {
    if (this.basisDay !== this.simDate || this.basisCache.size > 50000) {
      this.basisCache.clear();
      this.basisDay = this.simDate;
    }
    const cached = this.basisCache.get(contract.key);
    if (cached) return cached;
    const { reading, placeId, line, window } = contract;
    let basis;
    if (this.catalogue.refusal(reading, placeId, window)) {
      // No settlement source for this reading (or for it at this place), or a window the reading does not take.
      basis = { chance: null, years: 0, tier: 'C', method: null, disagree: null, forecast: false, hourly: false };
    } else {
      // Method HH (hourly station table: always tier B, never the forecast) or method H (daily table).
      const hourly = this.catalogue.usesHourly(reading, window);
      const tier = hourly ? 'B' : this.catalogue.tierOf(reading, window, this.simDate);
      const method = hourly ? this.houseMethod.hourly : this.houseMethod.daily;
      if (this.houseMethod.v2) {
        // H-2.0 / HH-2.0: the chance shown is the method's own; the envelope prices YES from high and NO from low.
        // The envelope is worked out the first time a price asks for it (marking a position needs the chance only).
        const { catalogue, simDate } = this;
        const v2 = catalogue.chanceV2(reading, placeId, line, window, simDate);
        let envelope;
        basis = {
          chance: v2 ? v2.chance : null, years: v2 ? v2.years : 0, tier, method, disagree: null, forecast: false, hourly,
          get envelope() {
            if (envelope === undefined) {
              const full = v2 && catalogue.basisV2(reading, placeId, line, window, simDate);
              envelope = full ? { high: full.high, low: full.low } : null;
            }
            return envelope;
          },
        };
      } else {
        const sample = this.catalogue.sample(reading, placeId, window, this.simDate);
        basis = { chance: this.catalogue.chance(reading, placeId, line, window, this.simDate), years: sample.years, envelope: null, tier, method, disagree: null, forecast: false, hourly };
      }
      // The forecast method wins when it covers the contract. It has no envelope, and its sample margin keeps the
      // H-1.0 sample's year count (its models were fitted with the H-1.0 chance as an input).
      const result = hourly ? null : this.forecastFor(contract);
      if (result) {
        const years = this.catalogue.sample(reading, placeId, window, this.simDate).years;
        basis = {
          chance: round(Math.max(0, Math.min(1, result.chance)), 4), years, envelope: null, tier: 'B', method: result.method ?? 'F-1.0', disagree: Math.max(0, Math.min(1, Number(result.disagree) || 0)), forecast: true, hourly: false, products: Array.isArray(result.sources) ? result.sources.length : 2, ownGap: result.gapFrom === 'past-weather',
          forecastRun: { runTime: result.runTime ?? null, coverage: result.coverage ?? null, sources: Array.isArray(result.sources) ? result.sources : [] },
        };
      } else if (!hourly && this.forecastRequired(contract)) {
        // The window starts inside the forecast's reach but there is no forecast price (the run could not be had).
        // The house does not sell it at the past-weather price; the chance stays for marking positions only.
        basis = { ...basis, tier: 'B', forecastMissing: true };
      }
    }
    this.basisCache.set(contract.key, basis);
    return basis;
  }

  // The forecast method's answer for a contract, or null when there is no method or it does not cover the contract.
  forecastFor(contract) {
    const { window, reading } = contract;
    if (!this.forecast || this.catalogue.usesHourly(reading, window)) return null;
    try {
      const result = this.forecast.forecastChance({ placeId: contract.placeId, readingId: reading.id, line: contract.line, start: window.start, days: window.days, simDate: this.simDate });
      return result && Number.isFinite(result.chance) ? result : null;
    } catch {
      return null;
    }
  }

  // What a price says about the forecast it read: { method, runTime, coverage, sources, sourceNames }, or null.
  forecastView(basis) {
    if (!basis?.forecastRun) return null;
    const { runTime, coverage, sources } = basis.forecastRun;
    return { method: basis.method, runTime, coverage, sources, sourceNames: sources.map((id) => FORECAST_SOURCE_NAMES[id] ?? id) };
  }

  // Must the house price this contract from the forecast (method G-1.0's `required`)? False without such a method.
  forecastRequired(contract) {
    const { window, reading } = contract;
    if (typeof this.forecast?.required !== 'function' || window.kind === 'hours') return false;
    try {
      return Boolean(this.forecast.required({ placeId: contract.placeId, readingId: reading.id, line: contract.line, start: window.start, days: window.days, simDate: this.simDate }));
    } catch {
      return true; // when in doubt, do not sell at the past-weather price
    }
  }

  // The refusal for a contract the house must price from a forecast it does not have.
  forecastMissingError(contract) {
    const loading = this.forecastLoading(contract);
    const error = new VenueError('data_unavailable', loading ? FORECAST_LOADING_TEXT(contract.key) : FORECAST_MISSING_TEXT(contract.key), 503);
    error.retryAfter = loading ? loading.retryAfter : 120;
    return error;
  }

  // Is the forecast this contract needs loading now (live mode)? -> { retryAfter } (seconds) or null.
  forecastLoading(contract) {
    try {
      const out = this.forecast?.loading?.(contract.placeId);
      return out && Number(out.retryAfter) > 0 ? { retryAfter: Math.round(out.retryAfter) } : null;
    } catch {
      return null;
    }
  }

  // What the vault's limits need to know about a contract.
  infoOf(contract) {
    const { reading } = contract;
    return { key: contract.key, place: contract.placeId, reading: reading.id, family: reading.family, bucket: contract.window.start.slice(0, 7), tier: this.basis(contract).tier };
  }

  // -1..1. Above 0 when the vault has already sold too much of `side` on this contract, place x reading and reading.
  lean(contract, side) {
    const value = Math.max(1, this.vault.value());
    const reading = contract.reading.id;
    const part = (keep, share) => this.vault.net(keep) / (value * share);
    const yesLean = 0.5 * part((i) => i.key === contract.key, CONTRACT_LIMIT_SHARE)
      + 0.3 * part((i) => i.place === contract.placeId && i.reading === reading, PLACE_READING_SHARE)
      + 0.2 * part((i) => i.reading === reading, READING_SHARE);
    const clamped = Math.max(-1, Math.min(1, yesLean));
    return side === 'yes' ? clamped : -clamped;
  }

  // Tier of one side of a contract: a tier A contract is tier B on a side its backtest did not hold (failedSides).
  sideTier(contract, side) {
    const { tier } = this.basis(contract);
    return tier === 'A' && contract.reading.failedSides?.includes(side) ? 'B' : tier;
  }

  // The house price for one side and size, or null when there is no chance to price from.
  housePricing(contract, side, sizeCents, { closing = false, strip = false } = {}) {
    const basis = this.basis(contract);
    if (basis.chance === null || basis.forecastMissing) return null;
    const { window } = contract;
    // Sample margin: method H counts its 21 days of shift each way against the window's days; method HH counts its
    // 15 days against the window's length, never under 3 days (hours a few days apart share one weather system).
    const sampling = basis.hourly
      ? { days: Math.max(HH_INDEPENDENT_DAYS, hourSpan(window).hours / 24), shiftDays: HH_SHIFT_DAYS }
      : { days: window.days };
    return {
      ...housePrice({
        chance: basis.chance, years: basis.years, side, sizeCents, closing, strip, disagree: basis.disagree, products: basis.products, ownGap: Boolean(basis.ownGap), method: basis.method, envelope: basis.envelope,
        ...sampling, leadDays: diffDays(window.start, this.simDate), tier: this.sideTier(contract, side),
        sizeRefCents: Math.floor(Math.max(0, this.vault.value()) * CONTRACT_LIMIT_SHARE),
        lean: this.lean(contract, side),
        maxSizeCents: closing ? sizeCents : this.vault.room(this.infoOf(contract), side),
      }),
      tier: this.sideTier(contract, side),
    };
  }

  // Fee split: 30% to the partner if the request carried a code, then half of the rest to the vault, half to treasury.
  splitFee(feeCents, partner) {
    const toPartner = partner ? Math.round(feeCents * PARTNER_FEE_SHARE) : 0;
    const toVault = Math.floor((feeCents - toPartner) / 2);
    return { partner: toPartner, vault: toVault, treasury: feeCents - toPartner - toVault };
  }

  // direction 1 pays a fee split out to its ledgers; -1 takes it back (a void refund).
  applyFee(split, partner, direction = 1) {
    if (partner) this.partners.set(partner, (this.partners.get(partner) ?? 0) + direction * split.partner);
    this.vault.cash += direction * split.vault;
    this.treasury += direction * split.treasury;
    this.stats.fees += direction * (split.partner + split.vault + split.treasury);
  }

  // Every ledger, summed. `expected` is the seed money plus everything the faucet and maker top-ups have added.
  ledgers() {
    let escrow = 0;
    for (const p of this.positions.values()) if (p.status === 'open') escrow += p.escrow;
    const parts = {
      wallets: sum(this.wallets.values()), escrow, vault: this.vault.cash,
      makers: sum([...this.makers.values()].map((m) => m.collateral + m.balance)), defaultFund: this.defaultFund.balance,
      treasury: this.treasury, partners: sum(this.partners.values()),
    };
    return { ...parts, total: sum(Object.values(parts)), expected: this.seedTotal + this.faucetTotal + this.topupTotal };
  }

  // Open interest and trade counts are kept per market, per place and per preset window as trades happen, so the
  // market list never scans positions.
  bump(contract, { openInterest = 0, trades = 0 }) {
    const { market } = contract;
    const add = (map, key) => {
      const row = map.get(key) ?? { openInterest: 0, trades: 0 };
      row.openInterest += openInterest;
      row.trades += trades;
      map.set(key, row);
    };
    add(market.byPlace, contract.placeId);
    if (contract.window.preset) add(market.windows, contract.window.code);
    market.trades += trades;
    contract.trades += trades;
  }

  // A position leaves the books (closed, settled, void): free what stood behind it.
  unbook(position) {
    this.houseCover.get(position.account)?.delete(position);
    if (position.maker === 'house') {
      this.vault.release(position.key, position.side, position.size, position.escrowPaid);
    } else if (position.maker !== 'match') {
      const maker = this.makers.get(position.maker);
      bookMove(maker, position.key, position.side, position.size, position.escrowPaid, -1);
      maker.locked -= position.makerLock;
    }
    this.bump(position.contract, { openInterest: -position.openInterest });
  }

  // ---------- views ----------

  placeView(placeId) {
    if (this.live) return this.pointView(this.catalogue.places.get(placeId).cell);
    const { id, code, name, country } = this.catalogue.places.get(placeId);
    return { id, code, name, country };
  }

  // One sentence naming the data source for a place.
  // `hourly`: the contract in view settles on the hourly station table.
  sourceText(placeId, hourly = false) {
    const table = this.catalogue.tables.get(placeId);
    const name = this.catalogue.places.get(placeId).name;
    if (this.live) {
      const { lat, lon } = this.catalogue.places.get(placeId);
      if (hourly) return `NASA POWER hourly data for the grid cell centred ${lat}, ${lon}: one model value per UTC hour for the whole cell (about 50 km wide), so it is smoother than a single station. Cleared for commercial use.`;
      return `NASA POWER daily data for the grid cell centred ${lat}, ${lon} (about 50 km wide; days are local solar days; cleared for commercial use). One source, one place.`;
    }
    if (hourly) {
      if (!this.catalogue.hourly.has(placeId)) return `No source: ${name} has no hourly station table.`;
      return `${this.hourlySourceName(placeId)}: one value per UTC hour, taken from the routine report nearest the top of the hour. Prototype only: the archive's terms are not cleared for commercial use.`;
    }
    if (table.dataLat === undefined) return `The daily weather table for ${name}. One source, one place.`;
    return `NASA POWER daily data for the grid cell at ${table.dataLat}, ${table.dataLon} (about 0.5 degrees wide, cleared for commercial use). One source, one place.`;
  }

  // The hourly station table of a place, named.
  hourlySourceName(placeId) {
    if (this.live) return `NASA POWER hourly data for ${this.catalogue.places.get(placeId).name}`;
    const station = this.catalogue.hourly.get(placeId)?.station;
    return `The hourly station table for ${this.catalogue.places.get(placeId).name}${station ? ` (station ${station}, airport weather reports from the Iowa Environmental Mesonet archive)` : ''}`;
  }

  // One sentence: what pays, where, when, on which data source.
  plainTerms(contract) {
    return this.live ? liveText(this.plainTermsText(contract)) : this.plainTermsText(contract);
  }

  plainTermsText(contract) {
    const { reading, window } = contract;
    const place = this.catalogue.places.get(contract.placeId).name;
    const when = window.kind === 'hours' ? `over ${window.label}` : window.days === 1 ? `on ${window.start}` : `between ${window.start} and ${window.end}`;
    if (!reading.fillable) return `${place}, ${when}: ${reading.plain} Not open: there is no settlement source yet.`;
    if (this.catalogue.usesHourly(reading, window)) {
      const refusal = this.catalogue.refusal(reading, contract.placeId, window);
      if (refusal) return `${place}, ${when}: ${reading.plain} Not open: ${refusal.message}`;
      const hourlyRule = (window.kind === 'hours' ? reading.hourly.rule ?? reading.rule : reading.rule);
      const source = this.hourlySourceName(contract.placeId);
      return `YES pays $1 per $1 of size if, in ${place} ${when}, ${hourlyRule.charAt(0).toLowerCase() + hourlyRule.slice(1)} (${contract.line} ${reading.unit}), judged hour by hour from ${this.live ? source : source.charAt(0).toLowerCase() + source.slice(1)}; NO pays if it does not.`;
    }
    const rule = reading.rule.charAt(0).toLowerCase() + reading.rule.slice(1);
    const source = this.catalogue.tables.get(contract.placeId).dataLat === undefined ? `the daily weather table for ${place}` : `NASA POWER daily data for ${place}`;
    return `YES pays $1 per $1 of size if, in ${place} ${when}, ${rule} (${contract.line} ${reading.unit}), judged from ${source}; NO pays if it does not.`;
  }

  // Resting interest per market and preset window.
  interestCounts() {
    const counts = new Map();
    for (const i of this.interests.values()) {
      const key = `${i.contract.market.id}|${i.contract.window.code}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      counts.set(i.contract.market.id, (counts.get(i.contract.market.id) ?? 0) + 1);
    }
    return counts;
  }

  marketView(market, interest = this.interestCounts()) {
    const { tier, reason } = this.catalogue.marketTier(market.reading);
    let openInterest = 0;
    let placesTraded = 0;
    for (const row of market.byPlace.values()) {
      openInterest += row.openInterest;
      if (row.trades > 0) placesTraded++;
    }
    const codes = new Set(market.windows.keys());
    for (const key of interest.keys()) if (key.startsWith(`${market.id}|`)) codes.add(key.slice(market.id.length + 1));
    const windows = [...codes].sort().map((code) => {
      const row = market.windows.get(code) ?? { openInterest: 0, trades: 0 };
      return { code, openInterest: toDollars(row.openInterest), trades: row.trades, interestCount: interest.get(`${market.id}|${code}`) ?? 0 };
    }).filter((w) => w.openInterest > 0 || w.trades > 0 || w.interestCount > 0);
    return {
      id: market.id, reading: this.readingOut(market.reading), tier, tierReason: reason, status: market.reading.fillable ? 'open' : 'listed',
      openInterest: toDollars(openInterest), trades: market.trades, requests: market.requests, placesTraded,
      interestCount: interest.get(market.id) ?? 0, windows,
    };
  }

  // A reading as the API shows it. Live: plus `settleLagDays`, how long after a window ends its last reading is normally published.
  readingOut(r) {
    return this.live ? { ...readingView(r), settleLagDays: this.catalogue.settleLagDays(r) } : readingView(r);
  }

  // Indicative price of one contract. Never firm: a price is firm only inside a quote.
  contractPrice(contract, place = this.placeView(contract.placeId)) {
    const basis = this.basis(contract);
    const status = this.contractStatus(contract);
    const open = status === 'open' && basis.chance !== null && !basis.forecastMissing;
    let bid = null;
    let ask = null;
    let vaultRoom = { yes: 0, no: 0 };
    if (open) {
      const yes = this.housePricing(contract, 'yes', INDICATIVE_SIZE_CENTS);
      const no = this.housePricing(contract, 'no', INDICATIVE_SIZE_CENTS);
      // Both sides or neither. Near 0 or 1 the far side's price would cross the 0.01 to 0.99 band, so the house does
      // not quote it; the indicative price for that side is then the band's edge (the price floor or ceiling).
      if (yes.quotable || no.quotable) {
        ask = yes.quotable ? yes.price : PRICE_MAX;
        bid = no.quotable ? round(1 - no.price, 3) : PRICE_MIN;
      }
      vaultRoom = { yes: toDollars(yes.maxSizeCents), no: toDollars(no.maxSizeCents) };
    }
    const loading = basis.forecastMissing ? this.forecastLoading(contract) : null;
    const tierReason = basis.forecast
      ? `Tier B: priced from the weather forecast (method ${basis.method}). No forecast price has yet held against the best-informed buyer, so the house adds a surcharge and a small limit.`
      : basis.forecastMissing
        ? loading ? FORECAST_LOADING_REASON : FORECAST_MISSING_REASON
        : basis.tier === 'C' && contract.reading.fillable
        ? `No fill: ${this.catalogue.refusal(contract.reading, contract.placeId, contract.window).message}`
        : this.catalogue.tier(contract.reading, contract.window, this.simDate).reason;
    const failed = basis.tier === 'A' ? (contract.reading.failedSides ?? []) : [];
    const sideNote = failed.length ? ` The ${failed.map((s) => s.toUpperCase()).join(' and ')} side is tier B: its price did not hold up in the walk-forward backtest, so the house adds a surcharge there.` : '';
    const result = contract.result && !contract.result.void ? { hit: contract.result.hit, value: contract.result.value, settledOn: contract.result.settledOn } : null;
    return {
      contractKey: contract.key, place, line: contract.line, unit: contract.reading.unit, window: contract.window,
      leadDays: diffDays(contract.window.start, this.simDate), status,
      chance: basis.chance, bid, ask, tier: basis.tier, sideTiers: { yes: this.sideTier(contract, 'yes'), no: this.sideTier(contract, 'no') }, tierReason: tierReason + sideNote, method: basis.method, plain: this.plainTerms(contract), vaultRoom,
      ...(basis.forecastRun ? { forecast: this.forecastView(basis) } : {}), ...(basis.forecastMissing ? { forecastMissing: true } : {}),
      ...(loading ? { forecastLoading: true, retryAfter: loading.retryAfter } : {}),
      result,
      ...(status === 'closed' && this.catalogue.localDayStarted(contract.reading, contract.placeId, contract.window, this.simDate) ? { closedMessage: this.catalogue.localDayStartedText(contract.window) } : {}),
    };
  }

  // The same calendar window in every past year that had fully ended before the clock.
  pastYears(contract) {
    const { reading, window } = contract;
    if (this.catalogue.refusal(reading, contract.placeId, window)) return [];
    const [winYear, month, day] = window.start.split('-').map(Number);
    const rows = [];
    if (this.catalogue.usesHourly(reading, window)) {
      const cut = cutHourly(this.catalogue.hourly.get(contract.placeId), this.simDate);
      const span = hourSpan(window);
      for (let year = new Date(cut.startMs).getUTCFullYear(); year <= winYear; year++) {
        const startIdx = Math.round((Date.UTC(year, month - 1, day, span.startHour) - cut.startMs) / HOUR_MS);
        if (startIdx < 0 || startIdx + span.hours > cut.n) continue;
        const value = hourlyStat(cut, reading.hourly, startIdx, span.hours);
        if (value !== null) rows.push({ year, value, hit: meetsLine(reading, value, contract.line) });
      }
      return rows;
    }
    const cut = cutTable(this.catalogue.tables.get(contract.placeId), this.simDate);
    for (let year = Number(cut.start.slice(0, 4)); year <= winYear; year++) {
      const startIdx = idxOf(cut, `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
      if (startIdx < 0 || startIdx + window.days > cut.n) continue;
      const value = windowStat(cut, reading, startIdx, window.days);
      if (value !== null) rows.push({ year, value, hit: meetsLine(reading, value, contract.line) });
    }
    return rows;
  }

  interestView(i) {
    return {
      id: i.id, account: i.account, contractKey: i.contract.key, market: i.contract.market.id, place: i.contract.placeId, line: i.contract.line,
      window: i.contract.window, side: i.side, size: toDollars(i.sizeCents), remaining: toDollars(i.remaining), limit: i.limitMilli / 1000, postedOn: i.postedOn,
    };
  }

  // The place and window a read was asked for: `place` (id or code; default the first place) and `window` (a code)
  // or `start` + `days` (default the first weekly preset). Past windows are fine here; they are only shown.
  // Hours: `start` like 2025-11-12T06 with `hours`.
  viewTarget({ place: placeRef, window, start, days, hours } = {}) {
    let place;
    let view;
    if (this.live) ({ place, view } = this.resolvePlace(placeRef || this.catalogue.named[0]?.id, 'not_found'));
    else {
      place = placeRef ? this.catalogue.place(placeRef) ?? fail('not_found', `There is no listed place "${placeRef}".`) : this.catalogue.places.values().next().value;
      view = this.placeView(place.id);
    }
    let win;
    if (window !== undefined && window !== '') win = windowFromSpec(String(window)) ?? fail('bad_request', `"${window}" is not a window code. Use a preset such as 2025W47, or start and days.`);
    else if (hours !== undefined) win = windowFromSpec({ start, hours: Number(hours) }) ?? fail('bad_request', `Hours need a start like 2025-11-12T06 (UTC) and 1 to ${MAX_WINDOW_HOURS} whole hours.`);
    else if (start !== undefined || days !== undefined) win = windowFromSpec({ start, days: Number(days) }) ?? fail('bad_request', `Custom dates need a start like 2026-01-15 and 1 to ${CUSTOM_MAX_DAYS} whole days.`);
    else win = [...this.presets().values()].find((w) => w.kind === 'week');
    return { place, view, window: win };
  }

  // A read of a market for a place and window: refuse a window the reading does not take (bad_request). A reading
  // or place with no settlement source is not refused here; it is shown as not fillable.
  viewCheck(reading, place, window) {
    const refusal = this.catalogue.refusal(reading, place.id, window);
    if (refusal?.code === 'bad_request') fail('bad_request', refusal.message);
  }

  marketDetail(id, query = {}) {
    const market = this.market(id);
    const { reading } = market;
    const { place, view, window } = this.viewTarget(query);
    this.viewCheck(reading, place, window);
    const priced = !this.catalogue.refusal(reading, place.id, window);
    return {
      ...this.marketView(market),
      place: view, window,
      lines: this.catalogue.suggestedLines(reading, place.id, window, this.simDate).map((line) => this.contractPrice(this.contractFor(market, place, line, window), view)),
      lineGrid: reading.fillable ? { min: reading.min, max: reading.max, step: reading.step, unit: reading.unit } : null,
      source: priced || (reading.fillable && !this.catalogue.usesHourly(reading, window)) ? this.sourceText(place.id, this.catalogue.usesHourly(reading, window)) : `No source yet${reading.fillable ? ` at ${place.name}` : ''}. This reading needs ${reading.missing ?? 'an hourly station table for this place'}.`,
      byPlace: [...market.byPlace].filter(([, row]) => row.openInterest > 0 || row.trades > 0)
        .map(([placeId, row]) => ({ place: this.placeView(placeId), openInterest: toDollars(row.openInterest), trades: row.trades })),
      interest: [...this.interests.values()].filter((i) => i.contract.market === market).map((i) => this.interestView(i)),
    };
  }

  // A line as a number on the reading's grid, or a bad_request.
  gridLine(reading, raw) {
    const line = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
    if (!onGrid(reading, line)) fail('bad_request', `A line for ${reading.label.toLowerCase()} runs from ${reading.min} to ${reading.max} ${reading.unit} in steps of ${reading.step}.`);
    return round(line, 3);
  }

  // Indicative price and past record for any line on the grid and any window. Asking does not make the contract.
  price(id, query = {}) {
    const market = this.market(id);
    const { place, view, window } = this.viewTarget(query);
    if (!market.reading.fillable) {
      const shown = Number.isFinite(Number(query.line)) && query.line !== '' && query.line !== undefined ? Number(query.line) : 0;
      return { ...this.contractPrice(this.contractFor(market, place, shown, window), view), history: [], hitYears: 0, totalYears: 0 };
    }
    this.viewCheck(market.reading, place, window);
    const contract = this.contractFor(market, place, this.gridLine(market.reading, query.line), window);
    const history = this.pastYears(contract);
    return { ...this.contractPrice(contract, view), history, hitYears: history.filter((r) => r.hit).length, totalYears: history.length };
  }

  // GET /api/risk (API.md version 4, item 4): the past record, the usual range, the chance by month and a replay of
  // buying this contract every past year at today's price. Asking does not make the contract.
  risk(query = {}) {
    return riskOf(this, query);
  }

  legView(leg) {
    const { contract } = leg;
    return { contractKey: contract.key, market: contract.market.id, place: contract.placeId, line: contract.line, window: contract.window, side: leg.side, size: toDollars(leg.sizeCents) };
  }

  quoteView(quote) {
    const request = this.requests.get(quote.requestId);
    const single = request.legs.length === 1;
    const legs = request.legs.map((leg, i) => {
      const size = single ? Math.min(leg.sizeCents, quote.maxSizeCents) : leg.sizeCents;
      const cost = single ? costOf(size, quote.legs[0].priceMilli) : quote.legs[i].cost;
      return { contractKey: leg.contract.key, side: leg.side, size, cost, priceMilli: quote.legs[i].priceMilli, strip: Boolean(leg.strip) };
    });
    return {
      quoteId: quote.id, requestId: quote.requestId, maker: quote.maker, makerName: quote.makerName,
      side: single ? request.legs[0].side : null, price: single ? quote.legs[0].priceMilli / 1000 : null,
      total: toDollars(sum(legs.map((l) => l.cost))), fee: toDollars(sum(legs.map((l) => Math.round(l.cost * FEE)))),
      maxSize: toDollars(single ? quote.maxSizeCents : sum(legs.map((l) => l.size))), validUntil: quote.validUntil, closing: quote.closing,
      legs: legs.map((l) => ({ contractKey: l.contractKey, side: l.side, size: toDollars(l.size), price: l.priceMilli / 1000, strip: l.strip })),
      strip: quote.strip, stripDiscount: toDollars(quote.stripDiscount),
      parts: quote.parts, method: quote.method, tier: quote.tier, matchedWith: quote.matchedWith,
      ...(quote.forecast ? { forecast: quote.forecast } : {}),
    };
  }

  // Best price first: lowest to open, highest to close. A tie goes to the earlier quote.
  sortedQuotes(request) {
    const direction = request.closing ? -1 : 1;
    return [...request.quotes].sort((a, b) => direction * (a.rank - b.rank) || a.seq - b.seq);
  }

  requestStatus(request) {
    if (request.status === 'open' && this.now() > request.expiresAt) return 'expired';
    return request.status;
  }

  positionView(p) {
    let value = p.payout ?? 0;
    // Live: the window has ended and the position waits for its reading to be published.
    const waiting = this.live && p.status === 'open' && p.contract.window.end < this.simDate;
    if (p.status === 'open') {
      const chance = this.basis(p.contract).chance ?? 0.5;
      value = Math.round(p.size * (p.side === 'yes' ? chance : 1 - chance));
    }
    if (waiting) {
      const expected = addDays(p.contract.window.end, this.catalogue.settleDelayDays(p.contract.reading, p.contract.window));
      return { ...this.positionFields(p), status: 'awaiting_data', settlesAfter: expected > this.simDate ? expected : this.simDate, value: null, payout: null, closedOn: null };
    }
    return { ...this.positionFields(p), status: p.status, value: toDollars(value), payout: p.payout === null ? null : toDollars(p.payout), closedOn: p.closedOn };
  }

  positionFields(p) {
    return {
      id: p.id, account: p.account, contractKey: p.key, market: p.contract.market.id, place: p.contract.placeId, line: p.contract.line,
      window: p.contract.window, side: p.side, size: toDollars(p.size), pricePaid: p.priceMilli / 1000, cost: toDollars(p.escrowPaid), feePaid: toDollars(p.fee),
      maker: p.maker, partner: p.partner, bundleId: p.bundleId, openedOn: p.openedOn,
    };
  }

  // ---------- read endpoints ----------

  state() {
    const READINGS = this.readings; // the list for this mode
    const fillable = READINGS.filter((r) => r.fillable).length;
    const presets = this.presets().size;
    // Fillable markets x the presets each one takes (hour blocks only for readings that take hours; hourly
    // velocity readings take day-based presets of up to 31 days).
    let marketWindows = 0;
    for (const r of READINGS) {
      if (!r.fillable) continue;
      for (const w of this.presets().values()) if (w.kind === 'hours' ? r.hours : !r.hourlyOnly || w.days <= HOURLY_MAX_DAYS) marketWindows++;
    }
    const counts = {
      markets: READINGS.length, fillable, velocity: READINGS.filter((r) => r.fillable && r.velocity).length, presets,
      marketWindows, places: this.live ? this.catalogue.named.length : this.catalogue.places.size, contractsTraded: 0, contractsOpen: 0,
    };
    for (const contract of this.contracts.values()) {
      if (contract.trades > 0) counts.contractsTraded++;
      if (contract.positions.some((p) => p.status === 'open')) counts.contractsOpen++;
    }
    const s = this.stats;
    return {
      mode: this.mode, ...(this.live ? { today: this.simDate, network: NETWORK } : { simDate: this.simDate, dataEnd: this.dataEnd }), counts,
      stats: {
        requests: s.requests, quotes: s.quotes, trades: s.trades, fillRate: s.requests ? s.filled / s.requests : 0,
        premium: toDollars(s.premium), payouts: toDollars(s.payouts), fees: toDollars(s.fees), matched: toDollars(s.matched),
        vaultReturnPct: this.vault.performance().returnPct,
      },
      ledgers: Object.fromEntries(Object.entries(this.ledgers()).map(([k, v]) => [k, toDollars(v)])),
    };
  }

  meta() {
    let covered = [];
    try {
      covered = this.forecast?.forecastPlaces?.() ?? [];
    } catch {
      covered = [];
    }
    const forecastPlaces = new Set(covered);
    return {
      ...(this.live ? { network: NETWORK } : {}),
      places: this.live ? this.catalogue.named.map((n) => this.namedView(n)) // live: named places only; any point is a place too
        : [...this.catalogue.places.values()].map((p) => ({ ...p, forecast: forecastPlaces.has(p.id) })), // each carries `hourly`
      readings: this.readings.map((r) => (r.fillable ? { ...this.readingOut(r), min: r.min, max: r.max, step: r.step } : this.readingOut(r))),
      presets: [...this.presets().values()],
      windowKinds: WINDOW_KINDS,
      families: FAMILIES,
      tiers: TIER_TEXT,
      makers: [...this.makers.values()].map((m) => ({ id: m.id, name: m.name, approved: m.approved })),
      // What the screens may offer. All of it is refused by the server too when false.
      features: { makerDesk: !this.publicMode, vaultDeposits: !this.publicMode, reset: !this.live && !this.publicMode },
      takerLimits: { nearDatedPerPlace: toDollars(this.takerLimits.nearDatedPerPlaceCents), total: toDollars(this.takerLimits.totalCents), nearDatedDays: this.takerLimits.nearDatedDays },
    };
  }

  // Filters: family, measure, velocity (true, false), tier, status, q (text in the id or label).
  // Sort: id, openInterest, trades; left out, the listing order. A few dozen rows, so no paging.
  markets({ family, measure, velocity, tier, status, q, sort, dir } = {}) {
    const text = q ? String(q).toLowerCase() : null;
    if (sort !== undefined && !['id', 'openInterest', 'trades'].includes(sort)) fail('bad_request', 'Sort by id, openInterest or trades.');
    if (dir !== undefined && dir !== 'asc' && dir !== 'desc') fail('bad_request', 'Direction is asc or desc.');
    if (velocity !== undefined && !['true', 'false', true, false].includes(velocity)) fail('bad_request', 'Velocity is true or false.');
    const interest = this.interestCounts();
    const rows = [];
    for (const m of this.catalogue.markets.values()) {
      const r = m.reading;
      if (family && family !== r.family) continue;
      if (measure && measure !== r.measure) continue;
      if (velocity !== undefined && String(velocity) !== String(r.velocity)) continue;
      if (text && !`${m.id} ${r.label} ${r.family}`.toLowerCase().includes(text)) continue;
      const view = this.marketView(m, interest);
      if (tier && tier !== view.tier) continue;
      if (status && status !== view.status) continue;
      rows.push(view);
    }
    if (sort === 'id') rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    else if (sort) rows.sort((a, b) => a[sort] - b[sort]);
    if (dir === 'desc') rows.reverse();
    return { total: rows.length, markets: rows };
  }

  account(account) {
    if (!isName(account)) fail('bad_request', 'An account name is 1 to 64 letters, digits, dots, dashes or underscores.');
    const positions = [...this.positions.values()].filter((p) => p.account === account);
    const shares = this.vault.sharesOf(account);
    return {
      account, wallet: toDollars(this.wallet(account)),
      positions: positions.map((p) => this.positionView(p)),
      events: [...(this.accountHistory.get(account) ?? [])].reverse().map((e) => ({ simDate: e.simDate, type: e.type, text: e.text })),
      interest: [...this.interests.values()].filter((i) => i.account === account).map((i) => this.interestView(i)),
      vault: {
        shares, value: toDollars(Math.round(shares * this.vault.sharePrice() * 100)),
        pending: this.vault.pending.filter((p) => p.account === account).map(({ id, ...rest }) => ({ requestId: id, ...rest })),
        mayDeposit: this.mayDeposit(account),
      },
      totals: {
        paid: toDollars(sum(positions.map((p) => p.escrowPaid + p.fee))),
        received: toDollars(sum(positions.map((p) => p.payout ?? 0))),
      },
      takerLimits: this.takerLimitsView(account),
    };
  }

  // What the account has used against its house-cover limits: the total, and each place where it holds near-dated cover.
  takerLimitsView(account) {
    const use = this.takerUse(account);
    const { nearDatedPerPlaceCents, totalCents } = this.takerLimits;
    return {
      total: { used: toDollars(use.total), limit: toDollars(totalCents) },
      nearDated: [...use.near].map(([place, used]) => ({ place, used: toDollars(used), limit: toDollars(nearDatedPerPlaceCents) })),
    };
  }

  // ---------- limits per taker (API.md version 4.3) ----------

  nearDated(contract) {
    return diffDays(contract.window.start, this.simDate) < this.takerLimits.nearDatedDays;
  }

  // Open house cover an account holds: { total, near: Map(place id -> payout in near-dated windows) }, whole cents.
  takerUse(account) {
    const near = new Map();
    let total = 0;
    for (const p of this.houseCover.get(account) ?? []) {
      total += p.size;
      if (this.nearDated(p.contract)) near.set(p.contract.placeId, (near.get(p.contract.placeId) ?? 0) + p.size);
    }
    return { total, near };
  }

  // Most house payout the account may still take on one contract.
  takerRoom(account, contract) {
    const use = this.takerUse(account);
    let room = this.takerLimits.totalCents - use.total;
    if (this.nearDated(contract)) room = Math.min(room, this.takerLimits.nearDatedPerPlaceCents - (use.near.get(contract.placeId) ?? 0));
    return Math.max(0, room);
  }

  // The limit that `adds` ([{ contract, size }], taken together) would cross, or null. -> { near: bool, room }
  takerBlock(account, adds) {
    const use = this.takerUse(account);
    const near = new Map();
    for (const { contract, size } of adds) {
      if (this.nearDated(contract)) near.set(contract.placeId, (near.get(contract.placeId) ?? 0) + size);
    }
    for (const [place, size] of near) {
      const room = Math.max(0, this.takerLimits.nearDatedPerPlaceCents - (use.near.get(place) ?? 0));
      if (size > room) return { near: true, room };
    }
    const room = Math.max(0, this.takerLimits.totalCents - use.total);
    if (sum(adds.map((a) => a.size)) > room) return { near: false, room };
    return null;
  }

  // The plain sentence a screen shows when a taker limit stops the house.
  takerReason({ near, room }) {
    const days = this.takerLimits.nearDatedDays;
    const cap = near ? this.takerLimits.nearDatedPerPlaceCents : this.takerLimits.totalCents;
    const where = near ? `at this place that starts within ${days} days` : 'in all';
    const head = room < MIN_QUOTE_CENTS
      ? `This account has reached its limit for house cover ${where} (${fmt(cap)}).`
      : `This account has room for only ${fmt(room)} more of house cover ${where} (limit ${fmt(cap)}).`;
    const tail = near ? ' Other makers may still quote, and dates further out are not affected.' : ' Other makers may still quote, and the room comes back as its house positions settle or are closed early.';
    return head + tail;
  }

  // The house does not quote a request: log why (event `limit`) and keep the sentence for the request's answer.
  houseRefused(request, text, data = {}) {
    request.houseReason = this.live ? liveText(text) : text;
    this.event('limit', text, { requestId: request.id, ...data });
  }

  vaultView() {
    const v = this.vault;
    const rows = (groupOf, labelOf) => v.exposureBy(groupOf).map((r) => ({ key: r.key, label: labelOf(r.key), locked: toDollars(r.locked) }));
    const holders = [...v.holders].filter(([, shares]) => shares > 0);
    const monthLabel = (key) => new Date(`${key}-01T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return {
      value: toDollars(v.value()), sharePrice: v.sharePrice(), shares: v.totalShares, cash: toDollars(v.cash),
      locked: toDollars(v.locked()), free: toDollars(v.free()), cap: toDollars(VAULT_CAP_CENTS), lockupDays: LOCKUP_DAYS,
      ...v.performance(),
      publicDeposits: this.publicDeposits, approvedDepositors: [...this.approvedDepositors], depositors: holders.length,
      history: v.history.map((p) => ({ simDate: p.simDate, value: toDollars(p.value), sharePrice: p.sharePrice })),
      limits: v.limitsReport().map((l) => ({ ...l, used: toDollars(l.used), limit: toDollars(l.limit) })),
      exposure: {
        byReading: rows((i) => i.reading, (key) => this.catalogue.get(key).reading.label),
        byPlace: rows((i) => i.place, (key) => this.catalogue.places.get(key).name),
        byWindow: rows((i) => i.bucket, monthLabel),
        byTier: rows((i) => i.tier, (key) => `Tier ${key}`),
      },
      holdings: [...v.holdings].map(([key, h]) => ({
        contractKey: key, yesSold: toDollars(h.yes), noSold: toDollars(h.no), locked: toDollars(Math.max(h.yes, h.no)), value: toDollars(-v.owed(key)),
      })),
      depositorList: holders.map(([account, shares]) => ({ account, shares, pendingShares: v.pendingSharesOf(account) })),
      pending: v.pending.map(({ id, ...rest }) => ({ requestId: id, ...rest })),
    };
  }

  // Newest first. `total` counts every event that passes the type filter.
  activity({ limit = 100, offset = 0, type } = {}) {
    const count = Math.max(1, Math.min(1000, Math.floor(Number(limit)) || 100));
    const from = Math.max(0, Math.floor(Number(offset)) || 0);
    const events = [];
    let total = 0;
    for (let i = this.events.length - 1; i >= 0; i--) {
      if (type && this.events[i].type !== type) continue;
      if (total >= from && events.length < count) events.push(this.events[i]);
      total++;
    }
    return { total, events };
  }

  defaultFundView() {
    const money = (rows) => rows.map((r) => ({ ...r, amount: toDollars(r.amount) }));
    return { balance: toDollars(this.defaultFund.balance), paidIn: money(this.defaultFund.paidIn), uses: money(this.defaultFund.uses) };
  }

  // ---------- faucet ----------

  faucet({ account } = {}) {
    if (!isName(account)) fail('bad_request', 'Name the account that gets the test dollars.');
    if (this.faucetDay.get(account) === this.simDate) fail('locked', `The faucet pays once per simulated day. ${account} already used it on ${this.simDate}.`, this.live ? 429 : undefined);
    this.faucetDay.set(account, this.simDate);
    this.credit(account, FAUCET_CENTS);
    this.faucetTotal += FAUCET_CENTS;
    this.event('faucet', `${account} took ${fmt(FAUCET_CENTS)} test dollars from the faucet.`, { account, amount: toDollars(FAUCET_CENTS) });
    return { wallet: toDollars(this.wallet(account)) };
  }

  // ---------- RFQ ----------

  // One leg of a request or an interest, checked: a fillable market, a listed place, a line on the grid, and a
  // window (a preset, custom dates or hours) that the reading takes at that place, starts after today and ends
  // inside the weather data.
  parseLeg(raw) {
    if (!raw || typeof raw !== 'object') fail('bad_request', 'Each leg names a market, a place, a line, a window, a side and a size.');
    const market = this.market(raw.market);
    if (!market.reading.fillable) fail('no_fill_tier', `${market.id} is tier C: it has no settlement source yet, so nobody can quote or fill it.`);
    const { place, view: placeView } = this.live ? this.resolvePlace(raw.place) : { place: this.placeOf(raw.place), view: null };
    const line = this.gridLine(market.reading, raw.line);
    const window = windowFromSpec(raw.window) ?? fail('bad_request', `Timing is a preset, { "code": "2025W47" }, custom dates, { "start": "2026-01-15", "days": 10 }, of 1 to ${CUSTOM_MAX_DAYS} days, or hours, { "start": "2025-11-12T06", "hours": 6 } (UTC), of 1 to ${MAX_WINDOW_HOURS} hours.`);
    const refusal = this.catalogue.refusal(market.reading, place.id, window);
    if (refusal) fail(refusal.code, refusal.message);
    if (window.start <= this.simDate) fail('closed_for_sale', `${window.label} is closed for sale: it started on ${window.start} and today is ${this.simDate}.`);
    if (this.catalogue.saleCloseDate(market.reading, place.id, window) <= this.simDate) fail('closed_for_sale', `${this.catalogue.localDayStartedText(window)} East of Greenwich the local day begins before 00:00 UTC, so a day-based window closes one UTC day before it starts.`);
    const lastData = this.catalogue.lastDataDay(market.reading, place.id, window);
    if (window.end > lastData) fail('closed_for_sale', `${window.label} ends after ${lastData}, the last day in the weather tables, so it could never settle here.`);
    if (raw.side !== 'yes' && raw.side !== 'no') fail('bad_request', 'Side must be "yes" or "no".');
    const sizeCents = toCents(Number(raw.size));
    if (!Number.isFinite(sizeCents) || sizeCents < MIN_QUOTE_CENTS || sizeCents > MAX_SIZE_CENTS) fail('bad_request', 'Size is dollars of payout: at least 1 and at most 10,000,000.');
    return { market, place, placeView, line, window, side: raw.side, sizeCents, strip: false };
  }

  newRequest({ account, legs, partner, closing, positionId = null }) {
    const near = legs.some((leg) => diffDays(leg.contract.window.start, this.simDate) < TIER_A_LEAD_DAYS || this.basis(leg.contract).forecast || this.basis(leg.contract).hourly);
    const life = near ? QUOTE_LIFE_NEAR_MS : QUOTE_LIFE_FAR_MS;
    const createdAt = this.now();
    const request = {
      id: `R${++this.seq.request}`, account, legs, partner, closing, positionId,
      createdAt, expiresAt: createdAt + life, life, status: 'open', quotes: [],
    };
    this.requests.set(request.id, request);
    this.stats.requests++;
    if (!closing) for (const leg of legs) leg.contract.market.requests++;
    return request;
  }

  // legs: [{ priceMilli, cost }] in the request's leg order; cost is for the full requested size of that leg.
  addQuote(request, { maker, makerName, legs, maxSizeCents = null, parts = [], method = null, tier = null, strip = false, stripDiscount = 0, matchedWith = null, forecast = null }) {
    const single = request.legs.length === 1;
    const quote = {
      id: `Q${++this.seq.quote}`, seq: this.seq.quote, requestId: request.id, maker, makerName, legs, maxSizeCents,
      rank: single ? legs[0].priceMilli : sum(legs.map((l) => l.cost)),
      validUntil: request.expiresAt, parts, closing: request.closing, method, tier, strip, stripDiscount, matchedWith, used: false, forecast,
    };
    request.quotes.push(quote);
    this.quotes.set(quote.id, quote);
    this.stats.quotes++;
    if (this.makers.get(maker)?.keyHash) this.stats.outsideQuotes = (this.stats.outsideQuotes ?? 0) + 1; // an outside maker's quote
    const text = single
      ? `${makerName} ${request.closing ? 'bid' : 'quoted'} ${legs[0].priceMilli / 1000} per $1 for ${request.legs[0].side.toUpperCase()} on ${request.legs[0].contract.key}, up to ${fmt(maxSizeCents)}.`
      : `${makerName} quoted ${fmt(quote.rank)} for the whole bundle of ${request.legs.length} legs, all or nothing.`;
    this.event('quote', text, { requestId: request.id, quoteId: quote.id, maker, contractKey: single ? request.legs[0].contract.key : null, price: single ? legs[0].priceMilli / 1000 : null, total: single ? null : toDollars(quote.rank) });
    return quote;
  }

  requestView(request) {
    return {
      requestId: request.id, status: this.requestStatus(request), closing: request.closing,
      ...(this.live ? { place: request.legs[0].placeView ?? this.placeView(request.legs[0].contract.placeId) } : {}),
      legs: request.legs.map((leg) => this.legView(leg)),
      quotes: this.sortedQuotes(request).map((q) => this.quoteView(q)),
      ...(request.houseReason ? { houseReason: request.houseReason } : {}),
      expiresIn: Math.max(0, Math.round((request.expiresAt - this.now()) / 1000)),
    };
  }

  // Resting interest a taker of `side` could trade against, best price for the taker first, then oldest.
  crossable(contract, side, account) {
    return contract.interests.filter((i) => i.side !== side && i.account !== account)
      .sort((a, b) => b.limitMilli - a.limitMilli || a.seq - b.seq);
  }

  // A request for quotes: one leg, or a bundle of 2 to 60 legs quoted all or nothing.
  // The house answers at once, then the scripted outside makers, then (one leg only) resting opposite interest.
  rfq(body = {}) {
    const { account, partner } = body;
    if (!isName(account)) fail('bad_request', 'Name the account asking for the quote.');
    if (partner !== undefined && partner !== null && !isName(partner)) fail('bad_request', 'A partner code is 1 to 64 letters, digits, dots, dashes or underscores.');
    const rawLegs = Array.isArray(body.legs) ? body.legs : [body];
    if (Array.isArray(body.legs) && (rawLegs.length < 1 || rawLegs.length > BUNDLE_MAX_LEGS)) fail('bad_request', `A bundle has ${BUNDLE_MIN_LEGS} to ${BUNDLE_MAX_LEGS} legs.`);
    const legs = rawLegs.map((raw) => this.parseLeg(raw));
    const single = legs.length === 1;
    const keys = new Set(legs.map((leg) => `${leg.market.id}@${leg.place.code}:${leg.line}:${leg.window.code}`));
    if (keys.size !== legs.length) fail('bad_request', 'A bundle names each contract once.');

    // Everything is checked before the first contract is made, so a refused request leaves nothing behind.
    for (const leg of legs) {
      const contract = this.contractFor(leg.market, leg.place, leg.line, leg.window);
      if (this.basis(contract).forecastMissing) throw this.forecastMissingError(contract);
      const chance = this.basis(contract).chance;
      if (chance === null && !(single && this.crossable(contract, leg.side, account).length)) fail('bad_request', `There is too little past weather to price ${contract.key}.`);
      leg.fair = chance === null ? null : leg.side === 'yes' ? chance : round(1 - chance, 4);
    }
    if (!single) markStrips(legs);
    for (const leg of legs) leg.contract = this.contractFor(leg.market, leg.place, leg.line, leg.window, true);

    const request = this.newRequest({ account, legs, partner: partner ?? null, closing: false });
    const text = single
      ? `${account} asked for a quote: ${legs[0].side.toUpperCase()} on ${legs[0].contract.key}, ${fmt(legs[0].sizeCents)} of payout.`
      : `${account} asked for one quote on a bundle of ${legs.length} legs, ${fmt(sum(legs.map((l) => l.sizeCents)))} of payout in all${legs.some((l) => l.strip) ? ', with a strip in it' : ''}.`;
    this.event('request', text, { requestId: request.id, account, contractKey: single ? legs[0].contract.key : null, legs: legs.length, partner: request.partner });

    if (single) this.quoteSingle(request);
    else this.quoteBundle(request);
    return this.requestView(request);
  }

  quoteSingle(request) {
    const [leg] = request.legs;
    const { contract } = leg;
    const house = this.housePricing(contract, leg.side, leg.sizeCents);
    if (house) {
      const takerRoom = this.takerRoom(request.account, contract);
      if (house.maxSizeCents < MIN_QUOTE_CENTS) {
        this.houseRefused(request, `The house did not quote ${contract.key}: a vault limit for it is full.`, { contractKey: contract.key });
      } else if (house.quotable && takerRoom < MIN_QUOTE_CENTS) {
        const near = this.nearDated(contract) && this.takerLimits.nearDatedPerPlaceCents - (this.takerUse(request.account).near.get(contract.placeId) ?? 0) < MIN_QUOTE_CENTS;
        this.houseRefused(request, this.takerReason({ near, room: takerRoom }), { contractKey: contract.key, account: request.account });
      } else if (house.quotable) {
        this.addQuote(request, { maker: 'house', makerName: HOUSE_NAME, legs: [{ priceMilli: house.priceMilli, cost: costOf(leg.sizeCents, house.priceMilli) }], maxSizeCents: Math.min(house.maxSizeCents, takerRoom), parts: house.parts, method: house.method, tier: house.tier, forecast: this.forecastView(this.basis(contract)) });
      }
      const scripted = scriptedQuotes({ makers: this.makers, seed: this.seed, requestId: request.id, legs: [{ family: contract.reading.family, fair: leg.fair, sizeCents: leg.sizeCents }], sizeFor: (m, priceMilli) => this.makerMaxSize(m, leg, priceMilli, m.maxSize) });
      for (const q of scripted) {
        this.addQuote(request, { maker: q.maker.id, makerName: q.maker.name, legs: [{ priceMilli: q.prices[0], cost: costOf(leg.sizeCents, q.prices[0]) }], maxSizeCents: q.maxSizeCents, tier: house.tier });
      }
    }
    // Resting interest on the other side: offered at 1 - its limit, from maker "match".
    for (const interest of this.crossable(contract, leg.side, request.account).slice(0, MAX_MATCH_QUOTES)) {
      const priceMilli = 1000 - interest.limitMilli;
      this.addQuote(request, { maker: 'match', makerName: MATCH_NAME, legs: [{ priceMilli, cost: costOf(leg.sizeCents, priceMilli) }], maxSizeCents: interest.remaining, tier: this.sideTier(contract, leg.side), matchedWith: interest.id });
    }
  }

  quoteBundle(request) {
    const { legs } = request;
    const tier = legs.some((leg) => this.sideTier(leg.contract, leg.side) === 'B') ? 'B' : 'A';
    const priced = legs.map((leg) => this.housePricing(leg.contract, leg.side, leg.sizeCents, { strip: leg.strip }));
    if (priced.every((p) => p.quotable)) {
      const adds = legs.map((leg) => ({ info: this.infoOf(leg.contract), side: leg.side, size: leg.sizeCents }));
      const takerBlock = this.takerBlock(request.account, legs.map((leg) => ({ contract: leg.contract, size: leg.sizeCents })));
      if (!this.vault.fits(adds)) {
        this.houseRefused(request, `The house did not quote the bundle in request ${request.id}: its legs together would cross a vault limit.`);
      } else if (takerBlock) {
        this.houseRefused(request, this.takerReason(takerBlock), { account: request.account });
      } else {
        // What the strip legs would have cost at the full base and sample margin, less what they cost now.
        let stripDiscount = 0;
        legs.forEach((leg, i) => {
          if (!leg.strip) return;
          const full = this.housePricing(leg.contract, leg.side, leg.sizeCents);
          stripDiscount += costOf(leg.sizeCents, full.priceMilli) - costOf(leg.sizeCents, priced[i].priceMilli);
        });
        // Parts per $1 of payout, averaged over the legs by size.
        const totalSize = sum(legs.map((l) => l.sizeCents));
        const parts = priced[0].parts.map((part, k) => ({ name: part.name, label: part.label, value: round(sum(priced.map((p, i) => p.parts[k].value * legs[i].sizeCents)) / totalSize, 4) }));
        this.addQuote(request, {
          maker: 'house', makerName: HOUSE_NAME, legs: priced.map((p, i) => ({ priceMilli: p.priceMilli, cost: costOf(legs[i].sizeCents, p.priceMilli) })),
          parts, method: [...new Set(priced.map((p) => p.method))].join('+'), tier, strip: legs.some((l) => l.strip), stripDiscount,
        });
      }
    }
    const scripted = scriptedQuotes({ makers: this.makers, seed: this.seed, requestId: request.id, legs: legs.map((leg) => ({ family: leg.contract.reading.family, fair: leg.fair, sizeCents: leg.sizeCents })),
      canTakeAll: (m, prices) => this.makerCanTake(m, legs.map((leg, i) => ({ leg, size: leg.sizeCents, cost: costOf(leg.sizeCents, prices[i]) }))),
    });
    for (const q of scripted) {
      this.addQuote(request, { maker: q.maker.id, makerName: q.maker.name, legs: q.prices.map((priceMilli, i) => ({ priceMilli, cost: costOf(legs[i].sizeCents, priceMilli) })), tier, strip: legs.some((l) => l.strip) });
    }
  }

  getRfq(requestId) {
    const request = this.requests.get(requestId) ?? fail('not_found', `There is no request ${requestId}.`);
    return this.requestView(request);
  }

  // A closing request: whoever stands behind the position bids to buy it back.
  // Only that maker can bid, because only its buy-back cancels the position and frees its collateral.
  // A matched position has another taker behind it, not a maker, so it gets no closing bid here.
  closePosition(positionId, { account } = {}) {
    const position = this.positions.get(positionId) ?? fail('not_found', `There is no position ${positionId}.`);
    if (position.account !== account) fail('not_owner', `Position ${positionId} belongs to another account.`);
    if (position.status !== 'open') fail('bad_request', `Position ${positionId} is already ${position.status}.`);
    const { contract } = position;
    if (this.contractStatus(contract) !== 'open') fail('closed_for_sale', `The window of ${contract.key} has started, so early exit is closed. It will settle after ${contract.window.end}.`);
    if (position.maker === 'house' && this.basis(contract).forecastMissing) throw this.forecastMissingError(contract);

    const leg = { contract, side: position.side, sizeCents: position.size, strip: false };
    const request = this.newRequest({ account, legs: [leg], partner: position.partner, closing: true, positionId });
    this.event('request', `${account} asked for a closing quote on position ${positionId} (${position.side.toUpperCase()} ${contract.key}, ${fmt(position.size)}).`,
      { requestId: request.id, account, contractKey: contract.key, positionId, closing: true });

    const basis = this.basis(contract);
    if (position.maker === 'house') {
      const house = this.housePricing(contract, position.side, position.size, { closing: true });
      if (house?.quotable && this.vaultCanBuyBack(position, house.priceMilli)) {
        this.addQuote(request, { maker: 'house', makerName: HOUSE_NAME, legs: [{ priceMilli: house.priceMilli, cost: costOf(position.size, house.priceMilli) }], maxSizeCents: position.size, parts: house.parts, method: house.method, tier: house.tier, forecast: this.forecastView(basis) });
      }
    } else if (position.maker !== 'match' && basis.chance !== null) {
      const fair = position.side === 'yes' ? basis.chance : 1 - basis.chance;
      const scripted = scriptedQuotes({ makers: this.makers, seed: this.seed, requestId: request.id, legs: [{ family: contract.reading.family, fair, sizeCents: position.size }], closing: true, counterparty: position.maker });
      for (const q of scripted) {
        if (q.maker.collateral < costOf(position.size, q.prices[0]) - position.escrow) continue; // it could not pay its own bid
        this.addQuote(request, { maker: q.maker.id, makerName: q.maker.name, legs: [{ priceMilli: q.prices[0], cost: costOf(position.size, q.prices[0]) }], maxSizeCents: position.size, tier: basis.tier });
      }
    }
    const { requestId, quotes, expiresIn } = this.requestView(request);
    return { requestId, quotes, expiresIn };
  }

  // Buying a position back must leave the vault's cash at or above what it still has locked.
  vaultCanBuyBack(position, priceMilli) {
    const h = this.vault.holdings.get(position.key);
    const lockAfter = this.vault.locked() - Math.max(h.yes, h.no) + Math.max(h[position.side] - position.size, h[other(position.side)]);
    const cashAfter = this.vault.cash - (costOf(position.size, priceMilli) - position.escrow);
    return cashAfter >= lockAfter;
  }

  // Accept one quote. A single leg may be taken in part; a bundle or a closing quote is all or nothing.
  // No last look: a live quote fills unless a risk limit, a wallet or a vanished match stops it.
  accept(requestId, { quoteId, size } = {}) {
    const request = this.requests.get(requestId) ?? fail('not_found', `There is no request ${requestId}.`);
    const quote = request.quotes.find((q) => q.id === quoteId) ?? fail('not_found', `Request ${requestId} has no quote ${quoteId}.`);
    if (quote.used) fail('quote_used', `Quote ${quoteId} was already accepted. A quote can be used once.`);
    if (request.status === 'filled') fail('quote_used', `Request ${requestId} was already filled by another quote.`);
    if (request.status === 'expired') fail('quote_expired', `Quote ${quoteId} died when the clock moved. Ask again.`);
    if (this.now() > quote.validUntil) fail('quote_expired', `Quote ${quoteId} has run out of time. Ask again.`);
    const single = request.legs.length === 1;
    const given = size !== undefined && size !== null;
    let sizeCents = null;
    if (single) {
      sizeCents = given ? toCents(Number(size)) : Math.min(request.legs[0].sizeCents, quote.maxSizeCents);
      if (!Number.isFinite(sizeCents) || sizeCents < 1) fail('bad_request', 'Size must be more than zero.');
      if (sizeCents > quote.maxSizeCents) fail('bad_request', `This quote is good for at most ${fmt(quote.maxSizeCents)} of payout.`);
    } else if (given) {
      fail('bad_request', 'A bundle is all or nothing: accept it without a size.');
    }

    let positions;
    if (request.closing) positions = this.fillClose(request, quote, sizeCents);
    else if (quote.maker === 'match') positions = this.fillMatch(request, quote, sizeCents);
    else positions = this.fillOpen(request, quote, sizeCents);
    quote.used = true;
    request.status = 'filled';
    this.stats.filled++;
    return { positions: positions.map((p) => this.positionView(p)), wallet: toDollars(this.wallet(request.account)) };
  }

  openPosition({ account, contract, side, size, priceMilli, cost, fee, feeSplit, maker, makerLock = 0, partner, bundleId = null, peerId = null, openInterest }) {
    const position = {
      id: `P${++this.seq.position}`, account, key: contract.key, contract, side, size, priceMilli, escrow: cost, escrowPaid: cost,
      fee, feeSplit, maker, makerLock, partner, bundleId, peerId, openInterest,
      openedOn: this.simDate, status: 'open', payout: null, closedOn: null,
    };
    this.positions.set(position.id, position);
    contract.positions.push(position);
    this.bump(contract, { openInterest });
    this.stats.premium += cost;
    return position;
  }

  coverAdd(position) {
    if (!this.houseCover.has(position.account)) this.houseCover.set(position.account, new Set());
    this.houseCover.get(position.account).add(position);
  }

  fillOpen(request, quote, sizeCents) {
    const { account, partner } = request;
    const single = request.legs.length === 1;
    const fills = request.legs.map((leg, i) => {
      const size = single ? sizeCents : leg.sizeCents;
      const cost = single ? costOf(size, quote.legs[0].priceMilli) : quote.legs[i].cost;
      return { leg, size, cost, fee: Math.round(cost * FEE), priceMilli: quote.legs[i].priceMilli };
    });
    const due = sum(fills.map((f) => f.cost + f.fee));
    if (this.wallet(account) < due) fail('insufficient_funds', `${account}'s wallet holds ${fmt(this.wallet(account))}; this trade needs ${fmt(due)}.`);
    const maker = quote.maker === 'house' ? null : this.makers.get(quote.maker);
    const what = single ? request.legs[0].contract.key : `the bundle in request ${request.id}`;
    if (!maker) {
      const adds = fills.map((f) => ({ info: this.infoOf(f.leg.contract), side: f.leg.side, size: f.size }));
      const room = single ? this.vault.room(adds[0].info, adds[0].side) >= sizeCents : this.vault.fits(adds);
      if (!room) {
        this.event('limit', `A fill on ${what} was stopped: the vault's limits no longer have room for it.`, { requestId: request.id, contractKey: single ? request.legs[0].contract.key : null });
        fail('limit_reached', `The vault's limits no longer have room for ${what}. Ask again for a fresh quote.`);
      }
      // The account's own limits on house cover, checked again: it may hold more than one open quote.
      const takerBlock = this.takerBlock(account, fills.map((f) => ({ contract: f.leg.contract, size: f.size })));
      if (takerBlock) {
        const reason = this.takerReason(takerBlock);
        this.event('limit', `A fill on ${what} was stopped: ${reason}`, { requestId: request.id, account, contractKey: single ? request.legs[0].contract.key : null });
        fail('limit_reached', reason);
      }
    } else {
      if (maker.status === 'stopped') fail('maker_stopped', `${maker.name} has been stopped and can no longer trade.`);
      if (!this.makerCanTake(maker, fills)) fail('limit_reached', `${maker.name} no longer has the collateral for this trade. Ask again for a fresh quote.`);
    }

    // Money moves: wallet -> escrow (price) and fee ledgers; whoever stands behind the position locks the payout.
    this.credit(account, -due);
    const bundleId = single ? null : `B${++this.seq.bundle}`;
    const positions = fills.map(({ leg, size, cost, fee, priceMilli }) => {
      const feeSplit = this.splitFee(fee, partner);
      this.applyFee(feeSplit, partner);
      let makerLock = 0;
      if (maker) {
        bookMove(maker, leg.contract.key, leg.side, size, cost, 1);
        if (!maker.approved) {
          makerLock = size - cost;
          maker.locked += makerLock;
        }
      } else {
        this.vault.sell(leg.contract.key, leg.side, size, cost);
      }
      const position = this.openPosition({ account, contract: leg.contract, side: leg.side, size, priceMilli, cost, fee, feeSplit, maker: quote.maker, makerLock, partner, bundleId, openInterest: size });
      if (!maker) this.coverAdd(position);
      this.bump(leg.contract, { trades: 1 });
      this.stats.trades++;
      const partnerText = partner ? ` Partner ${partner} earned ${fmt(feeSplit.partner)} of the fee.` : '';
      const bundleText = bundleId ? ` Part of bundle ${bundleId}.` : '';
      this.event('trade', `${account} bought ${leg.side.toUpperCase()} on ${leg.contract.key} from ${quote.makerName}: ${fmt(size)} of payout at ${priceMilli / 1000}, paying ${fmt(cost)} plus a ${fmt(fee)} fee.${bundleText}${partnerText}`,
        { account, contractKey: leg.contract.key, side: leg.side, positionId: position.id, maker: quote.maker, size: toDollars(size), price: priceMilli / 1000, cost: toDollars(cost), fee: toDollars(fee), partner, bundleId });
      return position;
    });
    if (maker) this.refreshMargin(maker);
    return positions;
  }

  // A match: the taker and the resting account hold opposite sides against each other. Both escrows together are
  // the whole payout, so no vault and no maker stands behind it.
  fillMatch(request, quote, sizeCents) {
    const interest = this.interests.get(quote.matchedWith);
    if (!interest || interest.remaining < sizeCents) fail('match_failed', 'The resting interest behind this quote has been filled or cancelled. Ask again.');
    const [leg] = request.legs;
    const restCost = costOf(sizeCents, interest.limitMilli);
    const takerCost = sizeCents - restCost;
    const takerFee = Math.round(takerCost * FEE);
    if (this.wallet(request.account) < takerCost + takerFee) fail('insufficient_funds', `${request.account}'s wallet holds ${fmt(this.wallet(request.account))}; this trade needs ${fmt(takerCost + takerFee)}.`);
    if (!this.canPayMatch(interest, sizeCents)) {
      this.dropInterest(interest, `Interest ${interest.id} was cancelled: ${interest.account}'s wallet could not pay when it was matched.`);
      fail('match_failed', `The resting account could not pay, so its interest was cancelled. Ask again.`);
    }
    const [taker] = this.matchPair(interest, { account: request.account, side: leg.side, partner: request.partner }, sizeCents);
    return [taker];
  }

  canPayMatch(interest, sizeCents) {
    const cost = costOf(sizeCents, interest.limitMilli);
    return this.wallet(interest.account) >= cost + Math.round(cost * FEE);
  }

  // Both wallets pay; two positions open against each other. The resting side pays its limit, the other side the rest.
  // -> [the incoming side's position, the resting side's position]
  matchPair(interest, incoming, sizeCents) {
    const { contract } = interest;
    const restCost = costOf(sizeCents, interest.limitMilli);
    const sides = [
      { account: incoming.account, side: incoming.side, cost: sizeCents - restCost, priceMilli: 1000 - interest.limitMilli, partner: incoming.partner ?? null, openInterest: sizeCents },
      { account: interest.account, side: interest.side, cost: restCost, priceMilli: interest.limitMilli, partner: null, openInterest: 0 },
    ];
    const positions = sides.map((s) => {
      const fee = Math.round(s.cost * FEE);
      const feeSplit = this.splitFee(fee, s.partner);
      this.credit(s.account, -(s.cost + fee));
      this.applyFee(feeSplit, s.partner);
      return this.openPosition({ account: s.account, contract, side: s.side, size: sizeCents, priceMilli: s.priceMilli, cost: s.cost, fee, feeSplit, maker: 'match', partner: s.partner, openInterest: s.openInterest });
    });
    positions[0].peerId = positions[1].id;
    positions[1].peerId = positions[0].id;
    this.bump(contract, { trades: 1 });
    this.stats.trades++;
    this.stats.matched += sizeCents;
    interest.remaining -= sizeCents;
    if (interest.remaining < MIN_QUOTE_CENTS) this.removeInterest(interest);
    this.event('match', `${incoming.account} (${incoming.side.toUpperCase()}) and ${interest.account} (${interest.side.toUpperCase()}) were matched on ${contract.key}: ${fmt(sizeCents)} of payout. ${incoming.account} paid ${fmt(sides[0].cost)} and ${interest.account} paid ${fmt(sides[1].cost)}, held against each other with no vault and no maker.`,
      { accounts: [incoming.account, interest.account], contractKey: contract.key, interestId: interest.id, size: toDollars(sizeCents), price: sides[0].priceMilli / 1000, positionIds: positions.map((p) => p.id) });
    return positions;
  }

  // Early exit. The maker pays the closing price; escrow is used first and any escrow left over goes to the maker.
  fillClose(request, quote, sizeCents) {
    const position = this.positions.get(request.positionId);
    if (position.status !== 'open') fail('bad_request', `Position ${position.id} is already ${position.status}.`);
    if (sizeCents !== position.size) fail('bad_request', 'A closing quote closes the whole position.');
    if (quote.maker !== position.maker) fail('quote_expired', `Position ${position.id} is no longer held against ${quote.makerName}. Ask again.`);
    const gross = costOf(sizeCents, quote.legs[0].priceMilli);
    const fee = Math.round(gross * FEE);
    const fromMaker = gross - position.escrow; // below zero: the maker keeps part of the escrow
    const maker = quote.maker === 'house' ? null : this.makers.get(quote.maker);
    if (!maker) {
      if (!this.vaultCanBuyBack(position, quote.legs[0].priceMilli)) fail('limit_reached', 'The vault cannot buy this position back right now without touching locked money. Ask again later.');
      this.vault.cash -= fromMaker;
    } else {
      if (maker.collateral < fromMaker) fail('limit_reached', `${maker.name} no longer has the collateral to buy this position back. Ask again later.`);
      maker.collateral -= fromMaker;
    }
    this.unbook(position);
    this.applyFee(this.splitFee(fee, position.partner), position.partner);
    this.credit(position.account, gross - fee);
    Object.assign(position, { escrow: 0, status: 'closed', payout: gross - fee, closedOn: this.simDate });
    this.stats.payouts += gross - fee;
    this.stats.trades++;
    this.event('close', `${position.account} closed position ${position.id} (${position.side.toUpperCase()} ${position.key}) early: ${quote.makerName} bought it back at ${quote.legs[0].priceMilli / 1000}, paying ${fmt(gross)} less a ${fmt(fee)} fee. Its collateral is free again.`,
      { account: position.account, contractKey: position.key, positionId: position.id, maker: quote.maker, price: quote.legs[0].priceMilli / 1000, received: toDollars(gross - fee), fee: toDollars(fee) });
    if (maker) this.refreshMargin(maker);
    return [position];
  }

  // ---------- resting interest and matching ----------

  removeInterest(interest) {
    this.interests.delete(interest.id);
    interest.contract.interests = interest.contract.interests.filter((i) => i !== interest);
  }

  dropInterest(interest, text) {
    this.removeInterest(interest);
    this.event('interest_cancel', text, { account: interest.account, interestId: interest.id, contractKey: interest.contract.key });
  }

  // Rest a request at a limit price. Opposite interest on the same contract that crosses it matches at once, at the
  // older one's limit, best price for the newcomer first.
  postInterest(body = {}) {
    const { account } = body;
    if (!isName(account)) fail('bad_request', 'Name the account leaving the interest.');
    const leg = this.parseLeg(body);
    if (!this.presets().has(leg.window.code)) fail('bad_request', 'Interest can rest only on a preset window (one of today\'s standard days, weeks, months, seasons or six-hour blocks), so that it gathers at a few points.');
    const limitMilli = Math.round(Number(body.limit) * 1000);
    if (!Number.isFinite(limitMilli) || limitMilli < 10 || limitMilli > 990) fail('bad_request', 'A limit price is between 0.01 and 0.99 per $1 of payout.');
    const contract = this.contractFor(leg.market, leg.place, leg.line, leg.window, true);
    const interest = { id: `I${++this.seq.interest}`, seq: this.seq.interest, account, contract, side: leg.side, sizeCents: leg.sizeCents, remaining: leg.sizeCents, limitMilli, postedOn: this.simDate };

    const matched = [];
    for (const resting of this.crossable(contract, leg.side, account)) {
      if (interest.remaining < MIN_QUOTE_CENTS || resting.limitMilli + limitMilli < 1000) break;
      const size = Math.min(interest.remaining, resting.remaining);
      const cost = size - costOf(size, resting.limitMilli);
      if (this.wallet(account) < cost + Math.round(cost * FEE)) {
        if (matched.length === 0) fail('insufficient_funds', `${account}'s wallet holds ${fmt(this.wallet(account))}; matching the interest already resting on ${contract.key} needs ${fmt(cost + Math.round(cost * FEE))}.`);
        break;
      }
      if (!this.canPayMatch(resting, size)) {
        this.dropInterest(resting, `Interest ${resting.id} was cancelled: ${resting.account}'s wallet could not pay when it was matched.`);
        continue;
      }
      matched.push(this.matchPair(resting, { account, side: leg.side }, size)[0]);
      interest.remaining -= size;
    }
    if (interest.remaining >= MIN_QUOTE_CENTS) {
      this.interests.set(interest.id, interest);
      contract.interests.push(interest);
      this.event('interest', `${account} left interest resting on ${contract.key}: ${leg.side.toUpperCase()}, ${fmt(interest.remaining)} of payout, paying up to ${limitMilli / 1000} per $1.`,
        { account, interestId: interest.id, contractKey: contract.key, side: leg.side, size: toDollars(interest.remaining), limit: limitMilli / 1000 });
    } else {
      interest.remaining = 0;
    }
    return { interest: this.interestView(interest), matched: matched.map((p) => this.positionView(p)) };
  }

  listInterest({ market, account, window } = {}) {
    const rows = [...this.interests.values()].filter((i) => (!market || i.contract.market.id === market) && (!account || i.account === account) && (!window || i.contract.window.code === window));
    return { interest: rows.map((i) => this.interestView(i)) };
  }

  cancelInterest(id, { account } = {}) {
    const interest = this.interests.get(id) ?? fail('not_found', `There is no resting interest ${id}.`);
    if (interest.account !== account) fail('not_owner', `Interest ${id} belongs to another account.`);
    this.dropInterest(interest, `${account} cancelled interest ${id} on ${interest.contract.key}.`);
    return { ok: true };
  }

  // ---------- vault deposits and withdrawals ----------

  mayDeposit(account) {
    return this.publicDeposits || this.approvedDepositors.includes(account);
  }

  deposit({ account, amount } = {}) {
    if (!isName(account)) fail('bad_request', 'Name the account that deposits.');
    if (!this.mayDeposit(account)) fail('not_allowed', `${account} is not on the approved depositor list. The company and its investors fund the vault first; public deposits are not open yet.`);
    const cents = toCents(Number(amount));
    if (!Number.isFinite(cents) || cents < 100) fail('bad_request', 'A deposit is at least 1 test dollar.');
    if (this.wallet(account) < cents) fail('insufficient_funds', `${account}'s wallet holds ${fmt(this.wallet(account))}; the deposit is ${fmt(cents)}.`);
    if (this.vault.value() + cents > VAULT_CAP_CENTS) fail('limit_reached', `The vault is capped at ${fmt(VAULT_CAP_CENTS)}. This deposit would take it past the cap.`);
    this.credit(account, -cents);
    const { shares, sharePrice } = this.vault.deposit(account, cents);
    this.event('deposit', `${account} put ${fmt(cents)} into the CLP vault and got ${shares.toFixed(2)} shares at ${sharePrice.toFixed(4)} each.`,
      { account, amount: toDollars(cents), shares, sharePrice });
    return { shares, sharePrice, wallet: toDollars(this.wallet(account)) };
  }

  withdraw({ account, shares } = {}) {
    if (!isName(account)) fail('bad_request', 'Name the account that withdraws.');
    const count = Number(shares);
    if (!Number.isFinite(count) || count <= 0) fail('bad_request', 'Say how many shares to withdraw.');
    const available = this.vault.sharesOf(account) - this.vault.pendingSharesOf(account);
    if (count > available + 1e-9) fail('insufficient_funds', `${account} has ${available.toFixed(2)} shares free to withdraw.`);
    const request = this.vault.requestWithdraw(account, count, this.simDate);
    this.event('withdraw_request', `${account} asked to withdraw ${request.shares.toFixed(2)} vault shares. They can be paid from ${request.claimableOn}, after the ${LOCKUP_DAYS}-day lock-up.`,
      { account, requestId: request.id, shares: request.shares, claimableOn: request.claimableOn });
    return { requestId: request.id, claimableOn: request.claimableOn };
  }

  // ---------- makers: collateral, margin, default ----------

  maker(makerId) {
    return this.makers.get(makerId) ?? fail('not_found', `There is no maker ${makerId}.`);
  }

  // Collateral the maker must hold now: an approved maker's book-wide `required`, an ordinary maker's full locks.
  makerRequired(maker) {
    if (!maker.approved) return maker.locked;
    return requiredCollateral(maker.book, (key) => {
      const contract = this.contracts.get(key);
      return { place: contract.placeId, reading: contract.reading.id, chance: this.basis(contract).chance };
    });
  }

  makerFree(maker) {
    return maker.status === 'stopped' ? 0 : Math.max(0, maker.collateral - this.makerRequired(maker));
  }

  // Would the maker still hold enough collateral with these fills on its book?
  makerCanTake(maker, fills) {
    if (!maker.approved) return maker.collateral - maker.locked >= sum(fills.map((f) => f.size - f.cost));
    for (const f of fills) bookMove(maker, f.leg.contract.key, f.leg.side, f.size, f.cost, 1);
    const required = this.makerRequired(maker);
    for (const f of fills) bookMove(maker, f.leg.contract.key, f.leg.side, f.size, f.cost, -1);
    return maker.collateral >= required;
  }

  // The most payout, up to `wantCents`, the maker's collateral lets it sell on one leg at a price.
  // Ordinary: it locks (1 - price) per $1 out of what is free. Approved: the largest size that keeps its collateral
  // at or above `required` for the whole book.
  makerMaxSize(maker, leg, priceMilli, wantCents) {
    if (maker.status !== 'ok') return 0;
    if (!maker.approved) return Math.min(wantCents, Math.floor(((maker.collateral - maker.locked) * 1000) / (1000 - priceMilli)));
    const fits = (size) => this.makerCanTake(maker, [{ leg, size, cost: costOf(size, priceMilli) }]);
    if (fits(wantCents)) return wantCents;
    let lo = 0;
    let hi = wantCents;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  // Compare an approved maker's collateral with `required`. Short: a margin call, due the next simulated day.
  // Covered again: the call is lifted. -> the new call, or null.
  refreshMargin(maker) {
    if (!maker.approved || maker.status === 'stopped') return null;
    const required = this.makerRequired(maker);
    if (maker.collateral >= required) {
      maker.status = 'ok';
      maker.callDueOn = null;
      return null;
    }
    if (maker.status === 'call') return null;
    maker.status = 'call';
    maker.callDueOn = addDays(this.simDate, 1);
    this.event('margin_call', `Margin call on ${maker.name}: it holds ${fmt(maker.collateral)} against ${fmt(required)} required. It has until ${maker.callDueOn} to top up.`,
      { maker: maker.id, required: toDollars(required), collateral: toDollars(maker.collateral), dueOn: maker.callDueOn });
    return { maker: maker.id, required: toDollars(required), collateral: toDollars(maker.collateral) };
  }

  // Take `cents` owed by a maker in the loss order: its collateral, then the default fund, then the vault.
  // -> { own, fund, vault }. The caller moves the vault's part; each use past the maker is logged as `default`.
  drawFromMaker(maker, cents, contractKey, why) {
    const own = Math.min(Math.max(0, maker.collateral), Math.max(0, cents));
    maker.collateral -= own;
    let short = Math.max(0, cents) - own;
    const fund = Math.min(this.defaultFund.balance, short);
    if (fund > 0) {
      this.defaultFund.balance -= fund;
      this.defaultFund.uses.push({ simDate: this.simDate, maker: maker.id, amount: fund, contractKey });
      this.event('default', `${maker.name} could not pay ${why} on ${contractKey}: the default fund paid ${fmt(fund)}.`, { maker: maker.id, contractKey, amount: toDollars(fund), source: 'default_fund' });
    }
    short -= fund;
    if (short > 0) {
      this.event('default', `${maker.name} could not pay ${why} on ${contractKey} and the default fund is empty: the vault bore ${fmt(short)}.`, { maker: maker.id, contractKey, amount: toDollars(short), source: 'vault' });
    }
    return { own, fund, vault: short };
  }

  // A payout a maker owes at settlement. The holder is credited by the caller.
  payFromMaker(maker, cents, contractKey) {
    this.vault.cash -= this.drawFromMaker(maker, cents, contractKey, 'a payout').vault;
  }

  // A maker that missed its margin call: it stops quoting and the house takes over every open position, at the
  // house's closing price, paid out of the maker's collateral (then the default fund; the vault bears the rest).
  stopMaker(maker) {
    maker.status = 'stopped';
    maker.callDueOn = null;
    const open = [...this.positions.values()].filter((p) => p.status === 'open' && p.maker === maker.id);
    this.event('maker_stopped', `${maker.name} did not meet its margin call and is stopped. The house takes over its ${plural(open.length, 'open position')}.`, { maker: maker.id, positions: open.length });
    for (const position of open) {
      const pricing = this.housePricing(position.contract, position.side, position.size, { closing: true });
      const price = pricing ? pricing.priceMilli : 500;
      const due = Math.max(0, costOf(position.size, price) - position.escrow);
      const paid = this.drawFromMaker(maker, due, position.key, 'the take-over');
      this.vault.cash += paid.own + paid.fund;
      bookMove(maker, position.key, position.side, position.size, position.escrowPaid, -1);
      maker.locked -= position.makerLock;
      Object.assign(position, { maker: 'house', makerLock: 0, takenOverFrom: maker.id });
      this.vault.sell(position.key, position.side, position.size, position.escrowPaid);
      this.event('default', `The house took over position ${position.id} (${position.side.toUpperCase()} ${position.key}, ${fmt(position.size)}) from ${maker.name} at ${price / 1000} per $1: ${fmt(paid.own)} came from the maker's collateral.`,
        { maker: maker.id, account: position.account, contractKey: position.key, positionId: position.id, price: price / 1000, amount: toDollars(paid.own), source: 'maker' });
    }
  }

  // The daily margin round: calls that are due are met from a scripted maker's own balance or the maker is stopped;
  // then every approved maker is measured again.
  marginRound(out) {
    for (const maker of this.makers.values()) {
      if (!maker.approved || maker.status === 'stopped') continue;
      if (maker.status === 'call' && maker.callDueOn <= this.simDate) {
        const short = this.makerRequired(maker) - maker.collateral;
        if (short > 0 && maker.scripted && maker.balance > 0) {
          const move = Math.min(maker.balance, short);
          maker.balance -= move;
          maker.collateral += move;
          this.event('topup', `${maker.name} topped up its collateral by ${fmt(move)} from its own balance to answer the margin call.`, { maker: maker.id, amount: toDollars(move), scripted: true });
        }
        if (maker.collateral < this.makerRequired(maker)) {
          this.stopMaker(maker);
          out.stopped.push({ maker: maker.id });
          continue;
        }
      }
      const call = this.refreshMargin(maker);
      if (call) out.marginCalls.push(call);
    }
  }

  // Prototype top-up: mints test dollars straight into the maker's collateral, counted like the faucet.
  topup(makerId, { amount } = {}) {
    const maker = this.maker(makerId);
    const cents = toCents(Number(amount));
    if (!Number.isFinite(cents) || cents < 100 || cents > MAX_SIZE_CENTS) fail('bad_request', 'A top-up is at least 1 test dollar.');
    maker.collateral += cents;
    this.topupTotal += cents;
    this.event('topup', `${maker.name} topped up its collateral by ${fmt(cents)}.`, { maker: maker.id, amount: toDollars(cents) });
    this.refreshMargin(maker);
    return { collateral: toDollars(maker.collateral), required: toDollars(this.makerRequired(maker)), marginStatus: maker.status };
  }

  makerRequests({ maker: makerId } = {}) {
    const maker = this.maker(makerId);
    const requests = [];
    for (const r of this.requests.values()) {
      if (this.requestStatus(r) !== 'open') continue;
      if (r.closing && this.positions.get(r.positionId).maker !== maker.id) continue;
      const house = r.quotes.find((q) => q.maker === 'house');
      const houseView = house ? this.quoteView(house) : null;
      requests.push({
        requestId: r.id, legs: r.legs.map((leg) => this.legView(leg)), closing: r.closing,
        houseQuote: houseView ? { price: houseView.price, total: houseView.total } : null,
        expiresIn: Math.max(0, Math.round((r.expiresAt - this.now()) / 1000)),
      });
    }
    return { requests };
  }

  // A maker's own firm quote on an open request: a price and a largest size for one leg, or one total for a bundle.
  makerQuote({ maker: makerId, requestId, price, maxSize, total } = {}) {
    const maker = this.maker(makerId);
    if (maker.status === 'stopped') fail('maker_stopped', `${maker.name} has been stopped after a missed margin call and cannot quote.`);
    const request = this.requests.get(requestId) ?? fail('not_found', `There is no request ${requestId}.`);
    const status = this.requestStatus(request);
    if (status === 'filled') fail('quote_used', `Request ${requestId} was already filled.`);
    if (status === 'expired') fail('quote_expired', `Request ${requestId} is no longer open.`);
    const tier = request.legs.some((leg) => this.sideTier(leg.contract, leg.side) === 'B') ? 'B' : 'A';

    if (request.legs.length > 1) {
      const totalCents = toCents(Number(total));
      const size = sum(request.legs.map((l) => l.sizeCents));
      if (!Number.isFinite(totalCents) || totalCents < size * 0.01 || totalCents > size * 0.99) fail('bad_request', 'A bundle quote is one total in dollars, between 1% and 99% of the payout of all legs.');
      const split = this.spreadTotal(request.legs, totalCents);
      if (!this.makerCanTake(maker, request.legs.map((leg, i) => ({ leg, size: leg.sizeCents, cost: split[i].cost })))) fail('limit_reached', `${maker.name} does not have the collateral to stand behind this bundle.`);
      const quote = this.addQuote(request, { maker: maker.id, makerName: maker.name, legs: split, tier, strip: request.legs.some((l) => l.strip) });
      return { quote: this.quoteView(quote) };
    }

    const priceMilli = Math.round(Number(price) * 1000);
    if (!Number.isFinite(priceMilli) || priceMilli < 10 || priceMilli > 990) fail('bad_request', 'A price is between 0.01 and 0.99 per $1 of payout.');
    let maxSizeCents = toCents(Number(maxSize));
    if (!Number.isFinite(maxSizeCents) || maxSizeCents < MIN_QUOTE_CENTS) fail('bad_request', 'The largest size must be at least 1 dollar of payout.');
    if (request.closing) {
      if (this.positions.get(request.positionId).maker !== maker.id) fail('not_allowed', 'Only the maker on the other side of a position can bid to buy it back.');
      maxSizeCents = request.legs[0].sizeCents;
    } else {
      maxSizeCents = this.makerMaxSize(maker, request.legs[0], priceMilli, maxSizeCents);
      if (maxSizeCents < MIN_QUOTE_CENTS) fail('limit_reached', `${maker.name} has no free collateral to stand behind this quote.`);
    }
    const quote = this.addQuote(request, { maker: maker.id, makerName: maker.name, legs: [{ priceMilli, cost: costOf(request.legs[0].sizeCents, priceMilli) }], maxSizeCents, tier });
    return { quote: this.quoteView(quote) };
  }

  // Split a bundle total over its legs in whole cents: by fair value, or by size if that would price a leg at or
  // over its payout. The leg costs add up to the total exactly.
  spreadTotal(legs, totalCents) {
    const split = (weights) => {
      const all = sum(weights);
      const costs = weights.map((w) => Math.floor((totalCents * w) / all));
      let left = totalCents - sum(costs);
      for (let i = 0; left > 0; i = (i + 1) % costs.length, left--) costs[i]++;
      return costs;
    };
    let costs = split(legs.map((leg) => Math.max(1, Math.round(leg.sizeCents * (leg.fair ?? 0.5)))));
    if (costs.some((cost, i) => cost >= legs[i].sizeCents)) costs = split(legs.map((leg) => leg.sizeCents));
    return costs.map((cost, i) => ({ cost, priceMilli: Math.max(1, Math.min(999, Math.round((cost * 1000) / legs[i].sizeCents))) }));
  }

  makerView(makerId) {
    const maker = this.maker(makerId);
    const required = this.makerRequired(maker);
    const positions = [...this.positions.values()].filter((p) => p.maker === maker.id);
    return {
      maker: maker.id, name: maker.name, approved: maker.approved, collateral: toDollars(maker.collateral), required: toDollars(required),
      locked: toDollars(Math.min(Math.max(0, maker.collateral), required)), free: toDollars(this.makerFree(maker)),
      marginStatus: maker.status, callDueOn: maker.callDueOn, defaultFundPaid: toDollars(maker.defaultFundPaid),
      positions: positions.map((p) => this.positionView(p)), style: maker.style, balance: toDollars(maker.balance),
    };
  }

  makerList() {
    return { makers: [...this.makers.keys()].map((id) => this.makerView(id)) };
  }

  // ---------- clock ----------

  // Move the clock one day at a time, so the result is the same however the days are batched. Each day:
  // drop interest on windows that have started, settle what has ended, run the margin round, pay due withdrawals,
  // record the vault's value. Presets roll forward by themselves: they are worked out from the date.
  // The clock stops the day after the weather tables end: nothing later could settle.
  advance({ days } = {}) {
    if (this.live) fail('not_allowed', 'The live testnet runs on the real date. Nothing moves its clock but time.');
    if (!Number.isInteger(days) || days < 1 || days > 400) fail('bad_request', 'Days must be a whole number from 1 to 400.');
    const lastDay = addDays(this.dataEnd, 1);
    if (this.simDate >= lastDay) fail('bad_request', `The weather tables end on ${this.dataEnd}, so the clock cannot move past ${lastDay}. Reset to start again.`);
    const target = addDays(this.simDate, days) > lastDay ? lastDay : addDays(this.simDate, days);

    // Every live quote dies when the clock moves.
    for (const request of this.requests.values()) if (request.status === 'open') request.status = 'expired';

    const out = { settled: [], voided: [], withdrawalsPaid: [], marginCalls: [], stopped: [] };
    while (this.simDate < target) {
      this.simDate = addDays(this.simDate, 1);
      this.stepDay(out);
    }
    this.event('clock', `The clock moved to ${this.simDate}: ${plural(out.settled.length, 'contract')} settled, ${out.voided.length} void, ${plural(out.withdrawalsPaid.length, 'withdrawal')} paid, ${plural(out.marginCalls.length, 'margin call')}, ${plural(out.stopped.length, 'maker')} stopped. All open quotes died.`,
      { simDate: this.simDate, settled: out.settled.length, voided: out.voided.length, withdrawalsPaid: out.withdrawalsPaid.length, marginCalls: out.marginCalls.length, stopped: out.stopped.length });
    return { simDate: this.simDate, ...out };
  }

  // What happens when a new day begins (this.simDate is already the new day).
  stepDay(out) {
    for (const interest of [...this.interests.values()]) {
      const { contract } = interest;
      if (this.catalogue.saleCloseDate(contract.reading, contract.placeId, contract.window) <= this.simDate) this.dropInterest(interest, `Interest ${interest.id} on ${contract.key} lapsed: the window has started.`);
    }
    const day = settleDue(this);
    out.settled.push(...day.settled);
    out.voided.push(...day.voided);
    this.marginRound(out);
    for (const w of this.vault.payDue(this.simDate)) {
      this.credit(w.account, w.paid);
      const rest = w.remainingShares > 0 ? ` Free cash was short, so ${w.remainingShares.toFixed(2)} shares stay pending.` : '';
      this.event('withdraw_paid', `${w.account} was paid ${fmt(w.paid)} for ${w.shares.toFixed(2)} vault shares.${rest}`,
        { account: w.account, requestId: w.requestId, paid: toDollars(w.paid), shares: w.shares, remainingShares: w.remainingShares });
      out.withdrawalsPaid.push({ account: w.account, amount: toDollars(w.paid), requestId: w.requestId, shares: w.shares, remainingShares: w.remainingShares });
    }
    this.vault.snapshot(this.simDate);
  }

  // ---------- live mode: the real clock, waiting for data, sessions, saved state ----------

  // Live: bring the venue up to the real UTC date and settle whatever has its data. Call it before every request
  // and on a timer. On a new day every open quote dies, presets roll (they are worked out from the date), interest
  // on started windows lapses, the margin round runs and due withdrawals are paid, one day at a time, exactly as
  // the replay clock does. Between days it only looks again at contracts waiting for data, and only when a table
  // has gained days. -> { rolled, settled, voided, withdrawalsPaid, marginCalls, stopped }; null in replay mode.
  tick() {
    if (!this.live) return null;
    const today = msToIso(this.now());
    const out = { rolled: false, settled: [], voided: [], withdrawalsPaid: [], marginCalls: [], stopped: [] };
    const mark = () => `${this.simDate}|${this.dataVersion}`;
    if (today > this.simDate) {
      for (const request of this.requests.values()) if (request.status === 'open') request.status = 'expired';
      while (this.simDate < today) {
        this.simDate = addDays(this.simDate, 1);
        this.stepDay(out);
      }
      out.rolled = true;
      this.pruneRequests();
      this.pruneContracts();
      this.event('clock', `A new day began: ${this.simDate} (UTC). ${plural(out.settled.length, 'contract')} settled, ${out.voided.length} void. All open quotes died.`,
        { simDate: this.simDate, settled: out.settled.length, voided: out.voided.length, withdrawalsPaid: out.withdrawalsPaid.length, marginCalls: out.marginCalls.length, stopped: out.stopped.length });
    } else if (this.settleMark !== mark()) {
      const day = settleDue(this);
      out.settled.push(...day.settled);
      out.voided.push(...day.voided);
      if (day.settled.length || day.voided.length) {
        for (const maker of this.makers.values()) this.refreshMargin(maker);
        this.vault.snapshot(this.simDate);
      }
    }
    if (this.requests.size > 5000) this.pruneRequests();
    this.settleMark = mark();
    return out;
  }

  // Live: a cell table gained days (the server refreshed it). Prices and waiting contracts are looked at again.
  dataChanged() {
    this.dataVersion++;
    this.basisCache.clear();
  }

  // Forget requests that died more than an hour ago, with their quotes, so a long-lived server stays small.
  pruneRequests() {
    const before = this.now() - REQUEST_KEEP_MS;
    for (const [id, request] of this.requests) {
      if (request.status === 'open' ? request.expiresAt > before : request.createdAt > before) continue;
      for (const quote of request.quotes) this.quotes.delete(quote.id);
      this.requests.delete(id);
    }
  }

  // Live: a contract that was quoted but never traded is forgotten once its window has ended. Nothing hangs on it.
  pruneContracts() {
    for (const contract of this.contracts.values()) {
      if (contract.window.end < this.simDate && !contract.positions.length && !contract.interests.length) this.contracts.delete(contract.key);
    }
    this.unsettled = this.unsettled.filter((contract) => this.contracts.has(contract.key));
  }

  // Live settlement (API.md version 4, item 5): may this ended contract be judged now? Yes once every value of its
  // window is published. If some are still missing: yes once the source has published LIVE_GRACE_DAYS past the
  // window (the 10% rule then settles on what is there, or voids), or LIVE_HARD_STOP_DAYS after the window if the
  // source has gone quiet. Replay: always.
  settleReady(contract) {
    if (!this.live) return true;
    const { reading, window, placeId } = contract;
    const hourly = this.catalogue.usesHourly(reading, window);
    const overdue = diffDays(this.simDate, window.end) > LIVE_HARD_STOP_DAYS;
    const table = hourly ? this.catalogue.hourly.get(placeId) : this.catalogue.tables.get(placeId);
    if (!table) return overdue;
    let start;
    let count;
    let limit; // values dated before today only
    let has;
    let dateOf;
    if (hourly) {
      const span = hourSpan(window);
      const { field } = reading.hourly;
      const ok = (column, i) => Number.isFinite(column[i]);
      has = field === 'peak' ? (i) => ok(table.gust, i) || ok(table.wind, i) : (i) => ok(table[field], i);
      start = hourIdx(table, span.start, span.startHour);
      count = span.hours;
      limit = Math.min(table.n, hourIdx(table, this.simDate, 0));
      dateOf = (i) => msToIso(table.startMs + i * HOUR_MS);
    } else {
      const column = table[reading.field];
      has = (i) => Number.isFinite(column[i]);
      start = idxOf(table, window.start);
      count = window.days;
      limit = Math.min(table.n, idxOf(table, this.simDate));
      dateOf = (i) => addDays(table.start, i);
    }
    let present = 0;
    for (let i = Math.max(0, start); i < start + count && i < limit; i++) if (has(i)) present++;
    if (present === count) return true;
    let last = limit - 1;
    while (last >= 0 && !has(last)) last--;
    return overdue || (last >= 0 && diffDays(dateOf(last), window.end) >= LIVE_GRACE_DAYS);
  }

  // Live accounts. The server makes the token and hands over its hash; the engine only remembers which account a
  // token hash belongs to, so the saved state holds no token.
  openSession(tokenHash, account) {
    if (!this.live) fail('not_found', 'There is no POST /api/session in replay mode: accounts are plain names there.');
    if (!/^0x[0-9a-f]{40}$/.test(account) || this.wallets.has(account)) fail('bad_request', 'A test account is a new address: 0x and 40 hex digits.');
    this.sessions.set(tokenHash, account);
    this.wallets.set(account, 0);
    this.dirty = true;
    return { account };
  }

  accountOfSession(tokenHash) {
    return this.sessions.get(tokenHash) ?? null;
  }

  // Everything the venue would lose in a restart, as plain JSON. restore() on a fresh venue built with the same
  // options (and, live, the same cell tables at hand) gives back the same venue: same balances, positions, quotes.
  snapshot() {
    const map = (m) => [...m];
    const v = this.vault;
    return {
      version: SNAPSHOT_VERSION, mode: this.mode, simDate: this.simDate, seq: { ...this.seq }, stats: { ...this.stats },
      seedTotal: this.seedTotal, faucetTotal: this.faucetTotal, topupTotal: this.topupTotal, treasury: this.treasury,
      wallets: map(this.wallets), faucetDay: map(this.faucetDay), partners: map(this.partners), sessions: map(this.sessions),
      approvedDepositors: [...this.approvedDepositors], publicDeposits: this.publicDeposits,
      defaultFund: { balance: this.defaultFund.balance, paidIn: this.defaultFund.paidIn.map((r) => ({ ...r })), uses: this.defaultFund.uses.map((r) => ({ ...r })) },
      makers: [...this.makers.values()].map((m) => ({ id: m.id, collateral: m.collateral, balance: m.balance, locked: m.locked, status: m.status, callDueOn: m.callDueOn, defaultFundPaid: m.defaultFundPaid, book: [...m.book].map(([key, h]) => [key, { ...h }]) })),
      vault: {
        cash: v.cash, premiumsHeld: v.premiumsHeld, totalShares: v.totalShares, withdrawSeq: v.withdrawSeq, holders: map(v.holders),
        pending: v.pending.map((r) => ({ ...r })), holdings: [...v.holdings].map(([key, h]) => [key, { ...h }]), history: v.history.map((r) => ({ ...r })),
      },
      contracts: [...this.contracts.values()].map((c) => ({ key: c.key, market: c.market.id, placeId: c.placeId, line: c.line, window: { ...c.window }, createdOn: c.createdOn, result: c.result ? { ...c.result } : null, trades: c.trades })),
      unsettled: this.unsettled.map((c) => c.key),
      positions: [...this.positions.values()].map(({ contract, feeSplit, ...rest }) => ({ ...rest, feeSplit: { ...feeSplit } })),
      interests: [...this.interests.values()].map(({ contract, ...rest }) => ({ ...rest, key: contract.key })),
      requests: [...this.requests.values()].map((r) => ({
        ...r,
        legs: r.legs.map((leg) => ({ key: leg.contract.key, side: leg.side, sizeCents: leg.sizeCents, strip: Boolean(leg.strip), fair: leg.fair ?? null, placeView: leg.placeView ?? null })),
        quotes: r.quotes.map((q) => ({ ...q, legs: q.legs.map((l) => ({ ...l })), parts: q.parts.map((part) => ({ ...part })) })),
      })),
      markets: [...this.catalogue.markets.values()].map((m) => ({ id: m.id, requests: m.requests, trades: m.trades, byPlace: [...m.byPlace].map(([k, row]) => [k, { ...row }]), windows: [...m.windows].map(([k, row]) => [k, { ...row }]) })),
      events: this.events.map((e) => ({ ...e })),
      accountHistory: [...this.accountHistory].map(([account, list]) => [account, list.map((e) => ({ seq: e.seq, simDate: e.simDate, at: e.at, type: e.type, text: e.text }))]),
    };
  }

  // Put a snapshot back. Live: every cell the snapshot's contracts sit in must have its table in the data (the
  // server loads them first).
  restore(snap) {
    if (!snap || snap.version !== SNAPSHOT_VERSION) throw new Error(`This state file is version ${snap?.version}; this server reads version ${SNAPSHOT_VERSION}.`);
    if (snap.mode !== this.mode) throw new Error(`This state file is from ${snap.mode} mode; the server is in ${this.mode} mode.`);
    this.simDate = snap.simDate;
    this.seq = { ...snap.seq };
    this.stats = { ...snap.stats };
    this.seedTotal = snap.seedTotal;
    this.faucetTotal = snap.faucetTotal;
    this.topupTotal = snap.topupTotal;
    this.treasury = snap.treasury;
    this.wallets = new Map(snap.wallets);
    this.faucetDay = new Map(snap.faucetDay);
    this.partners = new Map(snap.partners);
    this.sessions = new Map(snap.sessions);
    this.approvedDepositors = [...snap.approvedDepositors];
    this.publicDeposits = snap.publicDeposits;
    this.defaultFund = { balance: snap.defaultFund.balance, paidIn: snap.defaultFund.paidIn.map((r) => ({ ...r })), uses: snap.defaultFund.uses.map((r) => ({ ...r })) };
    for (const saved of snap.makers) {
      const maker = this.makers.get(saved.id);
      if (!maker) throw new Error(`The state file names maker ${saved.id}, which this server does not have.`);
      const { id, book, ...fields } = saved;
      Object.assign(maker, fields, { book: new Map(book.map(([key, h]) => [key, { ...h }])) });
    }
    Object.assign(this.vault, {
      cash: snap.vault.cash, premiumsHeld: snap.vault.premiumsHeld, totalShares: snap.vault.totalShares, withdrawSeq: snap.vault.withdrawSeq,
      holders: new Map(snap.vault.holders), pending: snap.vault.pending.map((r) => ({ ...r })),
      holdings: new Map(snap.vault.holdings.map(([key, h]) => [key, { ...h }])), history: snap.vault.history.map((r) => ({ ...r })),
    });
    this.contracts = new Map();
    for (const c of snap.contracts) {
      const market = this.catalogue.get(c.market);
      const place = this.live ? this.catalogue.cellPlace(c.placeId) : this.catalogue.places.get(c.placeId);
      if (!market || !place) throw new Error(`The state file holds contract ${c.key}, whose market or place this server does not have.`);
      this.contracts.set(c.key, { key: c.key, market, reading: market.reading, placeId: c.placeId, line: c.line, window: { ...c.window }, createdOn: c.createdOn, result: c.result ? { ...c.result } : null, positions: [], interests: [], trades: c.trades });
    }
    this.unsettled = snap.unsettled.map((key) => this.contracts.get(key));
    this.positions = new Map();
    for (const saved of snap.positions) {
      const contract = this.contracts.get(saved.key);
      const position = { ...saved, feeSplit: { ...saved.feeSplit }, contract };
      this.positions.set(position.id, position);
      contract.positions.push(position);
    }
    this.houseCover = new Map();
    for (const p of this.positions.values()) if (p.status === 'open' && p.maker === 'house' && !p.takenOverFrom) this.coverAdd(p);
    this.interests = new Map();
    for (const { key, ...saved } of snap.interests) {
      const contract = this.contracts.get(key);
      const interest = { ...saved, contract };
      this.interests.set(interest.id, interest);
      contract.interests.push(interest);
    }
    this.requests = new Map();
    this.quotes = new Map();
    for (const saved of snap.requests) {
      if (saved.legs.some((leg) => !this.contracts.has(leg.key))) continue; // its contract was dropped after its window
      const request = {
        ...saved,
        legs: saved.legs.map(({ key, ...leg }) => ({ ...leg, contract: this.contracts.get(key) })),
        quotes: saved.quotes.map((q) => ({ ...q, legs: q.legs.map((l) => ({ ...l })), parts: q.parts.map((part) => ({ ...part })) })),
      };
      this.requests.set(request.id, request);
      for (const quote of request.quotes) this.quotes.set(quote.id, quote);
    }
    for (const saved of snap.markets) {
      const market = this.catalogue.get(saved.id);
      if (!market) continue;
      Object.assign(market, { requests: saved.requests, trades: saved.trades, byPlace: new Map(saved.byPlace.map(([k, row]) => [k, { ...row }])), windows: new Map(saved.windows.map(([k, row]) => [k, { ...row }])) });
    }
    this.events = snap.events.map((e) => ({ ...e }));
    this.accountHistory = new Map(snap.accountHistory.map(([account, list]) => [account, list.map((e) => ({ ...e }))]));
    this.basisCache.clear();
    this.basisDay = this.simDate;
    this.presetDay = null;
    this.settleMark = null;
    this.dirty = false;
  }
}
