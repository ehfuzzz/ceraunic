import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVenue, copyData, COLUMNS, ask } from '../test-kit/kit.mjs';
import { READINGS } from '../src/readings.js';

// Blank every value dated on or after the clock: no price, record, suggested line or quote may change.
test('no look-ahead: blanking the future changes no price, history, line or quote', () => {
  for (const simDate of ['2025-11-10', '2026-02-17']) {
    const real = makeVenue({ simDate }).venue;
    const data = copyData((table, indexOf) => {
      for (const key of COLUMNS) for (let i = indexOf(simDate); i < table[key].length; i++) table[key][i] = null;
    });
    const blind = makeVenue({ simDate, data }).venue;
    const presets = real.meta().presets.filter((w) => w.end <= real.dataEnd);
    const windows = [...['day', 'week', 'month', 'season'].map((kind) => ({ window: presets.find((w) => w.kind === kind).code })), { start: presets[3].start, days: 45 }];
    let checked = 0;
    // Hourly velocity readings are priced from the hourly station tables: their own blanking test is in hourly.test.mjs.
    for (const reading of READINGS.filter((r) => r.fillable && !r.hourlyOnly)) {
      for (const place of ['NYC', 'BOM', 'SYD']) {
        for (const window of windows) {
          const a = real.marketDetail(reading.id, { place, ...window });
          const b = blind.marketDetail(reading.id, { place, ...window });
          assert.deepEqual(b.lines, a.lines, `${reading.id} ${place} lines`);
          const line = a.lines[0]?.line ?? reading.min + reading.step;
          const pa = real.price(reading.id, { place, line, ...window });
          assert.deepEqual(blind.price(reading.id, { place, line, ...window }), pa, `${reading.id} ${place} price`);
          assert.ok(pa.history.every((r) => r.year < Number(simDate.slice(0, 4)) + 1));
          if (pa.chance === null) continue;
          const spec = window.window ? window.window : { start: window.start, days: window.days };
          const qa = ask(real, { account: 'amy', market: reading.id, place, line, window: spec, size: 250 });
          const qb = ask(blind, { account: 'amy', market: reading.id, place, line, window: spec, size: 250 });
          assert.deepEqual(qb.quotes.map((q) => [q.maker, q.price, q.maxSize, q.parts]), qa.quotes.map((q) => [q.maker, q.price, q.maxSize, q.parts]));
          checked++;
        }
      }
    }
    assert.ok(checked > 200, `${checked} contracts quoted`);
  }
});
