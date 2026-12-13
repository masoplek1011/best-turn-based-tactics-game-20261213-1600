// Damage preview: every shot shows its hit chance, damage range, kill
// marker, and the named reasons behind the numbers before you commit.

import { effectiveRange, lineOfSight, manhattan } from './grid.js';
import { terrainAt, terrainKeyAt } from './terrain.js';
import { hasAdjacentAlly, isIsolated } from './units.js';

export const BASE_HIT = 85;

export function previewShot(state, attacker, defender, opts = {}) {
  const reasons = [];
  const dist = manhattan(attacker, defender);
  const range = effectiveRange(state, attacker);
  const los = lineOfSight(state, attacker, defender);
  let hit = BASE_HIT;
  reasons.push({ label: `Base ${BASE_HIT}%`, delta: 0 });

  const attackerTerrain = terrainKeyAt(state, attacker.x, attacker.y);
  const defenderTerrain = terrainKeyAt(state, defender.x, defender.y);
  const ignoresCover =
    terrainAt(state, attacker.x, attacker.y).ignoresCover || attacker.aimed || opts.aimed;

  if (attackerTerrain === 'high') {
    hit += 10;
    reasons.push({ label: 'High ground +10%', delta: 10 });
  }
  if (defenderTerrain === 'cover') {
    if (ignoresCover) {
      reasons.push({ label: 'Cover ignored', delta: 0 });
    } else {
      hit -= 30;
      reasons.push({ label: 'Target in cover -30%', delta: -30 });
    }
  }
  if (attacker.aimed || opts.aimed) {
    hit += 15;
    reasons.push({ label: 'Aimed shot +15%', delta: 15 });
  }
  const optimal = Math.max(1, Math.floor(range * 0.6));
  if (dist > optimal && attacker.range > 1) {
    const falloff = (dist - optimal) * 5;
    hit -= falloff;
    reasons.push({ label: `Long range -${falloff}%`, delta: -falloff });
  }
  const isolatedBonus = attacker.cls === 'sniper' && isIsolated(state, defender);
  if (isolatedBonus) {
    hit += 15;
    reasons.push({ label: 'Isolated target +15%', delta: 15 });
  }
  hit = Math.max(5, Math.min(98, hit));

  let dmgMin = attacker.dmg[0];
  let dmgMax = attacker.dmg[1];
  if (isolatedBonus) {
    dmgMin += 3;
    dmgMax += 3;
    reasons.push({ label: 'Isolated: +3 damage', delta: 0 });
  }
  let armor = 0;
  if (defender.cls === 'vanguard' && hasAdjacentAlly(state, defender)) {
    armor = 2;
    reasons.push({ label: 'Vanguard armor beside ally: -2 damage', delta: 0 });
  }

  return {
    attackerId: attacker.id,
    defenderId: defender.id,
    dist,
    range,
    inRange: dist <= range && dist > 0,
    losClear: los.clear,
    blockedBy: los.blockedBy,
    hit,
    dmgMin: Math.max(1, dmgMin - armor),
    dmgMax: Math.max(1, dmgMax - armor),
    critChance: 10,
    kills: dmgMin - armor >= defender.hp,
    mightKill: dmgMax - armor >= defender.hp,
    reasons,
    defenderInCover: defenderTerrain === 'cover' && !ignoresCover,
  };
}

export function missReason(preview, defender) {
  if (!preview.losClear) return 'Cover blocked the shot';
  if (preview.defenderInCover) return `Cover saved ${defender.name}`;
  const worst = preview.reasons
    .filter((r) => r.delta < 0)
    .sort((a, b) => a.delta - b.delta)[0];
  if (worst && worst.label.startsWith('Long range')) return 'Shot fell short at long range';
  return `${defender.name} slipped aside`;
}

export function expectedDamage(preview) {
  if (!preview.inRange || !preview.losClear) return 0;
  return (preview.hit / 100) * ((preview.dmgMin + preview.dmgMax) / 2);
}
