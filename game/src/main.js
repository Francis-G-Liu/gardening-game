// Sunpatch Hollow — boot, input, the frame loop and the sidebar panels.
// The garden itself is drawn on canvas (render.js); the season calendar,
// seed and harvest inventory, shop and goals live in the sidebar beside it,
// so everything a gardener needs is on screen at once.

import { CROPS, CROP_BY_ID, SEASONS, DEMAND_BY_SEASON, STAGE_NAMES, stageOf, isRipe, sellPriceToday } from './crops.js';
import {
  createState, useTool, endDay, sellBasket, basketValue, buySeed, buyCompost, buyBigCan,
  goalsProgress, seasonOf, seasonDayOf, WEATHER, TOOLS, PLOT_COLS, PLOT_ROWS,
  MAX_ENERGY, DAY_END_MIN, COMPOST_PRICE, BIG_CAN_PRICE, TOTAL_DAYS,
} from './state.js';
import { drawScene, plotRect, plotAt, VIEW_W, VIEW_H } from './render.js';
import { stageShot, gardenerAnchor } from './shots.js';
import { GardenAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new GardenAudio();

let state = createState(seed);
let returnMode = 'title';
let toastUntil = 0;

const el = (id) => document.getElementById(id);
const els = {
  day: el('hud-day'), weather: el('hud-weather'), clock: el('hud-clock'),
  coins: el('hud-coins'), energy: el('hud-energy'), message: el('message'),
  calGrid: el('cal-grid'), calLine: el('cal-line'), seedList: el('seed-list'),
  basketLine: el('basket-line'), goalList: el('goal-list'), toolHint: el('tool-hint'),
  plotLine: el('plot-line'), toast: el('night-toast'),
  titleCard: el('title-card'), helpCard: el('help-card'), pauseCard: el('pause-card'), overCard: el('over-card'),
  overTitle: el('over-title'), overBody: el('over-body'),
  endDay: el('end-day'), soundBtn: el('sound-btn'),
};

// ---------------------------------------------------------------- sidebar

function buildCalendar() {
  els.calGrid.innerHTML = '';
  SEASONS.forEach((season, si) => {
    const col = document.createElement('div');
    col.className = 'cal-season';
    col.dataset.season = season.id;
    const name = document.createElement('div');
    name.className = 'cal-name';
    name.textContent = season.name;
    col.appendChild(name);
    const days = document.createElement('div');
    days.className = 'cal-days';
    for (let d = 1; d <= 7; d += 1) {
      const cell = document.createElement('span');
      cell.className = 'cal-day';
      cell.dataset.day = String(si * 7 + d);
      cell.textContent = String(d);
      days.appendChild(cell);
    }
    col.appendChild(days);
    const demand = document.createElement('div');
    demand.className = 'cal-demand';
    demand.textContent = `★ ${CROP_BY_ID[DEMAND_BY_SEASON[season.id]].name}`;
    col.appendChild(demand);
    els.calGrid.appendChild(col);
  });
}

function buildSeedRows() {
  els.seedList.innerHTML = '';
  CROPS.forEach((crop, i) => {
    const row = document.createElement('div');
    row.className = 'seed-row';
    row.dataset.crop = crop.id;
    row.title = `${crop.blurb} Grows in ${crop.growthDays} watered days. Loves ${crop.loves.join(' & ')}.`;
    row.innerHTML = `
      <span class="seed-swatch" style="background:${crop.fruit}"></span>
      <span class="seed-name">${i + 1}. ${crop.name}</span>
      <span class="seed-meta"></span>
      <button class="mini-btn" data-buy="${crop.id}">Buy ${crop.seedPrice}c</button>`;
    row.addEventListener('click', () => {
      audio.unlock();
      state.seedSel = crop.id;
      state.tool = 'plant';
      audio.play('click');
      refreshHud();
    });
    row.querySelector('[data-buy]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      audio.unlock();
      if (buySeed(state, crop.id)) audio.play('buy'); else audio.play('denied');
      refreshHud();
    });
    els.seedList.appendChild(row);
  });
}

function buildToolButtons() {
  const wrap = el('tool-row');
  wrap.innerHTML = '';
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.tool = tool.id;
    btn.textContent = tool.name;
    btn.addEventListener('click', () => {
      audio.unlock();
      state.tool = tool.id;
      audio.play('click');
      refreshHud();
    });
    wrap.appendChild(btn);
  }
}

function clockText() {
  const h = Math.floor(state.clockMin / 60);
  const m = Math.floor(state.clockMin % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function refreshHud() {
  const season = seasonOf(state);
  els.day.textContent = `${season.name} · Day ${seasonDayOf(state)} of 7 · Year day ${Math.min(state.day, TOTAL_DAYS)}/${TOTAL_DAYS}`;
  els.weather.textContent = `${WEATHER[state.weather].name}`;
  els.clock.textContent = clockText();
  els.coins.textContent = `${state.coins} coins`;
  els.energy.innerHTML = '';
  for (let i = 0; i < MAX_ENERGY; i += 1) {
    const pip = document.createElement('span');
    pip.className = i < state.energy ? 'pip on' : 'pip';
    els.energy.appendChild(pip);
  }
  els.message.textContent = state.message;

  for (const cell of els.calGrid.querySelectorAll('.cal-day')) {
    const d = Number(cell.dataset.day);
    cell.classList.toggle('past', d < state.day);
    cell.classList.toggle('today', d === state.day);
  }
  for (const col of els.calGrid.querySelectorAll('.cal-season')) {
    col.classList.toggle('now', col.dataset.season === season.id);
  }
  const demandCrop = CROP_BY_ID[DEMAND_BY_SEASON[season.id]];
  els.calLine.textContent = `Demand: ${demandCrop.name} sells for ${sellPriceToday(demandCrop.id, season.id)}c (+60%) all ${season.name}.`;

  for (const row of els.seedList.querySelectorAll('.seed-row')) {
    const crop = CROP_BY_ID[row.dataset.crop];
    row.classList.toggle('selected', state.seedSel === crop.id && state.tool === 'plant');
    row.querySelector('.seed-meta').textContent =
      `×${state.seeds[crop.id]} · ${crop.growthDays}d · sells ${sellPriceToday(crop.id, season.id)}c`;
  }

  const inBasket = CROPS.filter((c) => state.basket[c.id] > 0)
    .map((c) => `${c.name} ×${state.basket[c.id]}`).join(', ');
  els.basketLine.textContent = inBasket
    ? `Basket: ${inBasket} — worth ${basketValue(state)}c`
    : 'Basket: empty. Harvest ripe crops (they glow).';

  for (const btn of document.querySelectorAll('.tool-btn')) {
    btn.classList.toggle('selected', btn.dataset.tool === state.tool);
  }
  el('shop-compost').textContent = `Compost ${COMPOST_PRICE}c${state.compostHeld ? ` (held ×${state.compostHeld})` : ''}`;
  el('shop-can').textContent = state.upgrades.bigCan ? 'Big Copper Can ✓' : `Big Copper Can ${BIG_CAN_PRICE}c`;
  el('shop-can').disabled = state.upgrades.bigCan;

  const plot = state.plots[state.selected];
  const toolName = TOOLS.find((t) => t.id === state.tool).name;
  if (plot.crop) {
    const crop = CROP_BY_ID[plot.crop];
    const stage = STAGE_NAMES[stageOf(plot)];
    els.plotLine.textContent = plot.wilted
      ? `${crop.name}: wilted. Clear this bed.`
      : `${crop.name}: ${stage} · soil ${plot.moisture >= 2 ? 'soaked' : plot.moisture === 1 ? 'damp' : 'dry'}${isRipe(plot) ? ' · RIPE!' : ''}`;
  } else {
    els.plotLine.textContent = `Empty bed · soil ${plot.moisture >= 2 ? 'soaked' : plot.moisture === 1 ? 'damp' : 'dry'}`;
  }
  els.toolHint.textContent = state.tool === 'plant'
    ? `Tool: Plant ${CROP_BY_ID[state.seedSel].name} — click a bed or press Space.`
    : `Tool: ${toolName} — click a bed or press Space.`;

  els.goalList.innerHTML = '';
  for (const goal of goalsProgress(state)) {
    const row = document.createElement('div');
    row.className = goal.done ? 'goal done' : 'goal';
    row.innerHTML = `<span>${goal.done ? '✓' : '○'} ${goal.name}</span><span>${goal.value}/${goal.target}</span>`;
    const bar = document.createElement('div');
    bar.className = 'goal-bar';
    const fill = document.createElement('div');
    fill.style.width = `${(goal.value / goal.target) * 100}%`;
    bar.appendChild(fill);
    row.appendChild(bar);
    els.goalList.appendChild(row);
  }

  els.endDay.classList.toggle('urgent', state.mode === 'play' && (state.energy <= 0 || state.clockMin >= DAY_END_MIN));
}

// ---------------------------------------------------------------- actions

function burst(index, kind, count) {
  const r = plotRect(index);
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      kind,
      x: r.x + 12 + state.rng() * (r.w - 24),
      y: kind === 'drop' ? r.y + 4 + state.rng() * 14 : r.y + 12 + state.rng() * (r.h - 24),
      vx: (state.rng() - 0.5) * 24,
      vy: kind === 'drop' ? 90 + state.rng() * 90 : -16 - state.rng() * 22,
      life: 0.8 + state.rng() * 0.6,
      maxLife: 1.4,
    });
  }
}

function floater(index, text) {
  const r = plotRect(index);
  state.floaters.push({ text, x: r.x + r.w / 2, y: r.y + r.h * 0.45, life: 1.6, maxLife: 1.6 });
}

function moveGardenerTo(index) {
  const a = gardenerAnchor(index);
  state.gardener.tx = a.x;
  state.gardener.ty = a.y;
  state.gardener.facing = a.x >= state.gardener.x ? -1 : 1;
  if (Math.abs(a.x - state.gardener.x) < 4) state.gardener.facing = -1;
}

function doUseTool(index) {
  moveGardenerTo(index);
  const event = useTool(state, index);
  if (event === 'plant') { burst(index, 'puff', 7); audio.play('plant'); }
  else if (event === 'water') { burst(index, 'drop', 22); audio.play('water'); }
  else if (event === 'harvest') { burst(index, 'sparkle', 12); audio.play('harvest'); floater(index, 'Harvested!'); }
  else if (event === 'clear') { burst(index, 'puff', 9); audio.play('clear'); }
  else audio.play('denied');
  refreshHud();
}

function doEndDay() {
  if (state.mode !== 'play') return;
  const seasonBefore = seasonOf(state).id;
  const report = endDay(state);
  audio.play(seasonOf(state).id !== seasonBefore ? 'season' : 'day');
  if (state.mode === 'over') {
    showOver();
  } else {
    els.toast.innerHTML = `<strong>Night falls…</strong><br>${report.join('<br>')}`;
    els.toast.classList.add('show');
    toastUntil = state.time + 4.5;
  }
  refreshHud();
}

function doSell() {
  const gained = sellBasket(state);
  if (gained > 0) {
    audio.play('coin');
    floater(state.selected, `+${gained} coins`);
  } else audio.play('denied');
  refreshHud();
}

function showOver() {
  els.overTitle.textContent = state.won ? 'Master Gardener of the Hollow' : 'The Year Draws to a Close';
  const goals = goalsProgress(state)
    .map((g) => `${g.done ? '✓' : '○'} ${g.name} — ${g.value}/${g.target}`).join('<br>');
  els.overBody.innerHTML =
    `${state.won ? 'Every goal met. Sunpatch Hollow blooms because of you.' : 'Not every goal was met — but every garden teaches something.'}` +
    `<br><br>${goals}<br><br>Final score: <strong>${state.score}</strong> · Coins earned: ${state.earnedTotal} · Crops harvested: ${state.harvestedTotal}`;
  els.overCard.classList.add('show');
  if (state.won) audio.play('win');
}

function setMode(mode) {
  state.mode = mode;
  els.titleCard.classList.toggle('show', mode === 'title');
  els.pauseCard.classList.toggle('show', mode === 'paused');
  els.helpCard.classList.toggle('show', mode === 'help');
  if (mode !== 'over') els.overCard.classList.remove('show');
  refreshHud();
}

function startGame() {
  audio.unlock();
  audio.play('click');
  setMode('play');
}

function restartGame() {
  state = createState(seed + Math.floor(state.time));
  const a = gardenerAnchor(state.selected);
  state.gardener.x = a.x; state.gardener.y = a.y; state.gardener.tx = a.x; state.gardener.ty = a.y;
  audio.play('day');
  setMode('play');
}

// ---------------------------------------------------------------- input

function cycleTool(dir) {
  const idx = TOOLS.findIndex((t) => t.id === state.tool);
  state.tool = TOOLS[(idx + dir + TOOLS.length) % TOOLS.length].id;
  audio.play('click');
  refreshHud();
}

function moveSelection(dc, dr) {
  const col = Math.min(PLOT_COLS - 1, Math.max(0, (state.selected % PLOT_COLS) + dc));
  const row = Math.min(PLOT_ROWS - 1, Math.max(0, Math.floor(state.selected / PLOT_COLS) + dr));
  state.selected = row * PLOT_COLS + col;
  moveGardenerTo(state.selected);
  audio.play('click');
  refreshHud();
}

window.addEventListener('keydown', (ev) => {
  audio.unlock();
  const key = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) ev.preventDefault();

  if (state.mode === 'title' && (key === 'enter' || key === ' ')) { startGame(); return; }
  if (state.mode === 'over' && key === 'r') { restartGame(); return; }
  if (key === 'h') {
    if (state.mode === 'help') setMode(returnMode);
    else { returnMode = state.mode === 'paused' ? 'paused' : state.mode; setMode('help'); }
    return;
  }
  if (key === 'm') { toggleSound(); return; }
  if (state.mode === 'help') return;
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'play') setMode('paused');
    else if (state.mode === 'paused') setMode('play');
    return;
  }
  if (state.mode !== 'play') return;

  if (key === 'arrowleft' || key === 'a') moveSelection(-1, 0);
  else if (key === 'arrowright' || key === 'd') moveSelection(1, 0);
  else if (key === 'arrowup' || key === 'w') moveSelection(0, -1);
  else if (key === 'arrowdown' || key === 's') moveSelection(0, 1);
  else if (key === 'x') doSell();
  else if (key === ' ' || key === 'enter') doUseTool(state.selected);
  else if (key === 'q') cycleTool(-1);
  else if (key === 'e') cycleTool(1);
  else if (key === 'n') doEndDay();
  else if (key === 'b') { if (buySeed(state)) audio.play('buy'); else audio.play('denied'); refreshHud(); }
  else if (/^[1-6]$/.test(key)) {
    state.seedSel = CROPS[Number(key) - 1].id;
    state.tool = 'plant';
    audio.play('click');
    refreshHud();
  }
});

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((ev.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('mousemove', (ev) => {
  const p = canvasPos(ev);
  const idx = plotAt(p.x, p.y);
  if (idx !== state.hover) { state.hover = idx; canvas.style.cursor = idx >= 0 ? 'pointer' : 'default'; }
});

canvas.addEventListener('click', (ev) => {
  audio.unlock();
  if (state.mode !== 'play') return;
  const p = canvasPos(ev);
  const idx = plotAt(p.x, p.y);
  if (idx >= 0) doUseTool(idx);
});

function toggleSound() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  els.soundBtn.textContent = audio.muted ? 'Sound: Off (M)' : 'Sound: On (M)';
}

el('start-btn').addEventListener('click', startGame);
el('title-help-btn').addEventListener('click', () => { returnMode = 'title'; setMode('help'); });
el('help-close').addEventListener('click', () => setMode(returnMode));
el('resume-btn').addEventListener('click', () => setMode('play'));
el('restart-btn').addEventListener('click', restartGame);
el('over-restart').addEventListener('click', restartGame);
el('help-btn').addEventListener('click', () => { returnMode = state.mode; setMode('help'); });
el('pause-btn').addEventListener('click', () => { if (state.mode === 'play') setMode('paused'); });
els.soundBtn.addEventListener('click', toggleSound);
els.endDay.addEventListener('click', () => { audio.unlock(); doEndDay(); });
el('sell-btn').addEventListener('click', () => { audio.unlock(); doSell(); });
el('shop-compost').addEventListener('click', () => { audio.unlock(); if (buyCompost(state)) audio.play('buy'); else audio.play('denied'); refreshHud(); });
el('shop-can').addEventListener('click', () => { audio.unlock(); if (buyBigCan(state)) audio.play('buy'); else audio.play('denied'); refreshHud(); });

// ---------------------------------------------------------------- loop

let last = performance.now();
let hudTick = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;

  // The gardener walks toward the selected bed.
  const g = state.gardener;
  const dx = g.tx - g.x;
  const dy = g.ty - g.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 1) {
    const step = Math.min(dist, dt * 260);
    g.x += (dx / dist) * step;
    g.y += (dy / dist) * step;
  }
  if (g.watering > 0) {
    g.watering -= dt;
    if (state.rng() < 0.75) {
      state.particles.push({
        kind: 'drop',
        x: g.x + g.facing * 46 + (state.rng() - 0.5) * 8,
        y: g.y - 22,
        vx: g.facing * (30 + state.rng() * 40),
        vy: 60 + state.rng() * 60,
        life: 0.7,
        maxLife: 0.7,
      });
    }
  }
  if (g.harvesting > 0) g.harvesting -= dt;

  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'drop') p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= dt * 22; }
  state.floaters = state.floaters.filter((f) => f.life > 0);

  if (state.mode === 'play') {
    state.clockMin = Math.min(DAY_END_MIN, state.clockMin + dt * 1.1);
    audio.updateMusic(dt, true);
  }
  if (els.toast.classList.contains('show') && state.time > toastUntil) els.toast.classList.remove('show');

  hudTick += dt;
  if (hudTick > 0.2) { hudTick = 0; refreshHud(); }

  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot

buildCalendar();
buildSeedRows();
buildToolButtons();

if (shotName) {
  const mode = stageShot(shotName, state);
  state.mode = mode;
  els.titleCard.classList.toggle('show', mode === 'title');
} else {
  const a = gardenerAnchor(state.selected);
  state.gardener.x = a.x; state.gardener.y = a.y; state.gardener.tx = a.x; state.gardener.ty = a.y;
  els.titleCard.classList.add('show');
}
refreshHud();

// A handle for automated play-tests: read the state, drive the real actions.
window.__sunpatch = {
  get state() { return state; },
  useTool: (i) => doUseTool(i),
  endDay: () => doEndDay(),
  sell: () => doSell(),
  start: () => startGame(),
  select: (i) => { state.selected = i; moveGardenerTo(i); refreshHud(); },
  setTool: (t) => { state.tool = t; refreshHud(); },
};

requestAnimationFrame(frame);
