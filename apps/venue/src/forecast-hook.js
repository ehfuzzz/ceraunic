// The forecast method is built separately (API.md, "Internal interface"). This loads it once if the file exists.
// A venue can also be handed a forecast object directly (the `forecast` option or setForecast), which tests use.
// The public demo build ships tools/demo-platform/forecast-hook.js in its place: no forecast data is cleared for it.

import { forecastFileExists } from './loader.js';

let loaded = null;
try {
  if (forecastFileExists()) {
    const mod = await import('./forecast.js');
    if (typeof mod.forecastChance === 'function') loaded = mod;
  }
} catch (error) {
  console.error(`src/forecast.js could not be loaded; pricing from past weather only. ${error.message}`);
}

// -> { forecastChance, forecastPlaces } or null
export const defaultForecast = () => loaded;
