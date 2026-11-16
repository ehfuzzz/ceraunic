// Settlement check page. Reads ./data/backtest.json and shows what it says, without spin.
const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
  for (const kid of kids) if (kid !== null && kid !== undefined) n.append(kid);
  return n;
};
const td = (content, cls) => { const t = el('td', cls ? { class: cls } : {}); if (content instanceof Node) t.append(content); else t.textContent = content ?? ''; return t; };
const has = (x) => x !== null && x !== undefined && Number.isFinite(x);
const pc = (x, dp = 0) => (has(x) ? (x * 100).toFixed(dp) + '%' : 'n/a');
const range = (ci, dp = 0) => (Array.isArray(ci) ? `${(ci[0] * 100).toFixed(dp)} to ${(ci[1] * 100).toFixed(dp)}%` : '');
const withCi = (x, ci, dp = 0) => (has(x) ? `${pc(x, dp)} (${range(ci, dp)})` : 'n/a');

const LABEL = { heat: 'Hot day', cold: 'Cold day', wet: 'Wet day', dry: 'Dry week', snow: 'Snow day' };
const DEF = {
  heat: 'High temperature at or above the station\'s own 90th percentile line (the line is set per city).',
  cold: 'Low temperature at or below the station\'s own 10th percentile line (set per city).',
  wet: '10 mm of rain or more in a day.',
  dry: '7 days in a row with 1 mm of rain or less in total.',
  snow: '1 cm of snow or more in a day. Tested only where there are at least 11 snow days.',
};
const GRID_NOTE = 'Grid data here is NASA POWER: daily values, one grid cell about 50 km wide (0.5 by 0.625 degrees). That is coarser than the data in our first run of this check, and one cell is compared with one station.';
const BURST_NONE = 'Rain bursts: not available on daily data. NASA POWER gives one value per day, so the hourly check from our first run cannot be redone here. The demo does not offer burst contracts.';
const ORDER = ['heat', 'cold', 'wet', 'dry', 'snow'];

async function load() {
  const state = $('state');
  let data = null;
  try {
    const res = await fetch('./data/backtest.json', { cache: 'no-cache' });
    if (res.ok) data = await res.json();
  } catch { /* handled below */ }
  if (!data || !Array.isArray(data.rows) || !data.pooled) {
    state.replaceChildren(el('h2', { text: 'Results did not load' }), el('p', { text: 'The results file did not load, so there is nothing to show. Try again in a moment.' }));
    return;
  }
  state.hidden = true;
  $('results').hidden = false;
  render(data);
}

// The rule written before the numbers were computed: lower bound of P(model pays | station pays), months interval.
function reading(pool) {
  const lows = ['shift0', 'aligned'].map((k) => pool?.[k]?.ci_year_month?.p_model_given_station?.[0]).filter(has);
  if (!lows.length) return { key: 'none', text: 'n/a', low: null };
  const low = Math.max(...lows);
  if (low >= 0.8) return { key: 'good', text: 'Tracks the station', low };
  if (low >= 0.5) return { key: 'mid', text: 'Partly', low };
  return { key: 'bad', text: 'Does not track', low };
}

function render(d) {
  renderAnswer(d);
  renderPooled(d);
  renderSecond(d);
  renderBurst(d);
  renderRows(d);
}

function burstVerdict(d) {
  const st = (d.rain_burst?.stations || []).filter((s) => s.usable && s.P_model_r1h_ge10_given_gauge_ge10);
  const ny = st.find((s) => s.city === 'newyork')?.P_model_r1h_ge10_given_gauge_ge10;
  const mi = st.find((s) => s.city === 'miami')?.P_model_r1h_ge10_given_gauge_ge10;
  return { ny, mi, cannot: Boolean(ny && mi && ny.p < 0.5 && mi.p < 0.5) };
}

function renderAnswer(d) {
  const box = $('answer');
  const rows = d.rows;
  const notEnough = rows.filter((r) => r.status === 'not_enough_data').length;
  const cities = new Set(rows.filter((r) => r.status === 'ok').map((r) => r.city));
  const noTest = [...new Set(rows.map((r) => r.city))].filter((c) => !rows.some((r) => r.city === c && r.status === 'ok'));
  const verdicts = ORDER.map((k) => ({ k, pool: d.pooled[k], v: reading(d.pooled[k]) })).filter((x) => x.pool && x.v.key !== 'none');
  const bad = verdicts.filter((x) => x.v.key !== 'good');
  const bv = burstVerdict(d);
  const wet = d.pooled.wet?.aligned || d.pooled.wet?.shift0;

  const lead = bad.length
    ? 'Often, yes. Settling on NASA POWER grid data would often have paid differently from settling on the nearest station.'
    : 'In these tests the two mostly paid together, but read the limits below.';
  box.replaceChildren(el('p', { class: 'lead', text: lead }),
    el('p', { class: 'hint', text: GRID_NOTE }));

  const days = el('p', {}, 'Counted over all days, the two differ on only a small share of days, because these events are rare. ',
    'On the days when at least one of them pays, they differ much more often: ',
    ...ORDER.filter((k) => d.pooled[k]).flatMap((k, i, arr) => {
      const p = k === 'wet' ? d.pooled[k].aligned || d.pooled[k].shift0 : d.pooled[k].shift0;
      return [`${LABEL[k].toLowerCase()} ${pc(p.mismatch_share_of_pay_days)}${k === 'snow' ? ' (one city)' : ''}`, i < arr.length - 1 ? ', ' : '. '];
    }), 'For wet days the figure is with the day label lined up; as dated it is higher.');
  box.append(days);

  const ul = el('ul');
  for (const x of verdicts) {
    const p = x.pool.shift0;
    ul.append(el('li', {}, el('b', { text: `${LABEL[x.k]}: ` }),
      `when the station pays, the model data pays ${pc(p.p_model_given_station)} of the time (${range(p.ci_year_month.p_model_given_station)}) across ${p.n_cities} ${p.n_cities === 1 ? 'city' : 'cities'}. Reading: ${x.v.text.toLowerCase()}.` +
      (p.n_cities < 3 ? ' Too few cities to say more.' : '')));
  }
  box.append(ul);

  if (!d.rain_burst) {
    box.append(el('p', { text: BURST_NONE }));
  } else if (bv.cannot) {
    box.append(el('p', {}, el('b', { text: 'Rain bursts: the model smooths them. Burst contracts cannot settle on this data as is, so this demo does not offer them. ' }),
      `When a real gauge recorded 10 mm or more in one hour, the model showed 10 mm or more in any hour that day only ${pc(bv.ny.p)} of the time in New York and ${pc(bv.mi.p)} in Miami.`));
  } else if (bv.ny && bv.mi) {
    box.append(el('p', { text: `Rain bursts: model matched a gauge's 10 mm hour ${pc(bv.ny.p)} of the time in New York and ${pc(bv.mi.p)} in Miami.` }));
  }

  const sec = d.pooled.ctl_wet?.second_vs_first;
  if (sec) {
    box.append(el('p', {}, 'A mismatch does not say which source is right. Stations disagree with each other too: a second station near the same city still misses ',
      el('b', { text: `${pc(1 - sec.p_model_given_station)}` }), ' of the first station\'s wet days.'));
  }
  const moved = new Set(rows.filter((r) => r.status === 'ok' && r.same_station_as_first_study === false).map((r) => r.city));
  if (moved.size) box.append(el('p', { text: `Some stations differ from our first run of this check, because only the station data already on hand was used: ${[...moved].map(cap).join(', ')}. Those rows are marked.` }));
  box.append(el('p', {}, `Where this test could not run: ${notEnough} of ${rows.length} city-and-contract rows are marked "not enough data" because the station data on hand is thin or missing outside the US` +
    (noTest.length ? `, and ${noTest.map(cap).join(' and ')} ${noTest.length === 1 ? 'has' : 'have'} no testable contract at all` : '') + `. Only ${cities.size} of ${new Set(rows.map((r) => r.city)).size} cities have at least one testable row. That is a limit of the free data, not proof that those cities lack stations. All rows are listed below.`));
  if (bad.length) box.append(el('p', { text: 'Bad news for us, said plainly: on this evidence, settling on NASA POWER grid data for a city would not match a station closely enough to promise buyers the same payouts. That does not say which one is right. Any live contract would need a settlement source chosen and tested for that market first.' }));
  void wet;
}
const cap = (s) => (s === 'saopaulo' ? 'Sao Paulo' : s === 'newyork' ? 'New York' : s === 'mexicocity' ? 'Mexico City' : s[0].toUpperCase() + s.slice(1));

function pooledRow(label, p, v, flagged, sub) {
  const tr = el('tr');
  const cityN = p.n_cities;
  tr.append(td(label, 'wrapok'), td(String(cityN)),
    td(withCi(p.mismatch, p.ci_year_month.mismatch, 1)),
    td(`${pc(p.mismatch_share_of_pay_days)}${sub ? '' : ''}`),
    td(el('span', {}, `${pc(p.p_model_given_station)} `, el('span', { class: 'hint', text: `(months ${range(p.ci_year_month.p_model_given_station)}; cities + months ${range(p.ci_city_and_year_month.p_model_given_station)})` }))),
    td(withCi(p.p_station_given_model, p.ci_year_month.p_station_given_model)),
    td(flagged ? `${pc(flagged.p_model_given_station)} (${range(flagged.ci_year_month.p_model_given_station)}; ${range(flagged.ci_city_and_year_month.p_model_given_station)}) over ${flagged.n_cities} cities` : '-', 'wrapok'),
    td(v ? el('span', { class: `pill ${v.key}`, text: v.text }) : ''));
  return tr;
}

function renderPooled(d) {
  const tb = $('pooled').tBodies[0];
  const out = [];
  for (const k of ORDER) {
    const pool = d.pooled[k];
    if (!pool?.shift0) continue;
    const v = reading(pool);
    const showAligned = pool.aligned && pool.aligned.n_days !== pool.shift0.n_days || (pool.aligned && Math.abs(pool.aligned.p_model_given_station - pool.shift0.p_model_given_station) > 0.005);
    out.push(pooledRow(`${LABEL[k]} (as dated)`, pool.shift0, v, pool.shift0_no_flagged && pool.shift0_no_flagged.n_cities !== pool.shift0.n_cities ? pool.shift0_no_flagged : null));
    if (showAligned) out.push(pooledRow(`${LABEL[k]} (day label lined up)`, pool.aligned, null, pool.aligned_no_flagged && pool.aligned_no_flagged.n_cities !== pool.aligned.n_cities ? pool.aligned_no_flagged : null));
    if (k === 'snow') out[out.length - 1].append();
  }
  tb.replaceChildren(...out);
}

function renderSecond(d) {
  const tb = $('second').tBodies[0];
  const rows = [];
  for (const k of ORDER) {
    const c = d.pooled['ctl_' + k];
    if (!c?.second_vs_first || !c?.model_vs_first) continue;
    const s = c.second_vs_first, m = c.model_vs_first;
    const tr = el('tr');
    tr.append(td(LABEL[k], 'wrapok'), td(String(s.n_cities)), td(withCi(s.p_model_given_station, s.ci_year_month.p_model_given_station)), td(withCi(m.p_model_given_station, m.ci_year_month.p_model_given_station)),
      td(withCi(s.mismatch, s.ci_year_month.mismatch, 1)), td(withCi(m.mismatch, m.ci_year_month.mismatch, 1)));
    rows.push(tr);
  }
  tb.replaceChildren(...rows);
  const w = d.pooled.ctl_wet?.second_vs_first;
  if (!rows.length) {
    $('second').closest('.scroll').hidden = true;
    $('second-text').textContent = 'Not redone in this run: the second stations used in our first run are not in the station data on hand. Stations can disagree with each other too, so a mismatch with the grid data does not prove either one wrong.';
    return;
  }
  $('second-text').textContent = w ? `If one station were the clean truth, a second station next to it would agree with it. It mostly does, but not fully: on wet days, the second station pays on ${pc(w.p_model_given_station)} of the first station's wet days, so it misses ${pc(1 - w.p_model_given_station)}. A mismatch with the model therefore does not prove the model is wrong.` : '';
}

function renderBurst(d) {
  const box = $('burst');
  if (!d.rain_burst) {
    box.replaceChildren(el('p', { text: BURST_NONE }));
    return;
  }
  const st = (d.rain_burst?.stations || []);
  const bv = burstVerdict(d);
  const usable = st.filter((s) => s.usable && s.P_model_r1h_ge10_given_gauge_ge10);
  const unused = st.filter((s) => !usable.includes(s));
  const lead = bv.cannot
    ? 'Burst contracts cannot settle on this data as is, so this demo does not offer them. The model smooths short, heavy rain: when a gauge recorded 10 mm or more in one hour, the model showed the same on the day only a minority of the time.'
    : 'Result of the rain-burst check, by station.';
  box.replaceChildren(el('p', { text: lead }),
    el('p', { class: 'hint', text: 'Hourly gauge readings (NOAA Global Hourly, 2022 to 2024) against the model\'s hourly rain at the same place. The test: on days when the gauge showed 10 mm or more in one hour, did the model show 10 mm or more in any hour that day? It is a point against a grid cell, so some gap is expected, but a model this flat cannot trigger on what a gauge sees. A lower model trigger catches more, but it would no longer mean the same event. Radar was not tested.' }));
  const hdr = ['Station', 'Gauge days at 10 mm+ in an hour', 'Model hour 10 mm+ on those days', 'Model hour 5 mm+', 'Model day total 10 mm+', 'Biggest model hour on top-20 gauge days, share of gauge peak'];
  const tb = el('tbody');
  const f = (o) => (o && has(o.p) ? `${pc(o.p)}, ${o.k} of ${o.n} (${range(o.ci)})` : 'n/a');
  for (const s of usable) {
    const r = s.top20?.ratio_day_peak;
    const tr = el('tr');
    tr.append(td(`${s.station}, ${cap(s.city)}${s.gauge_hour_coverage < 0.5 ? ' (thin: few hourly rows)' : ''}`, 'wrapok'),
      td(String(s.days_gauge_ge10 ?? s.P_model_r1h_ge10_given_gauge_ge10.n)), td(f(s.P_model_r1h_ge10_given_gauge_ge10), 'wrapok'), td(f(s.P_model_r1h_ge5_given_gauge_ge10), 'wrapok'),
      td(f(s.P_model_daytotal_ge10_given_gauge_ge10), 'wrapok'), td(r ? `${pc(r.median)} (${range(r.ci)})` : 'n/a', 'wrapok'));
    tb.append(tr);
  }
  const table = el('table', { style: 'min-width:820px' }, el('thead', {}, el('tr', {}, ...hdr.map((t, i) => el('th', i ? { class: 'wrapok', text: t } : { text: t })))), tb);
  box.append(el('div', { class: 'scroll' }, table));
  if (unused.length) box.append(el('p', { class: 'hint', text: `Not used: ${unused.map((s) => cap(s.city)).join(', ')} (no usable one-hour gauge rows). No city outside the US has a full hourly gauge check here.` }));
}

function renderRows(d) {
  const sel = $('f-contract');
  sel.replaceChildren(el('option', { value: 'all', text: 'All contracts' }), ...ORDER.map((k) => el('option', { value: k, text: LABEL[k] })));
  $('defs').replaceChildren(...ORDER.flatMap((k) => [el('dt', { text: LABEL[k] }), el('dd', { text: DEF[k] })]));
  const draw = () => {
    const f = sel.value, aligned = $('f-align').value === 'aligned';
    const rows = d.rows.filter((r) => f === 'all' || r.contract === f)
      .sort((a, b) => a.name.localeCompare(b.name) || ORDER.indexOf(a.contract) - ORDER.indexOf(b.contract));
    $('rows').tBodies[0].replaceChildren(...rows.map((r) => {
      const tr = el('tr');
      const station = r.station_name ? `${r.station_name}, ${r.distance_km} km` : '';
      const flags = (r.flags || []).map((x) => x.replace('station rain failed a sanity check: ', 'Rain flag: ').replace('station over 20 km from city point', 'Station over 20 km away'));
      if (r.status !== 'ok') {
        const why = r.status === 'not_enough_data' ? 'Not enough data' : 'Does not apply';
        tr.className = 'declined';
        tr.append(td(`${r.name}`), td(LABEL[r.contract]), td(''), td(station, 'wrapok'), el('td', { colspan: '6', class: 'na wrapok' }, el('span', { class: 'pill', text: why }), ` ${r.reason || ''}`),
          td(flags.join('; '), 'wrapok'));
        return tr;
      }
      const m = aligned && r.aligned ? r.aligned : r;
      const shiftNote = aligned && r.aligned ? `Station day moved by ${r.aligned_shift >= 0 ? '+' : ''}${r.aligned_shift}. ` : '';
      const ci = (k) => (aligned && r.aligned ? r.aligned[k + '_ci'] : r[k + '_ci']);
      tr.append(td(r.name + (r.flags?.some((x) => x.startsWith('station rain failed')) && ['wet', 'dry'].includes(r.contract) ? ' (rain flag)' : '')), td(LABEL[r.contract]), td(`${r.threshold} ${r.unit}`), td(station, 'wrapok'),
        td(pc(m.base_rate_station, 1)), td(pc(m.base_rate_model, 1)), td(withCi(m.mismatch, ci('mismatch'), 1), 'wrapok'),
        td(withCi(m.p_model_given_station, ci('p_model_given_station')), 'wrapok'), td(withCi(m.p_station_given_model, ci('p_station_given_model')), 'wrapok'),
        td(String(m.n_days)), td(shiftNote + flags.join('; '), 'wrapok'));
      return tr;
    }));
  };
  sel.addEventListener('change', draw);
  $('f-align').addEventListener('change', draw);
  draw();
}

load();
