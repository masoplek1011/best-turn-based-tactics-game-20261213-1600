// Grid math: distances, line of sight, movement reach and paths.

import { COLS, ROWS, unitAt } from './state.js';
import { isPassable, terrainAt, terrainKeyAt } from './terrain.js';

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Dijkstra over terrain move costs. Other units block their tile; the
// mover's own tile is free. Returns Map "x,y" -> {cost, path}.
export function reachableTiles(state, unit, budget) {
  const startKey = `${unit.x},${unit.y}`;
  const best = new Map([[startKey, { cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curBest = best.get(`${cur.x},${cur.y}`);
    if (!curBest || cur.cost > curBest.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || !isPassable(state, nx, ny)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + terrainAt(state, nx, ny).moveCost;
      if (cost > budget) continue;
      const key = `${nx},${ny}`;
      const known = best.get(key);
      if (!known || cost < known.cost) {
        best.set(key, { cost, path: [...curBest.path, { x: nx, y: ny }] });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  best.delete(startKey);
  return best;
}

// Bresenham line between tile centers. Cover tiles strictly between the
// endpoints block sight unless the attacker stands on high ground.
export function lineOfSight(state, from, to) {
  const fromHigh = terrainKeyAt(state, from.x, from.y) === 'high';
  const points = bresenham(from.x, from.y, to.x, to.y);
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    if (terrainAt(state, p.x, p.y).blocksSight && !fromHigh) {
      return { clear: false, blockedBy: p };
    }
  }
  return { clear: true, blockedBy: null };
}

export function bresenham(x0, y0, x1, y1) {
  const points = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    points.push({ x, y });
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return points;
}

export function effectiveRange(state, unit) {
  const bonus = terrainAt(state, unit.x, unit.y).rangeBonus || 0;
  return unit.range + bonus;
}

export function tilesInRange(state, unit) {
  const range = effectiveRange(state, unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= range && (x !== unit.x || y !== unit.y)) {
        tiles.push({ x, y });
      }
    }
  }
  return tiles;
}
