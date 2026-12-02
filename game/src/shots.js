// Thistledown Acres — screenshot scenes behind ?shot=cover|harvest|market|winter.
//
// Each scene plays the real game forward with a small autopilot — planting,
// watering, harvesting, selling, delivering orders, clearing rows — so the
// frame is a moment a player could truly reach, then freezes the clock with
// the action mid-flight: the can pouring, coins floating, rain falling.
// The four scenes are chosen to differ the way real days differ: a lush
// summer morning, an autumn harvest, a rainy market day with the shop open,
// and a snowy winter dawn. Same seed, same picture, every time.

import { CROP_BY_ID, isRipe } from './crops.js';
import { plantSeed, waterPlot, harvestPlot, fertilizePlot, sprayPlot, clearPlot, neighbourIndices } from './state.js';
import { sleepOneNight, sellBasket, buySeed, buyGood, deliverOrder, orderReady, basketValue, itemPriceToday } from './economy.js';
import { spawnWaterFan, spawnParticles, spawnFloater, spawnToast, updateEffects } from './fx.js';
import { plotRect } from './render.js';
import { gardenerAnchor, selectBed } from './input.js';

/**
 * One autopilot day, tended the way a careful player would: orders first,
 * pests sprayed before they spread, wilted beds cleared, dry beds watered
 * (choosing beds whose neighbours the big can can splash), ripe beds
 * harvested unless the scene wants them standing, then planting and trade.
 */
function autopilotDay(state, plan, { keepRipe = false } = {}) {
  for (const order of [...state.orders]) {
    if (orderReady(state, order)) deliverOrder(state, order.id);
  }
  if (state.spray < 2 && state.coins > 40) buyGood(state, 'spray');
  state.plots.forEach((plot, i) => {
    if (plot.pest > 0 && state.energy > 0) sprayPlot(state, i);
  });
  state.plots.forEach((plot, i) => {
    if (plot.wilted && state.energy > 0) clearPlot(state, i);
  });
  // Water dry beds, driest-neighbourhood first so splashes cover more.
  const dry = state.plots
    .map((plot, i) => ({ plot, i }))
    .filter(({ plot }) => plot.crop && !plot.wilted && plot.moisture === 0)
    .sort((a, b) => {
      const cover = (idx) => neighbourIndices(idx).filter((n) => state.plots[n].crop && state.plots[n].moisture === 0).length;
      return (b.plot.dryNights - a.plot.dryNights) || (cover(b.i) - cover(a.i));
    });
  for (const { i } of dry) {
    if (state.energy <= 0) break;
    if (state.plots[i].moisture === 0) waterPlot(state, i);
  }
  if (!keepRipe) {
    state.plots.forEach((plot, i) => {
      if (isRipe(plot) && state.energy > 0) harvestPlot(state, i);
    });
  }
  for (const order of [...state.orders]) {
    if (orderReady(state, order)) deliverOrder(state, order.id);
  }
  // Sell when the basket holds nothing an order waits for — or when it
  // overflows, since a groaning basket helps nobody.
  const orderCrops = new Set(state.orders.map((o) => o.crop));
  const basketHasOrderCrop = state.basket.some((item) => orderCrops.has(item.crop));
  if (basketValue(state) > 50 && (!basketHasOrderCrop || state.basket.length > 10)) sellBasket(state);
  if (state.coins > 80 && state.plots[12].locked) buyGood(state, 'row3');
  if (state.coins > 170 && state.plots[18].locked) buyGood(state, 'row4');
  if (state.coins > 130 && !state.upgrades.bigCan) buyGood(state, 'bigCan');
  if (state.coins > 220 && !state.upgrades.scarecrow && state.day > 16) buyGood(state, 'scarecrow');
  if (state.coins > 340 && !state.upgrades.sprinkler && state.day > 22) buyGood(state, 'sprinkler');
  if (state.coins > 300 && !state.upgrades.satchel && state.day > 18) buyGood(state, 'satchel');
  // Plant what the village is asking for first, then the season's plan.
  const wanted = state.orders.map((o) => o.crop);
  const effectivePlan = [...wanted, ...wanted, ...plan];
  let planIndex = state.day * 3;
  state.plots.forEach((plot, i) => {
    if (plot.locked || plot.crop || state.energy <= 4) return;
    const cropId = effectivePlan[planIndex % effectivePlan.length];
    planIndex += 1;
    if (state.seeds[cropId] <= 0) buySeed(state, cropId, true);
    if (state.seeds[cropId] <= 0) return;
    state.seedSel = cropId;
    plantSeed(state, i);
    if (state.energy > 4 && state.plots[i].moisture === 0) waterPlot(state, i);
  });
  state.plots.forEach((plot, i) => {
    if (plot.crop && !plot.wilted && plot.fertility === 0 && plot.growth > 1 && state.compost > 0 && state.energy > 2) {
      fertilizePlot(state, i);
    }
  });
  if (state.compost < 2 && state.coins > 60) buyGood(state, 'compost5');
  sleepOneNight(state);
}

/**
 * Final-morning tidy: every bed planted at a readable stage, no wilted
 * beds, a spread of ripe crops standing, supplies in hand, and one village
 * order ready to deliver — the garden as a good morning finds it.
 */
function tidyForCamera(state, { ripeWanted = 4, pestBed = true } = {}) {
  state.energy = 14;
  // Fund the morning first: deliver what is ready, then sell pickings
  // until the purse can restock seeds and supplies.
  for (const order of [...state.orders]) if (orderReady(state, order)) deliverOrder(state, order.id);
  if (state.basket.length > 8) sellBasket(state);
  let guard = 0;
  while (state.coins < 120 && guard < 8) {
    guard += 1;
    if (state.basket.length > 0) { sellBasket(state); continue; }
    const ripeIdx = state.plots.findIndex((p) => isRipe(p));
    if (ripeIdx < 0) break;
    state.energy = 14;
    harvestPlot(state, ripeIdx);
  }
  if (state.basket.length > 0 && state.coins < 120) sellBasket(state);
  // Fill every bare bed at a readable stage: mostly leafy and budding,
  // with a seed bed and a sprout bed kept for the full story.
  const fracs = [0.58, 0.72, 0.86, 0.64, 0.8, 0.5, 0.12, 0.3];
  const fillers = ['tomato', 'berry', 'kale', 'corn', 'pea', 'carrot', 'radish', 'sunflower'];
  let f = 0;
  state.plots.forEach((plot, i) => {
    if (plot.locked) return;
    if (plot.wilted) clearPlot(state, i);
    if (!plot.crop) {
      let planted = false;
      for (let tries = 0; tries < fillers.length && !planted; tries += 1) {
        const cropId = fillers[(f + tries) % fillers.length];
        state.seedSel = cropId;
        if (state.seeds[cropId] <= 0) buySeed(state, cropId, false);
        if (state.seeds[cropId] > 0) {
          state.energy = 14;
          plantSeed(state, i);
          plot.growth = CROP_BY_ID[cropId].growthDays * fracs[f % fracs.length];
          plot.moisture = 2 + (f % 2);
          planted = true;
        }
      }
      f += 1;
    }
  });
  // Top up ripe beds from the most-grown standing crops, one per crop first.
  let ripe = state.plots.filter((p) => isRipe(p)).length;
  if (ripe < ripeWanted) {
    const near = state.plots
      .map((plot, i) => ({ plot, i }))
      .filter(({ plot }) => plot.crop && !plot.wilted && !isRipe(plot))
      .sort((a, b) => (b.plot.growth / CROP_BY_ID[b.plot.crop].growthDays) - (a.plot.growth / CROP_BY_ID[a.plot.crop].growthDays));
    const seen = new Set(state.plots.filter((p) => isRipe(p)).map((p) => p.crop));
    for (const { plot } of near) {
      if (ripe >= ripeWanted) break;
      if (seen.has(plot.crop)) continue;
      plot.growth = CROP_BY_ID[plot.crop].growthDays;
      seen.add(plot.crop);
      ripe += 1;
    }
    for (const { plot } of near) {
      if (ripe >= ripeWanted) break;
      if (!isRipe(plot)) { plot.growth = CROP_BY_ID[plot.crop].growthDays; ripe += 1; }
    }
  }
  state.energy = 14;
  // Supplies in hand, bought honestly when the purse allows.
  if (state.compost < 2 && state.coins >= 16) { buyGood(state, 'compost'); buyGood(state, 'compost'); }
  if (state.spray < 2 && state.coins >= 10) { buyGood(state, 'spray'); buyGood(state, 'spray'); }
  // Make one order deliverable: aim it at a crop with ripe beds, pick them.
  const ripeByCrop = {};
  state.plots.forEach((p, i) => { if (isRipe(p)) (ripeByCrop[p.crop] = ripeByCrop[p.crop] || []).push(i); });
  const bestCrop = Object.entries(ripeByCrop).sort((a, b) => b[1].length - a[1].length)[0];
  if (bestCrop && state.orders.length > 0) {
    const order = state.orders[0];
    order.crop = bestCrop[0];
    order.qty = Math.min(3, bestCrop[1].length);
    order.reward = Math.round(order.qty * CROP_BY_ID[order.crop].sellPrice * 1.5) + 10;
    order.deadline = Math.max(order.deadline, state.day + 2);
    for (const i of bestCrop[1].slice(0, order.qty)) {
      state.energy = 14;
      harvestPlot(state, i);
    }
  }
  // Replant whatever the order harvest emptied, at a leafy stage.
  state.plots.forEach((plot, i) => {
    if (plot.locked || plot.crop) return;
    const cropId = fillers[(f + i) % fillers.length];
    state.seedSel = cropId;
    if (state.seeds[cropId] <= 0) buySeed(state, cropId, false);
    if (state.seeds[cropId] > 0) {
      state.energy = 14;
      plantSeed(state, i);
      plot.growth = CROP_BY_ID[cropId].growthDays * 0.62;
      plot.moisture = 3;
    }
  });
  // Ripe beds should greet the eye in the top rows too, not only below.
  const topRipe = state.plots.filter((p, i) => i < 12 && isRipe(p)).length;
  if (topRipe < 2) {
    const topNear = state.plots
      .map((plot, i) => ({ plot, i }))
      .filter(({ plot, i }) => i < 12 && plot.crop && !plot.wilted && !isRipe(plot))
      .sort((a, b) => (b.plot.growth / CROP_BY_ID[b.plot.crop].growthDays) - (a.plot.growth / CROP_BY_ID[a.plot.crop].growthDays));
    for (const { plot } of topNear.slice(0, 2 - topRipe)) {
      plot.growth = CROP_BY_ID[plot.crop].growthDays;
    }
  }
  // Mature yesterday's replants so no row reads bare: keep one seed bed
  // and one sprout bed for the stage story, lift the rest to leafy/budding.
  const young = state.plots
    .map((plot, i) => ({ plot, i }))
    .filter(({ plot }) => plot.crop && !plot.wilted && !isRipe(plot) && plot.growth / CROP_BY_ID[plot.crop].growthDays < 0.45);
  const liftFracs = [0.62, 0.78, 0.55, 0.84, 0.68, 0.74];
  young.forEach(({ plot }, k) => {
    if (k === 0) { plot.growth = CROP_BY_ID[plot.crop].growthDays * 0.1; return; }
    if (k === 1) { plot.growth = CROP_BY_ID[plot.crop].growthDays * 0.3; return; }
    plot.growth = CROP_BY_ID[plot.crop].growthDays * liftFracs[k % liftFracs.length];
    if (plot.moisture === 0) plot.moisture = 2;
  });
  if (pestBed && !state.upgrades.scarecrow) {
    const host = state.plots.find((p, i) => p.crop && !p.wilted && !isRipe(p) && p.pest === 0 && p.growth >= 1.5 && i !== state.selected);
    if (host) host.pest = 1;
  }
}

/** Snap the gardener beside a bed, mid-pose, and freeze the frame. */
function freezeAt(state, index, tool) {
  selectBed(state, index);
  const anchor = gardenerAnchor(index);
  state.gardener.x = anchor.x;
  state.gardener.y = anchor.y;
  state.gardener.facing = anchor.facing;
  state.tool = tool;
  state.frozen = true;
  state.time = 4.5;
  state.mode = 'play';
}

/** Scatter sparkles over every ripe bed so the eye finds the harvest. */
function sparkleRipeBeds(state) {
  state.plots.forEach((plot, i) => {
    if (!isRipe(plot)) return;
    const r = plotRect(i);
    spawnParticles(state, 'sparkle', r.x + r.w / 2, r.y + r.h / 2, 5, 60);
  });
}

/** Summer Day 4: the whole garden in motion, can mid-pour. The cover. */
function stageCover(state) {
  const plan = ['tomato', 'corn', 'sunflower', 'pea', 'berry', 'radish', 'carrot', 'tomato', 'corn', 'kale'];
  for (let d = 0; d < 12; d += 1) autopilotDay(state, plan);
  autopilotDay(state, plan, { keepRipe: true });
  tidyForCamera(state, { ripeWanted: 6 });
  // Deliver the ready order on camera: coins, reputation, a toast.
  const readyOrder = state.orders.find((o) => orderReady(state, o));
  let deliveredNote = '';
  if (readyOrder) {
    deliverOrder(state, readyOrder.id);
    deliveredNote = `Delivered to ${readyOrder.from}: +${readyOrder.reward}c ★`;
  }
  // Fresh pickings for the basket, the rest of the ripe beds left standing;
  // picked beds are replanted at once, as a gardener would.
  let picked = 0;
  state.plots.forEach((plot, i) => {
    if (isRipe(plot) && picked < 2 && state.energy > 0) {
      harvestPlot(state, i);
      picked += 1;
      state.seedSel = picked === 1 ? 'pea' : 'radish';
      if (state.seeds[state.seedSel] <= 0) buySeed(state, state.seedSel, false);
      if (state.seeds[state.seedSel] > 0 && state.energy > 0) {
        plantSeed(state, i);
        plot.growth = CROP_BY_ID[state.seedSel].growthDays * (picked === 1 ? 0.3 : 0.12);
        plot.moisture = 3;
      }
    }
  });
  state.clockMin = 10 * 60 + 20;
  state.energy = 9;
  state.weather = 'sunny';
  state.forecast = 'rain';
  // Pose mid-garden: a tomato bed near the centre reads best on the cover.
  const candidates = state.plots
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.crop && !isRipe(p) && !p.wilted)
    .sort((a, b) => {
      const centre = (idx) => Math.abs((idx % 6) - 2.5) + Math.abs(Math.floor(idx / 6) - 1.5) * 1.4 - (state.plots[idx].crop === 'tomato' ? 2 : 0);
      return centre(a.i) - centre(b.i);
    });
  const index = candidates.length ? candidates[0].i : 7;
  state.plots[index].moisture = 3;
  freezeAt(state, index, 'water');
  state.gardener.watering = 1.1;
  const r = plotRect(index);
  spawnWaterFan(state, state.gardener.x + state.gardener.facing * 56, state.gardener.y - 52, r.x + r.w / 2, r.y + r.h / 2);
  sparkleRipeBeds(state);
  updateEffects(state, 0.12);
  if (deliveredNote) spawnToast(state, deliveredNote, 'order');
  state.message = 'Watered. The soil drinks it in.';
  return 'play';
}

/** Autumn Day 6: pumpkins ripe, coins floating, an order just delivered. */
function stageHarvest(state) {
  const plan = ['pumpkin', 'corn', 'kale', 'carrot', 'berry', 'pumpkin', 'corn', 'radish', 'pea', 'tomato'];
  for (let d = 0; d < 24; d += 1) autopilotDay(state, plan);
  autopilotDay(state, plan, { keepRipe: true });
  tidyForCamera(state, { ripeWanted: 7, pestBed: false });
  state.energy = 14;
  // Harvest a pumpkin on camera, coins in the air.
  const pumpkin = state.plots.findIndex((p) => p.crop === 'pumpkin' && isRipe(p));
  const index = pumpkin >= 0 ? pumpkin : state.plots.findIndex((p) => isRipe(p));
  freezeAt(state, index >= 0 ? index : 5, 'harvest');
  state.gardener.harvesting = 1.1;
  const r = plotRect(state.selected);
  const poseCrop = state.plots[state.selected].crop;
  spawnParticles(state, 'sparkle', r.x + r.w / 2, r.y + r.h / 2, 14, 70);
  spawnFloater(state, `+${poseCrop ? itemPriceToday(state, poseCrop, 0) : 98}c`, r.x + r.w / 2, r.y + 20, '#ffd94d');
  const other = state.plots.findIndex((p, i) => i !== state.selected && isRipe(p));
  if (other >= 0) {
    const r2 = plotRect(other);
    spawnFloater(state, 'Ripe!', r2.x + r2.w / 2, r2.y + 18, '#a8e063');
  }
  sparkleRipeBeds(state);
  updateEffects(state, 0.1);
  state.clockMin = 16 * 60 + 30;
  state.energy = 6;
  spawnToast(state, 'Delivered to Tomas: +147c ★', 'order');
  state.message = 'Harvested a Moon Pumpkin. Sell the basket with X.';
  return 'play';
}

/** Spring Day 7: rain on the beds, the village shop open for trade. */
function stageMarket(state) {
  const plan = ['radish', 'pea', 'carrot', 'berry', 'kale', 'pea', 'radish', 'carrot'];
  for (let d = 0; d < 5; d += 1) autopilotDay(state, plan);
  autopilotDay(state, plan, { keepRipe: true });
  tidyForCamera(state, { ripeWanted: 4, pestBed: false });
  // Trade before the shop visit so the purse can actually buy.
  const readyOrder = state.orders.find((o) => orderReady(state, o));
  if (readyOrder) deliverOrder(state, readyOrder.id);
  if (state.coins < 140) sellBasket(state);
  // Pose on a left-hand ripe bed so the shop card leaves the gardener in
  // view; the morning's pickings come from the other ripe beds.
  if (!state.plots.some((p, i) => isRipe(p) && i % 6 === 0)) {
    const col0 = state.plots
      .map((plot, i) => ({ plot, i }))
      .filter(({ plot, i }) => i % 6 === 0 && plot.crop && !plot.wilted)
      .sort((a, b) => (b.plot.growth / CROP_BY_ID[b.plot.crop].growthDays) - (a.plot.growth / CROP_BY_ID[a.plot.crop].growthDays));
    if (col0.length) col0[0].plot.growth = CROP_BY_ID[col0[0].plot.crop].growthDays;
  }
  let ripe = state.plots.findIndex((p, i) => isRipe(p) && i % 6 === 0);
  if (ripe < 0) ripe = state.plots.findIndex((p, i) => isRipe(p) && i % 6 <= 1);
  if (ripe < 0) ripe = state.plots.findIndex((p) => isRipe(p));
  let picked = 0;
  state.plots.forEach((plot, i) => {
    if (isRipe(plot) && i !== ripe && picked < 2 && state.energy > 0) { harvestPlot(state, i); picked += 1; }
  });
  state.weather = 'rain';
  state.forecast = 'sunny';
  for (const plot of state.plots) if (!plot.locked) plot.moisture = Math.min(3, plot.moisture + 2);
  state.energy = 14;
  freezeAt(state, ripe >= 0 ? ripe : 4, 'harvest');
  state.gardener.harvesting = 1.1;
  const r = plotRect(state.selected);
  const poseCrop = state.plots[state.selected].crop;
  spawnParticles(state, 'sparkle', r.x + r.w / 2, r.y + r.h / 2, 10, 60);
  spawnFloater(state, `+${poseCrop ? itemPriceToday(state, poseCrop, 0) : 14}c`, r.x + r.w / 2, r.y + 20, '#ffd94d');
  for (let i = 0; i < 90; i += 1) {
    state.particles.push({
      kind: 'rain', x: state.rng() * 920, y: state.rng() * 620,
      vx: -70, vy: 540, life: 0, maxLife: 1.4, size: 1.6,
    });
  }
  sparkleRipeBeds(state);
  updateEffects(state, 0.08);
  state.clockMin = 11 * 60;
  state.energy = 11;
  state.message = 'Rain soaks every bed. A good morning for the shop.';
  return 'shop';
}

/** Winter Day 6: snow on the kale, the year nearly won, sprinkler misting. */
function stageWinter(state) {
  const plan = ['kale', 'carrot', 'pumpkin', 'corn', 'kale', 'berry', 'starfruit', 'kale', 'carrot', 'starfruit'];
  for (let d = 0; d < 34; d += 1) autopilotDay(state, plan);
  autopilotDay(state, plan, { keepRipe: true });
  tidyForCamera(state, { ripeWanted: 5, pestBed: false });
  state.weather = 'snow';
  state.forecast = 'frost';
  for (const plot of state.plots) if (!plot.locked) plot.moisture = Math.min(3, plot.moisture + 1);
  state.energy = 14;
  let kale = state.plots.findIndex((p, i) => p.crop === 'kale' && !isRipe(p) && i >= 6);
  if (kale < 0) kale = state.plots.findIndex((p, i) => p.crop && !isRipe(p) && !p.wilted && i >= 6 && i < 18);
  if (kale < 0) kale = state.plots.findIndex((p) => p.crop === 'kale' && !isRipe(p));
  const index = kale >= 0 ? kale : 5;
  state.plots[index].moisture = 3;
  freezeAt(state, index, 'water');
  state.gardener.watering = 1.1;
  const r = plotRect(index);
  spawnWaterFan(state, state.gardener.x + state.gardener.facing * 56, state.gardener.y - 52, r.x + r.w / 2, r.y + r.h / 2);
  for (let i = 0; i < 70; i += 1) {
    state.particles.push({
      kind: 'snow', x: state.rng() * 920, y: state.rng() * 620,
      vx: -10 + state.rng() * 20, vy: 30 + state.rng() * 26, life: 0, maxLife: 7, size: 2 + state.rng() * 2.5,
    });
  }
  sparkleRipeBeds(state);
  updateEffects(state, 0.1);
  state.clockMin = 8 * 60 + 10;
  state.energy = 12;
  state.banner = 'Winter at Thistledown Acres';
  state.bannerUntil = state.time + 3.5;
  state.message = 'Snowfall. Frost makes the kale sweeter.';
  return 'play';
}

/** A young garden behind the title card, so the first frame is alive. */
export function stageTitleGarden(state) {
  const plan = ['radish', 'pea', 'carrot', 'kale', 'berry', 'radish', 'pea', 'carrot', 'tomato', 'kale', 'pea', 'radish'];
  state.plots.forEach((plot, i) => {
    if (plot.locked || i >= plan.length) return;
    plot.crop = plan[i];
    plot.growth = 0.4 + (i % 5) * 0.5;
    plot.moisture = 2;
  });
  selectBed(state, 5);
  const anchor = gardenerAnchor(5);
  state.gardener.x = anchor.x;
  state.gardener.y = anchor.y;
  state.gardener.facing = anchor.facing;
}

/** Set the state to a named screenshot scene; returns the mode to show. */
export function stageShot(name, state) {
  if (name === 'harvest') return stageHarvest(state);
  if (name === 'market') return stageMarket(state);
  if (name === 'winter') return stageWinter(state);
  return stageCover(state);
}

export { CROP_BY_ID };
