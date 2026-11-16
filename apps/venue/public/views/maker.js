// Maker desk: pick a maker, see its collateral and margin, top up, answer open requests (one contract or a bundle), and see the default fund.
import { api, mode, qs, h, fill, money, cents, perUnit, unitSign, unitName, sideBadge, sidePlain, sideText, figures, table, contractNode, store, save, busy, loading, errorNote, note } from '../lib.js';

const REFRESH_MS = 5000;
const MARGIN = { ok: 'Fine', call: 'Margin call', stopped: 'Stopped' };

export default async function maker(root, _params, ctx) {
  let meta;
  try { meta = await ctx.meta(); } catch (e) { root.append(errorNote(e)); return; }
  const makers = meta.makers ?? [];
  let id = store('venue.maker', '');
  if (!makers.some((m) => m.id === id)) id = makers[0]?.id ?? '';

  const pick = h('select', { id: 'maker-id', onchange: () => choose() },
    makers.map((m) => h('option', { value: m.id }, `${m.name} (${m.approved ? 'approved' : 'not approved'})`)));
  pick.value = id;
  const info = h('div', { class: 'stack' });
  const reqs = h('section', { class: 'tbl-section' });
  const fund = h('section', { class: 'tbl-section' });
  root.append(
    h('div', { class: 'page-head' }, h('h1', {}, 'Maker desk'), h('div', { class: 'head-tools' }, h('label', { class: 'field inline' }, h('span', {}, 'Maker'), pick))),
    h('details', { class: 'how' }, h('summary', {}, 'How this works'),
      h('p', {}, 'Outside makers answer requests with their own collateral. The taker gets the best price, house or not. The house price is shown so you can beat it. Approved makers post part-collateral and face margin calls.')),
    info, reqs, fund);

  let timer = 0, seqInfo = 0, seqReq = 0, flash = ''; // flash: the result of the last top-up, shown once after the page redraws
  ctx.onCleanup(() => clearTimeout(timer));

  function choose() {
    id = pick.value;
    save('venue.maker', id);
    loadInfo(); loadRequests();
  }

  async function loadInfo() {
    if (!id) { info.replaceChildren(note('empty', 'The server lists no makers.')); return; }
    const my = ++seqInfo;
    if (!info.firstChild) info.replaceChildren(loading('Loading the maker'));
    try {
      const m = await api(`/maker/${encodeURIComponent(id)}`);
      if (my !== seqInfo) return;
      const due = m.marginStatus === 'call' && m.callDueOn ? ` Top up by ${m.callDueOn} or the maker is stopped.` : '';
      fill(info,
        m.marginStatus === 'stopped' ? h('p', { class: 'notice notice-bad' }, h('b', {}, 'This maker is stopped. '), 'It quotes nothing, and the house took over its open positions at the house closing price, paid from its collateral.') : null,
        m.marginStatus === 'call' ? h('p', { class: 'notice notice-bad' }, h('b', {}, 'Margin call. '), `Collateral is below what is required.${due}`) : null,
        figures([
          ['Maker', m.name ?? m.maker, { hint: m.approved ? 'Approved maker' : 'Not on the approved list' }],
          ['Collateral', money(m.collateral)],
          ['Required', money(m.required), { hint: m.approved ? 'Recomputed at every trade and clock step' : 'Ordinary makers lock the full payout' }],
          ['Locked', money(m.locked)], ['Free', money(m.free)],
          ['Margin status', MARGIN[m.marginStatus] ?? m.marginStatus ?? '–', { cls: m.marginStatus && m.marginStatus !== 'ok' ? 'strong' : null, hint: m.marginStatus === 'call' && m.callDueOn ? `Due ${m.callDueOn}` : undefined }],
          ['Default fund paid', money(m.defaultFundPaid), { hint: m.approved ? 'Paid in when approved' : 'Only approved makers pay in' }]]),
        topUp(),
        h('section', { class: 'tbl-section' }, h('h2', {}, 'Positions this maker sold'), (m.positions ?? []).length
          ? h('div', { class: 'scroll' }, table([
            { label: 'Contract', get: (p) => contractNode(p, meta) },
            { label: 'Taker is paid if', get: (p) => sidePlain(p.side) },
            { label: 'Payout size', num: true, get: (p) => money(p.size) },
            { label: `Price ${perUnit()}`, num: true, get: (p) => cents(p.pricePaid) },
            { label: 'Status', get: (p) => p.status ?? '–' },
          ], m.positions)) : note('empty', 'No positions yet.')));
    } catch (e) { if (my === seqInfo) info.replaceChildren(errorNote(e)); }
  }

  // Test tokens only: the venue mints them to the maker, counted like the faucet.
  function topUp() {
    const amount = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: 'any', required: true });
    const go = h('button', { type: 'submit', class: 'btn primary' }, 'Top up collateral');
    const msg = h('p', { class: 'msg', 'aria-live': 'polite' });
    const shown = h('p', { class: 'msg ok-text', role: 'status' }, flash);
    flash = '';
    return h('form', { class: 'mini-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(go, msg, async () => {
      const n = Number(amount.value);
      if (!(n > 0)) throw new Error('Enter an amount above zero.');
      const r = await api(`/maker/${encodeURIComponent(id)}/topup`, { amount: n });
      flash = `Topped up. Collateral is now ${money(r.collateral)} against ${money(r.required)} required. Margin status: ${MARGIN[r.marginStatus] ?? r.marginStatus}.`;
      await loadInfo(); // redraws the whole desk, this form included
    }); } },
    h('h2', {}, 'Top up collateral'),
    h('div', { class: 'form-row' }, h('label', { class: 'field' }, h('span', {}, `Amount (${mode.live ? mode.token : 'test dollars'})`), amount), go),
    h('p', { class: 'hint' }, mode.live ? 'Testnet only: this adds new test tokens to the maker, counted like the faucet.' : 'Prototype only: this adds new test dollars to the maker, counted like the faucet.'), msg, shown);
  }

  // Refreshes on a timer, but never while someone is typing an answer.
  async function loadRequests() {
    clearTimeout(timer);
    if (!id) { reqs.replaceChildren(); return; }
    const my = ++seqReq;
    const typing = [...reqs.querySelectorAll('input')].some((i) => i.value !== i.defaultValue || i === document.activeElement);
    if (!typing) {
      if (!reqs.firstChild) reqs.append(loading('Loading open requests'));
      try {
        const r = await api(`/maker/requests${qs({ maker: id })}`);
        if (my !== seqReq) return;
        drawRequests(r.requests ?? [], Date.now());
      } catch (e) { if (my === seqReq) reqs.replaceChildren(h('h2', {}, 'Open requests'), errorNote(e)); }
    }
    timer = setTimeout(loadRequests, REFRESH_MS);
  }

  function drawRequests(list, at) {
    reqs.replaceChildren(h('div', { class: 'section-head' }, h('h2', {}, 'Open requests'),
      h('button', { type: 'button', class: 'btn sm', onclick: () => { reqs.querySelectorAll('input').forEach((i) => { i.value = i.defaultValue; }); loadRequests(); } }, 'Refresh')),
    h('p', { class: 'hint' }, `For one contract, your price is what the taker pays ${perUnit()}${mode.live ? '' : ' of payout'} (on a sell-back, what you pay the taker). For a bundle, your answer is one total in ${unitName()} for all legs, all or nothing. Refreshes every 5 s unless you are typing.`),
    list.length ? h('div', { class: 'scroll' }, table([
      { label: 'Request', cls: 'wrap', get: requestCell },
      { label: 'House quote', num: true, get: (q) => (q.legs?.length > 1 ? money(q.houseQuote?.total) : `${cents(q.houseQuote?.price)} ${perUnit()}`) },
      { label: 'Closes in', num: true, get: (q) => countdown(at + (q.expiresIn ?? 0) * 1000) },
      { label: 'Your answer', get: answerForm },
    ], list)) : note('empty', 'No open requests right now. Ask for a quote on a market, or for a bundle (as a taker), to make one.'));
  }

  function requestCell(q) {
    const legs = q.legs ?? [];
    if (legs.length <= 1) {
      const l = legs[0] ?? {};
      return h('span', {}, contractNode(l, meta), ' ', sideBadge(l.side), ' ', q.closing ? 'To sell back early' : sideText(l.side), `, ${money(l.size)} payout`);
    }
    return h('details', { class: 'parts' }, h('summary', {}, `Bundle of ${legs.length} legs, ${money(legs.reduce((s, l) => s + (l.size ?? 0), 0))} payout`),
      h('ul', { class: 'leg-list' }, legs.map((l) => h('li', {}, contractNode(l, meta), ' ', sideBadge(l.side), ` ${money(l.size)}`))));
  }

  function answerForm(q) {
    const bundle = (q.legs?.length ?? 0) > 1;
    const price = h('input', { type: 'number', inputmode: 'decimal', min: bundle ? '0' : '0.1', max: bundle ? null : '99.9', step: bundle ? 'any' : '0.1', required: true,
      'aria-label': bundle ? `Total in ${unitName()} for bundle ${q.requestId}` : `Price in cents ${perUnit()} for request ${q.requestId}`, placeholder: bundle ? `total ${unitSign()}` : `¢ ${mode.live ? `per 1 ${mode.token}` : 'per $1'}` });
    const size = bundle ? null : h('input', { type: 'number', inputmode: 'decimal', min: '1', step: '1', value: String(q.legs?.[0]?.size ?? ''), 'aria-label': `Max size in ${unitName()} for request ${q.requestId}` });
    const go = h('button', { type: 'submit', class: 'btn primary sm' }, 'Send quote');
    const msg = h('span', { class: 'msg inline' });
    return h('form', { class: 'answer', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(go, msg, async () => {
      if (!id) throw new Error('Pick a maker first.');
      const v = Number(price.value);
      let body;
      if (bundle) {
        if (!(v > 0)) throw new Error('Enter a total above zero.');
        body = { maker: id, requestId: q.requestId, total: Math.round(v * 100) / 100 };
      } else {
        const max = Number(size.value);
        if (!(v > 0 && v < 100)) throw new Error('Price must be between 0 and 100 cents.');
        if (!(max > 0)) throw new Error('Max size must be above zero.');
        body = { maker: id, requestId: q.requestId, price: Math.round(v * 10) / 1000, maxSize: max };
      }
      const r = await api('/maker/quote', body);
      msg.textContent = bundle ? `Sent: ${money(r.quote?.total)} for all legs.` : `Sent at ${cents(r.quote?.price)}.`;
      price.value = price.defaultValue; if (size) size.value = size.defaultValue;
    }); } },
    price, h('span', { class: 'unit' }, bundle ? unitSign() : '¢'), size, size ? h('span', { class: 'unit' }, unitSign()) : null, go, msg);
  }

  function countdown(until) {
    const el = h('span', {});
    const tick = () => {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      el.textContent = s ? `${s} s` : 'closed';
      if (s && el.isConnected) setTimeout(tick, 1000);
    };
    queueMicrotask(tick);
    return el;
  }

  async function loadFund() {
    fund.replaceChildren(h('h2', {}, 'Default fund'), loading('Loading the default fund'));
    try {
      const f = await api('/default-fund');
      fund.replaceChildren(h('h2', {}, 'Default fund'),
        h('p', { class: 'hint' }, 'If a maker cannot pay a payout or a take-over, this fund pays next, then the vault. Each approved maker pays 10,000 ' + (mode.live ? mode.token : 'test dollars') + ' in when approved.'),
        figures([['Balance', money(f.balance)]]),
        h('div', { class: 'two' },
          h('div', {}, h('h3', {}, 'Paid in'), (f.paidIn ?? []).length ? h('div', { class: 'scroll' }, table([
            { label: 'Maker', get: (x) => x.maker }, { label: 'Amount', num: true, get: (x) => money(x.amount) }], f.paidIn)) : note('empty', 'Nobody has paid in yet.')),
          h('div', {}, h('h3', {}, 'Uses'), (f.uses ?? []).length ? h('div', { class: 'scroll' }, table([
            { label: mode.live ? 'Date' : 'Sim. date', get: (x) => x.simDate }, { label: 'Maker', get: (x) => x.maker },
            { label: 'Contract', get: (x) => contractNode(x, meta) }, { label: 'Amount', num: true, get: (x) => money(x.amount) }], f.uses)) : note('empty', 'The fund has never been used.'))));
    } catch (e) { fund.replaceChildren(h('h2', {}, 'Default fund'), errorNote(e)); }
  }

  loadInfo();
  loadRequests();
  loadFund();
}
