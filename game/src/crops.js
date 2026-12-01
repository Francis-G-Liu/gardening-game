// The crop catalogue for Sunpatch Hollow: six original crops, each with its own
// growth schedule, seed price, market price and the seasons it loves. A crop
// grows at full speed in a loved season and at a little over half speed
// elsewhere, so what to plant is always a trade between the calendar and the
// market. The market also pays a demand bonus for one crop each season.

export const SEASONS = [
  { id: 'spring', name: 'Spring', sky: ['#bfe8ff', '#eafbe7'], grass: '#8fd07a', accent: '#ff9ec7' },
  { id: 'summer', name: 'Summer', sky: ['#8fd4ff', '#fff3c4'], grass: '#6fbf5e', accent: '#ffd94d' },
  { id: 'autumn', name: 'Autumn', sky: ['#ffd9a0', '#ffe9c9'], grass: '#b5a65a', accent: '#e07840' },
  { id: 'winter', name: 'Winter', sky: ['#cfe0f2', '#f4f8ff'], grass: '#dfe9ec', accent: '#7fb2d9' },
];

export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

// growthDays: watered days from seed (stage 0) to ripe (stage 4).
// stages: the four visible steps between, named for the tooltip line.
export const CROPS = [
  {
    id: 'radish', name: 'Sun Radish', seedPrice: 5, sellPrice: 13, growthDays: 2,
    loves: ['spring', 'autumn'], leaf: '#4da653', fruit: '#e84a5f', fruit2: '#ff8fa3',
    blurb: 'Fast and cheerful. The first coin of spring.',
  },
  {
    id: 'pea', name: 'Sweet Pea', seedPrice: 8, sellPrice: 24, growthDays: 3,
    loves: ['spring', 'summer'], leaf: '#58b368', fruit: '#8ed081', fruit2: '#cdeac0',
    blurb: 'Pods that pop. Loves a cool morning.',
  },
  {
    id: 'tomato', name: 'Ember Tomato', seedPrice: 12, sellPrice: 40, growthDays: 4,
    loves: ['summer'], leaf: '#3e8e4f', fruit: '#e23b2e', fruit2: '#ff7a59',
    blurb: 'Summer in a sphere. The market adores it.',
  },
  {
    id: 'corn', name: 'Golden Corn', seedPrice: 15, sellPrice: 58, growthDays: 5,
    loves: ['summer', 'autumn'], leaf: '#67a844', fruit: '#f4c542', fruit2: '#ffe08a',
    blurb: 'Tall, patient, and worth the wait.',
  },
  {
    id: 'pumpkin', name: 'Moon Pumpkin', seedPrice: 20, sellPrice: 96, growthDays: 6,
    loves: ['autumn'], leaf: '#4c7a3f', fruit: '#ef7d1a', fruit2: '#ffb347',
    blurb: 'Six slow days to one glorious moon.',
  },
  {
    id: 'kale', name: 'Snow Kale', seedPrice: 10, sellPrice: 36, growthDays: 4,
    loves: ['winter', 'autumn'], leaf: '#5b8e7d', fruit: '#8fb8a8', fruit2: '#d7e8dd',
    blurb: 'Frost makes it sweeter. Winter-proof.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// One crop is "in demand" each season and sells for a bonus. The demand crop
// is shown on the season calendar so the player can plan a bed around it.
export const DEMAND_BY_SEASON = {
  spring: 'pea',
  summer: 'tomato',
  autumn: 'pumpkin',
  winter: 'kale',
};

export const DEMAND_BONUS = 1.6;

export const STAGE_NAMES = ['Seed', 'Sprout', 'Leafy', 'Budding', 'Ripe'];

/** The season index (0-3) a 1-based day of the year falls in. */
export function seasonIndexOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** The day within its season (1-7) for a 1-based day of the year. */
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

/** The coin price one harvested crop fetches today, demand bonus included. */
export function sellPriceToday(cropId, seasonId) {
  const crop = CROP_BY_ID[cropId];
  const bonus = DEMAND_BY_SEASON[seasonId] === cropId ? DEMAND_BONUS : 1;
  return Math.round(crop.sellPrice * bonus);
}

/** How fast a crop grows tonight: full speed in a loved season, slower else. */
export function growthRate(cropId, seasonId) {
  return CROP_BY_ID[cropId].loves.includes(seasonId) ? 1 : 0.55;
}
