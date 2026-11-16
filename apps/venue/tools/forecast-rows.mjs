// Shared by tools/fit-forecast.mjs and tools/eval-forecast.mjs: the grid of test contracts, and the full-history
// run files in the scratch folder. Not used by the server.
import { fileURLToPath } from 'node:url';
import { getReading, windowStat, meetsLine } from '../src/readings.js';
import { buildSample, cutTable, pickLines, idxOf } from '../src/pricing.js';
import { addDays } from '../src/util.js';
import { dayIndex, MAX_LEAD_DAYS } from '../src/forecast.js';

export const SCRATCH = process.env.VENUE_FORECAST_SCRATCH ?? '/private/tmp/claude-501/-Users-ehfuzzz-Desktop/a0eb69f6-70f8-45a7-9e53-5878bfff568f/scratchpad/venue-forecast';
export const FULL_RUNS_DIR = `${SCRATCH}/runs/`;
export const OUT_DIR = fileURLToPath(new URL('../data/forecast/', import.meta.url));
export const LAPGOV = `${process.env.HOME}/Desktop/hl-mm/.planning/workers/overnight-2026-11-03/lapgov.sh`;

export const READING_IDS = ['HEAT', 'COLD', 'RAIN'];
export const WINDOW_DAYS = [1, 3, 7];
export const LEADS = [1, 2, 3, 5, 7, 10];
export const TARGETS = [5, 15, 40]; // percent; a line's target is the band its past-weather chance falls in
const targetOf = (chance) => (chance < 0.1 ? 5 : chance < 0.25 ? 15 : 40);

const EPOCH = '2000-01-01';
export const dateOfDay = (day) => addDays(EPOCH, day);

// Every test window of one place between two dates (window fully inside them), with its lines and outcome.
// Windows of 1, 3 and 7 days; a 3- or 7-day window starts where the day index (days since 2000-01-01) is a multiple
// of its length, so windows of one length never overlap (the A13 rule).
// Lines: the venue's own pickLines (near 5%, 15%, 40%) on the past-weather sample cut MAX_LEAD_DAYS before the
// window starts, so a line uses only weather dated before every sale date it is tested on.
// Outcome: the venue's settlement statistic on the full table. A void window (over 10% missing) is left out.
// yields { readingId, start, startDay, days, lines: [{ line, target, hit }] }
export function* testWindows(table, firstDate, lastDate) {
  const first = dayIndex(firstDate);
  const last = dayIndex(lastDate);
  for (const days of WINDOW_DAYS) {
    for (let startDay = first; startDay + days - 1 <= last; startDay++) {
      if (startDay % days !== 0) continue;
      const start = dateOfDay(startDay);
      for (const readingId of READING_IDS) {
        const reading = getReading(readingId);
        const value = windowStat(table, reading, idxOf(table, start), days);
        if (value === null) continue;
        const sample = buildSample(cutTable(table, addDays(start, -MAX_LEAD_DAYS)), reading, { start, days });
        const lines = pickLines(sample, reading).map(({ line, chance }) => ({ line, target: targetOf(chance), hit: meetsLine(reading, value, line) ? 1 : 0 }));
        if (lines.length) yield { readingId, start, startDay, days, lines };
      }
    }
  }
}

// A growable list of numbers.
export class Column {
  constructor(size = 1 << 16) {
    this.data = new Float64Array(size);
    this.length = 0;
  }

  push(...values) {
    if (this.length + values.length > this.data.length) {
      const next = new Float64Array(Math.max(this.data.length * 2, this.length + values.length));
      next.set(this.data.subarray(0, this.length));
      this.data = next;
    }
    for (const v of values) this.data[this.length++] = v;
  }
}

export const memoryMb = () => Math.round(process.memoryUsage.rss() / 1048576);
