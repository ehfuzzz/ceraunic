// The backtest's fail-closed checks (tools/BACKTEST-RULES.md, rule 9) on a small slice: two places, one sale date
// in 26. Simulation only. These tests read no loss ratio; they test the checks themselves, including that each
// check can fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, lookaheadChecks, shuffledControl, shuffledControls, moneyCheck, parityCheck, pickerTakes, rulesHash, frozenRecord, cellStats, verdicts, adoption, reportText, OUT_DIR, SIDES, MARKETS } from '../tools/backtest.mjs';
import { meetsLine } from '../src/readings.js';

let slice = null;
const getSlice = () => (slice ??= run({ places: ['denver', 'london'], every: 26 }));

test('backtest: the rules file (with addendum 1) still has the hash frozen in the first line of summary-v2.json', () => {
  const rules = frozenRecord();
  assert.equal(rulesHash(), rules.sha256);
  assert.match(rules.frozenAtUtc, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  // The first run's record is kept: its hash is listed as earlier and its summary still carries it.
  const firstLine = fs.readFileSync(`${OUT_DIR}summary.json`, 'utf8').split('\n')[0];
  assert.equal(JSON.parse(`${firstLine.replace(/,\s*$/, '')}}`).rules.sha256, rules.earlier[0].sha256);
});

test('backtest: the slice prices daily and hourly contracts, velocity markets included', () => {
  const { rows, counts } = getSlice();
  assert.ok(rows.n > 2000, `${rows.n} windows`);
  const seen = new Set();
  for (let w = 0; w < rows.n; w++) seen.add(`${MARKETS[rows.market[w]].id}|${rows.kind[w]}`);
  for (const key of ['HEAT|0', 'RAIN-RUN|1', 'COLD-DROP|2', 'RAIN|3', 'PRESSURE-3H|4', 'TEMP-3H|0']) assert.ok(seen.has(key), key);
  assert.ok(counts.sidesOffered > counts.contracts, 'most contracts are offered on both sides');
  // Both methods price the same contracts, and the envelope is real: H-2.0 moves some prices and some picks.
  assert.ok(counts.byMethod[1].sidesOffered > counts.contracts);
  let moved = 0;
  let pickDiffers = 0;
  for (let i = 0; i < rows.n * 3; i++) {
    if (rows.yes2[i] !== rows.yes[i] || rows.no2[i] !== rows.no[i]) moved++;
    if (rows.pickB[i] !== rows.pick[i]) pickDiffers++;
  }
  assert.ok(moved > 1000 && pickDiffers > 1000, `${moved} prices moved, ${pickDiffers} picker chances differ`);
});

test('backtest check (i) and (ii): blanking the future changes nothing; a planted leak is caught', () => {
  const check = lookaheadChecks(getSlice(), { count: 24, leakMin: 12 });
  assert.equal(check.contracts, 24);
  assert.equal(check.changedByBlanking, 0, 'no price, line or picker chance may change when the future is blanked');
  assert.equal(check.storedMismatch, 0, 'the row list holds what the pricing returns');
  assert.ok(check.passI);
  assert.ok(check.leakFlagged >= 12, `the leaky cut was flagged on ${check.leakFlagged} of 24`);
  assert.ok(check.passII);
  // The job's literal plant sits in days the venue never reads, so it changes nothing (rules, 9 (ii-b)).
  assert.equal(check.literalPlantChanged, 0);
});

test('backtest check (iii): shuffled control is near zero for the picker and fails for a buyer who reads the outcome', () => {
  const result = getSlice();
  const honest = shuffledControl(result, { shuffles: 400, cells: 10 });
  assert.equal(honest.cells.length, 10);
  assert.ok(honest.pass, `largest difference ${honest.largestAbsPoints.toFixed(2)} points`);
  // Addendum 1: each picker against each method.
  const all = shuffledControls(result, { shuffles: 400, cells: 10 });
  assert.deepEqual(all.runs.map((r) => `${r.buyer} ${r.method}`), ['picker H-1.0', 'pickerB H-1.0', 'picker H-2.0', 'pickerB H-2.0']);
  assert.ok(all.pass, all.runs.map((r) => r.largestAbsPoints.toFixed(2)).join(' '));
  // Picker A's chance is one end of the H-2.0 envelope, so it never takes an H-2.0 price (addendum 1a).
  assert.deepEqual(all.runs.map((r) => r.cells.length > 0), [true, true, false, true]);
  const cheat = shuffledControl(result, {
    shuffles: 20, cells: 10,
    taker: (rows, w, slot, side, value) => meetsLine(MARKETS[rows.market[w]], value, rows.line[w * 3 + slot]) === (SIDES[side] === 'yes'),
  });
  assert.equal(cheat.pass, false);
  assert.ok(cheat.largestAbsPoints > 10, `a buyer who reads the outcome shows ${cheat.largestAbsPoints.toFixed(1)} points`);
});

test('backtest check (iv): money recomputed from the row list equals the cell totals, and a one-cent error is caught', () => {
  const result = getSlice();
  const check = moneyCheck(result);
  assert.ok(check.cellYearsCompared > 500);
  assert.equal(check.different, 0);
  assert.ok(check.pass);
  const at = result.totals.findIndex((v, i) => i % 4 === 2 && v > 0);
  result.totals[at] += 1;
  assert.equal(moneyCheck(result).pass, false);
  result.totals[at] -= 1;
  assert.ok(moneyCheck(result).pass);
});

test('backtest check (v): prices and lines equal a real Venue quote with no forecast', () => {
  const check = parityCheck(getSlice(), { count: 8 });
  assert.equal(check.contracts, 8);
  assert.equal(check.different, 0);
});

test('backtest: the picker takes only when its chance is strictly above price plus fee', () => {
  assert.equal(pickerTakes(1010, 100, 'yes'), false); // 0.1010 against 0.100 x 1.01
  assert.equal(pickerTakes(1011, 100, 'yes'), true);
  assert.equal(pickerTakes(8990, 100, 'no'), false); // NO chance 0.1010
  assert.equal(pickerTakes(8989, 100, 'no'), true);
  assert.equal(pickerTakes(-1, 100, 'yes'), false); // no picker chance
  assert.equal(pickerTakes(9000, 0, 'yes'), false); // side not offered
});

test('backtest: words and verdicts follow the frozen rules', () => {
  const cells = cellStats(getSlice());
  for (const c of cells) {
    if (c.taken < 100) assert.equal(c.word, 'too few');
    else if (c.interval && c.interval[0] > 1) assert.equal(c.word, 'house lost');
    else if (c.interval && c.interval[1] < 1) assert.equal(c.word, 'house kept a margin');
    else assert.equal(c.word, 'cannot tell');
    if (c.buyer === 'everyone') assert.equal(c.taken, c.offered);
  }
  for (const [method, picker] of [['H-1.0', 'picker'], ['H-2.0', 'pickerB']]) {
    const list = verdicts(cells, { method, picker });
    assert.equal(list.length, 21);
    for (const v of list) {
      const four = cells.filter((c) => c.key.startsWith(`MP|${v.market}|`) && c.method === method && (c.buyer === 'everyone' || c.buyer === picker));
      const bad = four.some((c) => c.word === 'house lost' || (c.word === 'cannot tell' && !(c.lossRatio < 1)));
      assert.equal(v.verdict === 'does not hold', bad, v.market);
      if (v.verdict === 'holds') assert.ok(four.length === 4 && four.every((c) => c.word !== 'too few'));
    }
  }
});

test('backtest: the adoption rule needs both parts, and strictly fewer losses against Picker B', () => {
  const cell = (market, side, buyer, method, word) => ({ key: `MP|${market}|ab|${side}|${buyer}${method === 'H-2.0' ? '|H2' : ''}`, name: market, side, buyer, method, word });
  const base = [
    cell('HEAT', 'yes', 'everyone', 'H-1.0', 'house kept a margin'), cell('COLD', 'no', 'everyone', 'H-1.0', 'house lost'),
    cell('HEAT', 'yes', 'pickerB', 'H-1.0', 'house lost'), cell('COLD', 'no', 'pickerB', 'H-1.0', 'house lost'),
  ];
  const h2 = (everyoneHeat, everyoneCold, bHeat, bCold) => [
    cell('HEAT', 'yes', 'everyone', 'H-2.0', everyoneHeat), cell('COLD', 'no', 'everyone', 'H-2.0', everyoneCold),
    cell('HEAT', 'yes', 'pickerB', 'H-2.0', bHeat), cell('COLD', 'no', 'pickerB', 'H-2.0', bCold),
  ];
  assert.equal(adoption([...base, ...h2('house kept a margin', 'cannot tell', 'house lost', 'cannot tell')]).adopt, true);
  // the same number of losses against Picker B is not fewer
  assert.equal(adoption([...base, ...h2('house kept a margin', 'cannot tell', 'house lost', 'house lost')]).adopt, false);
  // one loss against Everyone fails part 1 whatever Picker B does
  assert.equal(adoption([...base, ...h2('house kept a margin', 'house lost', 'cannot tell', 'cannot tell')]).adopt, false);
  // fewer "kept a margin" cells against Everyone than H-1.0 fails part 1
  assert.equal(adoption([...base, ...h2('cannot tell', 'cannot tell', 'cannot tell', 'cannot tell')]).adopt, false);
  // Picker A cells play no part
  assert.equal(adoption([...base, ...h2('house kept a margin', 'cannot tell', 'house lost', 'cannot tell'), cell('HEAT', 'yes', 'picker', 'H-2.0', 'house lost')]).adopt, true);
});

test('backtest: the slice report shows both methods side by side and the rule verdict from the cells', () => {
  const result = getSlice();
  const cells = cellStats(result);
  const rule = adoption(cells);
  const text = reportText({
    cells, counts: result.counts, adoption: rule, startedAtUtc: 'start', finishedAtUtc: 'end', firstRun: null,
    rules: { sha256: 'x', frozenAtUtc: 'y' },
    checks: { lookahead: lookaheadChecks(result, { count: 4, leakMin: 1 }), shuffled: shuffledControls(result, { shuffles: 2, cells: 3 }), money: moneyCheck(result), parity: { contracts: 0, different: 0, method: 0 } },
    verdicts: { h1: verdicts(cells, { method: 'H-1.0', picker: 'pickerB' }), h2: verdicts(cells, { method: 'H-2.0', picker: 'pickerB' }), h1PickerA: verdicts(cells), h2PickerA: verdicts(cells, { method: 'H-2.0' }) },
  });
  assert.ok(text.includes(rule.adopt ? 'Adoption rule: PASSED' : 'Adoption rule: FAILED'));
  const row = text.split('\n').find((line) => line.startsWith('| HEAT | YES | Picker B |'));
  const h1 = cells.find((c) => c.key === 'MP|HEAT|ab|yes|pickerB');
  const h2 = cells.find((c) => c.key === 'MP|HEAT|ab|yes|pickerB|H2');
  assert.ok(row.includes(` ${h1.taken.toLocaleString('en-US')} |`) && row.includes(` ${h2.taken.toLocaleString('en-US')} |`), row);
  assert.ok(text.includes('SIMULATED'));
});
