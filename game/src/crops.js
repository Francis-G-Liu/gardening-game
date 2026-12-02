// Thistledown Acres — the crop catalogue and the shape of the year.
//
// Ten original crops, each on its own payoff schedule: a two-day radish for
// quick coin, an eight-day starfruit that only a trusted gardener may buy.
// Every crop names the seasons it loves (full-speed growth), the season it
// sulks in, and one trait that changes how you tend it — thirsty crops drink
// the soil dry faster, hardy ones shrug off frost, and the berry bush keeps
// giving after every harvest. The market pays a demand bonus for one crop
// each season, starred on the calendar, so the planting question is always
// "what pays now" against "what the season is about to reward".

export const SEASONS = [
  { id: 'spring', name: 'Spring', skyTop: '#a8dcff', skyLow: '#eafbe7', grass: '#8fce6e', grassDark: '#79bd58', accent: '#ff9ec7', tree: '#5da24e' },
  { id: 'summer', name: 'Summer', skyTop: '#7ec8ff', skyLow: '#fff3c4', grass: '#6fbf5e', grassDark: '#5cab4c', accent: '#ffd94d', tree: '#4c9440' },
  { id: 'autumn', name: 'Autumn', skyTop: '#ffc98a', skyLow: '#ffe9c9', grass: '#b5a65a', grassDark: '#a08e47', accent: '#e07840', tree: '#c46a35' },
  { id: 'winter', name: 'Winter', skyTop: '#b9d2ea', skyLow: '#f4f8ff', grass: '#e6eef0', grassDark: '#d3e0e4', accent: '#7fb2d9', tree: '#5b7a72' },
];

export const DAYS_PER_SEASON = 10;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length; // a 40-day year

// growthDays: watered nights from seed to ripe. yield: items per harvest.
// trait: 'thirsty' drinks extra moisture, 'hardy' ignores frost,
// 'regrow' stays planted and fruits again, '' is an ordinary crop.
// repNeeded: reputation tier required before the seed can be bought.
export const CROPS = [
  {
    id: 'radish', name: 'Ember Radish', seedPrice: 5, sellPrice: 14, growthDays: 2, yield: 1,
    loves: ['spring', 'autumn'], hates: 'winter', trait: '', repNeeded: 0,
    leaf: '#4da653', fruit: '#e84a5f', fruit2: '#ffb3c1', glyph: 'R',
    blurb: 'Two days to first coin. Every year starts here.',
  },
  {
    id: 'carrot', name: 'Honey Carrot', seedPrice: 7, sellPrice: 24, growthDays: 3, yield: 1,
    loves: ['spring', 'autumn'], hates: 'summer', trait: 'hardy', repNeeded: 0,
    leaf: '#58b368', fruit: '#f08a24', fruit2: '#ffb35c', glyph: 'C',
    blurb: 'Sweet shoulders, feathery tops, frost-proof.',
  },
  {
    id: 'pea', name: 'Sweet Pea', seedPrice: 8, sellPrice: 15, growthDays: 3, yield: 2,
    loves: ['spring', 'summer'], hates: 'winter', trait: '', repNeeded: 0,
    leaf: '#5cb85c', fruit: '#8ed081', fruit2: '#d9f2c9', glyph: 'P',
    blurb: 'Two pods a picking. The village asks for these.',
  },
  {
    id: 'tomato', name: 'Ember Tomato', seedPrice: 12, sellPrice: 42, growthDays: 4, yield: 1,
    loves: ['summer'], hates: 'winter', trait: 'thirsty', repNeeded: 0,
    leaf: '#3e8e4f', fruit: '#e23b2e', fruit2: '#ff8a70', glyph: 'T',
    blurb: 'Summer in a sphere, and thirsty about it.',
  },
  {
    id: 'berry', name: 'Thistledown Berry', seedPrice: 18, sellPrice: 30, growthDays: 4, yield: 1,
    loves: ['spring', 'summer', 'autumn'], hates: 'winter', trait: 'regrow', repNeeded: 0,
    leaf: '#4f9d5d', fruit: '#7b4bb7', fruit2: '#b48ce0', glyph: 'B',
    blurb: 'Fruits, rests two nights, fruits again. All year.',
  },
  {
    id: 'corn', name: 'Golden Corn', seedPrice: 15, sellPrice: 60, growthDays: 5, yield: 1,
    loves: ['summer', 'autumn'], hates: 'winter', trait: '', repNeeded: 0,
    leaf: '#67a844', fruit: '#f4c542', fruit2: '#ffe08a', glyph: 'K',
    blurb: 'Tall, patient, and worth the wait.',
  },
  {
    id: 'sunflower', name: 'Sunspire', seedPrice: 16, sellPrice: 66, growthDays: 5, yield: 1,
    loves: ['summer'], hates: 'winter', trait: 'thirsty', repNeeded: 0,
    leaf: '#5da24e', fruit: '#ffb703', fruit2: '#8a5a2b', glyph: 'S',
    blurb: 'Drinks deep, then turns its face to the market.',
  },
  {
    id: 'pumpkin', name: 'Moon Pumpkin', seedPrice: 20, sellPrice: 98, growthDays: 6, yield: 1,
    loves: ['autumn'], hates: 'spring', trait: '', repNeeded: 0,
    leaf: '#4c7a3f', fruit: '#ef7d1a', fruit2: '#ffb347', glyph: 'M',
    blurb: 'Six slow nights to one glorious moon.',
  },
  {
    id: 'kale', name: 'Snow Kale', seedPrice: 10, sellPrice: 38, growthDays: 4, yield: 1,
    loves: ['winter', 'autumn'], hates: 'summer', trait: 'hardy', repNeeded: 0,
    leaf: '#5b8e7d', fruit: '#8fb8a8', fruit2: '#d7e8dd', glyph: 'L',
    blurb: 'Frost makes it sweeter. The winter earner.',
  },
  {
    id: 'starfruit', name: 'Starfruit', seedPrice: 40, sellPrice: 220, growthDays: 8, yield: 1,
    loves: ['summer', 'autumn'], hates: 'winter', trait: '', repNeeded: 3,
    leaf: '#3f7d5a', fruit: '#ffd94d', fruit2: '#fff3b0', glyph: '★',
    blurb: 'Eight nights of tending for a fruit that glows.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// The market's seasonal craving: one crop sells at a bonus all season.
export const DEMAND_BY_SEASON = {
  spring: 'pea',
  summer: 'tomato',
  autumn: 'pumpkin',
  winter: 'kale',
};

export const DEMAND_BONUS = 1.6;

// Visible growth stages, seed to ripe; the renderer draws each one
// differently so a bed can be read at a glance.
export const STAGE_NAMES = ['Seed', 'Sprout', 'Leafy', 'Budding', 'Ripe'];

/** The season index (0-3) a 1-based day of the year falls in. */
export function seasonIndexOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** The season object for a 1-based day of the year. */
export function seasonOfDay(day) {
  return SEASONS[seasonIndexOfDay(day)];
}

/** The day within its season (1-10) for a 1-based day of the year. */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth stage 0-4 of a plot: how much of its schedule it has finished. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = CROP_BY_ID[plot.crop];
  const frac = Math.min(1, plot.growth / crop.growthDays);
  if (frac >= 1) return 4;
  return Math.min(3, Math.floor(frac * 4));
}

/** Whether a plot's crop is ripe and ready to harvest. */
export function isRipe(plot) {
  return !!plot.crop && !plot.wilted && plot.growth >= CROP_BY_ID[plot.crop].growthDays;
}

/** Nights of growth one night of tending adds, before soil and pest effects. */
export function seasonGrowthRate(cropId, seasonId) {
  const crop = CROP_BY_ID[cropId];
  if (crop.loves.includes(seasonId)) return 1;
  if (crop.hates === seasonId) return 0.4;
  return 0.65;
}

/** The coin price one item fetches: daily market drift, demand, reputation. */
export function sellPriceToday(cropId, seasonId, marketMult, repBonus) {
  const crop = CROP_BY_ID[cropId];
  const demand = DEMAND_BY_SEASON[seasonId] === cropId ? DEMAND_BONUS : 1;
  return Math.max(1, Math.round(crop.sellPrice * marketMult * demand * repBonus));
}

/** Seed price after the Seed Satchel discount, when owned. */
export function seedPriceToday(cropId, hasSatchel) {
  const base = CROP_BY_ID[cropId].seedPrice;
  return hasSatchel ? Math.max(1, Math.round(base * 0.8)) : base;
}
