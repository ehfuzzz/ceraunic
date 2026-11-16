// Shared helpers: the API call, number formats, a tiny element builder, and small storage wrappers.

export class ApiError extends Error {
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}

// Where calls go. With a venue server behind the page they go to it with fetch. In the public demo build there is no
// server: boot.js installs the in-page engine (local-api.js) with useLocalApi, and calls go to it instead.
// mode.live: the server says state.mode is "live" (a testnet on real dates, with sessions); no mode means a replay on
// past weather. mode.token is the name of the test token (meta.network.token).
export const mode = { demo: false, local: null, live: false, token: 'tUSDC' };
export function useLocalApi(request) {
  mode.local = request;
  mode.demo = true;
}
// The bearer token of the test account (live mode only). app.js keeps it in localStorage under venue.token.
export const auth = { token: null };

// Every call goes to the same place and answers the same way. Errors carry the plain message.
export async function api(path, body) {
  const method = body === undefined ? 'GET' : 'POST';
  let ok, status, data = null;
  if (mode.local) {
    const r = await mode.local(method, `/api${path}`, body);
    ok = r.status >= 200 && r.status < 300; status = r.status; data = r.body;
  } else {
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (auth.token) headers.authorization = `Bearer ${auth.token}`;
    const opts = body === undefined ? { headers } : { method, headers, body: JSON.stringify(body) };
    let res;
    try { res = await fetch(`/api${path}`, opts); } catch { throw new ApiError('network', 'The venue server did not answer. Is it running?', 0); }
    try { data = await res.json(); } catch { /* an empty or non-JSON reply */ }
    ok = res.ok; status = res.status;
  }
  if (!ok) throw new ApiError(data?.error ?? 'error', data?.message ?? `The server answered ${status}.`, status);
  return data;
}

// Which version 4 routes the server has: places/resolve and risk. A version 4 server says so in meta.network (and state.mode
// "live" is always version 4). An older server and the static demo have neither route, so the page keeps the place picker
// and the past-years chart there. Nothing is probed: a request that fails would also show up in the browser console.
export const features = (meta) => {
  const v4 = !mode.demo && (mode.live || !!meta?.network);
  return { resolve: v4, risk: v4 };
};

export function qs(params) {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return s ? `?${s}` : '';
}

// ---------- formats ----------
const money2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

// money: with its unit ($ on the replay, "tUSDC" on the testnet). amt: the same, but bare on the testnet, for table
// cells whose column head names the token (see unitHead).
export const money = (x) => (!isNum(x) ? '–' : mode.live ? `${x < 0 ? '-' : ''}${money2.format(Math.abs(x))} ${mode.token}` : `${x < 0 ? '-' : ''}$${money2.format(Math.abs(x))}`);
export const amt = (x) => (!isNum(x) ? '–' : mode.live ? `${x < 0 ? '-' : ''}${money2.format(Math.abs(x))}` : money(x));
export const unitHead = () => (mode.live ? ` (${mode.token})` : '');
export const shortAddr = (a) => (/^0x[0-9a-fA-F]{40}$/.test(String(a ?? '')) ? `${a.slice(0, 6)}…${a.slice(-4)}` : String(a ?? ''));
export const whole = (x) => (isNum(x) ? int.format(x) : '–');
export const cents = (p) => (isNum(p) ? `${(p * 100).toFixed(1)}¢` : '–');
export const pct = (p) => (isNum(p) ? `${(p * 100).toFixed(1)}%` : '–');
export const pctOf = (x, dp = 1) => (isNum(x) ? `${x.toFixed(dp)}%` : '–'); // already a percent number
export const signedPct = (x) => (isNum(x) ? `${x > 0 ? '+' : ''}${x.toFixed(2)}%` : '–');
export const shares = (x) => (isNum(x) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(x) : '–');
export const tone = (x) => (isNum(x) && x !== 0 ? (x > 0 ? 'pos' : 'neg') : '');
// A gain or loss without colour: a triangle, the sign, and weight (a gain is bold). fmt turns the number into text.
export function delta(x, fmt = money) {
  if (!isNum(x)) return h('span', { class: 'delta' }, '–');
  if (x === 0) return h('span', { class: 'delta' }, fmt(0));
  const text = fmt(x);
  return h('span', { class: `delta ${x > 0 ? 'up' : 'down'}` }, h('span', { class: 'tri', 'aria-hidden': 'true' }, x > 0 ? '▲' : '▼'), ' ', x > 0 && !text.startsWith('+') ? `+${text}` : text);
}

export const sideText = (side) => (side === 'no' ? 'Pays if it does not happen' : 'Pays if it happens');
export const sideShort = (side) => (side === 'no' ? 'NO' : 'YES');

// Market status. A market is open for contracts, or listed only (tier C, no data source).
export const STATUS = { open: 'Open for quotes', listed: 'Listed, cannot be filled' };
// Contract status: a window that has started or lies beyond the data is closed for sale.
export const CONTRACT_STATUS = { open: 'Open for quotes', running: 'Running, closed for sale', settled: 'Settled', void: 'Void', closed: 'Closed for sale' };

export const unitText = (line, unit) => `${line}${unit ? ` ${unit}` : ''}`;

// What a reading measures, in plain words.
export const MEASURE = { level: 'The level over the window', intensity: 'The biggest single day', change: 'The biggest day-to-day change', run: 'The longest run of days' };

// ---------- categories ----------
// The one place that groups weather families into categories, and measures into sub-groups. Everything that lists
// markets (the Markets screen, the market page header, the bundle picker) reads these two lists.
export const CATEGORIES = [
  { id: 'temperature', label: 'Temperature', glyph: 'thermometer', families: ['heat', 'cold'] },
  { id: 'precipitation', label: 'Precipitation', glyph: 'raindrop', families: ['rain', 'snow'] },
  { id: 'dryness', label: 'Dryness', glyph: 'dry', families: ['dry'] },
  { id: 'wind', label: 'Wind and pressure', glyph: 'wind', families: ['wind', 'pressure'] },
  { id: 'sky', label: 'Sun and sky', glyph: 'sky', families: ['sun', 'cloud'] },
  { id: 'air', label: 'Air', glyph: 'air', families: ['humidity'] },
  { id: 'storms', label: 'Storms and disasters', glyph: 'storm', families: ['hail', 'lightning'] },
  { id: 'other', label: 'Other', glyph: 'other', families: [] }, // any family not named above
];
export const SUBGROUPS = [
  { id: 'level', label: 'Level', short: 'Level', measures: ['level'] },
  { id: 'velocity', label: 'How fast: velocity', short: 'How fast', measures: ['intensity', 'change'] },
  { id: 'runs', label: 'How long: runs', short: 'How long', measures: ['run'] },
];
export const categoryById = (id) => CATEGORIES.find((c) => c.id === id);
// A version 4 server names the category on the reading (category, categoryLabel); an older one does not, and the
// family map above decides. A category id nobody here knows is shown under the server's own label.
const dynamicCats = new Map();
export function categoryOf(reading) {
  if (reading?.category) {
    const known = categoryById(reading.category);
    if (known) return reading.categoryLabel ? { ...known, label: reading.categoryLabel } : known;
    if (!dynamicCats.has(reading.category)) dynamicCats.set(reading.category, { id: reading.category, label: reading.categoryLabel ?? reading.category, glyph: 'other', families: [] });
    return dynamicCats.get(reading.category);
  }
  return CATEGORIES.find((c) => c.families.includes(reading?.family)) ?? CATEGORIES[CATEGORIES.length - 1];
}
export const subgroupOf = (reading) => SUBGROUPS.find((s) => s.measures.includes(reading?.measure)) ?? SUBGROUPS.find((s) => s.short === reading?.measureLabel) ?? SUBGROUPS[0]; // a measure nobody named reads as a level
// "Level", "How fast" or "How long": the server's measureLabel, else from the measure.
export const measureShort = (reading) => reading?.measureLabel ?? subgroupOf(reading).short;
// Items (anything with a Reading, found by getReading) in category and sub-group order; empty groups are left out.
// -> [ { cat, count, subs: [ { sub, items } ] } ]
export function groupByCategory(items, getReading = (x) => x.reading ?? x) {
  const groups = new Map();
  for (const it of items) {
    const r = getReading(it), cat = categoryOf(r);
    if (!groups.has(cat.id)) groups.set(cat.id, { cat, count: 0, subs: SUBGROUPS.map((sub) => ({ sub, items: [] })) });
    const g = groups.get(cat.id);
    g.subs[SUBGROUPS.indexOf(subgroupOf(r))].items.push(it);
    g.count += 1;
  }
  const rank = (g) => { const i = CATEGORIES.findIndex((c) => c.id === g.cat.id); return i < 0 ? CATEGORIES.length - 1.5 : i; }; // unknown ids sit just before "Other"
  return [...groups.values()].sort((x, y) => rank(x) - rank(y)).map((g) => ({ ...g, subs: g.subs.filter((x) => x.items.length) }));
}

// Contract key MARKET@PLACE:LINE:WINDOW -> its four parts. The window is a preset code or START D DAYS (20251120D3).
export function parseKey(key) {
  const k = String(key ?? ''), at = k.indexOf('@');
  if (at < 0) return { market: k, place: '', line: '', window: '' };
  let rest = k.slice(at + 1), place;
  const cell = /^(c:-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?):/.exec(rest); // a point's id is its grid cell, "c:40.5,-74.375", and holds a colon
  if (cell) { place = cell[1]; rest = rest.slice(cell[0].length); } else { const i = rest.indexOf(':'); place = i < 0 ? rest : rest.slice(0, i); rest = i < 0 ? '' : rest.slice(i + 1); }
  const [line = '', ...win] = rest.split(':');
  return { market: k.slice(0, at), place, line, window: win.join(':') };
}
// ---------- hour windows ----------
// An hour window is { start: "YYYY-MM-DDTHH", hours } in a request, and a code like 20251112H09x5 in a contract key.
export const HOURS_CODE = /^(\d{4})(\d{2})(\d{2})H(\d{2})x(\d+)$/;
const pad2 = (n) => String(n).padStart(2, '0');
// { date: 'YYYY-MM-DD', hour, hours } from a Window object, a request body or a code; null when it is not an hour window.
export function hourParts(x) {
  if (!x) return null;
  const code = typeof x === 'string' ? x : x.code;
  let m = code && HOURS_CODE.exec(code);
  if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, hour: Number(m[4]), hours: Number(m[5]) };
  if (typeof x === 'object' && x.hours != null && x.start) {
    m = /^(\d{4}-\d{2}-\d{2})T(\d{2})/.exec(String(x.start));
    if (m) return { date: m[1], hour: Number(m[2]), hours: Number(x.hours) };
    if (x.startHour != null) return { date: String(x.start).slice(0, 10), hour: Number(x.startHour), hours: Number(x.hours) };
  }
  return null;
}
export const hoursBody = (date, hour, hours) => ({ start: `${date}T${pad2(hour)}`, hours });
// The window part of a contract key, from a Window object or a request body.
export function windowCode(w) {
  if (!w) return '';
  if (w.code) return w.code;
  const hp = hourParts(w);
  if (hp) return `${hp.date.replace(/-/g, '')}H${pad2(hp.hour)}x${hp.hours}`;
  return w.start ? `${String(w.start).replace(/-/g, '')}D${w.days}` : '';
}
// A window object (any shape) as the request body wants it.
export const windowSend = (w) => (w.code ? { code: w.code } : w.hours != null ? { start: w.start, hours: w.hours } : { start: w.start, days: w.days });
// First and last instant of an hour window, in milliseconds (the end is the first instant after it).
export function hourSpan(hp) {
  const [y, mo, d] = hp.date.split('-').map(Number), s = Date.UTC(y, mo - 1, d, hp.hour);
  return [s, s + hp.hours * 3600000];
}
// "06:00–12:00" for a block inside one UTC day; a block that runs past midnight names both days.
export function hoursClock(hp) {
  const end = hp.hour + hp.hours;
  return end <= 24 ? `${pad2(hp.hour)}:00–${pad2(end)}:00` : '';
}
export function hoursText(hp) {
  const n = `${hp.hours} hour${hp.hours === 1 ? '' : 's'}`, clock = hoursClock(hp);
  if (clock) return `${dateRange(hp.date)}, ${clock} UTC (${n})`;
  const [s, e] = hourSpan(hp), iso = (ms) => new Date(ms).toISOString();
  return `${dateRange(iso(s).slice(0, 10))} ${pad2(hp.hour)}:00 – ${dateRange(iso(e - 1).slice(0, 10))} ${iso(e).slice(11, 13)}:00 UTC (${n})`;
}
// The same hours in a place's own time, like "19:00–01:00 CST"; '' when the time zone is not known or not valid.
const tzFormats = new Map();
export function localHours(tz, hp) {
  if (!tz || !hp) return '';
  try {
    let f = tzFormats.get(tz);
    if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }); tzFormats.set(tz, f); }
    const [s, e] = hourSpan(hp), parts = (ms) => Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
    const a = parts(s), b = parts(e);
    return `${a.hour}:${a.minute}–${b.hour}:${b.minute} ${a.timeZoneName ?? ''}`.trim();
  } catch { return ''; }
}
// A weekday and date in UTC, like "Wed 12 Nov".
export function dayLabel(date) {
  const [y, m, d] = date.split('-').map(Number);
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}

// A window as the request body wants it, from a code: { code } for a preset, { start, days } for custom dates,
// { start, hours } for hours. (A custom window that equals a preset comes back from the server as that preset.)
export function windowBody(code) {
  const hp = hourParts(code);
  if (hp) return hoursBody(hp.date, hp.hour, hp.hours);
  const m = /^(\d{4})(\d{2})(\d{2})D(\d+)$/.exec(code);
  return m ? { start: `${m[1]}-${m[2]}-${m[3]}`, days: Number(m[4]) } : { code };
}
// The same as query-string fields.
export const windowQuery = (w) => (w.code ? { window: w.code } : w.hours != null ? { start: w.start, hours: w.hours } : { start: w.start, days: w.days });
// A window code in plain words: a preset from meta first, else read from the code itself.
export function windowName(code, meta) {
  const hit = (meta?.presets ?? []).find((w) => w.code === code);
  if (hit) return hit.label;
  let m;
  const hp = hourParts(code);
  if (hp) return hoursText(hp);
  if ((m = /^(\d{4})(\d{2})(\d{2})D(\d+)$/.exec(code))) { const start = `${m[1]}-${m[2]}-${m[3]}`; return `${dateRange(start, addDays(start, Number(m[4]) - 1))} (${m[4]} day${m[4] === '1' ? '' : 's'})`; }
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(code))) return dateRange(`${m[1]}-${m[2]}-${m[3]}`);
  if ((m = /^(\d{4})W(\d+)$/.exec(code))) return `Week ${m[2]}, ${m[1]}`;
  if ((m = /^(\d{4})M(\d{2})$/.exec(code))) return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  if ((m = /^(\d{4})Q(\d)$/.exec(code))) return `Season Q${m[2]} ${m[1]}`;
  return code || '';
}
// Places by id and by code, from GET /api/meta.
export function placeMap(meta) {
  const m = new Map();
  for (const p of meta?.places ?? []) { m.set(p.id, p); if (p.code) m.set(p.code, p); }
  return m;
}
export const readingOf = (meta, marketId) => (meta?.readings ?? []).find((r) => r.id === marketId);
// Places the page has met that meta does not list (a point on the grid), by id, so a contract on one reads as a name.
const metPlaces = new Map();
export const rememberPlace = (p) => { if (p?.id) metPlaces.set(p.id, p); };
export const pointText = (lat, lon) => `${Number(lat).toFixed(2)}, ${Number(lon).toFixed(2)}`;
export const placeName = (meta, place) => {
  const id = typeof place === 'object' && place ? place.id : place;
  const hit = placeMap(meta).get(id) ?? metPlaces.get(id);
  if (hit) return hit.name ?? id;
  if (typeof place === 'object' && place?.name) return place.name;
  const m = /^c:(-?[\d.]+),(-?[\d.]+)$/.exec(String(id ?? '')); // a grid cell id with no name yet
  return m ? `Grid cell ${pointText(m[1], m[2])}` : id ?? '';
};
// The place as a request or a read sends it: a named place by id, a point by its cell centre as "lat,lon" (which
// lands in the same cell), a cell id from a contract key the same way.
export function placeSend(place) {
  if (!place) return '';
  if (typeof place === 'string') { const m = /^c:(-?[\d.]+),(-?[\d.]+)$/.exec(place); return m ? `${m[1]},${m[2]}` : place; }
  if (place.kind === 'point') return place.cell ? `${place.cell.lat},${place.cell.lon}` : placeSend(place.id);
  return place.id;
}
// A reading's rule, read from its plain sentence ("Total rain over the window reaches the line."). The server does not
// send the comparison, so it is read from the verb: "reaches" is at least, "falls to" and "stays at or under" are at
// most. -> { subject, op: '>=' | '<=' } or null when the sentence has another shape.
const RULE_RE = /^(.+?)\s+(reaches|falls to|stays at or under)\s+the line$/i;
export function ruleOf(plain) {
  const s = String(plain ?? '').trim().replace(/\.$/, '');
  const m = RULE_RE.exec(s);
  if (!m) return null;
  let subject = m[1].replace(/\b(?:the|a) window\b/gi, 'your dates');
  if (!/^[A-Z]{2}/.test(subject)) subject = subject.charAt(0).toLowerCase() + subject.slice(1);
  return { subject, op: m[2].toLowerCase() === 'reaches' ? '>=' : '<=' };
}
// The level a side pays on, as words: "58 mm or more", "under 58 mm".
export function levelWords(op, side, line, unit) {
  const v = unitText(line, unit);
  if (op === '<=') return side === 'no' ? `over ${v}` : `${v} or less`;
  return side === 'no' ? `under ${v}` : `${v} or more`;
}
// A contract's trigger level in words, from its reading: "58 mm or more", else "trigger level 58 mm".
export const levelOf = (reading, line) => { const r = ruleOf(reading?.plain); return r ? levelWords(r.op, 'yes', line, reading?.unit) : `trigger level ${unitText(line, reading?.unit)}`; };

// One contract in plain words: weather type (a link to its market), place, trigger level with its unit, dates.
// x has contractKey, or market + place + line + window (a Window object, or only { code } or { start, days }).
export function contractNode(x, meta) {
  const k = x.contractKey ? parseKey(x.contractKey) : { market: x.market, place: x.place, line: x.line, window: windowCode(x.window) };
  const r = readingOf(meta, k.market);
  const when = x.window?.label ?? windowName(k.window, meta);
  const pid = placeMap(meta).get(typeof k.place === 'object' && k.place ? k.place.id : k.place)?.id ?? k.place;
  const href = `#/market/${[k.market, pid, k.window].filter(Boolean).map(encodeURIComponent).join('/')}`;
  return h('span', { class: 'contract', title: x.contractKey ?? '' },
    h('a', { href, class: 'ticker' }, r?.label ?? k.market), ' ',
    h('span', {}, [placeName(meta, k.place), k.line === '' || k.line == null ? '' : r ? levelOf(r, k.line) : unitText(k.line, r?.unit), when].filter(Boolean).join(', ')));
}
// A sentence from the server with its contract keys (RAIN@NYC:4:20251112H12x6) swapped for the contract in plain words.
// Returns strings and nodes, never HTML, so server text stays text.
const KEY_RE = /\b([A-Z][A-Z0-9-]*)@([A-Za-z0-9]+|c:-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?):(-?\d+(?:\.\d+)?):(\d{8}(?:D\d+|H\d{2}x\d+)?|\d{4}(?:W\d+|M\d{2}|Q\d))/g;
export function keyedText(text, meta) {
  const s = String(text ?? ''), out = [];
  let at = 0, m;
  KEY_RE.lastIndex = 0;
  while ((m = KEY_RE.exec(s))) {
    if (m.index > at) out.push(s.slice(at, m.index));
    out.push(contractNode({ contractKey: m[0] }, meta));
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}
export const methodText = (m) => (/^[FG]/.test(String(m ?? '')) ? `Forecast pricing (${m})` : String(m ?? '').startsWith('HH-') ? `Past hourly pricing (${m})` : m ? `Past-weather pricing (${m})` : '–');
// Where a house price comes from, one plain sentence, by the price's method code. '' for anything else (a maker's own price, a match).
export function sourceNote(method) {
  const m = String(method ?? '');
  const tag = mode.live ? 'model estimate' : 'simulated';
  if (m.startsWith('F-')) return `Priced from the latest public forecast (${tag})`;
  if (m.startsWith('HH-')) return `Priced from past hourly weather at the station (${tag})`;
  if (m.startsWith('H-')) return `Priced from past daily weather (${tag})`;
  return '';
}

// The four hourly velocity readings are open only at places with hourly data.
const HOURLY_ONLY = new Set(['RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H']);
export const hourlyOnly = (r) => !!r && (HOURLY_ONLY.has(r.id) || (r.hours === true && r.velocity === true));
export const HOURLY_ONLY_TEXT = 'Open at US places with hourly data';
export const HOURLY_DEMO_TEXT = 'Needs hourly data, not in this demo';
export const MAX_DAYS_HOURLY = 31; // the hourly velocity readings take windows of up to 31 days
// A market's status in words; the hourly velocity markets are open at some places, never "closed".
export const marketStatusText = (m) => (hourlyOnly(m.reading) && m.reading?.fillable !== false && !mode.live ? (mode.demo ? HOURLY_DEMO_TEXT : HOURLY_ONLY_TEXT) : STATUS[m.status] ?? m.status);

// Live: how long after a window ends the source normally publishes its last reading (Reading.settleLagDays), in words.
// 60 days or more are said in weeks, rounded up ("about 11 weeks"). '' when the server did not say.
export function lagText(reading) {
  const d = Number(reading?.settleLagDays);
  if (!mode.live || !Number.isFinite(d) || d <= 0) return '';
  if (d >= 60) return `about ${Math.ceil(d / 7)} weeks`;
  return `about ${d} day${d === 1 ? '' : 's'}`;
}
export const lagLong = (reading) => (reading?.settleLagDays >= 60);
// The unit words of a price and a size: test dollars in the replay, the token on the testnet.
export const perUnit = () => (mode.live ? `per 1 ${mode.token} of payout` : 'per $1');
export const unitSign = () => (mode.live ? mode.token : '$');
export const unitName = () => (mode.live ? mode.token : 'dollars');
// Why a listed market cannot be filled, in a few words ("Needs an hourly snowfall feed").
export function shortReason(m) {
  const need = String(m?.tierReason ?? '').split(/(?<=\.)\s+/).find((x) => /^It needs /i.test(x));
  return need ? `Needs ${need.replace(/^It needs /i, '').replace(/\s*\(.*$/, '').replace(/\.$/, '')}` : 'No data source yet';
}
// A market the venue can fill (an hourly velocity market is fillable at places with hourly data).
export const tradable = (m) => m.status === 'open' && m.reading?.fillable !== false;
// A place in a list, with what it offers.
export const placeLabel = (p) => {
  const marks = [p.forecast ? 'forecast prices' : null, p.hourly ? 'hourly data' : null].filter(Boolean);
  return `${p.name}, ${p.country}${marks.length ? ` (${marks.join(', ')})` : ''}`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dateRange(start, end) {
  if (!start) return '';
  const [y1, m1, d1] = start.split('-').map(Number), [y2, m2, d2] = (end ?? start).split('-').map(Number);
  const a = `${d1} ${MONTHS[m1 - 1]}`;
  if (start === end || !end) return `${a} ${y1}`;
  return y1 === y2 ? `${a} – ${d2} ${MONTHS[m2 - 1]} ${y2}` : `${a} ${y1} – ${d2} ${MONTHS[m2 - 1]} ${y2}`;
}

// Meta lists may hold plain ids or objects; make them { id, label }.
export function options(list) {
  return (list ?? []).map((x) => (typeof x === 'object' && x
    ? { id: x.id ?? x.kind, label: x.label ?? x.name ?? x.id ?? x.kind, raw: x }
    : { id: x, label: String(x).charAt(0).toUpperCase() + String(x).slice(1), raw: x }));
}

// A labelled <select>; the first option means "any" when anyLabel is given.
export function selectField(label, opts, { value = '', anyLabel, onchange, id } = {}) {
  const sel = h('select', { id, onchange },
    anyLabel ? h('option', { value: '' }, anyLabel) : null,
    opts.map((o) => h('option', { value: o.id }, o.label)));
  if (value !== '' || anyLabel) sel.value = value; // else the first option stays picked
  return h('label', { class: 'field' }, h('span', {}, label), sel);
}

export function addDays(date, n) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}

// ---------- elements ----------
// h('td', { class: 'num' }, 'text', otherNode). Strings become text nodes, so server text is never parsed as HTML.
// Replace an element's children, skipping null and false the same way h() does.
export function fill(el, ...kids) { el.replaceChildren(); append(el, kids); return el; }

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v; // not the attribute: a strict content policy refuses inline style attributes
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
}

// The tier is one plain letter; the sentence behind it is the tooltip.
export function tierBadge(tier, title) {
  return h('span', { class: `tier tier-${String(tier).toLowerCase()}`, title: title ?? `Tier ${tier}` }, tier);
}
export function sideBadge(side) {
  return h('span', { class: `side side-${side === 'no' ? 'no' : 'yes'}` }, sideShort(side));
}
// A side in plain words, with the small YES or NO tag after it.
export function sidePlain(side, { inSentence = false } = {}) {
  const words = side === 'no' ? 'It does not happen' : 'It happens';
  return h('span', { class: 'side-plain' }, inSentence ? words.toLowerCase() : words, ' ', sideBadge(side));
}

// A box for loading, empty and error states. Errors show the server's message.
export function note(kind, text) { return h('p', { class: `state state-${kind}`, role: kind === 'error' ? 'alert' : null }, text); }
export const loading = (what = 'Loading') => note('loading', `${what}…`);
export const errorNote = (e) => note('error', e?.message ?? String(e));

// Run an async action with its button disabled and a message line updated.
export async function busy(button, msgEl, fn) {
  if (button) button.disabled = true;
  if (msgEl) { msgEl.textContent = ''; msgEl.className = 'msg'; }
  try { return await fn(); } catch (e) {
    if (msgEl) { msgEl.textContent = e.message; msgEl.className = 'msg msg-error'; } else throw e;
    return undefined;
  } finally { if (button) button.disabled = false; }
}

export function store(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode: keep it for this visit only */ }
}

// A row of figures: label over value, no boxes. items: [label, value, { hint?, cls? }] (null entries are skipped).
// The hint rides along as a tooltip; it is never repeated as text under the label.
export function figures(items, cls = '') {
  return h('dl', { class: `figures ${cls}`.trim() }, items.filter(Boolean).map(([k, v, o]) =>
    h('div', { class: 'fig', title: o?.hint ?? null }, h('dt', {}, k), h('dd', { class: o?.cls ?? null }, v))));
}
// A definition list: label left, value right. rows: [label, value] (null entries are skipped).
export function kv(rows, cls = '') {
  return h('dl', { class: `kv ${cls}`.trim() }, rows.filter(Boolean).map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
}

// A table from column specs: { label, get(row) -> node|string, num?, sort?(row) -> value }.
export function table(cols, rows, { rowAttrs, caption } = {}) {
  return h('table', { class: 'grid-table' },
    caption ? h('caption', { class: 'sr-only' }, caption) : null,
    h('thead', {}, h('tr', {}, cols.map((c) => h('th', { scope: 'col', class: c.num ? 'num' : null }, c.label)))),
    h('tbody', {}, rows.map((r) => h('tr', rowAttrs?.(r) ?? {}, cols.map((c) => h('td', { class: c.num ? 'num' : c.cls ?? null }, c.get(r)))))));
}
