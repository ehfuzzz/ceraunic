// A small "i" button that explains a word or a field. tip(text) -> <span class="tip">; tipped(label, text) -> children for h().
//
// One bubble is open at a time. It opens on hover, on keyboard focus and on a click or tap; a click or tap pins it, so the
// mouse can leave. It closes on Escape, on blur, on a click or tap outside, and when another tip opens.
// The bubble is position: fixed and placed from the button's box when it opens, so a scrolling or clipping parent does not
// cut it off. Its position is set through element.style (script), which the page's content policy allows; no style attribute
// is ever written into the page.
import { h } from './lib.js';

const EDGE = 8; // the least space between the bubble and the window edge
const GAP = 8; // between the button and the bubble
const LEAVE_MS = 120; // a pause before a mouse that left the button closes the bubble, so it can cross the gap

let count = 0;
let current = null; // the open tip: { root, btn, pop, pinned, timer }
let wired = false;

function place({ btn, pop }) {
  const width = document.documentElement.clientWidth || window.innerWidth;
  const height = window.innerHeight || document.documentElement.clientHeight;
  pop.style.left = '0px'; // measure at a known corner
  pop.style.top = '0px';
  const a = btn.getBoundingClientRect();
  const p = pop.getBoundingClientRect();
  // Centred on the button, then pushed back inside the window on either side.
  const left = Math.min(Math.max(a.left + a.width / 2 - p.width / 2, EDGE), Math.max(EDGE, width - p.width - EDGE));
  // Below the button; above it when there is no room below and there is room above.
  let top = a.bottom + GAP;
  if (top + p.height > height - EDGE && a.top - GAP - p.height >= EDGE) top = a.top - GAP - p.height;
  top = Math.min(Math.max(top, EDGE), Math.max(EDGE, height - p.height - EDGE));
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

function hide(t) {
  clearTimeout(t.timer);
  t.pinned = false;
  t.pop.hidden = true;
  t.btn.setAttribute('aria-expanded', 'false');
  if (current === t) current = null;
}

function show(t) {
  clearTimeout(t.timer);
  if (current && current !== t) hide(current);
  current = t;
  t.pop.hidden = false;
  t.btn.setAttribute('aria-expanded', 'true');
  place(t);
  wire();
}

// Listeners that belong to the page, not to one tip. Added once, the first time a bubble opens.
function wire() {
  if (wired) return;
  wired = true;
  document.addEventListener('pointerdown', (e) => { if (current && !current.root.contains(e.target)) hide(current); }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !current) return;
    e.stopPropagation(); // the first Escape closes the bubble, not the dialog or menu it sits in
    hide(current);
  }, true);
  const follow = () => {
    if (!current) return;
    if (current.btn.isConnected === false) hide(current); // the field was drawn again
    else place(current);
  };
  window.addEventListener('resize', follow);
  window.addEventListener('scroll', follow, true);
}

// text: a string or a DOM node. label: what a screen reader calls the button.
export function tip(text, { label = 'What is this?' } = {}) {
  const id = `tip-${++count}`;
  const btn = h('button', { type: 'button', class: 'tip-btn', 'aria-label': label, 'aria-expanded': 'false', 'aria-controls': id, 'aria-describedby': id }, 'i');
  const pop = h('span', { class: 'tip-pop', role: 'tooltip', id, hidden: true }, text);
  const root = h('span', { class: 'tip' }, btn, pop);
  const t = { root, btn, pop, pinned: false, timer: 0 };

  // A click pins the bubble open (or closes it when it was pinned). It never submits a form or reaches a label's input.
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (current === t && t.pinned) { hide(t); return; }
    show(t);
    t.pinned = true;
  });
  btn.addEventListener('focus', () => { if (current !== t) show(t); });
  btn.addEventListener('blur', () => hide(t));
  root.addEventListener('mouseenter', () => { clearTimeout(t.timer); if (current !== t) show(t); });
  root.addEventListener('mouseleave', () => { clearTimeout(t.timer); if (!t.pinned) t.timer = setTimeout(() => { if (!t.pinned) hide(t); }, LEAVE_MS); });
  // A click or press on the text of the bubble inside a label must not toggle or focus the label's input, and must not
  // pull focus off the button (which would close it). Links in a node-valued tip keep working.
  pop.addEventListener('click', (e) => { if (!e.target.closest?.('a')) { e.preventDefault(); e.stopPropagation(); } });
  pop.addEventListener('mousedown', (e) => { if (!e.target.closest?.('a')) e.preventDefault(); });
  return root;
}

// A label with its tip, as children for h(): h('span', {}, ...tipped('Line', 'The level the weather has to pass.')).
export const tipped = (labelText, tipText) => [labelText, ' ', tip(tipText)];
