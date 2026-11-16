// Shared test helpers. Not a test file.

import assert from 'node:assert/strict';
import { Venue } from '../src/venue.js';
import { loadData } from '../src/catalogue.js';
import { isoToMs, DAY_MS } from '../src/util.js';
import { makeHourlyTable } from '../src/hourly.js';
import { makeRng } from '../../demo-cleared/engine.js';

// A venue with a wall clock the test moves by hand. No forecast method unless the test hands one in.
export function makeVenue(options = {}) {
  const clock = { ms: 1000000 };
  const venue = new Venue({ now: () => clock.ms, forecast: null, ...options });
  return { venue, clock };
}

export const cents = (dollars) => Math.round(dollars * 100);

export function assertConserved(venue, label = '') {
  const ledgers = venue.ledgers();
  assert.equal(ledgers.total, ledgers.expected, `money not conserved ${label}`);
}

export const throwsCode = (fn, code) => assert.throws(fn, (error) => error.code === code, `expected error ${code}`);

export const COLUMNS = ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'swing'];

// A copy of the data where `change(table, dayIndexOf)` may edit the columns. The original is left alone.
export function copyData(change) {
  const { cities, tables } = loadData();
  const copy = new Map();
  for (const city of cities) {
    const table = tables.get(city.id);
    if (!table) continue;
    const next = { ...table };
    for (const key of COLUMNS) next[key] = [...table[key]];
    change(next, (date) => Math.round((isoToMs(date) - isoToMs(next.start)) / DAY_MS));
    copy.set(city.id, next);
  }
  return { cities, tables: copy };
}

// A made-up hourly station table, the same every run: a seasonal and daily temperature cycle, showers, wind with
// some gusts, drifting pressure. Runs from 2015-01-01T00 to the end of `end`.
export function syntheticHourly(place, { end = '2026-10-31', seed = 11 } = {}) {
  const rng = makeRng(seed);
  const n = Math.round((isoToMs(end) - isoToMs('2015-01-01')) / 3600000) + 24;
  const columns = { temp: [], rain: [], wind: [], gust: [], pres: [] };
  let pres = 1013;
  let wet = false;
  for (let i = 0; i < n; i++) {
    const hour = i % 24;
    columns.temp.push(Math.round((12 + 11 * Math.sin((2 * Math.PI * (i / 24 - 110)) / 365.25) + 4 * Math.sin((2 * Math.PI * (hour - 15)) / 24) + 6 * (rng() - 0.5)) * 10) / 10);
    wet = rng() < (wet ? 0.6 : 0.04);
    columns.rain.push(wet ? Math.round(rng() * rng() * 1200) / 100 : 0);
    const wind = Math.round(rng() * rng() * 45 * 10) / 10;
    columns.wind.push(wind);
    columns.gust.push(wind > 20 ? Math.round(wind * (1.3 + rng() * 0.5) * 10) / 10 : null);
    pres = Math.max(975, Math.min(1045, pres + (rng() - 0.5) * 2.4 + (1013 - pres) * 0.01));
    columns.pres.push(Math.round(pres * 10) / 10);
  }
  return makeHourlyTable({ place, station: 'TEST', start: '2015-01-01T00', n, ...columns });
}

// A window as the API wants it, from a preset code or { start, days }.
export const win = (w) => (typeof w === 'string' ? { code: w } : w);

// The suggested line nearest a 40% chance (the last one), for a market, place and window.
export function someLine(venue, market, place, window, pick = -1) {
  const query = typeof window === 'string' ? { place, window } : { place, start: window.start, days: window.days };
  const lines = venue.marketDetail(market, query).lines;
  assert.ok(lines.length, `no suggested line for ${market} ${place}`);
  return lines.at(pick).line;
}

export const ask = (venue, { account, market, place, line, window, side = 'yes', size, partner }) =>
  venue.rfq({ account, market, place, line, window: win(window), side, size, partner });

// Ask and accept in one step. Picks the house quote, a named maker's quote, or the best one.
export function buy(venue, { maker, ...leg }) {
  const request = ask(venue, leg);
  const quote = maker ? request.quotes.find((q) => q.maker === maker) : request.quotes[0];
  assert.ok(quote, `no ${maker ?? 'any'} quote on ${request.legs[0].contractKey}`);
  const result = venue.accept(request.requestId, { quoteId: quote.quoteId, size: Math.min(leg.size, quote.maxSize) });
  return { request, quote, position: result.positions[0], wallet: result.wallet };
}

// A hand-made quote from a manual maker, accepted in full.
export function sellFrom(venue, makerId, price, leg) {
  const request = ask(venue, leg);
  const { quote } = venue.makerQuote({ maker: makerId, requestId: request.requestId, price, maxSize: leg.size });
  return venue.accept(request.requestId, { quoteId: quote.quoteId }).positions[0];
}
