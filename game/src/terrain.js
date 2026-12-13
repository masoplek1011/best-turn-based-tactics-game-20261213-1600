// The five terrain types and what each one does to a plan.
// Map legend characters: . open  C cover  R rift  H high ground
// B collapsing bridge  V void  O objective (counts as open + goal)

export const TERRAIN = {
  open: {
    name: 'Open ground',
    glyph: '',
    blurb: 'No effect. Fast, exposed.',
    passable: true,
    moveCost: 1,
  },
  cover: {
    name: 'Cover',
    glyph: '▦',
    blurb: 'Standing in cover: attackers suffer -30% hit. Cover tiles also block line of sight through them.',
    passable: true,
    moveCost: 1,
    hitPenalty: 30,
    blocksSight: true,
  },
  rift: {
    name: 'Rift tile',
    glyph: '◈',
    blurb: 'End an activation on a rift to gain +2 Chrono.',
    passable: true,
    moveCost: 1,
    chronoOnEnd: 2,
  },
  high: {
    name: 'High ground',
    glyph: '▲',
    blurb: '+1 weapon range, +10% hit, and shots ignore cover.',
    passable: true,
    moveCost: 2,
    rangeBonus: 1,
    hitBonus: 10,
    ignoresCover: true,
  },
  bridge: {
    name: 'Collapsing bridge',
    glyph: '═',
    blurb: 'Cracks underfoot. Breaks into void after 2 crossings.',
    passable: true,
    moveCost: 1,
    breaksAfter: 2,
  },
  void: {
    name: 'Void',
    glyph: '',
    blurb: 'Impassable. The rift ate the floor.',
    passable: false,
    moveCost: Infinity,
  },
  objective: {
    name: 'Objective',
    glyph: '◎',
    blurb: 'Hold this tile for one full round to win the mission.',
    passable: true,
    moveCost: 1,
  },
};

const CHAR_TO_TERRAIN = {
  '.': 'open',
  C: 'cover',
  R: 'rift',
  H: 'high',
  B: 'bridge',
  V: 'void',
  O: 'objective',
};

export function parseMap(rows) {
  return rows.map((row) =>
    [...row].map((ch) => CHAR_TO_TERRAIN[ch] || 'open'),
  );
}

export function terrainAt(state, x, y) {
  if (y < 0 || y >= state.tiles.length) return TERRAIN.void;
  const key = state.tiles[y][x];
  return TERRAIN[key] || TERRAIN.void;
}

export function terrainKeyAt(state, x, y) {
  if (y < 0 || y >= state.tiles.length) return 'void';
  return state.tiles[y][x] || 'void';
}

export function isPassable(state, x, y) {
  return terrainAt(state, x, y).passable;
}

// Crossing a bridge wears it; the second crossing leaves it ready to
// collapse the moment it is vacated. Returns 'cracked' | 'broke' | null.
export function wearBridge(state, x, y) {
  if (terrainKeyAt(state, x, y) !== 'bridge') return null;
  const key = `${x},${y}`;
  const wear = (state.bridgeWear.get(key) || 0) + 1;
  state.bridgeWear.set(key, wear);
  return wear >= TERRAIN.bridge.breaksAfter ? 'broke' : 'cracked';
}

export function collapseBridgeIfVacated(state, x, y, occupied) {
  if (terrainKeyAt(state, x, y) !== 'bridge') return false;
  const wear = state.bridgeWear.get(`${x},${y}`) || 0;
  if (wear >= TERRAIN.bridge.breaksAfter && !occupied) {
    state.tiles[y][x] = 'void';
    return true;
  }
  return false;
}
