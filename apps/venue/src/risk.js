// GET /api/risk (API.md version 4, item 4): what a contract's weather did in the past, so a buyer can see the risk.
//
// No look-ahead: every number here comes from a table cut at the venue's date, so only weather dated before today
// is read. In live mode the newest days are not published yet (the source runs a few days behind); they are simply
// not in the table.
//
//   years        the same calendar window in every past year: { year, value, hit }
//   percentiles  of those yearly values (straight-line between neighbours)
//   byMonth      for each calendar month, the share of past windows of the same length that met the line, over
//                every start day in that month in every past year (every 3rd day for windows over 31 days, every
//                7th over 100). An hour window keeps its UTC start hour.
//   price        today's indicative ask and bid for YES (never firm)
//   replay       "if you had bought this side every past year at today's price": per year the cost (price plus
//                the 1% fee), the payout and the net, with totals that are the sums of the years

import { windowStat, meetsLine } from './readings.js';
import { FEE, cutTable } from './pricing.js';
import { HOUR_MS, cutHourly, hourlyStat } from './hourly.js';
import { hourSpan } from './catalogue.js';
import { dateToIdx } from '../../demo-cleared/engine.js';
import { toCents, toDollars, costOf, fail } from './util.js';

const DEFAULT_SIZE = 1000;
const MAX_SIZE_CENTS = 1000000000;
const round = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp + 0;

// The value at share p (0 to 1) of a sorted list.
function percentile(sorted, p) {
  if (!sorted.length) return null;
  const at = p * (sorted.length - 1);
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return round(sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo), 3);
}

// Chance by month: every start day of each month in every past year whose window had ended before the cut.
function byMonth(venue, contract) {
  const { reading, window, placeId, line } = contract;
  const hourly = venue.catalogue.usesHourly(reading, window);
  const table = hourly ? cutHourly(venue.catalogue.hourly.get(placeId), venue.simDate) : cutTable(venue.catalogue.tables.get(placeId), venue.simDate);
  const span = hourly ? hourSpan(window) : null;
  const length = hourly ? span.hours : window.days;
  const lengthDays = hourly ? Math.ceil(length / 24) : length;
  const step = lengthDays > 100 ? 7 : lengthDays > 31 ? 3 : 1;
  const firstYear = hourly ? new Date(table.startMs).getUTCFullYear() : Number(table.start.slice(0, 4));
  const lastYear = Number(venue.simDate.slice(0, 4));
  const indexOf = hourly
    ? (year, month, day) => Math.round((Date.UTC(year, month - 1, day, span.startHour) - table.startMs) / HOUR_MS)
    : (year, month, day) => dateToIdx(table, year, month, day);
  const statAt = hourly ? (start) => hourlyStat(table, reading.hourly, start, length) : (start) => windowStat(table, reading, start, length);
  const rows = [];
  for (let month = 1; month <= 12; month++) {
    let hits = 0;
    let samples = 0;
    for (let year = firstYear; year <= lastYear; year++) {
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      for (let day = 1; day <= daysInMonth; day += step) {
        const start = indexOf(year, month, day);
        if (start < 0 || start + length > table.n) continue;
        const value = statAt(start);
        if (value === null) continue;
        samples++;
        if (meetsLine(reading, value, line)) hits++;
      }
    }
    rows.push({ month, chance: samples ? round(hits / samples, 4) : 0, samples });
  }
  return rows;
}

export function riskOf(venue, query = {}) {
  const market = venue.market(query.market);
  const { reading } = market;
  if (!reading.fillable) fail('no_fill_tier', `${market.id} has no data source, so it has no past record.`);
  const { place, view, window } = venue.viewTarget(query);
  venue.viewCheck(reading, place, window);
  const refusal = venue.catalogue.refusal(reading, place.id, window);
  if (refusal) fail(refusal.code, refusal.message);
  const side = query.side === undefined || query.side === '' ? 'yes' : query.side;
  if (side !== 'yes' && side !== 'no') fail('bad_request', 'Side must be "yes" or "no".');
  const sizeCents = query.size === undefined || query.size === '' ? toCents(DEFAULT_SIZE) : toCents(Number(query.size));
  if (!Number.isFinite(sizeCents) || sizeCents < 100 || sizeCents > MAX_SIZE_CENTS) fail('bad_request', 'Size is the payout: at least 1 and at most 10,000,000.');

  const contract = venue.contractFor(market, place, venue.gridLine(reading, query.line), window);
  const years = venue.pastYears(contract);
  const sorted = years.map((y) => y.value).sort((a, b) => a - b);
  const quote = venue.contractPrice(contract, view);

  // The side's price per 1 of payout today: YES pays the ask, NO pays 1 - the bid.
  const priceMilli = quote.ask === null || quote.bid === null ? null : Math.round((side === 'yes' ? quote.ask : 1 - quote.bid) * 1000);
  const replayYears = priceMilli === null ? [] : years.map((y) => {
    const price = costOf(sizeCents, priceMilli);
    const cost = price + Math.round(price * FEE);
    const payout = (side === 'yes') === y.hit ? sizeCents : 0;
    return { year: y.year, cost, payout, net: payout - cost };
  });
  const pick = (better) => replayYears.reduce((best, y) => (best === null || better(y.net, best.net) ? y : best), null);
  const worst = pick((a, b) => a < b);
  const best = pick((a, b) => a > b);
  const sumOf = (key) => replayYears.reduce((total, y) => total + y[key], 0);

  return {
    market: market.id, place: view, window, line: contract.line, unit: reading.unit, side,
    years, hitYears: years.filter((y) => y.hit).length, totalYears: years.length,
    percentiles: { p5: percentile(sorted, 0.05), p25: percentile(sorted, 0.25), p50: percentile(sorted, 0.5), p75: percentile(sorted, 0.75), p95: percentile(sorted, 0.95) },
    byMonth: byMonth(venue, contract),
    price: { ask: quote.ask, bid: quote.bid },
    status: quote.status, method: quote.method,
    replay: {
      size: toDollars(sizeCents), price: priceMilli === null ? null : priceMilli / 1000, feeRate: FEE,
      years: replayYears.map((y) => ({ year: y.year, cost: toDollars(y.cost), payout: toDollars(y.payout), net: toDollars(y.net) })),
      totalCost: toDollars(sumOf('cost')), totalPayout: toDollars(sumOf('payout')),
      worstYear: worst ? { year: worst.year, net: toDollars(worst.net) } : null,
      bestYear: best ? { year: best.year, net: toDollars(best.net) } : null,
    },
  };
}
