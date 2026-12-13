// Class abilities: what each button does, and the push/repair helpers
// the controller calls when an ability resolves.

import { inBounds, manhattan } from './grid.js';
import { isPassable } from './terrain.js';
import { unitAt } from './state.js';

export const ABILITY_BUTTONS = {
  vanguard: [{ id: 'bash', label: 'Shield Bash', hint: 'adjacent enemy: damage + push 1' }],
  sniper: [{ id: 'aim', label: 'Aimed Shot', hint: 'ignore cover, +15% hit' }],
  engineer: [
    { id: 'turret', label: 'Deploy Turret', hint: 'adjacent empty tile' },
    { id: 'repair', label: 'Repair +8', hint: 'adjacent ally' },
  ],
  skirmisher: [{ id: 'dash', label: 'Slipstream +3', hint: 'extra movement now' }],
  chronomancer: [{ id: 'bolt', label: 'Time Bolt', hint: 'damage + slow to queue end' }],
};

export function abilityButtonsFor(unit) {
  return ABILITY_BUTTONS[unit.cls] || [];
}

// Where a pushed unit lands: one tile straight away from the pusher.
// Returns null when a wall, void, or body stops the shove (the unit
// stays put and takes +2 slam damage instead, handled by the caller).
export function pushDestination(state, pusher, target) {
  const dx = Math.sign(target.x - pusher.x);
  const dy = Math.sign(target.y - pusher.y);
  const stepX = Math.abs(target.x - pusher.x) >= Math.abs(target.y - pusher.y) ? dx : 0;
  const stepY = stepX === 0 ? dy : 0;
  const nx = target.x + stepX;
  const ny = target.y + stepY;
  if (!inBounds(nx, ny)) return null;
  if (!isPassable(state, nx, ny)) return null;
  if (unitAt(state, nx, ny)) return null;
  return { x: nx, y: ny };
}

export function adjacentEmptyTiles(state, unit) {
  const tiles = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = unit.x + dx;
    const y = unit.y + dy;
    if (inBounds(x, y) && isPassable(state, x, y) && !unitAt(state, x, y)) {
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function repairTarget(state, engineer) {
  const allies = state.units.filter(
    (u) => u.alive && u.side === engineer.side && u.id !== engineer.id && manhattan(u, engineer) === 1 && u.hp < u.maxHp,
  );
  allies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  return allies[0] || null;
}

export const REPAIR_AMOUNT = 8;
export const SLAM_BONUS_DAMAGE = 2;
