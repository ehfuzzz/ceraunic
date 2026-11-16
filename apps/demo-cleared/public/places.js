// Place search over a local copy of the GeoNames gazetteer (CC BY 4.0, credited on the price check page).
// No outside service is asked. The file (data/places.json, built by tools/build_gazetteer.py) is only fetched the
// first time someone types in the search box.
//
// Results have the shape the page already uses:
//   { name, latitude, longitude, country, country_code, admin1, timezone, population }

const MAX_RESULTS = 5;

// Lower case, accents taken off: "São Paulo" -> "sao paulo".
export function fold(text) {
  return String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// The file -> a list ready to search. Rows arrive largest population first.
export function parseGazetteer(json) {
  const countries = json?.countries ?? [];
  const regions = json?.regions ?? [];
  const zones = json?.zones ?? [];
  return (json?.rows ?? []).map(([name, ascii, c, r, lat, lon, z, pop]) => ({
    name,
    latitude: lat,
    longitude: lon,
    country: countries[c]?.[1] ?? '',
    country_code: countries[c]?.[0] ?? '',
    admin1: r >= 0 ? regions[r] ?? '' : '',
    timezone: zones[z] ?? null,
    population: pop,
    keys: [fold(name), fold(ascii || name)],
  }));
}

// Names that start with the term come first, then names that hold it anywhere. Bigger places first in each group.
export function searchPlaces(places, term, limit = MAX_RESULTS) {
  const q = fold(term);
  if (q.length < 2 || !Array.isArray(places)) return [];
  const starts = [];
  const inside = [];
  for (const p of places) {
    if (p.keys.some((k) => k.startsWith(q))) {
      starts.push(p);
      if (starts.length >= limit) break;
    } else if (inside.length < limit && p.keys.some((k) => k.includes(q))) {
      inside.push(p);
    }
  }
  starts.sort((a, b) => b.population - a.population);
  inside.sort((a, b) => b.population - a.population);
  return [...starts, ...inside].slice(0, limit).map(({ keys, ...place }) => place);
}

// Fetched once, on first use. A failed load is not kept, so the next search tries again.
let loading = null;
export function loadPlaces(url = './data/places.json') {
  loading ??= fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    })
    .then(parseGazetteer)
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}
