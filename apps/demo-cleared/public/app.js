// Ceraunic demo, front page: painted globe (flat map as fallback), business explorer, example hedges.
// Everything is simulated. All text that comes from the assistant is rendered with textContent only.
import * as E from './engine.js';
import { createGlobe, startGlobePoint } from './globe.js';
import { loadPlaces, searchPlaces } from './places.js';

const $ = (id) => document.getElementById(id);
const MOCK = new URLSearchParams(location.search).get('mock') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const SVG_NS = 'http://www.w3.org/2000/svg';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const EXAMPLES = ['Rooftop bar', 'Flood-repair contractor', 'Ski resort', 'Wheat farm', 'Home insurer'];
const REPLAY_YEARS = 10;
const HISTORY_YEARS_WORD = `${Number(E.HISTORY.end.slice(0, 4)) - Number(E.HISTORY.start.slice(0, 4))}`;
const ROUGH_HITS = 10;
// Every try goes through our Worker, which asks NASA POWER and waits up to E.HISTORY.timeoutMs for it.
const HISTORY_SERVER_TIMEOUT_MS = E.HISTORY.timeoutMs + 5000;
const HISTORY_TIMEOUT_MS = HISTORY_SERVER_TIMEOUT_MS;
const RETRY_WAITS_MS = [1000, 15000, 30000];
const NEAR_CITY_MAX_KM = 1500;
const HEDGES_TIMEOUT_MS = 85000;
const NEAR_FORECAST_DAYS = 14;
// This build has no forecast feed (E.FORECAST_SOURCE is 'none'), so every price comes from past weather only.
const NO_FORECAST = E.FORECAST_SOURCE === 'none';
const PAST_ONLY = 'Prices in this build come from past weather only. No weather forecast is used.';

// ---------- small helpers ----------

// Builds an element. Strings become text nodes, so assistant text can never become markup.
function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

// replaceChildren would print a skipped part as the word "null", so drop those first.
const fill = (node, ...kids) => node.replaceChildren(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false && k !== ''));

function svgEl(tag, attrs, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

const money = (x) => {
  const abs = Math.abs(Math.round(x)).toLocaleString('en-US');
  return `${Math.round(x) < 0 ? '-' : ''}$${abs}`;
};
const price3 = (x) => `$${x.toFixed(3)}`;
const pct = (p) => {
  const v = p * 100;
  return `${v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)}%`;
};
const round1 = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

function km(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(s));
}

const coordLabel = (lat, lon) =>
  `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;

// ---------- state ----------

const state = {
  cities: [],
  place: null,        // { id, name, country, lat, lon, note }
  table: null,
  loadSeq: 0,
  loadAbort: null,
  askSeq: 0,
  askAbort: null,
  forecast: null,     // promise of the ensemble for the current place
  hedges: [],
  positions: [],
  positionId: 0,
};

// ---------- map ----------

const map = { land: null, countries: [], disputed: [], world: null, projection: null, path: null, w: 0, h: 0, ready: false, globe: null };

function mapPaintDefs(w) {
  const defs = svgEl('defs');
  const warp = Math.max(2.2, Math.min(5.5, w / 240));

  const landGrad = svgEl('linearGradient', { id: 'landWash', x1: '0', y1: '0', x2: '0.35', y2: '1' });
  for (const [o, c] of [['0', '#c9727f'], ['.2', '#ee9a68'], ['.46', '#fbc06a'], ['.72', '#f08c4c'], ['1', '#b84f72']]) {
    landGrad.append(svgEl('stop', { offset: o, 'stop-color': c }));
  }
  defs.append(landGrad);

  const paint = svgEl('filter', {
    id: 'paint', x: '-1%', y: '-1%', width: '102%', height: '102%', 'color-interpolation-filters': 'sRGB',
  });
  paint.append(
    // Rough the coastline.
    svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.035', numOctaves: '2', seed: '4', result: 'warp' }),
    svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'warp', scale: String(warp), xChannelSelector: 'R', yChannelSelector: 'G', result: 'edge' }),
    // Long dusky brush strokes, kept inside the land.
    svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.009 0.026', numOctaves: '4', seed: '11', result: 'brush' }),
    svgEl('feColorMatrix', { in: 'brush', type: 'matrix', values: '0 0 0 0 .60  0 0 0 0 .24  0 0 0 0 .40  1.05 0 0 0 -.50', result: 'shadeRaw' }),
    svgEl('feComposite', { in: 'shadeRaw', in2: 'edge', operator: 'in', result: 'shade' }),
    // Warm light catching the same strokes.
    svgEl('feColorMatrix', { in: 'brush', type: 'matrix', values: '0 0 0 0 1  0 0 0 0 .90  0 0 0 0 .66  0 1.15 0 0 -.54', result: 'lightRaw' }),
    svgEl('feComposite', { in: 'lightRaw', in2: 'edge', operator: 'in', result: 'light' }),
    (() => {
      const merge = svgEl('feMerge');
      for (const n of ['edge', 'shade', 'light']) merge.append(svgEl('feMergeNode', { in: n }));
      return merge;
    })(),
  );
  defs.append(paint);

  const halo = svgEl('filter', { id: 'coastHalo', x: '-1%', y: '-1%', width: '102%', height: '102%' });
  halo.append(svgEl('feGaussianBlur', { stdDeviation: String(Math.max(1.4, w / 500)) }));
  defs.append(halo);

  const sea = svgEl('radialGradient', { id: 'seaWash', cx: '52%', cy: '46%', r: '62%' });
  for (const [o, c, a] of [['0', '#2a6fd0', '.42'], ['.62', '#0f50b4', '.22'], ['1', '#023c96', '0']]) {
    sea.append(svgEl('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }));
  }
  defs.append(sea);
  return defs;
}

function drawLand() {
  const wrap = $('mapWrap');
  const { width: w, height: h } = wrap.getBoundingClientRect();
  if (!w || !h) return;
  map.w = w;
  map.h = h;
  const pad = Math.max(4, w * 0.008);
  // Antarctica is left off so the land people click on is as large as it can be.
  const frame = { type: 'MultiPoint', coordinates: [[-180, 0], [180, 0], [0, 84], [0, -57]] };
  map.projection = d3.geoNaturalEarth1().fitExtent([[pad, pad], [w - pad, h - pad]], frame);
  map.path = d3.geoPath(map.projection);

  const land = $('mapLand');
  land.setAttribute('viewBox', `0 0 ${w} ${h}`);
  land.setAttribute('width', w);
  land.setAttribute('height', h);
  fill(land, mapPaintDefs(w));
  const sphere = map.path({ type: 'Sphere' });
  const landPath = map.path(map.land);
  land.append(
    svgEl('path', { d: sphere, fill: 'url(#seaWash)' }),
    svgEl('path', { d: map.path(d3.geoGraticule10()), fill: 'none', stroke: '#cfe0ff', 'stroke-opacity': '.13', 'stroke-width': '.7' }),
    svgEl('path', { d: sphere, fill: 'none', stroke: '#ffb547', 'stroke-opacity': '.14', 'stroke-width': '1' }),
    svgEl('path', { d: landPath, fill: 'none', stroke: '#5a9bf0', 'stroke-opacity': '.30', 'stroke-width': String(Math.max(2.5, w / 220)), filter: 'url(#coastHalo)' }),
    svgEl('path', { d: landPath, fill: 'url(#landWash)', filter: 'url(#paint)' }),
  );
  drawMarks();
  map.ready = true;
}

function drawMarks() {
  if (map.globe) {
    map.globe.setPin(state.place);
    applyMapShift();
    return;
  }
  const svg = $('mapMarks');
  const { w, h } = map;
  if (!map.projection) return;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  const compact = w < 620;
  const r = compact ? 3.2 : 4;
  const boxes = [];
  const group = svgEl('g');
  const showNames = w >= 760;
  for (const city of state.cities) {
    const pt = map.projection([city.lon, city.lat]);
    if (!pt) continue;
    const mark = svgEl('a', { class: 'city-mark', tabindex: '0', role: 'button', 'aria-label': `${city.name}, ${city.country}`, 'data-city': city.id });
    mark.append(
      svgEl('circle', { cx: pt[0], cy: pt[1], r: compact ? 13 : 12, fill: 'transparent', class: 'hit' }),
      svgEl('circle', { cx: pt[0], cy: pt[1], r: r + 2.4, class: 'halo' }),
      svgEl('circle', { cx: pt[0], cy: pt[1], r, class: 'dot' }),
    );
    // Try the right side, then the left. A name that fits neither shows on hover or focus.
    const labelW = city.name.length * 7.6 + 8;
    const boxAt = (onRight) => ({ x: onRight ? pt[0] + 6 : pt[0] - labelW - 6, y: pt[1] - 9, w: labelW, h: 18 });
    const clear = (box) => box.x >= 0 && box.x + box.w <= w
      && !boxes.some((b) => b.x < box.x + box.w && box.x < b.x + b.w && b.y < box.y + box.h && box.y < b.y + b.h);
    const right = clear(boxAt(true)) || !clear(boxAt(false));
    const free = clear(boxAt(right));
    const label = svgEl('text', {
      x: right ? pt[0] + r + 5 : pt[0] - r - 5, y: pt[1] + 5,
      'text-anchor': right ? 'start' : 'end',
      class: showNames && free ? 'city-name' : 'city-name hover-only',
    }, city.name);
    if (showNames && free) boxes.push(boxAt(right));
    mark.append(label);
    mark.addEventListener('click', (e) => { e.stopPropagation(); pickCity(city); });
    mark.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickCity(city); }
    });
    group.append(mark);
  }
  fill(svg, group);
  if (state.place) {
    const pt = map.projection([state.place.lon, state.place.lat]);
    if (pt) {
      const pin = svgEl('g', { class: 'pin', 'pointer-events': 'none' });
      pin.append(
        svgEl('circle', { cx: pt[0], cy: pt[1], r: 15, class: 'pin-ring' }),
        svgEl('circle', { cx: pt[0], cy: pt[1], r: 5.5, class: 'pin-dot' }),
      );
      svg.append(pin);
    }
  }
  applyMapShift();
}

// With the sheet open on a wide screen, slide the map so the picked place stays in the part still showing.
function applyMapShift() {
  const wrap = $('mapWrap');
  const sheet = $('sheet');
  let shift = 0;
  if (map.globe) {
    // The globe turns the picked place to its middle. On a wide screen, slide that into the part still showing.
    const open = state.place && sheet.classList.contains('open');
    const visible = innerWidth - sheet.getBoundingClientRect().width;
    if (open && innerWidth >= 900) shift = visible / 2 - wrap.getBoundingClientRect().width / 2;
    map.globe.setCovered(Boolean(open) && visible < 40);
    wrap.style.setProperty('--shift', `${Math.round(shift)}px`);
    return;
  }
  if (state.place && sheet.classList.contains('open') && map.projection && innerWidth >= 900) {
    const pt = map.projection([state.place.lon, state.place.lat]);
    const visible = innerWidth - sheet.getBoundingClientRect().width;
    if (pt) shift = Math.max(-(map.w - visible) - 8, Math.min(0, visible / 2 - pt[0]));
  }
  wrap.style.setProperty('--shift', `${Math.round(shift)}px`);
}

function inRing(lon, lat, ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[j];
    if ((y0 > lat) !== (y1 > lat) && lon < x0 + ((lat - y0) / (y1 - y0)) * (x1 - x0)) hit = !hit;
  }
  return hit;
}

// Disputed places come first: most get no country name at all, so the page takes no side (globe-disputed.json).
function countryAt(lat, lon) {
  const area = map.disputed.find((a) => a.rings.some((ring) => inRing(lon, lat, ring)));
  if (area) return area.country;
  const point = [lon, lat];
  return map.countries.find((c) => d3.geoContains(c, point))?.properties?.name ?? '';
}

function placeFromPoint(lat, lon) {
  return {
    id: null,
    name: coordLabel(lat, lon),
    country: countryAt(lat, lon),
    lat: Math.round(lat * 1000) / 1000,
    lon: Math.round(lon * 1000) / 1000,
  };
}

function onMapClick(e) {
  if (!map.ready) return;
  const rect = $('mapMarks').getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const reach = map.w < 620 ? 10 : 12;
  let near = null;
  let bestD = reach;
  for (const city of state.cities) {
    const pt = map.projection([city.lon, city.lat]);
    if (!pt) continue;
    const d = Math.hypot(pt[0] - x, pt[1] - y);
    if (d < bestD) { bestD = d; near = city; }
  }
  if (near) { pickCity(near); return; }
  const ll = map.projection.invert([x, y]);
  if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return;
  setFinderMsg('');
  pickPlace(placeFromPoint(ll[1], ll[0]));
}

// The flat painted map: used when the globe can't run.
function startFlatMap() {
  $('mapWrap').classList.add('no-sphere');
  drawLand();
  let timer;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const { width, height } = $('mapWrap').getBoundingClientRect();
      if (Math.abs(width - map.w) > 1 || Math.abs(height - map.h) > 1) drawLand();
    }, 140);
  }).observe($('mapWrap'));
  $('mapMarks').addEventListener('click', onMapClick);
}

async function startGlobe() {
  const query = new URLSearchParams(location.search);
  if (query.get('flat') === '1') return null;
  const globe = await createGlobe({
    wrap: $('mapWrap'),
    cities: state.cities,
    onPickCity: pickCity,
    onPickPoint: (lat, lon) => {
      setFinderMsg('');
      // The country names can arrive just after the globe does.
      map.world.finally(() => pickPlace(placeFromPoint(lat, lon)));
    },
    onLost: () => {
      map.globe = null;
      $('mapWrap').style.removeProperty('--shift');
      map.world.then(startFlatMap).catch(mapFailed);
    },
  }).catch(() => null);
  if (globe && query.get('globedebug') === '1') window.ceraunicGlobe = globe;
  return globe;
}

// A click on the plain sphere while the map was still loading: index.html kept it, and it opens now.
function settleEarlyClick() {
  const early = window.ceraunicEarly;
  if (!early) return;
  const click = early.click;
  early.stop();
  if (!click || state.place) return;
  const point = startGlobePoint(click.x, click.y, click.w, click.h);
  if (!point) return;
  setFinderMsg('');
  map.world.finally(() => pickPlace(placeFromPoint(point.lat, point.lon)));
}

function mapFailed() {
  window.ceraunicEarly?.stop();
  $('mapWrap').classList.add('no-sphere');
  $('mapFallback').hidden = false;
  $('mapFallback').textContent = 'The map did not load. You can still search for a place or choose a city below.';
  $('mapHint').hidden = true;
}

async function loadWorld() {
  const [res, disputed] = await Promise.all([
    fetch('./data/countries-110m.json'),
    fetch('./data/globe-disputed.json').then((r) => (r.ok ? r.json() : { areas: [] })).catch(() => ({ areas: [] })),
  ]);
  if (!res.ok) throw new Error(`map data ${res.status}`);
  const world = await res.json();
  map.land = topojson.feature(world, world.objects.land);
  map.countries = topojson.feature(world, world.objects.countries).features;
  map.disputed = disputed.areas;
}

async function initMap() {
  try {
    if (!window.d3?.geoNaturalEarth1 || !window.topojson) throw new Error('map library missing');
    // Both start at once, so the globe isn't kept waiting on country names it doesn't draw.
    map.world = loadWorld();
    map.world.catch(() => {});
    map.globe = await startGlobe();
    if (map.globe) {
      map.ready = true;
      if (state.place) drawMarks(); // a place picked from the list while the globe was loading
    } else {
      await map.world;
      startFlatMap();
    }
    settleEarlyClick();
  } catch {
    mapFailed();
  }
}

// ---------- finding a place ----------

function setFinderMsg(text) {
  $('finderMsg').textContent = text;
}

const search = { timer: null, abort: null, results: [], active: -1 };

function closeResults() {
  $('searchResults').hidden = true;
  fill($('searchResults'));
  $('search').setAttribute('aria-expanded', 'false');
  $('search').removeAttribute('aria-activedescendant');
  search.results = [];
  search.active = -1;
}

function showResults(results) {
  const list = $('searchResults');
  search.results = results;
  search.active = -1;
  fill(list, ...results.map((r, i) => {
    const where = [r.admin1, r.country].filter(Boolean).join(', ');
    return el('li', { role: 'option', id: `sr${i}`, class: 'search-result', onclick: () => chooseResult(r) },
      el('strong', { text: r.name }), where ? ` ${where}` : '');
  }));
  list.hidden = results.length === 0;
  $('search').setAttribute('aria-expanded', results.length ? 'true' : 'false');
}

function chooseResult(r) {
  $('search').value = '';
  closeResults();
  setFinderMsg('');
  pickPlace({
    id: null, name: r.name, country: r.country ?? '',
    lat: r.latitude, lon: r.longitude, tz: r.timezone,
  });
}

// Local search over the GeoNames list (data/places.json). The list is fetched the first time the box is used.
async function runSearch(term) {
  search.abort?.abort();
  const ctl = new AbortController();
  search.abort = ctl;
  try {
    const places = await loadPlaces();
    if (ctl.signal.aborted) return;
    const results = searchPlaces(places, term).filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude));
    showResults(results);
    setFinderMsg(results.length ? '' : `No places found for "${term}". Try a nearby city, or click the map.`);
  } catch (err) {
    if (ctl.signal.aborted) return;
    closeResults();
    setFinderMsg('Place search did not load. Click the map or choose a city below.');
  }
}

function initSearch() {
  const input = $('search');
  // Start fetching the place list on first use, so the page itself stays light.
  input.addEventListener('focus', () => { loadPlaces().catch(() => {}); }, { once: true });
  input.addEventListener('input', () => {
    clearTimeout(search.timer);
    const term = input.value.trim();
    if (term.length < 2) {
      search.abort?.abort();
      closeResults();
      setFinderMsg('');
      return;
    }
    search.timer = setTimeout(() => runSearch(term), 280);
  });
  input.addEventListener('keydown', (e) => {
    const n = search.results.length;
    if (e.key === 'Escape') { closeResults(); return; }
    if (!n) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      search.active = (search.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      [...$('searchResults').children].forEach((li, i) => li.classList.toggle('active', i === search.active));
      input.setAttribute('aria-activedescendant', `sr${search.active}`);
    }
  });
  $('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (search.results.length) chooseResult(search.results[Math.max(search.active, 0)]);
    else if (input.value.trim().length >= 2) runSearch(input.value.trim());
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.finder')) closeResults();
  });

  $('locate').addEventListener('click', () => {
    if (!navigator.geolocation) {
      setFinderMsg('This browser cannot share a location. Search for a place or click the map instead.');
      return;
    }
    setFinderMsg('Asking your browser for your location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFinderMsg('');
        const { latitude: lat, longitude: lon } = pos.coords;
        const place = map.ready ? placeFromPoint(lat, lon) : { id: null, name: coordLabel(lat, lon), country: '', lat, lon };
        place.name = `Your location (${coordLabel(lat, lon)})`;
        pickPlace(place);
      },
      (err) => {
        setFinderMsg(err.code === err.PERMISSION_DENIED
          ? 'No problem. Search for a place or click the map instead.'
          : 'We could not get your location. Search for a place or click the map instead.');
      },
      { timeout: 12000, maximumAge: 600000 },
    );
  });
}

// ---------- picking a place, loading its history ----------

function pickCity(city) {
  pickPlace({ id: city.id, name: city.name, country: city.country, lat: city.lat, lon: city.lon, tz: city.tz });
}

// A search hit that sits on a marked city uses that city's table, so it opens at once.
function pickPlace(place) {
  const close = state.cities.find((c) => km(c, place) <= 30);
  if (!place.id && close) {
    place = { ...place, id: close.id, note: close.name === place.name ? '' : `Using the weather history for ${close.name}, ${Math.round(km(close, place))} km away.`, tz: close.tz };
  }
  state.place = place;
  state.table = null;
  state.forecast = null;
  $('placeName').textContent = place.name;
  $('placeSub').textContent = [place.country, place.note].filter(Boolean).join('. ');
  fill($('answer'));
  state.hedges.forEach(stopQuotes);
  state.hedges = [];
  state.askSeq++;
  state.askAbort?.abort();
  pendingAsk = false;
  openSheet();
  drawMarks();
  loadHistory(place);
}

function setSubmitReady(ready) {
  const btn = $('bizSubmit');
  btn.disabled = !ready;
  btn.textContent = ready ? 'Show example hedges' : 'Loading weather history';
}

function nearestCity(place) {
  return state.cities.slice().sort((a, b) => km(a, place) - km(b, place))[0];
}

async function loadHistory(place) {
  const seq = ++state.loadSeq;
  state.loadAbort?.abort();
  const ctl = new AbortController();
  state.loadAbort = ctl;
  setSubmitReady(false);
  const box = $('climate');

  if (place.id) {
    fill(box, el('p', { class: 'loading', text: 'Reading this place’s weather history.' }));
    try {
      const res = await fetch(`./${E.cityTablePath(place.id)}`, { signal: ctl.signal });
      if (!res.ok) throw new Error(String(res.status));
      const table = await res.json();
      if (seq !== state.loadSeq) return;
      historyReady(place, table);
    } catch (err) {
      if (err?.name === 'AbortError' || seq !== state.loadSeq) return;
      historyFailed(place, seq);
    }
    return;
  }

  // Any other point: pull its daily history from NASA POWER, through our Worker. A repeat click on the same spot reuses the saved table.
  const cacheKey = `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`;
  const cached = readHistoryCache(cacheKey);
  if (cached) {
    if (!cached.tz && place.tz) cached.tz = place.tz;
    historyReady(place, cached);
    return;
  }

  // The call has no partial progress, so show elapsed time. When the archive is busy or slow,
  // wait and try again a few times before showing the error.
  const began = performance.now();
  const line = el('p', { class: 'loading' });
  let note = '';
  const tick = () => {
    if (note) { line.textContent = note; return; }
    const s = Math.floor((performance.now() - began) / 1000);
    line.textContent = `Fetching about ${HISTORY_YEARS_WORD} years of daily weather for this spot from NASA POWER. ${s} s so far, it can take up to half a minute.`;
  };
  tick();
  fill(box, line);
  const timer = setInterval(tick, 1000);
  let table = null;
  try {
    for (let attempt = 0; attempt <= RETRY_WAITS_MS.length; attempt++) {
      const one = new AbortController();
      const stop = () => one.abort();
      ctl.signal.addEventListener('abort', stop);
      const timeout = setTimeout(stop, attempt > 0 ? HISTORY_SERVER_TIMEOUT_MS : HISTORY_TIMEOUT_MS);
      let got;
      try {
        got = await E.fetchHistoryDetailed(place.lat, place.lon, one.signal);
      } finally {
        clearTimeout(timeout);
        ctl.signal.removeEventListener('abort', stop);
      }
      if (ctl.signal.aborted || seq !== state.loadSeq) return;
      table = got.table;
      const ok = table && table.n > 365 && Array.isArray(table.tmax) && table.tmax.some(Number.isFinite);
      if (ok) break;
      table = null;
      // A bad answer that retrying will not fix (not busy, not a network hiccup) goes straight to the error screen.
      const retryable = got.status === 429 || got.status === 0 || got.status === -1 || got.status >= 500;
      if (!retryable || attempt === RETRY_WAITS_MS.length) break;
      note = 'The weather archive is busy. Trying again in a moment.';
      tick();
      await new Promise((resolve) => {
        const t = setTimeout(resolve, RETRY_WAITS_MS[attempt]);
        ctl.signal.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
      });
      if (ctl.signal.aborted || seq !== state.loadSeq) return;
      note = '';
    }
  } finally {
    clearInterval(timer);
  }
  if (seq !== state.loadSeq) return;
  if (!table) { historyFailed(place, seq); return; }
  if (!table.tz && place.tz) table.tz = place.tz;
  writeHistoryCache(cacheKey, table);
  historyReady(place, table);
}

// Saved tables: in memory for this visit, and in localStorage when it fits (best effort).
const historyMemory = new Map();
const HISTORY_STORE_PREFIX = `cer-hist-${E.HISTORY_SETTING}:`;
const HISTORY_STORE_MAX_CHARS = 400000;

function readHistoryCache(key) {
  if (historyMemory.has(key)) return structuredClone(historyMemory.get(key));
  try {
    const raw = localStorage.getItem(HISTORY_STORE_PREFIX + key);
    if (!raw) return null;
    const table = JSON.parse(raw);
    if (table && table.n > 365 && Array.isArray(table.tmax)) {
      historyMemory.set(key, table);
      return structuredClone(table);
    }
  } catch { /* storage blocked or bad data: ignore */ }
  return null;
}

function writeHistoryCache(key, table) {
  historyMemory.set(key, structuredClone(table));
  try {
    const raw = JSON.stringify(table);
    if (raw.length <= HISTORY_STORE_MAX_CHARS) localStorage.setItem(HISTORY_STORE_PREFIX + key, raw);
  } catch { /* storage full or blocked: memory copy is enough */ }
}

function historyFailed(place, seq) {
  if (seq !== state.loadSeq) return;
  const box = $('climate');
  const near = nearestCity(place);
  const children = [
    el('p', { class: 'problem', text: 'We could not get the weather history for this place. The weather archive limits how often it can be asked, so it may just be busy. Wait a minute and try again, or pick a marked city.' }),
    el('div', { class: 'problem-actions' },
      el('button', { class: 'btn solid small', type: 'button', onclick: () => loadHistory(place), text: 'Try again' }),
      near && km(near, place) <= NEAR_CITY_MAX_KM ? el('button', {
        class: 'btn outline small', type: 'button', onclick: () => pickCity(near),
        text: `Use ${near.name} (${Math.round(km(near, place)).toLocaleString('en-US')} km away)`,
      }) : null),
  ];
  fill(box, ...children);
  if (pendingAsk) {
    pendingAsk = false;
    fill($('answer'));
  }
  $('bizSubmit').textContent = 'Waiting for weather history';
}

function climateLine(table, s) {
  const years = new Set();
  const first = Number(String(table.start).slice(0, 4));
  const lastYear = first + Math.floor((table.n - 1) / 365.25);
  years.add(first);
  const wetDays = (table.rain ?? []).filter((v) => Number.isFinite(v) && v >= 1).length;
  const perYear = Math.round(wetDays / (table.n / 365.25));
  const bits = [];
  if (Number.isFinite(s.tmaxP90)) bits.push(`one day in ten tops ${Math.round(s.tmaxP90)} C`);
  if (Number.isFinite(s.tminP10)) bits.push(`one in ten falls to ${Math.round(s.tminP10)} C`);
  bits.push(`about ${perYear} wet days a year`);
  if (Number.isFinite(s.rainWetP90)) bits.push(`one wet day in ten brings ${Math.round(s.rainWetP90)} mm or more`);
  if (Number.isFinite(s.gustP90)) bits.push(`one day in ten the top wind speed reaches ${Math.round(s.gustP90)} km/h`);
  return `Here, ${first} to ${lastYear}: ${bits.join(', ')}.`;
}

function historyReady(place, table) {
  state.table = table;
  state.climate = E.suggestThresholds(table);
  fill($('climate'), el('p', { class: 'facts', text: climateLine(table, state.climate) }));
  setSubmitReady(true);
  if (pendingAsk) {
    pendingAsk = false;
    submitBusiness();
  }
}

// ---------- the sheet ----------

let closeTimer = null;
function openSheet() {
  const sheet = $('sheet');
  clearTimeout(closeTimer);
  sheet.hidden = false;
  document.body.classList.add('sheet-open');
  // Next frame, so the slide runs.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    sheet.classList.add('open');
    applyMapShift();
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
  }));
}

function closeSheet() {
  const sheet = $('sheet');
  sheet.classList.remove('open');
  document.body.classList.remove('sheet-open');
  state.hedges.forEach(stopQuotes);
  state.loadAbort?.abort();
  state.loadSeq++;
  state.askSeq++;
  state.askAbort?.abort();
  pendingAsk = false;
  state.place = null;
  drawMarks();
  closeTimer = setTimeout(() => { sheet.hidden = true; }, REDUCED.matches ? 0 : 480);
  $('search').focus({ preventScroll: true });
}

// ---------- asking for hedges ----------

let pendingAsk = false;

async function requestHedges(payload, signal) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 500));
    const res = await fetch('./mock-hedges.json', { signal });
    return { ok: res.ok, status: res.status, data: await res.json() };
  }
  const res = await fetch('./api/hedges', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  let data = null;
  try { data = await res.json(); } catch { /* not JSON: treated as a failure below */ }
  return { ok: res.ok, status: res.status, data };
}

function submitBusiness() {
  const business = $('business').value.trim();
  if (!business) { $('business').focus(); return; }
  if (!state.table) {
    pendingAsk = true;
    fill($('answer'), el('p', { class: 'loading', text: 'We will start as soon as the weather history is in.' }));
    return;
  }
  askHedges(business, $('details').value.trim());
}

async function askHedges(business, details) {
  const seq = ++state.askSeq;
  state.askAbort?.abort();
  const ctl = new AbortController();
  state.askAbort = ctl;
  state.hedges.forEach(stopQuotes);
  state.hedges = [];
  const answer = $('answer');
  fill(answer, el('p', { class: 'loading', text: 'Our assistant is working out how weather hits this business here.' }));
  answer.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('bizSubmit').disabled = true;
  const timeout = setTimeout(() => ctl.abort(), HEDGES_TIMEOUT_MS);
  const { name, country, lat, lon } = state.place;
  let result;
  try {
    result = await requestHedges({ business, details, place: { name, country, lat, lon }, climate: state.climate }, ctl.signal);
  } catch (err) {
    result = { ok: false, status: 0, data: null, aborted: err?.name === 'AbortError' };
  } finally {
    clearTimeout(timeout);
  }
  if (seq !== state.askSeq || !state.place) return;
  $('bizSubmit').disabled = false;
  renderAnswer(result);
  answer.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function failureText(result) {
  const said = typeof result.data?.message === 'string' ? result.data.message
    : typeof result.data?.error === 'string' ? result.data.error : '';
  if (said) return said;
  if (result.aborted) return 'Our assistant took too long to answer. Please try again.';
  if (result.status === 429) return 'Our assistant is getting too many requests right now. Please wait a minute and try again.';
  return 'Our assistant is not answering right now. Please try again in a moment.';
}

// Keeps only hedges that pass the engine's check. Anything from the server is treated as untrusted.
function prepareHedges(list) {
  const out = [];
  out.dropped = 0;
  for (const raw of Array.isArray(list) ? list : []) {
    const days = raw?.days === null || raw?.days === undefined ? 'season' : raw.days;
    const perDay = raw?.perDay === true;
    const checked = E.validateHedge({ ...raw, days, perDay });
    if (!checked.ok) continue;
    // Works for any spot on the map: a line this place's history can't price moves to one it can.
    const placed = E.placeLine(state.table, checked.hedge, { ...replayOptions(), adjusted: raw.adjusted === true });
    if (!placed) continue;
    if (placed.dropped) {
      out.dropped++;
      continue;
    }
    const { threshold } = placed;
    out.push({
      id: out.length,
      title: typeof raw.title === 'string' ? raw.title : '',
      why: checked.hedge.why,
      otherSide: checked.hedge.otherSide,
      lossAssumption: typeof raw.lossAssumption === 'string' ? raw.lossAssumption : '',
      form: {
        hazard: checked.hedge.hazard,
        threshold,
        monthFrom: checked.hedge.monthFrom,
        monthTo: checked.hedge.monthTo,
        days: checked.hedge.days,
        dows: checked.hedge.dows,
        side: checked.hedge.side,
        lossPerEvent: checked.hedge.lossPerEvent,
        perDay,
      },
      clamped: checked.hedge.thresholdClamped,
      adjusted: placed.adjusted,
      movedForCost: placed.movedForCost,
      edited: {},
      quoteRun: null,
      quoteCount: 0,
    });
    if (out.length === 3) break;
  }
  return out;
}

function renderAnswer(result) {
  const answer = $('answer');
  const data = result.data && typeof result.data === 'object' ? result.data : null;
  const parts = [];
  if (!result.ok) parts.push(el('p', { class: 'problem', text: failureText(result) }));
  if (data?.source === 'fallback' && typeof data.notice === 'string' && data.notice) {
    parts.push(el('p', { class: 'notice', text: data.notice }));
  }
  const hedges = prepareHedges(data?.hedges);
  state.hedges = hedges;

  if (!result.ok && !hedges.length) {
    parts.push(el('div', { class: 'problem-actions' },
      el('button', { class: 'btn solid small', type: 'button', onclick: submitBusiness, text: 'Try again' })));
    fill(answer, ...parts);
    return;
  }

  // No hedges from our assistant means it could not tell what the business is: show what it said and ask again.
  if (result.ok && data?.source === 'ai' && Array.isArray(data.hedges) && data.hedges.length === 0) {
    if (typeof data.read === 'string' && data.read) parts.push(el('p', { class: 'read', text: data.read }));
    parts.push(el('p', { class: 'small-note', text: 'Try again above: say what the business sells or does.' }));
    fill(answer, ...parts);
    $('business').focus({ preventScroll: true });
    return;
  }

  if (typeof data?.read === 'string' && data.read) {
    parts.push(el('h3', { class: 'section-title', text: 'How weather hits this business here' }));
    parts.push(el('p', { class: 'read', text: data.read }));
  }
  parts.push(el('p', { class: 'source-line', text: sourceLine(data?.source) }));

  if (!hedges.length) {
    parts.push(el('p', { class: 'problem', text: 'None of the suggested hedges passed our checks, so none are shown. Add a little more detail about the business and try again.' }));
    fill(answer, ...parts);
    return;
  }
  for (const h of hedges) {
    h.node = el('article', { class: 'hedge', 'data-hedge': h.id });
    parts.push(h.node);
  }
  if (hedges.dropped) {
    parts.push(el('p', { class: 'small-note', text: `We left out ${hedges.dropped === 1 ? 'one example' : `${hedges.dropped} examples`} because a year of that cover would cost more than a whole bad year here.` }));
  }
  const assumptions = Array.isArray(data?.assumptions) ? data.assumptions.filter((a) => typeof a === 'string' && a) : [];
  if (assumptions.length) {
    parts.push(el('section', { class: 'assumptions' },
      el('h3', { class: 'section-title', text: 'What our assistant assumed' }),
      el('ul', {}, assumptions.map((a) => el('li', { text: a }))),
      el('p', { class: 'small-note', text: 'These are estimates, not facts about your business.' })));
  }
  fill(answer, ...parts);
  hedges.forEach(buildHedge);
}

function sourceLine(source) {
  if (MOCK) return 'Sample answer for testing, not from our assistant. Every number below is an estimate you can change.';
  if (source === 'fallback') return 'Our assistant did not write these. They are general examples for this kind of business, from a fixed table. Every number is an estimate you can change.';
  return 'AI estimate from our assistant. Every number it assumed is marked and you can change it.';
}

// ---------- plain English ----------

function eventPhrase(form, placeName, negate) {
  const t = form.threshold;
  const place = placeName;
  const does = negate ? 'does not ' : '';
  const verb = (plain, third) => (negate ? plain : third);
  switch (form.hazard) {
    case 'heat': return `${place} ${does}${verb('get', 'gets')} a day of ${t} C or hotter`;
    case 'cold': return `${place} ${does}${verb('drop', 'drops')} to ${t} C or colder`;
    case 'rain': return `${place} ${does}${verb('get', 'gets')} ${t} mm of rain or more in total`;
    case 'monsoon': return `${place} ${does}${verb('get', 'gets')} ${t} mm of rain or more over the season`;
    case 'dry': return `${place} ${does}${verb('stay', 'stays')} at ${t} mm of rain or less in total`;
    case 'drought': return `${place} ${does}${verb('stay', 'stays')} at ${t} mm of rain or less over the season`;
    case 'snow': return `${place} ${does}${verb('get', 'gets')} ${t} cm of snow or more in total`;
    case 'wind': return `${place} ${does}${verb('get', 'gets')} a day with a top wind speed of ${t} km/h or more`;
    case 'calm': return `the average daily top wind in ${place} ${does}${verb('stay', 'stays')} at ${t} km/h or less`;
    case 'swing': return `the daily high in ${place} ${does}${verb('swing', 'swings')} ${t} C or more from one day to the next`;
    default: return `${place} ${does}${verb('reach', 'reaches')} the line of ${t}`;
  }
}

function windowPhrase(form) {
  if (form.days !== 'season') {
    const unit = form.days === 1 ? 'day' : 'days';
    return `in the ${form.days} ${unit} from ${MONTHS[form.monthFrom - 1]} 1`;
  }
  if (form.monthFrom === form.monthTo) return `in ${MONTHS[form.monthFrom - 1]}`;
  return `${MONTHS[form.monthFrom - 1]} to ${MONTHS[form.monthTo - 1]}`;
}

function dowsPhrase(dows) {
  if (!dows || dows.length === 7) return '';
  const names = dows.map((d) => DOW_NAMES[d]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `, ${list} only`;
}

function perDayPhrase(form, placeName) {
  const t = form.threshold;
  const place = placeName;
  switch (form.hazard) {
    case 'heat': return `day in ${place} of ${t} C or hotter`;
    case 'cold': return `day in ${place} of ${t} C or colder`;
    case 'rain': case 'monsoon': return `day in ${place} with ${t} mm of rain or more`;
    case 'dry': case 'drought': return `day in ${place} with ${t} mm of rain or less`;
    case 'snow': return `day in ${place} with ${t} cm of snow or more`;
    case 'wind': return `day in ${place} with a top wind speed of ${t} km/h or more`;
    case 'calm': return `day in ${place} with top wind of ${t} km/h or less`;
    case 'swing': return `day in ${place} when the high swings ${t} C or more from the day before`;
    default: return `day in ${place} that reaches the line of ${t}`;
  }
}

function hedgeSentence(form, placeName, side = form.side) {
  const when = windowPhrase(form);
  if (form.perDay) {
    const lead = side === 'no' ? 'Pays for every day that is not a' : 'Pays for every';
    const joiner = form.days === 'season' && form.monthFrom !== form.monthTo ? ', ' : ' ';
    return `${lead} ${perDayPhrase(form, placeName)}${joiner}${when}${dowsPhrase(form.dows)}.`;
  }
  const event = eventPhrase(form, placeName, side === 'no');
  const join = form.days === 'season' && form.monthFrom !== form.monthTo ? ', ' : ' ';
  return `Pays if ${event}${join}${when}${dowsPhrase(form.dows)}.`;
}

function placeShort() {
  const name = state.place?.name ?? 'this place';
  return /\d/.test(name) ? 'this spot' : name;
}

// ---------- a hedge card ----------

function validate(h) {
  return E.validateHedge({ ...h.form });
}

function buildHedge(h) {
  const hazard = E.getHazard(h.form.hazard);
  h.sentenceNode = el('p', { class: 'hedge-sentence' });
  h.liveNode = el('section', { class: 'hedge-part live' });
  h.replayNode = el('section', { class: 'hedge-part replay' });
  h.forwardNode = el('section', { class: 'hedge-part forward' });
  h.whoNode = el('section', { class: 'hedge-part who' });
  h.quotesNode = el('section', { class: 'hedge-part quotes' });
  h.editNote = el('p', { class: 'small-note edit-note', role: 'status' });

  const estimateTag = (key) => {
    const tag = el('span', { class: 'estimate', 'data-key': key, text: 'AI estimate' });
    return tag;
  };
  const markEdited = (key) => {
    h.edited[key] = true;
    const tag = h.node.querySelector(`.estimate[data-key="${key}"]`);
    if (tag) tag.textContent = 'Your number';
  };

  const threshold = el('input', {
    type: 'number', inputMode: 'decimal', value: h.form.threshold, min: hazard.min, max: hazard.max, step: hazard.step,
    'aria-label': `Line, in ${hazard.unit}`,
    oninput: () => {
      const v = Number(threshold.value);
      if (threshold.value === '' || !Number.isFinite(v)) return;
      h.form.threshold = v;
      markEdited('threshold');
      refreshHedge(h);
    },
    onchange: () => { threshold.value = h.form.threshold; },
  });
  const monthSelect = (value, label, onPick) => {
    const select = el('select', { 'aria-label': label, onchange: () => onPick(Number(select.value)) },
      MONTHS.map((m, i) => el('option', { value: i + 1, text: m, selected: i + 1 === value })));
    return select;
  };
  const endMonth = () => {
    if (h.form.days === 'season') return h.form.monthTo;
    return new Date(Date.UTC(2026, h.form.monthFrom - 1, h.form.days)).getUTCMonth() + 1;
  };
  const from = monthSelect(h.form.monthFrom, 'First month', (m) => {
    h.form.monthFrom = m;
    markEdited('months');
    refreshHedge(h);
  });
  const to = monthSelect(endMonth(), 'Last month', (m) => {
    h.form.monthTo = m;
    h.form.days = 'season';
    markEdited('months');
    refreshHedge(h);
  });
  const loss = el('input', {
    type: 'number', inputMode: 'numeric', value: h.form.lossPerEvent, min: 0, step: 100,
    'aria-label': 'Loss per event, in dollars',
    oninput: () => {
      const v = Number(loss.value);
      if (loss.value === '' || !Number.isFinite(v) || v < 0) return;
      h.form.lossPerEvent = v;
      markEdited('loss');
      refreshHedge(h);
    },
    onchange: () => { loss.value = h.form.lossPerEvent; },
  });
  const radioName = `side${h.id}`;
  const sideRadio = (value, text) => el('label', { class: 'side-option' },
    el('input', {
      type: 'radio', name: radioName, value, checked: h.form.side === value,
      onchange: () => {
        h.form.side = value;
        markEdited('side');
        refreshHedge(h);
      },
    }), text);
  h.lossLabel = el('span', { class: 'field-name' });

  h.chanceNode = el('span', { class: 'line-chance', role: 'status' });
  h.adviceNode = el('div', { class: 'line-advice' });
  h.setThreshold = (v) => {
    threshold.value = v;
    h.form.threshold = v;
    markEdited('threshold');
    refreshHedge(h);
  };
  const fields = el('div', { class: 'hedge-fields' },
    el('div', { class: 'field' },
      el('span', { class: 'field-name', text: `Line (${hazard.unit})` }), threshold, estimateTag('threshold'), h.chanceNode),
    el('div', { class: 'field field-months' },
      el('span', { class: 'field-name', text: 'Months' }),
      el('span', { class: 'month-pair' }, from, el('span', { class: 'to', text: 'to' }), to),
      estimateTag('months')),
    el('div', { class: 'field' },
      h.lossLabel,
      el('span', { class: 'money-input' }, el('span', { text: '$', 'aria-hidden': 'true' }), loss),
      estimateTag('loss')),
    el('fieldset', { class: 'field field-side' },
      el('legend', { class: 'field-name', text: 'Which side' }),
      sideRadio('yes', 'Pays if it happens'),
      sideRadio('no', 'Pays if it does not'),
      estimateTag('side')),
  );

  fill(h.node, 
    h.title ? el('h3', { class: 'hedge-title', text: h.title }) : null,
    h.sentenceNode,
    h.why ? el('p', { class: 'hedge-why', text: h.why }) : null,
    el('details', { class: 'hedge-edit', open: true },
      el('summary', { text: 'Change the numbers' }),
      fields,
      h.adviceNode,
      h.lossAssumption ? el('p', { class: 'small-note', text: `Where the loss comes from (AI estimate): ${h.lossAssumption}` }) : null,
      h.adjusted ? el('p', { class: 'small-note', text: 'We moved this line to fit this place\u2019s own weather history. You can change it.' }) : null,
      (h.movedNote = h.movedForCost ? el('p', { class: 'small-note', text: 'We moved this line so a year of cover costs at most half of a bad year. Milder bad years may not pay. You can change it.' }) : null),
      h.clamped ? el('p', { class: 'small-note', text: `The suggested line was outside what this hazard allows, so it was moved to the nearest allowed value (${hazard.min} to ${hazard.max} ${hazard.unit}).` }) : null,
      h.editNote),
    h.replayNode,
    h.forwardNode,
    h.whoNode,
    h.liveNode,
    h.quotesNode,
  );
  refreshHedge(h);
}

let refreshTimers = new Map();
function refreshHedge(h) {
  renderSentence(h);
  stopQuotes(h);
  clearTimeout(refreshTimers.get(h));
  // Sliding through numbers should not redo the replay on every key.
  refreshTimers.set(h, setTimeout(() => {
    const checked = validate(h);
    if (!checked.ok) {
      h.editNote.textContent = 'Those numbers do not work yet. Check the line and the loss.';
      return;
    }
    h.editNote.textContent = checked.hedge.thresholdClamped
      ? `Priced at ${checked.hedge.threshold}, the nearest allowed line.` : '';
    h.checked = checked.hedge;
    h.replay = hedgeReplay(checked.hedge);
    renderChance(h);
    renderReplay(h);
    renderForward(h);
    renderWho(h);
    renderLive(h);
    renderQuotes(h);
  }, h.replay ? 160 : 0));
}

function renderSentence(h) {
  h.sentenceNode.textContent = hedgeSentence(h.form, placeShort());
  if (h.form.perDay) h.lossLabel.textContent = h.form.side === 'yes' ? 'Loss on each such day' : 'Loss on each other day';
  else h.lossLabel.textContent = h.form.side === 'yes' ? 'Loss if it happens' : 'Loss if it does not';
}

// The chance sits beside the line because all-year suggestions often do not suit a given window.
const climateChance = (contract) => E.climateChance(state.table, contract);

function costWarning(h) {
  const replay = h.replay;
  if (!replay?.rows.length || !E.overCostLimit(h.checked, replay)) return null;
  const share = replay.costShare;
  const text = share === null
    ? 'No year in this history had a loss to compare this cover\u2019s cost with, so it may never pay.'
    : `A year of this cover costs about ${pct(share)} of the worst year here, above our limit of half${share >= 1 ? ', and more than that whole year\u2019s loss' : ''}. It pays too often to be cheap.`;
  return el('p', { class: 'cost-warning', text });
}

function renderChance(h) {
  const hedge = h.checked;
  const hazard = E.getHazard(hedge.hazard);
  const p = climateChance(hedge.contract);
  fill(h.adviceNode);
  if (p === null) {
    h.chanceNode.textContent = 'Not enough data for a chance.';
    return;
  }
  h.chanceNode.textContent = hedge.contract.perDay
    ? `It happens on ${pct(p)} of days in this window, from past weather.`
    : `It happens in this window ${pct(p)} of the time, from past weather.`;
  const isNo = hedge.side === 'no';
  if (isNo) h.chanceNode.textContent += ` This cover pays the other ${pct(1 - p)}.`;
  const pays = E.paysChance(hedge, p);
  const tooRare = pays < E.LINE_TOO_RARE;
  const tooCommon = pays > E.LINE_TOO_COMMON;
  const tooDear = E.overCostLimit(hedge, h.replay);
  // The note stops being true once the visitor edits the cover back over the limit.
  if (h.movedNote) h.movedNote.hidden = tooDear;
  if (!tooRare && !tooCommon && !tooDear) return;
  const better = E.lineAdvice(state.table, hedge, replayOptions());
  const what = tooRare
    ? (isNo
      ? `At this line it almost always happens here (over ${pct(1 - E.LINE_TOO_RARE)}), so this cover would almost never pay and the history says little about its price.`
      : `At this line it almost never happens here (under ${pct(E.LINE_TOO_RARE)}), so the history says little about its price.`)
    : tooCommon
      ? (isNo
        ? `At this line it almost never happens here (under ${pct(1 - E.LINE_TOO_COMMON)}), so this cover would pay most of the time and cost nearly what it pays.`
        : `At this line it happens most of the time here (over ${pct(E.LINE_TOO_COMMON)}), so cover would cost nearly what it pays.`)
      : h.replay.costShare === null
        ? 'At this line this cover did not pay once in these years.'
        : `At this line a year of cover costs about ${pct(h.replay.costShare)} of the worst year here, above our limit of half.`;
  fill(h.adviceNode, 
    el('p', { class: 'advice-text', text: better ? `${what} A better line for this place and window:` : `${what} No other line in this hazard\u2019s range looks much better here.` }),
    better ? el('button', {
      class: 'btn outline small', type: 'button', onclick: () => h.setThreshold(better.line),
      text: `Use ${better.line} ${hazard.unit} (pays about ${pct(better.p)})`,
    }) : null,
  );
}

// ---------- ten-year replay ----------

const replayOptions = () => ({ years: REPLAY_YEARS, placeName: state.place.name });
const hedgeReplay = (hedge) => E.hedgeReplay(state.table, hedge, replayOptions());

function replayChart(replay, width) {
  const rows = replay.rows;
  const w = Math.max(280, Math.round(width));
  const compact = w < 460;
  const top = 46;
  const bottom = 26;
  const left = 4;
  const right = 4;
  const plotH = compact ? 130 : 160;
  const h = top + plotH + bottom;
  const values = rows.flatMap((r) => [-r.lossNoCover, r.netWithCover]);
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const span = hi - lo || 1;
  const y = (v) => top + ((hi - v) / span) * plotH;
  const band = (w - left - right) / rows.length;
  const barW = Math.max(3, Math.min(18, band * 0.36));
  const gap = Math.max(1, barW * 0.12);
  const svg = svgEl('svg', {
    viewBox: `0 0 ${w} ${h}`, width: '100%', height: h, role: 'img', class: 'replay-chart',
    'aria-label': `Year by year, ${rows.length} years. Worst year without cover ${money(replay.worstNo)}. Worst year with cover ${money(replay.worstWith)}.`,
  });
  svg.append(
    svgEl('text', { x: left, y: 14, class: 'series-label no-cover' }, 'Without cover'),
    svgEl('text', { x: left + 104, y: 14, class: 'series-label with-cover' }, 'With cover'),
  );
  const worstNoRow = rows.find((r) => -r.lossNoCover === replay.worstNo);
  if (worstNoRow && replay.worstNo < 0) {
    svg.append(svgEl('text', { x: left, y: 32, class: 'value-label no-cover' }, `Worst year without cover: ${money(replay.worstNo)} in ${worstNoRow.year}`));
  }
  rows.forEach((r, i) => {
    const cx = left + band * (i + 0.5);
    const bar = (value, x, cls) => {
      const y0 = y(0);
      const y1 = y(value);
      const height = Math.max(Math.abs(y1 - y0), value === 0 ? 0 : 1.5);
      svg.append(svgEl('rect', { x, y: Math.min(y0, y1), width: barW, height, class: cls },));
    };
    bar(-r.lossNoCover, cx - barW - gap / 2, 'bar no-cover');
    bar(r.netWithCover, cx + gap / 2, 'bar with-cover');
    const showYear = !compact || i % 2 === rows.length % 2 || rows.length <= 6;
    if (showYear) svg.append(svgEl('text', { x: cx, y: h - bottom + 16, 'text-anchor': 'middle', class: 'year' }, String(r.year)));
  });
  svg.append(svgEl('line', { x1: left, x2: w - right, y1: y(0), y2: y(0), class: 'zero' }));
  svg.append(svgEl('text', { x: w - right, y: y(0) - 5, 'text-anchor': 'end', class: 'zero-label' }, '$0'));
  return svg;
}

function replayVerdict(replay, n) {
  const cost = replay.avgNo - replay.avgWith;
  const lines = [];
  if (replay.hits === 0) {
    lines.push(`It would not have paid once in these ${n} years. Cover would only have cost money: ${money(cost * n)} in total.`);
  } else if (cost > 0.5) {
    lines.push(`Over these ${n} years it cost about ${money(cost)} a year more than it paid, ${money(cost * n)} in total.`);
  } else if (cost < -0.5) {
    lines.push(`Over these ${n} years it happened to pay more than it cost, by about ${money(-cost)} a year. That is these years, not something to count on.`);
  }
  if (replay.worstWith > replay.worstNo + 0.5) {
    lines.push(`The worst year is ${money(replay.worstWith - replay.worstNo)} better with cover.`);
  } else if (replay.worstWith < replay.worstNo - 0.5) {
    lines.push(`The worst year is ${money(replay.worstNo - replay.worstWith)} worse with cover, because cover costs money in a year when nothing goes wrong.`);
  } else if (replay.hits > 0) {
    lines.push('The worst year comes out about the same with or without cover.');
  }
  return lines.join(' ');
}

function renderReplay(h) {
  const replay = h.replay;
  const n = replay.rows.length;
  const node = h.replayNode;
  if (!n) {
    fill(node, 
      el('h4', { text: 'The last ten years at today\u2019s price' }),
      el('p', { class: 'problem', text: 'There is not enough weather data for this window to replay it.' }));
    return;
  }
  const first = replay.rows[0].year;
  const last = replay.rows[n - 1].year;
  const cost = replay.avgNo - replay.avgWith;
  const stat = (label, value) => el('div', { class: 'stat' },
    el('span', { class: 'stat-value num', text: value }), el('span', { class: 'stat-label', text: label }));
  const chartHolder = el('div', { class: 'chart-holder' });
  const hitLine = h.form.perDay
    ? `It paid on ${replay.hits} days across ${n} years.`
    : `${h.form.side === 'no' ? 'The event stayed away (so this paid)' : 'It happened'} in ${replay.hits} of ${n} years.`;
  const roughNote = replay.hits < ROUGH_HITS
    ? ` That is under ${ROUGH_HITS} hits, so treat the price as rough.` : '';
  fill(node, 
    el('h4', { text: n === REPLAY_YEARS ? 'The last ten years at today\u2019s price' : `The last ${n} years at today\u2019s price` }),
    el('div', { class: 'stats' },
      stat('Worst year without cover', money(replay.worstNo)),
      stat('Worst year with cover', money(replay.worstWith)),
      stat(cost >= 0 ? 'Average yearly cost of cover' : 'Average yearly gain from cover, in these years', money(Math.abs(cost)))),
    el('p', { class: 'plain-truth', text: 'Cover is expected to cost more than it pays on average. What it buys is a better worst year.' }),
    costWarning(h),
    el('p', { class: 'verdict', text: replayVerdict(replay, n) }),
    chartHolder,
    el('p', { class: 'small-note' },
      el('strong', { text: 'Past weather, simulated prices. ' }),
      `${n} years of data, ${first} to ${last}. ${hitLine}${roughNote} `,
      `Simulated price: ${price3(replay.priceUsed)} per $1 plus a ${Math.round(E.FEE * 100)}% fee, the best simulated quote for this size on an ordinary day. That price was set using these same years, so this chart shows what cover does to a bad year. It does not show whether the price was right. The next section does.`,
      replay.skippedYears.length ? ` Left out for missing data: ${replay.skippedYears.join(', ')}.` : ''),
  );
  drawReplayChart(h, chartHolder);
}

// ---------- did the price hold up: each year priced only from what came before it ----------

const perDollar = (x) => `$${x.toFixed(2)}`;

function forwardVerdict(fwd) {
  const n = fwd.rows.length;
  const years = `${n} ${n === 1 ? 'year' : 'years'}`;
  if (fwd.totalHits === 0) return `It never paid in these ${years}, so the seller kept every premium. That says little about the price: too few years to see a bad one.`;
  if (fwd.lossRatio > 1) return `At these prices the simulated seller paid out ${perDollar(fwd.lossRatio)} for every $1 it collected. The price was too low for these ${years}.`;
  return `The simulated seller paid out ${perDollar(fwd.lossRatio)} for every $1 it collected. It kept money over these ${years}, but that is too few years to say the price is right.`;
}

function forwardRow(h, r, fwd) {
  const lost = r.sellerNet < 0;
  const outcome = h.form.perDay ? `Paid on ${r.hits} of ${r.counted} days` : r.hits ? 'Paid' : 'Did not pay';
  return el('tr', { class: lost ? 'forward-lost' : '' },
    el('th', { scope: 'row', text: String(r.year) }),
    el('td', { class: 'num', text: price3(r.price) }),
    el('td', { text: outcome }),
    el('td', { class: 'num', text: `${lost ? '' : '+'}${money(r.sellerNet)}${lost ? ' lost' : ''}` }));
}

function renderForward(h) {
  const node = h.forwardNode;
  const title = el('h4', { text: 'Did the price hold up in past years?' });
  const size = h.form.lossPerEvent;
  if (!(size > 0)) {
    fill(node, title, el('p', { class: 'small-note', text: 'Enter a loss above zero to see this.' }));
    return;
  }
  const fwd = E.replayCoverForward(state.table, h.checked.contract, { side: h.checked.side, lossPerEvent: size, payoutPerEvent: size });
  h.forward = fwd;
  const check = hazardCheck(h.form.hazard);
  if (!fwd.rows.length) {
    fill(node, title,
      el('p', { text: 'There is not enough earlier weather data to price this window year by year.' }),
      check);
    return;
  }
  const n = fwd.rows.length;
  const stat = (label, value) => el('div', { class: 'stat' },
    el('span', { class: 'stat-value num', text: value }), el('span', { class: 'stat-label', text: label }));
  const history = fwd.rows[0].historyYears === fwd.rows[n - 1].historyYears
    ? `${fwd.rows[0].historyYears} earlier years` : `${fwd.rows[0].historyYears} to ${fwd.rows[n - 1].historyYears} earlier years`;
  fill(node, title,
    el('p', { text: `For each year we priced this cover ${fwd.leadDays} days before it started, using only weather from before that date. Then we checked what happened.` }),
    el('div', { class: 'stats stats-two' },
      stat('Paid out per $1 the seller collected', fwd.lossRatio === null ? 'n/a' : perDollar(fwd.lossRatio)),
      stat('Years the seller lost money', `${fwd.lostYears.length} of ${n}`)),
    el('p', { class: 'verdict', text: forwardVerdict(fwd) }),
    el('div', { class: 'forward-scroll' },
      el('table', { class: 'forward-table' },
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col', text: 'Year' }), el('th', { scope: 'col', text: 'Price per $1' }),
          el('th', { scope: 'col', text: 'What happened' }), el('th', { scope: 'col', text: 'Seller result' }))),
        el('tbody', {}, fwd.rows.map((r) => forwardRow(h, r, fwd))))),
    check,
    el('p', { class: 'small-note' },
      el('strong', { text: 'Simulated. Nobody sold or bought this cover. ' }),
      `Prices come from ${history} and the simulated makers' formula, with no forecast. The seller result leaves out the ${Math.round(E.FEE * 100)}% fee. The line itself was picked today, knowing these years, so this checks the price, not the choice of line. `,
      fwd.skippedYears.length ? `Left out for missing data: ${fwd.skippedYears.join(', ')}. ` : '',
      el('a', { href: 'prices.html', text: 'See the full price check.' })),
  );
}

// The same test across all 16 marked cities, for this kind of cover. Written by tools/price-check.mjs.
let priceCheck = null;
function loadPriceCheck() {
  priceCheck ??= fetch('./data/price-check.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return priceCheck;
}

function hazardCheck(hazardId) {
  const holder = el('p', { class: 'small-note hazard-check' });
  loadPriceCheck().then((data) => {
    const row = data?.byHazard?.find((x) => x.hazard === hazardId);
    if (!row) { holder.remove(); return; }
    const name = E.getHazard(hazardId).label.toLowerCase();
    const what = row.verdict === 'lost' ? 'These prices lost money on this kind of cover.'
      : row.verdict === 'kept' ? 'These prices kept a margin on this kind of cover.' : 'Too close to tell if these prices made money on this kind of cover.';
    holder.textContent = `Across the 16 marked cities, ${data.firstYear} to ${data.lastYear}, simple ${name} cover paid out ${perDollar(row.lossRatio)} per $1 collected. ${what}`;
  });
  return holder;
}

function drawReplayChart(h, holder) {
  const target = holder ?? h.replayNode.querySelector('.chart-holder');
  if (!target || !h.replay?.rows.length) return;
  fill(target, replayChart(h.replay, target.clientWidth || 320));
}

// ---------- who's on the other side ----------

function renderWho(h) {
  const hazard = E.getHazard(h.form.hazard);
  const form = h.form;
  const place = placeShort();
  const side = (key, heading, text) => el('div', { class: `who-side${form.side === key ? ' mine' : ''}` },
    el('p', { class: 'who-heading', text: heading }),
    el('p', { text }),
    form.side === key ? el('p', { class: 'who-you', text: 'This is the side your hedge takes.' }) : null);
  fill(h.whoNode, 
    el('h4', { text: 'Who’s on the other side' }),
    el('p', { class: 'who-event', text: `One event, two sides: ${hedgeSentence(form, place, 'yes').replace(/^Pays if /, 'whether ').replace(/^Pays for every( day that is not a)? /, 'every ').replace(/\.$/, '')}.` }),
    el('div', { class: 'who-sides' },
      side('yes', 'Gets paid if it happens', hazard.whoBuysYes),
      side('no', 'Gets paid if it does not', hazard.whoBuysNo)),
    h.otherSide ? el('p', { class: 'who-ai' }, el('strong', { text: 'For this hedge (AI estimate): ' }), h.otherSide) : null,
    el('p', { class: 'small-note', text: 'These are examples of who could take each side. Nobody has traded this. In this demo the other side is a simulated market maker.' }),
  );
}

// ---------- odds today ----------

function ensembleForPlace() {
  if (!state.forecast) {
    const { lat, lon } = state.place;
    state.forecast = E.fetchEnsemble({ lat, lon, tz: state.table?.tz }).catch(() => null);
  }
  return state.forecast;
}

function sideChance(p, side) {
  return side === 'no' ? 1 - p : p;
}

function oddsSource(fair) {
  const years = fair.years === 1 ? '1 year' : `${fair.years} years`;
  if (fair.source === 'forecast') {
    return `From today's forecast: ${Math.round(fair.membersP * 100)}% of ${fair.n} forecast runs reach it.`;
  }
  if (fair.source === 'blend') {
    return `A mix of today's forecast runs (${pct(fair.membersP)}) and the historical rate (${pct(fair.climateP)}, ${years} of past weather). The forecast counts for ${Math.round(fair.w * 100)}%.`;
  }
  return `Historical rate: how often this happened in ${years} of past weather at this place.${NO_FORECAST ? ` ${PAST_ONLY}` : ''}`;
}

const AGG_POINT = new Set(['max', 'min']);

function renderLive(h) {
  const hedge = h.checked;
  const token = (h.liveToken = {});
  const today = new Date();
  let fair;
  try {
    fair = E.fairValue(state.table, hedge.contract, today, null);
  } catch {
    fair = null;
  }
  h.fair = fair;
  const title = el('h4', { text: 'Odds today' });
  if (!fair || fair.p === null) {
    fill(h.liveNode, title, el('p', { class: 'problem', text: 'There is not enough data at this place to put odds on this window.' }));
    return;
  }
  const inRange = fair.leadDays + fair.days <= 16;
  const paint = (current, extra) => {
    if (token !== h.liveToken) return;
    h.fair = current;
    const start = new Date(`${current.startDate}T00:00:00Z`);
    const lead = current.leadDays === 0 ? 'This window starts today.'
      : `This window next starts ${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}, ${start.getUTCFullYear()}, ${current.leadDays} days from now.`;
    fill(h.liveNode, 
      title,
        el('p', { class: 'odds' },
        el('span', { class: 'odds-value num', text: pct(sideChance(current.p, h.form.side)) }),
        el('span', { class: 'odds-label', text: `${h.form.side === 'no' ? ' chance this pays (it does not happen)' : ' chance this pays'}${h.form.perDay ? ', on any one day' : ''}` })),
      el('p', { text: inRange || NO_FORECAST ? lead : `Too far out for a forecast; this is the historical rate. ${lead}` }),
      el('p', { class: 'small-note', text: oddsSource(current) }),
      extra || null,
    );
  };
  if (NO_FORECAST) {
    paint(fair);
    return;
  }
  if (inRange) {
    paint(fair, el('p', { class: 'loading small-note', text: 'Checking today’s forecast.' }));
    ensembleForPlace().then((forecast) => {
      if (token !== h.liveToken) return;
      if (!forecast) {
        paint(fair, el('p', { class: 'small-note', text: 'The forecast did not load, so this is the historical rate.' }));
        return;
      }
      paint(E.fairValue(state.table, hedge.contract, today, forecast));
    });
    return;
  }
  // The window as a whole is too far out. If part of it is the next two weeks, show that part from the forecast too.
  const hazard = E.getHazard(hedge.hazard);
  const nowMonth = today.getUTCMonth() + 1;
  const covers = hedge.monthFrom <= (hedge.monthTo ?? hedge.monthFrom)
    ? nowMonth >= hedge.monthFrom && nowMonth <= (hedge.monthTo ?? hedge.monthFrom)
    : nowMonth >= hedge.monthFrom || nowMonth <= hedge.monthTo;
  const nearOk = hedge.days === 'season' && covers && AGG_POINT.has(hazard.agg);
  if (!nearOk) {
    paint(fair);
    return;
  }
  const holder = el('p', { class: 'near small-note', text: 'Checking the forecast for the next two weeks.' });
  paint(fair, holder);
  ensembleForPlace().then((forecast) => {
    if (token !== h.liveToken) return;
    if (!forecast) { holder.textContent = 'The forecast for the next two weeks did not load.'; return; }
    const near = E.fairValue(state.table, {
      hazard: hedge.hazard, threshold: hedge.threshold, startDate: forecast.start, days: NEAR_FORECAST_DAYS,
      ...(hedge.dows ? { dows: hedge.dows } : {}),
    }, forecast.start, forecast);
    if (near.membersP === null) { holder.textContent = 'The forecast for the next two weeks did not load.'; return; }
    holder.textContent = `Next ${NEAR_FORECAST_DAYS} days only, from today's forecast: ${pct(sideChance(near.membersP, 'yes'))} of ${forecast.members.length} forecast runs reach this line.`;
  });
}

// ---------- simulated quotes ----------

function stopQuotes(h) {
  if (h.quoteRun) {
    h.quoteRun.timers.forEach(clearTimeout);
    clearInterval(h.quoteRun.ticker);
    h.quoteRun = null;
  }
}

function quotePrice(q, side) {
  return side === 'no' ? 1 - q.bid : q.ask;
}

// All-in price against the chance this side pays: what the maker's charge looks like in plain terms.
function markupLine(fair, side, allIn) {
  const chance = fair?.p == null ? null : side === 'no' ? 1 - fair.p : fair.p;
  if (!chance) return null;
  const basis = fair.source === 'climate' ? 'the historical rate' : 'the estimated chance';
  return el('span', { class: 'quote-num quote-markup' }, `about ${(allIn / chance).toFixed(1)}x ${basis}`);
}

// A maker dearer than the best quote can be over the limit when the best one isn't. Say so on that line.
// fullCost is what this maker would charge for the whole size, so a part fill compares like with like.
function quoteLimitNote(fullCost, replay) {
  const share = E.quoteCostShare(fullCost, replay);
  if (share === null || share <= E.MAX_COST_SHARE) return null;
  return el('span', { class: 'quote-num quote-over' }, `${pct(share)} of the worst year here, above our limit of half${share >= 1 ? ', and more than that whole year\u2019s loss' : ''}`);
}

function renderQuotes(h) {
  stopQuotes(h);
  fill(h.quotesNode, 
    el('h4', { text: 'Quotes' }),
    costWarning(h),
    el('p', { text: `Ask four simulated market makers for ${money(h.form.lossPerEvent)} of cover${h.form.perDay ? ' per day' : ''}.` }),
    el('div', { class: 'quote-start' },
      el('button', {
        class: 'btn solid', type: 'button', disabled: !h.fair || h.fair.p === null || !(h.form.lossPerEvent > 0),
        onclick: () => startQuotes(h), text: 'Get quotes',
      })),
    h.form.lossPerEvent > 0 ? null : el('p', { class: 'small-note', text: 'Enter a loss above zero to ask for quotes.' }),
  );
}

function startQuotes(h) {
  stopQuotes(h);
  const hedge = h.checked;
  const side = hedge.side;
  const size = hedge.lossPerEvent;
  // Paying per day, the premium is charged on every day that counts.
  const perDay = Boolean(hedge.contract.perDay);
  const countedDays = perDay ? Math.max(1, h.fair.seasonDays ?? 1) : 1;
  h.quoteCount++;
  const seed = E.hashSeed(`${state.place.name}|${JSON.stringify(hedge.contract)}|${side}|${size}|${h.quoteCount}`);
  const quotes = E.quoteRFQ(hedge.contract, h.fair, { size, side }, E.makeRng(seed));
  const began = performance.now();
  const run = { timers: [], ticker: null, quotes, arrived: new Set(), accepted: null };
  h.quoteRun = run;

  const list = el('ul', { class: 'quote-list' });
  const status = el('p', { class: 'small-note', role: 'status', text: 'Waiting for replies.' });
  const rows = quotes.map((q) => {
    const row = el('li', { class: 'quote waiting' });
    list.append(row);
    return { q, row };
  });
  const again = el('button', { class: 'link-btn on-paper', type: 'button', onclick: () => startQuotes(h), text: 'Ask again' });
  fill(h.quotesNode, 
    el('h4', { text: 'Quotes' }),
    costWarning(h),
    el('p', { text: `${money(size)} of cover${perDay ? ' per day' : ''}, ${side === 'no' ? 'paying if it does not happen' : 'paying if it happens'}. Simulated market makers only.` }),
    list, status);

  const paintWaiting = () => {
    const elapsed = performance.now() - began;
    for (const { q, row } of rows) {
      if (run.arrived.has(q.mm)) continue;
      const left = Math.max(0, q.responseMs - elapsed) / 1000;
      fill(row, 
        el('span', { class: 'quote-mm', text: q.mm }),
        el('span', { class: 'quote-style', text: q.style }),
        el('span', { class: 'quote-wait num', text: `replying in ${left.toFixed(1)} s` }));
    }
  };

  const paintAll = () => {
    const live = rows.filter(({ q }) => run.arrived.has(q.mm) && !q.declined);
    const done = run.arrived.size === rows.length;
    let best = null;
    for (const { q } of live) {
      if (!best || quotePrice(q, side) < quotePrice(best, side) - 1e-9
        || (Math.abs(quotePrice(q, side) - quotePrice(best, side)) < 1e-9 && q.maxSize > best.maxSize)) best = q;
    }
    for (const { q, row } of rows) {
      if (!run.arrived.has(q.mm)) continue;
      if (q.declined) {
        row.className = 'quote declined';
        fill(row, 
          el('span', { class: 'quote-mm', text: q.mm }),
          el('span', { class: 'quote-style', text: q.style }),
          el('span', { class: 'quote-declined', text: `Declined. ${q.reason}.` }));
        continue;
      }
      const price = quotePrice(q, side);
      const filled = Math.min(size, q.maxSize);
      const cost = E.quoteCost(price, q.feePerDollar, filled, countedDays);
      const isBest = q === best;
      const accepted = run.accepted === q;
      row.className = `quote${isBest ? ' best' : ''}${accepted ? ' accepted' : ''}`;
      fill(row, 
        el('span', { class: 'quote-mm', text: q.mm }),
        el('span', { class: 'quote-style', text: isBest ? (done ? 'Best price' : 'Best so far') : q.style }),
        el('span', { class: 'quote-nums' },
          el('span', { class: 'quote-num' }, el('b', { class: 'num', text: price3(price) }), ' per $1 + ', el('b', { class: 'num', text: price3(q.feePerDollar) }), ' fee'),
          el('span', { class: 'quote-num' }, 'max ', el('b', { class: 'num', text: money(q.maxSize) })),
          markupLine(h.fair, side, price + q.feePerDollar),
          el('span', { class: 'quote-num' }, 'cost ', el('b', { class: 'num', text: money(cost) }),
            ` for ${money(filled)}${perDay ? ` a day over ${countedDays} days` : ''}, with fee`),
          quoteLimitNote(cost * (size / filled), h.replay)),
        accepted
          ? el('span', { class: 'quote-done', text: 'Accepted. Simulated.' })
          : el('button', {
            class: `btn small ${isBest ? 'solid' : 'outline'}`, type: 'button', disabled: Boolean(run.accepted),
            onclick: () => {
              run.accepted = q;
              addPosition(h, q, price, filled, cost, perDay ? countedDays : null);
              paintAll();
            },
            text: 'Accept',
          }));
    }
    if (done) {
      const declined = rows.filter(({ q }) => q.declined).length;
      fill(status, 
        live.length
          ? `All replies are in${declined ? `, ${declined} declined` : ''}. Prices are from simulated market makers, and accepting moves no money. `
          : 'Every simulated market maker declined. ',
        again);
    }
  };

  paintWaiting();
  run.ticker = setInterval(() => {
    paintWaiting();
    if (run.arrived.size === rows.length) clearInterval(run.ticker);
  }, 100);
  for (const { q } of rows) {
    run.timers.push(setTimeout(() => {
      run.arrived.add(q.mm);
      paintAll();
    }, q.responseMs));
  }
}

// ---------- simulated positions ----------

function addPosition(h, q, price, filled, cost, countedDays) {
  state.positions.unshift({
    id: ++state.positionId,
    sentence: hedgeSentence(h.form, placeShort()),
    maker: q.mm,
    price,
    fee: q.feePerDollar,
    filled,
    cost,
    countedDays,
  });
  renderPositions();
}

function renderPositions() {
  const node = $('positions');
  node.hidden = state.positions.length === 0;
  fill(node, 
    el('h3', { class: 'section-title', text: 'Your simulated positions' }),
    el('p', { class: 'small-note', text: 'Simulated. No account, no payment, nothing was traded, and these go away when you close the page.' }),
    el('ul', { class: 'position-list' }, state.positions.map((p) => el('li', {},
      el('p', { text: p.sentence }),
      el('p', { class: 'small-note', text: `Simulated: ${money(p.filled)} of cover${p.countedDays ? ` a day over ${p.countedDays} days` : ''} from ${p.maker} at ${price3(p.price)} per $1 plus ${price3(p.fee)} fee, ${money(p.cost)} in made-up money.` }),
      el('button', {
        class: 'link-btn on-paper', type: 'button', text: 'Remove',
        onclick: () => {
          state.positions = state.positions.filter((x) => x.id !== p.id);
          renderPositions();
        },
      })))),
  );
}

// ---------- start ----------

async function loadCities() {
  try {
    const res = await fetch('./data/cities.json');
    if (!res.ok) throw new Error(String(res.status));
    const all = await res.json();
    state.cities = all.filter((c) => c && c.data !== false && /^[a-z0-9-]+$/.test(c.id));
  } catch {
    state.cities = [];
    setFinderMsg('The city list did not load. Search for a place instead.');
  }
  fill($('cityList'), ...state.cities.map((c) => el('li', {},
    el('button', { type: 'button', class: 'city-link', text: c.name, onclick: () => pickCity(c) }))));
}

function init() {
  const examples = $('examples');
  for (const name of EXAMPLES) {
    examples.append(el('button', {
      type: 'button', class: 'example', text: name,
      onclick: () => {
        $('business').value = name;
        submitBusiness();
      },
    }));
  }
  $('bizForm').addEventListener('submit', (e) => {
    e.preventDefault();
    submitBusiness();
  });
  $('closeSheet').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('sheet').hidden && !e.target.closest?.('.finder')) closeSheet();
  });
  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      applyMapShift();
      state.hedges.forEach((h) => drawReplayChart(h));
    }, 160);
  });
  initSearch();
  loadCities().then(initMap);
}

init();
