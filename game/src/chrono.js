// Chrono: the shared time pool. Actions and rift tiles fill it;
// rewinding an ally or fast-forwarding the queue spends it.

import { pushLog, unitById } from './state.js';

export const REWIND_COST = 3;
export const FAST_FORWARD_COST = 2;

export function gainChrono(state, amount, why) {
  const before = state.chrono;
  state.chrono = Math.min(state.chronoMax, state.chrono + amount);
  if (state.chrono > before && why) {
    pushLog(state, `+${state.chrono - before} Chrono — ${why} (${state.chrono}/${state.chronoMax})`, '#c792ff');
  }
  return state.chrono - before;
}

export function gainEnemyChrono(state, amount) {
  state.enemyChrono = Math.min(state.chronoMax, state.enemyChrono + amount);
}

// Snapshot an ally at the start of its activation so a later rewind
// can restore position, HP, and action points exactly.
export function snapshotUnit(unit) {
  return {
    unitId: unit.id,
    name: unit.name,
    x: unit.x,
    y: unit.y,
    hp: unit.hp,
    alive: unit.alive,
    moveLeft: unit.moveLeft,
    acted: unit.acted,
    round: 0,
  };
}

export function canRewind(state) {
  if (!state.lastAllySnapshot) return { ok: false, why: 'No allied activation to rewind yet' };
  if (state.chrono < REWIND_COST) return { ok: false, why: `Rewind needs ${REWIND_COST} Chrono` };
  const unit = unitById(state, state.lastAllySnapshot.unitId);
  if (!unit) return { ok: false, why: 'That ally is gone from the timeline' };
  return { ok: true, unit };
}

// Restore the snapshot. Returns {unit, from} so the caller can draw the
// ghost after-image at the abandoned position.
export function applyRewind(state) {
  const check = canRewind(state);
  if (!check.ok) return null;
  const snap = state.lastAllySnapshot;
  const unit = check.unit;
  const from = { x: unit.x, y: unit.y };
  state.chrono -= REWIND_COST;
  unit.x = snap.x;
  unit.y = snap.y;
  unit.hp = snap.hp;
  unit.alive = snap.alive;
  unit.moveLeft = Math.max(unit.moveLeft, snap.moveLeft);
  unit.acted = false;
  state.lastAllySnapshot = null;
  state.rewindsUsed += 1;
  pushLog(state, `⟲ REWOUND ${unit.name} to (${snap.x + 1},${snap.y + 1}) at ${snap.hp} HP — spent ${REWIND_COST} Chrono`, '#c792ff');
  return { unit, from };
}

// Move an ally who has not acted yet to act right after the current unit.
export function applyFastForward(state, unitId) {
  if (state.chrono < FAST_FORWARD_COST) return { ok: false, why: `Fast-forward needs ${FAST_FORWARD_COST} Chrono` };
  const at = state.queue.indexOf(unitId);
  if (at <= state.queueIndex) return { ok: false, why: 'That ally already acted this round' };
  state.chrono -= FAST_FORWARD_COST;
  state.queue.splice(at, 1);
  state.queue.splice(state.queueIndex + 1, 0, unitId);
  const unit = unitById(state, unitId);
  pushLog(state, `⏩ FAST-FORWARDED ${unit ? unit.name : 'ally'} — acts next, spent ${FAST_FORWARD_COST} Chrono`, '#c792ff');
  return { ok: true, unit };
}
