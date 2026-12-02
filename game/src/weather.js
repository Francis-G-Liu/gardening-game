// Thistledown Acres — weather: what the sky does to the soil.
//
// Weather is rolled per season from weighted tables, and tomorrow's weather
// is always forecast on the calendar, so a rainy dawn is a plan ("skip
// watering, spend the energy harvesting") rather than a surprise. Rain and
// snow soak every bed at dawn; heatwaves double the night's drying; frost
// halves growth in beds that were not watered, unless the crop is hardy.
// Moisture itself lives on each plot and carries between days — weather is
// one of the hands that moves it.

export const WEATHER = {
  sunny:    { id: 'sunny',    name: 'Sunny',    icon: '☀', dawnMoisture: 0,  dryRate: 1, growthMult: 1,    note: 'A plain bright day. Water as usual.' },
  cloudy:   { id: 'cloudy',   name: 'Cloudy',   icon: '☁', dawnMoisture: 0,  dryRate: 1, growthMult: 0.9,  note: 'Soft light; growth a touch slower.' },
  rain:     { id: 'rain',     name: 'Rain',     icon: '🌧', dawnMoisture: 2,  dryRate: 1, growthMult: 1,    note: 'Rain soaks every bed. Save your energy.' },
  storm:    { id: 'storm',    name: 'Storm',    icon: '⛈', dawnMoisture: 3,  dryRate: 1, growthMult: 0.8,  note: 'A drenching storm. Beds brim; growth sulks.' },
  heatwave: { id: 'heatwave', name: 'Heatwave', icon: '🔥', dawnMoisture: 0,  dryRate: 2, growthMult: 1,    note: 'Soil dries twice as fast tonight.' },
  frost:    { id: 'frost',    name: 'Frost',    icon: '❄', dawnMoisture: 0,  dryRate: 1, growthMult: 1,    note: 'Frost halves growth in unwatered beds.' },
  snow:     { id: 'snow',     name: 'Snowfall', icon: '🌨', dawnMoisture: 1,  dryRate: 1, growthMult: 0.9,  note: 'Snow melts into the beds by morning.' },
};

// Weighted weather tables per season: [weatherId, weight] pairs.
const SEASON_WEATHER = {
  spring: [['sunny', 5], ['cloudy', 3], ['rain', 4], ['storm', 1]],
  summer: [['sunny', 6], ['cloudy', 2], ['rain', 2], ['heatwave', 3], ['storm', 1]],
  autumn: [['sunny', 4], ['cloudy', 3], ['rain', 3], ['frost', 2]],
  winter: [['sunny', 3], ['cloudy', 3], ['snow', 4], ['frost', 3]],
};

/** Roll one day's weather for a season with the game's seeded rng. */
export function rollWeather(seasonId, rng) {
  const table = SEASON_WEATHER[seasonId] || SEASON_WEATHER.spring;
  const total = table.reduce((sum, [, w]) => sum + w, 0);
  let pick = rng() * total;
  for (const [id, weight] of table) {
    pick -= weight;
    if (pick <= 0) return id;
  }
  return table[0][0];
}

/** The weather object for an id, sunny when unknown. */
export function weatherById(id) {
  return WEATHER[id] || WEATHER.sunny;
}

/** One line for the calendar: today's sky and what it does to the beds. */
export function weatherLine(id) {
  const w = weatherById(id);
  return `${w.icon} ${w.name} — ${w.note}`;
}
