// Basic keyword template used when the live suggestions are unavailable. No network, no model.
// Always returns a valid answer, and says plainly that it is a basic template.
import { HAZARDS } from '../engine.js';

const BY_ID = Object.fromEntries(HAZARDS.map((h) => [h.id, h]));

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// Climate keys may arrive as tmax_p90, tmaxP90 and so on. Compare them in a flat lowercase form.
function figures(climate) {
  const flat = {};
  if (climate && typeof climate === 'object') {
    for (const [k, v] of Object.entries(climate)) if (num(v) !== null) flat[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = v;
  }
  const pick = (names, dflt) => {
    for (const n of names) if (n in flat) return flat[n];
    return dflt;
  };
  return {
    tmaxP90: pick(['tmaxp90'], 30),
    tminP10: pick(['tminp10'], 2),
    rainWetP90: pick(['rainwetp90'], 15),
    gustP90: pick(['gustp90'], 50),
    r1hP90: pick(['r1hwetp90'], 5),
  };
}

// A line inside the hazard's allowed range, on its step.
function line(id, v) {
  const h = BY_ID[id];
  const stepped = Math.round(v / h.step) * h.step;
  return Math.min(h.max, Math.max(h.min, Number(stepped.toFixed(4))));
}

function seasons(lat) {
  const north = lat >= 0;
  const tropics = Math.abs(lat) < 23.5;
  return {
    summer: north ? [6, 8] : [12, 2],
    winter: north ? [12, 2] : [6, 8],
    hot: tropics ? (north ? [4, 6] : [10, 12]) : north ? [6, 8] : [12, 2],
    wet: tropics ? (north ? [6, 9] : [12, 3]) : north ? [9, 11] : [3, 5],
  };
}

// Each rule: words that trigger it, and a builder returning 2 or 3 hedges.
function makeRules(f, s) {
  const heat = line('heat', f.tmaxP90 + 4);
  const hotDay = line('heat', f.tmaxP90 + 2);
  const cold = line('cold', f.tminP10 - 4);
  const weekRain = line('rain', f.rainWetP90 * 3);
  const dayRain = line('rain', Math.max(5, f.rainWetP90 * 0.8));
  const burst = line('burst1h', f.r1hP90 * 3);
  const gust = line('wind', f.gustP90 + 20);

  return [
    {
      words: ['bar', 'pub', 'restaurant', 'cafe', 'coffee', 'terrace', 'patio', 'rooftop', 'brewery', 'food truck', 'ice cream'],
      read: 'Outdoor seating and walk-in trade fall on wet or windy evenings and rise on hot, dry ones.',
      hedges: [
        { hazard: 'rain', threshold: dayRain, season: s.summer, perDay: true, dows: [4, 5, 6], side: 'yes', loss: 800, title: 'Wet weekend evenings', why: 'Rain on busy nights empties the outdoor seats.', otherSide: 'A cinema or a delivery app does better on wet days.', lossAssumption: 'About $800 of sales lost on one rained-out busy night.' },
        { hazard: 'wind', threshold: gust, season: s.summer, perDay: true, side: 'yes', loss: 400, title: 'Gusty days', why: 'Strong gusts close terraces and umbrellas.', otherSide: 'A roof-repair firm earns more after wind storms.', lossAssumption: 'About $400 of sales lost on one windy day.' },
        { hazard: 'heat', threshold: hotDay, season: s.summer, perDay: true, side: 'no', loss: 500, title: 'Cool summer days', why: 'Cold drinks and terrace seats sell best on hot days.', otherSide: 'An outdoor crew that loses work in heat wants the opposite cover.', lossAssumption: 'About $500 of sales missed on one cool day against a normal hot one.' },
      ],
    },
    {
      words: ['pool', 'water park', 'beach', 'surf', 'swim', 'campsite', 'camping', 'golf', 'garden center', 'nursery'],
      read: 'Visits follow warm, dry days, so a cool or wet season cuts income.',
      hedges: [
        { hazard: 'heat', threshold: hotDay, season: s.summer, perDay: true, side: 'no', loss: 600, title: 'Too few hot days', why: 'Fewer hot days means fewer visitors.', otherSide: 'An air-conditioning installer earns more in a heat wave.', lossAssumption: 'About $600 of ticket and snack sales lost per cool day.' },
        { hazard: 'rain', threshold: weekRain, season: s.summer, perDay: false, days: 7, side: 'yes', loss: 3000, title: 'A very wet week', why: 'A week of heavy rain keeps people away.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $3,000 of income lost over a washed-out week.' },
      ],
    },
    {
      words: ['event', 'festival', 'wedding', 'concert', 'market', 'fair', 'stadium', 'outdoor', 'sports', 'race', 'parade'],
      read: 'Outdoor events lose ticket sales and pay costs anyway when a storm or downpour hits on the day.',
      hedges: [
        { hazard: 'rain', threshold: dayRain, season: s.summer, perDay: true, dows: [5, 6, 0], side: 'yes', loss: 5000, title: 'Rain on event days', why: 'A wet weekend cuts the crowd while costs stay the same.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $5,000 of ticket and food sales lost on one rained-out day.' },
        { hazard: 'wind', threshold: gust, season: s.summer, perDay: true, dows: [5, 6, 0], side: 'yes', loss: 3000, title: 'Gusts on event days', why: 'High gusts can close stages and tents.', otherSide: 'A roof-repair firm earns more after wind storms.', lossAssumption: 'About $3,000 lost on one day a gust forces a stop.' },
        { hazard: 'burst1h', threshold: burst, season: s.summer, perDay: true, side: 'yes', loss: 4000, title: 'A sudden downpour', why: 'A short, heavy burst can clear a crowd within minutes.', otherSide: 'A flood-repair firm earns more when it happens.', lossAssumption: 'About $4,000 lost on one day a burst empties the site.' },
      ],
    },
    {
      words: ['farm', 'crop', 'orchard', 'vineyard', 'grain', 'wheat', 'rice', 'coffee farm', 'agri', 'grower', 'irrigat', 'harvest', 'cattle', 'ranch'],
      read: 'Crops need the right rain at the right time, and a hard freeze or a long dry spell can wipe out a season.',
      hedges: [
        { hazard: 'dry', threshold: line('dry', f.rainWetP90 * 2), season: s.wet, days: 30, side: 'yes', loss: 20000, title: 'A dry month in the growing season', why: 'Too little rain during the growing season cuts the yield.', otherSide: 'A paving or roofing firm gets more work days when it is dry.', lossAssumption: 'About $20,000 of yield lost if the month stays dry.' },
        { hazard: 'cold', threshold: cold, season: s.winter, side: 'yes', loss: 15000, title: 'A hard freeze', why: 'A deep freeze can kill buds or young plants.', otherSide: 'A heating-oil seller earns more in a cold snap.', lossAssumption: 'About $15,000 of crop damage if a hard freeze lands.' },
        { hazard: 'heat', threshold: heat, season: s.summer, side: 'yes', loss: 10000, title: 'A heat spike', why: 'Extreme heat stresses plants and animals.', otherSide: 'An air-conditioning installer earns more in a heat wave.', lossAssumption: 'About $10,000 of yield lost if a heat spike hits.' },
      ],
    },
    {
      words: ['ski', 'snowboard', 'snow', 'winter sport', 'sled', 'toboggan', 'plow'],
      read: 'Winter-sport income needs snow, and a mild or snowless season cuts it hard.',
      hedges: [
        { hazard: 'snow', threshold: line('snow', 20), season: s.winter, days: 14, side: 'no', loss: 40000, title: 'Too little snow', why: 'Without enough snowfall, lifts and slopes bring in less.', otherSide: 'A city road department wants paying if plowing costs jump.', lossAssumption: 'About $40,000 of ticket and rental income lost in a poor fortnight.' },
        { hazard: 'cold', threshold: line('cold', Math.min(f.tminP10 + 2, 0)), season: s.winter, days: 14, side: 'no', loss: 25000, title: 'A warm spell', why: 'A thaw melts the base and closes runs.', otherSide: 'A heating-oil seller earns more in a cold snap.', lossAssumption: 'About $25,000 lost if a thaw closes runs for a fortnight.' },
      ],
    },
    {
      words: ['solar farm', 'solar', 'photovoltaic', 'solar panel'],
      read: 'Solar output follows sun, and long wet or stormy spells cut what the plant sells.',
      hedges: [
        { hazard: 'rain', threshold: weekRain, season: s.winter, days: 14, side: 'yes', loss: 6000, title: 'A wet, dull fortnight', why: 'Heavy rain usually means low sun and low output.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $6,000 of sales lost over a dull fortnight.' },
        { hazard: 'wind', threshold: gust, season: s.winter, perDay: true, side: 'yes', loss: 1500, title: 'Storm days', why: 'Severe gusts can force panels to stop or cause damage.', otherSide: 'A roof-repair firm earns more after wind storms.', lossAssumption: 'About $1,500 lost on a day a storm stops output.' },
      ],
    },
    {
      words: ['wind farm', 'wind power', 'turbine', 'wind energy', 'wind'],
      read: 'A wind farm earns when the wind blows, so still air for long stretches cuts output.',
      hedges: [
        { hazard: 'calm', threshold: line('calm', 12), season: s.winter, days: 14, side: 'yes', loss: 15000, title: 'A still fortnight', why: 'Low wind for two weeks means little power to sell.', otherSide: 'A crane operator works more days when it is calm.', lossAssumption: 'About $15,000 of power sales lost in a becalmed fortnight.' },
        { hazard: 'wind', threshold: line('wind', f.gustP90 + 35), season: s.winter, perDay: true, side: 'yes', loss: 3000, title: 'Storm shutdown days', why: 'Turbines stop in very high gusts.', otherSide: 'A roof-repair firm earns more after wind storms.', lossAssumption: 'About $3,000 lost on a day gusts shut the turbines.' },
      ],
    },
    {
      words: ['construction', 'builder', 'contractor', 'crane', 'excavat', 'paving', 'concrete', 'scaffold', 'landscap', 'road'],
      read: 'Site work stops in heavy rain, high gusts and extreme heat, while costs and crew pay carry on.',
      hedges: [
        { hazard: 'rain', threshold: dayRain, season: s.wet, perDay: true, dows: [1, 2, 3, 4, 5], side: 'yes', loss: 1500, title: 'Rained-off work days', why: 'A heavy rain day stops outdoor work.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $1,500 of idle crew and equipment cost per lost day.' },
        { hazard: 'wind', threshold: gust, season: s.winter, perDay: true, dows: [1, 2, 3, 4, 5], side: 'yes', loss: 1200, title: 'Too windy to lift', why: 'High gusts halt crane lifts and work at height.', otherSide: 'A roof-repair firm earns more after wind storms.', lossAssumption: 'About $1,200 of idle cost per windy day.' },
        { hazard: 'heat', threshold: heat, season: s.summer, perDay: true, dows: [1, 2, 3, 4, 5], side: 'yes', loss: 800, title: 'Extreme heat days', why: 'Very hot days cut crew hours.', otherSide: 'An air-conditioning installer earns more in a heat wave.', lossAssumption: 'About $800 of lost hours per very hot day.' },
      ],
    },
    {
      words: ['roof', 'roofing', 'gutter', 'storm repair', 'tree service', 'tree removal'],
      read: 'Roofing and storm-repair firms get busy after wind storms and heavy rain, and go quiet when the weather stays calm.',
      hedges: [
        { hazard: 'wind', threshold: gust, season: s.winter, side: 'no', loss: 20000, title: 'A calm season', why: 'No wind storms means fewer repair calls.', otherSide: 'A crane operator or a port wants paying if high winds stop work.', lossAssumption: 'About $20,000 of repair work missed if no storm arrives.' },
        { hazard: 'burst1h', threshold: burst, season: s.wet, side: 'no', loss: 12000, title: 'No cloudbursts', why: 'Leaks and gutter jobs come after heavy bursts.', otherSide: 'An insurer or a drain operator wants paying if a cloudburst hits.', lossAssumption: 'About $12,000 of leak and gutter work missed if no burst arrives.' },
      ],
    },
    {
      words: ['flood', 'insurer', 'insurance', 'reinsur', 'drain', 'sewer', 'basement', 'underwriter'],
      read: 'Floods follow short, heavy bursts of rain. They cost an insurer money but bring work to repair and pump firms.',
      hedges: [
        { hazard: 'burst1h', threshold: burst, season: s.wet, side: 'yes', loss: 50000, title: 'A one-hour cloudburst', why: 'A heavy hour of rain floods streets and basements and drives up claims.', otherSide: 'A flood-repair firm earns more when it happens.', lossAssumption: 'About $50,000 of claims or costs per damaging burst.' },
        { hazard: 'rain', threshold: weekRain, season: s.wet, days: 7, side: 'yes', loss: 30000, title: 'A very wet week', why: 'Long rain fills drains and rivers.', otherSide: 'A pump rental or cleanup firm earns more when it happens.', lossAssumption: 'About $30,000 of costs in a week of heavy rain.' },
        { hazard: 'burst3h', threshold: line('burst3h', f.r1hP90 * 5), season: s.wet, side: 'yes', loss: 40000, title: 'A three-hour downpour', why: 'Hours of heavy rain overwhelm drains and basements.', otherSide: 'A pump rental or cleanup firm earns more when it happens.', lossAssumption: 'About $40,000 of claims or costs per damaging downpour.' },
      ],
    },
    {
      words: ['flood repair', 'water damage', 'restoration', 'cleanup', 'pump rental', 'dehumidif', 'repair'],
      read: 'Repair and cleanup firms get busy after floods and heavy rain, and go quiet when no big downpour comes.',
      hedges: [
        { hazard: 'burst1h', threshold: burst, season: s.wet, side: 'no', loss: 15000, title: 'A season with no cloudbursts', why: 'Flood-repair jobs follow heavy bursts of rain, so a quiet season means idle crews.', otherSide: 'An insurer or a drain operator wants paying if a cloudburst hits.', lossAssumption: 'About $15,000 of repair work missed if no burst arrives.' },
        { hazard: 'rain', threshold: weekRain, season: s.wet, days: 7, side: 'no', loss: 8000, title: 'No very wet week', why: 'Long spells of rain bring water-damage calls.', otherSide: 'A builder or an outdoor venue wants paying if a wet spell stops work.', lossAssumption: 'About $8,000 of work missed if no very wet week arrives.' },
      ],
    },
    {
      words: ['retail', 'shop', 'store', 'boutique', 'mall', 'clothing', 'fashion', 'high street'],
      read: 'Foot traffic drops on very wet, windy or hot days, and some goods sell on the weather.',
      hedges: [
        { hazard: 'rain', threshold: dayRain, season: s.wet, perDay: true, dows: [5, 6], side: 'yes', loss: 900, title: 'Wet Friday and Saturday', why: 'Rain keeps shoppers at home on the busiest days.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $900 of sales lost on a rained-out busy day.' },
        { hazard: 'cold', threshold: cold, season: s.winter, perDay: true, side: 'yes', loss: 500, title: 'Bitter cold days', why: 'Very cold days keep people off the street.', otherSide: 'A heating-oil seller earns more in a cold snap.', lossAssumption: 'About $500 of sales lost on one very cold day.' },
      ],
    },
    {
      words: ['tourism', 'tour', 'hotel', 'resort', 'hostel', 'travel', 'holiday', 'guide', 'cruise', 'sightseeing', 'bnb'],
      read: 'Visitors cancel or stay home when the weather turns bad in the main season.',
      hedges: [
        { hazard: 'rain', threshold: weekRain, season: s.summer, days: 7, side: 'yes', loss: 8000, title: 'A washed-out week', why: 'A very wet week leads to cancellations and empty rooms.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $8,000 of bookings and tour sales lost in a wet week.' },
        { hazard: 'heat', threshold: heat, season: s.summer, perDay: true, side: 'yes', loss: 1000, title: 'Extreme heat days', why: 'Dangerous heat keeps tourists in their rooms.', otherSide: 'An air-conditioning installer earns more in a heat wave.', lossAssumption: 'About $1,000 of lost tours and bookings per extreme-heat day.' },
      ],
    },
    {
      words: ['airline', 'airport', 'flight', 'aviation', 'ground handling', 'cargo', 'port', 'shipping', 'ferry', 'logistics'],
      read: 'Flights, ferries and cargo slow down or stop in strong wind, heavy bursts of rain or snow.',
      hedges: [
        { hazard: 'wind', threshold: gust, season: s.winter, perDay: true, side: 'yes', loss: 25000, title: 'High-gust delays', why: 'Strong gusts slow or stop movements.', otherSide: 'A roof-repair firm earns more after wind storms.', lossAssumption: 'About $25,000 of delay and rebooking cost per stormy day.' },
        { hazard: 'burst3h', threshold: line('burst3h', f.r1hP90 * 5), season: s.wet, perDay: true, side: 'yes', loss: 15000, title: 'Heavy three-hour rain', why: 'Very heavy rain floods aprons and slows handling.', otherSide: 'A pump rental or cleanup firm earns more when it happens.', lossAssumption: 'About $15,000 of delay cost per heavy-rain day.' },
        { hazard: 'snow', threshold: line('snow', 10), season: s.winter, days: 7, side: 'yes', loss: 40000, title: 'A snowy week', why: 'Snow closes runways and roads.', otherSide: 'A plow contractor earns more when it snows.', lossAssumption: 'About $40,000 of disruption cost in a heavy-snow week.' },
      ],
    },
    {
      words: ['delivery', 'courier', 'rider', 'takeaway', 'takeout', 'ride', 'taxi', 'rideshare', 'food app'],
      read: 'Delivery demand rises when it is wet or cold, but riders slow down in storms and floods.',
      hedges: [
        { hazard: 'rain', threshold: dayRain, season: s.wet, perDay: true, side: 'no', loss: 700, title: 'Dry, quiet days', why: 'Fewer people order in when the weather is fine.', otherSide: 'A builder or an outdoor venue wants paying if rain stops work.', lossAssumption: 'About $700 of orders missed on a dry day in the wet season.' },
        { hazard: 'burst1h', threshold: burst, season: s.wet, perDay: true, side: 'yes', loss: 1200, title: 'Flash-flood hours', why: 'A sudden burst floods streets and stops riders.', otherSide: 'A flood-repair firm earns more when it happens.', lossAssumption: 'About $1,200 of lost deliveries on a flooded day.' },
      ],
    },
  ];
}

function genericSet(f, s, lat) {
  const _ = lat;
  return {
    read: 'Heat, heavy rain and sudden bursts of rain are the weather risks most small businesses share.',
    hedges: [
      { hazard: 'heat', threshold: line('heat', f.tmaxP90 + 4), season: s.summer, perDay: true, side: 'yes', loss: 800, title: 'Extreme heat days', why: 'Very hot days cut customers and staff hours.', otherSide: 'An air-conditioning installer earns more in a heat wave.', lossAssumption: 'About $800 of lost income per extreme-heat day.' },
      { hazard: 'rain', threshold: line('rain', f.rainWetP90 * 3), season: s.wet, days: 7, side: 'yes', loss: 4000, title: 'A very wet week', why: 'A week of heavy rain slows trade and deliveries.', otherSide: 'A cinema or a delivery app gets busier in the rain.', lossAssumption: 'About $4,000 of lost income across a very wet week.' },
      { hazard: 'burst1h', threshold: line('burst1h', f.r1hP90 * 3), season: s.wet, side: 'yes', loss: 6000, title: 'A one-hour cloudburst', why: 'A sudden burst can flood a site or stop customers for a day.', otherSide: 'A flood-repair firm earns more when it happens.', lossAssumption: 'About $6,000 of damage and lost trade if a burst hits.' },
    ],
  };
}

const escapeRe = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function score(text, words) {
  let n = 0;
  for (const w of words) {
    // Whole word at the start (so "bar" does not match "barber", but "roof" matches "rooftop" via its own entry).
    const re = new RegExp(`\\b${escapeRe(w)}(s|es)?\\b`, 'i');
    if (re.test(text)) n += w.includes(' ') ? 2 : 1;
  }
  return n;
}

// Returns { read, hedges, assumptions }. Hedge fields: hazard, threshold, monthFrom, monthTo, days, perDay, dows, side,
// lossPerEvent, lossAssumption, title, why, otherSide. Everything is checked again by validateHedge in the worker.
export function fallbackHedges({ business = '', details = '', place = {}, climate = {} } = {}) {
  const f = figures(climate);
  const lat = num(place?.lat) ?? 40;
  const s = seasons(lat);
  const text = `${business} ${details}`.toLowerCase().replace(/[-_/]+/g, ' ');

  let best = null;
  let bestScore = 0;
  for (const rule of makeRules(f, s)) {
    const sc = score(text, rule.words);
    if (sc > bestScore) {
      best = rule;
      bestScore = sc;
    }
  }
  const chosen = best ?? genericSet(f, s, lat);

  const hedges = chosen.hedges.slice(0, 3).map((h) => {
    const season = Array.isArray(h.season) ? h.season : [1, 12];
    const isSeason = !h.days;
    return {
      hazard: h.hazard,
      threshold: h.threshold,
      monthFrom: season[0],
      monthTo: isSeason ? season[1] : season[0],
      days: isSeason ? 'season' : h.days,
      perDay: Boolean(h.perDay),
      dows: h.dows ?? null,
      side: h.side,
      lossPerEvent: h.loss,
      lossAssumption: h.lossAssumption,
      title: h.title,
      why: h.why,
      otherSide: h.otherSide,
    };
  });

  const where = typeof place?.name === 'string' && place.name ? ` in ${place.name}` : '';
  return {
    read: `${chosen.read} This is a basic template${where}, not a read of your exact business.`,
    hedges,
    assumptions: [
      'Basic template matched on a few keywords, so the lines and dollar figures are rough starting points.',
      'Lines are set from this place\'s climate figures; edit the loss amount to fit your business.',
    ],
  };
}
