// Enemy AI: scores every reachable tile against every target, prefers
// wounded prey and killing blows, respects cover, and keeps its range.
// The Riftlord also spends enemy Chrono to rewind its fallen servants.

import { manhattan, reachableTiles } from './grid.js';
import { expectedDamage, previewShot } from './preview.js';
import { terrainKeyAt } from './terrain.js';

function tileBonus(state, unit, x, y) {
  const key = terrainKeyAt(state, x, y);
  let bonus = 0;
  if (key === 'cover') bonus += 2.2; // harder to hit next round
  if (key === 'high') bonus += 2.6; // range and accuracy
  if (key === 'rift') bonus += 1.8; // feeds enemy Chrono
  if (key === 'objective') bonus += 3.0; // contest the goal
  if (key === 'bridge') bonus -= 1.5; // do not loiter on cracking wood
  // Exposure: standing beside several armed allies is a bad trade.
  const adjacentFoes = state.units.filter(
    (u) => u.alive && u.side !== unit.side && Math.abs(u.x - x) + Math.abs(u.y - y) === 1,
  ).length;
  bonus -= adjacentFoes * (unit.range > 1 ? 2.4 : 0.6);
  return bonus;
}

// Plan one activation: {path, moveTo, targetId, score} or a rewind order
// for the Riftlord. Pure decision-making; the controller animates it.
export function planEnemyActivation(state, unit) {
  if (unit.cls === 'riftlord') {
    const rewind = planRiftlordRewind(state, unit);
    if (rewind) return rewind;
  }
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  if (!foes.length) return { path: [], moveTo: { x: unit.x, y: unit.y }, targetId: null, score: 0 };

  const reach = reachableTiles(state, unit, unit.moveLeft);
  const spots = [{ x: unit.x, y: unit.y, path: [{ x: unit.x, y: unit.y }] }];
  for (const [key, info] of reach) {
    const [x, y] = key.split(',').map(Number);
    spots.push({ x, y, path: info.path });
  }

  let best = null;
  for (const spot of spots) {
    const ghost = { ...unit, x: spot.x, y: spot.y };
    for (const foe of foes) {
      const preview = previewShot(state, ghost, foe);
      if (!preview.inRange || !preview.losClear) continue;
      let score = expectedDamage(preview) * 2;
      if (preview.kills) score += 14;
      else if (preview.mightKill) score += 6;
      score += (1 - foe.hp / foe.maxHp) * 5; // finish the wounded
      if (foe.cls === 'chronomancer') score += 2; // cut the time engine
      if (foe.cls === 'turret') score -= 1;
      score += tileBonus(state, unit, spot.x, spot.y);
      if (unit.cls === 'wraith') score += 1.5; // flankers commit
      if (!best || score > best.score) {
        best = { path: spot.path, moveTo: { x: spot.x, y: spot.y }, targetId: foe.id, score };
      }
    }
  }
  if (best) return best;

  // Nothing in range: advance on the nearest foe, ending on good ground.
  let bestAdvance = null;
  for (const spot of spots) {
    const nearest = Math.min(...foes.map((f) => manhattan(spot, f)));
    const score = -nearest * 2 + tileBonus(state, unit, spot.x, spot.y);
    if (!bestAdvance || score > bestAdvance.score) {
      bestAdvance = { path: spot.path, moveTo: { x: spot.x, y: spot.y }, targetId: null, score };
    }
  }
  return bestAdvance;
}

// The Riftlord buys back a servant that fell this mission when it can
// afford the same 3 Chrono a player rewind costs.
export function planRiftlordRewind(state, unit) {
  if (state.enemyChrono < 3) return null;
  const fallen = state.units.filter(
    (u) => !u.alive && u.side === 'enemy' && u.cls !== 'riftlord' && u.fellAt,
  );
  if (!fallen.length) return null;
  fallen.sort((a, b) => b.maxHp - a.maxHp);
  const servant = fallen[0];
  const occupied = state.units.some((u) => u.alive && u.x === servant.fellAt.x && u.y === servant.fellAt.y);
  if (occupied) return null;
  return { rewindServantId: servant.id, path: [], moveTo: { x: unit.x, y: unit.y }, targetId: null, score: 99 };
}

// Turrets are simple: weakest enemy in range and sight, no movement.
export function planTurretShot(state, turret) {
  const foes = state.units.filter((u) => u.alive && u.side === 'enemy');
  let best = null;
  for (const foe of foes) {
    const preview = previewShot(state, turret, foe);
    if (!preview.inRange || !preview.losClear) continue;
    const score = expectedDamage(preview) + (preview.mightKill ? 6 : 0) - foe.hp * 0.05;
    if (!best || score > best.score) best = { targetId: foe.id, score };
  }
  return best;
}
