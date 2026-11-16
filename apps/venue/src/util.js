// Small shared helpers: dates on the simulated clock, money in integer cents, API errors.

export const DAY_MS = 86400000;
export const isoToMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
export const msToIso = (ms) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso, n) => msToIso(isoToMs(iso) + n * DAY_MS);
export const diffDays = (a, b) => Math.round((isoToMs(a) - isoToMs(b)) / DAY_MS);
export const isIsoDate = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(isoToMs(x)) && msToIso(isoToMs(x)) === x;

// Money is held as whole cents everywhere inside the venue. Dollars appear only at the API edge.
export const toCents = (dollars) => Math.round(dollars * 100);
export const toDollars = (cents) => Math.round(cents) / 100;
export const fmt = (cents) => `$${toDollars(cents).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Prices are held as whole thousandths of a dollar per $1 of payout.
export const costOf = (sizeCents, priceMilli) => Math.round((sizeCents * priceMilli) / 1000);

const HTTP_STATUS = {
  not_found: 404, bad_request: 400, quote_expired: 410, quote_used: 409, closed_for_sale: 409, no_fill_tier: 409,
  limit_reached: 409, insufficient_funds: 402, locked: 409, not_owner: 403, not_allowed: 403, match_failed: 409, maker_stopped: 409,
  unauthorized: 401, data_unavailable: 404, busy: 503,
};

export class VenueError extends Error {
  // status: an HTTP status in place of the code's usual one (the live faucet answers `locked` with 429).
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status ?? HTTP_STATUS[code] ?? 400;
  }
}
export const fail = (code, message, status) => {
  throw new VenueError(code, message, status);
};

// Live mode (API version 4) shows money in the test token, not in dollars. The engine writes its sentences once,
// in dollars; this turns one into the live wording: "$1,234.50" -> "1,234.50 tUSDC", "per $1" -> "per 1 tUSDC".
export const liveText = (text, token = 'tUSDC') => String(text)
  .replace(/(\$\d[\d,]*\.\d{2}) test dollars?/g, '$1')
  .replace(/\$(\d[\d,]*\.\d{2})/g, `$1 ${token}`)
  .replace(/\$1(?![\d,]|\.\d)/g, `1 ${token}`)
  .replace(/test dollars?/g, token)
  .replace(/simulated day/g, 'UTC day')
  .replace(/simulated date/g, 'date');
