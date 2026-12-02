// Thistledown Acres — the village economy: market, orders, and the shop.
//
// Coins move in a loop the player steers: harvests fill the basket, the
// basket sells at prices that drift every morning (with a seasonal demand
// bonus on top), and coins buy seeds, compost, spray, better tools, and new
// rows of beds. Village orders sit beside the market as the steadier trade:
// deliver a named crop by a named day for a premium and a point of
// reputation, and reputation itself raises every price and unlocks the
// starfruit seed. Nothing here touches the canvas; it only moves numbers.

import { CROPS, CROP_BY_ID, seasonOfDay, sellPriceToday, seedPriceToday, DAYS_PER_SEASON } from './crops.js';
import { ROW_CLEAR_COST, ENERGY_PER_DAY, advanceNightGrowth, applyDawnWeather, refreshGoals } from './state.js';
import { rollWeather } from './weather.js';

export const QUALITY_MULT = [1, 1.5, 2.2]; // plain, silver star, gold star
export const VILLAGERS = ['Mabel', 'Tomas', 'Priya', 'Old Fen', 'June', 'Ruth', 'Caspar', 'Wren'];

/** Reputation tiers: name, the orders needed, and the price bonus they earn. */
export const REP_TIERS = [
  { name: 'Newcomer', at: 0, priceBonus: 1 },
  { name: 'Known', at: 3, priceBonus: 1.1 },
  { name: 'Trusted', at: 6, priceBonus: 1.2 },
  { name: 'Master', at: 10, priceBonus: 1.3 },
];

/** The reputation tier a gardener stands in, by orders completed. */
export function reputationTier(ordersDone) {
  let tier = REP_TIERS[0];
  for (const t of REP_TIERS) if (ordersDone >= t.at) tier = t;
  return tier;
}

/** This morning's market drift: each price wanders a little from yesterday. */
export function rollDailyMarket(state) {
  for (const crop of CROPS) {
    state.marketPrev[crop.id] = state.market[crop.id];
    const drift = 0.85 + state.rng() * 0.4; // 0.85x .. 1.25x
    state.market[crop.id] = Math.min(1.3, Math.max(0.75, state.market[crop.id] * 0.5 + drift * 0.5));
  }
}

/** The price one basket item of a crop and quality fetches today. */
export function itemPriceToday(state, cropId, quality) {
  const seasonId = seasonOfDay(state.day).id;
  const base = sellPriceToday(cropId, seasonId, state.market[cropId], reputationTier(state.ordersDone).priceBonus);
  return Math.round(base * QUALITY_MULT[quality]);
}

/** What the whole basket would fetch if sold right now. */
export function basketValue(state) {
  return state.basket.reduce((sum, item) => sum + itemPriceToday(state, item.crop, item.quality), 0);
}

/** Count basket items per crop, for the inventory panel and orders. */
export function basketCounts(state) {
  const counts = {};
  for (const item of state.basket) counts[item.crop] = (counts[item.crop] || 0) + 1;
  return counts;
}

/** Sell the whole basket at today's prices. Returns the coins earned. */
export function sellBasket(state) {
  if (state.basket.length === 0) return 0;
  const coins = basketValue(state);
  state.basket = [];
  state.coins += coins;
  state.earnedTotal += coins;
  return coins;
}

/** Buy one seed packet (or five with bulk); returns a message for the player. */
export function buySeed(state, cropId, bulk = false) {
  const crop = CROP_BY_ID[cropId];
  if (reputationTier(state.ordersDone).at < crop.repNeeded && state.ordersDone < crop.repNeeded) {
    return `${crop.name} seeds are kept for trusted gardeners (${crop.repNeeded} orders).`;
  }
  const count = bulk ? 5 : 1;
  const price = seedPriceToday(cropId, state.upgrades.satchel) * count;
  if (state.coins < price) return `Not enough coins for ${count} ${crop.name} seed${count > 1 ? 's' : ''} (${price}c).`;
  state.coins -= price;
  state.seeds[cropId] += count;
  return `Bought ${count} ${crop.name} seed${count > 1 ? 's' : ''} for ${price}c.`;
}

/** The shop's standing goods: consumables, tools, and new rows of beds. */
export const SHOP_GOODS = [
  { id: 'compost', name: 'Compost Bag', price: 8, kind: 'consumable', blurb: 'Feed a bed: faster growth, star-quality fruit.' },
  { id: 'compost5', name: 'Compost ×5', price: 35, kind: 'consumable', blurb: 'Five bags, a small saving.' },
  { id: 'spray', name: 'Pest Spray', price: 5, kind: 'consumable', blurb: 'One charge. Cures an infested bed.' },
  { id: 'bigCan', name: 'Big Copper Can', price: 70, kind: 'upgrade', blurb: 'Watering splashes neighbouring beds too.' },
  { id: 'satchel', name: 'Seed Satchel', price: 80, kind: 'upgrade', blurb: 'All seeds 20% cheaper, forever.' },
  { id: 'scarecrow', name: 'Scarecrow', price: 90, kind: 'upgrade', blurb: 'No new pest infestations, ever.' },
  { id: 'sprinkler', name: 'Dawn Sprinkler', price: 160, kind: 'upgrade', blurb: 'Every planted bed +1 moisture each morning.' },
  { id: 'row3', name: 'Clear Row 3', price: ROW_CLEAR_COST[2], kind: 'land', blurb: 'Six new beds in the southern grass.' },
  { id: 'row4', name: 'Clear Row 4', price: ROW_CLEAR_COST[3], kind: 'land', blurb: 'The last six beds, by the fence.' },
];

/** Buy a shop good by id; returns a message for the player. */
export function buyGood(state, goodId) {
  const good = SHOP_GOODS.find((g) => g.id === goodId);
  if (!good) return 'The shopkeeper shrugs.';
  if (good.kind === 'upgrade' && state.upgrades[goodId]) return `${good.name} is already yours.`;
  if (good.kind === 'land') {
    const row = goodId === 'row3' ? 2 : 3;
    if (!state.plots[row * 6].locked) return 'That row is already cleared.';
  }
  if (state.coins < good.price) return `Not enough coins for ${good.name} (${good.price}c).`;
  state.coins -= good.price;
  if (goodId === 'compost') state.compost += 1;
  else if (goodId === 'compost5') state.compost += 5;
  else if (goodId === 'spray') state.spray += 1;
  else if (good.kind === 'upgrade') state.upgrades[goodId] = true;
  else if (good.kind === 'land') {
    const row = goodId === 'row3' ? 2 : 3;
    for (let c = 0; c < 6; c += 1) state.plots[row * 6 + c].locked = false;
  }
  return `Bought ${good.name} for ${good.price}c.`;
}

/** One village order: a named crop, a quantity, a deadline, a premium. */
export function makeOrder(state) {
  const seasonId = seasonOfDay(state.day).id;
  const pool = CROPS.filter((c) => c.repNeeded <= state.ordersDone && c.id !== 'starfruit');
  const inSeason = pool.filter((c) => c.loves.includes(seasonId));
  const choices = inSeason.length > 0 && state.rng() < 0.7 ? inSeason : pool;
  const crop = choices[Math.floor(state.rng() * choices.length)];
  const qty = 2 + Math.floor(state.rng() * 3); // 2..4
  const days = crop.growthDays + 2 + Math.floor(state.rng() * 3);
  const reward = Math.round(qty * crop.sellPrice * 1.5) + 10;
  return {
    id: `ord-${state.day}-${Math.floor(state.rng() * 1e6)}`,
    crop: crop.id, qty, reward,
    deadline: Math.min(40, state.day + days),
    from: VILLAGERS[Math.floor(state.rng() * VILLAGERS.length)],
  };
}

/** Keep three orders on the board, replacing finished and expired ones. */
export function refreshOrders(state) {
  state.orders = state.orders.filter((o) => o.deadline >= state.day);
  while (state.orders.length < 3) {
    let order = makeOrder(state);
    // The board never asks for the same crop twice at once.
    for (let tries = 0; tries < 6 && state.orders.some((o) => o.crop === order.crop); tries += 1) {
      order = makeOrder(state);
    }
    state.orders.push(order);
  }
}

/** Whether the basket currently holds enough of an order's crop. */
export function orderReady(state, order) {
  return (basketCounts(state)[order.crop] || 0) >= order.qty;
}

/**
 * Sleep one night and wake to a new day: growth settles, the forecast
 * becomes the weather, dawn moisture lands, prices drift, the order board
 * refills, and energy returns. The player flow and the screenshot scenes
 * both call this, so a staged morning is a real morning.
 */
export function sleepOneNight(state) {
  const report = advanceNightGrowth(state);
  state.nightReport = report;
  state.day += 1;
  state.weather = state.forecast;
  state.forecast = rollWeather(seasonOfDay(state.day + 1).id, state.rng);
  applyDawnWeather(state);
  rollDailyMarket(state);
  refreshOrders(state);
  state.energy = ENERGY_PER_DAY;
  state.clockMin = 7 * 60;
  refreshGoals(state);
  if ((state.day - 1) % DAYS_PER_SEASON === 0 && state.day > 1) {
    state.banner = `${seasonOfDay(state.day).name} at Thistledown Acres`;
    state.bannerUntil = state.time + 4;
  }
  return report;
}

/** Deliver an order from the basket: premium coins and a reputation point. */
export function deliverOrder(state, orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return 'That order is gone.';
  if (!orderReady(state, order)) {
    return `${order.from} needs ${order.qty} ${CROP_BY_ID[order.crop].name}; the basket is short.`;
  }
  let taken = 0;
  state.basket = state.basket.filter((item) => {
    if (item.crop === order.crop && taken < order.qty) { taken += 1; return false; }
    return true;
  });
  state.coins += order.reward;
  state.earnedTotal += order.reward;
  state.ordersDone += 1;
  state.orders = state.orders.filter((o) => o.id !== orderId);
  refreshOrders(state);
  return `Delivered to ${order.from}: +${order.reward}c and a good name in the village.`;
}
