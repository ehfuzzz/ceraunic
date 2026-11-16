import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, ask, throwsCode, someLine } from '../test-kit/kit.mjs';

// A stand-in for src/forecast.js with the interface from API.md. It covers heat in New York and Miami, up to
// 10 days of lead and 7 days of window, and records what it was asked.
function stubForecast(disagree = 0.08) {
  const calls = [];
  return {
    calls,
    forecastPlaces: () => ['newyork', 'miami'],
    forecastChance(query) {
      calls.push(query);
      const lead = (Date.parse(query.start) - Date.parse(query.simDate)) / 86400000;
      if (!['newyork', 'miami'].includes(query.placeId) || query.readingId !== 'HEAT' || lead > 10 || query.days > 7) return null;
      return { chance: 0.5, method: 'F-1.0', disagree, runTime: `${query.simDate}T00:00Z`, coverage: 1, sources: ['a', 'b'] };
    },
  };
}

test('forecast method: a covered contract is priced from the forecast, with a forecast margin, in tier B, for 120 s', () => {
  const forecast = stubForecast();
  const { venue } = makeVenue({ forecast });
  const plain = makeVenue().venue;
  const covered = { market: 'HEAT', place: 'NYC', line: 12, window: '2025W47' };
  assert.deepEqual(venue.meta().places.filter((p) => p.forecast).map((p) => p.id).sort(), ['miami', 'newyork']);
  assert.ok(plain.meta().places.every((p) => p.forecast === false));

  const shown = venue.price('HEAT', { place: 'NYC', line: 12, window: '2025W47' });
  const past = plain.price('HEAT', { place: 'NYC', line: 12, window: '2025W47' });
  assert.deepEqual([shown.chance, shown.method, shown.tier], [0.5, 'F-1.0', 'B']);
  assert.match(shown.tierReason, /forecast/);
  assert.deepEqual([past.method, past.tier], ['H-2.0', 'B']);
  assert.notEqual(past.chance, 0.5);
  assert.deepEqual(forecast.calls.at(-1), { placeId: 'newyork', readingId: 'HEAT', line: 12, start: '2025-11-17', days: 7, simDate: '2025-11-10' });

  const request = ask(venue, { account: 'amy', ...covered, size: 300 });
  const house = request.quotes.find((q) => q.maker === 'house');
  const part = (q, name) => q.parts.find((p) => p.name === name).value;
  assert.equal(request.expiresIn, 120);
  assert.deepEqual([house.method, house.tier, part(house, 'fair'), part(house, 'forecast'), part(house, 'tier')], ['F-1.0', 'B', 0.5, 0.04, 0.03]);
  assert.equal(house.price, Math.round(house.parts.reduce((a, p) => a + p.value, 0) * 1000) / 1000);
  // The other side pays the margin too, so the forecast part widens the market both ways.
  const no = ask(venue, { account: 'amy', ...covered, side: 'no', size: 300 }).quotes.find((q) => q.maker === 'house');
  assert.equal(part(no, 'forecast'), 0.04);
  assert.ok(Math.abs(house.price + no.price - 1 - 2 * (0.04 + 0.03 + part(house, 'base') + part(house, 'sample') + part(house, 'lead') + part(house, 'size'))) < 0.0021);

  // Not covered: another reading, another place, more lead, a longer window. Past weather, no forecast part.
  const uncovered = [{ ...covered, market: 'RAIN' }, { ...covered, place: 'LON' }, { ...covered, window: '2025M12' }, { ...covered, window: { start: '2025-11-15', days: 12 } }];
  for (const leg of uncovered) {
    const line = someLine(venue, leg.market, leg.place, leg.window);
    const quote = ask(venue, { account: 'amy', ...leg, line, size: 300 }).quotes.find((q) => q.maker === 'house');
    assert.deepEqual([quote.method, part(quote, 'forecast')], ['H-2.0', 0], JSON.stringify(leg));
  }
  // Tier A elsewhere is untouched: a far-out window in a covered place keeps its tier and its 600 s.
  const far = ask(venue, { account: 'amy', ...covered, window: '2026M02', line: someLine(venue, 'HEAT', 'NYC', '2026M02'), size: 300 });
  assert.deepEqual([far.expiresIn, far.quotes.find((q) => q.maker === 'house').tier], [600, 'A']);
});

test('forecast margin is half the disagreement, capped at 10 cents; the method can be swapped out', () => {
  const { venue } = makeVenue({ forecast: stubForecast(0.5) });
  const leg = { account: 'amy', market: 'HEAT', place: 'MIA', line: 28, window: '20251114', size: 300 };
  const wide = ask(venue, leg).quotes.find((q) => q.maker === 'house');
  assert.equal(wide.parts.find((p) => p.name === 'forecast').value, 0.1);
  assert.equal(wide.parts.find((p) => p.name === 'fair').value, 0.5);
  // A forecast price is tier B, so it gets the small tier B limits.
  assert.ok(wide.maxSize < 1251);

  venue.setForecast(stubForecast(0));
  const agreed = ask(venue, leg).quotes.find((q) => q.maker === 'house');
  assert.deepEqual([agreed.method, agreed.parts.find((p) => p.name === 'forecast').value], ['F-1.0', 0]);
  venue.setForecast(null);
  assert.equal(ask(venue, leg).quotes.find((q) => q.maker === 'house').method, 'H-2.0');
  // A forecast that throws or returns junk falls back to past weather.
  venue.setForecast({ forecastChance: () => { throw new Error('feed down'); } });
  assert.equal(venue.price('HEAT', { place: 'MIA', line: 28, window: '20251114' }).method, 'H-2.0');
  venue.setForecast({ forecastChance: () => ({ chance: 'high' }) });
  assert.equal(venue.price('HEAT', { place: 'MIA', line: 28, window: '20251114' }).method, 'H-2.0');
  throwsCode(() => ask(venue, { ...leg, market: 'HAIL' }), 'no_fill_tier');
});

test('forecast margin: half the gap between two products, capped at 0.10; a flat 0.02 when only one product priced', () => {
  const part = (venue, side = 'yes') => ask(venue, { account: 'amy', market: 'HEAT', place: 'NYC', line: 12, window: '2025W47', side, size: 300 }).quotes.find((q) => q.maker === 'house').parts.find((p) => p.name === 'forecast').value;
  const withSources = (disagree, sources) => {
    const stub = stubForecast(disagree);
    const inner = stub.forecastChance;
    stub.forecastChance = (query) => {
      const result = inner(query);
      return result && { ...result, sources };
    };
    return makeVenue({ forecast: stub }).venue;
  };
  // Two products: the gap decides, and no gap means no margin.
  assert.equal(part(withSources(0.08, ['NBE', 'MEX'])), 0.04);
  assert.equal(part(withSources(0, ['NBE', 'MEX'])), 0);
  assert.equal(part(withSources(0.5, ['NBE', 'MEX'])), 0.1);
  // One product: there is no gap to measure (the method reports 0), so the margin is flat, on both sides.
  for (const only of [['MEX'], ['NBE']]) {
    assert.equal(part(withSources(0, only)), 0.02);
    assert.equal(part(withSources(0, only), 'no'), 0.02);
    assert.equal(part(withSources(0.3, only)), 0.02);
  }
  // A closing bid takes the same margin off.
  const venue = withSources(0, ['MEX']);
  venue.faucet({ account: 'amy' });
  const request = ask(venue, { account: 'amy', market: 'HEAT', place: 'NYC', line: 12, window: '2025W47', size: 300 });
  const { positions } = venue.accept(request.requestId, { quoteId: request.quotes.find((q) => q.maker === 'house').quoteId });
  const closing = venue.closePosition(positions[0].id, { account: 'amy' }).quotes.find((q) => q.maker === 'house');
  assert.equal(closing.parts.find((p) => p.name === 'forecast').value, -0.02);
});
