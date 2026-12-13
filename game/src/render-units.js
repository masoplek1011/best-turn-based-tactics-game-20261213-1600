// Unit rendering: every class is a distinct silhouette drawn in code —
// shield, hood and rifle, backpack rig, twin blades, orbiting rings —
// with HP bars, status marks, and ghost after-images for rewinds.

import { BOARD_X, BOARD_Y, TILE, nowMs } from './state.js';
import { CLASSES } from './units.js';
import { label, roundRect } from './render-board.js';

function body(ctx, cx, cy, s, color, dark, draw) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  draw(color, dark);
  ctx.restore();
}

const SILHOUETTES = {
  vanguard(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d;
      ctx.beginPath(); // horned helm
      ctx.moveTo(-11, -14); ctx.lineTo(-17, -24); ctx.lineTo(-6, -19);
      ctx.moveTo(11, -14); ctx.lineTo(17, -24); ctx.lineTo(6, -19);
      ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -13, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-9, -5, 18, 20); // torso
      ctx.fillStyle = d; // tower shield toward facing
      roundRect(ctx, facing > 0 ? 6 : -20, -12, 14, 30, 4); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 2.5;
      roundRect(ctx, facing > 0 ? 6 : -20, -12, 14, 30, 4); ctx.stroke();
      ctx.fillStyle = '#fff2d9';
      ctx.beginPath(); ctx.arc(facing > 0 ? 13 : -13, 2, 3.5, 0, Math.PI * 2); ctx.fill();
    });
  },
  sniper(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d; // hood
      ctx.beginPath();
      ctx.moveTo(-10, -4); ctx.lineTo(0, -24); ctx.lineTo(11, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -11, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-7, -4, 14, 19);
      ctx.strokeStyle = '#eaffea'; ctx.lineWidth = 3.5; // long rifle
      ctx.beginPath();
      ctx.moveTo(-4 * facing, 2); ctx.lineTo(24 * facing, -6); ctx.stroke();
      ctx.fillStyle = '#eaffea';
      ctx.beginPath(); ctx.arc(24 * facing, -6, 2.6, 0, Math.PI * 2); ctx.fill();
    });
  },
  engineer(ctx, cx, cy, s, color, dark) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d; // backpack rig
      roundRect(ctx, -16, -12, 9, 24, 3); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(-11.5, -16, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(1, -14, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-7, -6, 16, 21);
      ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 4; // wrench
      ctx.beginPath(); ctx.moveTo(9, 4); ctx.lineTo(18, -8); ctx.stroke();
      ctx.beginPath(); ctx.arc(19, -10, 4.5, 0.6, 5.4); ctx.stroke();
    });
  },
  skirmisher(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d; // trailing scarf
      ctx.beginPath();
      ctx.moveTo(-2, -12); ctx.lineTo(-20 * facing, -4); ctx.lineTo(-3, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -15, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); // slim leaning torso
      ctx.moveTo(-6, 15); ctx.lineTo(-3, -8); ctx.lineTo(6, -8); ctx.lineTo(8, 15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffe3f1'; ctx.lineWidth = 3; // twin blades
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(19 * facing, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, 2); ctx.lineTo(-17 * facing, 12); ctx.stroke();
    });
  },
  chronomancer(ctx, cx, cy, s, color, dark) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.strokeStyle = c; ctx.lineWidth = 3; // orbiting rings
      ctx.beginPath(); ctx.ellipse(0, -4, 19, 7, -0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -4, 19, 7, 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = d; // robe
      ctx.beginPath();
      ctx.moveTo(-10, 16); ctx.lineTo(-5, -8); ctx.lineTo(5, -8); ctx.lineTo(10, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -14, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3e8ff'; // hourglass core
      ctx.beginPath();
      ctx.moveTo(-4, -4); ctx.lineTo(4, -4); ctx.lineTo(0, 2); ctx.lineTo(4, 8); ctx.lineTo(-4, 8); ctx.lineTo(0, 2);
      ctx.closePath(); ctx.fill();
    });
  },
  husk(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d; // hunched back
      ctx.beginPath(); ctx.ellipse(-2 * facing, -4, 14, 11, 0.4 * facing, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(9 * facing, -11, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffe1e1'; ctx.lineWidth = 3; // claws
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(12 * facing, 2 + i * 5);
        ctx.lineTo(22 * facing, 6 + i * 6);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(11 * facing, -12, 2, 0, Math.PI * 2); ctx.fill();
    });
  },
  lancer(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d;
      ctx.beginPath(); // pointed helm
      ctx.moveTo(-8, -12); ctx.lineTo(0, -26); ctx.lineTo(8, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -11, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-7, -4, 14, 19);
      ctx.strokeStyle = '#ffe8d9'; ctx.lineWidth = 3.5; // void lance
      ctx.beginPath(); ctx.moveTo(-14 * facing, 12); ctx.lineTo(23 * facing, -14); ctx.stroke();
      ctx.fillStyle = '#ffe8d9';
      ctx.beginPath();
      ctx.moveTo(23 * facing, -14); ctx.lineTo(16 * facing, -13); ctx.lineTo(20 * facing, -7);
      ctx.closePath(); ctx.fill();
    });
  },
  bulwark(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d; // slab shield fills the tile
      roundRect(ctx, -17, -20, 34, 38, 5); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 3;
      roundRect(ctx, -17, -20, 34, 38, 5); ctx.stroke();
      ctx.fillStyle = c;
      ctx.fillRect(-17, -6, 34, 5);
      ctx.beginPath(); ctx.arc(0, -12, 6, 0, Math.PI * 2); ctx.fill(); // helm slit head
      ctx.fillStyle = '#2a0d0f';
      ctx.fillRect(-5, -13, 10, 2.6);
      ctx.fillStyle = '#ffd9d9';
      ctx.beginPath(); ctx.arc(11 * facing, 8, 3, 0, Math.PI * 2); ctx.fill();
    });
  },
  wraith(ctx, cx, cy, s, color, dark) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.fillStyle = d; // tattered cloak
      ctx.beginPath();
      ctx.moveTo(0, -24); ctx.lineTo(13, 14); ctx.lineTo(6, 8); ctx.lineTo(0, 16);
      ctx.lineTo(-6, 8); ctx.lineTo(-13, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -13, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c0a12'; // hollow eyes
      ctx.beginPath(); ctx.arc(-2.8, -13, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2.8, -13, 1.8, 0, Math.PI * 2); ctx.fill();
    });
  },
  riftlord(ctx, cx, cy, s, color, dark) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.strokeStyle = c; ctx.lineWidth = 3.5; // crown of broken rings
      ctx.beginPath(); ctx.arc(0, -18, 13, 0.4, 2.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -18, 13, 3.4, 5.9); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 20, 8, 0.35, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = d;
      ctx.beginPath();
      ctx.moveTo(-11, 17); ctx.lineTo(-6, -10); ctx.lineTo(6, -10); ctx.lineTo(11, 17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -13, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe3ec';
      ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
    });
  },
  turret(ctx, cx, cy, s, color, dark, facing) {
    body(ctx, cx, cy, s, color, dark, (c, d) => {
      ctx.strokeStyle = d; ctx.lineWidth = 4; // tripod
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-11, 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(11, 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 17); ctx.stroke();
      ctx.fillStyle = c;
      roundRect(ctx, -10, -13, 20, 15, 4); ctx.fill();
      ctx.fillStyle = d;
      ctx.fillRect(facing > 0 ? 8 : -20, -9, 12, 5); // barrel
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath(); ctx.arc(0, -6, 3, 0, Math.PI * 2); ctx.fill();
    });
  },
};

export function drawSilhouette(ctx, cls, cx, cy, scale, facing = 1, alpha = 1) {
  const def = CLASSES[cls];
  ctx.save();
  ctx.globalAlpha = alpha;
  (SILHOUETTES[cls] || SILHOUETTES.husk)(ctx, cx, cy, scale, def.color, def.dark, facing);
  ctx.restore();
}

export function drawUnits(ctx, state) {
  // Ghost after-images first, under the living.
  for (const ghost of state.ghosts) {
    const cx = BOARD_X + ghost.x * TILE + TILE / 2;
    const cy = BOARD_Y + ghost.y * TILE + TILE / 2;
    const age = (nowMs(state) - ghost.born) / ghost.life;
    drawSilhouette(ctx, ghost.cls, cx, cy, 1.05, ghost.facing, Math.max(0.18, 0.55 * (1 - age)));
    ctx.strokeStyle = 'rgba(199,146,255,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    roundRect(ctx, BOARD_X + ghost.x * TILE + 4, BOARD_Y + ghost.y * TILE + 4, TILE - 8, TILE - 8, 9);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, '⟲ ghost', cx, BOARD_Y + ghost.y * TILE + 10, 12, '#e3c8ff', 'center', '800');
  }

  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const cx = unit.px || BOARD_X + unit.x * TILE + TILE / 2;
    const cy = unit.py || BOARD_Y + unit.y * TILE + TILE / 2;
    // Side base ring: cyan allies, red enemies.
    ctx.fillStyle = unit.side === 'player' ? 'rgba(64,224,255,0.28)' : 'rgba(255,70,85,0.30)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 21, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = unit.side === 'player' ? '#40e0ff' : '#ff4655';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawSilhouette(ctx, unit.cls, cx, cy - 2, 1.08, unit.facing);
    if (unit.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${unit.flash * 0.75})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    // HP bar with numbers.
    const barW = 46;
    const barX = cx - barW / 2;
    const barY = cy + 24;
    ctx.fillStyle = 'rgba(5,8,18,0.85)';
    roundRect(ctx, barX - 1, barY - 1, barW + 2, 11, 4);
    ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#51e07a' : frac > 0.28 ? '#ffd166' : '#ff5a5a';
    if (frac > 0) {
      roundRect(ctx, barX, barY, barW * frac, 9, 4);
      ctx.fill();
    }
    label(ctx, `${unit.hp}`, cx, barY + 4.5, 10.5, '#ffffff', 'center', '800');
    // Name tag above.
    label(ctx, unit.name, cx, cy - 34, 13, unit.side === 'player' ? '#d8f6ff' : '#ffd9d9', 'center', '800');
    // Status marks.
    const marks = [];
    if (unit.aimed) marks.push('◎AIM');
    if (unit.slowed) marks.push('SLOW');
    if (marks.length) label(ctx, marks.join(' '), cx, cy - 47, 11, '#ffd166', 'center', '800');
  }
}

export function drawFloaters(ctx, state) {
  const t = nowMs(state);
  for (const f of state.floaters) {
    const age = (t - f.born) / f.life;
    const rise = state.shotMode ? 10 : age * 42;
    ctx.save();
    ctx.globalAlpha = state.shotMode ? 1 : Math.max(0, 1 - age * age);
    ctx.font = `900 ${f.big ? 30 : 21}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(5,8,18,0.9)';
    ctx.strokeText(f.text, f.px, f.py - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.px, f.py - rise);
    ctx.restore();
  }
  if (state.callout) {
    const c = state.callout;
    const cx = BOARD_X + c.x * TILE + TILE / 2;
    const cy = BOARD_Y + c.y * TILE - 18;
    ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(c.text).width + 22;
    ctx.fillStyle = 'rgba(10,14,30,0.92)';
    roundRect(ctx, cx - w / 2, cy - 15, w, 30, 8);
    ctx.fill();
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2;
    roundRect(ctx, cx - w / 2, cy - 15, w, 30, 8);
    ctx.stroke();
    label(ctx, c.text, cx, cy + 1, 17, c.color, 'center', '800');
  }
}
