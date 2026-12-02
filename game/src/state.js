// Thistledown Acres — game state and the rules of a day.
//
// The garden is 24 beds in 6 columns and 4 rows. Two rows start open; the
// southern rows are rough grass until the gardener pays to clear them, so
// expansion is part of the economy rather than a given. Each plot carries
// its own soil: moisture (0-3) that survives the night, fertility from
// compost, a count of dry nights before wilting, and a pest clock. The
// player's verbs — plant, water, fertilize, spray, harvest, clear — live
// here as plain functions over the state, so the screenshot scenes and the
// self-test drive exactly the rules the player does.

import { CROPS, CROP_BY_ID, TOTAL_DAYS, seasonOfDay, seasonGrowthRate, isRipe } from './crops.js';
import { rollWeather, weatherById } from './weather.js';

export const COLS = 6;
export const ROWS = 4;
export const PLOT_COUNT = COLS * ROWS;
export const ENERGY_PER_DAY = 14;
export const MAX_MOISTURE = 3;
export const ROW_CLEAR_COST = [0, 0, 60, 120]; // rows 3 and 4 start rough

/** A small seeded rng (mulberry32) so a seed always grows the same year. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One empty bed: dry, unfed, uninfested, maybe still rough grass. */
export function makePlot(row) {
  return {
    crop: null, growth: 0, moisture: 0, fertility: 0,
    dryNights: 0, pest: 0, wilted: false, quality: 0,
    locked: ROW_CLEAR_COST[row] > 0, pop: 0,
  };
}

/** The year's four goals; meet them all to finish as Master Gardener. */
export function makeGoals() {
  return [
    { id: 'earn', label: 'Earn 1000 coins', target: 1000, value: 0 },
    { id: 'orders', label: 'Complete 6 orders', target: 6, value: 0 },
    { id: 'starfruit', label: 'Harvest a Starfruit', target: 1, value: 0 },
    { id: 'winter', label: 'Garden into Winter', target: 31, value: 1 },
  ];
}

/** A fresh year: Day 1 of Spring, 60 coins, a handful of seeds. */
export function newGame(seed = 1) {
  const rng = makeRng(seed);
  const plots = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) plots.push(makePlot(r));
  }
  const seeds = {};
  for (const crop of CROPS) seeds[crop.id] = 0;
  seeds.radish = 4; seeds.carrot = 3; seeds.pea = 3; seeds.kale = 2;

  const state = {
    rng, seed,
    day: 1, year: 1, clockMin: 7 * 60, energy: ENERGY_PER_DAY,
    coins: 60, earnedTotal: 0, harvestedTotal: 0, ordersDone: 0,
    reputation: 0, plots, seeds,
    basket: [], // items: { crop, quality } quality 0 plain, 1 silver, 2 gold
    compost: 2, spray: 2,
    upgrades: { bigCan: false, sprinkler: false, scarecrow: false, satchel: false },
    tool: 'plant', seedSel: 'radish', selected: 0,
    weather: 'sunny', forecast: 'sunny',
    market: {}, marketPrev: {},
    orders: [], goals: makeGoals(),
    gardener: { x: 120, y: 300, tx: 120, ty: 300, facing: 1, watering: 0, harvesting: 0, walkPhase: 0 },
    particles: [], floaters: [], toasts: [],
    time: 0, mode: 'title', banner: '', bannerUntil: -1,
    message: 'Welcome to Thistledown Acres. Plant a seed to begin.',
    nightReport: null, wonYear: false, frozen: false,
  };
  state.weather = rollWeather(seasonOfDay(1).id, rng);
  state.forecast = rollWeather(seasonOfDay(2).id, rng);
  for (const crop of CROPS) { state.market[crop.id] = 1; state.marketPrev[crop.id] = 1; }
  return state;
}

/** The plot at grid column/row, or null outside the garden. */
export function plotAt(state, col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return state.plots[row * COLS + col];
}

/** Spend one energy and 35 minutes of daylight; false when spent out. */
export function spendEnergy(state) {
  if (state.energy <= 0) return false;
  state.energy -= 1;
  state.clockMin = Math.min(19 * 60, state.clockMin + 35);
  return true;
}

/** Plant the selected seed packet in an empty, cleared bed. */
export function plantSeed(state, index) {
  const plot = state.plots[index];
  const cropId = state.seedSel;
  if (plot.locked) return 'That row is rough grass. Clear it from the shop first.';
  if (plot.crop) return 'That bed is already growing something.';
  if (state.seeds[cropId] <= 0) return `No ${CROP_BY_ID[cropId].name} seeds left. Buy more with B.`;
  if (!spendEnergy(state)) return 'Too tired. End the day with N.';
  state.seeds[cropId] -= 1;
  plot.crop = cropId; plot.growth = 0; plot.dryNights = 0;
  plot.pest = 0; plot.wilted = false; plot.quality = 0; plot.pop = 1;
  return `Planted ${CROP_BY_ID[cropId].name}. Water it before night.`;
}

/** Water a bed to brimming; the Big Copper Can splashes its neighbours too. */
export function waterPlot(state, index) {
  const plot = state.plots[index];
  if (plot.locked) return 'Rough grass needs no water. Clear the row first.';
  if (!spendEnergy(state)) return 'Too tired. End the day with N.';
  plot.moisture = MAX_MOISTURE;
  if (state.upgrades.bigCan) {
    const col = index % COLS; const row = Math.floor(index / COLS);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const near = plotAt(state, col + dc, row + dr);
      if (near && !near.locked) near.moisture = Math.max(near.moisture, 2);
    }
  }
  state.gardener.watering = 1.1;
  return plot.crop ? 'Watered. The soil drinks it in.' : 'Watered the empty bed. It will hold for a seed.';
}

/** Work a bag of compost into a bed: faster growth, a chance of star quality. */
export function fertilizePlot(state, index) {
  const plot = state.plots[index];
  if (plot.locked) return 'Clear the row before feeding it.';
  if (!plot.crop || plot.wilted) return 'Compost wants a living crop to feed.';
  if (state.compost <= 0) return 'No compost left. Buy a bag in the shop.';
  if (!spendEnergy(state)) return 'Too tired. End the day with N.';
  state.compost -= 1;
  plot.fertility = 2;
  return 'Compost worked in. Tonight it grows hungry and strong.';
}

/** Spray a pest-ridden bed clean before the infestation spreads. */
export function sprayPlot(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return 'Nothing growing there to protect.';
  if (plot.pest === 0) return 'No pests on that bed. Save the spray.';
  if (state.spray <= 0) return 'No spray left. Buy more in the shop.';
  if (!spendEnergy(state)) return 'Too tired. End the day with N.';
  state.spray -= 1;
  plot.pest = 0;
  return 'Sprayed. The aphids scatter.';
}

/** Roll a harvested item's quality: compost-fed beds shine more often. */
export function rollQuality(state, plot) {
  const fed = plot.fertility > 0;
  const roll = state.rng();
  if (fed && roll < 0.08) return 2;
  if (roll < (fed ? 0.33 : 0.05)) return 1;
  return 0;
}

/** Harvest a ripe bed into the basket; berry bushes stay and fruit again. */
export function harvestPlot(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return 'Nothing to harvest there.';
  if (plot.wilted) return 'That crop wilted. Clear the bed and start again.';
  if (!isRipe(plot)) return 'Not ripe yet. Water it and give it nights.';
  if (!spendEnergy(state)) return 'Too tired. End the day with N.';
  const crop = CROP_BY_ID[plot.crop];
  const quality = rollQuality(state, plot);
  for (let i = 0; i < crop.yield; i += 1) state.basket.push({ crop: crop.id, quality });
  state.harvestedTotal += crop.yield;
  if (crop.id === 'starfruit') {
    const goal = state.goals.find((g) => g.id === 'starfruit');
    if (goal) goal.value = 1;
  }
  state.gardener.harvesting = 1.1;
  const star = quality === 2 ? ' A gold-star fruit!' : quality === 1 ? ' A silver-star fruit!' : '';
  if (crop.trait === 'regrow') {
    plot.growth = crop.growthDays - 2;
    plot.pest = 0; plot.dryNights = 0;
    return `Picked ${crop.name}.${star} The bush will fruit again in two nights.`;
  }
  plot.crop = null; plot.growth = 0; plot.pest = 0; plot.dryNights = 0; plot.quality = 0;
  plot.fertility = Math.max(0, plot.fertility - 1);
  return `Harvested ${crop.name}.${star} Sell the basket with X.`;
}

/** Clear a wilted or unwanted bed back to bare soil. */
export function clearPlot(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return 'That bed is already bare.';
  if (!spendEnergy(state)) return 'Too tired. End the day with N.';
  const name = CROP_BY_ID[plot.crop].name;
  plot.crop = null; plot.growth = 0; plot.pest = 0; plot.wilted = false; plot.dryNights = 0;
  return `Cleared the ${name}. The bed is ready again.`;
}

/** Neighbouring plot indices (up/down/left/right) for pests and splashes. */
export function neighbourIndices(index) {
  const col = index % COLS; const row = Math.floor(index / COLS);
  const out = [];
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = col + dc; const r = row + dr;
    if (c >= 0 && c < COLS && r >= 0 && r < ROWS) out.push(r * COLS + c);
  }
  return out;
}

/**
 * One night of growth. Watered beds grow at their season rate (faster when
 * fed, slower under pests or frost); dry beds stall and count toward
 * wilting. Soil dries by the weather's rate, thirsty crops drink extra,
 * pests age and spread, and a new infestation may arrive. Returns a report
 * the morning summary reads aloud.
 */
export function advanceNightGrowth(state) {
  const season = seasonOfDay(state.day);
  const sky = weatherById(state.weather);
  const report = { grew: 0, ripened: [], wilted: [], pests: [], spread: 0 };

  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (!plot.crop || plot.wilted) continue;
    const crop = CROP_BY_ID[plot.crop];
    const wasRipe = isRipe(plot);

    if (plot.moisture > 0) {
      let rate = seasonGrowthRate(plot.crop, season.id) * sky.growthMult;
      if (plot.fertility > 0) rate *= 1.4;
      if (plot.pest > 0) rate *= 0.5;
      if (state.weather === 'frost' && plot.moisture < 2 && crop.trait !== 'hardy') rate *= 0.5;
      plot.growth = Math.min(crop.growthDays, plot.growth + rate);
      plot.dryNights = 0;
      if (rate > 0) { report.grew += 1; plot.pop = 1; }
    } else {
      plot.dryNights += 1;
      if (plot.dryNights >= 2) {
        plot.wilted = true;
        report.wilted.push(crop.name);
      }
    }

    const drink = sky.dryRate + (crop.trait === 'thirsty' ? 1 : 0);
    plot.moisture = Math.max(0, plot.moisture - drink);
    if (plot.fertility > 0) plot.fertility -= 1;

    if (plot.pest > 0) {
      plot.pest += 1;
      if (plot.pest === 2) {
        for (const n of neighbourIndices(i)) {
          const near = state.plots[n];
          if (near.crop && !near.wilted && near.pest === 0) { near.pest = 1; report.spread += 1; break; }
        }
      }
      if (plot.pest >= 4 && !plot.wilted) {
        plot.wilted = true;
        report.wilted.push(`${crop.name} (pests)`);
      }
    }
    if (!wasRipe && isRipe(plot)) report.ripened.push(crop.name);
  }

  // A fresh infestation drifts in on the night air, unless the scarecrow stands.
  if (!state.upgrades.scarecrow && state.rng() < 0.22) {
    const growing = state.plots
      .map((p, i) => (p.crop && !p.wilted && p.pest === 0 ? i : -1))
      .filter((i) => i >= 0);
    if (growing.length > 0) {
      const hit = growing[Math.floor(state.rng() * growing.length)];
      state.plots[hit].pest = 1;
      report.pests.push(CROP_BY_ID[state.plots[hit].crop].name);
    }
  }
  return report;
}

/** Dawn: the sky waters what it waters, the sprinkler tops up, energy returns. */
export function applyDawnWeather(state) {
  const sky = weatherById(state.weather);
  for (const plot of state.plots) {
    if (plot.locked) continue;
    if (sky.dawnMoisture > 0) plot.moisture = Math.min(MAX_MOISTURE, plot.moisture + sky.dawnMoisture);
    if (state.upgrades.sprinkler && plot.crop) plot.moisture = Math.min(MAX_MOISTURE, plot.moisture + 1);
  }
}

/** Whether the year is over (past Day 40) and a new year should begin. */
export function yearFinished(state) {
  return state.day > TOTAL_DAYS;
}

/** Refresh the goal counters from the year's tallies. */
export function refreshGoals(state) {
  for (const goal of state.goals) {
    if (goal.id === 'earn') goal.value = Math.min(goal.target, state.earnedTotal);
    if (goal.id === 'orders') goal.value = Math.min(goal.target, state.ordersDone);
    if (goal.id === 'winter') goal.value = Math.min(goal.target, state.day);
  }
}

/** True when all four of the year's goals are met. */
export function allGoalsMet(state) {
  refreshGoals(state);
  return state.goals.every((g) => g.value >= g.target);
}
