// Screenshot scenes behind ?shot=play|title|harvest|winter. Each one sets a
// real game state — a day in a season, beds planted through the same plot
// fields the rules use — so the frame is exactly what playing looks like,
// and the same seed always gives the same picture.

import { plotRect } from './render.js';

/** Where the gardener stands to tend a plot: just beside its right edge. */
export function gardenerAnchor(index) {
  const r = plotRect(index);
  return { x: r.x + r.w + 8, y: r.y + r.h - 26 };
}

function plant(state, index, crop, growth, moisture = 2) {
  const plot = state.plots[index];
  plot.crop = crop;
  plot.growth = growth;
  plot.moisture = moisture;
  plot.dryDays = 0;
  plot.wilted = false;
}

function standAt(state, index, facing = -1) {
  const a = gardenerAnchor(index);
  state.selected = index;
  state.gardener.x = a.x;
  state.gardener.y = a.y;
  state.gardener.tx = a.x;
  state.gardener.ty = a.y;
  state.gardener.facing = facing;
}

function droplets(state, index, count = 34) {
  const r = plotRect(index);
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      kind: 'drop',
      x: r.x + r.w * (0.25 + state.rng() * 0.55),
      y: r.y + 6 + state.rng() * (r.h - 18),
      vx: -14 + state.rng() * 10,
      vy: 40 + state.rng() * 70,
      life: 1.6 + state.rng(),
      maxLife: 2.4,
    });
  }
}

function sparkles(state, index, count = 10) {
  const r = plotRect(index);
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      kind: 'sparkle',
      x: r.x + 14 + state.rng() * (r.w - 28),
      y: r.y + 10 + state.rng() * (r.h - 20),
      vx: 0,
      vy: -12 - state.rng() * 16,
      life: 1.8 + state.rng(),
      maxLife: 2.6,
    });
  }
}

/** Summer, Day 3: every stage on show, the can mid-pour. The cover scene. */
function stagePlay(state) {
  state.day = 10;
  state.clockMin = 10 * 60 + 20;
  state.weather = 'sunny';
  state.energy = 8;
  state.coins = 148;
  state.earnedTotal = 132;
  state.harvestedTotal = 11;
  state.seeds = { radish: 3, pea: 2, tomato: 4, corn: 2, pumpkin: 1, kale: 2 };
  state.basket = { radish: 0, pea: 2, tomato: 1, corn: 0, pumpkin: 0, kale: 0 };
  state.tool = 'water';
  state.seedSel = 'tomato';
  state.message = 'Watered. The soil drinks it in.';

  plant(state, 0, 'tomato', 4);
  plant(state, 1, 'tomato', 3.2);
  plant(state, 2, 'corn', 2.5, 1);
  plant(state, 3, 'pea', 3);
  plant(state, 4, 'radish', 1.2);
  plant(state, 5, 'corn', 4.4);
  plant(state, 6, 'pea', 1.6, 1);
  plant(state, 7, 'tomato', 0.4);
  plant(state, 8, 'radish', 2);
  plant(state, 9, 'pumpkin', 3.0);
  plant(state, 10, 'kale', 2.6);
  plant(state, 11, 'corn', 5);
  plant(state, 12, 'pea', 0.8);
  plant(state, 13, 'tomato', 2.1);
  plant(state, 15, 'radish', 0);

  standAt(state, 5);
  state.gardener.watering = 3;
  droplets(state, 5);
  sparkles(state, 0, 6);
  sparkles(state, 11, 6);
  return 'play';
}

/** Spring, Day 1 behind the title card: a young garden already growing. */
function stageTitle(state) {
  state.day = 1;
  state.clockMin = 9 * 60;
  state.weather = 'sunny';
  plant(state, 0, 'radish', 1.2);
  plant(state, 1, 'pea', 0.8);
  plant(state, 2, 'tomato', 0.4);
  plant(state, 4, 'radish', 0.8);
  plant(state, 5, 'pea', 1.2);
  plant(state, 6, 'kale', 1.6);
  plant(state, 8, 'pea', 2.1);
  plant(state, 9, 'radish', 1.6);
  plant(state, 10, 'pea', 0.4);
  plant(state, 11, 'tomato', 1.4);
  plant(state, 13, 'radish', 0.2);
  plant(state, 14, 'kale', 0.9);
  standAt(state, 5);
  return 'title';
}

/** Autumn, Day 4: pumpkins ripe, the basket filling, coins climbing. */
function stageHarvest(state) {
  state.day = 18;
  state.clockMin = 11 * 60;
  state.weather = 'sunny';
  state.energy = 7;
  state.coins = 262;
  state.earnedTotal = 238;
  state.harvestedTotal = 19;
  state.pumpkinsGrown = 2;
  state.seeds = { radish: 1, pea: 0, tomato: 2, corn: 3, pumpkin: 2, kale: 3 };
  state.basket = { radish: 0, pea: 0, tomato: 2, corn: 1, pumpkin: 2, kale: 0 };
  state.tool = 'harvest';
  state.seedSel = 'pumpkin';
  state.upgrades.bigCan = true;
  state.message = 'Harvested a Moon Pumpkin. Sell the basket with X.';

  plant(state, 0, 'pumpkin', 6);
  plant(state, 1, 'corn', 5);
  plant(state, 2, 'kale', 3.4);
  plant(state, 3, 'pumpkin', 5.2);
  plant(state, 4, 'corn', 3.8);
  plant(state, 5, 'pumpkin', 6);
  plant(state, 6, 'tomato', 3.6, 1);
  plant(state, 7, 'kale', 1.8);
  plant(state, 8, 'radish', 1.4);
  plant(state, 9, 'pumpkin', 4.1);
  plant(state, 10, 'corn', 2.2);
  plant(state, 11, 'kale', 4);
  plant(state, 13, 'pumpkin', 2.6);
  plant(state, 14, 'radish', 2);

  standAt(state, 5);
  state.gardener.harvesting = 3;
  sparkles(state, 5, 14);
  sparkles(state, 0, 7);
  const r = plotRect(5);
  state.floaters.push({ text: '+96', x: r.x + r.w / 2, y: r.y + r.h * 0.45, life: 2.4, maxLife: 2.6 });
  return 'play';
}

/** Winter, Day 5: snow falling, kale thriving, the year nearly won. */
function stageWinter(state) {
  state.day = 26;
  state.clockMin = 10 * 60 + 40;
  state.weather = 'frost';
  state.energy = 9;
  state.coins = 318;
  state.earnedTotal = 305;
  state.harvestedTotal = 25;
  state.pumpkinsGrown = 1;
  state.seeds = { radish: 2, pea: 0, tomato: 0, corn: 0, pumpkin: 0, kale: 5 };
  state.basket = { radish: 0, pea: 0, tomato: 0, corn: 0, pumpkin: 0, kale: 2 };
  state.tool = 'water';
  state.seedSel = 'kale';
  state.upgrades.bigCan = true;
  state.banner = 'Winter in Sunpatch Hollow';
  state.bannerUntil = state.time + 3.2;
  state.message = 'Day 26 — Winter, Frosty. Frost slows growth unless beds are watered.';

  plant(state, 0, 'kale', 4);
  plant(state, 1, 'kale', 3.2);
  plant(state, 2, 'radish', 1.2, 1);
  plant(state, 4, 'kale', 2.2);
  plant(state, 5, 'kale', 4);
  plant(state, 6, 'kale', 0.8);
  plant(state, 9, 'radish', 2);
  plant(state, 10, 'kale', 1.6, 1);
  plant(state, 13, 'kale', 2.8);
  plant(state, 3, 'kale', 1.2);
  plant(state, 11, 'kale', 0.6);
  plant(state, 14, 'radish', 0.8);

  standAt(state, 5);
  state.gardener.watering = 3;
  droplets(state, 5, 18);
  sparkles(state, 0, 6);
  return 'play';
}

/** Set the state to a named screenshot scene; returns the mode to show. */
export function stageShot(name, state) {
  state.time = 4.5;
  if (name === 'title') return stageTitle(state);
  if (name === 'harvest') return stageHarvest(state);
  if (name === 'winter') return stageWinter(state);
  return stagePlay(state);
}
