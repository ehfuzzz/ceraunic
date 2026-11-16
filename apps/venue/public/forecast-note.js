// How a forecast price was made, as a line with its tip. Used under the ticket's price and in a quote's details.
import { h } from './lib.js';
import { TIPS, forecastText } from './words.js';
import { tip } from './tip.js';

// f: the `forecast` object of a price or quote. -> a <p> or null when the price was not made from a forecast.
export function forecastNote(f, cls = 'hint forecast-note') {
  const text = forecastText(f);
  return text ? h('p', { class: cls }, text, ' ', tip(TIPS.forecastPrice, { label: 'Why does the forecast matter?' })) : null;
}
