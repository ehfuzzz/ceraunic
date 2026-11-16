// Settlement. A contract settles on the first clock day after its window ends (for an hour window: after its last
// hour, which is the first clock day after the date of that hour).
//
// Rules
// - The window statistic is computed by the same function the price used (readings.windowStat), on the place's
//   table cut at the clock, so only weather dated before the simulated date is ever read.
// - Void if more than 10% of the window's values are missing. On a void every side gets back exactly what it paid:
//   the taker its price and fee, the maker its lock.
// - Winner takes the full payout: the escrowed price plus the rest from whoever stood behind it. For a house
//   position that is the vault; for a maker position the maker's collateral, then the default fund, then the vault;
//   for a matched pair the other side's escrow. A loser's escrow goes to whoever stood behind the position.

import { windowStat, meetsLine } from './readings.js';
import { cutTable, idxOf } from './pricing.js';
import { cutHourly, hourIdx, hourlyStat } from './hourly.js';
import { hourSpan } from './catalogue.js';
import { toDollars, fmt } from './util.js';

// -> { void: true } or { void: false, value, hit }
// `hourly`: the contract settles on the place's hourly station table (`table` is then that table), over every hour
// of its window; void when more than 10% of those hours are missing, or the table is not there.
export function judge(contract, table, simDate, hourly = false) {
  let value = null;
  if (hourly) {
    if (table) {
      const cut = cutHourly(table, simDate);
      const span = hourSpan(contract.window);
      value = hourlyStat(cut, contract.reading.hourly, hourIdx(cut, span.start, span.startHour), span.hours);
    }
  } else if (table) {
    const cut = cutTable(table, simDate);
    value = windowStat(cut, contract.reading, idxOf(cut, contract.window.start), contract.window.days);
  }
  if (value === null) return { void: true };
  return { void: false, value, hit: meetsLine(contract.reading, value, contract.line) };
}

const wins = (position, outcome) => !outcome.void && (position.side === 'yes') === outcome.hit;

// Pay one position at settlement. Returns the cents the holder received.
function payPosition(venue, position, outcome) {
  const maker = position.maker === 'house' || position.maker === 'match' ? null : venue.makers.get(position.maker);
  const { escrow, size } = position;
  let received;
  if (outcome.void) {
    // Refund: price from escrow, fee back from the ledgers it was split across.
    venue.applyFee(position.feeSplit, position.partner, -1);
    received = escrow + position.fee;
  } else if (wins(position, outcome)) {
    if (maker) venue.payFromMaker(maker, size - escrow, position.key);
    else if (position.maker === 'house') venue.vault.cash -= size - escrow;
    received = size;
    venue.stats.payouts += size;
  } else {
    if (maker) maker.collateral += escrow;
    else if (position.maker === 'house') venue.vault.cash += escrow;
    received = 0;
  }
  venue.unbook(position);
  venue.credit(position.account, received);
  Object.assign(position, { escrow: 0, status: outcome.void ? 'void' : 'settled', payout: received, closedOn: venue.simDate });
  return received;
}

// Settle every contract whose window ended before the clock. -> { settled: [...], voided: [...] }
export function settleDue(venue) {
  const { catalogue, simDate } = venue;
  const settled = [];
  const voided = [];
  const stillOpen = [];
  const jobs = []; // { contract, outcome, positions, paid }
  for (const contract of venue.unsettled) {
    // Live mode: a window that has ended waits until its values are published (venue.settleReady).
    if (contract.window.end >= simDate || !venue.settleReady(contract)) {
      stillOpen.push(contract);
      continue;
    }
    const hourly = catalogue.usesHourly(contract.reading, contract.window);
    const outcome = judge(contract, hourly ? catalogue.hourly.get(contract.placeId) : catalogue.tables.get(contract.placeId), simDate, hourly);
    contract.result = { ...outcome, settledOn: simDate };
    jobs.push({ contract, outcome, positions: contract.positions.filter((p) => p.status === 'open'), paid: 0 });
  }
  venue.unsettled = stillOpen;

  // Losing and void positions first, across every contract due today, so a maker has been handed the escrows it won
  // before it is asked to pay the positions it lost.
  for (const winnersTurn of [false, true]) {
    for (const job of jobs) {
      for (const position of job.positions) {
        if (wins(position, job.outcome) !== winnersTurn) continue;
        const received = payPosition(venue, position, job.outcome);
        job.paid += received;
        const text = job.outcome.void
          ? `Position ${position.id} on ${job.contract.key} was void: ${position.account} got back the ${fmt(received)} it paid.`
          : `Position ${position.id} (${position.side.toUpperCase()} ${job.contract.key}) settled: ${position.account} ${received > 0 ? `won ${fmt(received)}` : 'lost and was paid nothing'}.`;
        venue.event(job.outcome.void ? 'void' : 'settle', text, { account: position.account, contractKey: job.contract.key, positionId: position.id, received: toDollars(received) });
      }
    }
  }

  for (const { contract, outcome, positions, paid } of jobs) {
    const unit = contract.reading.unit;
    if (outcome.void) {
      voided.push({ contractKey: contract.key, refunded: toDollars(paid) });
      if (positions.length) venue.event('void', `${contract.key} is void: more than 10% of its weather values are missing. Everyone got back what they paid.`, { contractKey: contract.key, refunded: toDollars(paid) });
    } else {
      settled.push({ contractKey: contract.key, hit: outcome.hit, value: outcome.value, paid: toDollars(paid) });
      if (positions.length) venue.event('settle', `${contract.key} settled ${outcome.hit ? 'YES' : 'NO'}: the reading was ${outcome.value} ${unit} against a line of ${contract.line} ${unit}. Holders were paid ${fmt(paid)}.`, { contractKey: contract.key, hit: outcome.hit, value: outcome.value, paid: toDollars(paid) });
    }
  }
  return { settled, voided };
}
