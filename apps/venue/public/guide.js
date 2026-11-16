// First-visit guide for the public demo: a slim strip on the first visit (dismissible, remembered in localStorage)
// and a "Guide" button in the top line that opens the five steps in a small popover.
import { h } from './lib.js';

const KEY = 'venue.guide';
const STEPS = [
  ['Open a market', 'Pick Rain in the list. One market is one kind of weather; the ticket, the live quotes, the past years and your positions are on one screen.', '#/market/RAIN'],
  ['Fill in the ticket', 'Type Miami in Where, pick a week, then pick one of the suggested levels.', null],
  ['Request quotes, then accept one', 'Press Get test dollars at the top, then Request quotes. Press Accept on the best price: it shows in Positions at the bottom of the screen.', null],
  ['Look at the vault', 'Under More. The community vault stands behind the house quotes. One pool, one share price, every limit shown.', '#/vault'],
  ['Move time forward', 'In More press Move time forward with 1 month. Windows settle on real past weather. Then check Positions.', '#/positions'],
];

// Storage can be blocked (private mode, some embeds): then the strip shows on every visit and nothing breaks.
function dismissed() {
  try { return localStorage.getItem(KEY) === 'dismissed'; } catch { return false; }
}
function remember(value) {
  try { localStorage.setItem(KEY, value); } catch { /* not remembered */ }
}

export function mountGuide() {
  const open = document.getElementById('guide-open');
  const header = document.querySelector('.topbar');
  const pop = h('div', { class: 'guide-pop', id: 'guide-pop', popover: 'auto', role: 'dialog', 'aria-label': 'Try it in five steps' },
    h('h2', {}, 'Try it in five steps'),
    h('ol', {}, STEPS.map(([title, text, href]) => h('li', {}, h('b', {}, href ? h('a', { href, onclick: () => pop.hidePopover?.() }, title) : title), ' ', text))),
    h('p', { class: 'muted' }, 'Everything here is simulated, in your own browser. Nobody else sees your trades.'));
  document.body.append(pop);
  open.hidden = false;
  if (pop.showPopover) open.popoverTargetElement = pop; // the browser toggles it, and closes it on a click outside
  pop.addEventListener('beforetoggle', (e) => { // sit under the Guide button
    if (e.newState !== 'open') return;
    const r = open.getBoundingClientRect(), w = Math.min(440, innerWidth - 16);
    pop.style.top = `${Math.round(r.bottom + 8)}px`;
    pop.style.left = `${Math.max(8, Math.min(Math.round(r.left), innerWidth - w - 8))}px`;
  });

  let strip = null;
  const show = (on) => {
    if (on && !strip) {
      strip = h('p', { class: 'guide-strip' },
        h('span', {}, 'New here? ', h('b', {}, 'Try it in five steps'), ': open a market, fill in the ticket, request quotes and accept one, look at the vault, move time forward.'),
        h('button', { type: 'button', class: 'linkbtn', onclick: () => pop.showPopover?.() }, 'Show the steps'),
        h('button', { type: 'button', class: 'linkbtn', onclick: () => { remember('dismissed'); show(false); } }, 'Hide'));
      header.after(strip);
    }
    if (!on && strip) { strip.remove(); strip = null; }
  };
  show(!dismissed());
}
