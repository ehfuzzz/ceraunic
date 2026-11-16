// "Use my location" in the Where field, the "i" tip, and the promise the hint makes ("not saved on our side").
// The browser is a hand-made stand-in for the few things these files touch; the only network use is this test's own
// call to a server on 127.0.0.1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';
import { logLine } from '../src/live/public.js';
import { makeLive } from '../test-kit/live-kit.mjs';

// ----- a very small page -----
class FakeNode {}
class Text extends FakeNode { constructor(data) { super(); this.data = data; } }
class El extends FakeNode {
  constructor(tag) {
    super();
    Object.assign(this, { tag, attrs: {}, children: [], listeners: {}, value: '', hidden: false, disabled: false, className: '', style: { setProperty() {} } });
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  append(...kids) { for (const k of kids) this.children.push(typeof k === 'string' ? new Text(k) : k); }
  replaceChildren() { this.children = []; }
  getBoundingClientRect() { return { left: 100, top: 100, width: 18, height: 18, bottom: 118, right: 118 }; }
  contains(x) { return x === this || this.children.some((c) => c.contains?.(x)); }
  select() {}
  get textContent() { return this.children.map((c) => (c instanceof Text ? c.data : c.textContent)).join(''); }
  set textContent(v) { this.children = [new Text(String(v))]; }
  fire(type, extra = {}) {
    const e = { type, target: this, defaultPrevented: false, stopped: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, ...extra };
    for (const fn of this.listeners[type] ?? []) fn(e);
    return e;
  }
}
const find = (el, pred) => (pred(el) ? el : el.children?.map((c) => find(c, pred)).find(Boolean) ?? null);
const docListeners = {};
globalThis.Node = FakeNode;
globalThis.document = { createElement: (tag) => new El(tag), documentElement: { clientWidth: 1000 }, addEventListener: (t, f) => { (docListeners[t] ??= []).push(f); } };
globalThis.window = { innerWidth: 1000, innerHeight: 800, addEventListener() {} };
globalThis.isSecureContext = true;
const stubNavigator = (geolocation) => Object.defineProperty(globalThis, 'navigator', { value: { geolocation }, configurable: true, writable: true });

const realFetch = globalThis.fetch;
const asked = []; // every URL the page asked for
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('http://127.0.0.1:')) return realFetch(url, init);
  asked.push(String(url));
  const q = decodeURIComponent(String(url).split('q=')[1] ?? '');
  const [lat, lon] = q.split(',').map(Number);
  const place = { id: `c:${lat},${lon}`, kind: 'point', name: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat, lon, cell: { lat, lon, widthKm: 50 } };
  return { ok: true, status: 200, json: async () => ({ places: [place] }) };
};

const { whereField } = await import('../public/where.js');
const { tip } = await import('../public/tip.js');

const meta = { network: { token: 'tUSDC' }, places: [] };
const mount = () => {
  const picked = [];
  const field = whereField({ meta, onPick: (p) => picked.push(p) });
  return { field, picked, button: find(field.el, (e) => e.attrs?.id?.startsWith('where-here-')), msg: find(field.el, (e) => e.className?.includes('where-msg')) };
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

test('use my location: the coordinates are rounded to 2 decimals before anything is sent, and the place is chosen like typed ones', async () => {
  const calls = [];
  stubNavigator({ getCurrentPosition: (ok, bad, options) => { calls.push(options); setTimeout(() => ok({ coords: { latitude: 40.7127753, longitude: -74.0059728 } }), 0); } });
  const { field, picked, button } = mount();
  asked.length = 0;
  button.fire('click');
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, 'Finding you…');
  await settle();
  assert.deepEqual(asked, ['/api/places/resolve?q=40.71%2C-74.01']);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0].timeout, calls[0].maximumAge], [10000, 600000]);
  assert.deepEqual([picked.length, picked[0].kind, field.place.id], [1, 'point', 'c:40.71,-74.01']);
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, 'Use my location');
});

test('use my location: a refusal says so in plain words and leaves the chosen place and the ticket as they were', async () => {
  stubNavigator({ getCurrentPosition: (ok, bad) => setTimeout(() => bad({ code: 1, message: 'User denied Geolocation' }), 0) });
  const { field, picked, button, msg } = mount();
  const before = { id: 'c:41.5,-87.5', kind: 'point', name: 'Chicago', lat: 41.5, lon: -87.5 };
  field.set(before);
  asked.length = 0;
  button.fire('click');
  await settle();
  assert.equal(field.place, before);
  assert.deepEqual([picked.length, asked.length], [0, 0]);
  assert.equal(msg.textContent, 'Your browser did not allow it. You can type a city or coordinates instead.');
  assert.match(msg.className, /msg-error/);
  assert.equal(button.disabled, false);
});

test('use my location: no geolocation, or a page that is not secure, is said in words and nothing is asked', async () => {
  stubNavigator(undefined);
  const a = mount();
  a.button.fire('click');
  assert.match(a.msg.textContent, /cannot share your location/);
  stubNavigator({ getCurrentPosition: () => assert.fail('must not ask on an insecure page') });
  globalThis.isSecureContext = false;
  try {
    const b = mount();
    b.button.fire('click');
    assert.match(b.msg.textContent, /secure \(https\) page/);
  } finally { globalThis.isSecureContext = true; }
});

test('the "i" tip: a click never reaches the form or label around it, and only one bubble is open at a time', () => {
  const a = tip('First'), b = tip('Second');
  const [btnA, btnB] = [a, b].map((t) => t.children[0]);
  const [popA, popB] = [a, b].map((t) => t.children[1]);
  const click = btnA.fire('click');
  assert.deepEqual([click.defaultPrevented, click.stopped, popA.hidden, btnA.attrs['aria-expanded']], [true, true, false, 'true']);
  btnB.fire('click');
  assert.deepEqual([popA.hidden, popB.hidden, btnA.attrs['aria-expanded']], [true, false, 'false']);
  docListeners.keydown[0]({ key: 'Escape', stopPropagation() {} });
  assert.equal(popB.hidden, true);
});

test('the request log keeps no place text: a name or coordinates typed into /api/places/resolve never reach it', async () => {
  const url = new URL('http://x/api/places/resolve?q=40.71%2C-74.01&token=zzz');
  assert.equal(logLine({ at: 0, visitor: 'abcdef0123456789', method: 'GET', url, status: 200, ms: 3 }), '1970-01-01T00:00:00.000Z abcdef0123 GET /api/places/resolve?q=&token= 200 3ms');
  // and through the real server in public mode
  const made = makeLive({ at: '2026-11-11T10:00:00Z', state: true });
  const lines = [];
  const server = createServer({ live: made.live, public: { log: (line) => lines.push(line) } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const r = await fetch(`${base}/api/places/resolve?q=40.7127%2C-74.0059`, { headers: { 'cf-connecting-ip': '198.51.100.7' } });
    assert.equal(r.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(lines.length, 1);
    assert.match(lines[0], / GET \/api\/places\/resolve\?q= 200 /);
    for (const secret of ['40.71', '74.00', '198.51.100.7']) assert.ok(!lines[0].includes(secret), secret);
  } finally { server.close(); }
});
