// Board rendering: terrain you can read at a glance, translucent move
// and attack overlays that never hide the tiles beneath, path preview.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, activeUnit, nowMs } from './state.js';
import { terrainKeyAt } from './terrain.js';
import { tilesInRange } from './grid.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function label(ctx, text, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const TILE_FILL = {
  openA: '#232c47', openB: '#1e2740',
  cover: '#2c3a2e', rift: '#33204f', high: '#4a3a26',
  bridge: '#5a4632', void: '#0a0d1c', objective: '#14424a',
};

function drawTileBase(ctx, state, x, y) {
  const key = terrainKeyAt(state, x, y);
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  let fill = (x + y) % 2 === 0 ? TILE_FILL.openA : TILE_FILL.openB;
  if (TILE_FILL[key]) fill = TILE_FILL[key];
  ctx.fillStyle = fill;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(140,170,255,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const t = nowMs(state) / 1000;

  if (key === 'cover') {
    // Sandbag stack: three rounded bars with a shield glyph.
    ctx.fillStyle = '#5d7a52';
    for (let i = 0; i < 3; i++) {
      roundRect(ctx, px + 8 + (i % 2) * 4, py + TILE - 20 - i * 9, TILE - 20, 8, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#a8d69a';
    ctx.font = '700 17px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▦', px + TILE / 2, py + 15);
  } else if (key === 'rift') {
    const pulse = 0.65 + Math.sin(t * 3 + x + y) * 0.3;
    ctx.strokeStyle = `rgba(199,146,255,${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 14, py + TILE - 12);
    ctx.lineTo(px + 26, py + 30);
    ctx.lineTo(px + 36, py + 38);
    ctx.lineTo(px + TILE - 14, py + 12);
    ctx.stroke();
    ctx.fillStyle = '#e3c8ff';
    ctx.font = '700 19px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◈', px + TILE / 2, py + 16);
  } else if (key === 'high') {
    ctx.fillStyle = '#8a6a3e';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 10);
    ctx.lineTo(px + TILE / 2, py + 18);
    ctx.lineTo(px + TILE - 8, py + TILE - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '700 16px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲', px + TILE / 2, py + 15);
  } else if (key === 'bridge') {
    ctx.fillStyle = '#7a5c3d';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 13, TILE - 8, 9);
    const wear = state.bridgeWear.get(`${x},${y}`) || 0;
    if (wear > 0) {
      ctx.strokeStyle = '#2a1c10';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px + 12, py + 10);
      ctx.lineTo(px + 30, py + 30);
      ctx.lineTo(px + 24, py + 44);
      ctx.lineTo(px + 44, py + TILE - 10);
      ctx.stroke();
      label(ctx, 'CRACKED', px + TILE / 2, py + TILE - 8, 10, '#ffb454', 'center', '800');
    }
  } else if (key === 'void') {
    ctx.fillStyle = 'rgba(120,90,255,0.5)';
    const sx = px + 14 + ((x * 37 + y * 17) % 34);
    const sy = py + 12 + ((x * 13 + y * 29) % 38);
    ctx.fillRect(sx, sy, 3, 3);
    ctx.fillRect(px + TILE - 18, py + TILE - 16, 2, 2);
  } else if (key === 'objective') {
    const pulse = 0.6 + Math.sin(t * 4) * 0.35;
    ctx.strokeStyle = `rgba(64,224,255,${pulse})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#aef3ff';
    ctx.font = '800 20px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◎', px + TILE / 2, py + TILE / 2 + 1);
  }
}

export function drawBoard(ctx, state) {
  // Frame and drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12, 12);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTileBase(ctx, state, x, y);
  }
  drawOverlays(ctx, state);
  ctx.strokeStyle = '#3d5a99';
  ctx.lineWidth = 2.5;
  roundRect(ctx, BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12, 12);
  ctx.stroke();
}

function drawOverlays(ctx, state) {
  const unit = activeUnit(state);
  if (!unit || state.screen !== 'battle') return;
  const mine = unit.side === 'player' && !state.busy;

  // Move range first: light blue fill with a bright rim per tile.
  if (mine && unit.moveLeft > 0) {
    for (const key of state.reachable.keys()) {
      const [x, y] = key.split(',').map(Number);
      const px = BOARD_X + x * TILE;
      const py = BOARD_Y + y * TILE;
      ctx.fillStyle = 'rgba(64,160,255,0.20)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(140,210,255,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  // Attack range over it: translucent red wash, board stays readable.
  if (mine && !unit.acted) {
    for (const tile of tilesInRange(state, unit)) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = 'rgba(255,70,85,0.15)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  // Path preview to the hovered reachable tile.
  if (mine && state.hover) {
    const info = state.reachable.get(`${state.hover.x},${state.hover.y}`);
    if (info && info.path.length > 1) {
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      info.path.forEach((p, i) => {
        const cx = BOARD_X + p.x * TILE + TILE / 2;
        const cy = BOARD_Y + p.y * TILE + TILE / 2;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      const last = info.path[info.path.length - 1];
      label(ctx, `${info.cost} move`, BOARD_X + last.x * TILE + TILE / 2, BOARD_Y + last.y * TILE + 11, 13, '#ffe27a', 'center', '800');
    }
  }
  // Active unit ring.
  const ax = BOARD_X + unit.x * TILE;
  const ay = BOARD_Y + unit.y * TILE;
  const pulse = 0.7 + Math.sin(nowMs(state) / 220) * 0.3;
  ctx.strokeStyle = unit.side === 'player' ? `rgba(255,226,122,${pulse})` : `rgba(255,90,90,${pulse})`;
  ctx.lineWidth = 4;
  roundRect(ctx, ax + 3, ay + 3, TILE - 6, TILE - 6, 9);
  ctx.stroke();
  // Hover ring.
  if (state.hover && mine) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    roundRect(ctx, BOARD_X + state.hover.x * TILE + 5, BOARD_Y + state.hover.y * TILE + 5, TILE - 10, TILE - 10, 8);
    ctx.stroke();
  }
}
