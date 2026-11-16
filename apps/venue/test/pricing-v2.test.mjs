// Methods H-2.0 / HH-2.0 (src/chance-v2.js): the ways they could silently misprice. Year weights and the trend on
// known inputs, no look-ahead through the new trend read, the envelope's ordering, and the forecast method's input.
// The blank-the-future and planted-leak checks over real daily and hourly contracts are in backtest.test.mjs
// (checks (i) and (ii) now compare the H-2.0 chance, prices and offers too).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Catalogue, loadData, windowOf, hourWindow } from '../src/catalogue.js';
import { getReading } from '../src/readings.js';
import { housePrice, buildSample, chanceOf, cutTable, METHOD } from '../src/pricing.js';
import { yearWeight, theilSen, trendSlope, buildSampleV2, chanceOfV2, basisOfV2, buildBroad, V2 } from '../src/chance-v2.js';
import { makeForecast, runFiles, loadModels } from '../src/forecast.js';
import { addDays, diffDays } from '../src/util.js';
import { Venue, DEFAULT_HOUSE_METHOD } from '../src/venue.js';

// A daily table from 1990-01-01 to the end of 2026: the high is 20 C plus `warming` C per calendar year, the same
// every day of a year; the low is the high minus 10; rain is 1 mm every third day.
function warmingTable(warming) {
  const start = '1990-01-01';
  const n = diffDays('2027-01-01', start);
  const table = { id: 'synthetic', start, n, tmax: [], tmin: [], rain: [], swing: [] };
  for (let i = 0; i < n; i++) {
    const year = Number(addDays(start, i).slice(0, 4));
    table.tmax.push(20 + warming * (year - 1990));
    table.tmin.push(10 + warming * (year - 1990));
    table.rain.push(i % 3 === 0 ? 1 : 0);
    table.swing.push(10);
  }
  return table;
}

test('H-2.0 year weights: half at 7 years, a quarter at 14; the chance is the weighted share', () => {
  assert.equal(yearWeight(2025, 2025), 1);
  assert.equal(yearWeight(2025, 2018), 0.5);
  assert.equal(yearWeight(2025, 2011), 0.25);
  // 40 samples, 5 years. The newest 10 (weight 1) meet the line, the 30 older ones (weight 0.5) do not:
  // 10 / (10 + 15) = 0.4, where the plain share would be 0.25.
  const sample = { values: Float64Array.from({ length: 40 }, (_, i) => (i < 10 ? 30 : 10)), weights: Float64Array.from({ length: 40 }, (_, i) => (i < 10 ? 1 : 0.5)), years: 5 };
  assert.equal(chanceOfV2(sample, getReading('HEAT'), 25), 0.4);
  assert.equal(chanceOfV2(sample, getReading('COLD'), 25), 0.6); // COLD meets a line from below
  assert.equal(chanceOfV2({ ...sample, years: 4 }, getReading('HEAT'), 25), null);
  assert.equal(chanceOfV2({ values: sample.values.slice(0, 29), weights: sample.weights.slice(0, 29), years: 5 }, getReading('HEAT'), 25), null);
});

test('Theil-Sen and the trend rule on known inputs: median slope, 0.75 shrink, 0.08 cap, 15-year floor', () => {
  // y = 2x with one wild year: the median of the pair slopes is still 2 (least squares would give 12).
  assert.equal(theilSen([[0, 0], [1, 2], [2, 4], [3, 6], [4, 58]]), 2);
  // four points: slopes 1, 1, 1, 3, 4, 5 -> the mean of the two middle ones
  assert.equal(theilSen([[0, 0], [1, 1], [2, 2], [3, 9]]), 2);
  assert.equal(theilSen([[5, 1]]), null);
  const line = (years, slope) => Array.from({ length: years }, (_, k) => ({ year: 2000 + k, mean: 10 + slope * k }));
  assert.ok(Math.abs(trendSlope(line(20, 0.04)) - 0.03) < 1e-12);
  assert.equal(trendSlope(line(20, 0.5)), V2.trendCap);
  assert.equal(trendSlope(line(20, -0.5)), -V2.trendCap);
  assert.equal(trendSlope(line(14, 0.04)), 0);
  assert.ok(trendSlope(line(15, 0.04)) > 0);
});

test('H-2.0 moves HEAT and COLD samples to the target year and leaves other readings alone', () => {
  const table = warmingTable(0.04);
  const win = windowOf('2025-07-10', 7);
  const cut = cutTable(table, '2025-06-19');
  const heat = buildSampleV2(cut, getReading('HEAT'), win);
  assert.equal(heat.years, 20);
  assert.ok(Math.abs(heat.slope - 0.03) < 1e-9, `slope ${heat.slope}`);
  // The 2024 samples sat at 21.36; moved one year they sit at 21.39. 2023's sit at 21.32 + 0.06 = 21.38.
  // A line of 21.385 is met by the 2024 samples only: their share of the weight, 43 samples per year in every year.
  const total = Array.from({ length: 20 }, (_, k) => yearWeight(2025, 2024 - k)).reduce((a, b) => a + b, 0);
  const expected = Math.round((yearWeight(2025, 2024) / total) * 1e4) / 1e4;
  // the reading's own grid is whole degrees; an off-grid line is fine for the chance functions
  assert.equal(chanceOfV2(heat, getReading('HEAT'), 21.385), expected);
  // H-1.0 on the same table: no past year reached 21.385, so it says the line is never met.
  assert.equal(chanceOf(buildSample(cut, getReading('HEAT'), win), getReading('HEAT'), 21.385), 0);
  // COLD moves the same way (a warmer low is a rarer cold day). Moved to 2025 the lows of the pool years 2005 to
  // 2024 sit at 11.20 to 11.39, so a line of 11.195 is never met; unmoved, the 2015 to 2019 lows (11.00 to 11.16)
  // meet it, which is half of H-1.0's ten years.
  const cold = buildSampleV2(cut, getReading('COLD'), win);
  assert.ok(Math.abs(cold.slope - 0.03) < 1e-9);
  assert.equal(chanceOfV2(cold, getReading('COLD'), 11.195), 0);
  assert.equal(chanceOf(buildSample(cut, getReading('COLD'), win), getReading('COLD'), 11.195), 0.5);
  // No shift for a velocity reading on a temperature field, for the swing, or for rain.
  for (const id of ['HEAT-JUMP', 'COLD-DROP', 'SWING', 'RAIN', 'DRY-RUN']) assert.equal(buildSampleV2(cut, getReading(id), win).slope, 0, id);
  // A cooling table is followed down, with the same shrink.
  assert.ok(Math.abs(buildSampleV2(cutTable(warmingTable(-0.04), '2025-06-19'), getReading('HEAT'), win).slope + 0.03) < 1e-9);
});

test('H-2.0 reads nothing at or after the cut: the trend, the pool and the broad estimate ignore a changed future', () => {
  const simDate = '2020-06-19';
  // A January window too: its trend block runs from December of the year before.
  for (const win of [windowOf('2020-07-10', 7), windowOf('2021-01-05', 30)]) {
    const real = warmingTable(0.04);
    const changed = warmingTable(0.04);
    for (let i = diffDays(simDate, real.start); i < real.n; i++) {
      changed.tmax[i] += 50;
      changed.tmin[i] += 50;
      changed.rain[i] = 99;
    }
    for (const id of ['HEAT', 'COLD', 'RAIN']) {
      const reading = getReading(id);
      const basis = (table, cutDate) => {
        const cut = cutTable(table, cutDate);
        return basisOfV2({ sample: buildSampleV2(cut, reading, win), broad: buildBroad(cut, reading, win) }, reading, id === 'RAIN' ? 500 : id === 'HEAT' ? 21.2 : 11.2);
      };
      assert.deepEqual(basis(changed, simDate), basis(real, simDate), `${id} ${win.code}`);
      // The check can fail: a cut placed after the window (a planted leak) does read the changed future.
      const leak = addDays(win.end, 400);
      assert.notDeepEqual(basis(changed, leak), basis(real, leak), `${id} ${win.code} leak`);
    }
  }
});

test('H-2.0 envelope: YES is priced from the high chance and NO from the low one, and a buy-back from the other end', () => {
  const common = { chance: 0.3, years: 20, days: 7, leadDays: 21, tier: 'A', sizeCents: 10000, sizeRefCents: 500000, method: 'H-2.0' };
  const part = (q, name) => q.parts.find((p) => p.name === name)?.value;
  const envelope = { high: 0.4, low: 0.25 };
  const yes = housePrice({ ...common, envelope, side: 'yes' });
  const no = housePrice({ ...common, envelope, side: 'no' });
  assert.deepEqual([part(yes, 'fair'), part(yes, 'selection'), part(no, 'fair'), part(no, 'selection')], [0.3, 0.1, 0.7, 0.05]);
  // The shown chance stays the method's own.
  assert.deepEqual([yes.chance, no.chance, yes.method], [0.3, 0.3, 'H-2.0']);
  // Every other part is what the same call gives with no envelope, and the price moved by the selection part.
  const plainYes = housePrice({ ...common, side: 'yes' });
  assert.equal(part(plainYes, 'selection'), undefined);
  assert.deepEqual(yes.parts.filter((p) => p.name !== 'selection'), plainYes.parts);
  assert.equal(yes.priceMilli - plainYes.priceMilli, 100);
  // YES fair at or above the fair NO implies: the two envelope fairs add to 1 plus the gap, never under 1.
  assert.ok(part(yes, 'fair') + part(yes, 'selection') >= 1 - (part(no, 'fair') + part(no, 'selection')));
  assert.ok(yes.price + no.price >= 1 + (envelope.high - envelope.low));
  // Buy-backs: the house bids for a YES from the low chance and for a NO from the high one.
  const backYes = housePrice({ ...common, envelope, side: 'yes', closing: true });
  const backNo = housePrice({ ...common, envelope, side: 'no', closing: true });
  assert.deepEqual([part(backYes, 'selection'), part(backNo, 'selection')], [-0.05, -0.1]);
  assert.ok(backYes.price < 0.25 && backNo.price < 0.6);
  assert.ok(backYes.price + no.price <= 1 + 1e-9 || backYes.price < yes.price);
  // A clamped price that still sits under the envelope's fair is not quotable, though it clears the method's chance.
  const edge = { ...common, chance: 0.95, envelope: { high: 0.995, low: 0.95 }, side: 'yes' };
  assert.equal(housePrice(edge).quotable, false);
  assert.equal(housePrice({ ...edge, envelope: null }).quotable, true);
});

test('H-2.0 on real tables: the envelope brackets the chance, and the broad estimate can never beat a quoted price', () => {
  const cat = new Catalogue(loadData());
  let checked = 0;
  let shifted = 0;
  let gaps = 0;
  const cases = [
    ...['HEAT', 'COLD', 'RAIN', 'WIND', 'SWING', 'RAIN-RUN'].flatMap((id) => ['denver', 'london', 'mumbai'].flatMap((place) => [windowOf('2024-07-12', 7), windowOf('2025-01-20', 30)].map((window) => ({ id, place, window, simDate: addDays(window.start, -21) })))),
    ...['HEAT', 'RAIN-1H', 'PRESSURE-3H'].map((id) => ({ id, place: 'denver', window: hourWindow('2025-03-12', 12, 6), simDate: '2025-03-10' })),
  ];
  for (const { id, place, window, simDate } of cases) {
    const reading = getReading(id);
    const hourly = cat.usesHourly(reading, window);
    for (const line of cat.suggestedLines(reading, place, window, simDate)) {
      const b = cat.basisV2(reading, place, line, window, simDate);
      assert.ok(b, `${id} ${place} ${window.code}`);
      assert.ok(b.low <= b.chance && b.chance <= b.high);
      assert.ok(b.broad === b.high || b.broad === b.low);
      if (b.slope !== 0) shifted++;
      if (b.high > b.low) gaps++;
      assert.equal(b.slope !== 0 && !(['HEAT', 'COLD'].includes(id) && !hourly), false, 'only daily HEAT and COLD have a shift today');
      for (const side of ['yes', 'no']) {
        const q = housePrice({ chance: b.chance, years: b.years, days: hourly ? 3 : window.days, shiftDays: hourly ? 15 : 21, leadDays: diffDays(window.start, simDate), tier: 'B', side, sizeCents: 10000, sizeRefCents: 500000, envelope: b });
        if (!q.quotable) continue;
        const broadSide = side === 'yes' ? b.broad : 1 - b.broad;
        assert.ok(broadSide < q.price, `${id} ${place} ${side}: broad ${broadSide} against price ${q.price}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 100 && shifted > 10 && gaps > 50, `${checked} sides, ${shifted} shifted, ${gaps} with a gap`);
});

test('the forecast method still feeds its models the H-1.0 chance, on a contract where H-2.0 differs', () => {
  const { cities, tables } = loadData();
  const dir = fileURLToPath(new URL('../data/forecast/', import.meta.url));
  const forecast = makeForecast({ places: cities.filter((c) => c.forecast === true).map((c) => c.id), tables, runs: runFiles(dir), models: loadModels() });
  const cat = new Catalogue(loadData());
  let differing = 0;
  for (const [readingId, line] of [['HEAT', 10], ['HEAT', 14], ['COLD', 0], ['COLD', 3]]) {
    const query = { placeId: 'chicago', readingId, line, start: '2025-11-13', days: 3, simDate: '2025-11-10' };
    const features = forecast.features(query);
    assert.ok(features, readingId);
    const reading = getReading(readingId);
    const window = windowOf(query.start, query.days);
    const h1 = chanceOf(buildSample(cutTable(tables.get('chicago'), query.simDate), reading, window), reading, line);
    assert.equal(features.pastChance, h1);
    assert.equal(features.years, 10);
    if (cat.basisV2(reading, 'chicago', line, window, query.simDate).chance !== h1) differing++;
  }
  assert.ok(differing >= 2, 'the test only means something where the two methods disagree');
});

test('H-1.0 stays callable beside H-2.0, and the default method is named', () => {
  const cat = new Catalogue(loadData());
  const reading = getReading('RAIN');
  const window = windowOf('2025-12-01', 30);
  const line = cat.suggestedLines(reading, 'london', window, '2025-11-01')[1];
  const h1 = chanceOf(cat.sample(reading, 'london', window, '2025-11-01'), reading, line);
  const h2 = cat.basisV2(reading, 'london', line, window, '2025-11-01');
  assert.ok(h1 !== null && h2 !== null);
  assert.equal(cat.sample(reading, 'london', window, '2025-11-01').years, 10);
  assert.equal(h2.years, 20);
  // The adoption rule passed (data/backtest/REPORT-v2.md, simulated), so H-2.0 is the default.
  assert.equal(METHOD.version, '2.0');
});

test('the venue quotes by H-2.0 / HH-2.0 by default with a selection part; houseMethod H-1.0 brings the old quotes back', () => {
  const quote = (options, leg) => {
    const venue = new Venue({ now: () => 1000000, forecast: null, ...options });
    venue.faucet({ account: 'amy' });
    const request = venue.rfq({ account: 'amy', size: 500, ...leg, window: { code: leg.window } });
    return { house: request.quotes.find((q) => q.maker === 'house'), shown: venue.price(leg.market, { place: leg.place, line: leg.line, window: leg.window }), venue };
  };
  assert.equal(DEFAULT_HOUSE_METHOD, 'H-2.0');
  assert.throws(() => new Venue({ forecast: null, houseMethod: 'H-3.0' }), /Unknown house method/);
  const value = (q, name) => q.parts.find((p) => p.name === name)?.value;
  for (const [leg, names] of [[{ market: 'HEAT', place: 'MIA', line: 28, window: '2026M02' }, ['H-2.0', 'H-1.0']], [{ market: 'RAIN-1H', place: 'NYC', line: 2, window: '20251112' }, ['HH-2.0', 'HH-1.0']]]) {
    for (const side of ['yes', 'no']) {
      const now = quote({}, { ...leg, side });
      const old = quote({ houseMethod: 'H-1.0' }, { ...leg, side });
      // Default: the new method's name, the selection part last, and the price is still the sum of the parts.
      assert.deepEqual([now.house.method, now.shown.method, now.house.parts.at(-1).name], [names[0], names[0], 'selection']);
      assert.ok(value(now.house, 'selection') >= 0, `selection never lowers an opening price: ${value(now.house, 'selection')}`);
      assert.equal(now.house.price, Math.round(now.house.parts.reduce((a, p) => a + p.value, 0) * 1000) / 1000);
      // The chance shown is the method's own, and the envelope's end for this side is fair plus selection.
      const { reading, window, placeId } = now.venue.contracts.get(now.house.legs[0].contractKey);
      const v2 = now.venue.catalogue.basisV2(reading, placeId, leg.line, window, now.venue.simDate);
      assert.equal(now.shown.chance, v2.chance);
      const edge = side === 'yes' ? v2.high : 1 - v2.low;
      assert.ok(Math.abs(value(now.house, 'fair') + value(now.house, 'selection') - edge) < 1e-9, `${leg.market} ${side}`);
      // The option: the old name, no selection part, the H-1.0 chance.
      assert.deepEqual([old.house.method, old.shown.method, value(old.house, 'selection')], [names[1], names[1], undefined]);
      assert.equal(old.shown.chance, old.venue.catalogue.chance(reading, placeId, leg.line, window, old.venue.simDate));
    }
  }
});
