// Start-up. Decides where the venue API lives, then starts the screens.
//
//  - Static demo build (index.html says <meta name="venue-mode" content="static">): there is no server. The venue
//    engine runs in this page (local-api.js); no /api request is made at all.
//  - Otherwise ("auto"): ask the page's own origin once (GET /api/state). If a venue server answers, use it, as
//    before. If nothing answers and the engine files are next to this page, fall back to the in-page engine; if they
//    are not, say so.
import { useLocalApi, mode } from './lib.js';

const note = document.getElementById('boot-note');
const say = (text, bad = false) => {
  if (!note) return;
  note.textContent = text;
  note.className = bad ? 'state state-error' : 'state state-loading';
  if (bad) note.setAttribute('role', 'alert');
};

// state.mode is "live" on a testnet server; a server that does not say is a replay on past weather.
async function serverAnswers() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) return false;
    const data = await res.json();
    mode.live = data?.mode === 'live';
    return typeof (data?.simDate ?? data?.today) === 'string';
  } catch {
    return false;
  }
}

// Run the engine in the page. The engine files sit in ./engine (written by tools/build-static.mjs).
async function startLocal() {
  const [{ Venue }, { VenueError }, loader, { createLocalApi }] = await Promise.all([
    import('./engine/venue/src/venue.js'),
    import('./engine/venue/src/util.js'),
    import('./engine/venue/src/loader.js'),
    import('./local-api.js'),
  ]);
  const api = createLocalApi({ Venue, VenueError, loader });
  useLocalApi(api.request);

  // "Loading weather for Miami" while a place's table is on its way (shown only if it takes a moment).
  const line = document.getElementById('load-note');
  let names = new Map(), timer = 0;
  api.watchLoading((ids) => {
    clearTimeout(timer);
    if (!ids.length) { line.hidden = true; line.textContent = ''; return; }
    timer = setTimeout(() => {
      line.textContent = `Loading weather for ${ids.map((id) => names.get(id) ?? id).join(', ')}…`;
      line.hidden = false;
    }, 120);
  });
  await api.ready;
  names = new Map(loader.readPlaces().map((c) => [c.id, c.name ?? c.id]));
  document.getElementById('demo-line').hidden = false; // the line inside the More menu
  return api;
}

async function start() {
  const flag = document.querySelector('meta[name="venue-mode"]')?.content;
  let local = flag === 'static';
  if (!local) local = !(await serverAnswers());
  if (local) {
    say('Loading the venue…');
    try { await startLocal(); } catch (error) {
      say(flag === 'static' ? `The venue could not start in this page. ${error.message}` : 'The venue server did not answer. Is it running?', true);
      return;
    }
  }
  const { mountGuide } = await import('./guide.js');
  const app = await import('./app.js');
  void app;
  if (local) mountGuide();
}

start().catch((error) => say(`The page could not start. ${error.message}`, true));
