// Juice: floating damage numbers, ghost after-images, screen shake,
// banners, and the callouts that explain a miss where it happened.

import { nowMs, tileCenter } from './state.js';

export function addFloater(state, x, y, text, color = '#ffffff', big = false) {
  const { px, py } = tileCenter(x, y);
  state.floaters.push({
    px: px + (state.rng() - 0.5) * 18,
    py: py - 26,
    text,
    color,
    big,
    born: nowMs(state),
    life: big ? 1500 : 1100,
  });
}

export function addGhost(state, unit, fromTile) {
  state.ghosts.push({
    cls: unit.cls,
    side: unit.side,
    x: fromTile.x,
    y: fromTile.y,
    facing: unit.facing,
    born: nowMs(state),
    life: state.shotMode ? 60000 : 1600,
  });
}

export function addShake(state, amount) {
  state.shake = Math.max(state.shake, amount);
}

export function showBanner(state, text, sub = '') {
  state.banner = { text, sub, until: nowMs(state) + 1900 };
}

export function showCallout(state, x, y, text, color = '#ffd166') {
  state.callout = { x, y, text, color, until: nowMs(state) + (state.shotMode ? 60000 : 2200) };
}

export function updateFx(state) {
  const t = nowMs(state);
  state.floaters = state.floaters.filter((f) => t - f.born < f.life);
  state.ghosts = state.ghosts.filter((g) => t - g.born < g.life);
  if (state.shake > 0.1) state.shake *= 0.86;
  else state.shake = 0;
  if (state.banner && t > state.banner.until && !state.shotMode) state.banner = null;
  if (state.callout && t > state.callout.until) state.callout = null;
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.06);
  }
}

export function shakeOffset(state) {
  if (!state.shake) return { dx: 0, dy: 0 };
  const t = nowMs(state) / 16;
  return {
    dx: Math.sin(t * 2.7) * state.shake,
    dy: Math.cos(t * 3.4) * state.shake * 0.7,
  };
}
