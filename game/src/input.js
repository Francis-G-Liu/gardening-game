// Thistledown Acres — mouse and keyboard.
//
// The mouse is the fast hand: click a bed and the tool answers at once
// while the gardener walks to stand beside it. The keyboard is the steady
// one: WASD or arrows move the golden cursor bed to bed, Space applies the
// tool, 1-6 picks the tool, Q/E cycles seed packets, and single letters
// run the economy — B buys seed, X sells the basket, V opens the village
// shop, N ends the day. Both hands drive the same action functions.

import { plotIndexAt, plotRect, VIEW_W, VIEW_H } from './render.js';
import { COLS, ROWS } from './state.js';

const TOOL_KEYS = { 1: 'plant', 2: 'water', 3: 'feed', 4: 'spray', 5: 'harvest', 6: 'clear' };

/** Where the gardener stands to tend a bed: beside its right-hand edge. */
export function gardenerAnchor(index) {
  const r = plotRect(index);
  const col = index % COLS;
  const x = col === COLS - 1 ? r.x - 22 : r.x + r.w + 22;
  return { x, y: r.y + r.h - 4, facing: col === COLS - 1 ? 1 : -1 };
}

/** Move the selection cursor and send the gardener to stand by that bed. */
export function selectBed(state, index) {
  if (index < 0 || index >= COLS * ROWS) return;
  state.selected = index;
  const anchor = gardenerAnchor(index);
  state.gardener.tx = anchor.x;
  state.gardener.ty = anchor.y;
  state.gardener.facing = anchor.facing;
}

/** Attach mouse and keyboard handlers; returns a hover-index reader. */
export function attachInput(canvas, getState, actions) {
  let hoverIndex = -1;

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    hoverIndex = plotIndexAt(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => { hoverIndex = -1; });
  canvas.addEventListener('click', (event) => {
    const p = toCanvas(event);
    const index = plotIndexAt(p.x, p.y);
    if (index >= 0) actions.applyTool(index);
  });

  window.addEventListener('keydown', (event) => {
    const state = getState();
    const key = event.key.toLowerCase();
    if (state.mode === 'title') {
      if (key === 'enter' || key === ' ') actions.startGame();
      if (key === 'h') actions.toggleHelp();
      return;
    }
    if (state.mode === 'night') {
      if (key === 'enter' || key === ' ' || key === 'n') actions.beginDay();
      return;
    }
    if (state.mode === 'over') {
      if (key === 'r' || key === 'enter') actions.restartYear();
      return;
    }
    if (key === 'escape' || key === 'p') { actions.togglePause(); return; }
    if (state.mode !== 'play') {
      if (key === 'h') actions.toggleHelp();
      if (key === 'v') actions.toggleShop();
      return;
    }

    const col = state.selected % COLS;
    const row = Math.floor(state.selected / COLS);
    if (key === 'arrowleft' || key === 'a') selectBed(state, row * COLS + Math.max(0, col - 1));
    else if (key === 'arrowright' || key === 'd') selectBed(state, row * COLS + Math.min(COLS - 1, col + 1));
    else if (key === 'arrowup' || key === 'w') selectBed(state, Math.max(0, row - 1) * COLS + col);
    else if (key === 'arrowdown' || key === 's') selectBed(state, Math.min(ROWS - 1, row + 1) * COLS + col);
    else if (key === ' ') { event.preventDefault(); actions.applyTool(state.selected); }
    else if (TOOL_KEYS[key]) actions.selectTool(TOOL_KEYS[key]);
    else if (key === 'q') actions.cycleSeed(-1);
    else if (key === 'e') actions.cycleSeed(1);
    else if (key === 'b') actions.buySeed(state.seedSel, event.shiftKey);
    else if (key === 'x') actions.sellBasket();
    else if (key === 'n') actions.endDay();
    else if (key === 'v') actions.toggleShop();
    else if (key === 'h') actions.toggleHelp();
    else if (key === 'm') actions.toggleMute();
  });

  return { getHover: () => hoverIndex };
}
