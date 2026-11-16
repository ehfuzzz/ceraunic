// Ceraunic demo Worker. Serves POST /api/hedges (example weather-hedge ideas) and falls through to static assets.
// Everything is a simulation. Never logs the API key or the text visitors type.
import Anthropic from '@anthropic-ai/sdk';
import { HAZARDS, HISTORY, HISTORY_SETTING, cityTablePath, validateHedge, fairValue, historyArchiveUrl, historyDailyUrl } from '../engine.js';
import { SYSTEM_PROMPT, buildSchema, buildUserMessage } from './prompt.js';
import { fallbackHedges } from './fallback.js';

// The same page is served at the workers.dev root and at ceraunic.com/demo.
const DEMO_MOUNT = '/demo';
const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 4000;
const AI_TIMEOUT_MS = 70000;

const MAX_BUSINESS = 300;
const MAX_DETAILS = 300;
const MAX_BODY_BYTES = 16384;
const IP_LIMIT_PER_HOUR = 8;
const GLOBAL_LIMIT_PER_DAY = 150;
const CACHE_TTL_S = 7 * 24 * 3600;

const NOTICE_IP = 'You have used your 8 free suggestions for this hour, so this is a basic template. Try again later.';
const NOTICE_DAY = "Today's free suggestions have run out, so this is a basic template. Try again tomorrow.";
const NOTICE_DOWN = 'Custom suggestions are not available right now, so this is a basic template.';
const NOTICE_TIMEOUT = 'Custom suggestions took too long, so this is a basic template. Try again in a minute.';
const NOTICE_EMPTY = 'The custom suggestions did not fit the weather types here, so this is a basic template.';

// ---------- small helpers ----------

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

const err = (status, message) => json({ error: message }, status);

const CTRL = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g');
// Visitor text: strip control characters, collapse spaces.
const tidyInput = (s) => s.replace(CTRL, ' ').replace(/\s+/g, ' ').trim();
// Model text shown on the page: no angle brackets, no controls, no vendor names, capped length.
const BRANDS = /\b(claude|anthropic|openai|chatgpt|gpt-?\d*|gemini|llm|language model)\b/gi;
const cleanOut = (s, max = 400) => (typeof s === 'string' ? s.replace(/[<>]/g, ' ').replace(CTRL, ' ').replace(BRANDS, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');

const isPlainObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const roundDp = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp;

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

// Returns { ok:true, value } or { ok:false, message }.
function parseInput(body) {
  if (!isPlainObject(body)) return { ok: false, message: 'Send a JSON object.' };
  const { business, details = '', place, climate } = body;
  if (typeof business !== 'string') return { ok: false, message: 'business must be text.' };
  if (typeof details !== 'string') return { ok: false, message: 'details must be text.' };
  if (business.length > MAX_BUSINESS) return { ok: false, message: `business must be ${MAX_BUSINESS} characters or fewer.` };
  if (details.length > MAX_DETAILS) return { ok: false, message: `details must be ${MAX_DETAILS} characters or fewer.` };
  const biz = tidyInput(business);
  if (!biz) return { ok: false, message: 'Say what the business does.' };
  if (!isPlainObject(place)) return { ok: false, message: 'place must be an object.' };
  const { name, country, lat, lon } = place;
  if (typeof name !== 'string' || name.length > 100) return { ok: false, message: 'place.name must be text.' };
  if (country !== undefined && (typeof country !== 'string' || country.length > 100)) return { ok: false, message: 'place.country must be text.' };
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) return { ok: false, message: 'place.lat must be a number from -90 to 90.' };
  if (typeof lon !== 'number' || !Number.isFinite(lon) || lon < -180 || lon > 180) return { ok: false, message: 'place.lon must be a number from -180 to 180.' };
  if (!isPlainObject(climate)) return { ok: false, message: 'climate must be an object.' };
  const figs = {};
  for (const [k, v] of Object.entries(climate)) {
    if (Object.keys(figs).length >= 30) break;
    if (typeof v === 'number' && Number.isFinite(v) && /^[A-Za-z0-9_]{1,40}$/.test(k)) figs[k] = roundDp(v, 2);
  }
  return {
    ok: true,
    value: {
      business: biz,
      details: tidyInput(details),
      place: { name: tidyInput(name), country: typeof country === 'string' ? tidyInput(country) : '', lat: roundDp(lat, 3), lon: roundDp(lon, 3) },
      climate: figs,
    },
  };
}

// ---------- counters (KV, with an in-memory fallback) ----------

const memory = new Map(); // key -> { n, exp }
const memNow = () => Date.now();
const memTrim = () => {
  if (memory.size > 3000) memory.clear();
};
const memGet = (key) => {
  const e = memory.get(key);
  if (!e || e.exp < memNow()) return null;
  return e;
};

async function kvGetNumber(env, key) {
  if (env.LIMITS) {
    try {
      const v = await env.LIMITS.get(key);
      return v ? Number(v) || 0 : 0;
    } catch {
      /* use memory */
    }
  }
  return memGet(key)?.n ?? 0;
}

async function kvSetNumber(env, key, n, ttlS) {
  memTrim();
  memory.set(key, { n, exp: memNow() + ttlS * 1000 });
  if (env.LIMITS) {
    try {
      await env.LIMITS.put(key, String(n), { expirationTtl: Math.max(60, ttlS) });
    } catch {
      /* memory copy already saved */
    }
  }
}

const utcDay = (d = new Date()) => d.toISOString().slice(0, 10).replaceAll('-', '');
const utcHour = (d = new Date()) => d.toISOString().slice(0, 13).replaceAll(/[-T]/g, '');

// Best-effort: read, check, then count. Concurrent requests can slip past by a few; that is fine for a demo.
async function takeAllowance(env, ip) {
  const now = new Date();
  const ipKey = `ip:${ip}:${utcHour(now)}`;
  const dayKey = `day:${utcDay(now)}`;
  const [ipN, dayN] = await Promise.all([kvGetNumber(env, ipKey), kvGetNumber(env, dayKey)]);
  if (ipN >= IP_LIMIT_PER_HOUR) return { ok: false, notice: NOTICE_IP };
  if (dayN >= GLOBAL_LIMIT_PER_DAY) return { ok: false, notice: NOTICE_DAY };
  await Promise.all([kvSetNumber(env, ipKey, ipN + 1, 3700), kvSetNumber(env, dayKey, dayN + 1, 90000)]);
  return { ok: true };
}

// ---------- cache ----------

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const cacheKey = async (v) =>
  // c2: answers cached before burst contracts were hidden may name them, so they aren't reused.
  'c2:' + (await sha256Hex(`${v.business.toLowerCase()}|${v.details.toLowerCase()}|${roundDp(v.place.lat, 1)}|${roundDp(v.place.lon, 1)}`));

async function cacheGet(env, key) {
  const hit = memGet(key);
  if (hit?.value) return hit.value;
  if (!env.LIMITS) return null;
  try {
    const raw = await env.LIMITS.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function cachePut(env, key, value) {
  memTrim();
  memory.set(key, { n: 0, value, exp: memNow() + CACHE_TTL_S * 1000 });
  if (!env.LIMITS) return;
  try {
    await env.LIMITS.put(key, JSON.stringify(value), { expirationTtl: CACHE_TTL_S });
  } catch {
    /* ignore */
  }
}

// ---------- shaping hedges ----------

// Run raw hedges through the engine's validator, then attach display text. Drops anything that fails.
function shapeHedges(rawHedges) {
  const out = [];
  for (const raw of Array.isArray(rawHedges) ? rawHedges : []) {
    if (out.length >= 3) break;
    if (!isPlainObject(raw)) continue;
    const candidate = {
      hazard: raw.hazard,
      threshold: raw.threshold,
      monthFrom: raw.monthFrom,
      monthTo: raw.monthTo,
      days: raw.days === 0 || raw.days === 'season' ? 'season' : raw.days,
      dows: Array.isArray(raw.dows) && raw.dows.length ? raw.dows : null,
      side: raw.side,
      lossPerEvent: raw.lossPerEvent,
      why: raw.why,
      otherSide: raw.otherSide,
      perDay: raw.perDay === true,
    };
    const res = validateHedge(candidate);
    if (!res.ok) continue;
    const h = res.hedge;
    out.push({
      hazard: h.hazard,
      threshold: h.threshold,
      monthFrom: h.monthFrom,
      monthTo: h.monthTo,
      days: h.days,
      dows: h.dows,
      perDay: candidate.perDay,
      side: h.side,
      lossPerEvent: h.lossPerEvent,
      lossAssumption: cleanOut(raw.lossAssumption, 200),
      title: cleanOut(raw.title, 80) || HAZARDS.find((x) => x.id === h.hazard)?.label || 'Example hedge',
      why: cleanOut(h.why, 400),
      otherSide: cleanOut(h.otherSide, 300),
      contract: h.contract,
    });
  }
  return out;
}

async function fallbackResult(input, notice, env, request) {
  const f = fallbackHedges(input);
  const hedges = shapeHedges(f.hedges);
  const assumptions = f.assumptions.map((a) => cleanOut(a, 200));
  const table = env && request ? await loadCityTable(env, request, input.place) : null;
  if (table && calibrateAll(table, hedges)) assumptions.push("Some lines were moved to sit inside what this place's own weather history shows.");
  return {
    read: cleanOut(f.read, 500),
    hedges,
    assumptions,
    source: 'fallback',
    notice,
  };
}


// ---------- check lines against the place's own history ----------
// The model only sees summary figures, so a line can be hit never, or nearly always. When we have the place's daily
// history (served from public/data), nudge such a line toward one that is hit sometimes, and say so.

const cityCache = { list: null, tables: new Map() };

async function assetJson(env, request, path) {
  const res = await env.ASSETS.fetch(new Request(new URL(path, request.url)));
  if (!res.ok) throw new Error('asset');
  return res.json();
}

const distKm = (aLat, aLon, bLat, bLon) => {
  const r = Math.PI / 180;
  const x = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

async function loadCityTable(env, request, place) {
  try {
    cityCache.list ??= await assetJson(env, request, '/data/cities.json');
    let best = null;
    for (const c of cityCache.list) {
      if (!c.data) continue;
      const d = distKm(place.lat, place.lon, c.lat, c.lon);
      if (d <= 60 && (!best || d < best.d)) best = { id: c.id, d };
    }
    if (!best) return null;
    if (!cityCache.tables.has(best.id)) cityCache.tables.set(best.id, await assetJson(env, request, `/${cityTablePath(best.id)}`));
    return cityCache.tables.get(best.id);
  } catch {
    return null;
  }
}

function probOf(table, contract, threshold) {
  try {
    const fv = fairValue(table, { ...contract, threshold }, new Date(), null);
    return typeof fv?.p === 'number' ? fv.p : null;
  } catch {
    return null;
  }
}

// Returns the threshold to use (same one if fine or unknown).
function calibrateThreshold(table, hedge) {
  const hz = HAZARDS.find((x) => x.id === hedge.hazard);
  const [lo, hi] = hedge.contract.perDay ? [0.02, 0.5] : [0.06, 0.65];
  const p0 = probOf(table, hedge.contract, hedge.threshold);
  if (p0 === null || (p0 >= lo && p0 <= hi)) return hedge.threshold;
  const hitsWhenHigher = hz.op === '>='; // lowering the line makes a '>=' hazard hit more often
  const wantMore = p0 < lo;
  const dir = wantMore === hitsWhenHigher ? -1 : 1;
  const step = Math.max(hz.step, (hz.max - hz.min) / 150);
  for (let k = 1; k <= 160; k++) {
    const t = Math.round((hedge.threshold + dir * k * step) / hz.step) * hz.step;
    if (t < hz.min || t > hz.max) break;
    const p = probOf(table, hedge.contract, t);
    if (p !== null && p >= lo && p <= hi) return Number(t.toFixed(4));
  }
  return hedge.threshold;
}

function calibrateAll(table, hedges) {
  let moved = false;
  for (const h of hedges) {
    const t = calibrateThreshold(table, h);
    if (t !== h.threshold) {
      h.threshold = t;
      h.contract = { ...h.contract, threshold: t };
      h.adjusted = true;
      moved = true;
    }
  }
  return moved;
}

// ---------- the model call ----------

async function askModel(env, input) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: AI_TIMEOUT_MS });
  const response = await client.beta.messages.create(
    {
      model: MODEL,
      max_tokens: MAX_TOKENS,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildUserMessage(input) }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: buildSchema() } },
    },
    { signal: AbortSignal.timeout(AI_TIMEOUT_MS) },
  );

  const usage = response.usage ? { input: response.usage.input_tokens, output: response.usage.output_tokens } : null;
  if (env.DEBUG_USAGE === '1') console.log(JSON.stringify({ evt: 'usage', stop: response.stop_reason, ...usage }));

  // Check the stop reason before reading content.
  if (response.stop_reason === 'refusal') return { problem: 'refusal', usage };
  if (response.stop_reason === 'max_tokens') return { problem: 'max_tokens', usage };
  const block = response.content.find((b) => b.type === 'text');
  if (!block) return { problem: 'no_text', usage };
  let data;
  try {
    data = JSON.parse(block.text);
  } catch {
    return { problem: 'bad_json', usage };
  }
  if (!isPlainObject(data)) return { problem: 'bad_json', usage };
  return { data, usage };
}

// ---------- route ----------

async function handleHedges(request, env) {
  if (request.method !== 'POST') return err(405, 'Use POST.');
  if (!sameOrigin(request)) return err(403, 'Cross-site requests are not allowed.');

  let text;
  try {
    text = await request.text();
  } catch {
    return err(400, 'Could not read the request.');
  }
  if (text.length > MAX_BODY_BYTES) return err(400, 'Request is too large.');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return err(400, 'Send valid JSON.');
  }
  const parsed = parseInput(body);
  if (!parsed.ok) return err(400, parsed.message);
  const input = parsed.value;

  const key = await cacheKey(input);
  const cached = await cacheGet(env, key);
  if (cached) return json({ ...cached, cached: true });

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const allowance = await takeAllowance(env, ip);
  if (!allowance.ok) return json(await fallbackResult(input, allowance.notice, env, request));

  if (!env.ANTHROPIC_API_KEY) return json(await fallbackResult(input, NOTICE_DOWN, env, request));

  let result;
  try {
    result = await askModel(env, input);
  } catch (e) {
    // Log the kind of failure only, never the request or the key.
    const status = e?.status ?? 'none';
    console.log(JSON.stringify({ evt: 'ai_error', status, name: e?.name }));
    const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError' || e instanceof Anthropic.APIConnectionTimeoutError;
    return json(await fallbackResult(input, timedOut ? NOTICE_TIMEOUT : NOTICE_DOWN, env, request));
  }
  const debug = env.DEBUG_USAGE === '1' ? { _usage: result.usage } : {};
  if (result.problem) {
    console.log(JSON.stringify({ evt: 'ai_problem', problem: result.problem }));
    return json({ ...(await fallbackResult(input, NOTICE_DOWN, env, request)), ...debug });
  }

  const data = result.data;
  const read = cleanOut(data.read, 500);
  const assumptions = (Array.isArray(data.assumptions) ? data.assumptions : []).slice(0, 3).map((a) => cleanOut(a, 200)).filter(Boolean);

  // Not a business: say so, zero hedges, no template.
  if (data.isBusiness === false) {
    const out = { read: read || 'I could not tell what business this is. Describe what the business sells or does.', hedges: [], assumptions: [], source: 'ai' };
    await cachePut(env, key, out);
    return json({ ...out, ...debug });
  }

  const hedges = shapeHedges(data.hedges);
  if (!hedges.length) return json({ ...(await fallbackResult(input, NOTICE_EMPTY, env, request)), ...debug });

  const table = await loadCityTable(env, request, input.place);
  if (table && calibrateAll(table, hedges)) assumptions.push("Some lines were moved to sit inside what this place's own weather history shows.");

  const out = { read, hedges, assumptions, source: 'ai' };
  await cachePut(env, key, out);
  return json({ ...out, ...debug });
}

// Backup for the page when the archive is limiting a visitor's address. One cached copy per spot, rounded to about 1 km.
async function handleHistory(request, url, ctx) {
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  if (request.method !== 'GET' || !url.searchParams.get('lat') || !url.searchParams.get('lon')
    || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return err(400, 'Bad location.');
  const rLat = Math.round(lat * 100) / 100;
  const rLon = Math.round(lon * 100) / 100;
  // A different setting never reuses a table from the other one.
  const cacheKey = new Request(`${url.origin}/api/history?lat=${rLat}&lon=${rLon}${HISTORY_SETTING === 'current' ? '' : `&history=${HISTORY_SETTING}`}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit;
  let res = await fetch(historyArchiveUrl(rLat, rLon), { signal: AbortSignal.timeout(HISTORY.hourlyTimeoutMs) }).catch(() => null);
  const hourly = res?.ok === true;
  if (!hourly) res = await fetch(historyDailyUrl(rLat, rLon), { signal: AbortSignal.timeout(20000) });
  if (!res.ok) return err(502, 'The weather archive is busy.');
  // Keep the hourly answer for a month, and the daily backup for a day so hourly data can replace it.
  const out = new Response(res.body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${hourly ? 2592000 : 86400}`, 'x-content-type-options': 'nosniff' } });
  ctx?.waitUntil(caches.default.put(cacheKey, out.clone()));
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === DEMO_MOUNT) return Response.redirect(`${url.origin}${DEMO_MOUNT}/${url.search}`, 301);
    const mounted = url.pathname.startsWith(`${DEMO_MOUNT}/`);
    if (mounted) url.pathname = url.pathname.slice(DEMO_MOUNT.length);
    if (url.pathname === '/api/history') {
      try {
        return await handleHistory(request, url, ctx);
      } catch (e) {
        console.log(JSON.stringify({ evt: 'history_error', name: e?.name }));
        return err(502, 'The weather archive is busy.');
      }
    }
    if (url.pathname === '/api/hedges') {
      try {
        return await handleHedges(request, env);
      } catch (e) {
        console.log(JSON.stringify({ evt: 'handler_error', name: e?.name }));
        return err(500, 'Something went wrong.');
      }
    }
    if (url.pathname.startsWith('/api/')) return err(404, 'Not found.');
    if (!mounted) return env.ASSETS.fetch(request);
    const res = await env.ASSETS.fetch(new Request(url, request));
    const to = res.headers.get('location');
    if (!to?.startsWith('/')) return res;
    const moved = new Response(res.body, res);
    moved.headers.set('location', DEMO_MOUNT + to);
    return moved;
  },
};
