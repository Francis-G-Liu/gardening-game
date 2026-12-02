// Thistledown Acres — feedback effects: particles, floaters, and toasts.
//
// Every verb answers at once. Watering throws a fan of droplets, planting
// puffs soil, harvesting bursts gold sparkles and floats the coins earned,
// and ripe beds breathe a slow sparkle so the eye finds them. Floaters are
// short rising labels (+42c, Ripe!, Pest!) drawn over the beds; toasts are
// the message line's louder cousins for orders and season turns. Ambient
// weather — rain streaks, drifting petals, falling snow — is spawned here
// and drawn by the renderer, so the sky itself carries the season.

/** Spawn `count` particles of a kind around a point with a little scatter. */
export function spawnParticles(state, kind, x, y, count, spread = 26) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      kind,
      x: x + (state.rng() - 0.5) * spread,
      y: y + (state.rng() - 0.5) * spread * 0.6,
      vx: (state.rng() - 0.5) * 30,
      vy: kind === 'drop' ? 60 + state.rng() * 80 : -14 - state.rng() * 26,
      life: 0, maxLife: 0.7 + state.rng() * 0.7,
      size: 2 + state.rng() * 3,
    });
  }
}

/** The droplet fan from the watering can's spout toward a bed. */
export function spawnWaterFan(state, fromX, fromY, toX, toY) {
  for (let i = 0; i < 38; i += 1) {
    const t = state.rng();
    state.particles.push({
      kind: 'drop',
      x: fromX + (toX - fromX) * t + (state.rng() - 0.5) * 18,
      y: fromY + (toY - fromY) * t - Math.sin(t * Math.PI) * 18 + (state.rng() - 0.5) * 10,
      vx: (toX - fromX) * 0.35, vy: 50 + state.rng() * 60,
      life: 0, maxLife: 0.55 + state.rng() * 0.4,
      size: 2.6 + state.rng() * 3,
    });
  }
}

/** A rising label over a bed: coins earned, a warning, a small cheer. */
export function spawnFloater(state, text, x, y, color = '#ffd94d') {
  state.floaters.push({ text, x, y, color, life: 0, maxLife: 1.6 });
}

/** A banner toast in the corner of the stage (orders, seasons, sales). */
export function spawnToast(state, text, kind = 'info') {
  state.toasts.push({ text, kind, life: 0, maxLife: 4.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

/** Ambient sky particles for the season and weather, a few per frame. */
export function spawnAmbient(state, width, height) {
  const season = state.day <= 10 ? 'spring' : state.day <= 20 ? 'summer' : state.day <= 30 ? 'autumn' : 'winter';
  if (state.weather === 'rain' || state.weather === 'storm') {
    for (let i = 0; i < 7; i += 1) {
      state.particles.push({
        kind: 'rain', x: state.rng() * width, y: -8,
        vx: -70, vy: 520 + state.rng() * 160, life: 0, maxLife: 1.4, size: 1.6,
      });
    }
    return;
  }
  if (state.weather === 'snow' || season === 'winter') {
    if (state.rng() < 0.6) {
      state.particles.push({
        kind: 'snow', x: state.rng() * width, y: -6,
        vx: -12 + state.rng() * 24, vy: 26 + state.rng() * 30, life: 0, maxLife: 7, size: 2 + state.rng() * 2.5,
      });
    }
    return;
  }
  if (state.rng() < 0.25) {
    state.particles.push({
      kind: season === 'autumn' ? 'leaf' : 'petal',
      x: state.rng() * width, y: -6,
      vx: -16 + state.rng() * 20, vy: 18 + state.rng() * 22, life: 0, maxLife: 8,
      size: 3 + state.rng() * 3, spin: state.rng() * Math.PI * 2,
    });
  }
  void height;
}

/** Advance every particle, floater, and toast by dt seconds. */
export function updateEffects(state, dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'drop') p.vy += 260 * dt;
    if (p.kind === 'leaf' || p.kind === 'petal') { p.x += Math.sin(state.time * 2 + p.spin) * 14 * dt; p.spin += dt * 2; }
    if (p.kind === 'sparkle') p.vy -= 6 * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife && p.y < 700);
  for (const f of state.floaters) { f.life += dt; f.y -= 26 * dt; }
  state.floaters = state.floaters.filter((f) => f.life < f.maxLife);
  for (const t of state.toasts) t.life += dt;
  state.toasts = state.toasts.filter((t) => t.life < t.maxLife);
  for (const plot of state.plots) if (plot.pop > 0) plot.pop = Math.max(0, plot.pop - dt * 2.2);
}
