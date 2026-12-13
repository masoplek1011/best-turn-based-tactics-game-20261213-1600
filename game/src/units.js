// Unit classes: five player classes with distinct silhouettes and jobs,
// four enemy kinds, the Riftlord, and the Engineer's turret.

export const CLASSES = {
  vanguard: {
    name: 'Vanguard',
    role: 'Front line · push',
    hp: 26, move: 4, range: 1, dmg: [6, 9], speed: 6,
    color: '#ffb454', dark: '#8a5420',
    ability: 'Shield Bash',
    abilityBlurb: 'Hit an adjacent enemy and shove it 1 tile. Armor: -2 damage taken while beside an ally.',
    silhouette: 'broad shield and horned helm',
  },
  sniper: {
    name: 'Sniper',
    role: 'Long range · finisher',
    hp: 16, move: 3, range: 7, dmg: [7, 11], speed: 5,
    color: '#7ee787', dark: '#2f6b3c',
    ability: 'Aimed Shot',
    abilityBlurb: 'Next shot ignores cover and gains +15% hit. Bonus +3 damage vs an isolated target.',
    silhouette: 'long rifle and hood',
  },
  engineer: {
    name: 'Engineer',
    role: 'Turret · repair',
    hp: 18, move: 4, range: 4, dmg: [4, 6], speed: 5,
    color: '#58c7f3', dark: '#256a86',
    ability: 'Deploy Turret',
    abilityBlurb: 'Place a turret that shoots on its own turn. Or repair an ally for 8 HP.',
    silhouette: 'backpack rig and wrench',
  },
  skirmisher: {
    name: 'Skirmisher',
    role: 'Move · strike · move',
    hp: 19, move: 6, range: 3, dmg: [5, 8], speed: 9,
    color: '#f778ba', dark: '#8a3a63',
    ability: 'Slipstream',
    abilityBlurb: 'May move again after attacking. Slipstream grants +3 movement this turn.',
    silhouette: 'twin blades and scarf',
  },
  chronomancer: {
    name: 'Chronomancer',
    role: 'Chrono engine',
    hp: 17, move: 4, range: 5, dmg: [5, 8], speed: 7,
    color: '#c792ff', dark: '#5f3d99',
    ability: 'Time Bolt',
    abilityBlurb: 'Damage an enemy and slow it to the end of the queue. Every hit feeds +1 extra Chrono.',
    silhouette: 'orbiting rings and hourglass staff',
  },
  husk: {
    name: 'Rift Husk',
    role: 'Melee rusher',
    hp: 14, move: 5, range: 1, dmg: [4, 7], speed: 6,
    color: '#ff6b6b', dark: '#7d2a2a',
    ability: 'Rend',
    abilityBlurb: 'Runs straight at the nearest ally.',
    silhouette: ' hunched claws',
  },
  lancer: {
    name: 'Void Lancer',
    role: 'Ranged',
    hp: 13, move: 3, range: 5, dmg: [4, 7], speed: 5,
    color: '#ff8f5a', dark: '#7d4326',
    ability: 'Piercing Bolt',
    abilityBlurb: 'Keeps its distance and shoots from cover.',
    silhouette: 'long void lance',
  },
  bulwark: {
    name: 'Bulwark',
    role: 'Armored pusher',
    hp: 30, move: 3, range: 1, dmg: [5, 8], speed: 3,
    color: '#e5484d', dark: '#6e2126',
    ability: 'Slam',
    abilityBlurb: 'Shoves allies out of cover and off rifts.',
    silhouette: 'tower shield slab',
  },
  wraith: {
    name: 'Wraith',
    role: 'Fast flanker',
    hp: 12, move: 7, range: 2, dmg: [4, 6], speed: 10,
    color: '#ff5a8a', dark: '#7d2a47',
    ability: 'Phase Strike',
    abilityBlurb: 'Moves, strikes, and slips away. Hunts wounded allies.',
    silhouette: 'tattered cloak',
  },
  riftlord: {
    name: 'The Riftlord',
    role: 'Enemy Chronomancer',
    hp: 34, move: 4, range: 6, dmg: [6, 10], speed: 8,
    color: '#ff3860', dark: '#6e1230',
    ability: 'Unmake',
    abilityBlurb: 'Spends enemy Chrono to rewind its own fallen servants.',
    silhouette: 'crown of broken rings',
  },
  turret: {
    name: 'Sentry Turret',
    role: 'Deployed gun',
    hp: 12, move: 0, range: 5, dmg: [3, 6], speed: 4,
    color: '#9be7ff', dark: '#3a6a7d',
    ability: 'Overwatch',
    abilityBlurb: 'Automatically shoots the weakest enemy in range.',
    silhouette: 'tripod gun',
  },
};

export const ROSTER = [
  { id: 'mara', name: 'Mara', cls: 'vanguard' },
  { id: 'ivo', name: 'Ivo', cls: 'sniper' },
  { id: 'petra', name: 'Petra', cls: 'engineer' },
  { id: 'jun', name: 'Jun', cls: 'skirmisher' },
  { id: 'sable', name: 'Sable', cls: 'chronomancer' },
];

let nextUnitId = 1;

export function makeUnit(cls, side, x, y, name, level = 1) {
  const def = CLASSES[cls];
  const bonusHp = side === 'player' ? (level - 1) * 3 : 0;
  const bonusDmg = side === 'player' ? Math.floor((level - 1) / 2) : 0;
  return {
    id: nextUnitId++,
    cls,
    side, // 'player' | 'enemy'
    name: name || def.name,
    x, y,
    px: 0, py: 0, // render position, set by the renderer
    hp: def.hp + bonusHp,
    maxHp: def.hp + bonusHp,
    move: def.move,
    range: def.range,
    dmg: [def.dmg[0] + bonusDmg, def.dmg[1] + bonusDmg],
    speed: def.speed,
    level,
    alive: true,
    moveLeft: 0,
    acted: false,
    aimed: false, // sniper Aimed Shot armed
    slowed: false,
    facing: side === 'player' ? 1 : -1,
    flash: 0, // hit-flash timer
    xpEarned: 0,
  };
}

export function resetUnitIds() {
  nextUnitId = 1;
}

export function isIsolated(state, unit) {
  return !state.units.some(
    (other) =>
      other.alive &&
      other.id !== unit.id &&
      other.side === unit.side &&
      Math.abs(other.x - unit.x) + Math.abs(other.y - unit.y) <= 2,
  );
}

export function hasAdjacentAlly(state, unit) {
  return state.units.some(
    (other) =>
      other.alive &&
      other.id !== unit.id &&
      other.side === unit.side &&
      Math.abs(other.x - unit.x) + Math.abs(other.y - unit.y) === 1,
  );
}
