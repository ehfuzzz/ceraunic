// The leg builder behind "Add another leg" in the ticket. One request can hold several legs (2 to 60) and is quoted
// all or nothing. A strip is the same contract on consecutive standard date ranges (four seasons make a year); free
// legs are added one by one with their own weather type, place, trigger level and dates. The ticket's own contract is leg 1
// (it can be left out). The ticket's Request quote button sends the legs; this file only builds them.
import { mode as venueMode, h, fill, amt, unitHead, options, selectField, busy, table, sidePlain, contractNode, groupByCategory, windowName, windowCode, windowSend, hourParts, hoursBody, hourSpan, hoursClock, dayLabel, hourlyOnly, MAX_DAYS_HOURLY, placeSend, rememberPlace } from '../lib.js';
import { whereField } from '../where.js';
import { tipped } from '../tip.js';
import { TIPS } from '../words.js';

const MIN_STRIP = 4, MAX_LEGS = 60;
// The kinds a strip can be built from. "hours" are the six-hour blocks.
const ALL_KINDS = [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['season', 'Seasons'], ['hours', 'Six-hour blocks (hours)']];
const NOUN = { day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], season: ['season', 'seasons'], hours: ['six-hour block', 'six-hour blocks'] };
const noun = (k, n) => (NOUN[k] ?? [k, k])[n === 1 ? 0 : 1];
const val = (field) => field.querySelector('select, input').value;
let uid = 0;

// getLeg(): the ticket's contract as a leg (throws a plain Error while the ticket is incomplete). getPlace(): the ticket's place.
// onChange(): the list changed. -> { el, count(), legs(getLeg), includeTicket(), opened(), refresh() }
export function bundleBuilder({ ctx, meta, getLeg, getPlace, onChange }) {
  const n = ++uid;
  const readings = options((meta.readings ?? []).filter((r) => r.fillable !== false));
  // A preset's first and last instant (the end is the first instant after it), so "in a row" works for days and hours alike.
  const span = (w) => { const hp = hourParts(w); return hp ? hourSpan(hp) : [Date.parse(`${w.start}T00:00:00Z`), Date.parse(`${w.end}T00:00:00Z`) + 864e5]; };
  const presets = [...(meta.presets ?? [])].sort((a, b) => span(a)[0] - span(b)[0]);
  const sellable = (w) => !ctx.dataEnd || String(w.end).slice(0, 10) <= ctx.dataEnd; // a window that ends after the weather data could never settle
  const ofKind = (kind) => presets.filter((w) => w.kind === kind && sellable(w));
  // The public demo has no hourly data: hour windows and six-hour strips are left out.
  const KINDS = ALL_KINDS.filter(([k]) => !(venueMode.demo && k === 'hours'));
  const hoursKnown = !venueMode.demo && (presets.some((w) => w.kind === 'hours') || (meta.places ?? []).some((p) => p.hourly) || (meta.readings ?? []).some((r) => r.hours));
  const presetDays = (code) => presets.find((w) => w.code === code)?.days;

  const legs = []; // extra legs: { market, place (as sent), line, side, size, window: { code } | { start, days } | { start, hours }, label }
  let mode = 'strip', includeFirst = true;

  // ---------- builder ----------
  const modeGroup = h('fieldset', { class: 'seg seg-field' }, h('legend', {}, 'How to build it'),
    [['strip', 'Strip', 'one contract, many dates'], ['free', 'Free legs', 'add any legs']].map(([v, text, tag]) =>
      h('label', {}, h('input', { type: 'radio', name: `bundle-mode-${n}`, value: v, checked: v === 'strip', onchange: () => { mode = v; syncMode(); } }), h('span', {}, text, ' ', h('small', {}, tag)))));
  // The weather types, grouped as on the Markets screen: category, then Level, How fast, How long.
  const reading = selectField('Weather type', [], { onchange: () => { unitHint(); updateHint(); } });
  reading.querySelector('select').replaceChildren(...groupByCategory(readings, (o) => o.raw).flatMap((g) => g.subs.map((s) =>
    h('optgroup', { label: `${g.cat.label}: ${s.sub.label}` }, s.items.map((o) => h('option', { value: o.id }, o.label))))));
  const placeW = whereField({ meta, label: 'Place', onPick: () => updateHint() });
  const line = h('input', { type: 'number', inputmode: 'decimal', step: 'any', required: true });
  const lineLabel = h('span', {}, 'Trigger level');
  const lineField = h('label', { class: 'field' }, lineLabel, line);
  const sideSel = selectField('Pay me if', [{ id: 'yes', label: 'this happens (YES)' }, { id: 'no', label: 'this does not happen (NO)' }]);
  const size = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: '1', value: '500', required: true });
  const kindList = KINDS.filter(([k]) => ofKind(k).length).map(([id, label]) => ({ id, label }));
  const kind = selectField('Kind of dates', kindList, { onchange: () => { fillStart(); countHint(); updateHint(); } });
  // "Start at": any sellable preset of the chosen kind; the strip runs from there.
  const startAt = h('select', { 'aria-label': 'Start the strip at', onchange: () => countHint() });
  const startField = h('label', { class: 'field' }, h('span', {}, 'Start at'), startAt);
  const count = h('input', { type: 'number', inputmode: 'numeric', min: String(MIN_STRIP), max: String(MAX_LEGS), step: '1', value: String(MIN_STRIP) });
  const countField = h('label', { class: 'field' }, h('span', {}, `How many in a row (at least ${MIN_STRIP})`), count);
  const countNote = h('p', { class: 'hint span-all', 'aria-live': 'polite' });
  const hint = h('p', { class: 'hint warn span-all', 'aria-live': 'polite' });
  const hourGroups = () => {
    const days = new Map();
    for (const w of ofKind('hours')) { const hp = hourParts(w); if (hp) (days.get(hp.date) ?? days.set(hp.date, []).get(hp.date)).push([w, hp]); }
    return [...days.entries()].map(([date, ws]) => h('optgroup', { label: `Hours, ${dayLabel(date)} (UTC)` }, ws.map(([w, hp]) => h('option', { value: w.code }, `${hoursClock(hp) || w.label} UTC`))));
  };
  const winSel = h('select', { 'aria-label': 'Dates', onchange: () => { syncMode(); updateHint(); } },
    KINDS.filter(([k]) => k !== 'hours').map(([k, title]) => (ofKind(k).length ? h('optgroup', { label: title }, ofKind(k).map((w) => h('option', { value: w.code }, w.label))) : null)),
    hourGroups(),
    h('option', { value: '' }, 'Custom dates…'),
    hoursKnown ? h('option', { value: 'hours' }, 'Custom hours…') : null);
  const winField = h('label', { class: 'field' }, h('span', {}, 'Dates'), winSel);
  const startIn = h('input', { type: 'date', 'aria-label': 'Start date' });
  const daysIn = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '366', step: '1', value: '7', 'aria-label': 'Number of days' });
  const customField = h('div', { class: 'form-grid span-all' },
    h('label', { class: 'field' }, h('span', {}, 'Start date'), startIn), h('label', { class: 'field' }, h('span', {}, 'Number of days (1 to 366)'), daysIn));
  const hDate = h('input', { type: 'date', 'aria-label': 'Start date for the hours' });
  const hHour = h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '23', step: '1', value: '9', 'aria-label': 'Start hour, 0 to 23, UTC' });
  const hCount = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '72', step: '1', value: '5', 'aria-label': 'Number of hours, 1 to 72' });
  const hoursField = h('div', { class: 'form-grid span-all' },
    h('label', { class: 'field' }, h('span', {}, 'Start date'), hDate), h('label', { class: 'field' }, h('span', {}, 'Start hour (0 to 23, UTC)'), hHour),
    h('label', { class: 'field' }, h('span', {}, 'Number of hours (1 to 72)'), hCount));
  const add = h('button', { type: 'submit', class: 'btn sm primary' }, 'Add to the list');
  const year = h('button', { type: 'button', class: 'btn sm', id: `year-btn-${n}`, 'aria-describedby': `year-note-${n}`, title: 'The next four seasons in a row' }, 'Next four seasons (a year)');
  const yearNote = h('p', { class: 'hint', id: `year-note-${n}`, 'aria-live': 'polite' });
  const addMsg = h('p', { class: 'msg', 'aria-live': 'polite' });

  const builder = h('form', { class: 'builder', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(add, addMsg, () => addLegs()); } },
    modeGroup,
    h('div', { class: 'form-grid' }, reading, placeW.el, lineField, sideSel,
      h('label', { class: 'field' }, h('span', {}, `Payout per leg${unitHead()}`), size), kind, startField, countField, winField, countNote, customField, hoursField, hint),
    h('div', { class: 'btn-row' }, add, year), yearNote, addMsg);
  year.addEventListener('click', () => busy(year, addMsg, () => addLegs({ kind: 'season', n: 4, from: 0 })).then(syncYear));

  function syncMode() {
    kind.hidden = startField.hidden = countField.hidden = countNote.hidden = year.hidden = yearNote.hidden = mode !== 'strip';
    winField.hidden = mode !== 'free';
    customField.hidden = mode !== 'free' || winSel.value !== '';
    hoursField.hidden = mode !== 'free' || winSel.value !== 'hours';
    add.textContent = mode === 'strip' ? 'Add the strip to the list' : 'Add this leg to the list';
    unitHint(); countHint(); updateHint();
  }
  function unitHint() {
    const r = readings.find((x) => x.id === val(reading))?.raw;
    lineLabel.textContent = `Trigger level${r?.unit ? ` (${r.unit})` : ''}`;
  }
  function fillStart() {
    const list = ofKind(val(kind)), keep = startAt.value;
    startAt.replaceChildren(...list.map((w, i) => h('option', { value: String(i) }, w.label)));
    if (keep && Number(keep) < list.length) startAt.value = keep;
  }
  // The longest run of consecutive presets of a kind, from the one at index `from` (each starts when the one before ends).
  function run(k, from = 0) {
    const out = [];
    for (const w of ofKind(k).slice(from)) {
      if (out.length && span(w)[0] !== span(out.at(-1))[1]) break;
      out.push(w);
    }
    return out;
  }
  function countHint() {
    const k = val(kind);
    if (!k) return;
    const from = Number(startAt.value) || 0, r = run(k, from).length;
    count.max = String(r);
    countNote.textContent = `${r} ${noun(k, r)} in a row from "${ofKind(k)[from]?.label ?? ''}" ${r === 1 ? 'is' : 'are'} open for sale and inside the weather data.`;
  }
  // The year button: four seasons in a row from the soonest one. When the data ends first, it stays off and says why.
  function syncYear() {
    const r = run('season', 0), ok = r.length >= MIN_STRIP;
    year.disabled = !ok;
    yearNote.textContent = ok ? '' : `Only ${r.length} season range${r.length === 1 ? ' is' : 's are'} open for sale in a row and inside the weather data${ctx.dataEnd ? ` (it ends ${ctx.dataEnd})` : ''}, so a year of four seasons is not possible.`;
  }

  // What stops this choice of weather type, place and dates, in one plain sentence; '' when nothing does. w: a window as picked.
  const readingNow = () => readings.find((x) => x.id === val(reading))?.raw;
  const placeNow = () => { const p = placeW.place; return p ? (meta.places ?? []).find((x) => x.id === p.id) ?? p : null; };
  const isHours = (w) => w.hours != null || !!hourParts(w.code);
  function problem(wins) {
    const r = readingNow(), p = placeNow();
    if (!r) return '';
    if (!p) return 'Pick a place.';
    if (hourlyOnly(r) && !p.hourly) return venueMode.demo ? `${r.label} needs hourly data, which is not in this demo.` : `${r.label} is open only at places with hourly data, and ${p.name} has none.`;
    if (wins.some(isHours)) {
      if (!r.hours) return `${r.label} is read once a day, so it cannot take hour windows.`;
      if (!p.hourly) return `${p.name} has no hourly weather data, so hour windows are not open there.`;
    }
    if (hourlyOnly(r) && wins.some((w) => (w.days ?? presetDays(w.code)) > MAX_DAYS_HOURLY)) return `${r.label} takes windows of up to ${MAX_DAYS_HOURLY} days.`;
    return '';
  }
  // The windows the form would add right now, for the hint line (no errors thrown here).
  function plannedNow() {
    if (mode === 'strip') { const k = val(kind); return k === 'hours' ? [{ code: ofKind('hours')[0]?.code }] : k === 'season' ? [{ days: presetDays(ofKind('season')[0]?.code) }] : []; }
    if (winSel.value === 'hours') return [hoursBody('0000-00-00', 0, 1)];
    return winSel.value ? [{ code: winSel.value }] : [];
  }
  function updateHint() { hint.textContent = problem(plannedNow()); }

  async function addLegs(pickStrip) {
    const lineV = Number(line.value), sizeV = Number(size.value), pl = placeW.place;
    if (!pl) throw new Error('Pick a place.');
    if (line.value === '' || !Number.isFinite(lineV)) throw new Error('Enter a trigger level.');
    if (!(sizeV > 0)) throw new Error(venueMode.live ? `The payout must be an amount of ${venueMode.token} above zero.` : 'The payout must be a dollar amount above zero.');
    const sent = placeSend(pl);
    rememberPlace({ ...pl, id: sent }); // so a leg on a point reads as its name in the list
    const base = { market: val(reading), place: sent, line: lineV, side: val(sideSel), size: sizeV };
    let picked;
    if (pickStrip || mode === 'strip') {
      const k = pickStrip?.kind ?? val(kind), from = pickStrip?.from ?? (Number(startAt.value) || 0), cnt = pickStrip?.n ?? Math.floor(Number(count.value));
      if (!(cnt >= MIN_STRIP)) throw new Error(`A strip needs at least ${MIN_STRIP} date ranges in a row.`);
      const r = run(k, from);
      if (r.length < cnt) throw new Error(`Only ${r.length} ${k === 'hours' ? 'six-hour block' : k} range${r.length === 1 ? ' is' : 's are'} open for sale in a row, so a strip of ${cnt} is not possible.`);
      picked = r.slice(0, cnt).map((w) => ({ code: w.code, label: w.label, days: w.days }));
    } else if (winSel.value === 'hours') {
      const date = hDate.value, hour = Number(hHour.value), k = Number(hCount.value);
      if (!date) throw new Error('Pick a start date.');
      if (ctx.simDate && date <= ctx.simDate) throw new Error(`Custom hours must start on a date after ${ctx.simDate}.`);
      if (hHour.value === '' || !Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('The start hour is a whole number from 0 to 23, in UTC.');
      if (hCount.value === '' || !Number.isInteger(k) || k < 1 || k > 72) throw new Error('The number of hours is a whole number from 1 to 72.');
      const endDate = new Date(hourSpan({ date, hour, hours: k })[1] - 1).toISOString().slice(0, 10);
      if (ctx.dataEnd && endDate > ctx.dataEnd) throw new Error(`These hours end after the last day of weather data (${ctx.dataEnd}).`);
      const body = hoursBody(date, hour, k);
      picked = [{ ...body, label: windowName(windowCode(body), meta) }];
    } else if (winSel.value) {
      picked = [{ code: winSel.value, label: windowName(winSel.value, meta), days: presetDays(winSel.value) }];
    } else {
      const start = startIn.value, days = Math.floor(Number(daysIn.value));
      if (!start) throw new Error('Pick a start date.');
      if (ctx.simDate && start <= ctx.simDate) throw new Error(`Custom dates must start after ${ctx.simDate}.`);
      if (!(days >= 1 && days <= 366)) throw new Error('Days must be from 1 to 366.');
      picked = [{ start, days, label: windowName(windowCode({ start, days }), meta) }];
    }
    const why = problem(picked);
    if (why) throw new Error(why);
    if (legs.length + picked.length + 1 > MAX_LEGS) throw new Error(`A request can hold at most ${MAX_LEGS} legs.`);
    for (const w of picked) legs.push({ ...base, window: w });
    changed();
    addMsg.className = 'msg ok-text';
    addMsg.textContent = `Added ${picked.length} leg${picked.length === 1 ? '' : 's'}.`;
  }

  // ---------- the leg list ----------
  const list = h('div', { class: 'leg-list-box' });
  const first = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { includeFirst = e.target.checked; changed(); } }), ' Include the ticket’s own contract as leg 1');
  const firstText = h('span', { class: 'muted' });

  function changed() {
    drawList();
    onChange?.();
  }
  function ticketText() {
    try { const l = getLeg(); return h('span', {}, contractNode({ market: l.market, place: l.place, line: l.line, window: l.window }, meta), `, ${amt(l.size)} payout, pays if `, sidePlain(l.side, { inSentence: true })); } catch (e) { return h('span', { class: 'muted' }, `Finish the ticket to see it here. ${e.message}`); }
  }
  function drawList() {
    const total = legs.reduce((s, l) => s + l.size, 0);
    fill(firstText, includeFirst ? ticketText() : '');
    fill(list, h('div', { class: 'section-head' }, h('h3', {}, `Legs added (${legs.length})`),
      h('button', { type: 'button', class: 'btn sm', disabled: !legs.length, onclick: () => { legs.length = 0; changed(); } }, 'Clear')),
    first, includeFirst ? h('p', { class: 'hint' }, firstText) : null,
    legs.length ? h('div', { class: 'scroll leg-scroll' }, table([
      { label: '#', num: true, get: (l) => String(legs.indexOf(l) + 1 + (includeFirst ? 1 : 0)) },
      { label: 'Contract', get: (l) => contractNode(l, meta) },
      { label: 'Pays if', get: (l) => sidePlain(l.side) },
      { label: `Payout${unitHead()}`, num: true, get: (l) => amt(l.size) },
      { label: '', get: (l) => h('button', { type: 'button', class: 'btn sm', 'aria-label': `Remove leg ${legs.indexOf(l) + 1 + (includeFirst ? 1 : 0)}`, onclick: () => { legs.splice(legs.indexOf(l), 1); changed(); } }, 'Remove') },
    ], legs)) : h('p', { class: 'hint' }, 'No other legs yet. Build a strip or add a leg below.'),
    legs.length ? h('p', { class: 'hint' }, `${legs.length + (includeFirst ? 1 : 0)} legs, ${amt(total)} of payout besides the ticket. One quote for all of them; you take all of it or none.`) : null);
  }

  // Start the builder from the ticket the first time it is opened, so a strip is one click from the contract on screen.
  let primed = false;
  function opened() {
    drawList();
    if (primed) return;
    primed = true;
    try {
      const l = getLeg();
      if (readings.some((r) => r.id === l.market)) reading.querySelector('select').value = l.market;
      line.value = l.line; sideSel.querySelector('select').value = l.side; size.value = l.size;
      const p = getPlace();
      if (p) placeW.set(p);
    } catch { /* the ticket is incomplete: the builder starts empty */ }
    unitHint(); updateHint();
  }

  fillStart(); syncMode(); syncYear(); drawList();
  const el = h('div', { class: 'bundle-inline' }, h('p', { class: 'hint' }, tipped('One request, several legs, one price for all. You take all of it or none.', TIPS.legs), ' ', tipped('A strip (the same contract over four or more date ranges in a row) gets a lower margin.', TIPS.strip)), list, h('h3', {}, 'Add legs'), builder);
  return {
    el, opened,
    count: () => legs.length,
    includeTicket: () => includeFirst,
    refresh: () => { if (el.isConnected && !el.closest('[hidden]')) drawList(); },
    // The legs to send: the ticket's contract (unless left out), then the added ones; windows as the request wants them.
    legs: (ticket) => [...(includeFirst ? [ticket()] : []), ...legs].map((l) => ({ market: l.market, place: l.place, line: l.line, side: l.side, size: l.size, window: windowSend(l.window) })),
  };
}
