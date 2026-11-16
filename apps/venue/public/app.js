// The shell: hash routes, the top bar (account, balance, test tokens, More menu), the slim line, the settle summary
// for the replay clock. Live mode (state.mode "live", set by boot.js) makes a test account on the first visit and
// keeps its bearer token; replay mode (no state.mode) keeps named accounts and the simulated date in the More menu.
import { api, mode, auth, h, money, shortAddr, store, save, busy, table, contractNode } from './lib.js';
import markets from './views/markets.js';
import market from './views/market.js';
import positions from './views/portfolio.js';
import vault from './views/vault.js';
import maker from './views/maker.js';
import activity from './views/activity.js';
import stats from './views/stats.js';

const ROUTES = { markets, market, positions, portfolio: positions, vault, maker, activity, stats };
const MENU_ROUTES = new Set(['positions', 'vault', 'maker', 'activity', 'stats']);
const $ = (id) => document.getElementById(id);
const enc = encodeURIComponent;
const view = $('view');
let cleanups = [];
let makerDesk = true; // meta.features.makerDesk: false on the public testnet, where the desk is closed
let metaPromise = null, metaNow = null; // metaNow: the loaded meta, for plain place names in the settle summary

const ctx = {
  account: store('venue.account', 'alice'),
  simDate: null, // the replay's date, or today (UTC) on the testnet
  dataEnd: null,
  wallet: null,
  // Places, weather types, window kinds and tier sentences. Cached; a failed load is retried next time.
  meta() {
    metaPromise ??= api('/meta').then((m) => { metaNow = m; if (m?.network?.token) mode.token = m.network.token; setFeatures(m?.features); return m; }, (e) => { metaPromise = null; throw e; });
    return metaPromise;
  },
  refreshTop,
  rerender: () => route(),
};

// What the server switched off: the Maker desk entry goes, and its address leads to the markets.
function setFeatures(features) {
  makerDesk = features?.makerDesk !== false;
  $('menu-maker').hidden = !makerDesk;
}

// ---------- look ----------
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  save('venue.theme', t);
  window.dispatchEvent(new Event('venue:theme')); // charts draw themselves again
  for (const b of document.querySelectorAll('#look button')) b.setAttribute('aria-pressed', String(b.dataset.look === t));
}
for (const b of document.querySelectorAll('#look button')) b.addEventListener('click', () => setTheme(b.dataset.look));
setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'ceraunic');

// The header's height, for the things that stick under it.
const topbar = $('topbar');
const setHeadHeight = () => document.documentElement.style.setProperty('--head-h', `${Math.round(topbar.getBoundingClientRect().height)}px`);
new ResizeObserver(setHeadHeight).observe(topbar);
setHeadHeight();

// ---------- More menu ----------
const menu = $('more-menu'), moreBtn = $('more-btn');
function placeMenu() {
  const r = moreBtn.getBoundingClientRect();
  menu.style.setProperty('--more-top', `${Math.round(r.bottom + 6)}px`);
  menu.style.setProperty('--more-right', `${Math.max(8, Math.round(innerWidth - r.right))}px`);
}
menu.addEventListener('beforetoggle', (e) => { if (e.newState === 'open') placeMenu(); });
menu.addEventListener('toggle', (e) => {
  moreBtn.setAttribute('aria-expanded', String(e.newState === 'open'));
  if (e.newState === 'open') menu.querySelector('a')?.focus();
});
menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.hidePopover?.(); });
window.addEventListener('resize', () => { if (menu.matches(':popover-open')) placeMenu(); });
moreBtn.setAttribute('aria-expanded', 'false');

// ---------- account ----------
const acct = $('acct'), addr = $('addr');
function setAccount() {
  const next = acct.value.trim();
  if (!next || next === ctx.account) { acct.value = ctx.account; return; }
  ctx.account = next;
  save('venue.account', next);
  refreshTop();
  route();
}
acct.addEventListener('change', setAccount);
$('acct-form').addEventListener('submit', (e) => { e.preventDefault(); setAccount(); });
addr.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(ctx.account); flash('Address copied.'); } catch { flash(ctx.account); }
});

$('bar-msg-close').addEventListener('click', () => { const msg = $('bar-msg'); msg.textContent = ''; delete msg.dataset.from; });
let flashTimer = 0;
function flash(text, bad = false) {
  const msg = $('bar-msg');
  msg.textContent = text; msg.className = bad ? 'msg msg-error' : 'msg'; msg.dataset.from = 'flash';
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { if (msg.dataset.from === 'flash') { msg.textContent = ''; delete msg.dataset.from; } }, bad ? 12000 : 5000);
}

// Live mode: a test account made on the first visit, its token kept in this browser.
async function newSession() {
  const r = await api('/session', {});
  auth.token = r.token; ctx.account = r.account;
  save('venue.live.token', r.token); save('venue.live.account', r.account);
  drawAccount();
}
async function ensureSession() {
  const token = store('venue.live.token', ''), saved = store('venue.live.account', '');
  if (token && saved) { auth.token = token; ctx.account = saved; drawAccount(); return; }
  await newSession();
}
function drawAccount() {
  if (!mode.live) { acct.value = ctx.account; return; }
  addr.textContent = shortAddr(ctx.account);
  addr.title = `${ctx.account}. Click to copy.`;
  addr.setAttribute('aria-label', `Test account ${ctx.account}. Copy the address.`);
}

// What differs by mode: the slim line, the title, the clock controls, the account control.
function applyMode() {
  const live = mode.live;
  $('simline-text').textContent = live ? 'Testnet. Test tokens have no value.' : 'Replay on past weather. Test tokens have no value.';
  $('net-mark').textContent = live ? 'testnet' : 'replay';
  document.title = live ? 'Ceraunic testnet' : 'Ceraunic | replay on past weather';
  $('acct-form').hidden = live; addr.hidden = !live;
  $('menu-replay').hidden = live;
  $('foot').hidden = !live;
  $('simline-date').hidden = live;
  $('faucet').textContent = live ? 'Get test tokens' : 'Get test dollars';
  drawAccount();
}

async function refreshTop() {
  const msg = $('bar-msg');
  try {
    const state = await api('/state');
    ctx.simDate = state.today ?? state.simDate;
    ctx.dataEnd = state.dataEnd ?? null; // the last day of weather data; later dates cannot be sold
    if (!mode.live) {
      $('simdate').textContent = state.simDate;
      $('simdate').title = `Weather data runs to ${state.dataEnd}`;
      $('simline-date').textContent = `Date ${state.simDate}`;
      $('simline-date').hidden = false;
    }
    let me;
    try { me = await api(`/accounts/${enc(ctx.account)}`); } catch (e) {
      if (!(mode.live && (e.status === 401 || e.status === 403 || e.status === 404))) throw e;
      await newSession(); // the server does not know this token any more: make a fresh test account
      me = await api(`/accounts/${enc(ctx.account)}`);
    }
    ctx.wallet = me.wallet;
    $('wallet').textContent = money(me.wallet);
    $('wallet').title = mode.live ? `Balance in ${mode.token}` : 'Wallet, test dollars';
    if (msg.dataset.from === 'top') { msg.textContent = ''; delete msg.dataset.from; }
  } catch (e) {
    msg.textContent = e.message; msg.className = 'msg msg-error'; msg.dataset.from = 'top';
  }
}

$('faucet').addEventListener('click', (e) => busy(e.currentTarget, null, async () => {
  try {
    const r = await api('/faucet', { account: ctx.account });
    flash(`Added test ${mode.live ? 'tokens' : 'dollars'}. Balance ${money(r.wallet)}.`);
    await refreshTop();
    if (/^#\/(positions|portfolio)/.test(location.hash)) route();
  } catch (err) { flash(err.message, true); }
}));

// ---------- clock and reset (replay only) ----------
$('advance').addEventListener('click', (e) => busy(e.currentTarget, $('bar-msg'), async () => {
  const days = Number($('step').value);
  const r = await api('/clock/advance', { days });
  metaPromise = null; // the standard date ranges roll forward with the clock, so the next screen loads them again
  await refreshTop();
  menu.hidePopover?.();
  showSettled(r, days);
  route();
}));

$('reset').addEventListener('click', (e) => {
  if (!window.confirm(mode.demo ? 'Start again from the starting state? Every trade, deposit and clock move in your sandbox is wiped. Nobody else is affected.' : 'Reset the whole venue to its starting state? Every trade, deposit and clock move is wiped for everyone.')) return;
  busy(e.currentTarget, $('bar-msg'), async () => {
    await api('/reset', {});
    metaPromise = null;
    menu.hidePopover?.();
    await refreshTop();
    route();
  });
});

const makerName = (id) => metaNow?.makers?.find((m) => m.id === id)?.name ?? id;
function showSettled(r, days) {
  const settled = r.settled ?? [], voided = r.voided ?? [], paid = r.withdrawalsPaid ?? [], calls = r.marginCalls ?? [], stopped = r.stopped ?? [];
  const body = [h('p', {}, `Moved ${days} day${days === 1 ? '' : 's'} to ${r.simDate}. ${settled.length} contract${settled.length === 1 ? '' : 's'} settled on past weather.`)];
  if (settled.length) {
    body.push(h('div', { class: 'scroll' }, table([
      { label: 'Contract', get: (s) => contractNode(s, metaNow) },
      { label: 'Result', get: (s) => (s.hit ? 'Happened' : 'Did not happen') },
      { label: 'Reading', num: true, get: (s) => String(s.value ?? '–') },
      { label: 'Paid out', num: true, get: (s) => money(s.paid) },
    ], settled)));
  }
  if (voided.length) body.push(h('p', {}, 'Void (no reading, money returned): ', voided.map((v, i) => [i ? ', ' : '', contractNode(v, metaNow)]), '.'));
  if (paid.length) body.push(h('p', {}, `Vault withdrawals paid: ${paid.length}.`));
  if (calls.length) body.push(h('p', { class: 'notice notice-bad' }, h('b', {}, 'Margin calls. '), 'These makers are below the collateral they need and have until the next simulated day to top up: ',
    calls.map((c, i) => [i ? '; ' : '', `${makerName(c.maker)} (holds ${money(c.collateral)}, needs ${money(c.required)})`]), '.'));
  if (stopped.length) body.push(h('p', { class: 'notice notice-bad' }, h('b', {}, 'Makers stopped. '), `${stopped.map((x) => makerName(x.maker)).join(', ')} did not top up in time. ${stopped.length === 1 ? 'It quotes' : 'They quote'} nothing now, and the house took over open positions.`));
  if (!settled.length && !voided.length && !calls.length && !stopped.length && !paid.length) body.push(h('p', { class: 'muted' }, 'Nothing settled, nothing void, no margin calls.'));
  $('settle-body').replaceChildren(...body);
  $('settle-dialog').showModal();
}
$('settle-dialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

// ---------- routes ----------
let generation = 0;
async function route() {
  cleanups.forEach((fn) => fn());
  cleanups = [];
  const gen = ++generation;
  // Each screen gets its own view of ctx: timers it registers after leaving the screen are stopped at once.
  const rctx = Object.create(ctx, { onCleanup: { value: (fn) => (gen === generation ? cleanups.push(fn) : fn()) } });
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const key = ROUTES[name] && (name !== 'maker' || makerDesk) ? name : 'markets';
  const page = key === 'portfolio' ? 'positions' : key;
  for (const a of menu.querySelectorAll('a[data-route]')) {
    if (a.dataset.route === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  moreBtn.classList.toggle('on', MENU_ROUTES.has(page));
  const root = h('div', { class: `page page-${page}` });
  view.replaceChildren(root);
  try {
    await ROUTES[key](root, rest.map(decodeURIComponent), rctx);
  } catch (e) {
    root.append(h('p', { class: 'state state-error', role: 'alert' }, e.message));
  }
}

let lastRoute = location.hash;
window.addEventListener('hashchange', () => {
  route();
  if (location.hash.split('/')[1] !== lastRoute.split('/')[1]) view.focus({ preventScroll: true });
  lastRoute = location.hash;
  window.scrollTo(0, 0);
});

async function init() {
  try {
    if (mode.live) await ensureSession();
    await ctx.meta().catch(() => null); // the token name for money(); a screen that needs meta reports its own error
  } catch (e) {
    applyMode();
    view.replaceChildren(h('div', { class: 'page' }, h('p', { class: 'state state-error', role: 'alert' }, e.message)));
    return;
  }
  applyMode();
  await refreshTop();
  route();
}
init();
