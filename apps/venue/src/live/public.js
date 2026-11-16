// Public mode of the live testnet (`--mode live --public`, API.md version 4.1). Node only.
//
// The server still listens on 127.0.0.1; a tunnel carries the public name to it. This file holds what a public
// address needs and local live mode does not: who a visitor is (a salted hash of their address, never the address),
// the limits per visitor per rolling hour, the headers every answer carries, and the request log line.

import { createHash, randomBytes } from 'node:crypto';
import { VenueError } from '../util.js';

// Every number of public mode in one place. A test hands createServer({ public: { limits: { ... } } }) to shrink them.
export const PUBLIC = {
  windowMs: 3600000, // the rolling hour
  limits: {
    sessions: 10, // new test accounts (POST /api/session)
    calls: 2400, // API calls of any kind (raised from 600 for the public launch, 2026-11-16: one quote can poll 30 times)
    newCells: 20, // loads of a weather record that is not yet on disk
  },
  maxVisitors: 20000, // the table of visitors; the one seen longest ago is dropped first
  saveEveryMs: 2000, // the state file is written at most this often
  dailyCopies: 7, // dated copies of the state file kept beside it
};

export const MAKER_DESK_CLOSED = 'The maker desk is closed on the public testnet.';
export const DEPOSITS_CLOSED = 'Vault deposits are closed on the public testnet.';

// This origin, plus the two Google Fonts hosts the page uses, and nothing else. No inline script or style.
export const CONTENT_POLICY = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
export const PUBLIC_HEADERS = {
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'content-security-policy': CONTENT_POLICY,
};
export const ROBOTS_TXT = 'User-agent: *\nDisallow: /\n';

// ---------- who is asking ----------

export const isLoopback = (address) => address === '::1' || /^(::ffff:)?127\.\d+\.\d+\.\d+$/.test(String(address ?? ''));

// One visitor per IPv4 address, and per /64 of IPv6 (one home or phone holds a whole /64 and can use any address in it).
export function normalAddress(raw) {
  let text = String(raw ?? '').trim().toLowerCase();
  if (text.startsWith('::ffff:') && text.includes('.')) text = text.slice(7);
  if (!text.includes(':')) return text;
  const [left, right = ''] = text.split('::');
  const head = left ? left.split(':') : [];
  const tail = right ? right.split(':') : [];
  const groups = text.includes('::') ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

const looksLikeAddress = (text) => /^[0-9a-f:.]{2,45}$/i.test(text) && /[.:]/.test(text);
const headerText = (value) => String(Array.isArray(value) ? value[0] : value ?? '').split(',')[0].trim();

// The visitor's address. Only a loopback peer (the tunnel, on this machine) may name someone else: its own edge
// header first (`X-Ceraunic-Visitor`, set by the Worker in front), then `CF-Connecting-IP`, then the first entry
// of `X-Forwarded-For`. Any other peer is its own socket address, whatever headers it sends.
export function visitorAddress(req, peer = req.socket?.remoteAddress) {
  if (isLoopback(peer)) {
    for (const name of ['x-ceraunic-visitor', 'cf-connecting-ip', 'x-forwarded-for']) {
      const named = headerText(req.headers?.[name]);
      if (named && looksLikeAddress(named)) return normalAddress(named);
    }
  }
  return normalAddress(peer);
}

// ---------- limits ----------

// A count over the rolling window, kept in 60 slots (one a minute for an hour), so a visitor costs a few hundred bytes.
const SLOTS = 60;
class Meter {
  constructor() {
    this.slots = new Uint16Array(SLOTS);
    this.last = -Infinity; // the newest slot number written or cleared
  }

  roll(slot) {
    if (slot - this.last >= SLOTS) this.slots.fill(0);
    else for (let s = this.last + 1; s <= slot; s++) this.slots[s % SLOTS] = 0;
    if (slot > this.last) this.last = slot;
  }

  total(slot) {
    this.roll(slot);
    let sum = 0;
    for (const n of this.slots) sum += n;
    return sum;
  }

  // The slot whose leaving the window brings the total under `limit`.
  freeingSlot(slot, limit) {
    let over = this.total(slot) - limit + 1;
    for (let s = slot - SLOTS + 1; s <= slot; s++) {
      over -= this.slots[((s % SLOTS) + SLOTS) % SLOTS];
      if (over <= 0) return s;
    }
    return slot;
  }
}

const waitWords = (seconds) => (seconds < 90 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`);
const LIMIT_TEXT = {
  calls: (limit, wait) => `Too many requests from your address: the testnet takes ${limit} an hour from one visitor. Try again in ${wait}.`,
  sessions: (limit, wait) => `Your address has opened ${limit} new test accounts in the last hour, the most allowed. Try again in ${wait}.`,
  newCells: (limit, wait) => `Your address has loaded ${limit} new weather records in the last hour, the most allowed. Pick a place that is already loaded, or try again in ${wait}.`,
};

export class Visitors {
  // config: PUBLIC, or a copy with smaller numbers. now: the clock. The salt is made here and lives in memory only,
  // so a visitor's hash means nothing after a restart and nothing outside this process.
  constructor({ config = PUBLIC, now = Date.now } = {}) {
    this.config = config;
    this.now = now;
    this.salt = randomBytes(32);
    this.slotMs = config.windowMs / SLOTS;
    this.table = new Map(); // visitor id -> { calls, sessions, newCells } meters, least recently seen first
  }

  // The salted hash that stands for an address everywhere (the table, the log).
  idOf(address) {
    return createHash('sha256').update(this.salt).update(String(address)).digest('hex').slice(0, 32);
  }

  // Count one use of `kind` for a visitor, or refuse it with 429 `rate_limited` and the seconds to wait.
  take(id, kind) {
    let row = this.table.get(id);
    if (row) this.table.delete(id);
    else row = {};
    this.table.set(id, row);
    while (this.table.size > this.config.maxVisitors) this.table.delete(this.table.keys().next().value);
    const meter = (row[kind] ??= new Meter());
    const limit = this.config.limits[kind];
    const at = this.now();
    const slot = Math.floor(at / this.slotMs);
    if (meter.total(slot) >= limit) {
      const retryAfter = Math.max(1, Math.ceil(((meter.freeingSlot(slot, limit) + SLOTS) * this.slotMs - at) / 1000));
      const error = new VenueError('rate_limited', LIMIT_TEXT[kind](limit, waitWords(retryAfter)), 429);
      error.retryAfter = retryAfter;
      throw error;
    }
    meter.slots[slot % SLOTS]++;
  }
}

// ---------- the request log ----------

// One line per API call: UTC time, visitor (first 10 hex of the hash), method, path, status, milliseconds.
// Never a body, a token or an address; a `token` in the query keeps its name and loses its value. So does `q`, the
// text of /api/places/resolve, which can be the coordinates of the visitor ("Use my location" sends them there).
export function logLine({ at, visitor, method, url, status, ms }) {
  const path = `${url.pathname}${url.search.replace(/([?&](?:token|q)=)[^&]*/gi, '$1')}`.slice(0, 300);
  return `${new Date(at).toISOString()} ${String(visitor).slice(0, 10)} ${method} ${path} ${status} ${ms}ms`;
}
