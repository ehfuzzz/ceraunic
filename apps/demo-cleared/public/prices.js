// Price check page. Reads ./data/price-check.json, written by tools/price-check.mjs, and shows what it says, losses first.
import * as E from './engine.js';

const $ = (id) => document.getElementById(id);
const dollars = (x) => `$${x.toFixed(2)}`;
const READINGS = {
  lost: ['Lost money', 'pill bad'],
  close: ['Too close to tell', 'pill mid'],
  kept: ['Kept a margin', 'pill good'],
};

function td(text, cls) {
  const cell = document.createElement('td');
  cell.textContent = text;
  if (cls) cell.className = cls;
  return cell;
}

function reading(verdict) {
  const [text, cls] = READINGS[verdict];
  const cell = document.createElement('td');
  const pill = document.createElement('span');
  pill.className = cls;
  pill.textContent = text;
  cell.append(pill);
  return cell;
}

function fillRows(id, rows, cells) {
  const body = $(id).tBodies[0];
  body.replaceChildren(...rows.map((row) => {
    const tr = document.createElement('tr');
    tr.append(...cells(row));
    return tr;
  }));
}

function para(text, cls) {
  const p = document.createElement('p');
  p.textContent = text;
  if (cls) p.className = cls;
  return p;
}

const listWords = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);

function answer(d, names) {
  const span = `${d.firstYear} to ${d.lastYear}`;
  const count = d.lastYear - d.firstYear + 1;
  const o = d.overall;
  const hazardName = (id) => E.getHazard(id).label.toLowerCase();
  const lost = d.byHazard.filter((h) => h.verdict === 'lost');
  const over = d.byHazard.filter((h) => h.verdict === 'close' && h.lossRatio > 1);
  const worstYear = d.byYear.reduce((a, b) => (b.lossRatio > a.lossRatio ? b : a));
  const parts = [
    para(`On the ${d.cities} marked cities, ${span}, the simulated seller paid out ${dollars(o.lossRatio)} for every $1 it collected (rough range ${dollars(o.low)} to ${dollars(o.high)}). That is ${count} test years on one free data set, against a buyer with no view of the weather.`, 'lead'),
  ];
  if (lost.length) parts.push(para(`Where it lost: ${listWords(lost.map((h) => `${hazardName(h.hazard)} cover (${dollars(h.lossRatio)} per $1)`))}.`));
  if (over.length) parts.push(para(`Over $1 but too close to tell: ${listWords(over.map((h) => `${hazardName(h.hazard)} cover (${dollars(h.lossRatio)} per $1)`))}.`));
  parts.push(para(`Worst year: ${worstYear.year}, at ${dollars(worstYear.lossRatio)} per $1. Dearest city for the seller: ${names[d.byCity[0].city] ?? d.byCity[0].city}, at ${dollars(d.byCity[0].lossRatio)} per $1.`));
  if (d.sameYearsLossRatio !== null) parts.push(para(`Pricing a year with that year still in the history makes the result look better: the same kind of book then paid ${dollars(d.sameYearsLossRatio)} per $1. The ten-year chart on the map page has this same flaw, so read it for what cover does to a bad year, not for whether the price is right.`));
  parts.push(para('None of this says the prices work, or that a real seller would make money. It is a simulation, and nobody has traded.'));
  return parts;
}

async function init() {
  $('vault-cash').textContent = `$${E.SIM_VAULT_CASH.toLocaleString('en-US')}`;
  let d;
  let cities;
  try {
    const [a, b] = await Promise.all([fetch('./data/price-check.json'), fetch('./data/cities.json')]);
    if (!a.ok || !b.ok) throw new Error('data');
    [d, cities] = await Promise.all([a.json(), b.json()]);
  } catch {
    $('state').textContent = 'The results did not load. Try again in a moment.';
    return;
  }
  const names = Object.fromEntries(cities.map((c) => [c.id, c.name]));
  $('answer').replaceChildren(...answer(d, names));
  fillRows('hazards', d.byHazard, (h) => [td(E.getHazard(h.hazard).label), td(h.contracts.toLocaleString('en-US'), 'wide'), td(dollars(h.lossRatio)), td(`${dollars(h.low)} to ${dollars(h.high)}`), reading(h.verdict)]);
  fillRows('years', d.byYear, (y) => [td(String(y.year)), td(y.contracts.toLocaleString('en-US')), td(dollars(y.lossRatio), y.lossRatio > 1 ? 'loss' : '')]);
  fillRows('cities', d.byCity, (c) => [td(names[c.city] ?? c.city), td(c.contracts.toLocaleString('en-US'), 'wide'), td(dollars(c.lossRatio)), td(`${dollars(c.low)} to ${dollars(c.high)}`), reading(c.verdict)]);
  $('state').hidden = true;
  $('results').hidden = false;
}

init();
