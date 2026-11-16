import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../demo-cleared/engine.js';
import { makeVenue, assertConserved, copyData, ask, syntheticHourly } from '../test-kit/kit.mjs';
import { READINGS } from '../src/readings.js';

test('money is conserved to the cent through a scripted mix: trades, bundles, matches, closes, deposits, withdrawals, top-ups, a maker default and settlements', () => {
  // Heavy rain in week 48 in three places, so the approved maker loses there, is called, and is stopped.
  const data = copyData((table, indexOf) => {
    if (!['newyork', 'miami', 'london'].includes(table.id)) return;
    for (let i = indexOf('2025-11-24'); i <= indexOf('2025-11-30'); i++) table.rain[i] = 120;
  });
  // Made-up hourly station tables for three places, so hour windows and hourly velocity readings are in the mix.
  data.hourly = new Map(['newyork', 'miami', 'chicago'].map((id, k) => [id, syntheticHourly(id, { seed: 20 + k })]));
  const makers = [
    { id: 'northdesk', name: 'North Desk', collateral: 4000000, answers: 0.55, spread: 0.05, noise: 0.04, maxSize: 200000 },
    { id: 'monsoonre', name: 'Monsoon Re', approved: true, collateral: 2200000, balance: 100000, answers: 0.9, spread: 0.02, noise: 0.02, maxSize: 600000, families: ['rain', 'dry'] },
    { id: 'desk', name: 'Your desk', collateral: 2500000 },
  ];
  const { venue } = makeVenue({ data, makers });
  const rng = makeRng(7);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const accounts = ['amy', 'bo', 'cy', 'dee'];
  let steps = 0;
  const step = (label) => {
    assertConserved(venue, label);
    steps++;
  };
  step('seed');
  const seedExpected = venue.ledgers().expected;
  assert.equal(seedExpected, 25000000 + 10000000 + 4000000 + 2200000 + 100000 + 2500000);

  let faucets = 0;
  const faucetAll = () => {
    for (const account of accounts) {
      venue.faucet({ account });
      faucets++;
    }
  };
  faucetAll();
  venue.deposit({ account: 'investor-1', amount: 40000 });
  venue.withdraw({ account: 'foundation', shares: 30000 });
  step('deposit');

  const fillable = READINGS.filter((r) => r.fillable);
  const places = venue.meta().places.map((p) => p.id);
  const done = { trades: 0, bundles: 0, matches: 0, closes: 0, refused: 0, topups: 0, hourTrades: 0, hourlyDayTrades: 0 };
  const tryAccept = (requestId, body) => {
    try {
      const result = venue.accept(requestId, body);
      return result.positions;
    } catch (error) {
      assert.ok(['insufficient_funds', 'limit_reached', 'match_failed'].includes(error.code), `${error.code}: ${error.message}`);
      done.refused++;
      return null;
    }
  };
  // A random leg on a window that is open today: mostly presets, some custom dates.
  const randomLeg = (rainOnly = false) => {
    const presets = venue.meta().presets.filter((w) => w.end <= venue.dataEnd);
    const reading = rainOnly ? pick(fillable.filter((r) => r.family === 'rain')) : pick(fillable);
    // Draw a window and a place the reading takes (hour blocks and hourly readings need an hourly place).
    let window;
    let place;
    for (let tries = 0; tries < 30; tries++) {
      const preset = pick(presets);
      place = pick(preset.kind === 'hours' || reading.hourlyOnly ? [...data.hourly.keys()] : places);
      window = rng() < 0.2 && preset.kind !== 'hours' ? { start: preset.start, days: 2 + Math.floor(rng() * 40) } : { code: preset.code };
      if (window.code && !venue.catalogue.refusal(reading, place, preset)) break;
      if (!window.code && !reading.hourlyOnly) break;
    }
    const steps = Math.round((reading.max - reading.min) / reading.step);
    return { market: reading.id, place, line: reading.min + reading.step * Math.floor(rng() * Math.min(steps, 60)), window, side: rng() < 0.5 ? 'yes' : 'no', size: Math.round(50 + rng() * 900) };
  };
  const safely = (fn) => {
    try {
      return fn();
    } catch (error) {
      // bad_request and no_fill_tier also cover a reading that does not take the drawn window, or has no hourly table at the drawn place.
      assert.ok(['closed_for_sale', 'bad_request', 'insufficient_funds', 'no_fill_tier'].includes(error.code), `${error.code}: ${error.message}`);
      return null;
    }
  };

  for (let round = 0; round < 14; round++) {
    // Single legs, from whoever quotes.
    for (let i = 0; i < 20; i++) {
      const request = safely(() => venue.rfq({ account: pick(accounts), ...randomLeg(i % 3 === 0), partner: rng() < 0.3 ? 'weatherapp' : undefined }));
      if (!request || request.quotes.length === 0) continue;
      const quote = pick(request.quotes);
      if (tryAccept(request.requestId, { quoteId: quote.quoteId, size: Math.min(quote.maxSize, Math.round((20 + rng() * 800) * 100) / 100) })) {
        done.trades++;
        if (request.legs[0].window.kind === 'hours') done.hourTrades++;
        else if (['RAIN-1H', 'TEMP-3H', 'WIND-1H', 'PRESSURE-3H'].includes(request.legs[0].market)) done.hourlyDayTrades++;
      }
      step(`trade ${round}.${i}`);
    }
    // Rain on week 48 in the flooded places, YES, sold cheap by the approved maker when it answers.
    if (round < 3) {
      for (const place of ['newyork', 'miami', 'london']) {
        const request = safely(() => ask(venue, { account: pick(accounts), market: 'RAIN', place, line: 60 + round, window: '2025W48', side: 'yes', size: 3000 }));
        const quote = request?.quotes.find((q) => q.maker === 'monsoonre');
        if (quote && tryAccept(request.requestId, { quoteId: quote.quoteId, size: Math.min(3000, quote.maxSize) })) done.trades++;
        step(`flood ${round} ${place}`);
      }
    }
    // Bundles: a strip of months, and a mixed one.
    const months = venue.meta().presets.filter((w) => w.kind === 'month').slice(0, 4);
    const strip = months.map((w) => ({ market: 'RAIN', place: pick(['paris', 'tokyo']), line: 80, window: { code: w.code }, side: 'yes', size: 300 }));
    strip.forEach((leg) => { leg.place = strip[0].place; });
    for (const legs of [strip, [randomLeg(), randomLeg(), randomLeg()]]) {
      const request = safely(() => venue.rfq({ account: pick(accounts), legs }));
      if (!request || request.quotes.length === 0) continue;
      if (tryAccept(request.requestId, { quoteId: pick(request.quotes).quoteId })) done.bundles++;
      step(`bundle ${round}`);
    }
    // Matching: one account rests, another posts a crossing interest, a third hits what is left through an RFQ.
    const week = venue.meta().presets.find((w) => w.kind === 'week');
    const contract = { market: 'WIND', place: pick(places), line: 40, window: { code: week.code } };
    safely(() => venue.postInterest({ account: 'amy', ...contract, side: 'yes', size: 300, limit: 0.35 }));
    step(`rest ${round}`);
    const crossed = safely(() => venue.postInterest({ account: 'bo', ...contract, side: 'no', size: 120, limit: 0.7 }));
    if (crossed?.matched.length) done.matches++;
    step(`cross ${round}`);
    const hit = safely(() => venue.rfq({ account: 'cy', ...contract, side: 'no', size: 100 }));
    const match = hit?.quotes.find((q) => q.maker === 'match');
    if (match && tryAccept(hit.requestId, { quoteId: match.quoteId })) done.matches++;
    step(`hit ${round}`);
    // An interest whose owner cannot pay: 'pauper' never uses the faucet.
    safely(() => venue.postInterest({ account: 'pauper', ...contract, line: 45, side: 'yes', size: 200, limit: 0.5 }));
    const dead = safely(() => venue.rfq({ account: 'dee', ...contract, line: 45, side: 'no', size: 100 }));
    const deadMatch = dead?.quotes.find((q) => q.maker === 'match');
    if (deadMatch) tryAccept(dead.requestId, { quoteId: deadMatch.quoteId });
    step(`match_failed ${round}`);
    // Close a few open positions early.
    for (const account of accounts) {
      const position = venue.account(account).positions.find((p) => p.status === 'open' && p.maker !== 'match' && p.window.start > venue.simDate);
      if (!position || rng() < 0.5) continue;
      const closing = venue.closePosition(position.id, { account });
      if (closing.quotes.length && tryAccept(closing.requestId, { quoteId: closing.quotes[0].quoteId })) done.closes++;
      step(`close ${round}`);
    }
    if (round === 3) venue.withdraw({ account: 'investor-1', shares: 10000 });
    if (round === 5) {
      venue.topup('desk', { amount: 1234.56 });
      done.topups++;
    }
    if (round === 6) venue.deposit({ account: 'foundation', amount: venue.account('foundation').wallet });
    // One day at a time while the maker default plays out, then bigger steps.
    const days = round < 8 ? 2 : 1 + Math.floor(rng() * 9);
    for (let d = 0; d < days; d++) {
      venue.advance({ days: 1 });
      step(`advance ${round}.${d}`);
    }
    faucetAll();
  }
  venue.topup('northdesk', { amount: 500 });
  done.topups++;
  step('topup');
  venue.advance({ days: 200 });
  step('long advance');

  const state = venue.state();
  assert.ok(done.trades > 120 && done.bundles > 10 && done.matches > 15 && done.closes > 5, JSON.stringify(done));
  assert.ok(steps > 350, `${steps} steps checked`);
  assert.ok(done.hourTrades >= 5 && done.hourlyDayTrades >= 5, `hour-window and hourly trades in the mix: ${JSON.stringify(done)}`);
  const hourSettled = [...venue.positions.values()].filter((p) => p.contract.window.kind === 'hours' && p.status === 'settled').length;
  assert.ok(hourSettled >= 5, `${hourSettled} hour-window positions settled`);
  assert.equal(venue.ledgers().expected, seedExpected + faucets * 1000000 + 123456 + 50000);
  assert.equal(state.ledgers.total, state.ledgers.expected);
  // The maker default happened and went through every stage.
  assert.equal(venue.makerView('monsoonre').marginStatus, 'stopped');
  for (const type of ['margin_call', 'maker_stopped', 'default', 'topup', 'match', 'interest', 'interest_cancel', 'trade', 'close', 'settle', 'withdraw_paid', 'limit']) {
    assert.ok(venue.activity({ type }).total > 0, type);
  }
  assert.ok(venue.activity({ type: 'default' }).events.some((e) => e.data.source === 'maker'), 'the house took positions over');
  assert.ok(state.stats.payouts > 0 && state.stats.fees > 0 && state.stats.matched > 0 && venue.ledgers().partners > 0);
  // Nothing is left in escrow or locked beyond what is still open.
  const stillOpen = [...accounts, 'pauper'].flatMap((a) => venue.account(a).positions).filter((p) => p.status === 'open');
  assert.equal(venue.ledgers().escrow, stillOpen.reduce((a, p) => a + Math.round(p.cost * 100), 0));
  for (const event of venue.activity({ limit: 1000 }).events) assert.match(event.text, /\.$/);
});

test('the faucet pays 10,000 once per simulated day', () => {
  const { venue } = makeVenue();
  assert.equal(venue.faucet({ account: 'amy' }).wallet, 10000);
  assert.throws(() => venue.faucet({ account: 'amy' }), (e) => e.code === 'locked');
  venue.advance({ days: 1 });
  assert.equal(venue.faucet({ account: 'amy' }).wallet, 20000);
  assertConserved(venue);
});

test('a 400-day clock advance with open positions finishes quickly and stays small', () => {
  const { venue } = makeVenue();
  venue.faucet({ account: 'amy' });
  const presets = venue.meta().presets.filter((w) => w.end <= venue.dataEnd);
  let asked = 0;
  let hourly = 0;
  for (const reading of READINGS.filter((r) => r.fillable)) {
    for (const window of presets) {
      for (const place of ['newyork', 'delhi', 'sydney']) {
        // Not every reading takes every preset at every place (hour blocks, hourly velocity readings).
        if (venue.catalogue.refusal(reading, place, window)) continue;
        const request = ask(venue, { account: 'amy', market: reading.id, place, line: reading.min + reading.step * 3, window: window.code, size: 20 });
        asked++;
        if (window.kind === 'hours' || reading.hourlyOnly) hourly++;
        if (asked % 7 === 0 && request.quotes.length) {
          try {
            venue.accept(request.requestId, { quoteId: request.quotes[0].quoteId });
          } catch (error) {
            assert.ok(['limit_reached', 'insufficient_funds'].includes(error.code));
          }
        }
      }
    }
  }
  assert.ok(asked > 1400);
  assert.ok(hourly > 100, `${hourly} hourly contracts among them`);
  const started = process.hrtime.bigint();
  const result = venue.advance({ days: 400 });
  const seconds = Number(process.hrtime.bigint() - started) / 1e9;
  assert.equal(result.simDate, '2026-11-01');
  assert.equal(result.settled.length + result.voided.length, asked);
  assert.ok(seconds < 5, `${seconds.toFixed(2)} s`);
  assert.ok(process.memoryUsage().rss < 600e6, `${Math.round(process.memoryUsage().rss / 1e6)} MB`);
  assertConserved(venue);
  assert.throws(() => venue.advance({ days: 1 }), (e) => e.code === 'bad_request');
});
