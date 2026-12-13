// Deterministic screenshot scenes. Each ?shot= mode builds a fixed,
// rich mid-game moment through the real state and render code, with
// the seeded RNG and animations settled, so captures are reproducible.

import { pushLog } from './state.js';
import { makeUnit } from './units.js';
import { addFloater, addGhost, showCallout } from './fx.js';
import { snapshotUnit } from './chrono.js';

function place(state, name, x, y, hp = null) {
  const unit = state.units.find((u) => u.name === name);
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  if (hp !== null) unit.hp = hp;
  unit.alive = unit.hp > 0;
  return unit;
}

function makeActive(state, name) {
  const unit = state.units.find((u) => u.name === name);
  const rest = state.units
    .filter((u) => u.alive && u.id !== unit.id)
    .sort((a, b) => b.speed - a.speed)
    .map((u) => u.id);
  state.queue = [unit.id, ...rest];
  state.queueIndex = 0;
  unit.moveLeft = unit.move;
  unit.acted = false;
  return unit;
}

function addTurret(state, x, y) {
  const turret = makeUnit('turret', 'player', x, y, 'Sentry');
  state.units.push(turret);
  return turret;
}

export function setupShot(state, kind, api) {
  state.fixedTime = 42000;
  if (kind === 'cover') {
    api.startMission(3);
    state.banner = null;
    state.log = [];
    state.round = 3;
    state.chrono = 7;
    place(state, 'Mara', 6, 5, 19);
    place(state, 'Ivo', 4, 5, 16); // on high ground, long sight lines
    place(state, 'Petra', 2, 6, 14);
    place(state, 'Jun', 6, 3, 12); // in cover
    place(state, 'Sable', 3, 7, 17);
    addTurret(state, 5, 7);
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const spots = [[8, 3, 9], [9, 5, 12], [7, 2, 13], [10, 6, 7], [8, 6, 11], [6, 1, 12]];
    enemies.forEach((enemy, i) => {
      const [x, y, hp] = spots[i % spots.length];
      enemy.x = x; enemy.y = y; enemy.hp = hp;
    });
    const ivo = makeActive(state, 'Ivo');
    ivo.aimed = false;
    const target = enemies[0];
    state.previewTargetId = target.id;
    state.hover = { x: 3, y: 5 };
    state.lastAllySnapshot = snapshotUnit(state.units.find((u) => u.name === 'Jun'));
    pushLog(state, 'Jun slipped behind cover — Wraith missed (cover -30%)', '#7ee787');
    pushLog(state, 'Sable ended on a rift tile: +2 Chrono (7/10)', '#c792ff');
    pushLog(state, 'Ivo on high ground: +1 range, cover ignored', '#ffd166');
    addFloater(state, 8, 3, '-6', '#ffb454');
    addFloater(state, 6, 3, 'MISS', '#aebedd');
  } else if (kind === 'combat') {
    api.startMission(1);
    state.banner = null;
    state.log = [];
    state.round = 2;
    state.chrono = 5;
    place(state, 'Mara', 6, 3, 21);
    place(state, 'Ivo', 2, 6, 16);
    place(state, 'Petra', 4, 6, 18);
    place(state, 'Jun', 5, 4, 15);
    place(state, 'Sable', 3, 5, 17);
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const spots = [[8, 4, 6], [7, 3, 14], [9, 3, 13], [8, 6, 10]];
    enemies.forEach((enemy, i) => {
      const [x, y, hp] = spots[i % spots.length];
      enemy.x = x; enemy.y = y; enemy.hp = hp;
    });
    makeActive(state, 'Jun');
    state.previewTargetId = enemies[0].id;
    state.hover = { x: 7, y: 4 };
    state.lastAllySnapshot = snapshotUnit(state.units.find((u) => u.name === 'Mara'));
    pushLog(state, 'Void Lancer shot at Mara — MISS: cover blocked the shot', '#ff8f8f');
    pushLog(state, 'Mara Shield Bash: Husk shoved out of cover', '#ffd166');
    pushLog(state, 'Jun to act: badges show hit % over every target', '#7ee787');
    addFloater(state, 6, 3, 'MISS', '#aebedd', true);
    showCallout(state, 6, 3, 'Cover blocked the shot', '#ffd166');
  } else if (kind === 'rewind') {
    api.startMission(6);
    state.banner = null;
    state.log = [];
    state.round = 4;
    state.chrono = 4;
    state.enemyChrono = 2;
    place(state, 'Mara', 4, 5, 18); // rewound back here
    place(state, 'Ivo', 2, 7, 11);
    place(state, 'Petra', 2, 6, 15);
    place(state, 'Jun', 5, 4, 9);
    place(state, 'Sable', 6, 6, 17); // on a rift tile
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const spots = [[9, 3, 26], [8, 4, 22], [10, 2, 8], [10, 6, 12], [7, 1, 13], [7, 7, 9], [8, 2, 14], [8, 6, 5]];
    enemies.forEach((enemy, i) => {
      const [x, y, hp] = spots[i % spots.length];
      enemy.x = x; enemy.y = y; enemy.hp = hp;
    });
    const mara = state.units.find((u) => u.name === 'Mara');
    addGhost(state, mara, { x: 7, y: 5 });
    makeActive(state, 'Sable');
    state.previewTargetId = enemies[1].id;
    state.hover = { x: 6, y: 4 };
    state.lastAllySnapshot = snapshotUnit(state.units.find((u) => u.name === 'Jun'));
    state.rewindsUsed = 1;
    pushLog(state, 'Bulwark slammed Mara into the open for 8', '#ff8f8f');
    pushLog(state, '⟲ REWOUND Mara — HP and action restored (-3 Chrono)', '#c792ff');
    pushLog(state, 'Sable on a rift tile feeds the pool: +2 Chrono', '#c792ff');
    addFloater(state, 4, 5, '⟲ REWOUND', '#e3c8ff', true);
    addFloater(state, 6, 6, '+2 Chrono', '#c792ff');
    showCallout(state, 7, 5, 'Mara was here — timeline undone', '#e3c8ff');
  } else if (kind === 'victory') {
    api.startMission(3);
    state.screen = 'victory';
    state.round = 6;
    state.kills = 6;
    state.rewindsUsed = 2;
    state.resultLines = ['Mara reached level 3!', 'Sable reached level 3!'];
    state.campaign.completed = [1, 2, 3];
    state.campaign.unlocked = 4;
  }
  api.refresh();
}
