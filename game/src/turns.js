// Initiative: one queue per round, fastest first, ties broken by the
// seeded RNG so the order is fair and reproducible.

import { terrainKeyAt } from './terrain.js';

export function buildInitiativeQueue(state) {
  const living = state.units.filter((u) => u.alive);
  const scored = living.map((u) => ({
    id: u.id,
    score: u.speed + state.rng() * 2 - (u.slowed ? 100 : 0),
  }));
  scored.sort((a, b) => b.score - a.score);
  state.queue = scored.map((s) => s.id);
  state.queueIndex = 0;
  for (const u of living) {
    u.slowed = false;
    u.acted = false;
    u.moveLeft = u.move;
    u.aimed = false;
  }
}

export function beginActivation(state, unit) {
  unit.moveLeft = unit.move;
  unit.acted = false;
  // Standing on a rift when your turn begins hums with loose time.
  if (terrainKeyAt(state, unit.x, unit.y) === 'rift') {
    if (unit.side === 'player') state.chrono = Math.min(state.chronoMax, state.chrono + 1);
    else state.enemyChrono = Math.min(state.chronoMax, state.enemyChrono + 1);
  }
}

// Advance to the next living unit. Returns 'round' when a new round
// begins, 'done' when one side is wiped out, otherwise the next unit.
export function advanceQueue(state) {
  const playersAlive = state.units.some((u) => u.alive && u.side === 'player');
  const enemiesAlive = state.units.some((u) => u.alive && u.side === 'enemy');
  if (!playersAlive || !enemiesAlive) return 'done';
  let guard = 0;
  while (guard++ < 100) {
    state.queueIndex += 1;
    if (state.queueIndex >= state.queue.length) {
      state.round += 1;
      buildInitiativeQueue(state);
      return 'round';
    }
    const next = state.units.find((u) => u.id === state.queue[state.queueIndex]);
    if (next && next.alive) return next;
  }
  return 'done';
}

export function queuePreview(state, count = 12) {
  const out = [];
  for (let i = state.queueIndex; i < state.queue.length && out.length < count; i++) {
    const unit = state.units.find((u) => u.id === state.queue[i]);
    if (unit && unit.alive) out.push(unit);
  }
  return out;
}
