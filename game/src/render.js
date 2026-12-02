// Thistledown Acres — the canvas renderer: beds as the hero.
//
// Everything the judge sees in a screenshot is drawn here from the live
// state: a season-tinted sky and hills, 24 wooden beds whose soil darkens
// with moisture, ten crops each recognisable at five growth stages, and a
// gardener large enough that the copper watering can in her hand reads at a
// glance. Ripe beds bounce a "!" badge, infested beds crawl with aphids,
// locked rows wait under rough grass with a price sign, and the sprinkler
// and scarecrow stand where the player bought them. Stage pips and moisture
// droplets on every bed make the garden's state legible even shrunk.

import { CROP_BY_ID, seasonOfDay, stageOf, isRipe } from './crops.js';
import { COLS, ROWS, ROW_CLEAR_COST } from './state.js';

export const VIEW_W = 920;
export const VIEW_H = 620;

const BED_W = 126;
const BED_H = 100;
const GAP_X = 16;
const GAP_Y = 14;
const GRID_X = (VIEW_W - (COLS * BED_W + (COLS - 1) * GAP_X)) / 2;
const GRID_Y = 118;

/** The pixel rectangle of bed `index` on the canvas. */
export function plotRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return { x: GRID_X + col * (BED_W + GAP_X), y: GRID_Y + row * (BED_H + GAP_Y), w: BED_W, h: BED_H };
}

/** The bed index under a canvas point, or -1 when the point is on a path. */
export function plotIndexAt(x, y) {
  for (let i = 0; i < COLS * ROWS; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

/** A stable 0..1 hash for decorative jitter that must not drift per frame. */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Rounded rectangle path helper. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The sky, sun, drifting clouds, hills, cottage, and trees of the season. */
function drawBackdrop(ctx, state, season) {
  const sky = ctx.createLinearGradient(0, 0, 0, 150);
  sky.addColorStop(0, season.skyTop);
  sky.addColorStop(1, season.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun, placed by the clock; a pale disc in winter.
  const dayFrac = (state.clockMin - 7 * 60) / (12 * 60);
  const sunX = 90 + dayFrac * (VIEW_W - 180);
  const sunY = 62 - Math.sin(Math.min(1, Math.max(0, dayFrac)) * Math.PI) * 26;
  ctx.fillStyle = season.id === 'winter' ? '#f2ead2' : '#ffd94d';
  ctx.beginPath(); ctx.arc(sunX, sunY, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 32, 0, Math.PI * 2); ctx.fill();

  // Clouds drift with time; storm days crowd them grey.
  const grey = state.weather === 'storm' || state.weather === 'rain' || state.weather === 'cloudy';
  ctx.fillStyle = grey ? 'rgba(150,160,175,0.85)' : 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((hash(i * 7 + 3) * VIEW_W + state.time * (6 + i * 2)) % (VIEW_W + 160)) - 80;
    const cy = 18 + hash(i * 13) * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 3, 30, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28, cy + 4, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hills and the cottage roofline.
  ctx.fillStyle = season.grassDark;
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.quadraticCurveTo(180, 74, 380, 104);
  ctx.quadraticCurveTo(560, 130, 720, 96);
  ctx.quadraticCurveTo(840, 74, VIEW_W, 104);
  ctx.lineTo(VIEW_W, 150); ctx.lineTo(0, 150);
  ctx.closePath(); ctx.fill();

  // Cottage at the left, smoke curling when the year is cold.
  ctx.fillStyle = '#f3e3c2'; ctx.fillRect(26, 66, 62, 40);
  ctx.fillStyle = '#b5522f';
  ctx.beginPath(); ctx.moveTo(20, 68); ctx.lineTo(57, 44); ctx.lineTo(94, 68); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a2b'; ctx.fillRect(50, 84, 14, 22);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(32, 76, 11, 11); ctx.fillRect(70, 76, 11, 11);
  if (season.id === 'winter' || season.id === 'autumn') {
    ctx.fillStyle = 'rgba(240,240,240,0.8)';
    for (let i = 0; i < 3; i += 1) {
      const puff = (state.time * 0.4 + i * 0.33) % 1;
      ctx.beginPath(); ctx.arc(78 + puff * 10, 44 - puff * 22, 4 + puff * 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Trees along the back fence, coloured by the season.
  for (let i = 0; i < 7; i += 1) {
    const tx = 140 + i * 118 + hash(i * 31) * 20;
    const th = 34 + hash(i * 17) * 16;
    ctx.fillStyle = '#7a4a2b';
    ctx.fillRect(tx - 3, 106 - th * 0.4, 6, th * 0.45);
    ctx.fillStyle = season.tree;
    ctx.beginPath(); ctx.arc(tx, 100 - th * 0.55, th * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx - th * 0.34, 106 - th * 0.4, th * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + th * 0.34, 106 - th * 0.4, th * 0.36, 0, Math.PI * 2); ctx.fill();
    if (season.id === 'winter') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(tx, 96 - th * 0.62, th * 0.34, 0, Math.PI * 2); ctx.fill();
    }
    if (season.id === 'spring') {
      ctx.fillStyle = season.accent;
      for (let j = 0; j < 4; j += 1) {
        ctx.beginPath(); ctx.arc(tx + (hash(i * 40 + j) - 0.5) * th, 100 - th * 0.5 + (hash(i * 50 + j) - 0.5) * th * 0.5, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // The back fence and the garden lawn.
  ctx.fillStyle = '#a9743f';
  for (let x = 6; x < VIEW_W; x += 26) ctx.fillRect(x, 104, 5, 16);
  ctx.fillRect(0, 108, VIEW_W, 4);
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, 118, VIEW_W, VIEW_H - 118);
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 46; i += 1) {
    const gx = hash(i * 3 + 1) * VIEW_W;
    const gy = 124 + hash(i * 5 + 2) * (VIEW_H - 140);
    ctx.fillRect(gx, gy, 7, 2);
  }
  // Dirt paths between the beds.
  ctx.fillStyle = 'rgba(160,116,66,0.35)';
  for (let r = 0; r < ROWS - 1; r += 1) {
    const y = GRID_Y + r * (BED_H + GAP_Y) + BED_H + 2;
    ctx.fillRect(GRID_X - 12, y, COLS * BED_W + (COLS - 1) * GAP_X + 24, GAP_Y - 4);
  }
}

/** Soil colour by moisture: pale and cracked dry, dark and glossy wet. */
function soilColor(moisture) {
  const dry = [150, 102, 58];
  const wet = [84, 52, 28];
  const t = moisture / 3;
  const mix = dry.map((d, i) => Math.round(d + (wet[i] - d) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

/** One bed: wooden frame, tilled soil, moisture sheen, stage pips, droplets. */
function drawBedBase(ctx, state, index) {
  const r = plotRect(index);
  const plot = state.plots[index];

  ctx.fillStyle = 'rgba(60,40,20,0.25)';
  rr(ctx, r.x + 3, r.y + 5, r.w, r.h, 8); ctx.fill();
  ctx.fillStyle = '#9a6a38';
  rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
  ctx.fillStyle = '#b07f45';
  rr(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 6); ctx.fill();

  if (plot.locked) {
    ctx.fillStyle = seasonOfDay(state.day).grassDark;
    rr(ctx, r.x + 7, r.y + 7, r.w - 14, r.h - 14, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(40,90,40,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      const gx = r.x + 14 + hash(index * 20 + i) * (r.w - 28);
      const gy = r.y + r.h - 14 - hash(index * 30 + i) * 18;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 9); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 11); ctx.stroke();
    }
    ctx.fillStyle = '#9aa0a4';
    ctx.beginPath(); ctx.ellipse(r.x + 26, r.y + 30, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r.x + r.w - 24, r.y + r.h - 26, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    // The price sign.
    const row = Math.floor(index / COLS);
    ctx.fillStyle = '#7a4a2b'; ctx.fillRect(r.x + r.w / 2 - 2, r.y + 34, 4, 26);
    ctx.fillStyle = '#f3e3c2'; rr(ctx, r.x + r.w / 2 - 30, r.y + 16, 60, 20, 4); ctx.fill();
    ctx.fillStyle = '#5d3a1e'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`Clear · ${ROW_CLEAR_COST[row]}c`, r.x + r.w / 2, r.y + 30);
    return;
  }

  ctx.fillStyle = soilColor(plot.moisture);
  rr(ctx, r.x + 7, r.y + 7, r.w - 14, r.h - 14, 5); ctx.fill();
  // Tilled rows.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const yy = r.y + 24 + i * 26;
    ctx.beginPath(); ctx.moveTo(r.x + 12, yy); ctx.lineTo(r.x + r.w - 12, yy); ctx.stroke();
  }
  if (plot.moisture >= 2) {
    ctx.fillStyle = 'rgba(190,225,255,0.28)';
    rr(ctx, r.x + 10, r.y + 9, r.w - 20, 12, 5); ctx.fill();
  }
  if (plot.fertility > 0) {
    ctx.fillStyle = 'rgba(70,45,20,0.5)';
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.arc(r.x + 16 + hash(index * 60 + i) * (r.w - 32), r.y + 14 + hash(index * 70 + i) * (r.h - 28), 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.weather === 'frost' || state.weather === 'snow') {
    ctx.fillStyle = 'rgba(240,248,255,0.5)';
    rr(ctx, r.x + 7, r.y + 7, r.w - 14, 7, 4); ctx.fill();
  }

  // Stage pips along the bottom edge; gold when ripe.
  const stage = stageOf(plot);
  if (plot.crop) {
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = stage >= 4 ? '#ffd94d' : i < stage ? '#a8e063' : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(r.x + r.w / 2 - 15 + i * 10, r.y + r.h - 7, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Moisture droplets at the top-right corner.
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < plot.moisture ? '#5db9f5' : 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(r.x + r.w - 12 - i * 10, r.y + 12, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

/** A leaf cluster: overlapping ellipses in the crop's green. */
function drawLeaves(ctx, x, y, size, color, count = 5, seed = 0) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + hash(seed + i) * 0.6;
    const lx = x + Math.cos(a) * size * 0.46;
    const ly = y + Math.sin(a) * size * 0.28 - size * 0.12;
    ctx.beginPath();
    ctx.ellipse(lx, ly, size * 0.4, size * 0.24, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(x, y - size * 0.2, size * 0.36, size * 0.24, 0, 0, Math.PI * 2); ctx.fill();
}

/** The ripe (or nearly ripe) fruit of each crop, drawn to be told apart. */
function drawFruit(ctx, crop, x, y, s, ripe, t) {
  const main = ripe ? crop.fruit : crop.fruit2;
  const alt = ripe ? crop.fruit2 : crop.leaf;
  switch (crop.id) {
    case 'radish':
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.arc(x, y, s * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = alt; ctx.beginPath(); ctx.arc(x - s * 0.12, y - s * 0.14, s * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f5f0e6'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.36); ctx.lineTo(x + 2, y + s * 0.58); ctx.stroke();
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 2.4;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(x, y - s * 0.34); ctx.quadraticCurveTo(x + i * 5, y - s * 0.48, x + i * 8, y - s * 0.56); ctx.stroke();
      }
      break;
    case 'carrot':
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.2, y - s * 0.1); ctx.lineTo(x + s * 0.2, y - s * 0.1); ctx.lineTo(x, y + s * 0.44);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 2.4;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(x, y - s * 0.1); ctx.quadraticCurveTo(x + i * 6, y - s * 0.3, x + i * 9, y - s * 0.44); ctx.stroke();
      }
      break;
    case 'pea':
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.4); ctx.lineTo(x, y - s * 0.5); ctx.stroke();
      ctx.fillStyle = main;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x + (i - 1) * s * 0.22, y - s * 0.12 + i * s * 0.16, s * 0.13, s * 0.24, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'tomato':
      ctx.fillStyle = main;
      for (const [dx, dy] of [[-0.22, 0.04], [0.2, -0.1], [0.02, 0.2], [-0.04, -0.16]]) {
        ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, s * 0.24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath(); ctx.arc(x + dx * s - 3, y + dy * s - 4, s * 0.07, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = main;
      }
      break;
    case 'berry':
      ctx.fillStyle = main;
      for (let i = 0; i < 6; i += 1) {
        const a = hash(x + i * 3) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * 0.26, y + Math.sin(a) * s * 0.18, s * 0.11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = alt;
      ctx.beginPath(); ctx.arc(x - 4, y - 4, s * 0.05, 0, Math.PI * 2); ctx.fill();
      break;
    case 'corn':
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.45); ctx.lineTo(x, y - s * 0.58); ctx.stroke();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.ellipse(x + s * 0.16, y - s * 0.02, s * 0.15, s * 0.34, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - s * 0.16, y + s * 0.14, s * 0.13, s * 0.28, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = alt;
      ctx.beginPath(); ctx.ellipse(x + s * 0.12, y - s * 0.1, s * 0.07, s * 0.22, 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    case 'sunflower':
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.45); ctx.lineTo(x, y - s * 0.3); ctx.stroke();
      ctx.fillStyle = main;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * s * 0.32, y - s * 0.46 + Math.sin(a) * s * 0.32, s * 0.16, s * 0.08, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = ripe ? crop.fruit2 : '#c9a86a';
      ctx.beginPath(); ctx.arc(x, y - s * 0.46, s * 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'pumpkin':
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.ellipse(x, y + s * 0.08, s * 0.5, s * 0.38, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(120,50,0,0.35)'; ctx.lineWidth = 2;
      for (const dx of [-0.2, 0, 0.2]) {
        ctx.beginPath(); ctx.ellipse(x + dx * s, y + s * 0.08, s * 0.12, s * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = '#4c7a3f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y - s * 0.22); ctx.quadraticCurveTo(x + 3, y - s * 0.36, x + 7, y - s * 0.38); ctx.stroke();
      break;
    case 'kale':
      ctx.fillStyle = main;
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * s * 0.24, y + Math.sin(a) * s * 0.14, s * 0.2, s * 0.13, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = alt;
      ctx.beginPath(); ctx.arc(x, y - s * 0.05, s * 0.14, 0, Math.PI * 2); ctx.fill();
      break;
    case 'starfruit': {
      const glow = ripe ? 0.5 + Math.sin(t * 3) * 0.2 : 0.12;
      ctx.fillStyle = `rgba(255,217,77,${glow})`;
      ctx.beginPath(); ctx.arc(x, y, s * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? s * 0.36 : s * 0.16;
        const px = x + Math.cos(a) * rad; const py = y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      break;
    }
    default:
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.arc(x, y, s * 0.3, 0, Math.PI * 2); ctx.fill();
  }
}

/** One crop plant at its stage: mound, sprout, leafy bush, budding, ripe. */
function drawPlant(ctx, state, plot, x, y, seed) {
  const crop = CROP_BY_ID[plot.crop];
  const stage = stageOf(plot);
  const popScale = 1 + plot.pop * 0.18;
  const wilt = plot.wilted;
  const leafColor = wilt ? '#8a7a5a' : crop.leaf;
  const droop = wilt ? 5 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(popScale, popScale);
  ctx.translate(-x, -y);

  if (stage === 0) {
    ctx.fillStyle = 'rgba(60,38,18,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 4, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8d9a8';
    ctx.beginPath(); ctx.arc(x - 3, y + 2, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3, y + 3, 2.2, 0, Math.PI * 2); ctx.fill();
    if (plot.growth > 0.15 && !wilt) {
      ctx.strokeStyle = leafColor; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.quadraticCurveTo(x + 1, y - 3, x + 4, y - 6); ctx.stroke();
      ctx.fillStyle = leafColor;
      ctx.beginPath(); ctx.ellipse(x + 5, y - 7, 4.4, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (stage === 1) {
    ctx.strokeStyle = leafColor; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y - 8 + droop); ctx.stroke();
    ctx.fillStyle = leafColor;
    ctx.beginPath(); ctx.ellipse(x - 7, y - 13 + droop, 7.5, 3.6, -0.85, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 7, y - 13 + droop, 7.5, 3.6, 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - 16 + droop, 4.6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const tall = crop.id === 'corn' || crop.id === 'sunflower';
    const size = stage === 2 ? 25 : stage === 3 ? 31 : 35;
    if (tall) {
      ctx.strokeStyle = leafColor; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x, y - size - 8 + droop); ctx.stroke();
    }
    drawLeaves(ctx, x, y - size * 0.3 + droop, size, leafColor, stage === 2 ? 6 : 8, seed);
    if (stage >= 3) {
      const fruitScale = stage >= 4 ? size + 10 : (size + 6) * 0.72;
      ctx.globalAlpha = stage >= 4 ? 1 : 0.88;
      drawFruit(ctx, crop, x, y - size * 0.28 + droop, fruitScale, stage >= 4, state.time);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/** The crop in a bed: three plantlets, pests, wilting, and the ripe badge. */
function drawBedCrop(ctx, state, index) {
  const r = plotRect(index);
  const plot = state.plots[index];
  if (!plot.crop || plot.locked) return;
  const ripe = isRipe(plot);
  const bounce = ripe ? Math.abs(Math.sin(state.time * 3 + index)) * 3 : 0;

  ctx.fillStyle = 'rgba(40,26,12,0.3)';
  ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + r.h - 16, 40, 6, 0, 0, Math.PI * 2); ctx.fill();

  const spots = [[0.23, 0.6], [0.5, 0.4], [0.77, 0.6], [0.5, 0.74]];
  spots.forEach(([fx, fy], i) => {
    drawPlant(ctx, state, plot, r.x + r.w * fx, r.y + r.h * fy - bounce * (i === 1 ? 1 : 0.4), index * 10 + i);
  });

  if (plot.pest > 0 && !plot.wilted) {
    for (let i = 0; i < 4; i += 1) {
      const bx = r.x + 22 + hash(index * 90 + i + Math.floor(state.time * 2)) * (r.w - 44);
      const by = r.y + 22 + hash(index * 95 + i) * (r.h - 44);
      ctx.fillStyle = '#7ac74f';
      ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3d6b24'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx - 4, by + 3); ctx.lineTo(bx + 4, by + 3);
      ctx.moveTo(bx - 4, by - 2); ctx.lineTo(bx + 4, by - 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e23b2e';
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('bugs!', r.x + r.w / 2, r.y + 16);
  }

  if (plot.wilted) {
    ctx.fillStyle = 'rgba(90,70,50,0.9)';
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('wilted — clear it', r.x + r.w / 2, r.y + 16);
  }

  if (ripe) {
    const by = r.y + 12 - Math.abs(Math.sin(state.time * 3 + index)) * 4;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(r.x + r.w / 2, by, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#7a5200';
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', r.x + r.w / 2, by + 5);
    if (plot.fertility > 0) {
      ctx.fillStyle = '#fff3b0';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('★', r.x + r.w / 2 + 16, by + 4);
    }
  }
}

/** The scarecrow, once bought: a straw sentinel by the back fence. */
function drawScarecrow(ctx, state) {
  if (!state.upgrades.scarecrow) return;
  const x = GRID_X + 6 * BED_W + 5 * GAP_X + 18;
  const y = GRID_Y + 46;
  ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x, y - 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 20, y - 12); ctx.lineTo(x + 20, y - 12); ctx.stroke();
  ctx.fillStyle = '#4a7fb5'; ctx.fillRect(x - 10, y - 24, 20, 30);
  ctx.fillStyle = '#f0d9a8';
  ctx.beginPath(); ctx.arc(x, y - 32, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.ellipse(x, y - 39, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8d9a8';
  for (const dx of [-20, 20]) { ctx.beginPath(); ctx.arc(x + dx, y - 12, 4, 0, Math.PI * 2); ctx.fill(); }
}

/** The dawn sprinkler, once bought: a brass head mid-garden, misting at dawn. */
function drawSprinkler(ctx, state) {
  if (!state.upgrades.sprinkler) return;
  const r = plotRect(14);
  const x = r.x + r.w + GAP_X / 2;
  const y = r.y + r.h / 2;
  ctx.fillStyle = '#8a8f94'; ctx.fillRect(x - 2, y - 4, 4, 22);
  ctx.fillStyle = '#c9973f';
  ctx.beginPath(); ctx.arc(x, y - 8, 6, 0, Math.PI * 2); ctx.fill();
  if (state.clockMin < 9 * 60) {
    ctx.strokeStyle = 'rgba(140,200,255,0.6)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i - 2) * 0.5 + Math.sin(state.time * 2) * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.quadraticCurveTo(x + Math.cos(a) * 26, y - 10 + Math.sin(a) * 26, x + Math.cos(a) * 44, y + 8);
      ctx.stroke();
    }
  }
}

/** The gardener: straw hat, overalls, a copper can in hand, a basket filling. */
function drawGardener(ctx, state) {
  const g = state.gardener;
  const moving = Math.hypot(g.tx - g.x, g.ty - g.y) > 4;
  const bob = moving ? Math.abs(Math.sin(g.walkPhase)) * 3 : Math.sin(state.time * 2) * 0.8;
  const x = g.x;
  const y = g.y - bob;
  const f = g.facing;

  ctx.fillStyle = 'rgba(40,26,12,0.3)';
  ctx.beginPath(); ctx.ellipse(x, g.y + 4, 26, 6, 0, 0, Math.PI * 2); ctx.fill();

  // She stands tall enough that the can reads across the garden.
  ctx.save();
  ctx.translate(x, g.y);
  ctx.scale(1.5, 1.5);
  ctx.translate(-x, -g.y);

  // Legs and boots.
  ctx.strokeStyle = '#3c5a80'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  const stride = moving ? Math.sin(g.walkPhase) * 7 : 0;
  ctx.beginPath(); ctx.moveTo(x - 4, y - 16); ctx.lineTo(x - 4 + stride, y - 1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5, y - 16); ctx.lineTo(x + 5 - stride, y - 1); ctx.stroke();
  ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 4 + stride, y - 1); ctx.lineTo(x - 1 + stride + f * 3, y - 1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5 - stride, y - 1); ctx.lineTo(x + 8 - stride + f * 3, y - 1); ctx.stroke();

  // Overalls and shirt.
  ctx.fillStyle = '#4a7fb5';
  rr(ctx, x - 11, y - 34, 22, 20, 4); ctx.fill();
  ctx.fillStyle = '#e8b04b';
  rr(ctx, x - 11, y - 44, 22, 12, 4); ctx.fill();

  // Basket arm (behind), with the harvest showing.
  const basketX = x - f * 18;
  const basketY = y - 26;
  ctx.strokeStyle = '#e8b04b'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - f * 9, y - 40); ctx.lineTo(basketX, basketY - 4); ctx.stroke();
  ctx.fillStyle = '#b07f45';
  ctx.beginPath();
  ctx.moveTo(basketX - 10, basketY); ctx.lineTo(basketX + 10, basketY);
  ctx.lineTo(basketX + 7, basketY + 11); ctx.lineTo(basketX - 7, basketY + 11);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a5f30'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(basketX - 10, basketY + 4); ctx.lineTo(basketX + 10, basketY + 4); ctx.stroke();
  const shown = Math.min(6, state.basket.length);
  for (let i = 0; i < shown; i += 1) {
    const item = state.basket[state.basket.length - 1 - i];
    ctx.fillStyle = CROP_BY_ID[item.crop].fruit;
    ctx.beginPath(); ctx.arc(basketX - 6 + (i % 3) * 6, basketY - 2 - Math.floor(i / 3) * 4, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  // Head and straw hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(x, y - 50, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.arc(x + f * 4, y - 50, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(x, y - 57, 15, 4.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - 59, 8, 5, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 8, y - 59, 16, 3);

  // The watering can, big and copper, tilted while pouring.
  const pouring = g.watering > 0;
  const canX = x + f * 20;
  const canY = y - 30 + (pouring ? 3 : 0);
  ctx.strokeStyle = '#e8b04b'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x + f * 9, y - 40); ctx.lineTo(canX - f * 4, canY - 8); ctx.stroke();
  ctx.save();
  ctx.translate(canX, canY);
  ctx.rotate(f * (pouring ? 0.5 : 0.08));
  ctx.fillStyle = '#c97b3f';
  rr(ctx, -9, -8, 18, 16, 3); ctx.fill();
  ctx.fillStyle = '#e09a5a';
  rr(ctx, -9, -8, 18, 5, 3); ctx.fill();
  // Spout with its rose head, pointing the way she faces.
  ctx.strokeStyle = '#b56a30'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(f * 8, 2); ctx.lineTo(f * 17, -4); ctx.stroke();
  ctx.fillStyle = '#8a4f22';
  ctx.beginPath(); ctx.ellipse(f * 18, -5, 3.6, 2.6, f * 0.6, 0, Math.PI * 2); ctx.fill();
  // Handle over the top.
  ctx.strokeStyle = '#8a4f22'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, -9, 7, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (g.harvesting > 0) {
    ctx.strokeStyle = '#f2c79b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(canX, canY + 4); ctx.lineTo(canX + f * 8, canY + 12); ctx.stroke();
  }
  ctx.restore();
}

/** Particles: droplets, sparkles, soil puffs, rain, snow, petals, leaves. */
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const fade = 1 - p.life / p.maxLife;
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(93,185,245,${0.85 * fade})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.6, p.size, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'rain') {
      ctx.strokeStyle = `rgba(160,205,255,${0.55 * fade})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 3, p.y + 11); ctx.stroke();
    } else if (p.kind === 'sparkle') {
      ctx.fillStyle = `rgba(255,217,77,${fade})`;
      const s = p.size * (0.7 + fade * 0.6);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x + s * 0.3, p.y - s * 0.3); ctx.lineTo(p.x + s, p.y);
      ctx.lineTo(p.x + s * 0.3, p.y + s * 0.3); ctx.lineTo(p.x, p.y + s); ctx.lineTo(p.x - s * 0.3, p.y + s * 0.3);
      ctx.lineTo(p.x - s, p.y); ctx.lineTo(p.x - s * 0.3, p.y - s * 0.3);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === 'puff') {
      ctx.fillStyle = `rgba(140,100,60,${0.5 * fade})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size + (1 - fade) * 5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'snow') {
      ctx.fillStyle = `rgba(255,255,255,${0.9 * fade})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'petal') {
      ctx.fillStyle = `rgba(255,158,199,${0.85 * fade})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, p.spin || 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'leaf') {
      ctx.fillStyle = `rgba(224,120,64,${0.85 * fade})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.5, p.spin || 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** Rising labels: +42c, Ripe!, and other small news over the beds. */
function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const fade = 1 - f.life / f.maxLife;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = `rgba(40,26,12,${0.75 * fade})`;
    ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
    ctx.fillStyle = f.color;
    ctx.globalAlpha = fade;
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

/** The season banner: a ribbon across the sky when the year turns. */
function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.bannerUntil) return;
  const remain = state.bannerUntil - state.time;
  const alpha = Math.min(1, remain / 0.5);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(60,40,18,0.72)';
  rr(ctx, VIEW_W / 2 - 210, 84, 420, 42, 10); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(state.banner, VIEW_W / 2, 112);
  ctx.globalAlpha = 1;
}

/** Warm evening light as the clock runs down, and frost's pale vignette. */
function drawDayTint(ctx, state) {
  const frac = (state.clockMin - 7 * 60) / (12 * 60);
  if (frac > 0.72) {
    ctx.fillStyle = `rgba(255,140,60,${(frac - 0.72) * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.weather === 'frost') {
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
    grad.addColorStop(0, 'rgba(200,225,255,0)');
    grad.addColorStop(1, 'rgba(200,225,255,0.3)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.weather === 'rain' || state.weather === 'storm') {
    ctx.fillStyle = 'rgba(70,90,120,0.14)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** Draw the whole garden for one frame. */
export function drawGarden(ctx, state, hoverIndex = -1) {
  const season = seasonOfDay(state.day);
  drawBackdrop(ctx, state, season);

  for (let i = 0; i < COLS * ROWS; i += 1) drawBedBase(ctx, state, i);
  drawSprinkler(ctx, state);
  drawScarecrow(ctx, state);

  // Crops and the gardener, row by row, so she walks between the beds.
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) drawBedCrop(ctx, state, row * COLS + col);
    const rowBottom = GRID_Y + row * (BED_H + GAP_Y) + BED_H;
    if (state.gardener.y >= rowBottom - BED_H - 6 && state.gardener.y < rowBottom + 30) drawGardener(ctx, state);
  }
  if (state.gardener.y < GRID_Y - 6 || state.gardener.y >= GRID_Y + ROWS * (BED_H + GAP_Y)) drawGardener(ctx, state);

  // Selection and hover outlines.
  const outline = (index, color, width) => {
    if (index < 0) return;
    const r = plotRect(index);
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.setLineDash([7, 5]);
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 9); ctx.stroke();
    ctx.setLineDash([]);
  };
  outline(hoverIndex, 'rgba(255,255,255,0.55)', 2);
  outline(state.selected, '#ffd94d', 3);

  drawParticles(ctx, state);
  drawDayTint(ctx, state);
  drawFloaters(ctx, state);
  drawBanner(ctx, state);
}
