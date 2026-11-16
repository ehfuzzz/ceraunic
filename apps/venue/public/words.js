// The ticket and the quotes in plain words: the rule of a reading as a sentence, the trigger level check, what the
// taker pays, and the tip texts. No DOM here, so the tests can hold these against the values the ticket sends.
import { mode, money, cents, pct, perUnit, dateRange, ruleOf, levelWords } from './lib.js';

export { ruleOf, levelWords };

// The reading's sentence with "the line" said as the trigger level (for headers and for a rule ruleOf cannot read).
export const ruleText = (plain) => String(plain ?? '').replace(/\bthe line\b/g, 'the trigger level');

const num = (x) => String(x);
const withUnit = (x, unit) => `${num(x)}${unit ? ` ${unit}` : ''}`;
// The comparison word in the ticket sentence, by the side the taker picks.
export const cmpWord = (op, side) => (op === '<=' ? (side === 'no' ? 'over' : 'at most') : (side === 'no' ? 'under' : 'at least'));
// The price per 1 of payout the taker would pay for a side, from an indicative price (bid and ask are for YES).
export function takerPrice(price, side) {
  if (!price) return null;
  if (side === 'no') return price.bid == null ? null : Math.round((1 - price.bid) * 1e6) / 1e6;
  return price.ask ?? null;
}
// The model chance that the side pays.
export function sideChance(price, side) {
  if (!price || price.chance == null) return null;
  return side === 'no' ? 1 - price.chance : price.chance;
}

// Money for a sentence: whole units from 100 up ("about $230"), cents below.
export const roundMoney = (x) => (Number.isFinite(x) && Math.abs(x) >= 100 ? money(Math.round(x)).replace(/\.00(?=\D|$)/, '') : money(x));
export const cleanMoney = (x) => money(x).replace(/\.00(?=\D|$)/, '');

// "How often": a chance as "about 1 year in 5" or "about 4 years in 10".
export function oftenText(p) {
  if (p == null || !Number.isFinite(p)) return '';
  if (p < 0.005) return 'almost never';
  if (p >= 0.95) return 'almost every year';
  if (p < 0.34) return `about 1 year in ${Math.round(1 / p)}`;
  return `about ${Math.round(p * 10)} years in 10`;
}

// When, for a sentence, from a Window object.
export function whenWords(w) {
  if (!w) return '';
  if (w.kind === 'hours' || w.hours != null) return w.label ? `over ${w.label}` : '';
  const s = w.start ? String(w.start).slice(0, 10) : '', e = w.end ? String(w.end).slice(0, 10) : '';
  if (s && (!e || e === s)) return `on ${dateRange(s)}`;
  if (s && e) return `from ${dateRange(s, e).replace(' – ', ' to ')}`;
  return w.label ? `in ${w.label}` : '';
}

// The trigger level as typed, checked against the grid. Throws a plain Error when it is not allowed.
export function checkLevel(text, grid, unit = '') {
  const v = Number(text);
  if (String(text ?? '').trim() === '' || !Number.isFinite(v)) throw new Error('Enter a trigger level first.');
  if (grid) {
    const u = grid.unit ?? unit;
    if (v < grid.min || v > grid.max) throw new Error(`The trigger level for this place runs from ${grid.min} to ${grid.max} ${u}.`.replace(/ \.$/, '.'));
    const k = (v - grid.min) / grid.step;
    if (Math.abs(k - Math.round(k)) > 1e-6) throw new Error(`The trigger level goes up in steps of ${grid.step} ${u}, starting at ${grid.min}.`.replace(/ ,/, ','));
  }
  return v;
}

// The whole contract in one plain sentence, from exactly what the ticket sends.
// leg: { line, side, size }; price: the indicative price (or null); reading, placeName, window: for the words.
// -> { perDollar, cost, share, chance, sentence }
export function ticketSummary({ reading, price, placeName = '', window = null, unit = '', leg }) {
  const { line, side, size } = leg;
  const perDollar = takerPrice(price, side);
  const cost = perDollar == null || !(size > 0) ? null : perDollar * size;
  const share = perDollar == null ? null : Math.round(perDollar * 100);
  const rule = ruleOf(reading?.plain);
  const where = [placeName ? `at ${placeName}` : '', whenWords(window ?? price?.window)].filter(Boolean).join(' ');
  const pays = size > 0 ? `you get ${cleanMoney(size)}` : 'you get the payout';
  const what = rule
    ? `If ${where ? `${rule.subject.replace(/\s+(?:over|in|during)\s+your dates\b/, '')} ${where}` : rule.subject} is ${levelWords(rule.op, side, line, unit)}, ${pays}.`
    : `If ${side === 'no' ? 'this does not happen' : 'this happens'}${where ? ` ${where}` : ''} (${ruleText(reading?.plain).replace(/\.$/, '')}, trigger level ${withUnit(line, unit)}), ${pays}.`;
  const first = cost == null ? 'You pay the price a maker quotes.' : `You pay about ${roundMoney(cost)} now.`;
  return { perDollar, cost, share, chance: sideChance(price, side), sentence: `${first} ${what} Otherwise you get nothing.` };
}

// What a quote row shows in money. size: the payout asked for (0 on a closing panel means the position's size is passed).
// -> { fill, fee, total (before the fee), net (what the taker pays, or gets when closing) }
export const isBundleQuote = (q) => q.side == null || (q.legs?.length ?? 0) > 1;
export function quoteMoney(q, size, closing = false) {
  const bundle = isBundleQuote(q);
  const fill = bundle || closing ? size : Math.min(size, q.maxSize ?? size);
  const fee = bundle ? q.fee ?? 0 : (q.fee ?? 0) * (size ? fill / size : 1); // a single fee is quoted on the asked size
  const total = bundle ? q.total ?? 0 : q.price * fill;
  return { fill, fee, total, net: closing ? total - fee : total + fee };
}

// The run time of a forecast as a short UTC date and hour: "12 Nov 2026 00:00 UTC". '' when it cannot be read.
export function runText(runTime) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})/.exec(String(runTime ?? ''));
  return m ? `${dateRange(m[1])} ${m[2]}:00 UTC` : '';
}
// How a forecast price was made, one sentence, from the price's `forecast` object. '' when the price has none
// (an older price may carry `forecast: true`, which says nothing more). A null coverage leaves its clause out.
export function forecastText(f) {
  if (!f || typeof f !== 'object') return '';
  const names = (f.sourceNames?.length ? f.sourceNames : f.sources ?? []).filter(Boolean).join(', ');
  const run = runText(f.runTime);
  const cover = Number.isFinite(f.coverage) ? `covering ${Math.round(f.coverage * 100)}% of the window` : '';
  return `Priced from the weather forecast${names ? ` (${names})` : ''}${[run ? `run ${run}` : '', cover].filter(Boolean).map((x) => `, ${x}`).join('')}.`;
}
// While a place's forecast loads (measured 2026-11-13: 15 to 35 s for a new place), and once the screen gives up
// asking (FORECAST_WAIT_MS after the first "loading" answer).
export const FORECAST_LOADING_TEXT = 'Getting the latest weather forecast for this place. This usually takes under a minute.';
export const FORECAST_LATER_TEXT = 'No price right now: the weather forecast for this place is not available. Try again in a few minutes.';
export const FORECAST_WAIT_MS = 180000;
// Whether a price can be asked for, and if not what the ticket says. null: it can. Otherwise { text, forecast,
// loading }: forecast is true when the reason is that no forecast is available (the text then shows where the price
// would); loading is true while the forecast is being fetched (the screen asks again after `retryAfter` seconds).
export function priceGate(r, closedText) {
  if (!r) return null;
  if (r.status && r.status !== 'open') return { text: closedText, forecast: false };
  if (r.forecastMissing && r.forecastLoading) return { text: FORECAST_LOADING_TEXT, forecast: true, loading: true, retryAfter: Math.max(2, Math.min(30, Number(r.retryAfter) || 5)) };
  if (r.forecastMissing) return { text: r.tierReason || FORECAST_LATER_TEXT, forecast: true };
  if (r.bid == null && r.ask == null) return { text: `This contract cannot be filled. ${r.tierReason ?? ''}`.trim(), forecast: false };
  return null;
}

export const perDollarText = (p) => `${cents(p)} ${perUnit()}`;
export const chanceText = (p) => pct(p);

// One unit of payout in words: $1 on the replay, 1 test token on the testnet (read when a tip is drawn).
const ONE = () => (mode.live ? `1 ${mode.token}` : '$1');
// Every tip on the screens this file serves, one or two short sentences each.
export const TIPS = {
  trigger: 'The weather level that decides the payout. After your dates end, the reading for your place is compared with it.',
  levels: 'How often the model expects each level to be reached, from past weather at this place on the same dates. A guide, not a promise.',
  payout: 'What you are paid if the weather you picked happens. If it does not, you get nothing.',
  cost: 'The payout times the house’s guide price right now, before the fee. Firm prices come as quotes and may differ.',
  chance: 'The house model’s estimate of how likely your choice is to pay. A guide, not a promise.',
  advanced: 'Leave a request waiting at your own price, or add a partner code.',
  rest: 'Your request waits at the most you will pay. Nothing is taken until another user asks for the other side at a price that meets yours.',
  partner: 'A code from whoever sent you here. They get a share of the fee. It does not change your price.',
  legs: 'Ask for several contracts in one request. Makers answer with one total for all of them, and you take all or none.',
  strip: 'The same contract over four or more date ranges in a row, such as four seasons. The house takes a smaller margin on a strip.',
  fee: 'A small charge on each trade. On a purchase it is added to what you pay; on an early close it comes off what you get.',
  tier: 'How well tested the house price is. A: its method passed a test on past years. B: not tested this way yet, so the house adds a margin and sells less. C: cannot be sold.',
  method: 'How the house worked out the chance: from past daily weather, past hourly weather, or a forecast.',
  validFor: 'How long this price stays firm. Accept it before the timer ends; after that, ask again for a fresh price.',
  gridCell: 'Weather records come in squares about 50 km wide. Your place is priced and paid on the record of the square it falls in.',
  forecastPrice: 'Close to the date the house uses the newest forecast instead of past years. The forecast model here is new and fitted on a few weeks of data.',
  housePartial: 'The house only covers part of this size. The vault limits how much it sells on one contract, and each account has a limit on house cover (see Your limits on the Positions page).',
  houseLimit: 'The house vault limits how much cover one account can hold, so one buyer cannot drain it. Other makers are not limited by this.',
  get housePrice() { return `How the house built this price, per ${ONE()} of payout: the fair chance, plus each margin it adds.`; },
  get youPay() { return `What you pay for the payout you asked for, fee included. The small figure is the price per ${ONE()} of payout.`; },
  get youGet() { return `What you get for closing now, after the fee. The small figure is the price per ${ONE()} of payout.`; },
};
// The parts of a house price, by name. A part the server adds later has no tip until it is named here.
// The forecast part of a price made from the weather forecast (method G-1.0), named "Forecast doubt" by the server.
export const FORECAST_DOUBT_TIP = 'Extra margin because forecasts can be wrong.';
export const PART_TIPS = {
  get fair() { return `The model’s chance that your side pays, as a price per ${ONE()} of payout. No margin in it.`; },
  base: 'The house’s standard margin, on every price.',
  sample: 'Extra margin when there are few past years to learn from, because the chance is less certain.',
  lead: 'A small margin that grows with the time until your dates start, up to a limit.',
  size: 'Extra margin for a larger payout, measured against the house’s limit for one contract.',
  inventory: 'Moves the price up or down so the vault does not sell too much of one side.',
  tier: 'Extra margin on a market whose price has not yet passed the house’s test on past years.',
  forecast: 'Extra margin when two forecasts disagree, or when only one forecast priced it.',
  selection: 'The house checks a second, broader estimate of the chance and prices from the less favourable of the two. This is the gap.',
};
