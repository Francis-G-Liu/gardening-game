// Game state and rules for Sunpatch Hollow: a fresh year, the four tools
// (plant, water, harvest, clear), the shop, and the overnight growth step
// where watered crops grow, dry ones stall, and the season turns.

import {
  CROPS, CROP_BY_ID, SEASONS, TOTAL_DAYS, DAYS_PER_SEASON,
  seasonIndexOfDay, dayInSeason, isRipe, sellPriceToday, growthRate,
} from './crops.js';

export const PLOT_COLS = 4;
export const PLOT_ROWS = 4;
export const PLOT_COUNT = PLOT_COLS * PLOT_ROWS;
export const MAX_ENERGY = 12;
export const DAY_START_MIN = 8 * 60;
export const DAY_END_MIN = 20 * 60;
export const ACTION_MINUTES = 35;
export const COMPOST_PRICE = 25;
export const BIG_CAN_PRICE = 60;

export const TOOLS = [
  { id: 'plant', name: 'Plant', key: 'Q/E' },
  { id: 'water', name: 'Water', key: 'Q/E' },
  { id: 'harvest', name: 'Harvest', key: 'Q/E' },
  { id: 'clear', name: 'Clear', key: 'Q/E' },
];

export const GOALS = [
  { id: 'earn', name: 'Earn 300 coins', target: 300, read: (s) => s.earnedTotal },
  { id: 'harvest', name: 'Harvest 24 crops', target: 24, read: (s) => s.harvestedTotal },
  { id: 'pumpkin', name: 'Grow a Moon Pumpkin', target: 1, read: (s) => s.pumpkinsGrown },
  { id: 'winter', name: 'Garden into Winter', target: 1, read: (s) => (seasonIndexOfDay(s.day) >= 3 ? 1 : 0) },
];

/** A small deterministic random generator so screenshot scenes repeat. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyPlot() {
  return { crop: null, growth: 0, moisture: 0, dryDays: 0, wilted: false, compost: false, plantedDay: 0 };
}

function emptyCounts() {
  return Object.fromEntries(CROPS.map((c) => [c.id, 0]));
}

/** A brand-new year: Spring Day 1, a purse of coins, and a starter seed pouch. */
export function createState(seed = 1) {
  const rng = mulberry32(seed);
  const state = {
    mode: 'title',
    rng,
    time: 0,
    day: 1,
    clockMin: DAY_START_MIN,
    energy: MAX_ENERGY,
    coins: 40,
    earnedTotal: 0,
    harvestedTotal: 0,
    pumpkinsGrown: 0,
    seeds: { ...emptyCounts(), radish: 4, pea: 3, tomato: 2, kale: 1 },
    basket: emptyCounts(),
    plots: Array.from({ length: PLOT_COUNT }, emptyPlot),
    selected: 5,
    hover: -1,
    tool: 'plant',
    seedSel: 'radish',
    weather: 'sunny',
    message: 'Welcome to Sunpatch Hollow. Plant a seed to begin.',
    banner: '',
    bannerUntil: 0,
    gardener: { x: 0, y: 0, tx: 0, ty: 0, watering: 0, harvesting: 0, facing: 1 },
    particles: [],
    floaters: [],
    upgrades: { bigCan: false },
    compostHeld: 0,
    score: 0,
    won: false,
    lastNight: [],
  };
  rollWeather(state);
  return state;
}

export function seasonOf(state) {
  return SEASONS[seasonIndexOfDay(state.day)];
}

export function seasonDayOf(state) {
  return dayInSeason(state.day);
}

export const WEATHER = {
  sunny: { name: 'Sunny', note: 'A fine day to garden.' },
  rain: { name: 'Rainy', note: 'Rain waters every bed tonight.' },
  cloudy: { name: 'Cloudy', note: 'Soft light, gentle growth.' },
  heat: { name: 'Heatwave', note: 'Beds dry out twice as fast tonight.' },
  frost: { name: 'Frosty', note: 'Frost slows growth unless beds are watered.' },
};

/** Pick tomorrow's weather from the season's character. */
export function rollWeather(state) {
  const season = seasonOf(state).id;
  const r = state.rng();
  if (season === 'winter') state.weather = r < 0.45 ? 'frost' : r < 0.65 ? 'rain' : 'cloudy';
  else if (season === 'summer') state.weather = r < 0.2 ? 'heat' : r < 0.35 ? 'rain' : r < 0.5 ? 'cloudy' : 'sunny';
  else if (season === 'spring') state.weather = r < 0.3 ? 'rain' : r < 0.5 ? 'cloudy' : 'sunny';
  else state.weather = r < 0.25 ? 'rain' : r < 0.5 ? 'cloudy' : 'sunny';
  return state.weather;
}

function say(state, text) {
  state.message = text;
}

function spendEffort(state) {
  state.energy = Math.max(0, state.energy - 1);
  state.clockMin = Math.min(DAY_END_MIN, state.clockMin + ACTION_MINUTES);
}

export function canAct(state) {
  return state.mode === 'play' && state.energy > 0 && state.clockMin < DAY_END_MIN;
}

function neighboursOf(index) {
  const col = index % PLOT_COLS;
  const row = Math.floor(index / PLOT_COLS);
  const out = [];
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = col + dc;
    const r = row + dr;
    if (c >= 0 && c < PLOT_COLS && r >= 0 && r < PLOT_ROWS) out.push(r * PLOT_COLS + c);
  }
  return out;
}

/**
 * Use the current tool on a plot. Returns an event name for sound and
 * particles: 'plant', 'water', 'harvest', 'clear', or 'denied'.
 */
export function useTool(state, index) {
  if (!canAct(state)) {
    say(state, state.energy <= 0 ? 'You are tired. Press N or End Day to sleep.' : 'The light is fading. End the day.');
    return 'denied';
  }
  const plot = state.plots[index];
  state.selected = index;

  if (state.tool === 'plant') {
    if (plot.crop) { say(state, 'That bed is already planted.'); return 'denied'; }
    const cropId = state.seedSel;
    if (state.seeds[cropId] <= 0) { say(state, `No ${CROP_BY_ID[cropId].name} seeds left. Buy more with B.`); return 'denied'; }
    state.seeds[cropId] -= 1;
    plot.crop = cropId;
    plot.growth = 0;
    plot.dryDays = 0;
    plot.wilted = false;
    plot.plantedDay = state.day;
    if (state.compostHeld > 0) { plot.compost = true; state.compostHeld -= 1; }
    spendEffort(state);
    say(state, `Planted ${CROP_BY_ID[cropId].name}. Water it before you sleep.`);
    return 'plant';
  }

  if (state.tool === 'water') {
    plot.moisture = 2;
    if (state.upgrades.bigCan) for (const n of neighboursOf(index)) state.plots[n].moisture = Math.max(state.plots[n].moisture, 2);
    state.gardener.watering = 0.9;
    spendEffort(state);
    say(state, state.upgrades.bigCan ? 'A generous splash — neighbours watered too.' : 'Watered. The soil drinks it in.');
    return 'water';
  }

  if (state.tool === 'harvest') {
    if (!isRipe(plot)) { say(state, plot.crop ? 'Not ripe yet. Give it more watered days.' : 'Nothing to harvest here.'); return 'denied'; }
    const cropId = plot.crop;
    state.basket[cropId] += 1;
    state.harvestedTotal += 1;
    if (cropId === 'pumpkin') state.pumpkinsGrown += 1;
    state.gardener.harvesting = 0.7;
    plot.crop = null;
    plot.growth = 0;
    plot.wilted = false;
    spendEffort(state);
    say(state, `Harvested a ${CROP_BY_ID[cropId].name}. Sell the basket with X.`);
    return 'harvest';
  }

  // clear
  if (!plot.crop && !plot.wilted) { say(state, 'This bed is already clear.'); return 'denied'; }
  plot.crop = null;
  plot.growth = 0;
  plot.wilted = false;
  plot.compost = false;
  spendEffort(state);
  say(state, 'Bed cleared and ready for a new seed.');
  return 'clear';
}

/** Sell everything in the basket at today's prices. Returns coins gained. */
export function sellBasket(state) {
  const seasonId = seasonOf(state).id;
  let gained = 0;
  for (const crop of CROPS) {
    gained += state.basket[crop.id] * sellPriceToday(crop.id, seasonId);
    state.basket[crop.id] = 0;
  }
  if (gained > 0) {
    state.coins += gained;
    state.earnedTotal += gained;
    say(state, `Sold the harvest for ${gained} coins.`);
  } else {
    say(state, 'The basket is empty. Harvest something ripe first.');
  }
  return gained;
}

export function basketValue(state) {
  const seasonId = seasonOf(state).id;
  return CROPS.reduce((sum, c) => sum + state.basket[c.id] * sellPriceToday(c.id, seasonId), 0);
}

/** Buy one seed packet of the selected crop. */
export function buySeed(state, cropId = state.seedSel) {
  const crop = CROP_BY_ID[cropId];
  if (state.coins < crop.seedPrice) { say(state, `Not enough coins for ${crop.name} seeds (${crop.seedPrice}).`); return false; }
  state.coins -= crop.seedPrice;
  state.seeds[cropId] += 1;
  say(state, `Bought a ${crop.name} seed packet.`);
  return true;
}

export function buyCompost(state) {
  if (state.coins < COMPOST_PRICE) { say(state, `Compost costs ${COMPOST_PRICE} coins.`); return false; }
  state.coins -= COMPOST_PRICE;
  state.compostHeld += 1;
  say(state, 'Compost ready: your next planting grows faster.');
  return true;
}

export function buyBigCan(state) {
  if (state.upgrades.bigCan) { say(state, 'You already own the Big Copper Can.'); return false; }
  if (state.coins < BIG_CAN_PRICE) { say(state, `The Big Copper Can costs ${BIG_CAN_PRICE} coins.`); return false; }
  state.coins -= BIG_CAN_PRICE;
  state.upgrades.bigCan = true;
  say(state, 'The Big Copper Can waters neighbouring beds too.');
  return true;
}

/**
 * Sleep: watered crops grow, dry ones stall and eventually wilt, the weather
 * and season turn, and energy returns. Returns a short night report.
 */
export function endDay(state) {
  if (state.mode !== 'play') return [];
  const seasonId = seasonOf(state).id;
  const report = [];
  let grew = 0;
  let ripened = 0;
  let wilted = 0;

  for (const plot of state.plots) {
    if (!plot.crop || plot.wilted) continue;
    if (state.weather === 'rain') plot.moisture = 2;
    if (plot.moisture > 0) {
      let rate = growthRate(plot.crop, seasonId);
      if (state.weather === 'frost' && plot.moisture < 2) rate *= 0.5;
      if (plot.compost) { rate += 0.5; plot.compost = false; }
      const wasRipe = isRipe(plot);
      plot.growth += rate;
      plot.dryDays = 0;
      grew += 1;
      if (!wasRipe && isRipe(plot)) ripened += 1;
    } else {
      plot.dryDays += 1;
      if (plot.dryDays >= 2) { plot.wilted = true; wilted += 1; }
    }
    plot.moisture = Math.max(0, plot.moisture - (state.weather === 'heat' ? 2 : 1));
  }

  if (grew) report.push(`${grew} crop${grew === 1 ? '' : 's'} grew overnight.`);
  if (ripened) report.push(`${ripened} ripened — look for the glow.`);
  if (wilted) report.push(`${wilted} wilted from thirst. Clear and replant.`);
  if (!report.length) report.push('A quiet night in the hollow.');

  const seasonBefore = seasonIndexOfDay(state.day);
  state.day += 1;
  state.energy = MAX_ENERGY;
  state.clockMin = DAY_START_MIN;

  if (state.day > TOTAL_DAYS) {
    finishYear(state);
    return report;
  }

  rollWeather(state);
  const seasonAfter = seasonIndexOfDay(state.day);
  if (seasonAfter !== seasonBefore) {
    state.banner = `${SEASONS[seasonAfter].name} arrives in Sunpatch Hollow`;
    state.bannerUntil = state.time + 3.2;
    report.push(`The season turns: ${SEASONS[seasonAfter].name} is here.`);
  }
  say(state, `Day ${state.day} — ${seasonOf(state).name}, ${WEATHER[state.weather].name}. ${WEATHER[state.weather].note}`);
  state.lastNight = report;
  return report;
}

/** Score the year and settle the win: every goal met means Master Gardener. */
export function finishYear(state) {
  const goalsMet = GOALS.filter((g) => g.read(state) >= g.target).length;
  state.score = state.earnedTotal + state.harvestedTotal * 5 + goalsMet * 50 + state.coins;
  state.won = goalsMet === GOALS.length;
  state.mode = 'over';
  say(state, state.won ? 'Every goal met. You are a Master Gardener of the Hollow.' : 'The year ends. The hollow thanks you for tending it.');
}

export function goalsProgress(state) {
  return GOALS.map((g) => ({ ...g, value: Math.min(g.read(state), g.target), done: g.read(state) >= g.target }));
}

export { DAYS_PER_SEASON, TOTAL_DAYS };
