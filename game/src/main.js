// Chrono Rift controller: boots the game, owns the battle flow
// (activations, attacks, abilities, Chrono, AI turns, win/lose),
// and renders every screen. Rules live in the smaller modules.

import {
  BOARD_X, BOARD_Y, TILE, activeUnit, createBattleState, pushLog, tileCenter, unitAt, unitById,
} from './state.js';
import { parseMap, terrainKeyAt, wearBridge, collapseBridgeIfVacated } from './terrain.js';
import { CLASSES, ROSTER, makeUnit, resetUnitIds } from './units.js';
import { missionById } from './missions.js';
import { manhattan, reachableTiles } from './grid.js';
import { missReason, previewShot } from './preview.js';
import {
  REPAIR_AMOUNT, SLAM_BONUS_DAMAGE, abilityButtonsFor, adjacentEmptyTiles, pushDestination, repairTarget,
} from './abilities.js';
import {
  applyFastForward, applyRewind, canRewind, gainChrono, gainEnemyChrono, snapshotUnit,
} from './chrono.js';
import { advanceQueue, beginActivation, buildInitiativeQueue } from './turns.js';
import { planEnemyActivation, planTurretShot } from './ai.js';
import {
  awardMissionXp, completeMission, loadCampaign, saveCampaign,
} from './campaign.js';
import { addFloater, addGhost, addShake, showBanner, showCallout, updateFx, shakeOffset } from './fx.js';
import { isMuted, sfx, toggleMute } from './sound.js';
import { drawBoard } from './render-board.js';
import { drawFloaters, drawUnits } from './render-units.js';
import {
  computeButtons, drawBackground, drawBanner, drawCampaignScreen, drawHelpOverlay,
  drawLegendStrip, drawPauseOverlay, drawPreviewBadges, drawResultScreen, drawSidePanel,
  drawTitleScreen, drawTopBar, nextAllyToFastForward,
} from './render-ui.js';
import { attachInput, buttonAt } from './input.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seedParam = Number(params.get('seed')) || 20261213;

let campaign = loadCampaign(shotMode);
let state = createBattleState(missionById(1), seedParam);
state.campaign = campaign;
state.screen = 'title';
state.resultLines = [];
let mouse = { px: -1, py: -1 };
let animation = null; // {unit, path, seg, t, onDone}
let pendingSnapshot = null;
let missionOver = false;

function resetForMission(missionId) {
  const speed = state.speed;
  const fresh = createBattleState(missionById(missionId), seedParam + missionId * 7919 + campaign.retries * 131);
  Object.assign(state, fresh);
  state.campaign = campaign;
  state.speed = speed;
  state.shotMode = shotMode;
  state.resultLines = [];
  state.abilityMode = null;
  missionOver = false;
  pendingSnapshot = null;
  animation = null;
}

export function startMission(missionId) {
  resetForMission(missionId);
  const mission = state.mission;
  state.tiles = parseMap(mission.map);
  resetUnitIds();
  mission.playerSpawns.forEach(([x, y], i) => {
    const member = ROSTER[i];
    const level = campaign.roster[member.id].level;
    const unit = makeUnit(member.cls, 'player', x, y, member.name, level);
    unit.rosterId = member.id;
    state.units.push(unit);
  });
  for (const [cls, x, y] of mission.enemies) {
    state.units.push(makeUnit(cls, 'enemy', x, y));
  }
  syncPositions();
  // Opening initiative, then the first activation begins.
  buildInitiativeQueue(state);
  state.screen = 'battle';
  pushLog(state, mission.brief, '#ffd166');
  pushLog(state, `Objective: ${mission.objective}`, '#aef3ff');
  showBanner(state, mission.name, mission.objective);
  beginCurrentActivation();
  refresh();
  announce(`${mission.name}. ${mission.objective}`);
}

function syncPositions() {
  for (const unit of state.units) {
    const { px, py } = tileCenter(unit.x, unit.y);
    unit.px = px;
    unit.py = py;
  }
}

function announce(text) {
  statusEl.textContent = text;
}

function refresh() {
  const unit = activeUnit(state);
  if (unit && unit.side === 'player' && unit.moveLeft > 0 && (!unit.acted || unit.cls === 'skirmisher')) {
    state.reachable = reachableTiles(state, unit, unit.moveLeft);
  } else {
    state.reachable = new Map();
  }
  if (state.previewTargetId) {
    const target = unitById(state, state.previewTargetId);
    if (!target || !target.alive) state.previewTargetId = null;
  }
  syncPositions();
}

function currentPreview() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'player' || unit.acted) return null;
  let targetId = state.previewTargetId;
  if (state.hover) {
    const hovered = unitAt(state, state.hover.x, state.hover.y);
    if (hovered && hovered.side === 'enemy') targetId = hovered.id;
  }
  if (!targetId) return null;
  const target = unitById(state, targetId);
  if (!target || !target.alive) return null;
  return previewShot(state, unit, target);
}

function badgePreviews() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'player' || unit.acted || state.busy) return [];
  return state.units
    .filter((u) => u.alive && u.side === 'enemy')
    .map((enemy) => previewShot(state, unit, enemy))
    .filter((p) => p.inRange);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms / state.speed));
}

function tweenMove(unit, path) {
  return new Promise((resolve) => {
    if (!path || path.length < 2) { resolve(); return; }
    animation = { unit, path, seg: 0, t: 0, resolve };
  });
}

function stepAnimation(dtMs) {
  if (!animation) return;
  const { unit, path } = animation;
  animation.t += (dtMs / 190) * state.speed;
  while (animation && animation.t >= 1) {
    animation.t -= 1;
    const from = path[animation.seg];
    animation.seg += 1;
    const to = path[animation.seg];
    unit.x = to.x;
    unit.y = to.y;
    unit.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : unit.facing;
    const wear = wearBridge(state, to.x, to.y);
    if (wear === 'cracked') {
      pushLog(state, `The bridge cracks under ${unit.name} — one more crossing breaks it`, '#ffb454');
      sfx.crack();
    }
    if (collapseBridgeIfVacated(state, from.x, from.y, !!unitAt(state, from.x, from.y))) {
      pushLog(state, 'The bridge collapses into the void!', '#ff8f8f');
      addFloater(state, from.x, from.y, 'COLLAPSED', '#ff8f8f');
      sfx.crack();
    }
    if (animation.seg >= path.length - 1) {
      const done = animation.resolve;
      animation = null;
      syncPositions();
      done();
      return;
    }
  }
  if (animation) {
    const from = path[animation.seg];
    const to = path[animation.seg + 1];
    const a = tileCenter(from.x, from.y);
    const b = tileCenter(to.x, to.y);
    unit.px = a.px + (b.px - a.px) * animation.t;
    unit.py = a.py + (b.py - a.py) * animation.t - Math.sin(animation.t * Math.PI) * 7;
  }
}

async function moveUnitAlong(unit, path) {
  const cost = path.length - 1;
  state.busy = true;
  sfx.move();
  await tweenMove(unit, path);
  unit.moveLeft = Math.max(0, unit.moveLeft - cost);
  state.busy = false;
  refresh();
}

function damageUnit(target, amount, source) {
  target.hp -= amount;
  target.flash = 1;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    target.fellAt = { x: target.x, y: target.y };
    addFloater(state, target.x, target.y, '☠ DOWN', '#ff8f8f', true);
    pushLog(state, `${target.name} is down${source ? ` — ${source}` : ''}`, '#ff8f8f');
    sfx.death();
    if (target.side === 'enemy') state.kills += 1;
  }
}

async function resolveAttack(attacker, defender, opts = {}) {
  const preview = previewShot(state, attacker, defender, opts);
  attacker.acted = true;
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  state.shotsFired += 1;
  sfx.shoot();
  await delay(240);
  const roll = state.rng() * 100;
  if (roll < preview.hit) {
    const crit = state.rng() * 100 < preview.critChance;
    let dmg = preview.dmgMin + Math.floor(state.rng() * (preview.dmgMax - preview.dmgMin + 1));
    if (crit) dmg = Math.round(dmg * 1.5);
    const wasAlive = defender.alive;
    damageUnit(defender, dmg, attacker.name);
    addFloater(state, defender.x, defender.y, crit ? `CRIT -${dmg}` : `-${dmg}`, crit ? '#ffd166' : '#ffb454', crit);
    pushLog(state, `${attacker.name} hit ${defender.name} for ${dmg}${crit ? ' (CRIT)' : ''} [${preview.hit}%]`, '#ffd9a0');
    if (crit || dmg >= 9) addShake(state, crit ? 7 : 4);
    if (crit) sfx.crit(); else sfx.hit();
    if (opts.push && defender.alive) await applyPush(attacker, defender);
    if (opts.slow && defender.alive) {
      defender.slowed = true;
      const at = state.queue.indexOf(defender.id);
      if (at > state.queueIndex) {
        state.queue.splice(at, 1);
        state.queue.push(defender.id);
      }
      pushLog(state, `${defender.name} is slowed to the end of the queue`, '#c792ff');
      addFloater(state, defender.x, defender.y, 'SLOWED', '#c792ff');
    }
    if (attacker.side === 'player') {
      gainChrono(state, 1, `${attacker.name} acted`);
      if (attacker.cls === 'chronomancer') gainChrono(state, 1, 'Time Bolt feeds the pool');
      if (wasAlive && !defender.alive) {
        gainChrono(state, 1, 'a kill tears loose time');
        attacker.xpEarned += 20;
      }
    } else {
      gainEnemyChrono(state, 1);
    }
  } else {
    const reason = missReason(preview, defender);
    addFloater(state, defender.x, defender.y, 'MISS', '#aebedd', true);
    showCallout(state, defender.x, defender.y, reason, '#ffd166');
    pushLog(state, `${attacker.name} missed ${defender.name} [${preview.hit}%] — ${reason}`, '#aebedd');
    sfx.miss();
    if (attacker.side === 'player') gainChrono(state, 1, `${attacker.name} acted`);
    else gainEnemyChrono(state, 1);
  }
  attacker.aimed = false;
  state.previewTargetId = null;
  refresh();
}

async function applyPush(pusher, target) {
  const dest = pushDestination(state, pusher, target);
  if (!dest) {
    damageUnit(target, SLAM_BONUS_DAMAGE, 'slammed into the wall');
    addFloater(state, target.x, target.y, `SLAM -${SLAM_BONUS_DAMAGE}`, '#ffd166');
    pushLog(state, `${target.name} had nowhere to go — slam damage`, '#ffd166');
    sfx.push();
    return;
  }
  const from = { x: target.x, y: target.y };
  target.x = dest.x;
  target.y = dest.y;
  syncPositions();
  wearBridge(state, dest.x, dest.y);
  if (collapseBridgeIfVacated(state, from.x, from.y, false)) {
    pushLog(state, 'The bridge collapses behind the shove!', '#ff8f8f');
  }
  pushLog(state, `${pusher.name} shoved ${target.name} to (${dest.x + 1},${dest.y + 1})`, '#ffd166');
  addFloater(state, dest.x, dest.y, 'SHOVED', '#ffd166');
  sfx.push();
  await delay(180);
}

function beginCurrentActivation() {
  const unit = activeUnit(state);
  if (!unit) return;
  beginActivation(state, unit);
  state.abilityMode = null;
  state.previewTargetId = null;
  if (unit.side === 'player' && unit.cls !== 'turret') {
    pendingSnapshot = snapshotUnit(unit);
    pendingSnapshot.round = state.round;
  }
  refresh();
}

async function endActivation(unit) {
  if (missionOver) return;
  if (terrainKeyAt(state, unit.x, unit.y) === 'rift') {
    if (unit.side === 'player') gainChrono(state, 2, `${unit.name} ended on a rift tile`);
    else gainEnemyChrono(state, 2);
  }
  if (terrainKeyAt(state, unit.x, unit.y) === 'objective' && unit.side === 'player') {
    if (state.objectiveHeldSince < 0) state.objectiveHeldSince = state.round;
    pushLog(state, `${unit.name} holds the objective — survive to the next round to win`, '#aef3ff');
  }
  if (unit.side === 'player' && unit.cls !== 'turret' && pendingSnapshot && pendingSnapshot.unitId === unit.id) {
    state.lastAllySnapshot = pendingSnapshot;
    pendingSnapshot = null;
  }
  if (checkMissionEnd()) return;
  const next = advanceQueue(state);
  if (next === 'done') { checkMissionEnd(); return; }
  if (next === 'round') {
    pushLog(state, `— Round ${state.round} —`, '#8fa5cf');
    const holder = state.units.find(
      (u) => u.alive && u.side === 'player' && terrainKeyAt(state, u.x, u.y) === 'objective',
    );
    if (holder && state.objectiveHeldSince >= 0 && state.objectiveHeldSince < state.round) {
      finishMission(true, `${holder.name} held the objective for a full round`);
      return;
    }
    if (!holder) state.objectiveHeldSince = -1;
    showBanner(state, `ROUND ${state.round}`, '');
  }
  beginCurrentActivation();
  const current = activeUnit(state);
  if (current && (current.side === 'enemy' || current.cls === 'turret')) {
    runAiActivation(current);
  } else if (current) {
    sfx.turn();
    announce(`${current.name} to act. Move ${current.moveLeft}, range ${current.range}.`);
  }
}

async function runAiActivation(unit) {
  state.busy = true;
  refresh();
  await delay(520);
  if (missionOver || !unit.alive) { state.busy = false; return; }
  if (unit.cls === 'turret') {
    const plan = planTurretShot(state, unit);
    if (plan) {
      const target = unitById(state, plan.targetId);
      pushLog(state, `Sentry Turret fires at ${target.name}`, '#9be7ff');
      await resolveAttack(unit, target);
    } else {
      pushLog(state, 'Sentry Turret has no target', '#8fa5cf');
    }
    state.busy = false;
    await delay(220);
    endActivation(unit);
    return;
  }
  const plan = planEnemyActivation(state, unit);
  if (plan.rewindServantId) {
    const servant = unitById(state, plan.rewindServantId);
    state.enemyChrono -= 3;
    servant.alive = true;
    servant.hp = Math.ceil(servant.maxHp / 2);
    servant.x = servant.fellAt.x;
    servant.y = servant.fellAt.y;
    state.queue.push(servant.id);
    syncPositions();
    addGhost(state, servant, servant.fellAt);
    addFloater(state, servant.x, servant.y, '⟲ REWOUND', '#ff8f8f', true);
    showBanner(state, 'THE RIFTLORD REWINDS', `${servant.name} returns at ${servant.hp} HP`);
    pushLog(state, `⟲ The Riftlord spent 3 enemy Chrono — ${servant.name} is back`, '#ff8f8f');
    sfx.rewind();
    unit.acted = true;
    state.busy = false;
    await delay(700);
    endActivation(unit);
    return;
  }
  if (plan.path && plan.path.length > 1) {
    sfx.move();
    await tweenMove(unit, plan.path);
    unit.moveLeft = Math.max(0, unit.moveLeft - (plan.path.length - 1));
    refresh();
    await delay(160);
  }
  if (plan.targetId && unit.alive) {
    const target = unitById(state, plan.targetId);
    if (target && target.alive) {
      const opts = {};
      if (unit.cls === 'bulwark') opts.push = true;
      if (unit.cls === 'riftlord') opts.slow = true;
      await resolveAttack(unit, target, opts);
    }
  } else if (unit.alive) {
    pushLog(state, `${unit.name} advances`, '#aebedd');
  }
  // Wraiths slip away after striking.
  if (unit.cls === 'wraith' && unit.alive && unit.moveLeft > 0 && !missionOver) {
    const reach = reachableTiles(state, unit, unit.moveLeft);
    let bestTile = null;
    let bestScore = -Infinity;
    for (const [key, info] of reach) {
      const [x, y] = key.split(',').map(Number);
      const nearestFoe = Math.min(...state.units.filter((u) => u.alive && u.side === 'player')
        .map((u) => Math.abs(u.x - x) + Math.abs(u.y - y)));
      const coverBonus = terrainKeyAt(state, x, y) === 'cover' ? 2 : 0;
      if (nearestFoe + coverBonus > bestScore) { bestScore = nearestFoe + coverBonus; bestTile = info; }
    }
    if (bestTile && bestTile.path.length > 1) {
      await tweenMove(unit, bestTile.path);
      unit.moveLeft = 0;
      refresh();
    }
  }
  state.busy = false;
  await delay(260);
  if (!missionOver) endActivation(unit);
}

function checkMissionEnd() {
  if (missionOver) return true;
  const enemiesAlive = state.units.some((u) => u.alive && u.side === 'enemy');
  const playersAlive = state.units.some((u) => u.alive && u.side === 'player' && u.cls !== 'turret');
  if (!enemiesAlive) { finishMission(true, 'All enemies defeated'); return true; }
  if (!playersAlive) { finishMission(false, 'The squad has fallen'); return true; }
  return false;
}

function finishMission(victory, why) {
  if (missionOver) return;
  missionOver = true;
  state.busy = false;
  const gains = {};
  for (const member of ROSTER) {
    const unit = state.units.find((u) => u.rosterId === member.id);
    gains[member.id] = (unit ? unit.xpEarned : 0) + (victory ? (unit && unit.alive ? 50 : 25) : 10);
  }
  state.resultLines = awardMissionXp(campaign, gains);
  if (victory) completeMission(campaign, state.mission.id);
  else campaign.retries += 1;
  saveCampaign(campaign, shotMode);
  pushLog(state, why, victory ? '#7ee787' : '#ff8f8f');
  if (victory) sfx.win(); else sfx.lose();
  setTimeout(() => {
    state.screen = victory ? 'victory' : 'defeat';
    announce(victory ? 'Victory!' : 'Defeat.');
  }, shotMode ? 0 : 900);
  showBanner(state, victory ? '✦ VICTORY ✦' : '✕ DEFEAT', why);
}

// ---- Player actions -------------------------------------------------

async function playerAttack(target, opts = {}) {
  const unit = activeUnit(state);
  if (!unit || unit.acted || state.busy) return;
  state.busy = true;
  await resolveAttack(unit, target, opts);
  state.busy = false;
  if (checkMissionEnd()) return;
  if (unit.cls === 'skirmisher' && unit.moveLeft > 0) {
    pushLog(state, 'Jun may move again — Slipstream footwork', '#f778ba');
    refresh();
  } else {
    await delay(300);
    endActivation(unit);
  }
}

async function playerMove(tile) {
  const unit = activeUnit(state);
  const info = state.reachable.get(`${tile.x},${tile.y}`);
  if (!unit || !info) return;
  state.previewTargetId = null;
  await moveUnitAlong(unit, info.path);
  pushLog(state, `${unit.name} moved to (${tile.x + 1},${tile.y + 1}) — ${unit.moveLeft} move left`, '#aebedd');
  if (unit.acted && unit.moveLeft <= 0) {
    await delay(240);
    endActivation(unit);
  }
}

function useAbility(abilityId) {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'player' || unit.acted || state.busy) return;
  if (abilityId === 'aim') {
    unit.aimed = true;
    pushLog(state, `${unit.name} takes aim — cover ignored, +15% hit. Pick a target.`, '#7ee787');
    sfx.select();
    refresh();
  } else if (abilityId === 'dash') {
    if (unit.dashed) { pushLog(state, 'Slipstream already used this turn', '#aebedd'); return; }
    unit.dashed = true;
    unit.moveLeft += 3;
    pushLog(state, `${unit.name} Slipstream: +3 movement (${unit.moveLeft} total)`, '#f778ba');
    sfx.chrono();
    refresh();
  } else if (abilityId === 'repair') {
    const target = repairTarget(state, unit);
    if (!target) { pushLog(state, 'No wounded ally beside Petra to repair', '#aebedd'); return; }
    const healed = Math.min(REPAIR_AMOUNT, target.maxHp - target.hp);
    target.hp += healed;
    unit.acted = true;
    addFloater(state, target.x, target.y, `+${healed} HP`, '#7ee787', true);
    pushLog(state, `${unit.name} repaired ${target.name} for ${healed} HP`, '#7ee787');
    gainChrono(state, 1, `${unit.name} acted`);
    sfx.repair();
    refresh();
    setTimeout(() => { if (!missionOver) endActivation(unit); }, 450 / state.speed);
  } else if (abilityId === 'bash' || abilityId === 'bolt' || abilityId === 'turret') {
    state.abilityMode = abilityId;
    const hints = {
      bash: 'Shield Bash: click an adjacent enemy',
      bolt: 'Time Bolt: click an enemy in range',
      turret: 'Deploy Turret: click an adjacent empty tile',
    };
    pushLog(state, hints[abilityId], '#ffd166');
    sfx.select();
  }
}

async function abilityTargetClick(tile) {
  const unit = activeUnit(state);
  const mode = state.abilityMode;
  state.abilityMode = null;
  if (!unit || !mode) return false;
  if (mode === 'turret') {
    const spots = adjacentEmptyTiles(state, unit);
    if (!spots.some((s) => s.x === tile.x && s.y === tile.y)) {
      pushLog(state, 'Turret needs an adjacent empty tile', '#aebedd');
      return true;
    }
    const turret = makeUnit('turret', 'player', tile.x, tile.y, 'Sentry');
    state.units.push(turret);
    state.queue.splice(state.queueIndex + 1, 0, turret.id);
    unit.acted = true;
    syncPositions();
    addFloater(state, tile.x, tile.y, 'TURRET ONLINE', '#9be7ff');
    pushLog(state, `${unit.name} deployed a Sentry Turret — it acts next`, '#9be7ff');
    gainChrono(state, 1, `${unit.name} acted`);
    sfx.deploy();
    refresh();
    setTimeout(() => { if (!missionOver) endActivation(unit); }, 450 / state.speed);
    return true;
  }
  const target = unitAt(state, tile.x, tile.y);
  if (!target || target.side !== 'enemy') {
    pushLog(state, 'That ability needs an enemy target', '#aebedd');
    return true;
  }
  if (mode === 'bash') {
    if (manhattan(unit, target) !== 1) {
      pushLog(state, 'Shield Bash needs an adjacent enemy', '#aebedd');
      return true;
    }
    await playerAttack(target, { push: true });
    return true;
  }
  if (mode === 'bolt') {
    const preview = previewShot(state, unit, target);
    if (!preview.inRange || !preview.losClear) {
      pushLog(state, 'Time Bolt cannot reach that target', '#aebedd');
      return true;
    }
    await playerAttack(target, { slow: true });
    return true;
  }
  return false;
}

function useRewind() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'player' || state.busy) return;
  const check = canRewind(state);
  if (!check.ok) {
    pushLog(state, `Cannot rewind: ${check.why}`, '#aebedd');
    return;
  }
  const result = applyRewind(state);
  if (!result) return;
  addGhost(state, result.unit, result.from);
  addFloater(state, result.unit.x, result.unit.y, '⟲ REWOUND', '#e3c8ff', true);
  showCallout(state, result.from.x, result.from.y, `${result.unit.name} was here — undone`, '#e3c8ff');
  syncPositions();
  sfx.rewind();
  refresh();
}

function useFastForward() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'player' || state.busy) return;
  const target = nextAllyToFastForward(state);
  if (!target) { pushLog(state, 'No waiting ally to fast-forward', '#aebedd'); return; }
  const result = applyFastForward(state, target.id);
  if (!result.ok) pushLog(state, `Cannot fast-forward: ${result.why}`, '#aebedd');
  else {
    addFloater(state, target.x, target.y, '⏩ NEXT', '#e3c8ff');
    sfx.chrono();
  }
  refresh();
}

function handleButton(id) {
  if (id === 'play') startMission(Math.min(campaign.unlocked, 6));
  else if (id === 'campaign' || id === 'to-campaign') state.screen = 'campaign';
  else if (id === 'back-title' || id === 'to-title') state.screen = 'title';
  else if (id === 'help') state.showHelp = !state.showHelp;
  else if (id.startsWith('mission:')) startMission(Number(id.split(':')[1]));
  else if (id === 'next-mission') startMission(state.mission.id + 1);
  else if (id === 'retry') startMission(state.mission.id);
  else if (id === 'pause') state.paused = !state.paused;
  else if (id === 'speed') {
    state.speed = state.speed === 1 ? 2 : 1;
    pushLog(state, `Animation speed ${state.speed}×`, '#8fa5cf');
  } else if (id === 'end-turn') {
    const unit = activeUnit(state);
    if (unit && unit.side === 'player' && !state.busy) endActivation(unit);
  } else if (id === 'rewind') useRewind();
  else if (id === 'fast-forward') useFastForward();
  else if (id === 'attack') {
    const target = unitById(state, state.previewTargetId);
    if (target) playerAttack(target);
  } else if (id.startsWith('ability:')) useAbility(id.split(':')[1]);
}

async function handleTileClick(tile) {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'player' || state.busy || state.paused) return;
  if (state.abilityMode) {
    await abilityTargetClick(tile);
    return;
  }
  const clicked = unitAt(state, tile.x, tile.y);
  if (clicked && clicked.side === 'enemy' && !unit.acted) {
    if (state.previewTargetId === clicked.id) {
      const preview = previewShot(state, unit, clicked);
      if (preview.inRange && preview.losClear) await playerAttack(clicked);
      else pushLog(state, preview.losClear ? 'Out of range — move closer or pick another target' : 'Cover blocks that shot', '#ff8f8f');
    } else {
      state.previewTargetId = clicked.id;
      sfx.select();
      refresh();
    }
    return;
  }
  if (clicked && clicked.side === 'player' && clicked.id !== unit.id) {
    pushLog(state, `${clicked.name} acts later in the queue — Fast-forward (2 Chrono) pulls them up`, '#c9d6f2');
    return;
  }
  if (state.reachable.has(`${tile.x},${tile.y}`)) {
    await playerMove(tile);
  }
}

attachInput(canvas, {
  onHover(px, py, tile) {
    mouse = { px, py };
    state.hover = tile;
  },
  onClick(px, py, tile) {
    if (state.showHelp) { state.showHelp = false; return; }
    const button = buttonAt(computeButtons(state), px, py);
    if (button) {
      if (!button.disabled) handleButton(button.id);
      return;
    }
    if (state.screen === 'battle' && tile) handleTileClick(tile);
  },
  onKey(action) {
    if (action === 'help') { state.showHelp = !state.showHelp; return; }
    if (state.showHelp) { state.showHelp = false; return; }
    if (action === 'pause') {
      if (state.screen === 'battle') state.paused = !state.paused;
      return;
    }
    if (action === 'mute') {
      const muted = toggleMute();
      pushLog(state, muted ? 'Sound muted (M)' : 'Sound on (M)', '#8fa5cf');
      return;
    }
    if (state.screen !== 'battle' || state.paused) return;
    if (action === 'end-turn') handleButton('end-turn');
    else if (action === 'rewind') useRewind();
    else if (action === 'fast-forward') useFastForward();
    else if (action === 'ability-0' || action === 'ability-1') {
      const unit = activeUnit(state);
      if (unit) {
        const list = abilityButtonsFor(unit);
        const pick = list[action === 'ability-0' ? 0 : 1];
        if (pick) useAbility(pick.id);
      }
    } else if (action === 'cycle-preview') {
      const unit = activeUnit(state);
      if (!unit || unit.side !== 'player') return;
      const foes = state.units.filter((u) => u.alive && u.side === 'enemy');
      const at = foes.findIndex((u) => u.id === state.previewTargetId);
      state.previewTargetId = foes[(at + 1) % foes.length]?.id || null;
      refresh();
    }
  },
});

// ---- Rendering ------------------------------------------------------

function render() {
  const hoverButton = buttonAt(computeButtons(state), mouse.px, mouse.py);
  const hoverId = hoverButton ? hoverButton.id : null;
  if (state.screen === 'title') {
    drawTitleScreen(ctx, state, hoverId);
  } else if (state.screen === 'campaign') {
    drawCampaignScreen(ctx, state, hoverId);
  } else if (state.screen === 'victory' || state.screen === 'defeat') {
    drawResultScreen(ctx, state, hoverId);
  } else {
    drawBackground(ctx, state);
    const { dx, dy } = shakeOffset(state);
    ctx.save();
    ctx.translate(dx, dy);
    drawBoard(ctx, state);
    drawUnits(ctx, state);
    drawPreviewBadges(ctx, state, badgePreviews());
    drawFloaters(ctx, state);
    ctx.restore();
    drawTopBar(ctx, state);
    drawSidePanel(ctx, state, currentPreview());
    drawLegendStrip(ctx, state);
    for (const button of computeButtons(state)) {
      // Reuse the UI module's button painter through a tiny local copy
      // of its geometry: buttons carry their own rect and labels.
      drawHudButton(button, hoverId);
    }
    drawBanner(ctx, state);
    if (state.paused) drawPauseOverlay(ctx, state);
  }
  if (state.showHelp) drawHelpOverlay(ctx, state);
}

function drawHudButton(button, hoverId) {
  const hovered = hoverId === button.id && !button.disabled;
  ctx.fillStyle = button.disabled ? '#1a2138' : button.accent;
  if (hovered) ctx.globalAlpha = 0.82;
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.w, button.h, 10);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = button.disabled ? '#2c3757' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.w, button.h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const color = button.disabled ? '#6b7aa3' : '#eaf2ff';
  ctx.fillStyle = color;
  if (button.sub) {
    ctx.font = `800 ${button.w > 300 ? 19 : 16.5}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(button.text, button.x + button.w / 2, button.y + button.h / 2 - 10);
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = button.disabled ? '#55648c' : '#c9d6f2';
    ctx.fillText(button.sub, button.x + button.w / 2, button.y + button.h / 2 + 13);
  } else {
    ctx.font = `800 ${button.h > 50 ? 21 : 16}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(button.text, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  if (!state.paused) {
    stepAnimation(dt);
    updateFx(state);
  }
  render();
  requestAnimationFrame(frame);
}

// ---- Boot -----------------------------------------------------------

if (shotMode) {
  setupShot(state, shotMode, { startMission, refresh });
  state.shotMode = shotMode;
  state.fixedTime = 42000;
  refresh();
} else {
  // Pre-build mission 1 behind the title so state is always coherent.
  const keepScreen = 'title';
  startMission(1);
  state.screen = keepScreen;
  state.banner = null;
}
requestAnimationFrame(frame);

// A small handle for automated playtests and curious players.
window.__chronoRift = {
  get state() { return state; },
  get campaign() { return campaign; },
  startMission,
  clickTile: (x, y) => handleTileClick({ x, y }),
  pressButton: (id) => handleButton(id),
  useRewind,
  useFastForward,
  activeUnit: () => activeUnit(state),
  preview: () => currentPreview(),
  muted: () => isMuted(),
};
