// The "Where" field of the ticket. One text input: type a city and pick a suggestion, or type coordinates
// (40.71, -74.01, also 40.71N 74.01W, or with a space and no comma). The server resolves either to a grid cell
// (GET /api/places/resolve). Where the server has no such route (the replay server, the static demo) the old place
// picker stays: a search box over a list of the known places.
import { api, h, fill, features, placeLabel, rememberPlace, pointText } from './lib.js';
import { tip } from './tip.js';

let uid = 0;
const HERE_TIP = 'We use it once to pick the weather grid cell, rounded to about 1 km. It is not saved on our side.';
const INSTEAD = 'You can type a city or coordinates instead.';
// What the browser's position error becomes in plain words (1 denied, 2 unavailable, 3 timed out).
const HERE_ERRORS = {
  1: `Your browser did not allow it. ${INSTEAD}`,
  2: `Your browser could not find where you are. ${INSTEAD}`,
  3: 'Finding you took too long. Try again, or type a city or coordinates.',
};
const FIND_MS = 30000; // some browsers never answer when the permission prompt is dismissed; stop waiting after this
const round2 = (x) => Math.round(x * 100) / 100; // 2 decimals is about 1 km, finer than the 50 km grid cell needs
const NUM = '(-?\\d+(?:\\.\\d+)?)';
const COORDS = new RegExp(`^([NSns])?\\s*${NUM}\\s*°?\\s*([NSns])?\\s*(?:,|\\s)\\s*([EWew])?\\s*${NUM}\\s*°?\\s*([EWew])?$`);

// Text -> null (a name, not coordinates), { pending } (looks like the start of coordinates), { error } or { lat, lon }.
export function parseCoords(text) {
  const t = String(text ?? '').trim().replace(/[\u2212\u2013]/g, '-');
  if (!/\d/.test(t) || !/^[\sNSEWnsew°+\-.,\d]+$/.test(t)) return null;
  const m = COORDS.exec(t.replace(/^\+/, '').replace(/\s*,\s*\+/, ', '));
  if (!m) {
    const nums = t.match(/-?\d+(?:\.\d+)?/g) ?? [];
    return nums.length >= 2 && !/[,\s]$/.test(t) ? { error: 'Type latitude and longitude, like 40.71, -74.01.' } : { pending: true };
  }
  const [, nsA, latS, nsB, ewA, lonS, ewB] = m;
  const ns = (nsA ?? nsB ?? '').toUpperCase(), ew = (ewA ?? ewB ?? '').toUpperCase();
  if ((ns && Number(latS) < 0) || (ew && Number(lonS) < 0)) return { error: 'Use a minus sign or N, S, E, W, not both.' };
  const lat = Number(latS) * (ns === 'S' ? -1 : 1), lon = Number(lonS) * (ew === 'W' ? -1 : 1);
  if (!(lat >= -90 && lat <= 90)) return { error: 'Latitude must be between -90 and 90.' };
  if (!(lon >= -180 && lon <= 180)) return { error: 'Longitude must be between -180 and 180.' };
  return { lat, lon };
}

export const placeText = (p) => (!p ? '' : p.kind === 'point' ? (p.name && !/^c:/.test(p.name) ? p.name : pointText(p.lat, p.lon)) : [p.name, p.country].filter(Boolean).join(', '));

// The old picker: a search box over a select of places (forecast places first). pick(id) is called on a choice.
function placePicker(meta, pick) {
  const sel = h('select', { id: 'place-select', 'aria-label': 'Place' });
  const search = h('input', { type: 'search', placeholder: 'Search places', autocomplete: 'off', 'aria-label': 'Search places' });
  function refill() {
    const keep = sel.value, needle = search.value.trim().toLowerCase();
    const hit = (p) => !needle || p.id === keep || `${p.name} ${p.country} ${p.code}`.toLowerCase().includes(needle);
    const list = (meta.places ?? []).filter(hit);
    const group = (title, ps) => (ps.length ? h('optgroup', { label: title }, ps.map((p) => h('option', { value: p.id }, placeLabel(p)))) : null);
    sel.replaceChildren(...[group('Forecast prices available', list.filter((p) => p.forecast)), group('Past weather only', list.filter((p) => !p.forecast))].filter(Boolean));
    if (!list.length) sel.replaceChildren(h('option', { value: '' }, 'No place matches'));
    sel.value = keep;
  }
  search.addEventListener('input', refill);
  sel.addEventListener('change', () => { if (sel.value) pick(sel.value); });
  refill();
  return { sel, el: h('div', { class: 'picker' }, search, sel),
    set(id) { sel.value = id; if (sel.value !== id) { search.value = ''; refill(); sel.value = id; } } };
}

// where({ meta, onPick }) -> { el, set(place), place (getter), focusEl }. onPick(place) after a suggestion is chosen or
// coordinates are resolved. place: { id, kind, name, country?, lat, lon, cell?: { lat, lon, widthKm } }.
export function whereField({ meta, onPick, label = 'Where' }) {
  const n = ++uid;
  const feat = features(meta);
  const note = h('p', { class: 'where-note', id: `where-note-${n}`, 'aria-live': 'polite' });
  let place = null;
  const el = h('div', { class: 'where' });

  const drawNote = () => {
    if (!place) { note.textContent = ''; return; }
    if (!feat.resolve) {
      const p = (meta.places ?? []).find((x) => x.id === place.id);
      note.textContent = [p?.forecast ? 'Forecast prices' : 'Past weather only', p?.hourly ? 'hourly data' : null].filter(Boolean).join(', ');
      return;
    }
    const width = place.cell?.widthKm ?? 50;
    const what = place.kind === 'point' && place.cell ? `Cell centre ${place.cell.lat}, ${place.cell.lon}` : placeText(place);
    note.textContent = `${what}. Weather is read on a grid cell about ${width} km wide.`;
  };

  // ----- fallback: the old picker -----
  if (!feat.resolve) {
    const picker = placePicker(meta, (id) => { const p = (meta.places ?? []).find((x) => x.id === id); if (p) { place = p; drawNote(); onPick(p); } });
    fill(el, h('label', { class: 'field', for: 'place-select' }, h('span', {}, label)), picker.el, note);
    return { el, get place() { return place; }, set(p) { place = p; if (p) picker.set(p.id); drawNote(); }, focusEl: picker.sel };
  }

  // ----- version 4: one input, suggestions and coordinates -----
  const input = h('input', { type: 'text', id: `where-${n}`, class: 'where-input', autocomplete: 'off', spellcheck: 'false', placeholder: 'City, or 40.71, -74.01',
    role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': `where-list-${n}`, 'aria-describedby': `where-note-${n} where-msg-${n}` });
  const list = h('ul', { class: 'where-list', id: `where-list-${n}`, role: 'listbox', 'aria-label': 'Places', hidden: true });
  const msg = h('p', { class: 'msg where-msg', id: `where-msg-${n}`, 'aria-live': 'polite' });
  const here = h('button', { type: 'button', class: 'btn sm where-here', id: `where-here-${n}` }, 'Use my location');
  const hint = h('p', { class: 'where-hint' }, 'Used once, not saved.', ' ', tip(HERE_TIP, { label: 'What happens to my location?' }));
  fill(el, h('label', { class: 'field', for: `where-${n}` }, h('span', {}, label)), h('div', { class: 'where-box' }, input, list),
    h('div', { class: 'where-here-box' }, here, hint), msg, note);

  let items = [], active = -1, timer = 0, seq = 0;
  const say = (text, bad = false) => { msg.textContent = text; msg.className = bad ? 'msg msg-error where-msg' : 'msg where-msg'; };
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const mark = (i) => {
    active = i;
    [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) input.setAttribute('aria-activedescendant', `where-${n}-opt-${i}`); else input.removeAttribute('aria-activedescendant');
  };
  function choose(p) {
    place = p; rememberPlace(p);
    input.value = placeText(p);
    close(); say(''); drawNote();
    onPick(p);
  }
  function open(places) {
    items = places;
    fill(list, places.map((p, i) => h('li', { id: `where-${n}-opt-${i}`, role: 'option', 'aria-selected': 'false',
      onmousedown: (e) => { e.preventDefault(); choose(p); } }, placeText(p), p.forecast ? h('span', { class: 'where-tag' }, 'forecast prices') : null)));
    list.hidden = !places.length;
    input.setAttribute('aria-expanded', String(!!places.length));
    active = -1;
  }
  const lookup = async (q) => {
    const my = ++seq;
    try {
      const r = await api(`/places/resolve?q=${encodeURIComponent(q)}`);
      if (my !== seq) return null;
      return (Array.isArray(r) ? r : r.places ?? []).slice(0, 8);
    } catch (e) {
      if (my !== seq) return null;
      say(e.message, true);
      return null;
    }
  };

  async function onType() {
    clearTimeout(timer);
    const text = input.value.trim();
    seq++;
    if (!text) { close(); say(''); return; }
    const c = parseCoords(text);
    if (c?.error) { close(); say(c.error, true); return; }
    if (c?.pending) { close(); say('Keep typing: latitude, then longitude.'); return; }
    say('');
    timer = setTimeout(async () => {
      const found = await lookup(c ? `${c.lat},${c.lon}` : text);
      if (!found) return;
      if (c) { // coordinates are accepted as they are: the first answer is the cell they fall in
        if (found[0]) choose({ ...found[0], kind: 'point' }); else say('No weather record for these coordinates.', true);
        return;
      }
      if (!found.length) { close(); say('No place by that name. Try a nearby city, or type coordinates.'); return; }
      say(''); open(found);
    }, c ? 350 : 200);
  }
  input.addEventListener('input', onType);

  // "Use my location": one position from the browser, rounded, then the same path as typed coordinates.
  const position = () => new Promise((resolve, reject) => {
    const giveUp = setTimeout(() => reject({ code: 3 }), FIND_MS);
    navigator.geolocation.getCurrentPosition(
      (p) => { clearTimeout(giveUp); resolve(p); },
      (e) => { clearTimeout(giveUp); reject(e); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  });
  here.addEventListener('click', async () => {
    if (here.disabled) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) { say(`This browser cannot share your location. ${INSTEAD}`, true); return; }
    if (!globalThis.isSecureContext) { say(`Your location can only be used on a secure (https) page. ${INSTEAD}`, true); return; }
    clearTimeout(timer);
    say('');
    here.disabled = true;
    here.textContent = 'Finding you…';
    try {
      const pos = await position();
      const lat = round2(pos?.coords?.latitude), lon = round2(pos?.coords?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw { code: 2 };
      const found = await lookup(`${lat},${lon}`);
      if (!found) return; // the lookup already said why, or the person typed something else meanwhile
      if (found[0]) choose({ ...found[0], kind: 'point' });
      else say(`There is no weather record for where you are. ${INSTEAD}`, true);
    } catch (e) {
      say(HERE_ERRORS[e?.code] ?? HERE_ERRORS[2], true);
    } finally {
      here.disabled = false;
      here.textContent = 'Use my location';
    }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.hidden) return;
      e.preventDefault();
      mark((active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    } else if (e.key === 'Enter') {
      if (!list.hidden) { e.preventDefault(); choose(items[active >= 0 ? active : 0]); }
    } else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); close(); }
  });
  input.addEventListener('blur', () => {
    close();
    // A name that never became a place goes back to the chosen place, so the field never says one thing and the ticket another.
    const t = input.value.trim();
    if (place && t && t !== placeText(place) && parseCoords(t) === null) { input.value = placeText(place); say(''); }
  });
  input.addEventListener('focus', () => input.select());

  return {
    el,
    get place() { return place; },
    set(p) { place = p; if (p) rememberPlace(p); input.value = placeText(p); say(''); close(); drawNote(); },
    focusEl: input,
  };
}
