// "Your limits": how much house cover this account holds against what it may hold (API.md version 4.3).
import { h, placeName } from './lib.js';
import { TIPS, cleanMoney } from './words.js';
import { tipped } from './tip.js';

// limits: the account's `takerLimits` { total: { used, limit }, nearDated: [{ place, used, limit }] }; meta: for place
// names and the number of days (meta.takerLimits.nearDatedDays). -> a <section>, or null when the server sent none.
export function limitsBlock({ limits, meta }) {
  if (!limits?.total) return null;
  const used = (x) => `used ${cleanMoney(x.used)} of ${cleanMoney(x.limit)}`;
  const days = meta?.takerLimits?.nearDatedDays;
  const within = Number.isFinite(days) ? `within ${days} day${days === 1 ? '' : 's'}` : 'soon';
  const lines = [`House cover in all: ${used(limits.total)}`,
    ...(limits.nearDated ?? []).map((r) => `Starting ${within} at ${placeName(meta, r.place)}: ${used(r)}`)];
  return h('section', { class: 'limits', 'aria-label': 'Your limits' },
    h('h2', {}, tipped('Your limits', TIPS.houseLimit)),
    h('ul', { class: 'limit-lines' }, lines.map((t) => h('li', {}, t))));
}
