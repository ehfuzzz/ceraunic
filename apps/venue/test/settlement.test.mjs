import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeVenue, assertConserved, copyData, buy, ask, cents, sellFrom } from '../test-kit/kit.mjs';

// ---------- an independent recompute, straight from the raw files ----------

const DAY = 86400000;
// [column, how, YES when]. Written out again here; nothing is imported from the venue's readings.
const RULES = {
  HEAT: ['tmax', 'max', '>='], COLD: ['tmin', 'min', '<='], RAIN: ['rain', 'sum', '>='], DRY: ['rain', 'sum', '<='],
  SNOW: ['snow', 'sum', '>='], WIND: ['gust', 'max', '>='], CALM: ['wind', 'mean', '<='], MONSOON: ['rain', 'sum', '>='],
  DROUGHT: ['rain', 'sum', '<='], SWING: ['swing', 'max', '>='],
  'RAIN-1DMAX': ['rain', 'max', '>='], 'SNOW-1DMAX': ['snow', 'max', '>='],
  'HEAT-JUMP': ['tmax', 'up', '>='], 'COLD-DROP': ['tmin', 'down', '>='], 'WIND-JUMP': ['gust', 'up', '>='],
  'RAIN-RUN': ['rain', 'wet', '>='], 'DRY-RUN': ['rain', 'dry', '>='],
};
const rawTables = new Map();
function rawTable(placeId) {
  if (!rawTables.has(placeId)) {
    rawTables.set(placeId, JSON.parse(readFileSync(new URL(`../../demo-cleared/data/power/${placeId}.json`, import.meta.url), 'utf8')));
  }
  return rawTables.get(placeId);
}
const dayIndex = (table, date) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${table.start}T00:00:00Z`)) / DAY);
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

// One window: null when over 10% of values are missing.
function windowValue(table, [field, how], start, end) {
  const values = [];
  for (let i = dayIndex(table, start); i <= dayIndex(table, end); i++) values.push(table[field][i]);
  const present = values.filter(isNumber);
  if ((values.length - present.length) / values.length > 0.1) return null;
  if (how === 'max') return Math.max(...present);
  if (how === 'min') return Math.min(...present);
  if (how === 'up' || how === 'down') {
    const changes = values.slice(1).map((v, i) => (isNumber(v) && isNumber(values[i]) ? (how === 'up' ? v - values[i] : values[i] - v) : 0));
    return Math.max(0, ...changes);
  }
  if (how === 'wet' || how === 'dry') {
    const marks = values.map((v) => (isNumber(v) && (how === 'wet' ? v >= 1 : v < 1) ? 'x' : ' ')).join('');
    return Math.max(0, ...marks.split(' ').map((run) => run.length));
  }
  const total = present.reduce((a, b) => a + b, 0);
  return how === 'mean' ? total / present.length : (total * values.length) / present.length;
}

// contractKey is MARKET@PLACE:LINE:WINDOW; the dates come from the leg the test asked for.
function recompute(leg, table = rawTable(leg.place)) {
  const rule = RULES[leg.market];
  const value = windowValue(table, rule, leg.window.start, leg.window.end);
  if (value === null) return null;
  const rounded = Math.round(value * 1e6) / 1e6;
  return { value: rounded, hit: rule[2] === '>=' ? rounded >= leg.line : rounded <= leg.line };
}

test('every reading settles as an independent recompute from the raw table says, on a day, a week, a month, a season and custom dates', () => {
  const { venue } = makeVenue();
  for (const account of ['amy', 'bo']) venue.faucet({ account });
  const windows = ['20251118', '2025W48', '2025M12', '2026Q1', { start: '2025-11-27', days: 19 }];
  const legs = new Map();
  const bought = [];
  let n = 0;
  for (const market of Object.keys(RULES)) {
    for (const window of windows) {
      const place = ['newyork', 'mumbai', 'toronto', 'sydney', 'london'][n++ % 5];
      const query = typeof window === 'string' ? { place, window } : { place, ...window };
      const detail = venue.marketDetail(market, query);
      // A line near the middle of what happens, so both outcomes turn up; else the first grid line.
      const line = detail.lines.at(-1)?.line ?? detail.lineGrid.min;
      const request = ask(venue, { account: 'amy', market, place, line, window, size: 60 });
      legs.set(request.legs[0].contractKey, request.legs[0]);
      // Hold a position on some of them, both sides.
      if (n % 3 !== 0) continue;
      const side = n % 2 ? 'yes' : 'no';
      const sided = ask(venue, { account: 'bo', market, place, line, window, side, size: 60 });
      const house = sided.quotes.find((q) => q.maker === 'house');
      if (house) bought.push({ position: venue.accept(sided.requestId, { quoteId: house.quoteId }).positions[0] });
    }
  }
  assert.equal(legs.size, 17 * 5);
  assert.ok(bought.length > 20);

  const result = venue.advance({ days: 150 });
  assert.equal(venue.simDate, '2026-04-09');
  assert.equal(result.voided.length, 0);
  assert.equal(result.settled.length, legs.size);
  let hits = 0;
  for (const row of result.settled) {
    const leg = legs.get(row.contractKey);
    const expected = recompute(leg);
    assert.ok(expected, `${row.contractKey} should have been void`);
    assert.ok(Math.abs(row.value - expected.value) < 1e-6, `${row.contractKey}: ${row.value} vs ${expected.value}`);
    assert.equal(row.hit, expected.hit, row.contractKey);
    if (row.hit) hits++;
    const shown = venue.price(leg.market, { place: leg.place, line: leg.line, window: leg.window.code });
    assert.equal(shown.status, 'settled');
    assert.ok(shown.result.settledOn > leg.window.end && shown.result.hit === expected.hit);
  }
  assert.ok(hits > 10 && hits < legs.size - 10, `${hits} of ${legs.size} hit`);
  // The day contract settled on the first clock day after its day.
  assert.equal(venue.price('HEAT', { place: legs.get([...legs.keys()][0]).place, line: legs.get([...legs.keys()][0]).line, window: '20251118' }).result.settledOn, '2025-11-19');

  // Positions were paid by the recomputed result: the winner gets the full size, the loser nothing.
  for (const { position } of bought) {
    const after = venue.account(position.account).positions.find((p) => p.id === position.id);
    const expected = recompute(legs.get(position.contractKey));
    assert.equal(after.status, 'settled');
    assert.equal(after.payout, (position.side === 'yes') === expected.hit ? position.size : 0, position.contractKey);
    assert.equal(result.settled.find((r) => r.contractKey === position.contractKey).paid, after.payout);
  }
  assert.equal(venue.vaultView().locked, 0);
  assert.equal(venue.ledgers().escrow, 0);
  assert.equal(venue.state().counts.contractsOpen, 0);
  assertConserved(venue);
});

test('settlement reads only weather dated before the clock', () => {
  // Blank everything from the day after the windows end: the results must not change.
  const run = (data) => {
    const { venue } = makeVenue(data ? { data } : {});
    for (const market of ['RAIN', 'COLD', 'HEAT-JUMP', 'DRY-RUN', 'WIND']) {
      for (const place of ['NYC', 'DEL', 'SAO']) ask(venue, { account: 'amy', market, place, line: { RAIN: 10, COLD: 5, 'HEAT-JUMP': 4, 'DRY-RUN': 4, WIND: 40 }[market], window: '2025W47', size: 50 });
    }
    return venue.advance({ days: 14 }).settled;
  };
  const real = run();
  const blind = run(copyData((table, indexOf) => {
    for (const key of ['tmax', 'tmin', 'rain', 'snow', 'wind', 'gust', 'swing']) {
      for (let i = indexOf('2025-11-24'); i < table[key].length; i++) table[key][i] = null;
    }
  }));
  assert.equal(real.length, 15);
  assert.deepEqual(blind, real);
});

test('a window missing more than 10% of its values is void and refunds exactly', () => {
  // December in New York: 4 of 31 highs missing (12.9%) voids heat; 3 of 31 lows missing (9.7%) still settles cold.
  const data = copyData((table, indexOf) => {
    if (table.id !== 'newyork') return;
    for (const day of ['2025-12-05', '2025-12-06', '2025-12-20', '2025-12-21']) table.tmax[indexOf(day)] = null;
    for (const day of ['2025-12-05', '2025-12-06', '2025-12-20']) table.tmin[indexOf(day)] = null;
  });
  const { venue } = makeVenue({ data });
  for (const account of ['amy', 'bo', 'cy']) venue.faucet({ account });
  const before = venue.ledgers();
  const makerBefore = venue.makerView('desk');
  const heat = { market: 'HEAT', place: 'NYC', line: 12, window: '2025M12' };
  const cold = { market: 'COLD', place: 'NYC', line: -5, window: '2025M12' };

  buy(venue, { account: 'amy', ...heat, side: 'yes', size: 400, maker: 'house', partner: 'weatherapp' });
  buy(venue, { account: 'bo', ...heat, side: 'no', size: 250, maker: 'house' });
  // An outside maker position and a matched pair on the same void contract.
  sellFrom(venue, 'desk', 0.05, { account: 'bo', ...heat, side: 'yes', size: 300 });
  assert.equal(venue.makerView('desk').locked, 285);
  venue.postInterest({ account: 'cy', ...heat, window: { code: heat.window }, side: 'no', size: 100, limit: 0.6 });
  const match = ask(venue, { account: 'amy', ...heat, side: 'yes', size: 100 });
  venue.accept(match.requestId, { quoteId: match.quotes.find((q) => q.maker === 'match').quoteId });
  const coldBuy = buy(venue, { account: 'amy', ...cold, side: 'yes', size: 100, maker: 'house' }).position;

  const result = venue.advance({ days: 60 });
  assert.deepEqual(result.voided.map((v) => v.contractKey), ['HEAT@NYC:12:2025M12']);
  const coldRow = result.settled.find((r) => r.contractKey === 'COLD@NYC:-5:2025M12');
  const expected = recompute({ ...cold, place: 'newyork', window: { start: '2025-12-01', end: '2025-12-31' } }, data.tables.get('newyork'));
  assert.deepEqual([coldRow.hit, coldRow.value], [expected.hit, expected.value]);
  assert.equal(venue.price('HEAT', { place: 'NYC', line: 12, window: '2025M12' }).status, 'void');

  // Everyone is back where they started, apart from amy's cold position, which settled normally.
  const coldAfter = venue.account('amy').positions.find((p) => p.id === coldBuy.id);
  const coldNet = cents(coldAfter.payout) - cents(coldBuy.cost) - cents(coldBuy.feePaid);
  assert.equal(cents(venue.account('amy').wallet), 1000000 + coldNet);
  assert.equal(cents(venue.account('bo').wallet), 1000000);
  assert.equal(cents(venue.account('cy').wallet), 1000000);
  assert.deepEqual(venue.makerView('desk'), { ...makerBefore, positions: venue.makerView('desk').positions });
  assert.equal(venue.ledgers().partners, 0);
  const after = venue.ledgers();
  const coldFee = cents(coldBuy.feePaid);
  assert.equal(after.treasury, before.treasury + coldFee - Math.floor(coldFee / 2));
  assert.equal(after.vault, before.vault - coldNet - (coldFee - Math.floor(coldFee / 2)));
  const voided = ['amy', 'bo', 'cy'].flatMap((a) => venue.account(a).positions).filter((p) => p.market === 'HEAT');
  assert.equal(voided.length, 5);
  for (const p of voided) {
    assert.equal(p.status, 'void');
    assert.equal(cents(p.payout), cents(p.cost) + cents(p.feePaid));
  }
  assert.ok(venue.activity({ type: 'void' }).events.length >= 6);
  assertConserved(venue);
});
