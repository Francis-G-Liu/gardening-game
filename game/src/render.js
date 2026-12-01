// Canvas rendering for Sunpatch Hollow: the seasonal sky and hills, four
// wooden beds holding sixteen plots, every crop drawn at its growth stage,
// the gardener with her watering can in hand, and the weather of the day.
// All art is code-drawn shapes — the game ships no image files.

import { CROP_BY_ID, stageOf, isRipe } from './crops.js';
import { PLOT_COLS, seasonOf, DAY_START_MIN, DAY_END_MIN } from './state.js';

export const VIEW_W = 900;
export const VIEW_H = 620;

const BED_X = 92;
const BED_Y = 208;
const BED_W = 344;
const BED_H = 164;
const BED_GAP_X = 32;
const BED_GAP_Y = 26;

/** The on-canvas rectangle of a plot, from its 4x4 grid index. */
export function plotRect(index) {
  const col = index % PLOT_COLS;
  const row = Math.floor(index / PLOT_COLS);
  const bedCol = Math.floor(col / 2);
  const bedRow = Math.floor(row / 2);
  const inCol = col % 2;
  const inRow = row % 2;
  const bedX = BED_X + bedCol * (BED_W + BED_GAP_X);
  const bedY = BED_Y + bedRow * (BED_H + BED_GAP_Y);
  const pad = 14;
  const w = (BED_W - pad * 2 - 10) / 2;
  const h = (BED_H - pad * 2 - 10) / 2;
  return {
    x: bedX + pad + inCol * (w + 10),
    y: bedY + pad + inRow * (h + 10),
    w,
    h,
    bedX,
    bedY,
  };
}

/** Which plot a canvas point falls in, or -1. */
export function plotAt(x, y) {
  for (let i = 0; i < 16; i += 1) {
    const r = plotRect(i);
    if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4) return i;
  }
  return -1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function drawSky(ctx, state) {
  const season = seasonOf(state);
  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(1, season.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // The sun arcs across the day; evening light warms the whole scene.
  const dayFrac = (state.clockMin - DAY_START_MIN) / (DAY_END_MIN - DAY_START_MIN);
  const sunX = 90 + dayFrac * (VIEW_W - 180);
  const sunY = 96 - Math.sin(dayFrac * Math.PI) * 58;
  ctx.fillStyle = 'rgba(255, 214, 90, 0.35)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((hash(i * 7 + 1) * VIEW_W + state.time * (6 + i * 2)) % (VIEW_W + 160)) - 80;
    const cy = 30 + hash(i * 3 + 2) * 60;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 4, 30, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28, cy + 5, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills behind the fence.
  ctx.fillStyle = season.id === 'winter' ? '#eef4f7' : '#a8d98d';
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.quadraticCurveTo(200, 120, 430, 172);
  ctx.quadraticCurveTo(660, 218, 900, 150);
  ctx.lineTo(900, 210);
  ctx.lineTo(0, 210);
  ctx.closePath();
  ctx.fill();

  drawTree(ctx, state, 66, 196);
  drawCottage(ctx, state, 788, 178);

  // The picket fence.
  ctx.fillStyle = '#c9a06c';
  ctx.fillRect(0, 182, VIEW_W, 7);
  ctx.fillRect(0, 200, VIEW_W, 7);
  for (let x = 6; x < VIEW_W; x += 30) {
    ctx.fillRect(x, 168, 9, 48);
    ctx.beginPath();
    ctx.moveTo(x, 168);
    ctx.lineTo(x + 4.5, 160);
    ctx.lineTo(x + 9, 168);
    ctx.closePath();
    ctx.fill();
  }

  // Ground and the garden path.
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, 214, VIEW_W, VIEW_H - 214);
  ctx.fillStyle = season.id === 'winter' ? '#f7fbfc' : 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 46; i += 1) {
    const gx = hash(i * 11 + 5) * VIEW_W;
    const gy = 224 + hash(i * 17 + 3) * (VIEW_H - 240);
    ctx.fillRect(gx, gy, 5, 2);
  }
  ctx.fillStyle = season.id === 'winter' ? '#e8eef0' : '#d9c08d';
  ctx.beginPath();
  ctx.moveTo(430, VIEW_H);
  ctx.quadraticCurveTo(452, 470, 446, 400);
  ctx.quadraticCurveTo(442, 300, 452, 214);
  ctx.lineTo(486, 214);
  ctx.quadraticCurveTo(474, 320, 480, 410);
  ctx.quadraticCurveTo(486, 500, 506, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawTree(ctx, state, x, baseY) {
  const season = seasonOf(state).id;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + 4, baseY - 52, x - 2, baseY - 86);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 58);
  ctx.lineTo(x - 30, baseY - 88);
  ctx.moveTo(x, baseY - 66);
  ctx.lineTo(x + 30, baseY - 96);
  ctx.stroke();
  if (season === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(x - 28, baseY - 92, 18, 6, -0.4, 0, Math.PI * 2);
    ctx.ellipse(x + 28, baseY - 100, 18, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const canopy = season === 'spring' ? '#ffb7d5' : season === 'autumn' ? '#e88f3a' : '#5da653';
  const canopy2 = season === 'spring' ? '#ffd3e6' : season === 'autumn' ? '#f4b04a' : '#79c46d';
  ctx.fillStyle = canopy;
  for (const [dx, dy, r] of [[-26, -96, 26], [24, -102, 28], [0, -122, 32], [-4, -92, 24]]) {
    ctx.beginPath();
    ctx.arc(x + dx, baseY + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = canopy2;
  for (const [dx, dy, r] of [[-14, -110, 16], [16, -92, 14], [2, -128, 15]]) {
    ctx.beginPath();
    ctx.arc(x + dx, baseY + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCottage(ctx, state, x, baseY) {
  const winter = seasonOf(state).id === 'winter';
  ctx.fillStyle = '#f3e3c2';
  ctx.fillRect(x, baseY - 52, 84, 52);
  ctx.fillStyle = '#b5563c';
  ctx.beginPath();
  ctx.moveTo(x - 8, baseY - 52);
  ctx.lineTo(x + 42, baseY - 88);
  ctx.lineTo(x + 92, baseY - 52);
  ctx.closePath();
  ctx.fill();
  if (winter) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(x + 10, baseY - 68);
    ctx.lineTo(x + 42, baseY - 88);
    ctx.lineTo(x + 74, baseY - 68);
    ctx.lineTo(x + 62, baseY - 68);
    ctx.lineTo(x + 42, baseY - 80);
    ctx.lineTo(x + 22, baseY - 68);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x + 34, baseY - 30, 18, 30);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x + 8, baseY - 42, 14, 14);
  ctx.fillRect(x + 62, baseY - 42, 14, 14);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 8, baseY - 42, 14, 14);
  ctx.strokeRect(x + 62, baseY - 42, 14, 14);
}

function leaf(ctx, x, y, size, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size * 0.32, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, state, plot, rect) {
  const crop = CROP_BY_ID[plot.crop];
  const stage = stageOf(plot);
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 10;
  const wilt = plot.wilted;
  const leafColour = wilt ? '#8a7a55' : crop.leaf;
  const droop = wilt ? 0.55 : 0;

  if (stage === 0) {
    ctx.fillStyle = '#e8d9a8';
    for (const dx of [-44, -22, 0, 22, 44]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, base - 3, 4.5, 3.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    leaf(ctx, cx, base - 4, 9, droop, leafColour);
  } else {
    // A small row of plants fills the bed; pumpkins grow one big fruit.
    const spots = crop.id === 'pumpkin' && stage >= 3
      ? [{ dx: 0, s: 1.25 }]
      : [{ dx: -38, s: 0.92 }, { dx: 0, s: 1.08 }, { dx: 38, s: 0.92 }];
    for (const spot of spots) {
      const sway = Math.sin(state.time * 1.6 + rect.x * 0.05 + spot.dx * 0.08) * 0.06;
      ctx.save();
      ctx.translate(cx + spot.dx, base);
      ctx.rotate(sway + droop * 0.2);
      ctx.scale(spot.s, spot.s);
      drawPlant(ctx, crop, stage, leafColour, droop, state);
      ctx.restore();
    }
  }

  if (isRipe(plot)) {
    const bob = Math.sin(state.time * 3 + rect.x) * 3;
    ctx.fillStyle = 'rgba(255, 209, 77, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, rect.y + rect.h / 2, rect.w * 0.34, rect.h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4a71d';
    ctx.beginPath();
    ctx.arc(cx + rect.w * 0.36, rect.y + 11 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', cx + rect.w * 0.36, rect.y + 16 + bob);
  }
}

function drawPlant(ctx, crop, stage, leafColour, droop, state) {
  if (stage === 1) {
    ctx.strokeStyle = leafColour;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -13);
    ctx.stroke();
    leaf(ctx, -3, -11, 15, -0.7 + droop, leafColour);
    leaf(ctx, 3, -12, 15, 0.7 + droop, leafColour);
    return;
  }
  const tall = crop.id === 'corn' ? 1.3 : crop.id === 'pumpkin' ? 0.72 : 1;
  const h = (stage === 2 ? 28 : stage === 3 ? 38 : 44) * tall;
  ctx.strokeStyle = leafColour;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(2, -h * 0.5, 0, -h);
  ctx.stroke();
  const leafCount = stage === 2 ? 4 : 6;
  for (let i = 0; i < leafCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const ly = -6 - (i / leafCount) * h * 0.8;
    leaf(ctx, side * 4, ly, 17 + (i % 3) * 3, side * (0.8 + droop * 0.5), leafColour);
  }
  leaf(ctx, 0, -h, 15, droop, leafColour);

  if (stage === 3) drawBuds(ctx, crop, h);
  if (stage === 4) drawFruit(ctx, crop, h, state);
}

function drawBuds(ctx, crop, h) {
  ctx.fillStyle = crop.id === 'tomato' ? '#ffd94d' : crop.fruit2;
  for (const [dx, dy] of [[-10, -h * 0.7], [9, -h * 0.85], [0, -h * 0.55]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFruit(ctx, crop, h, state) {
  const pulse = 1 + Math.sin(state.time * 2.4) * 0.04;
  ctx.save();
  ctx.scale(pulse, pulse);
  if (crop.id === 'radish') {
    for (const dx of [-14, 0, 14]) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(dx, -7, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff1f3';
      ctx.beginPath();
      ctx.moveTo(dx - 3, -2);
      ctx.lineTo(dx + 3, -2);
      ctx.lineTo(dx, 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (crop.id === 'pea') {
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy, a] of [[-11, -h * 0.6, -0.5], [10, -h * 0.75, 0.5], [0, -h * 0.45, 0.1]]) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (crop.id === 'tomato') {
    for (const [dx, dy] of [[-13, -h * 0.55], [12, -h * 0.7], [0, -h * 0.38], [-4, -h * 0.85]]) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(dx, dy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(dx - 2.5, dy - 2.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === 'corn') {
    for (const [dx, dy, a] of [[-9, -h * 0.62, -0.35], [9, -h * 0.78, 0.35]]) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(a);
      ctx.fillStyle = crop.fruit;
      roundRect(ctx, -5, -13, 10, 24, 5);
      ctx.fill();
      ctx.strokeStyle = crop.fruit2;
      ctx.lineWidth = 1.4;
      for (let i = -8; i <= 8; i += 4) {
        ctx.beginPath();
        ctx.moveTo(-4, i);
        ctx.lineTo(4, i);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(0, -13, 24, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c95f0e';
    ctx.lineWidth = 2;
    for (const dx of [-14, -7, 0, 7, 14]) {
      ctx.beginPath();
      ctx.ellipse(dx * 0.55, -13, Math.max(3, 24 - Math.abs(dx) * 1.2), 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#4c7a3f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.quadraticCurveTo(3, -35, 7, -36);
    ctx.stroke();
  } else if (crop.id === 'kale') {
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      leaf(ctx, Math.cos(a) * 10, -8 + Math.sin(a) * 3, 20, a * 0.22 + (i % 2 ? 0.5 : -0.5), i % 2 ? crop.fruit : crop.leaf);
    }
    ctx.fillStyle = crop.fruit2;
    ctx.beginPath();
    ctx.arc(0, -14, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBeds(ctx, state) {
  for (let bed = 0; bed < 4; bed += 1) {
    const bedCol = bed % 2;
    const bedRow = Math.floor(bed / 2);
    const x = BED_X + bedCol * (BED_W + BED_GAP_X);
    const y = BED_Y + bedRow * (BED_H + BED_GAP_Y);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    roundRect(ctx, x + 4, y + 8, BED_W, BED_H, 10);
    ctx.fill();
    ctx.fillStyle = '#9c6b3f';
    roundRect(ctx, x, y, BED_W, BED_H, 10);
    ctx.fill();
    ctx.fillStyle = '#b07f4d';
    roundRect(ctx, x + 5, y + 5, BED_W - 10, BED_H - 10, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const px of [x + 8, x + BED_W - 16]) for (const py of [y + 8, y + BED_H - 16]) ctx.fillRect(px, py, 8, 8);
    if (seasonOf(state).id === 'winter') {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      roundRect(ctx, x + 2, y - 3, BED_W - 4, 9, 4);
      ctx.fill();
      roundRect(ctx, x + 2, y + BED_H - 6, BED_W - 4, 8, 4);
      ctx.fill();
    }
  }

  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    const r = plotRect(i);
    const soil = plot.moisture >= 2 ? '#5d4023' : plot.moisture === 1 ? '#7d5a33' : '#a67c4b';
    ctx.fillStyle = soil;
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    for (let d = 0; d < 4; d += 1) {
      ctx.beginPath();
      ctx.ellipse(r.x + 14 + hash(i * 13 + d * 7) * (r.w - 28), r.y + 10 + hash(i * 5 + d * 11) * (r.h - 20), 5, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (plot.moisture >= 2) {
      ctx.fillStyle = 'rgba(140, 200, 255, 0.35)';
      for (let d = 0; d < 3; d += 1) {
        ctx.beginPath();
        ctx.ellipse(r.x + 20 + hash(i * 3 + d * 19) * (r.w - 40), r.y + r.h - 10, 8, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (plot.crop) {
      drawCrop(ctx, state, plot, r);
      // Growth progress along the foot of the plot.
      const crop = CROP_BY_ID[plot.crop];
      const frac = Math.min(1, plot.growth / crop.growthDays);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      roundRect(ctx, r.x + 8, r.y + r.h - 7, r.w - 16, 4, 2);
      ctx.fill();
      ctx.fillStyle = isRipe(plot) ? '#ffd94d' : '#8ed081';
      if (frac > 0) {
        roundRect(ctx, r.x + 8, r.y + r.h - 7, (r.w - 16) * frac, 4, 2);
        ctx.fill();
      }
      if (plot.wilted) {
        ctx.fillStyle = 'rgba(60,40,20,0.55)';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('WILTED — CLEAR ME', r.x + r.w / 2, r.y + 13);
      }
    } else {
      ctx.fillStyle = 'rgba(255, 246, 220, 0.5)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('empty bed', r.x + r.w / 2, r.y + r.h / 2 + 4);
    }
  }

  // Selection and hover rings.
  const drawRing = (index, colour, width) => {
    if (index < 0) return;
    const r = plotRect(index);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 9);
    ctx.stroke();
  };
  drawRing(state.hover, 'rgba(255,255,255,0.75)', 2);
  drawRing(state.selected, '#ffd94d', 3.5);
}

function drawWateringCan(ctx, x, y, tilt, big) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const s = big ? 1.25 : 1;
  ctx.scale(s, s);
  // Spout and rose head.
  ctx.strokeStyle = '#2e7d8c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.lineTo(-24, -8);
  ctx.stroke();
  ctx.fillStyle = '#35a0b5';
  ctx.beginPath();
  ctx.ellipse(-26, -9, 5, 4, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = '#35a0b5';
  roundRect(ctx, -11, -6, 24, 17, 5);
  ctx.fill();
  ctx.fillStyle = '#5cc3d6';
  roundRect(ctx, -11, -6, 24, 6, 3);
  ctx.fill();
  // Handle.
  ctx.strokeStyle = '#2e7d8c';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(13, 2, 7, -1.2, 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1, -8, 8, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawGardener(ctx, state) {
  const g = state.gardener;
  const moving = Math.hypot(g.tx - g.x, g.ty - g.y) > 3;
  const bob = moving ? Math.abs(Math.sin(state.time * 10)) * 3 : Math.sin(state.time * 2) * 1.2;
  const x = g.x;
  const y = g.y - bob;
  const face = g.facing;

  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, g.y + 26, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * 1.32, 1.32);

  // Legs and boots.
  const step = moving ? Math.sin(state.time * 10) * 5 : 0;
  ctx.fillStyle = '#3f6d8e';
  ctx.fillRect(-9 + step * 0.4, 8, 7, 14);
  ctx.fillRect(3 - step * 0.4, 8, 7, 14);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-11 + step * 0.4, 21, 10, 5);
  ctx.fillRect(2 - step * 0.4, 21, 10, 5);

  // Overalls and shirt.
  ctx.fillStyle = '#4a86ad';
  roundRect(ctx, -11, -8, 22, 19, 5);
  ctx.fill();
  ctx.fillStyle = '#fdf3d8';
  roundRect(ctx, -12, -16, 24, 12, 5);
  ctx.fill();

  // The arm that holds the watering can, always in hand.
  const watering = g.watering > 0;
  const armAngle = watering ? -0.5 : 0.25 + Math.sin(state.time * 2) * 0.05;
  ctx.strokeStyle = '#f2c79b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(10, -11);
  ctx.lineTo(10 + Math.cos(armAngle) * 15, -11 + Math.sin(armAngle) * 15 + 6);
  ctx.stroke();
  ctx.strokeStyle = '#f2c79b';
  ctx.beginPath();
  ctx.moveTo(-10, -11);
  ctx.lineTo(-16, 2 + (moving ? -step * 0.4 : 0));
  ctx.stroke();

  drawWateringCan(ctx, 30, watering ? -6 : 4, watering ? -0.55 : 0.08, state.upgrades.bigCan);

  // Head and straw hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -24, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(3.5, -24, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(2, -20, 4, 0.2, 1.5);
  ctx.stroke();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -31, 17, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -32, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#d96a4a';
  ctx.fillRect(-9, -33, 18, 3.4);

  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(90, 180, 255, ${a})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 2.6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'sparkle') {
      ctx.fillStyle = `rgba(255, 214, 90, ${a})`;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.x * 0.05 + state.time * 2);
      ctx.fillRect(-1.2, -5, 2.4, 10);
      ctx.fillRect(-5, -1.2, 10, 2.4);
      ctx.restore();
    } else if (p.kind === 'puff') {
      ctx.fillStyle = `rgba(120, 90, 55, ${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + (1 - a) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const a = Math.max(0, Math.min(1, f.life / f.maxLife));
    ctx.fillStyle = `rgba(255, 240, 190, ${a})`;
    ctx.strokeStyle = `rgba(90, 58, 20, ${a})`;
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
}

function drawAmbient(ctx, state) {
  const season = seasonOf(state).id;
  const t = state.time;
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(120, 180, 240, 0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 70; i += 1) {
      const x = (hash(i * 3) * VIEW_W + t * 60) % VIEW_W;
      const y = (hash(i * 7) * VIEW_H + t * 340) % VIEW_H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12);
      ctx.stroke();
    }
  }
  if (season === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 60; i += 1) {
      const x = (hash(i * 5) * VIEW_W + Math.sin(t + i) * 14 + VIEW_W) % VIEW_W;
      const y = (hash(i * 9) * VIEW_H + t * 42) % VIEW_H;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + hash(i) * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (season === 'autumn') {
    for (let i = 0; i < 22; i += 1) {
      const x = (hash(i * 13) * VIEW_W + Math.sin(t * 0.9 + i * 2) * 22 + VIEW_W) % VIEW_W;
      const y = (hash(i * 17) * VIEW_H + t * 30) % VIEW_H;
      leaf(ctx, x, y, 9, t * 1.3 + i, i % 2 ? '#e88f3a' : '#d96a4a');
    }
  }
  if (season === 'spring' || season === 'summer') {
    for (let i = 0; i < 3; i += 1) {
      const bx = 160 + i * 260 + Math.sin(t * 0.35 + i * 2.2) * 90;
      const by = 250 + Math.sin(t * 0.8 + i * 1.7) * 40 + i * 60;
      const flap = Math.abs(Math.sin(t * 9 + i)) * 0.7 + 0.2;
      ctx.fillStyle = ['#ff9ec7', '#8ec9ff', '#ffd94d'][i];
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(side * flap * 0.7);
        ctx.beginPath();
        ctx.ellipse(side * 7, 0, 7, 4.4, side * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#4a3520';
      ctx.beginPath();
      ctx.ellipse(bx, by, 2, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSign(ctx) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(36, 588, 6, 26);
  ctx.fillRect(142, 588, 6, 26);
  ctx.fillStyle = '#a5713f';
  roundRect(ctx, 22, 566, 140, 28, 6);
  ctx.fill();
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 22, 566, 140, 28, 6);
  ctx.stroke();
  ctx.fillStyle = '#fff3d0';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sunpatch Hollow', 92, 586);
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.bannerUntil) return;
  const remain = state.bannerUntil - state.time;
  const alpha = Math.max(0, Math.min(1, remain / 0.6, remain > 3.2 ? 1 : (3.2 - remain) / 0.4 + 0.25));
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(47, 93, 58, 0.92)';
  roundRect(ctx, VIEW_W / 2 - 260, 118, 520, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner, VIEW_W / 2, 152);
  ctx.restore();
}

/** Draw one full frame of the garden. */
export function drawScene(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(ctx, state);
  drawBeds(ctx, state);
  drawGardener(ctx, state);
  drawParticles(ctx, state);
  drawAmbient(ctx, state);
  drawSign(ctx);

  // Evening warmth as the clock runs down.
  const dayFrac = (state.clockMin - DAY_START_MIN) / (DAY_END_MIN - DAY_START_MIN);
  if (dayFrac > 0.72) {
    ctx.fillStyle = `rgba(255, 140, 60, ${(dayFrac - 0.72) * 0.5})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawBanner(ctx, state);
}
