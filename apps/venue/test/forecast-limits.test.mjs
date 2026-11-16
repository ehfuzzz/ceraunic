// What a user sees from the engine's newer answers (API.md versions 4.2 and 4.3): the house's reason when it did not
// quote, a partly filled house quote, the forecast sentence, the ticket's gate when no forecast is available, and the
// "Your limits" block. A hand-made stand-in for the few browser parts these files touch; no network, no server.
import test from 'node:test';
import assert from 'node:assert/strict';

class FakeNode {}
class Text extends FakeNode { constructor(data) { super(); this.data = data; } }
class El extends FakeNode {
  constructor(tag) {
    super();
    const classes = new Set();
    Object.assign(this, { tag, attrs: {}, children: [], listeners: {}, value: '', hidden: false, disabled: false, className: '', style: { setProperty() {} },
      classList: { toggle: (c, on) => (on ?? !classes.has(c) ? classes.add(c) : classes.delete(c)), add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) } });
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  append(...kids) { for (const k of kids) this.children.push(typeof k === 'string' ? new Text(k) : k); }
  replaceChildren(...kids) { this.children = []; this.append(...kids); }
  contains(x) { return x === this || this.children.some((c) => c.contains?.(x)); }
  get textContent() { return this.children.map((c) => (c instanceof Text ? c.data : c.textContent)).join(''); }
  set textContent(v) { this.children = [new Text(String(v))]; }
}
const all = (el, pred, out = []) => { if (pred(el)) out.push(el); for (const c of el.children ?? []) all(c, pred, out); return out; };
globalThis.Node = FakeNode;
globalThis.document = { createElement: (tag) => new El(tag), documentElement: { clientWidth: 1000 }, addEventListener() {} };
globalThis.window = { innerWidth: 1000, innerHeight: 800, addEventListener() {} };

const { quotePanel } = await import('../public/quotes.js');
const { limitsBlock } = await import('../public/limits.js');
const { forecastText, priceGate, TIPS } = await import('../public/words.js');

const reason = 'This account has reached its limit for house cover in all (50,000.00 tUSDC). Other makers may still quote, and the room comes back as its house positions settle or are closed early.';
const quote = (o) => ({ quoteId: o.maker, maker: o.maker, makerName: o.maker, side: 'yes', price: 0.3, fee: 1, maxSize: 1000, validUntil: Date.now() + 30000, method: 'maker', ...o });
const rowsOf = (panel, cls) => all(panel.el, (e) => e.tag === 'tr' && e.className.split(' ').includes(cls));

// Failure mode: the house said why it did not quote and the screen shows nothing, or shows only an empty "No quotes yet".
test('quotes: a house reason shows as a quiet note row, with other quotes in the list and with none', () => {
  const panel = quotePanel({ size: 1000 });
  try {
    panel.start({ requestId: 'r1', expiresIn: 30, quotes: [quote({ maker: 'maker-a' })], houseReason: reason }, 1000);
    const [note] = rowsOf(panel, 'house-note');
    assert.ok(note, 'the note row is there beside the other maker');
    assert.equal(note.textContent, `House: no quote${reason}`);
    assert.equal(rowsOf(panel, 'quote').length, 1);
    assert.equal(all(panel.el, (e) => e.className?.includes('msg-error')).length, 0, 'not an error');

    panel.start({ requestId: 'r2', expiresIn: 30, quotes: [], houseReason: reason }, 1000);
    assert.equal(rowsOf(panel, 'house-note').length, 1, 'with no quote at all the note still shows');
    assert.equal(rowsOf(panel, 'empty-row').length, 0, 'and it is not "No quotes yet"');

    panel.start({ requestId: 'r3', expiresIn: 30, quotes: [quote({ maker: 'house' })] }, 1000);
    assert.equal(rowsOf(panel, 'house-note').length, 0, 'a request the house quoted shows no note, and the last note is gone');
  } finally { panel.stop(); }
});

// Failure mode: a house quote cut to the account's limit reads as if it filled the whole size, or the reason is missing.
test('quotes: a house quote cut to part of the size says how much it fills and why', () => {
  const panel = quotePanel({ size: 1000 });
  try {
    panel.start({ requestId: 'r1', expiresIn: 30, quotes: [quote({ maker: 'house', maxSize: 400 }), quote({ maker: 'maker-a' })] }, 1000);
    const [house, other] = rowsOf(panel, 'quote').sort((a) => (a.textContent.includes('house') ? -1 : 1));
    assert.match(house.textContent, /fills .*400.* of .*1,000/);
    assert.match(house.textContent, /for .*400.* of payout/);
    assert.ok(all(house, (e) => e.className === 'tip-pop' && e.textContent === TIPS.housePartial).length === 1, 'the tip is beside it');
    assert.doesNotMatch(other.textContent, /fills/);
  } finally { panel.stop(); }
});

test('forecast words: the sentence names the source, the run and the coverage, and leaves coverage out when it is null', () => {
  const f = { method: 'G-1.0', runTime: '2026-11-12T00:00Z', coverage: 0.8, sources: ['GEOS'], sourceNames: ['NASA GEOS FP'] };
  assert.equal(forecastText(f), 'Priced from the weather forecast (NASA GEOS FP), run 12 Nov 2026 00:00 UTC, covering 80% of the window.');
  assert.equal(forecastText({ ...f, coverage: null }), 'Priced from the weather forecast (NASA GEOS FP), run 12 Nov 2026 00:00 UTC.');
  assert.equal(forecastText(true), '', 'an older price that only says forecast: true has no sentence');
});

// Failure mode: a contract with no forecast looks like an ordinary price, or its request button stays live.
test('ticket gate: a contract with no forecast says why where the price would be and is blocked; a priced one is not', () => {
  const tierReason = 'No price: the window starts inside the weather forecast\'s reach and the forecast for this place is not available right now.';
  const gate = priceGate({ status: 'open', bid: null, ask: null, forecastMissing: true, tierReason });
  assert.deepEqual(gate, { text: tierReason, forecast: true });
  assert.equal(priceGate({ status: 'open', bid: 0.2, ask: 0.25 }), null);
  assert.match(priceGate({ status: 'open', bid: null, ask: null, tierReason: 'It needs data.' }).text, /^This contract cannot be filled\./);
});

// Failure mode: the numbers or the place names in the limits block are wrong or missing, or the days are hard-coded.
test('your limits: totals, a line per place with its name, and the number of days from meta', () => {
  const meta = { places: [{ id: 'newyork', name: 'New York' }], takerLimits: { nearDatedPerPlace: 5000, total: 50000, nearDatedDays: 10 } };
  const limits = { total: { used: 1200, limit: 50000 }, nearDated: [{ place: 'newyork', used: 1200, limit: 5000 }, { place: 'c:51.5,-0.12', used: 300, limit: 5000 }] };
  const lines = all(limitsBlock({ limits, meta }), (e) => e.tag === 'li').map((e) => e.textContent);
  assert.deepEqual(lines, [
    'House cover in all: used $1,200 of $50,000',
    'Starting within 10 days at New York: used $1,200 of $5,000',
    'Starting within 10 days at Grid cell 51.50, -0.12: used $300 of $5,000']);
  assert.equal(all(limitsBlock({ limits: { total: limits.total, nearDated: [] }, meta }), (e) => e.tag === 'li').length, 1, 'no place line when the list is empty');
  assert.equal(limitsBlock({ limits: undefined, meta }), null, 'a server with no limits shows no block');
});
