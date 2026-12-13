// Shared constants, the seeded RNG, and the battle state factory.
// Everything random in Chrono Rift flows through mulberry32 so a seed
// always replays the same battle, shot for shot.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 12;
export const ROWS = 9;
export const TILE = 62;
export const BOARD_X = 18;
export const BOARD_Y = 96;
export const PANEL_X = 782;
export const PANEL_W = 480;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function createBattleState(mission, seed) {
  return {
    screen: 'battle', // title | campaign | battle | victory | defeat
    mission,
    seed,
    rng: mulberry32(seed),
    tiles: [], // terrain keys, [y][x]
    bridgeWear: new Map(), // "x,y" -> crossings so far
    units: [],
    queue: [], // unit ids in initiative order for this round
    queueIndex: 0,
    round: 1,
    chrono: 3,
    chronoMax: 10,
    enemyChrono: 0,
    hover: null, // {x,y} tile under the mouse
    previewTargetId: null, // enemy pinned for the damage preview
    reachable: new Map(), // "x,y" -> {cost, path:[{x,y}]}
    log: [],
    floaters: [],
    ghosts: [],
    shake: 0,
    banner: null, // {text, sub, until}
    callout: null, // {text, x, y, color, until}
    lastAllySnapshot: null, // for Chrono rewind
    objectiveHeldSince: -1,
    busy: false, // an animation or AI activation is resolving
    speed: 1,
    paused: false,
    showHelp: false,
    shotMode: null,
    fixedTime: null, // screenshots freeze pulses at one instant
    kills: 0,
    shotsFired: 0,
    rewindsUsed: 0,
    startedAtRound: 1,
  };
}

export function activeUnit(state) {
  const id = state.queue[state.queueIndex];
  return state.units.find((u) => u.id === id && u.alive) || null;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function pushLog(state, text, color = '#c9d6f2') {
  state.log.push({ text, color });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function nowMs(state) {
  return state.fixedTime !== null ? state.fixedTime : performance.now();
}
