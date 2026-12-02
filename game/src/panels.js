// Thistledown Acres — the DOM panels around the canvas.
//
// The canvas shows the garden; these panels show the decisions. The season
// calendar lays the whole 40-day year out in four rows with today's cell
// ringed, tomorrow's forecast in its cell, and the market's craving named
// per season. The order board lists three village requests with deadlines
// and a Deliver button that lights when the basket can fill them. The seed
// and harvest inventory prices every crop for today (with a drift arrow),
// counts seeds in hand and fruit in the basket, and sells seeds in place.
// The shop is an overlay card; the night summary is the clean end of a day.

import { CROPS, CROP_BY_ID, SEASONS, DAYS_PER_SEASON, DEMAND_BY_SEASON, seasonOfDay, dayInSeason, seedPriceToday, STAGE_NAMES, stageOf } from './crops.js';
import { weatherById } from './weather.js';
import { basketCounts, basketValue, itemPriceToday, orderReady, reputationTier, SHOP_GOODS } from './economy.js';

const $ = (id) => document.getElementById(id);
let actions = {};

/** Wire the panels to the game's action functions (called once at boot). */
export function initPanels(gameActions) {
  actions = gameActions;
}

/** A crop's coloured glyph chip, used across the panels. */
function glyphChip(crop) {
  return `<span class="glyph" style="background:${crop.fruit};border-color:${crop.leaf}">${crop.glyph}</span>`;
}

/** The top bar: day, weather, clock, coins, energy pips, reputation. */
export function renderHud(state) {
  const season = seasonOfDay(state.day);
  const sky = weatherById(state.weather);
  $('hud-day').textContent = `Year ${state.year} · ${season.name} · Day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}`;
  $('hud-weather').textContent = `${sky.icon} ${sky.name}`;
  const hh = String(Math.floor(state.clockMin / 60)).padStart(2, '0');
  const mm = String(state.clockMin % 60).padStart(2, '0');
  $('hud-clock').textContent = `${hh}:${mm}`;
  $('hud-coins').textContent = `${state.coins} coins`;
  const tier = reputationTier(state.ordersDone);
  $('hud-rep').textContent = `★ ${tier.name} (${state.ordersDone} orders)`;
  let pips = '';
  for (let i = 0; i < 14; i += 1) pips += `<span class="pip${i < state.energy ? ' on' : ''}"></span>`;
  $('hud-energy').innerHTML = pips;
}

/** The season calendar: four rows of ten days, today ringed, demand named. */
export function renderCalendar(state) {
  const season = seasonOfDay(state.day);
  const demand = CROP_BY_ID[DEMAND_BY_SEASON[season.id]];
  let html = '';
  SEASONS.forEach((s, si) => {
    const craving = CROP_BY_ID[DEMAND_BY_SEASON[s.id]];
    html += `<div class="cal-row${s.id === season.id ? ' now' : ''}">`;
    html += `<span class="cal-season" style="color:${s.accent === '#ffd94d' ? '#b8860b' : s.accent}">${s.name}</span>`;
    html += '<span class="cal-cells">';
    for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
      const dayNum = si * DAYS_PER_SEASON + d;
      const cls = dayNum < state.day ? 'past' : dayNum === state.day ? 'today' : 'future';
      const mark = dayNum === state.day + 1 ? weatherById(state.forecast).icon : dayNum < state.day ? '·' : '';
      html += `<span class="cal-cell ${cls}" title="${s.name} Day ${d}">${d}${mark ? `<i>${mark}</i>` : ''}</span>`;
    }
    html += '</span>';
    html += `<span class="cal-demand" title="Market demand: ${craving.name} +60% all season">★ ${craving.name.split(' ').pop()}</span>`;
    html += '</div>';
  });
  $('cal-grid').innerHTML = html;
  const today = weatherById(state.weather);
  const tomorrow = weatherById(state.forecast);
  $('cal-line').innerHTML =
    `Today ${today.icon} <strong>${today.name}</strong> · Tomorrow ${tomorrow.icon} <strong>${tomorrow.name}</strong><br>` +
    `${today.note} The market craves <strong>${demand.name}</strong> (+60%).`;
}

/** The village order board: three requests, deadlines, deliver buttons. */
export function renderOrders(state) {
  const counts = basketCounts(state);
  let html = '';
  for (const order of state.orders) {
    const crop = CROP_BY_ID[order.crop];
    const have = counts[order.crop] || 0;
    const ready = orderReady(state, order);
    const urgent = order.deadline - state.day <= 1;
    html += `<div class="order${ready ? ' ready' : ''}">`;
    html += `<div class="order-main">${glyphChip(crop)}<span class="order-text"><strong>${order.from}</strong> wants ${order.qty}× ${crop.name}</span></div>`;
    html += `<div class="order-meta"><span class="${urgent ? 'urgent' : ''}">by Day ${order.deadline}</span><span>have ${have}/${order.qty}</span><span class="reward">+${order.reward}c ★</span></div>`;
    html += `<button class="deliver-btn" data-order="${order.id}" ${ready ? '' : 'disabled'}>${ready ? 'Deliver' : 'Not yet'}</button>`;
    html += '</div>';
  }
  $('order-list').innerHTML = html || '<p class="panel-note">No orders today.</p>';
  for (const btn of document.querySelectorAll('.deliver-btn')) {
    btn.addEventListener('click', () => actions.deliverOrder(btn.dataset.order));
  }
}

/** Seeds and harvest: counts, today's price with drift arrow, buy buttons. */
export function renderInventory(state) {
  const counts = basketCounts(state);
  const seasonId = seasonOfDay(state.day).id;
  let html = '';
  for (const crop of CROPS) {
    const price = itemPriceToday(state, crop.id, 0);
    const drift = state.market[crop.id] > state.marketPrev[crop.id] + 0.02 ? '▲' : state.market[crop.id] < state.marketPrev[crop.id] - 0.02 ? '▼' : '·';
    const driftCls = drift === '▲' ? 'up' : drift === '▼' ? 'down' : '';
    const locked = state.ordersDone < crop.repNeeded;
    const demand = DEMAND_BY_SEASON[seasonId] === crop.id;
    const inBasket = counts[crop.id] || 0;
    const trait = crop.trait ? `<em class="trait">${crop.trait}</em>` : '';
    html += `<div class="seed-row${state.seedSel === crop.id ? ' sel' : ''}${locked ? ' locked' : ''}" data-seed="${crop.id}" title="${crop.blurb}">`;
    html += `${glyphChip(crop)}<span class="seed-name">${crop.name}${demand ? ' ★' : ''}${trait}</span>`;
    html += `<span class="seed-counts" title="seeds in hand · fruit in basket">s×${state.seeds[crop.id]}${inBasket ? ` · <strong class="in-basket">b×${inBasket}</strong>` : ''}</span>`;
    html += `<span class="seed-price">${price}c <i class="${driftCls}">${drift}</i></span>`;
    html += locked
      ? `<span class="seed-lock">★${crop.repNeeded} orders</span>`
      : `<button class="buy-btn" data-buy="${crop.id}" title="Buy 1 seed (${seedPriceToday(crop.id, state.upgrades.satchel)}c)">+1</button>` +
        `<button class="buy-btn" data-buy5="${crop.id}" title="Buy 5 seeds">+5</button>`;
    html += '</div>';
  }
  $('seed-list').innerHTML = html;
  const stars = state.basket.filter((i) => i.quality > 0).length;
  $('basket-line').innerHTML = state.basket.length === 0
    ? 'Basket is empty. Harvest ripe beds (gold !).'
    : `Basket: ${state.basket.length} item${state.basket.length > 1 ? 's' : ''}${stars ? ` · ${stars} star fruit` : ''} · worth <strong>${basketValue(state)}c</strong> today`;
  $('sell-btn').disabled = state.basket.length === 0;

  for (const row of document.querySelectorAll('.seed-row')) {
    row.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      actions.selectSeed(row.dataset.seed);
    });
  }
  for (const btn of document.querySelectorAll('[data-buy]')) {
    btn.addEventListener('click', () => actions.buySeed(btn.dataset.buy, false));
  }
  for (const btn of document.querySelectorAll('[data-buy5]')) {
    btn.addEventListener('click', () => actions.buySeed(btn.dataset.buy5, true));
  }
}

/** The year's four goals with progress bars. */
export function renderGoals(state) {
  let html = '';
  for (const goal of state.goals) {
    const done = goal.value >= goal.target;
    const pct = Math.min(100, Math.round((goal.value / goal.target) * 100));
    html += `<div class="goal${done ? ' done' : ''}"><span class="goal-check">${done ? '✓' : '○'}</span>` +
      `<span class="goal-label">${goal.label}</span><span class="goal-num">${goal.value}/${goal.target}</span>` +
      `<span class="goal-bar"><i style="width:${pct}%"></i></span></div>`;
  }
  $('goal-list').innerHTML = html;
}

/** The tool strip: six tools with keys, the selected bed's story, supplies. */
export function renderToolStrip(state) {
  const tools = [
    ['plant', 'Plant', '1'],
    ['water', 'Water', '2'],
    ['feed', 'Feed', '3'],
    ['spray', 'Spray', '4'],
    ['harvest', 'Harvest', '5'],
    ['clear', 'Clear', '6'],
  ];
  $('tool-row').innerHTML = tools.map(([id, label, key]) =>
    `<button class="tool-btn${state.tool === id ? ' sel' : ''}" data-tool="${id}">${label} <kbd>${key}</kbd></button>`).join('');
  for (const btn of document.querySelectorAll('.tool-btn')) {
    btn.addEventListener('click', () => actions.selectTool(btn.dataset.tool));
  }

  const plot = state.plots[state.selected];
  const col = (state.selected % 6) + 1;
  const row = Math.floor(state.selected / 6) + 1;
  let line;
  if (plot.locked) line = `Bed R${row}C${col}: rough grass — clear the row in the shop.`;
  else if (!plot.crop) line = `Bed R${row}C${col}: bare soil, moisture ${plot.moisture}/3. Plant ${CROP_BY_ID[state.seedSel].name}?`;
  else {
    const crop = CROP_BY_ID[plot.crop];
    const stage = STAGE_NAMES[Math.max(0, stageOf(plot))];
    const bits = [`${crop.name}`, stage, `moisture ${plot.moisture}/3`];
    if (plot.fertility > 0) bits.push('fed ★');
    if (plot.pest > 0) bits.push(`PESTS day ${plot.pest}`);
    if (plot.wilted) bits.push('WILTED');
    else if (plot.dryNights > 0) bits.push(`dry ${plot.dryNights} night${plot.dryNights > 1 ? 's' : ''}`);
    line = `Bed R${row}C${col}: ${bits.join(' · ')}`;
  }
  $('plot-line').textContent = line;
  $('supplies-line').innerHTML =
    `Compost ×${state.compost} · Spray ×${state.spray}` +
    `${state.upgrades.bigCan ? ' · Big Can' : ''}${state.upgrades.sprinkler ? ' · Sprinkler' : ''}` +
    `${state.upgrades.scarecrow ? ' · Scarecrow' : ''}${state.upgrades.satchel ? ' · Satchel' : ''}` +
    ` · Seed: <strong>${CROP_BY_ID[state.seedSel].name}</strong> (Q/E cycles packets)`;
}

/** The shop overlay: consumables, tools, and new rows of beds. */
export function renderShop(state) {
  let html = '<h2>The Village Shop</h2><div class="shop-grid">';
  for (const good of SHOP_GOODS) {
    const owned = good.kind === 'upgrade' && state.upgrades[good.id];
    const cleared = good.kind === 'land' && !state.plots[(good.id === 'row3' ? 2 : 3) * 6].locked;
    const afford = state.coins >= good.price;
    html += `<div class="shop-item${owned || cleared ? ' owned' : ''}">` +
      `<div class="shop-name">${good.name}</div><p>${good.blurb}</p>` +
      (owned || cleared
        ? '<span class="shop-owned">Yours ✓</span>'
        : `<button class="shop-buy" data-good="${good.id}" ${afford ? '' : 'disabled'}>Buy · ${good.price}c</button>`) +
      '</div>';
  }
  html += '</div><p class="panel-note">Seeds are sold in the Seeds &amp; Harvest panel. Selling the basket (X) funds it all.</p>';
  html += '<div class="card-btns"><button id="shop-close" class="primary">Back to the garden (V)</button></div>';
  $('shop-card').innerHTML = html;
  for (const btn of document.querySelectorAll('.shop-buy')) {
    btn.addEventListener('click', () => actions.buyGood(btn.dataset.good));
  }
  $('shop-close').addEventListener('click', () => actions.toggleShop());
}

/** The night summary: what grew, what ripened, what the sky promises. */
export function renderNightSummary(state) {
  const report = state.nightReport;
  if (!report) return;
  const season = seasonOfDay(state.day);
  const sky = weatherById(state.weather);
  const lines = [];
  lines.push(`<p>${report.grew} bed${report.grew === 1 ? '' : 's'} grew in the night.</p>`);
  if (report.ripened.length) lines.push(`<p class="good">Ripe now: ${report.ripened.join(', ')}.</p>`);
  if (report.pests.length) lines.push(`<p class="bad">Pests found the ${report.pests.join(', ')}! Spray before they spread.</p>`);
  if (report.spread) lines.push(`<p class="bad">The infestation spread to a neighbouring bed.</p>`);
  if (report.wilted.length) lines.push(`<p class="bad">Wilted: ${report.wilted.join(', ')}. Clear and replant.</p>`);
  const due = state.orders.filter((o) => o.deadline - state.day <= 1);
  for (const o of due) lines.push(`<p class="bad">${o.from}'s order (${o.qty}× ${CROP_BY_ID[o.crop].name}) is due by Day ${o.deadline}.</p>`);
  lines.push(`<p>Day ${state.day} dawns: ${sky.icon} <strong>${sky.name}</strong>. ${sky.note}</p>`);
  if (state.day > 1 && (state.day - 1) % DAYS_PER_SEASON === 0) {
    lines.push(`<p class="good">${season.name} begins — the market now craves ${CROP_BY_ID[DEMAND_BY_SEASON[season.id]].name}.</p>`);
  }
  $('night-title').textContent = `Day ${state.day} · ${season.name}`;
  $('night-body').innerHTML = lines.join('');
}

/** Show one overlay card (title/help/pause/night/shop/over) or none. */
export function showCard(name) {
  for (const id of ['title-card', 'help-card', 'pause-card', 'night-card', 'shop-card', 'over-card']) {
    $(id).classList.toggle('show', id === `${name}-card`);
  }
}

/** The message line under the garden. */
export function setMessage(state, text) {
  state.message = text;
  $('message').textContent = text;
}

/** Corner toasts over the stage (sales, orders, season turns). */
export function renderToasts(state) {
  $('toasts').innerHTML = state.toasts.map((t) =>
    `<div class="toast ${t.kind}">${t.text}</div>`).join('');
}

/** Refresh every panel from the state (called after each action). */
export function renderPanels(state) {
  renderHud(state);
  renderCalendar(state);
  renderOrders(state);
  renderInventory(state);
  renderGoals(state);
  renderToolStrip(state);
  if ($('shop-card').classList.contains('show')) renderShop(state);
}
