import test from 'node:test';
import assert from 'node:assert/strict';
import { HAZARDS, evalWindow, makeRng } from '../../demo-cleared/engine.js';
import { READINGS, getReading, windowStat } from '../src/readings.js';
import { loadData } from '../src/catalogue.js';

test("for the engine's ten readings the venue's window statistic equals the engine's", () => {
  const { cities, tables } = loadData();
  const rng = makeRng(11);
  let compared = 0;
  for (const hazard of HAZARDS) {
    const reading = getReading(hazard.id.toUpperCase());
    assert.equal(reading.engineId, hazard.id);
    for (let k = 0; k < 400; k++) {
      const table = tables.get(cities[Math.floor(rng() * cities.length)].id);
      const days = [1, 2, 7, 30, 31, 90, 92, 200, 366][Math.floor(rng() * 9)];
      const start = Math.floor(rng() * (table.n - days));
      const ours = windowStat(table, reading, start, days);
      const theirs = evalWindow(table, hazard, 0, start, days);
      if (ours === null) continue; // the venue voids at 10% missing, the engine at 20%
      assert.equal(ours, theirs.value, `${hazard.id} ${table.id} ${start}+${days}`);
      compared++;
    }
  }
  assert.ok(compared > 3500, `${compared} windows compared`);
});

test('velocity statistics count only what lies inside the window', () => {
  const table = { n: 10, start: '2020-01-01', tmax: [0, 20, 21, 19, 30, 30, 10, 11, null, 40], tmin: [5, 5, -4, -4, 0, 9, 9, 1, 1, 1], rain: [0, 2, 3, 0.9, 1, 1, 1, 0, 0, 5], gust: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10], snow: [0, 0, 7, 1, 0, 0, 0, 0, 0, 0] };
  const stat = (id, start, days) => windowStat(table, getReading(id), start, days);
  // The 0 -> 20 rise happens between day 0 and day 1: a window that starts on day 1 does not see it.
  assert.equal(stat('HEAT-JUMP', 0, 4), 20);
  assert.equal(stat('HEAT-JUMP', 1, 4), 11); // 19 -> 30
  assert.equal(stat('HEAT-JUMP', 5, 2), 0); // only a fall inside: no rise at all
  assert.equal(stat('HEAT-JUMP', 4, 1), 0); // one day has no day-to-day change
  assert.equal(stat('COLD-DROP', 0, 10), 9); // 5 -> -4
  assert.equal(stat('COLD-DROP', 2, 5), 0);
  assert.equal(stat('COLD-DROP', 5, 4), 8); // 9 -> 1
  assert.equal(stat('WIND-JUMP', 0, 10), 0);
  assert.equal(stat('RAIN-1DMAX', 0, 9), 3);
  assert.equal(stat('RAIN-1DMAX', 0, 10), 5);
  assert.equal(stat('SNOW-1DMAX', 3, 7), 1);
  // Runs: wet days are 1 mm or more. Days 1-2 wet, day 3 (0.9) dry, days 4-6 wet, 7-8 dry, 9 wet.
  assert.equal(stat('RAIN-RUN', 0, 10), 3);
  assert.equal(stat('RAIN-RUN', 5, 5), 2); // the run 4-6 is cut by the window edge
  assert.equal(stat('DRY-RUN', 0, 10), 2);
  assert.equal(stat('DRY-RUN', 8, 2), 1);
  // Past the end of the table (or the cut) counts as missing: more than 10% missing is void.
  assert.equal(stat('RAIN-RUN', 5, 6), null);
  assert.equal(stat('HEAT-JUMP', 0, 10), 20); // one missing high in ten is allowed, and no change is counted across it
  assert.equal(windowStat({ ...table, n: 8 }, getReading('RAIN-1DMAX'), 0, 10), null);
});

test('every reading with data has a grid and a rule; no-data readings name what is missing', () => {
  for (const r of READINGS) {
    if (r.fillable) {
      assert.ok(r.min < r.max && r.step > 0 && ['>=', '<='].includes(r.op) && (r.field || r.hourly.field), r.id);
      assert.ok(Number.isInteger(Math.round((r.max - r.min) / r.step * 1e6) / 1e6), `${r.id} grid ends on max`);
    } else {
      assert.ok(r.missing.length > 10, r.id);
    }
  }
});
