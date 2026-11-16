import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, throwsCode, ask, someLine } from '../test-kit/kit.mjs';

const DAY = 86400000;
const plus = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

// The presets rule, written out again without the venue's code: next 14 days, 6 weeks, 6 months, 4 seasons, and
// the four six-hour UTC blocks of each of the next 3 days.
function expectedPresets(simDate) {
  const codes = [];
  for (let k = 1; k <= 14; k++) codes.push(plus(simDate, k).replaceAll('-', ''));
  const d = new Date(`${simDate}T00:00:00Z`);
  const monday = plus(simDate, -((d.getUTCDay() + 6) % 7));
  for (let k = 1; k <= 6; k++) {
    const thursday = new Date(Date.parse(`${plus(monday, 7 * k + 3)}T00:00:00Z`));
    const week = Math.floor((thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / (7 * DAY)) + 1;
    codes.push(`${thursday.getUTCFullYear()}W${String(week).padStart(2, '0')}`);
  }
  let [y, m] = simDate.split('-').map(Number);
  let q = Math.ceil(m / 3);
  let qy = y;
  for (let k = 0; k < 6; k++) {
    m++;
    if (m > 12) [y, m] = [y + 1, 1];
    codes.push(`${y}M${String(m).padStart(2, '0')}`);
  }
  for (let k = 0; k < 4; k++) {
    q++;
    if (q > 4) [qy, q] = [qy + 1, 1];
    codes.push(`${qy}Q${q}`);
  }
  for (let k = 1; k <= 3; k++) for (const h of ['00', '06', '12', '18']) codes.push(`${plus(simDate, k).replaceAll('-', '')}H${h}x6`);
  return codes;
}

test('one market per reading; presets follow the rule and roll with the clock', () => {
  const { venue } = makeVenue();
  const { markets, total } = venue.markets();
  const ids = markets.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, 'market ids are unique');
  assert.equal(total, ids.length);
  for (const m of markets) {
    assert.equal(m.id, m.reading.id);
    assert.equal(m.status, m.reading.fillable ? 'open' : 'listed');
    assert.equal(m.tier === 'C', !m.reading.fillable);
    assert.equal(m.reading.velocity, m.reading.measure !== 'level');
    assert.equal('window' in m, false, 'a market has no window');
  }
  // Every velocity reading with data is tier B at any lead.
  for (const m of markets.filter((x) => x.reading.fillable && x.reading.velocity)) assert.equal(m.tier, 'B', m.id);
  for (const id of ['RAIN-1DMAX', 'SNOW-1DMAX', 'HEAT-JUMP', 'COLD-DROP', 'WIND-JUMP', 'RAIN-RUN', 'DRY-RUN', 'SWING']) {
    assert.ok(markets.find((m) => m.id === id)?.reading.fillable, id);
  }
  for (const id of ['RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H']) {
    const m = markets.find((x) => x.id === id);
    assert.deepEqual([m.tier, m.status, m.reading.fillable, m.reading.hours], ['B', 'open', true, true], id);
  }
  assert.deepEqual(markets.filter((m) => m.reading.hours).map((m) => m.id).sort(), ['COLD', 'HEAT', 'PRESSURE-3H', 'RAIN', 'RAIN-1H', 'TEMP-3H', 'WIND', 'WIND-1H']);
  for (const id of ['SNOW-1H', 'LIGHTNING-RATE']) {
    const m = markets.find((x) => x.id === id);
    assert.equal(m.tier, 'C');
    assert.match(m.tierReason, /needs/);
  }

  for (const step of [0, 1, 20, 45]) {
    if (step) venue.advance({ days: step });
    const presets = venue.meta().presets;
    assert.deepEqual(presets.map((w) => w.code), expectedPresets(venue.simDate), venue.simDate);
    for (const w of presets) {
      assert.ok(w.start > venue.simDate && w.preset === true);
      assert.equal(w.days, (Date.parse(w.end) - Date.parse(w.start)) / DAY + 1);
      assert.deepEqual(w.kind === 'hours' ? [w.hours, w.startHour % 6, w.days] : [w.hours, w.startHour], w.kind === 'hours' ? [6, 0, 1] : [null, null], w.code);
    }
    const counts = venue.state().counts;
    const fillable = markets.filter((m) => m.reading.fillable).length;
    assert.equal(counts.presets, presets.length);
    // Hour blocks count only for the readings that take hours; an hourly velocity reading takes no season.
    const readings = markets.filter((m) => m.reading.fillable).map((m) => m.reading);
    const hourBlocks = presets.filter((w) => w.kind === 'hours').length;
    const hourlyOnly = ['RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H'];
    assert.equal(hourBlocks, 12);
    assert.equal(counts.marketWindows, fillable * (presets.length - hourBlocks) + readings.filter((r) => r.hours).length * hourBlocks - hourlyOnly.length * presets.filter((w) => w.kind !== 'hours' && w.days > 31).length);
    assert.equal(counts.fillable, fillable);
    assert.equal(counts.markets, markets.length);
  }
  // Filters.
  assert.ok(venue.markets({ family: 'rain' }).markets.every((m) => m.reading.family === 'rain'));
  assert.ok(venue.markets({ velocity: 'true', status: 'open' }).markets.every((m) => m.reading.velocity && m.reading.fillable));
  assert.deepEqual(venue.markets({ sort: 'id', dir: 'desc' }).markets.map((m) => m.id), [...ids].sort().reverse());
  throwsCode(() => venue.markets({ sort: 'lead' }), 'bad_request');
});

test('a contract exists once it is quoted, and only then', () => {
  const { venue } = makeVenue();
  const line = someLine(venue, 'RAIN', 'NYC', '2025W47');
  // Reading prices does not make a contract.
  venue.price('RAIN', { place: 'NYC', line, window: '2025W47' });
  venue.marketDetail('RAIN', { place: 'NYC', window: '2025W47' });
  assert.equal(venue.contracts.size, 0);

  const request = ask(venue, { account: 'amy', market: 'RAIN', place: 'NYC', line, window: '2025W47', size: 100 });
  assert.equal(request.legs[0].contractKey, `RAIN@NYC:${line}:2025W47`);
  assert.deepEqual([...venue.contracts.keys()], [`RAIN@NYC:${line}:2025W47`]);
  // The place id and the place code name the same contract; so do custom dates that equal a preset.
  const again = ask(venue, { account: 'bo', market: 'RAIN', place: 'newyork', line, window: { start: '2025-11-17', days: 7 }, size: 100 });
  assert.equal(again.legs[0].contractKey, request.legs[0].contractKey);
  assert.equal(again.legs[0].window.preset, true);
  assert.equal(venue.contracts.size, 1);

  const custom = ask(venue, { account: 'amy', market: 'HEAT', place: 'MIA', line: 30, window: { start: '2025-11-20', days: 3 }, size: 100 });
  assert.equal(custom.legs[0].contractKey, 'HEAT@MIA:30:20251120D3');
  assert.deepEqual(custom.legs[0].window, { kind: 'custom', code: '20251120D3', label: custom.legs[0].window.label, start: '2025-11-20', end: '2025-11-22', days: 3, preset: false, startHour: null, hours: null });
  assert.equal(venue.contracts.size, 2);
  assert.equal(venue.state().counts.contractsTraded, 0);

  // A refused request leaves no contract behind.
  const bad = [
    [{ line: 30.5 }, 'bad_request'], [{ line: 9999 }, 'bad_request'], [{ place: 'atlantis' }, 'bad_request'],
    [{ window: { code: '2025W46' } }, 'closed_for_sale'], [{ window: { start: '2025-11-10', days: 2 } }, 'closed_for_sale'],
    [{ window: { start: '2026-10-30', days: 5 } }, 'closed_for_sale'], [{ window: { code: '2026Q4' } }, 'closed_for_sale'],
    [{ window: { start: '2025-12-01', days: 367 } }, 'bad_request'], [{ window: { start: '2025-12-01', days: 0 } }, 'bad_request'],
    [{ window: { code: 'soon' } }, 'bad_request'], [{ window: undefined }, 'bad_request'], [{ market: 'HAIL' }, 'no_fill_tier'],
    [{ market: 'NOPE' }, 'not_found'], [{ side: 'maybe' }, 'bad_request'], [{ size: 0.5 }, 'bad_request'],
  ];
  for (const [change, code] of bad) {
    throwsCode(() => venue.rfq({ account: 'amy', market: 'HEAT', place: 'MIA', line: 31, window: { code: '2025W47' }, side: 'yes', size: 100, ...change }), code);
  }
  assert.equal(venue.contracts.size, 2);
});

test('tiers are per contract: lead, reading, and long custom dates', () => {
  const { venue } = makeVenue();
  const tier = (market, query) => venue.price(market, { place: 'LON', ...query }).tier;
  const line = { HEAT: 20, MONSOON: 100, SWING: 5, 'RAIN-1DMAX': 10, DROUGHT: 100 };
  assert.equal(tier('HEAT', { line: line.HEAT, window: '2025M12' }), 'A'); // 21 days out
  assert.equal(tier('HEAT', { line: line.HEAT, window: '2025W47' }), 'B'); // 7 days out
  assert.equal(tier('HEAT', { line: line.HEAT, start: '2025-11-24', days: 30 }), 'A'); // exactly 14 days out
  assert.equal(tier('HEAT', { line: line.HEAT, start: '2025-11-23', days: 30 }), 'B'); // 13 days out
  assert.equal(tier('HEAT', { line: line.HEAT, start: '2025-12-05', days: 100 }), 'A');
  assert.equal(tier('HEAT', { line: line.HEAT, start: '2025-12-05', days: 101 }), 'B'); // custom dates over 100 days
  assert.equal(tier('DROUGHT', { line: line.DROUGHT, window: '2026Q2' }), 'A');
  for (const market of ['MONSOON', 'SWING', 'RAIN-1DMAX']) assert.equal(tier(market, { line: line[market], window: '2026Q2' }), 'B', market);
  assert.equal(tier('HAIL', { window: '2026Q2' }), 'C');
  // The tier a quote is made in follows the clock.
  const far = venue.price('HEAT', { place: 'LON', line: 20, window: '2025M12' });
  assert.equal(far.status, 'open');
  venue.advance({ days: 8 });
  const near = venue.price('HEAT', { place: 'LON', line: 20, window: '2025M12' });
  assert.equal(near.tier, 'B');
  assert.match(near.tierReason, /starts in 13 days/);
  assert.ok(near.ask > far.ask - 0.03 && near.leadDays === 13);
});

test('suggested lines do not move when the clock moves, and sit near their targets', () => {
  const { venue } = makeVenue();
  const targets = [];
  const before = new Map();
  for (const market of ['RAIN', 'HEAT', 'COLD', 'WIND', 'DRY-RUN', 'HEAT-JUMP']) {
    for (const place of ['NYC', 'TYO', 'LOS']) {
      for (const window of ['2025M12', '2026Q1', '2025W50']) {
        const detail = venue.marketDetail(market, { place, window });
        before.set(`${market} ${place} ${window}`, detail.lines.map((l) => l.line));
        assert.ok(detail.lines.length <= 3);
        for (const l of detail.lines) {
          assert.equal(l.contractKey, `${market}@${place}:${l.line}:${window}`);
          assert.equal((l.line - detail.lineGrid.min) % detail.lineGrid.step, 0);
          targets.push(l.chance);
        }
      }
    }
  }
  assert.ok(targets.length > 60);
  assert.ok(targets.filter((c) => c > 0.01 && c < 0.65).length > targets.length * 0.9, 'lines stay near the 5%, 15% and 40% bands');
  // A second venue that first looks eight days later shows the same lines.
  const late = makeVenue().venue;
  venue.advance({ days: 8 });
  late.advance({ days: 8 });
  for (const [key, lines] of before) {
    const [market, place, window] = key.split(' ');
    assert.deepEqual(venue.marketDetail(market, { place, window }).lines.map((l) => l.line), lines, key);
    assert.deepEqual(late.marketDetail(market, { place, window }).lines.map((l) => l.line), lines, key);
  }
});

test('market detail and price: defaults, custom dates, past windows, activity per preset', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const detail = venue.marketDetail('RAIN');
  assert.equal(detail.place.id, venue.meta().places[0].id);
  assert.equal(detail.window.code, '2025W47');
  assert.deepEqual(detail.lineGrid, { min: 1, max: 500, step: 1, unit: 'mm' });
  assert.match(detail.source, /NASA POWER/);
  assert.deepEqual([detail.byPlace, detail.interest, detail.windows], [[], [], []]);

  const price = venue.price('RAIN', { place: 'miami', line: 40, start: '2025-12-03', days: 10 });
  assert.equal(price.window.code, '20251203D10');
  assert.equal(price.contractKey, 'RAIN@MIA:40:20251203D10');
  assert.ok(price.bid < price.chance && price.chance < price.ask);
  assert.equal(price.history.length, price.totalYears);
  assert.equal(price.hitYears, price.history.filter((r) => r.hit).length);
  assert.ok(price.history.every((r) => r.year < 2025) && price.totalYears > 30);
  assert.match(price.plain, /Miami between 2025-12-03 and 2025-12-12/);
  throwsCode(() => venue.price('RAIN', { place: 'miami', line: 40.5, window: '2025W47' }), 'bad_request');
  throwsCode(() => venue.price('RAIN', { place: 'nowhere', line: 40, window: '2025W47' }), 'not_found');
  throwsCode(() => venue.price('RAIN', { place: 'miami', line: 40, window: 'W47' }), 'bad_request');
  // A window that has started, or ends beyond the data, shows as closed and cannot be quoted.
  for (const window of ['2025W45', '2026Q4']) {
    const closed = venue.price('RAIN', { place: 'miami', line: 40, window });
    assert.deepEqual([closed.status, closed.bid, closed.ask, closed.vaultRoom], ['closed', null, null, { yes: 0, no: 0 }], window);
  }

  // Activity is counted on the market, per place and per preset window.
  const request = ask(venue, { account: 'amy', market: 'RAIN', place: 'miami', line: 40, window: '2025W47', size: 200 });
  venue.accept(request.requestId, { quoteId: request.quotes[0].quoteId });
  ask(venue, { account: 'amy', market: 'RAIN', place: 'LON', line: 40, window: { start: '2025-12-03', days: 10 }, size: 100 });
  const market = venue.markets({ sort: 'trades', dir: 'desc' }).markets[0];
  assert.deepEqual([market.id, market.openInterest, market.trades, market.requests, market.placesTraded], ['RAIN', 200, 1, 2, 1]);
  assert.deepEqual(market.windows, [{ code: '2025W47', openInterest: 200, trades: 1, interestCount: 0 }]);
  assert.deepEqual(venue.marketDetail('RAIN').byPlace.map((r) => [r.place.code, r.openInterest, r.trades]), [['MIA', 200, 1]]);
  assert.deepEqual([venue.state().counts.contractsTraded, venue.state().counts.contractsOpen], [1, 1]);
});
