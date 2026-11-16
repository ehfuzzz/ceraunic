// Market: one screen. The ticket (where, when, what weather pays, how much, Request quotes) and the live quotes sit side by side;
// under them the history and risk of the same contract, then the account's positions.
import { api, mode, qs, h, fill, money, amt, unitHead, cents, pct, unitText, placeName, windowBody, windowQuery, windowName, windowCode, hourParts, hoursBody, hourSpan, hoursClock, localHours, dayLabel, hourlyOnly, MAX_DAYS_HOURLY, busy, store, save, sideShort, loading, errorNote, CONTRACT_STATUS, categoryOf, measureShort, lagText, perUnit, features, placeSend, rememberPlace } from '../lib.js';
import { ruleOf, ruleText, cmpWord, levelWords, oftenText, checkLevel, ticketSummary, roundMoney, TIPS, priceGate, FORECAST_LATER_TEXT, FORECAST_WAIT_MS } from '../words.js';
import { forecastNote } from '../forecast-note.js';
import { tip, tipped } from '../tip.js';
import { whereField } from '../where.js';
import { quotePanel } from '../quotes.js';
import { riskPanel } from '../risk.js';
import { positionsBox } from '../positions.js';
import { bundleBuilder } from './bundle.js';

const DEBOUNCE_MS = 350;
// The segmented control above the date chips. Hours and Custom are added where they apply.
const KINDS = [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['season', 'Seasons']];
const kindOfCode = (code, presets) => {
  const p = (presets ?? []).find((x) => x.code === code);
  if (p) return p.kind === 'custom' ? 'day' : p.kind;
  const c = String(code ?? '');
  return /H\d{2}x\d+$/.test(c) ? 'hours' : /W\d+$/.test(c) ? 'week' : /M\d{2}$/.test(c) ? 'month' : /Q\d$/.test(c) ? 'season' : 'day';
};
let sideUid = 0;

export default async function market(root, [id, placeParam, windowParam], ctx) {
  const title = h('div', { class: 'market-head' }, h('p', { class: 'crumb-back' }, h('a', { href: '#/markets' }, '← Markets')));
  const desk = h('div', { class: 'desk' }, loading('Loading the market'));
  root.append(title, desk);

  let meta, m, where;
  const feat = {};
  const storeKey = `venue.place.${ctx.account}`;
  try {
    meta = await ctx.meta();
    Object.assign(feat, features(meta));
    if (!ctx.simDate) await ctx.refreshTop();
    const known = (pid) => (meta.places ?? []).find((x) => x.id === pid || x.code === pid)?.id; // a link may carry a place code
    const pick = (p) => (p && (feat.resolve ? placeSend(p) : known(p)));
    const wanted = [placeParam, store(storeKey, '')].map(pick).find(Boolean);
    const win = windowParam ? windowQuery(windowBody(windowParam)) : {};
    const tries = [{ place: wanted, ...win }, { place: wanted }, {}];
    let lastErr;
    for (const t of tries) {
      try { m = await api(`/markets/${encodeURIComponent(id ?? '')}${qs(t)}`); break; } catch (e) {
        lastErr = e;
        if (!['bad_request', 'not_found', 'data_unavailable'].includes(e.code) || e.status === 404 && e.message.includes('market')) break; // not a place or date problem: stop here
      }
    }
    if (!m) throw lastErr;
  } catch (e) { desk.replaceChildren(errorNote(e)); return; }

  const reading = m.reading ?? {};
  const unit = reading.unit ?? '';
  const onlyHourly = hourlyOnly(reading); // RAIN-1H and its kin: open only at places with hourly data
  const maxDays = onlyHourly ? MAX_DAYS_HOURLY : 366;
  const sellable = (m.tier !== 'C' || onlyHourly) && reading.fillable !== false;
  const hourlyPlaces = (meta.places ?? []).filter((p) => p.hourly);
  // Does this server know about hours at all? If not, the Hours group is left out rather than shown as broken.
  // The public demo has no hourly data, so it leaves the Hours group out.
  const hoursKnown = !mode.demo && ((meta.presets ?? []).some((w) => w.kind === 'hours') || hourlyPlaces.length > 0 || (meta.readings ?? []).some((r) => r.hours));
  const cat = categoryOf(reading);
  const dateWord = mode.live ? 'today' : `the simulated date ${ctx.simDate ?? ''}`.trim();

  const terms = h('p', { class: 'terms', 'aria-live': 'polite' });
  const lagNote = h('p', { class: 'hint lag-note' });
  fill(title, h('p', { class: 'crumb-back' }, h('a', { href: '#/markets' }, '← Markets'), h('span', { class: 'sep' }, '/'), cat.label),
    h('h1', {}, reading.label ?? m.id), h('p', { class: 'market-meta' }, `${measureShort(reading)}${unit ? `, in ${unit}` : ''}`), terms, lagNote);
  terms.textContent = `${ruleText(reading.plain).replace(/\.?$/, '.')}`;
  // Live: the source publishes a reading some days after the window ends; say so under the sentence.
  if (lagText(reading)) lagNote.textContent = `Settles ${lagText(reading)} after the window ends, when the reading is published.`;
  else lagNote.hidden = true;

  if (!sellable) {
    desk.replaceChildren(h('p', { class: 'notice' }, h('b', {}, 'This market cannot be filled. '), m.tierReason ?? 'There is no data source for it yet.', ' Nobody can sell it until a data source is named.'));
    return;
  }

  // ---------- state ----------
  let place = m.place, detail = m, price = null, seqPlace = 0, seqPrice = 0, lineTimer = 0, dateTimer = 0, slowTimer = 0;
  // While a place's forecast loads: the contract waited for, since when, and the timer that asks again.
  let forecastWait = { key: null, since: 0 }, forecastTimer = 0;
  // The dates as the page keeps them: { code }, custom days { start, days }, or custom hours { start: 'YYYY-MM-DDTHH', hours }.
  const asWin = (w) => {
    if (!w) return null;
    if (w.preset && w.code) return { code: w.code };
    const hp = hourParts(w);
    return hp ? hoursBody(hp.date, hp.hour, hp.hours) : { start: w.start, days: w.days };
  };
  const winIsHours = (w) => !!w && (w.hours != null || !!hourParts(w.code) || (meta.presets ?? []).some((p) => p.code === w.code && p.kind === 'hours'));
  let win = asWin(m.window);
  let custom = win?.hours != null ? 'hours' : win?.start ? 'days' : null; // which custom row is open
  let viewKind = custom ? 'custom' : kindOfCode(win?.code, meta.presets); // which group of dates the segmented control shows
  ctx.onCleanup(() => { clearTimeout(lineTimer); clearTimeout(dateTimer); clearTimeout(slowTimer); });
  const placeInfo = () => (meta.places ?? []).find((x) => x.id === place?.id);
  const cantFill = () => onlyHourly && !placeInfo()?.hourly;
  rememberPlace(place);

  // ---------- the ticket ----------
  where = whereField({ meta, onPick: (p) => loadDetail({ place: placeSend(p), reset: true }) });
  where.set(place);
  const fillNote = h('p', { class: 'notice', hidden: true, role: 'status' });
  const slowText = h('span', {});
  const slowNote = h('p', { class: 'hint slow-note', role: 'status', 'aria-live': 'polite', hidden: true }, slowText, ' ', tip(TIPS.gridCell, { label: 'What is a grid cell?' }));
  const setSlow = (text) => { slowText.textContent = text; slowNote.hidden = !text; };
  const kindSeg = h('div', { class: 'seg seg-sm kinds', role: 'group', 'aria-label': 'Kind of dates' });
  const chipsArea = h('div', { class: 'chips-area' });
  const customToggle = h('div', { class: 'seg seg-sm', role: 'group', 'aria-label': 'Custom dates or custom hours', hidden: true });
  const customRow = h('div', { class: 'custom-dates', hidden: true });
  const startIn = h('input', { type: 'date', 'aria-label': 'Start date', oninput: () => { clearTimeout(dateTimer); dateTimer = setTimeout(onCustom, DEBOUNCE_MS); } });
  const daysIn = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: String(maxDays), step: '1', value: '7', 'aria-label': 'Number of days', oninput: () => { clearTimeout(dateTimer); dateTimer = setTimeout(onCustom, DEBOUNCE_MS); } });
  const dateMsg = h('p', { class: 'msg', 'aria-live': 'polite' });
  customRow.append(h('label', { class: 'field' }, h('span', {}, 'Start date'), startIn), h('label', { class: 'field' }, h('span', {}, `Days (1 to ${maxDays})`), daysIn),
    h('p', { class: 'hint span-all' }, `Must start after ${dateWord}. Quoted by the house and makers only; cannot rest.`));
  // Custom hours: a date, a start hour in UTC and a number of hours.
  const hoursRow = h('div', { class: 'custom-dates custom-hours', hidden: true });
  const hDate = h('input', { type: 'date', 'aria-label': 'Start date for the hours', oninput: () => { clearTimeout(dateTimer); dateTimer = setTimeout(onCustomHours, DEBOUNCE_MS); } });
  const hHour = h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '23', step: '1', value: '9', 'aria-label': 'Start hour, 0 to 23, UTC', oninput: () => { clearTimeout(dateTimer); dateTimer = setTimeout(onCustomHours, DEBOUNCE_MS); } });
  const hCount = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '72', step: '1', value: '5', 'aria-label': 'Number of hours, 1 to 72', oninput: () => { clearTimeout(dateTimer); dateTimer = setTimeout(onCustomHours, DEBOUNCE_MS); } });
  const hLocal = h('p', { class: 'hint span-all', 'aria-live': 'polite' });
  hoursRow.append(h('label', { class: 'field' }, h('span', {}, 'Start date'), hDate), h('label', { class: 'field' }, h('span', {}, 'Start hour (UTC)'), hHour),
    h('label', { class: 'field' }, h('span', {}, 'Hours (1 to 72)'), hCount), hLocal,
    h('p', { class: 'hint span-all' }, `Hours are UTC and must start on a date after ${dateWord}. Quoted by the house and makers only; cannot rest.`));
  const when = h('div', { class: 'tfield when' }, kindSeg, chipsArea, customToggle, customRow, hoursRow, dateMsg);

  // Step 3, what weather pays you: the reading's rule as a sentence with the trigger level box in it, the suggested
  // levels, then which way pays. The box keeps its id and its check; the sides sent stay yes and no.
  const rule = ruleOf(reading.plain);
  const levelAria = `Trigger level${unit ? `, in ${unit}` : ''}`;
  const lineInput = h('input', { type: 'number', inputmode: 'decimal', step: 'any', id: 'line-input', required: true, 'aria-label': levelAria, class: 'level-input', oninput: () => { drawSummary(); clearTimeout(lineTimer); lineTimer = setTimeout(onLine, DEBOUNCE_MS); } });
  const cmpEl = h('b', { class: 'cmp' });
  const unitEl = unit ? h('span', { class: 'rule-unit' }, unit) : null;
  const ruleRow = rule
    ? h('p', { class: 'rule-sentence' }, 'Pay me if ', h('span', { class: 'rule-subject' }, rule.subject), ' is ', cmpEl, ' ', h('span', { class: 'level-box' }, lineInput, unitEl))
    : [h('p', { class: 'rule-sentence' }, ruleText(reading.plain)), h('p', { class: 'rule-sentence' }, 'Trigger level ', h('span', { class: 'level-box' }, lineInput, unitEl))];
  const gridHint = h('span', { class: 'grid-hint' });
  const levelHelp = h('p', { class: 'hint level-help' }, tipped('This number is the trigger level.', TIPS.trigger), ' ', gridHint);
  const lineMsg = h('p', { class: 'msg', 'aria-live': 'polite' });
  const quickTip = h('span', { class: 'quick-tip' });
  const quick = h('div', { class: 'chips quick', role: 'group', 'aria-label': 'Suggested trigger levels' });
  const quickBox = h('div', { class: 'quick-box' }, h('p', { class: 'hint quick-label' }, 'Suggested levels, and how often each happens ', quickTip), quick);

  const n = ++sideUid;
  const sideSubs = {};
  const sideGroup = h('fieldset', { class: 'seg seg-field side-pick' }, h('legend', { class: 'sr-only' }, 'Which way pays you'),
    [['yes', 'Pay me if this happens'], ['no', 'Pay me if this does not happen']].map(([v, text]) => {
      sideSubs[v] = h('small', { class: 'side-sub' });
      return h('label', {}, h('input', { type: 'radio', name: `side-${n}`, value: v, checked: v === 'yes' }),
        h('span', {}, h('span', { class: 'side-main' }, text), sideSubs[v], h('small', { class: 'side-tag' }, sideShort(v))));
    }));

  // Step 4, how much: the payout, and the estimated cost from the indicative price.
  const size = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: '1', value: '1000', required: true, id: 'size-input' });
  const sizeField = h('div', { class: 'field size-field' }, h('label', { for: 'size-input' }, `Payout if it happens${unitHead()}`), ' ', tip(TIPS.payout, { label: 'What is the payout?' }), size);
  const costText = h('span', { class: 'cost-text' });
  const estimate = h('p', { class: 'estimate', 'aria-live': 'polite', hidden: true }, costText, ' ', tip(TIPS.cost, { label: 'What is the estimated cost?' }));
  const chanceText = h('span', {});
  const chanceLine = h('p', { class: 'hint chance-line', hidden: true }, chanceText, ' ', tip(TIPS.chance, { label: 'What is the model chance?' }));
  const indicative = h('p', { class: 'indicative hint', 'aria-live': 'polite' }); // a reason when there is no price
  const sentence = h('p', { class: 'contract-sentence', 'aria-live': 'polite' });
  const sourceLine = h('p', { class: 'hint source-line' });
  const forecastLine = h('div', { class: 'forecast-line' }); // how a forecast price was made, when it was
  const go = h('button', { type: 'submit', class: 'btn primary', id: 'request-quote' }, 'Request quotes');
  const msg = h('p', { class: 'msg', 'aria-live': 'polite' });
  const blocked = h('p', { class: 'blocked', role: 'status' });
  const done = h('div', { class: 'filled', 'aria-live': 'polite' });

  // Advanced: rest at my price, partner code, my resting requests.
  const limit = h('input', { type: 'number', inputmode: 'decimal', min: '0.1', max: '99.9', step: '0.1', placeholder: 'for example 35', 'aria-label': `My price, cents ${perUnit()}` });
  const rest = h('button', { type: 'button', class: 'btn sm' }, 'Leave it resting at my price');
  const restMsg = h('p', { class: 'msg', 'aria-live': 'polite' });
  const partner = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'optional', 'aria-label': 'Partner code' });
  const myRest = h('div', { class: 'my-rest' });
  const advanced = h('div', { class: 'advanced', id: 'advanced-box', hidden: true },
    h('h3', { class: 'adv-title' }, tipped('Resting at my price', TIPS.rest)),
    h('p', { class: 'hint rest-help' }, `Name the most you will pay ${perUnit()}${mode.live ? '' : ' of payout'}. Nothing is taken until another user asks for the other side and the two prices meet. If one is waiting already, you are matched at once.`),
    h('div', { class: 'rest-form' }, h('label', { class: 'field' }, h('span', {}, `My price, cents ${perUnit()}`), limit), rest),
    h('p', { class: 'hint rest-off', hidden: true }, 'Resting needs a standard date range. Pick a day, week, month, season or six-hour block above.'), restMsg,
    h('div', { class: 'field' }, h('span', {}, tipped('Partner code', TIPS.partner)), partner), myRest);
  const legBox = h('div', { class: 'legs-box', id: 'legs-box', hidden: true });
  const legsLink = h('button', { type: 'button', class: 'linklike', 'aria-expanded': 'false', 'aria-controls': 'legs-box' }, 'Add another leg');
  const advLink = h('button', { type: 'button', class: 'linklike', 'aria-expanded': 'false', 'aria-controls': 'advanced-box' }, 'Advanced');
  const toggler = (btn, box, onOpen) => btn.addEventListener('click', () => {
    box.hidden = !box.hidden;
    btn.setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) onOpen?.();
  });

  const step = (cls, title, ...kids) => h('li', { class: `step ${cls}` }, title ? h('h3', { class: 'step-title' }, title) : null, ...kids);
  const form = h('form', { class: 'ticket-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); request(); } },
    h('h2', {}, 'Request a quote'),
    h('ol', { class: 'steps' },
      step('step-where', null, where.el, slowNote, fillNote),
      step('step-when', 'When', when),
      step('step-what', 'What weather pays you', h('div', { class: 'tfield line' }, ruleRow, levelHelp, lineMsg, quickBox), sideGroup),
      step('step-size', 'How much', sizeField, estimate, chanceLine, indicative)),
    sentence, sourceLine, forecastLine, blocked, go, msg, done,
    h('p', { class: 'ticket-links' }, h('span', {}, legsLink, ' ', tip(TIPS.legs, { label: 'What is a leg?' })), h('span', {}, advLink, ' ', tip(TIPS.advanced, { label: 'What is in Advanced?' }))), legBox, advanced);
  const ticketCol = h('section', { class: 'ticket-col', 'aria-label': 'Quote ticket' }, form);

  // ---------- quotes, risk, positions ----------
  const positions = positionsBox({ ctx, meta, onChanged: () => {} });
  const panel = quotePanel({
    size: 1000, meta,
    onAccepted: (r) => {
      ctx.refreshTop();
      const ps = r.positions ?? [];
      const payout = ps.reduce((s, p) => s + (p.size ?? 0), 0), paid = ps.reduce((s, p) => s + (p.cost ?? (p.pricePaid ?? 0) * (p.size ?? 0)) + (p.feePaid ?? 0), 0);
      fill(done, h('p', { class: 'ok' }, `Bought: ${money(payout)} of payout for ${money(paid)}. `, h('button', { type: 'button', class: 'linklike', onclick: () => {
        positions.el.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      } }, 'See it in positions')));
      positions.addFresh(ps);
    },
  });
  ctx.onCleanup(() => panel.stop());
  const quotesCol = h('section', { class: 'quotes-col', 'aria-label': 'Quotes' }, h('h2', {}, 'Quotes'), panel.el);
  desk.replaceChildren(ticketCol, quotesCol);

  const risk = riskPanel({ ctx, meta, reading });
  risk.onSize((v) => { size.value = v; drawSummary(); });
  size.addEventListener('input', () => { risk.setSize(size.value); drawSummary(); });
  root.append(risk.el, positions.el);
  positions.load();

  // ---------- bundle: "Add another leg" opens the leg builder under the ticket ----------
  const sideValue = () => form.querySelector(`input[name=side-${n}]:checked`).value;
  const amount = () => {
    const a = Number(size.value);
    if (!(a > 0)) throw new Error(mode.live ? `The payout must be an amount of ${mode.token} above zero.` : 'The payout must be a dollar amount above zero.');
    return a;
  };
  const ticketLeg = () => ({ market: m.id, place: placeSend(place), line: validLine(), window: validWindow(), side: sideValue(), size: amount() });
  const bundle = bundleBuilder({ ctx, meta, getLeg: ticketLeg, getPlace: () => place, onChange: syncGo });
  legBox.append(bundle.el);
  toggler(legsLink, legBox, () => bundle.opened());
  toggler(advLink, advanced, loadMyRest);
  function syncGo() {
    const k = bundle.count();
    go.textContent = k ? `Request quotes for ${k + (bundle.includeTicket() ? 1 : 0)} legs` : 'Request quotes';
    legsLink.textContent = k ? `Add another leg (${k} added)` : 'Add another leg';
  }
  form.addEventListener('change', (e) => { if (e.target.name === `side-${n}`) { drawSide(); drawSummary(); updateRisk(); } });

  function request() {
    busy(go, msg, async () => {
      const a = amount();
      let body, shown;
      if (bundle.count()) {
        const legs = bundle.legs(ticketLeg);
        if (legs.length < 2) throw new Error('A request with several legs needs at least 2 legs.');
        body = { account: ctx.account, legs: legs.map((l) => ({ market: l.market, place: l.place, line: l.line, window: l.window, side: l.side, size: l.size })) };
        shown = legs.reduce((s, l) => s + l.size, 0);
      } else {
        body = { account: ctx.account, ...contract(), side: sideValue(), size: a };
        shown = a;
      }
      if (partner.value.trim()) body.partner = partner.value.trim();
      done.replaceChildren();
      panel.clear('Asking makers…');
      let r;
      try { r = await api('/rfq', body); } catch (e) {
        if (e.code !== 'data_unavailable') throw e;
        // No forecast for a contract that needs one: a plain notice, not a red error. Nothing was asked of the makers.
        msg.textContent = e.message; msg.className = 'msg msg-note';
        return;
      }
      panel.start(r, shown);
      if (narrow.matches) quotesCol.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }).then(() => { go.disabled = isBlocked; if (msg.textContent) panel.clear('No quotes.'); });
  }
  const contract = () => ({ market: m.id, place: placeSend(place), line: validLine(), window: validWindow() });
  const narrow = window.matchMedia('(max-width: 899px)');

  let isBlocked = false; // busy() re-enables a button when its request ends; this keeps a blocked ticket blocked
  // quiet: the same sentence is already on the screen where the price would be.
  const block = (text, quiet = false) => { isBlocked = !!text; go.disabled = rest.disabled = isBlocked; blocked.textContent = quiet ? '' : text ?? ''; };

  // Resting interest: a request that waits at my price. Nothing is charged until it matches.
  rest.addEventListener('click', () => busy(rest, restMsg, async () => {
    const c = Number(limit.value);
    if (!(c > 0 && c < 100)) throw new Error('Enter your price in cents, between 0 and 100.');
    const r = await api('/interest', { account: ctx.account, ...contract(), side: sideValue(), size: amount(), limit: Math.round(c * 10) / 1000 });
    const hit = r.matched ?? [];
    restMsg.className = 'msg ok-text';
    restMsg.textContent = hit.length ? `Matched at once: ${hit.length} position${hit.length === 1 ? '' : 's'} bought. No other money was taken.` : 'Resting. No money has been taken, and none is taken until it matches.';
    ctx.refreshTop();
    if (hit.length) positions.addFresh(hit);
    loadMyRest();
  }).then(() => { rest.disabled = isBlocked; }));
  async function loadMyRest() {
    try {
      const r = await api(`/interest${qs({ market: m.id, account: ctx.account })}`);
      const mine = (r.interest ?? []).filter((i) => i.account === ctx.account);
      fill(myRest, mine.length ? [h('h4', {}, 'My resting requests in this market'), h('ul', { class: 'rest-list' }, mine.map((i) => {
        const cmsg = h('span', { class: 'msg msg-error inline', role: 'alert' });
        const btn = h('button', { type: 'button', class: 'btn sm', 'aria-label': `Cancel my resting request ${i.id}`, onclick: () => busy(btn, cmsg, async () => {
          await api(`/interest/${encodeURIComponent(i.id)}/cancel`, { account: ctx.account });
          loadMyRest();
        }) }, 'Cancel');
        const lvl = rule ? levelWords(rule.op, i.side, i.line, unit) : `trigger level ${unitText(i.line, unit)}${i.side === 'no' ? ', does not happen' : ''}`;
        return h('li', {}, `${placeName(meta, i.place)}, ${lvl}, ${i.window?.label ?? windowName(windowCode(i.window), meta)}: ${money(i.remaining)} of payout at ${cents(i.limit)} ${perUnit()} `, h('small', { class: 'side-tag' }, sideShort(i.side)), ' ', btn, cmsg);
      }))] : null);
    } catch { /* the list is a convenience: the ticket works without it */ }
  }

  // Hours need a weather type that takes them and a place with hourly data; otherwise the control says why it is off.
  function hoursState() {
    if (!hoursKnown) return { show: false, ok: false, why: '' };
    if (!reading.hours) return { show: true, ok: false, why: 'This weather type is read once a day, so hour windows are not open for it.' };
    if (!placeInfo()?.hourly) return { show: true, ok: false, why: `${place?.name ?? 'This place'} has no hourly weather data, so hour windows are not open there. Pick a place marked hourly data.` };
    return { show: true, ok: true, why: '' };
  }
  const presetDays = (code) => (meta.presets ?? []).find((p) => p.code === code)?.days;

  // The window the ticket sends: a preset code when the dates are a standard range, else the custom dates or hours.
  const sendWindow = () => (price?.window?.preset && price.window.code ? { code: price.window.code } : win);
  const restable = () => !!(win?.code || price?.window?.preset);

  function validWindow() {
    if (!win) throw new Error('Pick the dates first.');
    if (winIsHours(win)) {
      const hs = hoursState();
      if (!hs.ok) throw new Error(hs.why);
      if (win.hours != null) {
        const hp = hourParts(win);
        if (!hp || !(hp.hours >= 1 && hp.hours <= 72)) throw new Error('Custom hours run from 1 to 72 hours.');
        if (ctx.simDate && hp.date <= ctx.simDate) throw new Error(`Custom hours must start on a date after ${ctx.simDate}.`);
      }
    } else if (win.start) {
      if (!(win.days >= 1 && win.days <= maxDays)) throw new Error(`Custom dates run from 1 to ${maxDays} days.`);
      if (ctx.simDate && win.start <= ctx.simDate) throw new Error(`Custom dates must start after ${ctx.simDate}.`);
    } else if (onlyHourly && presetDays(win.code) > maxDays) {
      throw new Error(`This weather type takes windows of up to ${maxDays} days.`);
    }
    return sendWindow();
  }

  // The trigger level the box holds, checked against the grid; throws a plain Error when it is not allowed.
  const validLine = () => checkLevel(lineInput.value, detail.lineGrid, unit);

  const datesText = () => {
    if (!win) return '–';
    const code = windowCode(win), dw = detail.window;
    return dw?.label && dw.code === code ? dw.label : windowName(code, meta);
  };

  const addOne = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
  const closeCustom = () => { custom = null; customToggle.hidden = true; customRow.hidden = true; hoursRow.hidden = true; };

  // Segmented control of date kinds; under it the chips of the chosen kind, the six-hour blocks for Hours, or the custom rows for Custom.
  function drawDates() {
    const hs = hoursState();
    const offWhy = (w) => (w.days != null && w.days > maxDays ? `This weather type takes windows of up to ${maxDays} days.`
      : ctx.dataEnd && String(w.end).slice(0, 10) > ctx.dataEnd ? 'These dates end after the last day of weather data, so nothing can be sold.' : null);
    const chip = (kids, { on, onclick, off, cls, label }) => h('button', { type: 'button', class: `chip-btn${cls ? ` ${cls}` : ''}`, 'aria-pressed': String(!!on), onclick, disabled: !!off, title: off || label || null }, kids);
    const pickPreset = (w) => () => { closeCustom(); dateMsg.textContent = ''; dateMsg.className = 'msg'; win = { code: w.code }; viewKind = kindOfCode(w.code, meta.presets); loadDetail({}); };
    const show = (kind) => () => { viewKind = kind; closeCustom(); dateMsg.textContent = ''; dateMsg.className = 'msg'; drawDates(); };

    const segs = [...KINDS.filter(([k]) => (meta.presets ?? []).some((w) => w.kind === k)).map(([k, t]) => ({ k, title: t })),
      ...(hs.show ? [{ k: 'hours', title: 'Hours', off: hs.ok ? null : hs.why }] : []), { k: 'custom', title: 'Custom' }];
    fill(kindSeg, segs.map((s) => h('button', { type: 'button', 'aria-pressed': String(viewKind === s.k), disabled: !!s.off, title: s.off || null, 'data-kind': s.k,
      onclick: s.k === 'custom' ? openCustom : show(s.k) }, s.title)));

    // Hours: six-hour blocks grouped by UTC day, each with the place's local time under it.
    const hourRows = () => {
      if (!hs.ok) return h('p', { class: 'hint hours-off' }, hs.why);
      const days = new Map();
      for (const w of (meta.presets ?? []).filter((x) => x.kind === 'hours')) {
        const hp = hourParts(w);
        if (hp) (days.get(hp.date) ?? days.set(hp.date, []).get(hp.date)).push([w, hp]);
      }
      const tz = placeInfo()?.tz ?? place?.tz;
      return h('div', { class: 'hour-days' },
        [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, ws]) => h('div', { class: 'hour-day' }, h('span', { class: 'day-k' }, dayLabel(date)),
          h('div', { class: 'chips' }, ws.sort((a, b) => a[1].hour - b[1].hour).map(([w, hp]) => {
            const local = localHours(tz, hp);
            return chip([h('span', {}, `${hoursClock(hp) || w.label} UTC`), local ? h('span', { class: 'chip-sub' }, local) : null],
              { on: !custom && win?.code === w.code, onclick: pickPreset(w), off: offWhy(w), cls: 'chip-hours', label: w.label });
          })))),
        h('p', { class: 'hint' }, tz && localHours(tz, { date: '2000-01-01', hour: 0, hours: 1 }) ? 'Times are UTC. The place’s own time is under each block.' : 'Times are UTC.'));
    };
    if (viewKind === 'hours') fill(chipsArea, hourRows());
    else if (viewKind === 'custom') fill(chipsArea);
    else fill(chipsArea, h('div', { class: 'chips' }, (meta.presets ?? []).filter((w) => w.kind === viewKind).map((w) => chip(w.label, { on: !custom && win?.code === w.code, onclick: pickPreset(w), off: offWhy(w) }))));

    fill(customToggle, h('button', { type: 'button', 'aria-pressed': String(custom !== 'hours'), onclick: () => { if (custom !== 'days') openCustom('days'); } }, 'Dates'),
      ...(hs.show ? [h('button', { type: 'button', 'aria-pressed': String(custom === 'hours'), disabled: !hs.ok, title: hs.ok ? null : hs.why, onclick: () => { if (custom !== 'hours') openCustom('hours'); } }, 'Hours')] : []));
    customToggle.hidden = viewKind !== 'custom';
  }
  // Custom: start from a sensible date the first time, then price what the inputs hold.
  function openCustom(which) {
    viewKind = 'custom';
    custom = typeof which === 'string' ? which : custom ?? 'days';
    if (custom === 'days') {
      customRow.hidden = false; hoursRow.hidden = true;
      if (ctx.simDate && !(win?.start && win.hours == null)) { startIn.value = addOne(ctx.simDate, 3); daysIn.value = '5'; }
      drawDates(); onCustom();
    } else {
      hoursRow.hidden = false; customRow.hidden = true;
      if (ctx.simDate && win?.hours == null) { hDate.value = addOne(ctx.simDate, 2); hHour.value = '9'; hCount.value = '5'; }
      drawDates(); onCustomHours();
    }
  }

  function onCustom() {
    const start = startIn.value, days = Math.floor(Number(daysIn.value));
    dateMsg.className = 'msg msg-error';
    if (!start) { dateMsg.textContent = 'Pick a start date.'; return; }
    if (ctx.simDate && start <= ctx.simDate) { dateMsg.textContent = `Custom dates must start after ${ctx.simDate}.`; return; }
    if (!(days >= 1 && days <= maxDays)) { dateMsg.textContent = `Days must be from 1 to ${maxDays}.`; return; }
    dateMsg.textContent = ''; dateMsg.className = 'msg';
    win = { start, days };
    loadDetail({});
  }

  function onCustomHours() {
    const date = hDate.value, hour = Number(hHour.value), k = Number(hCount.value), hs = hoursState();
    dateMsg.className = 'msg msg-error';
    hLocal.textContent = '';
    if (!hs.ok) { dateMsg.textContent = hs.why; return; }
    if (!date) { dateMsg.textContent = 'Pick a start date.'; return; }
    if (ctx.simDate && date <= ctx.simDate) { dateMsg.textContent = `Custom hours must start on a date after ${ctx.simDate}.`; return; }
    if (hHour.value === '' || !Number.isInteger(hour) || hour < 0 || hour > 23) { dateMsg.textContent = 'The start hour is a whole number from 0 to 23, in UTC.'; return; }
    if (hCount.value === '' || !Number.isInteger(k) || k < 1 || k > 72) { dateMsg.textContent = 'The number of hours is a whole number from 1 to 72.'; return; }
    const endDate = new Date(hourSpan({ date, hour, hours: k })[1] - 1).toISOString().slice(0, 10);
    if (ctx.dataEnd && endDate > ctx.dataEnd) { dateMsg.textContent = `These hours end after the last day of weather data (${ctx.dataEnd}).`; return; }
    dateMsg.textContent = ''; dateMsg.className = 'msg';
    win = hoursBody(date, hour, k);
    const local = localHours(placeInfo()?.tz ?? place?.tz, hourParts(win));
    hLocal.textContent = local ? `In ${place.name} that is ${local}.` : '';
    loadDetail({});
  }

  // Three suggested levels as quick picks, each with how often it was reached; the chosen one is pressed. The tip
  // beside them holds the exact model chances, and is only rebuilt when the levels change (it may be open).
  let quickKey = '';
  function drawQuick() {
    const chosen = Number(lineInput.value), rows = cantFill() ? [] : [...(detail.lines ?? [])].sort((a, b) => a.line - b.line);
    fill(quick, rows.map((l) => h('button', { type: 'button', class: 'chip-btn chip-level', 'data-line': l.line, 'aria-pressed': String(lineInput.value !== '' && chosen === l.line),
      onclick: () => { lineInput.value = l.line; clearTimeout(lineTimer); onLine(); } },
    h('span', { class: 'chip-main' }, unitText(l.line, l.unit ?? unit)), l.chance != null ? h('span', { class: 'chip-sub' }, ` · ${oftenText(l.chance)}`) : null)));
    quickBox.hidden = !rows.length;
    const key = rows.map((l) => `${l.line}:${l.chance}`).join('|');
    if (key === quickKey) return;
    quickKey = key;
    const chances = rows.filter((l) => l.chance != null).map((l) => `${unitText(l.line, l.unit ?? unit)}: ${pct(l.chance)}`);
    fill(quickTip, rows.length ? tip(`${TIPS.levels}${chances.length ? ` Model chance of each: ${chances.join(', ')}.` : ''}`, { label: 'How often were these reached?' }) : null);
  }

  // The comparison word in the sentence and the level under each choice follow the side and the level.
  function drawSide() {
    const side = sideValue(), v = lineInput.value;
    if (rule) cmpEl.textContent = cmpWord(rule.op, side);
    for (const s of ['yes', 'no']) sideSubs[s].textContent = rule && v !== '' ? levelWords(rule.op, s, v, unit) : '';
  }

  function drawPlaceBits() {
    if (where.place?.id !== place.id) where.set(place);
    const g = detail.lineGrid;
    if (g) { lineInput.min = g.min; lineInput.max = g.max; lineInput.step = g.step; }
    gridHint.textContent = g ? `It can be ${g.min} to ${g.max}${(g.unit ?? unit) ? ` ${g.unit ?? unit}` : ''}, in steps of ${g.step}.` : '';
    drawQuick();
    drawFillNote();
    advanced.querySelector('.rest-form').hidden = !restable();
    advanced.querySelector('.rest-off').hidden = restable();
  }

  // An hourly velocity market at a place without hourly data: say so, and offer the nearest thing.
  function drawFillNote() {
    if (!cantFill()) { fillNote.hidden = true; fillNote.replaceChildren(); return; }
    const first = hourlyPlaces[0];
    fill(fillNote, h('b', {}, `${place.name} cannot fill ${reading.label ?? 'this weather type'}. `),
      mode.demo ? 'It needs hourly data, which is not in this demo.' : `It is open only at places with hourly data, and ${place.name} has none. `,
      mode.demo ? null : first ? h('button', { type: 'button', class: 'btn sm', onclick: () => loadDetail({ place: first.id, reset: true }) }, `Switch to ${first.name}, ${first.country}`) : 'No place has hourly data right now.');
    fillNote.hidden = false;
  }

  // Step 4's estimate and the sentence above the button, both from exactly what the ticket would send. A price for
  // another level (the box changed and the new price is on its way) is not used.
  function drawSummary() {
    drawSide();
    let line = null;
    try { line = validLine(); } catch { /* the level message says why */ }
    const side = sideValue(), payout = Number(size.value);
    const r = price && line != null && Number(price.line) === line && !(price.bid == null && price.ask == null) ? price : null;
    if (line == null) { sentence.textContent = ''; costText.textContent = ''; chanceText.textContent = ''; estimate.hidden = chanceLine.hidden = true; return; }
    const s = ticketSummary({ reading, price: r, placeName: r?.place?.name ?? place?.name ?? '', window: r?.window ?? detail.window, unit, leg: { line, side, size: payout } });
    estimate.hidden = s.cost == null;
    costText.textContent = s.cost == null ? '' : `Estimated cost: about ${roundMoney(s.cost)} (${s.share}% of the payout)`;
    chanceLine.hidden = s.chance == null;
    chanceText.textContent = s.chance == null ? '' : `Model chance it pays: ${pct(s.chance)}`;
    sentence.textContent = payout > 0 ? s.sentence : '';
  }
  // The data source, from the server's own sentence ("..., judged from NASA POWER daily data for Paris; NO pays ...").
  const sourceOf = (plain) => /judged (?:hour by hour )?from (.+?);/.exec(String(plain ?? ''))?.[1] ?? '';

  function updateRisk() {
    bundle.refresh();
    if (!price || cantFill()) return;
    let v;
    try { v = validLine(); validWindow(); } catch { return; }
    risk.update({ market: m.id, place, win: sendWindow(), line: v, side: sideValue(), size: Number(size.value) || 1000, unit,
      label: `${reading.label ?? m.id}, ${place?.name ?? ''}, ${datesText()}`, start: price.window?.start ?? detail.window?.start ?? win?.start,
      history: price.history, hitYears: price.hitYears, totalYears: price.totalYears });
  }

  // Load the market for a place and dates: suggested lines and the grid. reset: start from a fresh suggested line.
  async function loadDetail({ place: pid, reset }) {
    const my = ++seqPlace;
    // A new place with no hourly data cannot keep hour windows: fall back to the first week and say so.
    const target = pid ? (meta.places ?? []).find((x) => x.id === pid) : null;
    if (target && winIsHours(win) && !target.hourly) {
      const wk = (meta.presets ?? []).find((w) => w.kind === 'week') ?? (meta.presets ?? []).find((w) => w.kind !== 'hours');
      win = wk ? { code: wk.code } : null; closeCustom(); viewKind = wk ? kindOfCode(wk.code, meta.presets) : 'day';
      dateMsg.className = 'msg'; dateMsg.textContent = `${target.name} has no hourly weather data, so the dates went back to the first week.`;
    }
    ticketCol.classList.add('is-loading');
    clearTimeout(slowTimer);
    if (pid && feat.resolve && !target) slowTimer = setTimeout(() => setSlow('Loading the weather record for this grid cell. The first quote in a new cell can take a few seconds.'), 700);
    try {
      const d = await api(`/markets/${encodeURIComponent(m.id)}${qs({ place: pid ?? placeSend(place), ...(win ? windowQuery(win) : {}) })}`);
      if (my !== seqPlace) return;
      detail = d; m = { ...m, ...d }; place = d.place; rememberPlace(place);
      win ??= asWin(d.window);
      save(storeKey, placeSend(place));
      setSlow('');
      if (reset || lineInput.value === '') lineInput.value = (d.lines?.[1] ?? d.lines?.[0])?.line ?? '';
      drawDates(); drawPlaceBits();
      await onLine();
    } catch (e) {
      if (my !== seqPlace) return;
      setSlow('');
      fill(indicative, e.message);
      block(e.message);
    } finally { clearTimeout(slowTimer); if (my === seqPlace) ticketCol.classList.remove('is-loading'); }
  }

  // The line changed: check it, then fetch the indicative price (and the past years, for the panel below).
  async function onLine() {
    const my = ++seqPrice;
    clearTimeout(forecastTimer);
    drawQuick();
    if (cantFill()) {
      const why = mode.demo ? `${reading.label ?? 'This weather type'} needs hourly data, which is not in this demo.` : `${place.name} has no hourly weather data, so ${reading.label ?? 'this weather type'} cannot be filled there.`;
      indicative.textContent = mode.demo ? why : `${why} Switch to a place with hourly data to see a price.`;
      fill(forecastLine);
      price = null; drawSummary();
      block(why);
      return;
    }
    let v;
    try { validWindow(); v = validLine(); } catch (e) {
      lineMsg.textContent = e.message; lineMsg.className = 'msg msg-error';
      indicative.textContent = '';
      drawSummary();
      block(e.message);
      return;
    }
    lineMsg.textContent = ''; lineMsg.className = 'msg';
    drawSummary();
    indicative.classList.add('is-loading'); estimate.classList.add('is-loading');
    try {
      const r = await api(`/markets/${encodeURIComponent(m.id)}/price${qs({ place: placeSend(place), line: v, ...windowQuery(win) })}`);
      if (my !== seqPrice) return;
      price = r;
      drawSummary(); drawQuick();
      let gate = priceGate(r, r.closedMessage ?? `${CONTRACT_STATUS[r.status] ?? r.status}. These dates have started or lie beyond the weather data, so nothing new can be sold.`);
      // The forecast is loading: say so, keep the button off, and ask again by itself until the price comes or
      // FORECAST_WAIT_MS has passed (then the "try again later" sentence). Stops when the ticket leaves the page.
      if (gate?.loading) {
        if (forecastWait.key !== r.contractKey) forecastWait = { key: r.contractKey, since: Date.now() };
        if (Date.now() - forecastWait.since < FORECAST_WAIT_MS) forecastTimer = setTimeout(() => { if (my === seqPrice && ticketCol.isConnected) onLine(); }, gate.retryAfter * 1000);
        else gate = { text: FORECAST_LATER_TEXT, forecast: true };
      } else forecastWait = { key: null, since: 0 };
      indicative.textContent = gate?.forecast ? gate.text : ''; // no forecast: the reason sits where the price would
      block(gate?.text ?? null, gate?.forecast);
      fill(forecastLine, gate ? null : forecastNote(r.forecast));
      const src = sourceOf(r.plain);
      sourceLine.textContent = src ? `The result is read from ${src}.` : '';
      advanced.querySelector('.rest-form').hidden = !restable();
      advanced.querySelector('.rest-off').hidden = restable();
      updateRisk();
    } catch (e) {
      if (my !== seqPrice) return;
      indicative.textContent = e.message;
      fill(forecastLine);
      price = null; drawSummary();
      block(e.message);
    } finally { if (my === seqPrice) { indicative.classList.remove('is-loading'); estimate.classList.remove('is-loading'); } }
  }

  // ---------- first draw ----------
  if (custom === 'days') { customRow.hidden = false; startIn.value = win.start; daysIn.value = String(win.days); }
  if (custom === 'hours') {
    const hp = hourParts(win);
    hoursRow.hidden = false; hDate.value = hp.date; hHour.value = String(hp.hour); hCount.value = String(hp.hours);
  }
  // A link with hours for a place that has no hourly data: fall back to the first week, as a place change does.
  if (winIsHours(win) && !hoursState().ok) {
    const wk = (meta.presets ?? []).find((w) => w.kind === 'week') ?? (meta.presets ?? []).find((w) => w.kind !== 'hours');
    win = wk ? { code: wk.code } : null; closeCustom(); viewKind = wk ? kindOfCode(wk.code, meta.presets) : 'day';
    dateMsg.textContent = 'Hour windows are not open here, so the dates went back to the first week.';
    drawDates(); drawPlaceBits();
    await loadDetail({});
    return;
  }
  lineInput.value = (detail.lines?.[1] ?? detail.lines?.[0])?.line ?? '';
  customToggle.hidden = viewKind !== 'custom';
  drawDates(); drawPlaceBits(); syncGo();
  await onLine();
}
