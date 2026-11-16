// Quote rows: a short blotter, best first. Each row leads with the dollars the taker pays for the payout asked (or gets,
// when closing), the price per 1 of payout under it, a "Valid for" countdown with a bar that runs down, and Accept.
// Polls the request every 2 s so late maker quotes appear.
// Three kinds of row: one contract, a bundle (one total for all legs, all or nothing), and a match with resting interest.
// A row may open a detail row under it: the price, the fee, the tier and method, how the house built its price, each leg.
import { api, mode, h, amt, unitHead, cents, sidePlain, tierBadge, table, contractNode, sourceNote, methodText, perUnit } from './lib.js';
import { quoteMoney, isBundleQuote, cleanMoney, TIPS, PART_TIPS, FORECAST_DOUBT_TIP } from './words.js';
import { forecastNote } from './forecast-note.js';
import { tip, tipped } from './tip.js';

const PART_LABEL = {
  fair: 'Fair value', base: 'Base margin', sample: 'Short-history margin', lead: 'Lead-time margin',
  size: 'Size margin', inventory: 'Vault balance', tier: 'Tier margin', forecast: 'Forecast doubt',
};
const FINAL = new Set(['filled', 'expired']); // any other status counts as still open
const POLL_MS = 4000; // 2000 until 2026-11-16: halves the calls a quote spends against the visitor's hourly limit
const MAX_POLL_MS = 120000;
const isBundle = isBundleQuote;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// size: dollars of payout asked for (a single contract). closing: quotes pay the taker. meta: for place names.
// onAccepted(result) after a fill.
export function quotePanel({ size, closing = false, meta = null, onAccepted }) {
  const status = h('p', { class: 'quote-status', 'aria-live': 'polite' }, closing ? 'Ask for a closing quote to see prices here.' : 'You ask. Makers answer with firm prices that last a short time. You pick one.');
  const caption = h('caption', { class: 'quote-caption' });
  const head = h('thead', {});
  const list = h('tbody', {});
  const wrap = h('div', { class: 'scroll quote-wrap', hidden: closing }, h('table', { class: 'grid-table quote-table' }, caption, head, list));
  const el = h('section', { class: 'quotes', 'aria-label': closing ? 'Closing quotes' : 'Quotes' }, status, wrap);
  const cards = new Map();
  const emptyRow = () => h('tr', { class: 'empty-row' }, h('td', { colspan: '4' }, closing ? '' : 'No quotes yet. Fill in the ticket and press Request quotes.'));
  // The house sentence when it did not quote (houseReason): one quiet row in the list, with or without other quotes.
  const reasonCell = h('td', { colspan: '4' });
  const reasonRow = h('tr', { class: 'house-note' }, reasonCell);
  let houseReason = '';
  const setReason = (text) => {
    houseReason = typeof text === 'string' ? text : '';
    reasonCell.replaceChildren(h('span', { class: 'maker-name' }, 'House: no quote'), h('span', { class: 'sub' }, houseReason));
  };
  let req = null, pollTimer = 0, tickTimer = 0, started = 0, deadline = 0, accepted = false, inFlight = false, headFor = null;

  // What the taker ends up paying (or, for a closing quote, receiving) on a row. Bundles are all or nothing.
  // The sums live in words.js (quoteMoney), where a test holds them to price x payout + fee.
  const fillOf = (q) => quoteMoney(q, size, closing).fill;
  const feeOn = (q) => quoteMoney(q, size, closing).fee;
  const net = (q) => quoteMoney(q, size, closing).net;
  const rank = (q) => (isBundle(q) ? net(q) : q.price); // lower is better when buying, higher when closing
  const better = (a, b) => (closing ? rank(b) - rank(a) : rank(a) - rank(b));

  // One set of column heads for every kind of row: what you pay (or get), how long it is firm, Accept.
  // The caption above says for how much payout, so the head can stay short.
  function drawHead(bundle) {
    if (headFor === bundle) return;
    headFor = bundle;
    const cols = [['Maker', 0, 'c-maker'], [tipped(closing ? `You get${unitHead()}` : `You pay${unitHead()}`, closing ? TIPS.youGet : TIPS.youPay), 1, 'c-price'],
      [tipped('Valid for', TIPS.validFor), 1, 'c-left'], ['', 0, 'c-act']];
    head.replaceChildren(h('tr', {}, cols.map(([t, num, cls]) => h('th', { scope: 'col', class: `${num ? 'num ' : ''}${cls}` }, t || h('span', { class: 'sr-only' }, 'Accept')))));
    drawCaption();
  }
  function drawCaption() {
    caption.replaceChildren(size ? (closing ? `For your ${cleanMoney(size)} of payout, after the fee` : `For ${cleanMoney(size)} of payout, fee included`) : '');
    caption.hidden = !size;
  }

  function card(q) {
    const bundle = isBundle(q), match = q.maker === 'match', f = fillOf(q);
    const accept = h('button', { type: 'button', class: 'btn primary sm', onclick: () => doAccept(q, accept) }, 'Accept');
    const timer = h('span', { class: 'timer' });
    const bar = h('span', { class: 'ttl-bar' });
    const life = Math.max(1, (q.validUntil ?? 0) - Date.now()); // the time left when the row first showed: the bar's full width
    const msg = h('p', { class: 'msg', role: 'status' });
    const best = h('span', { class: 'best-mark', hidden: true }, 'Best price');
    const partial = !closing && !bundle && q.maxSize != null && q.maxSize < size;
    const cols = 4;
    const fnote = q.maker === 'house' && !bundle ? forecastNote(q.forecast, 'hint source-note') : null;
    const dt = (text, tipText) => h('dt', {}, tipText ? tipped(text, tipText) : text);

    const detailKids = [
      h('dl', { class: 'kv' }, [
        [dt(closing ? 'You get' : 'You pay'), [amt(net(q)), h('span', { class: 'sub' }, closing ? `for ${amt(f)} of payout, after the fee` : `for ${amt(f)} of payout, fee included`)]],
        !bundle ? [dt(`Price ${perUnit()}`), cents(q.price)] : null,
        [dt('Fee', TIPS.fee), amt(feeOn(q))],
        bundle ? [dt('Before the fee'), amt(q.total)] : null,
        bundle && q.strip && q.stripDiscount > 0 ? [dt('Strip discount', TIPS.strip), amt(q.stripDiscount)] : null,
        !bundle && q.tier ? [dt('Tier', TIPS.tier), tierBadge(q.tier, `Tier ${q.tier}`)] : null,
        q.method && q.method !== 'maker' && q.method !== 'match' ? [dt('Method', TIPS.method), methodText(q.method)] : null,
      ].filter(Boolean).map(([k, v]) => [k, h('dd', {}, v)])),
      fnote ?? (q.maker === 'house' && !bundle && sourceNote(q.method) ? h('p', { class: 'hint source-note' }, `${sourceNote(q.method)}.`) : null),
      match ? h('p', {}, 'Matched with another user’s resting interest. Both sides pay in full; no vault or maker is in between.') : null,
      bundle && q.strip ? h('p', {}, tipped('These legs form a strip, so the house took a smaller margin on them.', TIPS.strip)) : null,
      q.maker === 'house' && q.parts?.length
        ? h('div', {}, h('h4', {}, tipped('How the house built this price', TIPS.housePrice)),
          h('dl', { class: 'kv' }, q.parts.filter((p) => !(mode.demo && p.name === 'forecast')).map((p) => { const name = p.label ?? PART_LABEL[p.name] ?? p.name, label = p.name === 'fair' ? `${name} (${mode.live ? 'model estimate' : 'simulated'})` : name; const why = p.name === 'forecast' && q.forecast ? FORECAST_DOUBT_TIP : PART_TIPS[p.name]; return [h('dt', {}, why ? tipped(label, why) : label),
            h('dd', { class: 'num' }, p.name === 'fair' ? cents(p.value) : `${p.value >= 0 ? '+' : ''}${cents(p.value)}`)]; }))) : null,
      bundle && q.legs?.length
        ? h('div', {}, h('h4', {}, tipped(`Each leg’s price (${q.legs.length} legs)`, TIPS.legs)),
          h('div', { class: 'scroll leg-scroll' }, table([
            { label: 'Contract', get: (l) => contractNode(l, meta) },
            { label: 'Pays if', get: (l) => sidePlain(l.side) },
            { label: `Payout${unitHead()}`, num: true, get: (l) => amt(l.size) },
            { label: `Price ${perUnit()}`, num: true, get: (l) => cents(l.price) },
          ], q.legs))) : null,
    ].filter(Boolean);
    const detail = h('tr', { class: 'quote-detail', hidden: true }, h('td', { colspan: String(cols) }, ...detailKids, msg));
    const toggle = h('button', { type: 'button', class: 'linklike', 'aria-expanded': 'false', onclick: () => {
      detail.hidden = !detail.hidden;
      toggle.setAttribute('aria-expanded', String(!detail.hidden));
      toggle.textContent = detail.hidden ? 'Details' : 'Hide details';
    } }, 'Details');

    const subs = [bundle ? (q.strip ? 'Strip' : 'Bundle') : null].filter(Boolean);
    const cells = [h('td', { class: 'num c-price' }, h('span', { class: 'pay' }, amt(net(q))),
      bundle ? null : h('span', { class: 'sub per' }, `${cents(q.price)} ${perUnit()}`),
      partial ? h('span', { class: 'sub per' }, `for ${amt(f)} of payout`) : null)];
    const node = h('tr', { class: 'quote' },
      h('td', { class: 'maker' }, h('span', { class: 'maker-name' }, q.makerName ?? q.maker), ' ', best,
        h('span', { class: 'sub' }, subs, partial ? [subs.length ? ' · ' : '', `fills ${amt(q.maxSize)} of ${amt(size)}`, q.maker === 'house' ? [' ', tip(TIPS.housePartial, { label: 'Why only part of the size?' })] : null] : null, [subs.length || partial ? ' · ' : '', toggle])),
      ...cells, h('td', { class: 'num c-left' }, timer, h('span', { class: 'ttl', 'aria-hidden': 'true' }, bar)), h('td', { class: 'act-cell c-act' }, accept));
    return { node, detail, q, timer, bar, life, accept, msg, best };
  }

  function render(quotes) {
    for (const q of quotes) if (!cards.has(q.quoteId)) cards.set(q.quoteId, card(q));
    const order = [...cards.values()].sort((a, b) => better(a.q, b.q));
    wrap.hidden = closing && !order.length && !houseReason;
    drawHead(order.length ? isBundle(order[0].q) : false);
    if (!order.length && !houseReason) { list.replaceChildren(emptyRow()); return; }
    const rows = [...order.flatMap((c) => [c.node, c.detail]), ...(houseReason ? [reasonRow] : [])], current = [...list.children];
    if (rows.some((r, i) => current[i] !== r) || current.length !== rows.length) list.replaceChildren(...rows);
    order.forEach((c, i) => { const on = i === 0 && !accepted; c.node.classList.toggle('best', on); c.best.hidden = !on; });
    tick();
  }

  function tick() {
    const now = Date.now();
    for (const c of cards.values()) {
      const left = Math.max(0, Math.ceil((c.q.validUntil - now) / 1000));
      const dead = left === 0 || !!c.q.used; // a real boolean: classList.toggle(name, undefined) would flip the class on every tick
      const taken = c.node.classList.contains('taken');
      c.node.classList.toggle('expired', dead && !taken);
      c.timer.textContent = taken ? 'Accepted' : dead ? 'Expired' : clock(left);
      // The bar's width goes through the CSS object model (allowed by the content policy), never a style attribute.
      c.bar.style.setProperty('--left', String(taken || dead ? 0 : Math.min(1, Math.max(0, (c.q.validUntil - now) / c.life))));
      c.accept.disabled = dead || accepted || inFlight;
    }
  }

  if (!closing) { drawHead(false); list.replaceChildren(emptyRow()); }

  async function poll() {
    pollTimer = 0;
    if (!req || accepted) return;
    try {
      const r = await api(`/rfq/${encodeURIComponent(req.requestId)}`);
      if (!req || accepted) return;
      for (const q of r.quotes ?? []) { const c = cards.get(q.quoteId); if (c) c.q = q; }
      setReason(r.houseReason);
      render(r.quotes ?? []);
      deadline = Math.max(deadline, ...(r.quotes ?? []).map((q) => q.validUntil ?? 0));
      if (FINAL.has(r.status)) return finish(r.status === 'filled' ? 'Request filled.' : 'These quotes have ended. Ask again for fresh prices.');
      sayCount();
    } catch (e) {
      status.textContent = `Could not refresh quotes: ${e.message}`;
    }
    if (Date.now() < Math.min(deadline, started + MAX_POLL_MS)) pollTimer = setTimeout(poll, POLL_MS);
    else finish('Stopped checking for new quotes. The quotes above stay firm until their timers run out.');
  }

  function finish(text) {
    clearTimeout(pollTimer); pollTimer = 0;
    status.textContent = text;
    tick();
  }

  async function doAccept(q, button) {
    if (inFlight || accepted) return;
    inFlight = true; tick();
    const c = cards.get(q.quoteId);
    c.msg.textContent = ''; c.msg.className = 'msg';
    button.textContent = 'Accepting…';
    try {
      const body = closing || isBundle(q) ? { quoteId: q.quoteId } : { quoteId: q.quoteId, size: fillOf(q) };
      const res = await api(`/rfq/${encodeURIComponent(req.requestId)}/accept`, body);
      accepted = true;
      c.node.classList.add('taken');
      finish(closing ? 'Closed. The money is back in your balance.' : isBundle(q) ? 'Accepted. Every leg is in your positions.' : 'Accepted. It is in your positions.');
      onAccepted?.(res);
    } catch (e) {
      c.msg.textContent = e.message; c.msg.className = 'msg msg-error';
      c.detail.hidden = false; // the reason shows under the row
      if (e.code === 'quote_expired' || e.code === 'quote_used' || e.code === 'match_failed') c.q = { ...c.q, used: true };
    } finally {
      inFlight = false;
      button.textContent = 'Accept';
      tick();
    }
  }

  // How many quotes are in, said after a request and as late ones arrive.
  function sayCount() {
    if (!req || accepted) return;
    const k = cards.size;
    status.textContent = !k ? 'Waiting for makers to answer…'
      : `${k} quote${k === 1 ? '' : 's'} in. ${closing ? 'Best price first.' : 'Best price first. More may arrive from outside makers.'}`;
  }

  const reset = () => { cards.clear(); setReason(''); wrap.hidden = closing; headFor = null; drawHead(false); list.replaceChildren(closing ? '' : emptyRow()); };
  return {
    el,
    // r: the answer from POST /api/rfq or POST /api/positions/:id/close.
    start(r, newSize) {
      this.stop();
      if (newSize != null) size = newSize;
      headFor = null;
      req = r; accepted = false; started = Date.now();
      reset();
      setReason(r.houseReason);
      deadline = started + (r.expiresIn ?? 30) * 1000;
      render(r.quotes ?? []);
      sayCount();
      deadline = Math.max(deadline, ...(r.quotes ?? []).map((q) => q.validUntil ?? 0));
      tickTimer = setInterval(tick, 250);
      pollTimer = setTimeout(poll, POLL_MS);
    },
    stop() { clearTimeout(pollTimer); clearInterval(tickTimer); pollTimer = 0; tickTimer = 0; },
    clear(text) { this.stop(); req = null; reset(); status.textContent = text; },
    // The one line above the table (also used by the ticket for "Taken…" messages).
    say(text) { status.textContent = text; },
  };
}
