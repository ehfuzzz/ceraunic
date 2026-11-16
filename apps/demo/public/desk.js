// Desk page. Everything here is simulated: the makers and the vault are made up.
import * as E from './engine.js';

const $ = (id) => document.getElementById(id);
const DATA_START = '2015-01-01';

// Past windows for the one-click presets. They were found by scanning the real tables with
// simulateFuture; none was picked by hand. The page computes each result live on click.
const PRESETS = {
  calm: { city: 'singapore', hazard: 'rain', threshold: 50, days: 7, start: '2016-07-20', side: 'yes', lev: 3, size: 100, reserve: 50, lead: 14,
    blurb: 'Singapore rain window, long 3x with cash set aside: margin rises and the cash covers it, then it settles.' },
  liq: { city: 'london', hazard: 'wind', threshold: 70, days: 7, start: '2016-01-10', side: 'yes', lev: 3, size: 100, reserve: 0, lead: 14,
    blurb: 'London gust window, long 3x, no cash set aside: the margin rises before the window and the position passes to the vault.' },
  gap: { city: 'london', hazard: 'wind', threshold: 70, days: 7, start: '2020-02-15', side: 'no', lev: 10, size: 100, reserve: 0, lead: 7,
    blurb: 'London gust window, short 10x, no cash: the price jumps in one day, past the margin.' },
};

const state = { cities: [], tables: {}, forecasts: {}, mode: 'binary', blotter: [], timers: [], rfqId: 0 };

const money = (x, dp = 2) => (x < 0 ? '-$' : '$') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const signed = (x) => (x > 0 ? '+' : '') + money(x);
const pct = (p) => (p === null || p === undefined ? 'n/a' : (p * 100).toFixed(1) + '%');
const px = (p) => (p === null || p === undefined ? 'n/a' : '$' + p.toFixed(3));
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
  for (const kid of kids) n.append(kid);
  return n;
};
const cell = (text, cls) => el('td', cls ? { class: cls, text } : { text });
const todayIso = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// ---------- setup ----------

async function init() {
  try {
    const res = await fetch('./data/cities.json');
    if (!res.ok) throw new Error(res.status);
    state.cities = await res.json();
  } catch (e) {
    $('form-msg').textContent = 'Could not load the city list. Run this page from a web server, not from a file.';
    $('form-msg').className = 'msg warn';
    return;
  }
  $('city').replaceChildren(...state.cities.map((c) => el('option', { value: c.id, text: `${c.name}, ${c.country}` })));
  $('city').value = 'london';
  $('hazard').replaceChildren(...E.HAZARDS.map((h) => el('option', { value: h.id, text: h.label + (h.id.startsWith('burst') ? ' (velocity)' : '') })));
  $('hazard').value = 'rain';
  applyHazard();
  $('threshold').value = 25;
  setMode('binary');
  for (const id of ['city', 'hazard', 'threshold', 'days', 'start', 'size', 'side']) {
    $(id).addEventListener(id === 'hazard' ? 'change' : 'input', () => onChange(id));
  }
  $('tab-binary').addEventListener('click', () => setMode('binary'));
  $('tab-futures').addEventListener('click', () => setMode('futures'));
  $('rfq').addEventListener('click', requestQuotes);
  $('run').addEventListener('click', runFuture);
  $('reserve').addEventListener('input', () => { state.reserveEdited = true; });
  $('size').addEventListener('input', () => { if (state.mode === 'futures' && !state.reserveEdited) $('reserve').value = Math.round((Number($('size').value) || 0) / 2); });
  $('lev').addEventListener('input', () => { $('lev-out').textContent = $('lev').value + 'x'; });
  $('blotter-clear').addEventListener('click', () => { state.blotter = []; renderBlotter(); });
  for (const b of document.querySelectorAll('[data-preset]')) b.addEventListener('click', () => applyPreset(b.dataset.preset));
  renderBlotter();
  await ensureTable('london');
  await loadBurstFacts();
  showBurstNote();
  await refreshFair();
  showChance();
}

function applyHazard() {
  const h = E.getHazard($('hazard').value);
  $('hazard-plain').textContent = h.plainName + '.';
  $('thr-label').textContent = `Line (${h.unit})`;
  const t = $('threshold');
  t.min = h.min; t.max = h.max; t.step = h.step; t.value = h.defaultThreshold;
  $('days').value = h.defaultWindowDays;
}

// Burst hazards: the model smooths short bursts. Numbers come from data/backtest.json (rain_burst), with the same values as a fallback.
let burstFacts = { ny: 36, mia: 11 };
async function loadBurstFacts() {
  try {
    const res = await fetch('./data/backtest.json');
    if (!res.ok) return;
    const st = (await res.json()).rain_burst?.stations || [];
    const get = (c) => st.find((s) => s.city === c)?.P_model_r1h_ge10_given_gauge_ge10?.p;
    if (get('newyork') != null && get('miami') != null) burstFacts = { ny: Math.round(get('newyork') * 100), mia: Math.round(get('miami') * 100) };
  } catch { /* keep the fallback numbers */ }
}
function showBurstNote() {
  const box = $('burst-note');
  const burst = $('hazard').value.startsWith('burst');
  box.hidden = !burst;
  if (!burst) return;
  box.replaceChildren(
    `This data smooths short bursts. When a gauge showed 10 mm or more in an hour, the model data showed the same ${burstFacts.ny}% of the time in New York and ${burstFacts.mia}% in Miami. Prices and settlement here likely undercount bursts; a real burst contract would need radar or gauges, which we haven't tested. `,
    el('a', { href: 'settlement.html#burst', text: 'See the rain-burst check.' }));
}

// Suggested line for a city from its own history (all-year percentiles), with the chance it gives in this window beside it.
async function suggestLine() {
  const h = E.getHazard($('hazard').value);
  let city;
  try { city = await ensureTable($('city').value); } catch { return; }
  const s = E.suggestThresholds(city).byHazard;
  if (['heat', 'cold', 'wind', 'burst1h'].includes(h.id) && s[h.id] !== undefined) $('threshold').value = s[h.id];
  showChance();
}
function showChance() {
  const box = $('thr-chance');
  const city = state.tables[$('city').value];
  const h = E.getHazard($('hazard').value);
  const date = $('start').value;
  const days = Math.round(Number($('days').value));
  if (!city || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !(days >= 1)) { box.textContent = ''; return; }
  const [, mo, da] = date.split('-').map(Number);
  const c = E.climateProb(city, h.id, Number($('threshold').value), mo, da, days);
  box.textContent = c.p === null ? '' : `In past years this line was reached in ${pct(c.p)} of ${days}-day windows starting near ${fmtDate(date).replace(/ \d{4}$/, '')} (${c.years} years). Suggested lines come from all-year history, so check this chance.`;
}

function onChange(id) {
  setTimeout(showChance, 0);
  if (id === 'hazard' || id === 'city') setTimeout(() => { if (id === 'hazard' || id === 'city') suggestLine(); }, 0);
  if (id === 'hazard') { applyHazard(); showBurstNote(); }
  if (id === 'city' || id === 'hazard' || id === 'days') setDateBounds();
  $('form-msg').textContent = '';
  if (state.mode === 'binary') refreshFair();
  else $('fut-status').textContent = '';
}

async function setMode(mode) {
  state.mode = mode;
  const b = mode === 'binary';
  $('tab-binary').setAttribute('aria-selected', String(b));
  $('tab-futures').setAttribute('aria-selected', String(!b));
  $('panel-binary').hidden = !b;
  $('panel-futures').hidden = b;
  $('start-label').textContent = b ? 'Window starts (from today)' : 'Window starts (a past date)';
  $('start').value = b ? addDays(todayIso(), 10) : '2016-07-20';
  $('size').value = b ? 1000 : 100;
  if (!b && !state.reserveEdited) $('reserve').value = 50;
  await ensureTable($('city').value);
  setDateBounds();
  if (b) refreshFair();
}

// The date picker follows the mode: future dates for quotes, dates inside the data for the past window.
function setDateBounds() {
  const s = $('start');
  if (state.mode === 'binary') {
    s.min = todayIso(); s.max = addDays(todayIso(), 730);
    if (s.value < s.min) s.value = s.min;
    return;
  }
  const t = state.tables[$('city').value];
  const days = Math.max(1, Number($('days').value) || 1);
  s.min = DATA_START;
  if (t) s.max = addDays(t.start, t.n - days);
  if (s.max && s.value > s.max) s.value = s.max;
  if (s.value < DATA_START) s.value = DATA_START;
}

async function ensureTable(id) {
  if (state.tables[id]) return state.tables[id];
  const res = await fetch(`./data/${id}.json`);
  if (!res.ok) throw new Error('no data for ' + id);
  state.tables[id] = await res.json();
  return state.tables[id];
}

function readContract() {
  const h = E.getHazard($('hazard').value);
  const threshold = Number($('threshold').value);
  const days = Math.round(Number($('days').value));
  const startDate = $('start').value;
  const size = Number($('size').value);
  if (!Number.isFinite(threshold) || threshold < h.min || threshold > h.max) return { error: `Pick a line between ${h.min} and ${h.max} ${h.unit}.` };
  if (!Number.isFinite(days) || days < 1 || days > 120) return { error: 'Pick a window of 1 to 120 days.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: 'Pick a start date.' };
  if (!Number.isFinite(size) || size < 10) return { error: 'Pick a size of at least $10.' };
  return { h, size, side: $('side').value, contract: { hazard: h.id, threshold, startDate, days } };
}

function contractName(c, cityName) {
  const h = E.getHazard(c.hazard);
  return `${cityName}, ${h.label.toLowerCase()} ${h.op} ${c.threshold} ${h.unit}, ${c.days} days from ${fmtDate(c.startDate)}`;
}

// ---------- binary mode ----------

async function loadForecast(id, city) {
  if (id in state.forecasts) return state.forecasts[id];
  state.forecasts[id] = null; // fail soft; set to the result when it lands
  try {
    const f = await E.fetchEnsemble(city);
    state.forecasts[id] = f;
    return f;
  } catch { return null; }
}

function sourceWords(f) {
  const years = f.years ?? 0;
  const hist = `Based on how often this happened in the same dates over ${years} years of past weather (${f.n} windows).`;
  if (f.source === 'climate') {
    return f.leadDays > 15
      ? `${hist} The window starts ${f.leadDays} days out, too far for a forecast, so no forecast is used.`
      : `${hist} No forecast was available for this window, so none is used.`;
  }
  if (f.source === 'forecast') return `Based on a weather forecast with many runs: ${pct(f.membersP)} of the runs reach the line. History says ${pct(f.climateP)}.`;
  return `A mix of ${Math.round(f.w * 100)}% forecast (${pct(f.membersP)} of the runs reach the line) and ${Math.round((1 - f.w) * 100)}% history (${pct(f.climateP)} of past years).`;
}

async function refreshFair() {
  const box = $('fair');
  const input = readContract();
  if (input.error) { box.replaceChildren(el('p', { class: 'why', text: input.error })); return null; }
  const id = $('city').value;
  const stamp = ++state.rfqId; // drop stale answers
  let city;
  try { city = await ensureTable(id); } catch { box.replaceChildren(el('p', { class: 'why', text: 'No weather data for this city.' })); return null; }
  const draw = () => {
    if (stamp !== state.rfqId) return null;
    const f = E.fairValue(city, input.contract, new Date(), state.forecasts[id] || null);
    box.replaceChildren(
      el('div', { class: 'big', text: f.p === null ? 'n/a' : pct(f.p) }),
      el('div', { class: 'why', text: f.p === null ? 'Not enough past data for this window.' : `Chance it happens (YES). ${sourceWords(f)}` }));
    return f;
  };
  const first = draw();
  if (!(id in state.forecasts) && first && first.leadDays <= 15) {
    loadForecast(id, city).then(() => { if (stamp === state.rfqId) draw(); });
  }
  return first;
}

function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; if (state.tick) clearInterval(state.tick); }

async function requestQuotes() {
  const input = readContract();
  const msg = $('rfq-status');
  if (input.error) { msg.textContent = input.error; msg.className = 'msg warn'; return; }
  const id = $('city').value;
  const city = await ensureTable(id);
  msg.className = 'msg'; msg.textContent = 'Checking for a forecast...';
  $('rfq').disabled = true;
  let forecast = null;
  if (E.fairValue(city, input.contract, new Date(), null).leadDays <= 15) forecast = await loadForecast(id, city);
  const fair = E.fairValue(city, input.contract, new Date(), forecast);
  state.rfqId++; // fair value box will redraw on next change
  $('fair').replaceChildren(
    el('div', { class: 'big', text: fair.p === null ? 'n/a' : pct(fair.p) }),
    el('div', { class: 'why', text: fair.p === null ? 'Not enough past data for this window.' : `Chance it happens (YES). ${sourceWords(fair)}` }));
  const seed = Math.max(1, Math.round(Number($('seed').value) || 1));
  const quotes = E.quoteRFQ(input.contract, fair, { size: input.size, side: input.side }, E.makeRng(seed));
  runQuoteClock(quotes, input, city, fair);
}

// What a customer pays per $1 of payout for their side. Quotes are for YES; NO costs 1 - bid.
const priceFor = (q, side) => (side === 'yes' ? q.ask : Math.round((1 - q.bid) * 1000) / 1000);

function runQuoteClock(quotes, input, city, fair) {
  clearTimers();
  const tbody = $('quotes').tBodies[0];
  $('quotes-wrap').hidden = false;
  const arrived = new Set();
  const name = contractName(input.contract, city.name);
  const redraw = () => {
    const live = quotes.map((q, i) => ({ q, i })).filter((x) => arrived.has(x.i) && !x.q.declined);
    const best = live.length ? live.reduce((a, b) => (priceFor(b.q, input.side) < priceFor(a.q, input.side) ? b : a)).i : -1;
    tbody.replaceChildren(...quotes.map((q, i) => {
      const tr = el('tr');
      if (!arrived.has(i)) {
        tr.append(cell(`${q.mm}`), cell(`${(q.responseMs / 1000).toFixed(1)} s`), el('td', { colspan: '6', class: 'wrapok', text: 'Waiting for a reply...' }));
        return tr;
      }
      tr.append(el('td', { class: 'wrapok', text: `${q.mm}: ${q.style}` }), cell(`${(q.responseMs / 1000).toFixed(1)} s`));
      if (q.declined) {
        tr.className = 'declined';
        tr.append(el('td', { colspan: '6', class: 'wrapok', text: `Declined. ${q.reason}.` }));
        return tr;
      }
      const price = priceFor(q, input.side);
      const filled = Math.min(input.size, q.maxSize);
      const total = (price + q.feePerDollar) * filled;
      if (i === best) tr.className = 'best';
      const priceCell = cell(px(price));
      const chance = fair.p === null ? null : input.side === 'no' ? 1 - fair.p : fair.p;
      if (chance) priceCell.append(el('span', { class: 'hint', text: ` about ${((price + q.feePerDollar) / chance).toFixed(1)}x ${fair.source === 'climate' ? 'the historical rate' : 'the estimated chance'}` }));
      if (i === best) priceCell.append(el('span', { class: 'tag', text: arrived.size === quotes.length ? 'BEST' : 'BEST SO FAR' }));
      const sizeCell = cell(money(q.maxSize, 0) + (q.partial ? ' (partial)' : ''));
      const acceptCell = el('td');
      const btn = el('button', { type: 'button', class: 'btn solid', text: 'Accept' });
      btn.addEventListener('click', () => accept({ q, price, filled, total, input, name }));
      acceptCell.append(btn);
      tr.append(cell(`${px(q.bid)} / ${px(q.ask)}`), priceCell, cell(money(q.fee)), sizeCell, cell(money(total)), acceptCell);
      return tr;
    }));
  };
  const t0 = performance.now();
  const status = $('rfq-status');
  const finish = () => {
    clearInterval(state.tick);
    $('rfq').disabled = false;
    const declines = quotes.filter((q) => q.declined).length;
    status.textContent = `All replies in. ${quotes.length - declines} quoted, ${declines} declined.${quotes.some((q) => !q.declined && q.partial) ? ' A maker marked partial can only fill part of your size.' : ''}`;
  };
  status.className = 'msg';
  status.textContent = 'Quotes arriving...';
  state.tick = setInterval(() => { if (arrived.size < quotes.length) status.textContent = `Quotes arriving... ${((performance.now() - t0) / 1000).toFixed(1)} s`; }, 100);
  redraw();
  quotes.forEach((q, i) => {
    state.timers.push(setTimeout(() => { arrived.add(i); redraw(); if (arrived.size === quotes.length) finish(); }, q.responseMs));
  });
}

function accept({ q, price, filled, total, input, name }) {
  state.blotter.unshift({ time: new Date().toLocaleTimeString('en-GB'), name, side: input.side, size: filled, mm: q.mm, price, fee: q.fee, total });
  renderBlotter();
  $('blotter').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function renderBlotter() {
  const tb = $('blotter').tBodies[0];
  tb.replaceChildren(...state.blotter.map((b) => {
    const tr = el('tr');
    tr.append(cell(b.time), el('td', { class: 'wrapok', text: b.name }), cell(b.side === 'yes' ? 'Yes' : 'No'), cell(money(b.size, 0)), cell(b.mm), cell(px(b.price)), cell(money(b.fee)), cell(money(b.total)));
    return tr;
  }));
  $('blotter-empty').hidden = state.blotter.length > 0;
  $('blotter-clear').hidden = state.blotter.length === 0;
}

// ---------- futures mode ----------

async function applyPreset(key) {
  const p = PRESETS[key];
  await ensureTable(p.city);
  $('city').value = p.city; $('hazard').value = p.hazard; applyHazard(); showBurstNote();
  $('threshold').value = p.threshold; $('days').value = p.days; $('size').value = p.size; $('side').value = p.side;
  $('lev').value = p.lev; $('lev-out').textContent = p.lev + 'x';
  $('reserve').value = p.reserve; state.reserveEdited = true; $('lead').value = p.lead;
  setDateBounds();
  $('start').value = p.start;
  showChance();
  await runFuture();
  $('fut-result').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

async function runFuture() {
  const input = readContract();
  const msg = $('fut-status');
  msg.className = 'msg';
  if (input.error) { msg.textContent = input.error; msg.className = 'msg warn'; return; }
  const city = await ensureTable($('city').value);
  const { contract, size, side } = input;
  const idx = E.dateToIdx(city, ...contract.startDate.split('-').map(Number));
  if (idx < 0 || idx + contract.days > city.n) {
    msg.textContent = `Pick a window that fits inside the data: ${fmtDate(DATA_START)} to ${fmtDate(addDays(city.start, city.n - 1))}.`;
    msg.className = 'msg warn'; $('fut-result').hidden = true; return;
  }
  const entry = E.priceAt(city, contract, idx, 0);
  if (entry === null) { msg.textContent = 'Too much weather data is missing in that window. Try another date.'; msg.className = 'msg warn'; $('fut-result').hidden = true; return; }
  const lev = Number($('lev').value);
  const reserve = Math.max(0, Number($('reserve').value) || 0);
  const lead = Math.min(30, Math.max(0, Math.round(Number($('lead').value) || 0)));
  const r = E.simulateFuture(city, contract, idx, { side: side === 'yes' ? 'long' : 'short', size, leverage: lev, entry, reserve, leadDays: lead });
  if (!r) { msg.textContent = 'This window cannot be priced.'; msg.className = 'msg warn'; $('fut-result').hidden = true; return; }
  msg.textContent = '';
  $('fut-result').hidden = false;
  state.lastRun = { city, contract, idx, r, size, side, lev, reserve, lead };
  renderFuture();
}

function outcomeWords(run) {
  const { r, size } = run;
  const paid = r.settlePrice === 1 ? 'The event happened, so YES paid.' : r.settlePrice === 0 ? 'The event did not happen, so YES paid nothing.' : '';
  const out = [];
  const last = r.path[r.path.length - 1];
  if (r.outcome === 'settled') {
    const early = last.day < run.contract.days;
    out.push(el('p', { text: `${paid} ${early ? `It was clear by day ${last.day}, so it settled before the window ended.` : 'It settled when the window ended.'}` }));
    out.push(el('p', {}, 'Your result: ', el('b', { class: r.traderPnl >= 0 ? 'gain' : 'loss', text: signed(r.traderPnl) }),
      ` on ${money(r.initialMargin)} put up` + (r.reserveUsed > 0 ? ` plus ${money(r.reserveUsed)} drawn from the cash set aside to meet the rising margin.` : '.') + ' The position was never short of margin.'));
  } else if (r.outcome === 'liquidated') {
    const row = r.path.find((x) => x.day === r.vault.day);
    const prev = r.path[r.path.indexOf(row) - 1];
    const same = money(row.equity) === money(row.marginRequired);
    const when = r.vault.day < 0 ? `${-r.vault.day} ${r.vault.day === -1 ? 'day' : 'days'} before the window starts` : `day ${r.vault.day} of the window`;
    out.push(el('p', {}, el('b', { text: `The position passed to the simulated vault, ${when}. ` }),
      row.marginRequired > 0
        ? `Equity ${money(row.equity, same ? 3 : 2)} was under the ${money(row.marginRequired, same ? 3 : 2)} required` + (r.reserveUsed > 0 ? ' even after the cash set aside was used' : (run.reserve > 0 ? '' : ' with no cash set aside')) + (prev && prev.price !== row.price ? `, after the price moved from ${px(prev.price)} to ${px(row.price)}.` : '.')
        : `Equity ${money(row.equity)} was below zero` + (prev ? `, after the price moved from ${px(prev.price)} to ${px(row.price)}.` : '.')));
    out.push(el('p', {}, (r.vault.refund > 0 ? `You got back ${money(r.vault.refund)} (what was left, less a ${money(E.LIQUIDATION_FEE * size)} fee).` : 'You got back $0.00 (nothing was left).') + ' Your result: ',
      el('b', { class: 'loss', text: signed(r.traderPnl) }), ` on ${money(r.initialMargin + r.reserveUsed)} put up.`));
    if (r.vault.gapLoss > 0) {
      out.push(el('p', {}, el('b', { text: 'The price jumped past the margin. ' }),
        `Equity would have been ${money(-r.vault.gapLoss)}, below zero, so the vault absorbed ${money(r.vault.gapLoss)} that you did not have. You cannot lose more than you put up.`));
    }
    out.push(el('p', {}, `${paid} Vault result: `, el('b', { class: r.vault.pnl >= 0 ? 'gain' : 'loss', text: signed(r.vault.pnl) }),
      ` (fee ${signed(r.vault.fee)}, shortfall absorbed ${signed(-r.vault.gapLoss)}, holding the position to settlement ${signed(r.vault.positionPnl)}).`));
  } else {
    out.push(el('p', { text: 'Too much weather data is missing in this window to settle it, so it ended void and collateral was returned.' }));
  }
  return out;
}

function renderFuture() {
  const run = state.lastRun;
  const { r, city, contract, lev } = run;
  const h = E.getHazard(contract.hazard);
  const facts = el('div', { class: 'facts' });
  const fact = (k, v) => facts.append(el('div', {}, el('span', { class: 'k', text: k }), el('b', { text: v })));
  fact('Window', `${fmtDate(contract.startDate)}, ${contract.days} days`);
  fact('Side', r.side === 'long' ? 'Yes (long)' : 'No (short)');
  fact('Entry price', px(r.entry));
  fact('Leverage', lev + 'x');
  fact('You put up', money(r.initialMargin));
  fact('Cash set aside', `${money(run.reserve, 0)} (used ${money(r.reserveUsed)})`);
  fact('Days held before window', String(run.lead));
  fact('Full amount at risk', money(run.size * (r.side === 'long' ? r.entry : 1 - r.entry)));
  const head = el('p', { class: 'k' });
  head.append(el('span', { class: 'k', text: `${city.name}: ${h.plainName.toLowerCase()} ${h.op} ${contract.threshold} ${h.unit}. Entry is the share of other years in which this window paid.` }));
  $('fut-summary').replaceChildren(head, facts, ...outcomeWords(run));
  const tb = $('fut-table').tBodies[0];
  tb.replaceChildren(...r.path.map((row) => {
    const tr = el('tr');
    if (row.status === 'liquidated') tr.className = 'liq';
    if (row.status === 'vault') tr.className = 'vault';
    const label = { open: 'Open', liquidated: 'Passed to vault', vault: 'With vault', settled: 'Settled', void: 'Void' }[row.status];
    tr.append(cell(row.day < 0 ? `${row.day} (before)` : String(row.day)), cell(px(row.price)), cell(row.marginRequired ? money(row.marginRequired) : '-'),
      cell(money(row.equity)), cell(row.topUp ? signed(row.topUp) : '-'), cell(label), cell(row.vaultPnl ? signed(row.vaultPnl) : '-'));
    return tr;
  }));
  drawCharts();
}

// ---------- charts (small SVG, direct labels) ----------

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
};

function lineChart(host, series, { yMin, yMax, fmt, marks = [], hRule = null, days, d0 = 0 }) {
  const W = Math.max(280, Math.floor(host.clientWidth || 320)), H = 210;
  const m = { l: 46, r: 12, t: 14, b: 26 };
  const x = (d) => m.l + (days === d0 ? 0 : ((d - d0) / (days - d0)) * (W - m.l - m.r));
  const y = (v) => m.t + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - m.t - m.b);
  const s = svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img' });
  for (let i = 0; i <= 4; i++) {
    const v = yMin + ((yMax - yMin) * i) / 4;
    s.append(svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: 'grid-l' }));
    s.append(svg('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'dim' }, fmt(v)));
  }
  s.append(svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'axis' }));
  const step = Math.max(1, Math.ceil((days - d0) / 8));
  for (let d = d0; d <= days; d += step) s.append(svg('text', { x: x(d), y: H - 8, 'text-anchor': 'middle', class: 'dim' }, String(d)));
  s.append(svg('text', { x: W - m.r, y: H - 8, 'text-anchor': 'end', class: 'dim', style: 'display:none' }, ''));
  if (hRule !== null) {
    s.append(svg('line', { x1: m.l, x2: W - m.r, y1: y(hRule.v), y2: y(hRule.v), stroke: '#55617a', 'stroke-dasharray': '3 3' }));
    s.append(svg('text', { x: m.l + 4, y: y(hRule.v) - 4, class: 'dim' }, hRule.label));
  }
  for (const mk of marks) {
    s.append(svg('line', { x1: x(mk.day), x2: x(mk.day), y1: m.t, y2: H - m.b, class: 'mark' }));
    s.append(svg('text', { x: x(mk.day) + (mk.day > d0 + (days - d0) * 0.6 ? -4 : 4), y: m.t + 10, 'text-anchor': mk.day > d0 + (days - d0) * 0.6 ? 'end' : 'start', fill: '#b23a2e', style: 'fill:#b23a2e;font-weight:700' }, mk.label));
  }
  const used = [];
  for (const ln of series) {
    if (!ln.pts.length) continue;
    const d = ln.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.day).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    s.append(svg('path', { d, fill: 'none', stroke: ln.color, 'stroke-width': 2.2, 'stroke-linejoin': 'round', ...(ln.dash ? { 'stroke-dasharray': ln.dash } : {}) }));
    for (const p of ln.pts) s.append(svg('circle', { cx: x(p.day), cy: y(p.v), r: 2.8, fill: ln.color }));
    // direct label near the end of the line, nudged so labels do not sit on each other
    const last = ln.pts[ln.pts.length - 1];
    const below = y(last.v) < H / 2;
    let ly = y(last.v) + (below ? 18 : -9);
    while (used.some((u) => Math.abs(u - ly) < 14)) ly += below ? 14 : -14;
    used.push(ly);
    const lx = Math.min(W - m.r, x(last.day) + (last.day >= days ? -8 : 0));
    s.append(svg('text', { x: lx, y: Math.min(H - m.b - 4, Math.max(m.t + 10, ly)), 'text-anchor': 'end', style: `fill:${ln.color};font-weight:700` }, ln.label));
  }
  host.replaceChildren(s);
}

function drawCharts() {
  const run = state.lastRun;
  if (!run) return;
  const { r, contract } = run;
  const days = r.path[r.path.length - 1].day;
  const d0 = r.path[0].day;
  const liq = r.path.find((x) => x.status === 'liquidated' || (r.vault && x.day === r.vault.day));
  const marks = r.vault ? [{ day: r.vault.day, label: 'To vault' }] : [];
  lineChart($('chart-price'), [{ label: 'Price of YES', color: '#023c96', pts: r.path.map((p) => ({ day: p.day, v: p.price })) }],
    { yMin: 0, yMax: 1, fmt: (v) => v.toFixed(2), marks, hRule: { v: r.entry, label: 'Entry ' + r.entry.toFixed(3) }, days: Math.max(days, d0 + 1), d0 });
  const live = r.path.filter((p) => p.marginRequired > 0 || p.status === 'open' || p.status === 'liquidated');
  const series = [
    { label: 'Equity', color: '#023c96', pts: r.path.filter((p) => !r.vault || p.day <= r.vault.day).map((p) => ({ day: p.day, v: p.status === 'liquidated' ? p.equity : p.equity })) },
    { label: 'Margin required', color: '#b23a2e', dash: '5 3', pts: live.map((p) => ({ day: p.day, v: p.marginRequired })) },
  ];
  if (r.vault) series.push({ label: 'Vault result', color: '#1c7c54', pts: r.path.filter((p) => p.day >= r.vault.day).map((p) => ({ day: p.day, v: p.vaultPnl })) });
  const vals = series.flatMap((s) => s.pts.map((p) => p.v)).concat([0]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.08 || 1;
  lineChart($('chart-money'), series, { yMin: lo - pad, yMax: hi + pad, fmt: (v) => (Math.abs(v) >= 100 ? money(v, 0) : money(v, 1)), marks, days: Math.max(days, d0 + 1), d0 });
  void liq; void contract;
}

let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (state.lastRun && !$('fut-result').hidden) drawCharts(); }, 120); });

init();
