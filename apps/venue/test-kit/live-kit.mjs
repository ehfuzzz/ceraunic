// Helpers for the live-mode tests. Not a test file. Nothing here touches the network: `fakePower` stands in for
// NASA POWER and answers the same two requests with made-up weather that is the same on every run.

import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LiveVenue } from '../src/live/live.js';
import { PowerSource, POWER } from '../src/live/power.js';
import { cellOf } from '../src/cells.js';

const DAY = 86400000;
const HOUR = 3600000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const hash01 = (n) => {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};
const r2 = (x) => Math.round(x * 100) / 100;
const cellSalt = (cell) => Math.round(cell.lat * 2) * 1009 + Math.round((cell.lon + 180) / 0.625) * 7;

// The made-up weather. One number per cell, parameter and day (or hour), with two decimals like POWER's.
function dailyValue(cell, name, dayMs) {
  const d = Math.round(dayMs / DAY);
  const u = (k) => hash01(d * 31 + k * 7919 + cellSalt(cell));
  const season = Math.sin((2 * Math.PI * (d - 110)) / 365.25) * (cell.lat >= 0 ? 1 : -1);
  const tmax = 26 - Math.abs(cell.lat) * 0.3 + 10 * season + 8 * (u(1) - 0.5);
  const wet = u(3) < 0.35;
  const rain = wet ? 30 * u(4) ** 2 : 0;
  const cloud = 100 * u(7);
  switch (name) {
    case 'T2M_MAX': return r2(tmax);
    case 'T2M_MIN': return r2(tmax - 6 - 4 * u(2));
    case 'PRECTOTCORR': return r2(rain);
    case 'PRECSNO': return r2(tmax < 4 && wet ? rain * 0.8 : 0);
    case 'WS10M_MAX': return r2(2 + 8 * u(5) ** 2);
    case 'RH2M': return r2(50 + 45 * u(6));
    case 'CLOUD_AMT': return r2(cloud);
    case 'ALLSKY_SFC_SW_DWN': return r2((2 + 2 * (1 + season)) * (1 - 0.7 * (cloud / 100)));
    case 'PS': return r2(101 + 1.5 * (u(8) - 0.5));
    default: throw new Error(`fake POWER has no daily ${name}`);
  }
}
function hourlyValue(cell, name, hourMs) {
  const h = Math.round(hourMs / HOUR);
  const u = (k) => hash01(h * 37 + k * 6151 + cellSalt(cell) + 17);
  const season = Math.sin((2 * Math.PI * (h / 24 - 110)) / 365.25) * (cell.lat >= 0 ? 1 : -1);
  const temp = 18 - Math.abs(cell.lat) * 0.3 + 10 * season + 4 * Math.sin((2 * Math.PI * ((h % 24) - 15)) / 24) + 3 * (u(1) - 0.5);
  const wet = u(2) < 0.1;
  const rain = wet ? 6 * u(3) ** 2 : 0;
  switch (name) {
    case 'T2M': return r2(temp);
    case 'PRECTOTCORR': return r2(rain);
    case 'WS10M': return r2(1 + 6 * u(4) ** 2);
    case 'PS': return r2(101 + (u(5) - 0.5));
    case 'PRECSNO': return r2(temp < 3 && wet ? rain : 0);
    default: throw new Error(`fake POWER has no hourly ${name}`);
  }
}

// A stand-in for NASA POWER. clock: { ms }. lag: how many days behind real time each kind of value is published
// (a day D is in an answer once today >= D + lag); the defaults are the delays measured on the real service.
// holes: `${name}|${YYYY-MM-DD}` or `${name}|${YYYY-MM-DDTHH}` that are never published. down: true makes every
// request fail. -> { fetchText, calls, value(kind, cell, name, 'YYYY-MM-DD' or 'YYYY-MM-DDTHH') }
export function fakePower({ clock, lag = {}, holes = new Set() } = {}) {
  const lags = { daily: 3, hourly: 2, ALLSKY_SFC_SW_DWN: 9, CLOUD_AMT: 75, ...lag };
  const fake = { calls: [], down: false, lag: lags, holes };
  const stamp = (text) => Date.UTC(Number(text.slice(0, 4)), Number(text.slice(4, 6)) - 1, Number(text.slice(6, 8)));
  fake.value = (kind, cell, name, when) => (kind === 'daily' ? dailyValue(cell, name, Date.parse(`${when}T00:00:00Z`)) : hourlyValue(cell, name, Date.parse(`${when}:00:00Z`)));
  fake.fetchText = async (url) => {
    assert.ok(url.startsWith('https://power.larc.nasa.gov/api/temporal/'), `a request left for ${url}`);
    const at = new URL(url);
    const kind = at.pathname.includes('/hourly/') ? 'hourly' : 'daily';
    fake.calls.push({ kind, url, at: clock.ms });
    if (fake.down) throw new Error('the fake data source is down');
    const q = at.searchParams;
    assert.equal(q.get('format'), 'CSV');
    if (kind === 'hourly') assert.equal(q.get('time-standard'), 'UTC');
    const lat = Number(q.get('latitude'));
    const lon = Number(q.get('longitude'));
    const cell = cellOf(lat, lon);
    assert.deepEqual([cell.lat, cell.lon], [lat, lon], 'the request is for the centre of a cell');
    const names = q.get('parameters').split(',');
    const today = Date.parse(`${iso(clock.ms)}T00:00:00Z`);
    const lines = ['-BEGIN HEADER-', 'made-up weather for tests', '-END HEADER-', `YEAR,MO,DY,${kind === 'hourly' ? 'HR,' : ''}${names.join(',')}`];
    const step = kind === 'daily' ? DAY : HOUR;
    for (let ms = stamp(q.get('start')); ms < stamp(q.get('end')) + DAY; ms += step) {
      const day = Math.floor(ms / DAY) * DAY;
      const when = new Date(ms);
      const label = kind === 'daily' ? iso(ms) : when.toISOString().slice(0, 13);
      const values = names.map((name) => {
        const behind = lags[name] ?? lags[kind];
        if (day + behind * DAY > today || holes.has(`${name}|${label}`)) return '-999.0';
        return String(kind === 'daily' ? dailyValue(cell, name, ms) : hourlyValue(cell, name, ms));
      });
      lines.push(`${when.getUTCFullYear()},${when.getUTCMonth() + 1},${when.getUTCDate()},${kind === 'hourly' ? `${when.getUTCHours()},` : ''}${values.join(',')}`);
    }
    return lines.join('\r\n');
  };
  return fake;
}

export const NAMED = [
  { id: 'london', code: 'LON', name: 'London', country: 'UK', lat: 51.507, lon: -0.128, tz: 'Europe/London' },
  { id: 'newyork', code: 'NYC', name: 'New York', country: 'USA', lat: 40.713, lon: -74.006, tz: 'America/New_York' },
  { id: 'tokyo', code: 'TYO', name: 'Tokyo', country: 'Japan', lat: 35.69, lon: 139.692, tz: 'Asia/Tokyo' },
];

// A live venue on made-up weather with a clock the test moves by hand. `at`: the first instant, UTC.
// dir: where cell tables and the state file go (left out: a fresh temporary folder).
// -> { live, venue, clock, fake, source, dir, statePath, waits }
export function makeLive({ at = '2026-11-11T10:00:00Z', dir = mkdtempSync(join(tmpdir(), 'venue-live-')), state = false, fake = null, lag, holes, options = {} } = {}) {
  const clock = fake?.clock ?? { ms: Date.parse(at) };
  const power = fake ?? fakePower({ clock, lag, holes });
  power.clock = clock;
  const waits = [];
  const source = new PowerSource({ dir: join(dir, 'cache'), fetchText: power.fetchText, now: () => clock.ms, sleep: async (ms) => { waits.push(ms); } });
  const statePath = state ? join(dir, 'state.json') : null;
  const live = new LiveVenue({ source, statePath, cities: NAMED, now: () => clock.ms, options });
  return { live, venue: live.venue, clock, fake: power, source, dir, statePath, waits };
}

export const setClock = (clock, at) => { clock.ms = Date.parse(at); };

// Ask the way the server does: load what the call needs, then call the engine.
export async function liveAsk(live, { account, market, place, line, window, side = 'yes', size }) {
  await live.prepare([{ place, market, window }]);
  return live.venue.rfq({ account, market, place, line, window, side, size });
}

// Ask and take the house quote in full. -> the position view
export async function liveBuy(live, leg) {
  const request = await liveAsk(live, leg);
  const quote = request.quotes.find((q) => q.maker === (leg.maker ?? 'house'));
  assert.ok(quote, `no ${leg.maker ?? 'house'} quote on ${request.legs[0].contractKey}`);
  return live.venue.accept(request.requestId, { quoteId: quote.quoteId, size: Math.min(leg.size, quote.maxSize) }).positions[0];
}

// A funded test account.
export function fundedAccount(live) {
  const session = live.openSession();
  live.venue.faucet({ account: session.account });
  return session;
}

// The suggested line nearest a 40% chance for a market, place and window (loading the cell first).
export async function liveLine(live, market, place, window, pick = -1) {
  await live.prepare([{ place, market, window }]);
  const query = typeof window === 'string' ? { place, window } : window.hours !== undefined ? { place, start: window.start, hours: window.hours } : window.code ? { place, window: window.code } : { place, start: window.start, days: window.days };
  const { lines } = live.venue.marketDetail(market, query);
  assert.ok(lines.length, `no suggested line for ${market} at ${place}`);
  return lines.at(pick).line;
}

export { POWER };
