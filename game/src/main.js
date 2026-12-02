// Thistledown Acres — boot, the game loop, and the action layer.
//
// This file wires the garden together: it owns the live state, turns input
// into the rule functions from state.js and economy.js, answers every verb
// with particles, floaters, and sound, and walks the gardener between beds.
// A day ends cleanly — sleep settles growth, the night summary reports it,
// and a button begins the morning. The year ends at Day 40 with the four
// goals judged and a new year offered. Screenshot scenes (?shot=...) stage
// the same state through the same rules and freeze it for the camera.

import { CROPS, CROP_BY_ID, seasonOfDay } from './crops.js';
import {
  newGame, plantSeed, waterPlot, fertilizePlot, sprayPlot, harvestPlot, clearPlot,
  refreshGoals, allGoalsMet, yearFinished,
} from './state.js';
import {
  sleepOneNight, sellBasket, buySeed, buyGood, deliverOrder, refreshOrders,
  itemPriceToday, reputationTier,
} from './economy.js';
import { drawGarden, plotRect, VIEW_W, VIEW_H } from './render.js';
import { spawnParticles, spawnWaterFan, spawnFloater, spawnToast, spawnAmbient, updateEffects } from './fx.js';
import { initPanels, renderPanels, renderShop, renderNightSummary, showCard, setMessage, renderToasts } from './panels.js';
import { attachInput, selectBed } from './input.js';
import { playSound, toggleMute, isMuted } from './audio.js';
import { stageShot, stageTitleGarden } from './shots.js';
import { weatherLine } from './weather.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shotName = params.get('shot');

let state = newGame(seed);
refreshOrders(state);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/** The gardener's can spout position, where water particles are born. */
function canSpout() {
  const g = state.gardener;
  return { x: g.x + g.facing * 56, y: g.y - 52 };
}

/** Apply the current tool to a bed, with sound and particles for the answer. */
function applyTool(index) {
  if (state.mode !== 'play') return;
  selectBed(state, index);
  const plot = state.plots[index];
  const r = plotRect(index);
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const energyBefore = state.energy;
  let message = '';
  let sound = 'deny';

  if (state.tool === 'plant') {
    message = plantSeed(state, index);
    if (state.energy < energyBefore) { sound = 'plant'; spawnParticles(state, 'puff', cx, cy + 10, 8, 40); }
  } else if (state.tool === 'water') {
    message = waterPlot(state, index);
    if (state.energy < energyBefore) {
      sound = 'water';
      const spout = canSpout();
      spawnWaterFan(state, spout.x, spout.y, cx, cy);
      spawnParticles(state, 'drop', cx, cy, 10, 60);
    }
  } else if (state.tool === 'feed') {
    message = fertilizePlot(state, index);
    if (state.energy < energyBefore) { sound = 'feed'; spawnParticles(state, 'puff', cx, cy, 10, 50); }
  } else if (state.tool === 'spray') {
    message = sprayPlot(state, index);
    if (state.energy < energyBefore) { sound = 'spray'; spawnParticles(state, 'sparkle', cx, cy, 8, 50); }
  } else if (state.tool === 'harvest') {
    const cropId = plot.crop;
    const basketBefore = state.basket.length;
    message = harvestPlot(state, index);
    if (state.basket.length > basketBefore && cropId) {
      sound = 'harvest';
      spawnParticles(state, 'sparkle', cx, cy, 14, 70);
      const item = state.basket[state.basket.length - 1];
      const star = item.quality === 2 ? ' ★★' : item.quality === 1 ? ' ★' : '';
      spawnFloater(state, `${CROP_BY_ID[cropId].name}${star}`, cx, r.y + 16, item.quality ? '#ffd94d' : '#eafbe7');
    }
  } else if (state.tool === 'clear') {
    message = clearPlot(state, index);
    if (state.energy < energyBefore) { sound = 'feed'; spawnParticles(state, 'puff', cx, cy, 10, 50); }
  }

  playSound(sound);
  setMessage(state, message);
  if (state.energy === 0) setMessage(state, `${message} The light is fading — end the day with N.`);
  refreshGoals(state);
  renderPanels(state);
}

/** Pick a tool by id and say what it does. */
function selectTool(tool) {
  state.tool = tool;
  const hints = {
    plant: `Planting ${CROP_BY_ID[state.seedSel].name}. Click a bare bed. Q/E changes the packet.`,
    water: 'Watering. Wet soil grows tonight; dry soil stalls.',
    feed: `Feeding with compost (×${state.compost}). Fed beds grow faster and shine.`,
    spray: `Spraying pests (×${state.spray} charges). Cure a bed before bugs spread.`,
    harvest: 'Harvesting. Ripe beds wear a gold ! badge.',
    clear: 'Clearing. Removes a wilted or unwanted crop.',
  };
  setMessage(state, hints[tool] || '');
  renderPanels(state);
}

/** Pick a seed packet from the inventory. */
function selectSeed(cropId) {
  state.seedSel = cropId;
  state.tool = 'plant';
  const crop = CROP_BY_ID[cropId];
  setMessage(state, `${crop.name}: ${crop.growthDays} nights, sells ~${itemPriceToday(state, cropId, 0)}c today. ${crop.blurb}`);
  renderPanels(state);
}

/** Cycle the seed packet with Q/E. */
function cycleSeed(dir) {
  const ids = CROPS.map((c) => c.id);
  const next = (ids.indexOf(state.seedSel) + dir + ids.length) % ids.length;
  selectSeed(ids[next]);
}

/** Buy seed from the inventory panel or the B key. */
function buySeedAction(cropId, bulk) {
  const coinsBefore = state.coins;
  const message = buySeed(state, cropId, bulk);
  playSound(state.coins < coinsBefore ? 'buy' : 'deny');
  setMessage(state, message);
  renderPanels(state);
}

/** Buy a shop good; land and tools get a toast and a little ceremony. */
function buyGoodAction(goodId) {
  const coinsBefore = state.coins;
  const message = buyGood(state, goodId);
  const bought = state.coins < coinsBefore;
  playSound(bought ? 'buy' : 'deny');
  setMessage(state, message);
  if (bought) {
    spawnToast(state, message, 'buy');
    if (goodId === 'row3' || goodId === 'row4') {
      const row = goodId === 'row3' ? 2 : 3;
      for (let c = 0; c < 6; c += 1) {
        const r = plotRect(row * 6 + c);
        spawnParticles(state, 'puff', r.x + r.w / 2, r.y + r.h / 2, 6, 60);
      }
      playSound('season');
    }
  }
  renderPanels(state);
  renderShop(state);
}

/** Sell the basket at today's prices, coins floating over the gardener. */
function sellBasketAction() {
  const coins = sellBasket(state);
  if (coins <= 0) {
    playSound('deny');
    setMessage(state, 'The basket is empty. Harvest a ripe bed first.');
    return;
  }
  playSound('sell');
  spawnFloater(state, `+${coins}c`, state.gardener.x, state.gardener.y - 74, '#ffd94d');
  spawnToast(state, `Sold the basket for ${coins}c`, 'sell');
  setMessage(state, `Sold for ${coins} coins. The market thanks you.`);
  refreshGoals(state);
  renderPanels(state);
}

/** Deliver a village order from the order board. */
function deliverOrderAction(orderId) {
  const doneBefore = state.ordersDone;
  const message = deliverOrder(state, orderId);
  if (state.ordersDone > doneBefore) {
    playSound('order');
    spawnToast(state, message, 'order');
    spawnFloater(state, '★', state.gardener.x, state.gardener.y - 74, '#ffd94d');
  } else {
    playSound('deny');
  }
  setMessage(state, message);
  refreshGoals(state);
  renderPanels(state);
}

/** End the day: sleep, settle the night, and report the morning. */
function endDay() {
  if (state.mode !== 'play') return;
  const seasonBefore = seasonOfDay(state.day).id;
  sleepOneNight(state);
  if (yearFinished(state)) {
    showYearEnd();
    return;
  }
  state.mode = 'night';
  renderNightSummary(state);
  showCard('night');
  renderPanels(state);
  if (seasonOfDay(state.day).id !== seasonBefore) playSound('season');
}

/** Begin the morning after the night summary. */
function beginDay() {
  state.mode = 'play';
  showCard(null);
  playSound('dawn');
  setMessage(state, `Day ${state.day}. ${weatherLine(state.weather)}`);
  renderPanels(state);
}

/** The year's judgement: goals met, tallies, and the road to a new year. */
function showYearEnd() {
  state.mode = 'over';
  const won = allGoalsMet(state);
  state.wonYear = won;
  const tier = reputationTier(state.ordersDone);
  document.getElementById('over-title').textContent = won
    ? 'Master Gardener of Thistledown'
    : 'The Year Draws to a Close';
  const goalLines = state.goals.map((g) => `${g.value >= g.target ? '✓' : '○'} ${g.label} (${g.value}/${g.target})`).join('<br>');
  document.getElementById('over-body').innerHTML =
    `${won ? 'All four goals met. The village raises a cup of berry cordial to you.' : 'The beds rest under the first snow. The goals you missed will keep for next year.'}<br><br>` +
    `${goalLines}<br><br>` +
    `Earned ${state.earnedTotal}c · Harvested ${state.harvestedTotal} crops · ${state.ordersDone} orders delivered · Standing: ${tier.name}.`;
  showCard('over');
  playSound(won ? 'season' : 'dawn');
  renderPanels(state);
}

/** Start the year from the title card. */
function startGame() {
  const year = state.year;
  state = newGame(seed);
  state.year = year;
  refreshOrders(state);
  state.mode = 'play';
  showCard(null);
  selectBed(state, 7);
  setMessage(state, `Day 1. ${weatherLine(state.weather)} Plant, water, and mind the calendar.`);
  playSound('dawn');
  renderPanels(state);
}

/** Garden a new year, keeping coins, tools, cleared land, and supplies. */
function restartYear() {
  const keep = {
    year: state.year + 1, coins: state.coins, upgrades: { ...state.upgrades },
    seeds: { ...state.seeds }, compost: state.compost, spray: state.spray,
    row3: !state.plots[12].locked, row4: !state.plots[18].locked,
    ordersDone: state.ordersDone,
  };
  state = newGame(seed + keep.year * 101);
  state.year = keep.year;
  state.coins = keep.coins;
  state.upgrades = keep.upgrades;
  state.seeds = keep.seeds;
  state.compost = keep.compost;
  state.spray = keep.spray;
  state.ordersDone = keep.ordersDone;
  if (keep.row3) for (let c = 0; c < 6; c += 1) state.plots[12 + c].locked = false;
  if (keep.row4) for (let c = 0; c < 6; c += 1) state.plots[18 + c].locked = false;
  refreshOrders(state);
  state.mode = 'play';
  showCard(null);
  selectBed(state, 7);
  setMessage(state, `Year ${state.year} begins. ${weatherLine(state.weather)}`);
  playSound('season');
  renderPanels(state);
}

/** Open or close the village shop overlay. */
function toggleShop() {
  if (state.mode === 'shop') {
    state.mode = 'play';
    showCard(null);
  } else if (state.mode === 'play') {
    state.mode = 'shop';
    renderShop(state);
    showCard('shop');
  }
  renderPanels(state);
}

/** Open or close the help card, remembering where to return. */
let helpReturn = 'play';
function toggleHelp() {
  if (state.mode === 'help') {
    state.mode = helpReturn;
    showCard(helpReturn === 'title' ? 'title' : null);
  } else if (state.mode === 'play' || state.mode === 'title' || state.mode === 'pause') {
    helpReturn = state.mode === 'pause' ? 'play' : state.mode;
    state.mode = 'help';
    showCard('help');
  }
}

/** Pause or resume the garden. */
function togglePause() {
  if (state.mode === 'pause') {
    state.mode = 'play';
    showCard(null);
  } else if (state.mode === 'play') {
    state.mode = 'pause';
    showCard('pause');
  } else if (state.mode === 'shop' || state.mode === 'help') {
    state.mode = 'play';
    showCard(null);
  }
}

/** Mute or unmute, updating the button label. */
function toggleMuteAction() {
  const muted = toggleMute();
  document.getElementById('sound-btn').textContent = muted ? 'Sound: Off (M)' : 'Sound: On (M)';
}

const actions = {
  applyTool, selectTool, selectSeed, cycleSeed,
  buySeed: buySeedAction, buyGood: buyGoodAction,
  sellBasket: sellBasketAction, deliverOrder: deliverOrderAction,
  endDay, beginDay, startGame, restartYear,
  toggleShop, toggleHelp, togglePause, toggleMute: toggleMuteAction,
};

initPanels(actions);
const input = attachInput(canvas, () => state, actions);

// Buttons that live outside the panels.
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('title-help-btn').addEventListener('click', toggleHelp);
document.getElementById('help-btn').addEventListener('click', toggleHelp);
document.getElementById('help-close').addEventListener('click', toggleHelp);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', restartYear);
document.getElementById('over-restart').addEventListener('click', restartYear);
document.getElementById('night-begin').addEventListener('click', beginDay);
document.getElementById('shop-btn').addEventListener('click', toggleShop);
document.getElementById('end-day').addEventListener('click', endDay);
document.getElementById('sell-btn').addEventListener('click', sellBasketAction);
document.getElementById('sound-btn').addEventListener('click', toggleMuteAction);

// The opening frame: a staged screenshot, or the title over a young garden.
if (shotName) {
  const mode = stageShot(shotName, state);
  if (mode === 'shop') {
    state.mode = 'shop';
    renderShop(state);
    showCard('shop');
  } else {
    showCard(null);
  }
  setMessage(state, state.message);
} else {
  stageTitleGarden(state);
  state.mode = 'title';
  showCard('title');
}
renderPanels(state);

// A small handle for the maker's own checks: the live state and actions.
window.Thistledown = {
  get state() { return state; },
  actions,
  isMuted,
};

/** Walk the gardener toward her target bed at a steady pace. */
function updateGardener(dt) {
  const g = state.gardener;
  const dx = g.tx - g.x;
  const dy = g.ty - g.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 2) {
    const step = Math.min(dist, 300 * dt);
    g.x += (dx / dist) * step;
    g.y += (dy / dist) * step;
    g.walkPhase += dt * 11;
    if (Math.abs(dx) > 6) g.facing = dx > 0 ? 1 : -1;
  }
  if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);
  if (g.harvesting > 0) g.harvesting = Math.max(0, g.harvesting - dt);
}

let last = performance.now();
let toastClock = 0;

/** One frame: advance the living garden, then draw it. */
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    state.time += dt;
    if (state.mode === 'play' || state.mode === 'title') {
      updateGardener(dt);
      spawnAmbient(state, VIEW_W, VIEW_H);
      updateEffects(state, dt);
      toastClock += dt;
      if (toastClock > 0.3) { toastClock = 0; renderToasts(state); }
    }
  }
  drawGarden(ctx, state, input.getHover());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
