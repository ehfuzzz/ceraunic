// The live testnet around the engine (API.md version 4). Node only.
//
// The engine (src/venue.js) is synchronous and reads weather through has(id) / get(id). This file does what has to
// wait or touch the disk: it loads a grid cell's record from NASA POWER before the engine is asked about a new
// cell, makes and checks account tokens, refreshes cells that have open positions, lets the engine settle what has
// its data, and writes the whole state to one file after every change so a restart loses nothing.
//
// The forecast (method G-1.0, src/forecast-world.js). Handed a GeosSource (src/live/geos.js) and the fitted models,
// the house prices day windows that start inside the forecast's reach from the newest GEOS FP run a maker could
// read. Before the engine is asked about such a contract, `prepare` loads the cell's run (from disk, or from NASA,
// waiting at most LIVE.forecastWaitMs; the load goes on after that, and the price answer says `forecastLoading`
// with a `retryAfter` until it lands). When no run can be had the engine refuses the sale (data_unavailable)
// instead of selling it at the past-weather price.
//
// Loading ahead. The timer (and the first turn after a start) loads the newest readable run, in the background,
// for the cells with open positions, the cells asked about in the last 48 hours and the named places' cells, in
// that order: at most LIVE.aheadMaxCells cells a run, one background job at a time, one background request at a
// time with a pause after each (src/live/geos.js). A visitor's own load always goes first.

import { MAKER_SEED } from '../makers.js';
import { outsideSeeds, fundNewMakers } from './outside-makers.js';
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Venue } from '../venue.js';
import { windowFromSpec } from '../catalogue.js';
import { cellFromId } from '../cells.js';
import { readPlaces } from '../loader.js';
import { fail, msToIso } from '../util.js';
import { makeWorldForecast } from '../forecast-world.js';
import { VARS_FOR, readableRuns, runIdOf, runTimeText } from './geos.js';

const HOUR = 3600000;
export const LIVE = {
  maxSessions: 50000,
  maxNewCellsPerRequest: 4,
  cycleMs: 15 * 60000, // how often the timer looks at the clock and at cells due a refresh
  refreshWaitingMs: 6 * HOUR, // a cell with a contract waiting for data
  refreshOpenMs: 24 * HOUR, // a cell with open positions whose windows have not ended
  forecastWaitMs: 8000, // how long a request waits for a forecast run to load before it answers "loading"
  forecastPollSeconds: 5, // `retryAfter` while a forecast loads: when to ask again
  aheadMaxCells: 60, // cells loaded ahead per forecast run, at most (a cap on what a public server asks NASA for)
  askedKeepMs: 48 * HOUR, // a cell asked about is loaded ahead for this long after
};

const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

export class LiveVenue {
  // source: a PowerSource (src/live/power.js). statePath: the state file, or null to keep nothing (tests).
  // cities: the named places (left out: data/places.json). now: the clock, also handed to the engine.
  // options: passed on to the Venue (seed, makers, publicDeposits, houseMethod).
  // forecastSource: a GeosSource (src/live/geos.js), and forecastModels: data/world-forecast/models.json parsed. Both
  // are needed for method G-1.0; without them close-in contracts are priced from past weather (tier B), as before.
  constructor({ source, statePath = null, cities = readPlaces(), now = Date.now, log = () => {}, options = {}, forecastSource = null, forecastModels = null }) {
    this.source = source;
    this.statePath = statePath;
    this.now = now;
    this.log = log;
    this.forecastSource = forecastSource;
    this.forecastModels = forecastModels;
    const forecast = forecastSource && forecastModels
      ? makeWorldForecast({ runFor: (id) => forecastSource.runFor(id, now()), tableFor: (id) => source.tables.get(id), models: forecastModels, now })
      : options.forecast ?? null;
    // Is the cell's forecast loading now? -> { retryAfter } (seconds) or null. Read by the engine when it has no
    // forecast price, so the answer can say "loading" instead of "not available".
    if (forecast && forecastSource) forecast.loading = (placeId) => (forecastSource.loadingFor(placeId) ? { retryAfter: LIVE.forecastPollSeconds } : null);
    this.venue = new Venue({ ...options, forecast, mode: 'live', now, data: { cities, tables: source.tables, hourly: source.hourlyTables } });
    this.refreshedAt = new Map(); // `${kind}|${cell id}` -> when it was last refreshed
    this.timer = null;
    this.saves = 0;
    // Public mode sets these two (src/live/public.js has the numbers); 0 keeps the local behaviour.
    this.saveEveryMs = 0; // write the state file at most this often; 0: after every change
    this.dailyCopies = 0; // keep this many dated copies of the state file beside it; 0: none
    this.lastSaveAt = -Infinity;
    this.saveTimer = null;
    this.copiedDay = null;
    this.lastSettleCheck = null; // when the engine last looked at the clock and at what can settle
    this.asked = new Map(); // cell id -> { cell, at }: cells asked about with a reading the forecast serves
    this.ahead = { runId: null, tried: new Set(), job: null }; // loading ahead: the run, the cells tried for it
  }

  // Build, put the saved state back (loading the cells its contracts sit in), and catch up with the clock.
  // config.outsideMakers: the checked makers file (src/live/outside-makers.js); each is added to the makers and its
  // starting collateral is minted once, when the state file does not hold it yet.
  static async start(config) {
    const outside = config.outsideMakers ?? [];
    const options = outside.length ? { ...config.options, makers: [...(config.options?.makers ?? MAKER_SEED), ...outsideSeeds(outside)] } : config.options;
    const live = new LiveVenue({ ...config, options });
    const known = new Set();
    if (live.statePath && existsSync(live.statePath)) {
      let snap;
      try {
        snap = JSON.parse(readFileSync(live.statePath, 'utf8'));
      } catch (error) {
        throw new Error(`The state file ${live.statePath} cannot be read (${error.message}). It was left as it is; move it away to start empty.`);
      }
      for (const contract of snap.contracts ?? []) {
        const cell = cellFromId(contract.placeId);
        if (!cell) continue;
        await live.source.ensure('daily', cell);
        if (live.usesHourly(contract.market, contract.window)) await live.source.ensure('hourly', cell);
      }
      for (const m of snap.makers ?? []) known.add(m.id);
      live.venue.restore(snap);
      live.log(`state restored from ${live.statePath}: ${live.venue.positions.size} positions, ${live.venue.wallets.size} accounts, date ${live.venue.simDate}`);
    }
    const funded = fundNewMakers(live.venue, outside, known);
    if (funded.length) live.log(`outside makers funded at first start: ${funded.join(', ')}`);
    if (outside.length) live.log(`outside makers: ${outside.map((m) => m.id).join(', ')}`);
    live.tick();
    live.save();
    return live;
  }

  usesHourly(marketId, window) {
    const reading = this.venue.catalogue.get(marketId)?.reading;
    return Boolean(reading && (reading.hourlyOnly || (reading.hours && window?.kind === 'hours')));
  }

  // Bring the engine up to the real date and let it settle what has its data.
  tick() {
    const out = this.venue.tick();
    this.lastSettleCheck = new Date(this.now()).toISOString();
    return out;
  }

  // GET /healthz: counts only, nothing about any account.
  health() {
    const { venue, source } = this;
    let positionsOpen = 0;
    for (const position of venue.positions.values()) if (position.status === 'open') positionsOpen++;
    // Usage since the testnet began (venue.stats survives restarts): how much the venue is used, by nobody in particular.
    const s = venue.stats;
    const usage = { requests: s.requests, quotes: s.quotes, outsideQuotes: s.outsideQuotes ?? 0, fills: s.filled, positions: venue.positions.size, makers: [...venue.makers.values()].filter((m) => m.keyHash).length };
    return {
      today: venue.simDate, accounts: venue.sessions.size, positionsOpen, usage,
      cellsOnDisk: source.diskCount?.() ?? 0, cellsInMemory: source.memory ? source.memory.daily.size + source.memory.hourly.size : 0,
      lastSettleCheck: this.lastSettleCheck, lastSourceError: source.lastError ?? null,
      ...(this.forecastSource ? { forecast: this.forecastHealth() } : {}), // only on a server with a forecast source
    };
  }

  // The forecast part of GET /healthz: the method, what it serves, the newest run any cell has loaded, the last error.
  forecastHealth() {
    const f = this.forecastSource;
    const served = this.venue.forecast?.served?.() ?? [];
    return {
      method: served.length ? 'G-1.0' : null, served, modelsAsOf: this.forecastModels?.asOf ?? null,
      newestRun: f?.newestRun ? runTimeText(f.newestRun) : null, lastError: f?.lastError ?? null,
    };
  }

  // ---------- accounts ----------

  // POST /api/session: a new test account and the token that speaks for it. Only the token's hash is kept.
  openSession() {
    if (this.venue.sessions.size >= LIVE.maxSessions) fail('data_unavailable', 'The testnet has as many test accounts as it holds. Try again later.', 503);
    const account = `0x${randomBytes(20).toString('hex')}`;
    const token = randomBytes(32).toString('hex');
    this.venue.openSession(hashToken(token), account);
    return { account, token };
  }

  // The account a request speaks for, from its Authorization header. -> the account, or null.
  accountOf(authorization) {
    const m = /^Bearer\s+([0-9a-f]{64})$/.exec(String(authorization ?? ''));
    return m ? this.venue.accountOfSession(hashToken(m[1])) : null;
  }

  // An account-changing call: it needs a valid token, and the token of the account it acts for.
  // wanted: the account the call acts for, or '*' when any test account may make it.
  authorize(authorization, wanted) {
    const account = this.accountOf(authorization) ?? fail('unauthorized', 'This call needs the token of a test account. Open a session first (POST /api/session).');
    if (typeof wanted === 'string' && wanted !== '*' && wanted !== account) fail('not_owner', 'This token belongs to another account.');
    return account;
  }

  // ---------- cells ----------

  // Load what a call needs before the engine runs it: the daily record of every cell it names and, for an hourly
  // contract, the hourly record. needs: [{ place, market, window }] as the call sent them.
  // onNewCell: called before each record that has to be fetched (public mode counts them per visitor; it may throw).
  async prepare(needs, { onNewCell = null } = {}) {
    const { venue, source } = this;
    let opened = 0;
    for (const need of needs.slice(0, 60)) {
      if (!venue.catalogue.get(need.market)) continue; // no such market: the engine says so, and nothing is loaded for it
      let found;
      try {
        found = venue.locate(need.place ?? venue.catalogue.named[0]?.id);
      } catch {
        continue; // bad coordinates: the engine says so in its own words
      }
      if (!found) continue;
      const window = windowFromSpec(need.window);
      const kinds = ['daily'];
      if (this.usesHourly(need.market, window)) kinds.push('hourly');
      for (const kind of kinds) {
        if (source.has(kind, found.cell.id)) continue;
        if (++opened > LIVE.maxNewCellsPerRequest) fail('data_unavailable', `One request may open at most ${LIVE.maxNewCellsPerRequest} new weather records. Ask for fewer new places at a time.`);
        onNewCell?.();
        await source.ensure(kind, found.cell);
        this.refreshedAt.set(`${kind}|${found.cell.id}`, this.now());
      }
      if (this.forecastSource && VARS_FOR[need.market]) {
        this.asked.delete(found.cell.id);
        this.asked.set(found.cell.id, { cell: found.cell, at: this.now() });
        while (this.asked.size > 5000) this.asked.delete(this.asked.keys().next().value);
      }
      if (this.needsForecast(need.market, found.cell, window)) {
        // Asking again while the cell's load runs (the screen asks every few seconds) opens nothing new.
        if (!this.forecastSource.loadingFor(found.cell.id)) {
          if (++opened > LIVE.maxNewCellsPerRequest) fail('data_unavailable', `One request may open at most ${LIVE.maxNewCellsPerRequest} new weather records. Ask for fewer new places at a time.`);
          onNewCell?.();
        }
        await this.loadForecast(found.cell, VARS_FOR[need.market]);
      }
    }
  }

  // Does a call about this market, cell and window (null: every window the market lists) need the cell's forecast
  // run, and is that run not loaded yet?
  needsForecast(marketId, cell, window) {
    const { venue, forecastSource } = this;
    const vars = VARS_FOR[marketId];
    if (!forecastSource || !vars || !venue.forecast?.required) return false;
    if (window && window.kind === 'hours') return false;
    const wanted = window
      ? venue.forecast.required({ placeId: cell.id, readingId: marketId, line: 0, start: window.start, days: window.days, simDate: venue.simDate })
      : (venue.forecast.served?.() ?? []).includes(marketId);
    if (!wanted) return false;
    // The newest run a maker could read now, among those the server last listed (the clock alone before any list).
    const [runMs] = readableRuns(this.now(), forecastSource.listed?.runs ?? null);
    return runMs === undefined ? !forecastSource.runFor(cell.id, this.now()) : !forecastSource.hasRun(cell.id, runMs, vars);
  }

  // Load the newest readable run for a cell, waiting at most LIVE.forecastWaitMs. A failure or a slow load is not
  // thrown here: the engine then refuses what needed the forecast (and says so), and /healthz shows the error.
  async loadForecast(cell, vars) {
    const { forecastSource, venue } = this;
    const before = forecastSource.runFor(cell.id, this.now())?.runMs ?? null;
    const job = forecastSource.ensure(cell, vars).then((run) => {
      if (run && (run.runMs !== before || run.vars.length)) venue.dataChanged(); // prices cached from before the run must go
      return run;
    });
    job.catch((error) => this.log(`forecast ${cell.id}: ${error.message}`));
    let timer;
    const late = new Promise((done) => {
      timer = setTimeout(done, LIVE.forecastWaitMs);
      timer.unref?.();
    });
    try {
      await Promise.race([job, late]);
    } catch {
      // noted by the source; the engine refuses
    } finally {
      clearTimeout(timer);
    }
  }

  // Load ahead: the newest readable run for the cells with open positions, then those asked about in the last 48
  // hours (newest first), then the named places; at most LIVE.aheadMaxCells cells tried per run, one job at a time.
  // Not awaited by the timer. -> the job's promise ({ loaded, failed, requests }), or null when there is nothing to do.
  async forecastAhead() {
    const { forecastSource: f, venue } = this;
    if (!f || !this.forecastModels || this.ahead.job) return null;
    const vars = [...new Set((venue.forecast?.served?.() ?? []).flatMap((id) => VARS_FOR[id] ?? []))];
    if (!vars.length) return null;
    const [runMs] = readableRuns(this.now(), await f.listing());
    if (runMs === undefined || this.ahead.job) return null;
    const runId = runIdOf(runMs);
    if (this.ahead.runId !== runId) this.ahead = { runId, tried: new Set(), job: null };
    const cells = new Map();
    const add = (cell) => cell && !cells.has(cell.id) && cells.set(cell.id, cell);
    for (const contract of venue.unsettled) if (contract.positions.some((p) => p.status === 'open')) add(cellFromId(contract.placeId));
    const since = this.now() - LIVE.askedKeepMs;
    for (const [id, row] of this.asked) if (row.at < since) this.asked.delete(id);
    for (const { cell } of [...this.asked.values()].reverse()) add(cell);
    for (const place of venue.catalogue.named ?? []) {
      try {
        add(venue.locate(place.id)?.cell);
      } catch {
        // a named place outside the grid: nothing to load
      }
    }
    const room = LIVE.aheadMaxCells - this.ahead.tried.size;
    const todo = [...cells.values()].filter((c) => !this.ahead.tried.has(c.id) && !f.hasRun(c.id, runMs, vars)).slice(0, Math.max(0, room));
    if (!todo.length) return null;
    for (const c of todo) this.ahead.tried.add(c.id);
    const job = f.loadMany(todo, runMs, vars).then((out) => {
      if (out.loaded) venue.dataChanged();
      this.log(`forecast ahead ${runId}: ${out.loaded} cells loaded, ${out.failed} failed, ${out.requests} requests`);
      return out;
    }).finally(() => {
      if (this.ahead.job === job) this.ahead.job = null;
    });
    this.ahead.job = job;
    return job;
  }

  // Refresh the cells that hold open positions: every 6 hours while one of their contracts waits for data, once a
  // day otherwise. Then let the engine settle what has its values. -> how many tables gained days.
  async refreshDue() {
    const { venue, source } = this;
    const due = new Map(); // `${kind}|${cell id}` -> { kind, cell, waiting }
    for (const contract of venue.unsettled) {
      if (!contract.positions.some((p) => p.status === 'open')) continue;
      const cell = cellFromId(contract.placeId);
      if (!cell) continue;
      const kind = venue.catalogue.usesHourly(contract.reading, contract.window) ? 'hourly' : 'daily';
      const key = `${kind}|${cell.id}`;
      const row = due.get(key) ?? { kind, cell, waiting: false };
      row.waiting ||= contract.window.end < venue.simDate;
      due.set(key, row);
    }
    let gained = 0;
    for (const [key, { kind, cell, waiting }] of due) {
      const last = this.refreshedAt.get(key) ?? -Infinity;
      if (this.now() - last < (waiting ? LIVE.refreshWaitingMs : LIVE.refreshOpenMs)) continue;
      this.refreshedAt.set(key, this.now());
      if (await source.refresh(kind, cell)) gained++;
    }
    if (gained) venue.dataChanged();
    return gained;
  }

  // One turn of the timer: the clock, the refreshes, settlement, the state file.
  async cycle() {
    this.forecastAhead().catch((error) => this.log(`forecast ahead failed: ${error.message}`));
    const out = this.tick();
    await this.refreshDue();
    const after = this.tick();
    for (const key of ['settled', 'voided', 'withdrawalsPaid', 'marginCalls', 'stopped']) out[key].push(...after[key]);
    out.rolled ||= after.rolled;
    this.save();
    return out;
  }

  // The timer, and one turn right away (after a restart the records of cells with open positions are stale).
  startTimer(everyMs = LIVE.cycleMs) {
    setTimeout(() => this.cycle().catch((error) => this.log(`cycle failed: ${error.message}`)), 1000).unref?.();
    this.timer = setInterval(() => this.cycle().catch((error) => this.log(`cycle failed: ${error.message}`)), everyMs);
    this.timer.unref?.();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.save({ force: true });
  }

  // ---------- the state file ----------

  // Write the state if anything changed since the last write. The file is replaced in one step, so a crash leaves
  // either the old state or the new one, never half of each. With saveEveryMs set, writes are at most that far
  // apart: a change inside the gap is written by a timer when the gap ends, or by stop() (`force`) at once.
  save({ force = false } = {}) {
    if (!this.statePath || !this.venue.dirty) return false;
    if (!force && this.saveEveryMs > 0) {
      const wait = this.lastSaveAt + this.saveEveryMs - Date.now();
      if (wait > 0) {
        this.saveTimer ??= setTimeout(() => {
          this.saveTimer = null;
          try {
            this.save({ force: true });
          } catch (error) {
            this.log(`state write failed: ${error.message}`);
          }
        }, wait);
        this.saveTimer.unref?.();
        return false;
      }
    }
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    mkdirSync(dirname(this.statePath), { recursive: true });
    writeFileSync(`${this.statePath}.tmp`, JSON.stringify(this.venue.snapshot()));
    renameSync(`${this.statePath}.tmp`, this.statePath);
    this.venue.dirty = false;
    this.lastSaveAt = Date.now();
    this.saves++;
    if (this.dailyCopies > 0) this.copyDaily();
    return true;
  }

  // One dated copy of the state file a UTC day (`live-state-2026-11-12.json` beside `live-state.json`), taken at
  // the day's first write; the newest `dailyCopies` are kept. A failure here never stops a save.
  copyDaily() {
    const day = msToIso(this.now());
    if (day === this.copiedDay) return;
    try {
      const dir = dirname(this.statePath);
      const stem = basename(this.statePath).replace(/\.json$/, '');
      const copy = join(dir, `${stem}-${day}.json`);
      if (!existsSync(copy)) {
        copyFileSync(this.statePath, `${copy}.tmp`);
        renameSync(`${copy}.tmp`, copy);
      }
      const dated = readdirSync(dir).filter((name) => name.startsWith(`${stem}-`) && /^-\d{4}-\d{2}-\d{2}\.json$/.test(name.slice(stem.length))).sort();
      for (const name of dated.slice(0, Math.max(0, dated.length - this.dailyCopies))) unlinkSync(join(dir, name));
      this.copiedDay = day;
    } catch (error) {
      this.log(`daily state copy failed: ${error.message}`);
    }
  }
}
