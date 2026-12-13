// HUD and screens: initiative queue, Chrono meter, unit card, damage
// preview with reasons, combat log, terrain legend, title, campaign
// map, victory roster, how-to-play and pause. Buttons are computed in
// one place so drawing and clicking can never disagree.

import { PANEL_W, PANEL_X, VIEW_H, VIEW_W, activeUnit, nowMs, unitById } from './state.js';
import { CLASSES, ROSTER } from './units.js';
import { MISSIONS } from './missions.js';
import { TERRAIN, terrainKeyAt } from './terrain.js';
import { abilityButtonsFor } from './abilities.js';
import { FAST_FORWARD_COST, REWIND_COST, canRewind } from './chrono.js';
import { queuePreview } from './turns.js';
import { label, roundRect } from './render-board.js';
import { drawSilhouette } from './render-units.js';

export function computeButtons(state) {
  const buttons = [];
  const add = (id, x, y, w, h, text, sub = '', opts = {}) =>
    buttons.push({ id, x, y, w, h, text, sub, disabled: !!opts.disabled, accent: opts.accent || '#2b3f6e', textColor: opts.textColor || '#eaf2ff' });

  if (state.screen === 'title') {
    add('play', 490, 430, 300, 58, '▶  PLAY CAMPAIGN', '', { accent: '#14666e' });
    add('campaign', 490, 502, 300, 50, 'MISSION SELECT', '', {});
    add('help', 490, 564, 300, 50, 'HOW TO PLAY', '', {});
    return buttons;
  }
  if (state.screen === 'campaign') {
    MISSIONS.forEach((m, i) => {
      const x = 110 + i * 182;
      const locked = m.id > state.campaign.unlocked;
      add(`mission:${m.id}`, x, 250, 160, 190, locked ? '🔒 LOCKED' : `MISSION ${m.id}`, m.short, { disabled: locked, accent: locked ? '#232a42' : '#1d4a5e' });
    });
    add('back-title', 40, 640, 180, 48, '← TITLE', '', {});
    return buttons;
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    if (state.screen === 'victory' && state.mission.id < 6) {
      add('next-mission', 470, 618, 340, 56, `▶  NEXT: MISSION ${state.mission.id + 1}`, '', { accent: '#14666e' });
    }
    if (state.screen === 'defeat') add('retry', 470, 618, 340, 56, '↻  RETRY MISSION', '', { accent: '#6e2a2a' });
    add('to-campaign', 90, 618, 260, 56, 'MISSION SELECT', '', {});
    add('to-title', 930, 618, 260, 56, 'TITLE', '', {});
    return buttons;
  }
  if (state.screen !== 'battle') return buttons;

  add('pause', 1136, 12, 62, 34, state.paused ? '▶' : '❚❚', '', {});
  add('speed', 1206, 12, 62, 34, `${state.speed}×`, '', {});
  add('help', 1066, 12, 62, 34, '? HELP', '', {});

  const unit = activeUnit(state);
  const mine = unit && unit.side === 'player' && !state.busy && !state.paused;
  if (mine && !unit.acted) {
    const abilities = abilityButtonsFor(unit);
    abilities.forEach((ability, i) => {
      const w = abilities.length > 1 ? 228 : 464;
      add(`ability:${ability.id}`, PANEL_X + 8 + i * (w + 8), 398, w, 46, ability.label, ability.hint, { accent: '#4a2a6e' });
    });
  }
  if (state.previewTargetId && mine && !unit.acted) {
    add('attack', PANEL_X + 8, 450, 464, 46, '⚔  ATTACK — confirm shot', 'or click the enemy again', { accent: '#8a2432' });
  }
  const rewind = canRewind(state);
  add('rewind', PANEL_X + 8, 502, 228, 48, `⟲ REWIND · ${REWIND_COST} Chrono`,
    rewind.ok ? `undo ${state.lastAllySnapshot.name}'s activation` : rewind.why,
    { disabled: !mine || !rewind.ok, accent: '#5f3d99' });
  const ffTarget = nextAllyToFastForward(state);
  add('fast-forward', PANEL_X + 244, 502, 228, 48, `⏩ FAST-FWD · ${FAST_FORWARD_COST} Chrono`,
    ffTarget ? `${ffTarget.name} acts next` : 'no ally waiting',
    { disabled: !mine || !ffTarget || state.chrono < FAST_FORWARD_COST, accent: '#5f3d99' });
  add('end-turn', PANEL_X + 8, 556, 464, 52, 'END TURN  ⏎', unit && unit.side === 'enemy' ? 'enemy is acting…' : 'Space', {
    disabled: !mine, accent: '#14666e',
  });
  return buttons;
}

export function nextAllyToFastForward(state) {
  for (let i = state.queueIndex + 1; i < state.queue.length; i++) {
    const unit = unitById(state, state.queue[i]);
    if (unit && unit.alive && unit.side === 'player') return unit;
  }
  return null;
}

function drawButton(ctx, button, hoverId) {
  const hovered = hoverId === button.id && !button.disabled;
  ctx.fillStyle = button.disabled ? '#1a2138' : hovered ? lighten(button.accent) : button.accent;
  roundRect(ctx, button.x, button.y, button.w, button.h, 10);
  ctx.fill();
  ctx.strokeStyle = button.disabled ? '#2c3757' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, button.x, button.y, button.w, button.h, 10);
  ctx.stroke();
  const color = button.disabled ? '#6b7aa3' : button.textColor;
  if (button.sub) {
    label(ctx, button.text, button.x + button.w / 2, button.y + button.h / 2 - 10, button.w > 300 ? 19 : 16.5, color, 'center', '800');
    label(ctx, button.sub, button.x + button.w / 2, button.y + button.h / 2 + 13, 13, button.disabled ? '#55648c' : '#c9d6f2', 'center', '600');
  } else {
    label(ctx, button.text, button.x + button.w / 2, button.y + button.h / 2 + 1, button.h > 50 ? 21 : 16, color, 'center', '800');
  }
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + 36);
  const g = Math.min(255, ((n >> 8) & 0xff) + 36);
  const b = Math.min(255, (n & 0xff) + 36);
  return `rgb(${r},${g},${b})`;
}

export function drawBackground(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0d1329');
  grad.addColorStop(0.6, '#0a0f22');
  grad.addColorStop(1, '#070a16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting rift stars.
  ctx.fillStyle = 'rgba(160,190,255,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + 41) % VIEW_W;
    const y = (i * 97 + 23) % VIEW_H;
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 18;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // A torn rift across the sky.
  ctx.strokeStyle = 'rgba(150,90,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.lineTo(300, 30);
  ctx.lineTo(520, 66);
  ctx.lineTo(860, 24);
  ctx.lineTo(VIEW_W, 54);
  ctx.stroke();
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(13,19,41,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 88);
  ctx.strokeStyle = '#2b3f6e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 88); ctx.lineTo(VIEW_W, 88); ctx.stroke();

  label(ctx, 'CHRONO RIFT', 18, 26, 27, '#aef3ff', 'left', '900');
  label(ctx, state.mission.name, 18, 56, 16.5, '#ffd166', 'left', '800');
  label(ctx, `Round ${state.round}`, 18, 76, 13.5, '#8fa5cf', 'left', '700');

  // Initiative queue: portraits in acting order, active one enlarged.
  label(ctx, 'TURN ORDER', 256, 16, 12.5, '#8fa5cf', 'left', '800');
  const queue = queuePreview(state, 11);
  queue.forEach((unit, i) => {
    const cx = 352 + i * 52;
    const cy = 52;
    const active = i === 0;
    ctx.fillStyle = unit.side === 'player' ? '#123a4a' : '#4a1620';
    ctx.beginPath(); ctx.arc(cx, cy, active ? 26 : 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = active ? '#ffe27a' : unit.side === 'player' ? '#40e0ff' : '#ff4655';
    ctx.lineWidth = active ? 4 : 2;
    ctx.stroke();
    drawSilhouette(ctx, unit.cls, cx, cy + 2, active ? 0.78 : 0.62, unit.facing);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = '#0a0f22';
    ctx.fillRect(cx - 18, cy + 24, 36, 5);
    ctx.fillStyle = frac > 0.4 ? '#51e07a' : '#ff5a5a';
    ctx.fillRect(cx - 18, cy + 24, 36 * frac, 5);
    if (active) label(ctx, '▼', cx, 14, 15, '#ffe27a', 'center', '900');
  });

  // Chrono meter.
  const meterX = 946;
  label(ctx, '◈ CHRONO', meterX, 62, 15, '#e3c8ff', 'left', '900');
  for (let i = 0; i < state.chronoMax; i++) {
    ctx.fillStyle = i < state.chrono ? '#c792ff' : '#2c2447';
    roundRect(ctx, meterX + 92 + i * 16.5, 54, 13, 16, 4);
    ctx.fill();
    if (i < state.chrono) {
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 1.2;
      roundRect(ctx, meterX + 92 + i * 16.5, 54, 13, 16, 4);
      ctx.stroke();
    }
  }
  label(ctx, `${state.chrono}/${state.chronoMax}`, meterX + 92 + state.chronoMax * 16.5 + 8, 62, 15, '#e3c8ff', 'left', '900');
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(16,23,48,0.94)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#2b3f6e';
  ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  if (title) label(ctx, title, x + 14, y + 17, 13, '#8fa5cf', 'left', '900');
}

export function drawSidePanel(ctx, state, preview) {
  const unit = activeUnit(state);
  // Objective strip.
  panelBox(ctx, PANEL_X, 96, PANEL_W, 46, null);
  label(ctx, '◎ OBJECTIVE', PANEL_X + 14, 112, 12.5, '#8fa5cf', 'left', '900');
  label(ctx, state.mission.objective, PANEL_X + 14, 130, 15.5, '#eaf2ff', 'left', '700');

  // Active unit card.
  panelBox(ctx, PANEL_X, 150, PANEL_W, 132, unit && unit.side === 'enemy' ? 'ENEMY TURN' : 'ACTIVE UNIT');
  if (unit) {
    const def = CLASSES[unit.cls];
    ctx.fillStyle = unit.side === 'player' ? '#123a4a' : '#4a1620';
    ctx.beginPath(); ctx.arc(PANEL_X + 58, 222, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawSilhouette(ctx, unit.cls, PANEL_X + 58, 226, 1.35, unit.facing);
    label(ctx, `${unit.name} · ${def.name}`, PANEL_X + 116, 182, 23, '#ffffff', 'left', '900');
    label(ctx, def.role, PANEL_X + 116, 206, 15, def.color, 'left', '800');
    const terrain = TERRAIN[terrainKeyAt(state, unit.x, unit.y)];
    label(ctx, `HP ${unit.hp}/${unit.maxHp}   Move ${unit.moveLeft}/${unit.move}   Range ${unit.range}   Dmg ${unit.dmg[0]}–${unit.dmg[1]}`, PANEL_X + 116, 230, 16.5, '#eaf2ff', 'left', '700');
    label(ctx, `Standing on: ${terrain.name}`, PANEL_X + 116, 252, 15, '#ffd166', 'left', '700');
    label(ctx, unit.acted ? 'Action spent — move or end turn' : 'Action ready: attack or ability', PANEL_X + 116, 271, 14.5, unit.acted ? '#8fa5cf' : '#7ee787', 'left', '700');
  }

  // Damage preview / guidance.
  panelBox(ctx, PANEL_X, 290, PANEL_W, 100, 'DAMAGE PREVIEW');
  if (preview && unit) {
    const target = unitById(state, preview.defenderId);
    const killText = preview.kills ? '  ☠ GUARANTEED KILL' : preview.mightKill ? '  ☠ can kill' : '';
    label(ctx, `${unit.name} → ${target.name}:  ${preview.hit}% hit · ${preview.dmgMin}–${preview.dmgMax} dmg${killText}`,
      PANEL_X + 14, 326, 18.5, preview.kills ? '#ff8f8f' : '#ffffff', 'left', '900');
    const reasons = preview.reasons.map((r) => r.label).join('  ·  ');
    wrapText(ctx, reasons, PANEL_X + 14, 350, PANEL_W - 28, 14.5, '#c9d6f2', 20);
    if (!preview.losClear) label(ctx, '✕ Line of sight blocked by cover', PANEL_X + 14, 376, 15, '#ff8f8f', 'left', '800');
    else if (!preview.inRange) label(ctx, `✕ Out of range (${preview.dist} > ${preview.range})`, PANEL_X + 14, 376, 15, '#ff8f8f', 'left', '800');
  } else if (unit && unit.side === 'player') {
    wrapText(ctx, 'Blue tiles: move (path preview on hover). Red wash: weapon range. Hover or click an enemy to see hit %, damage, and exactly why — then click again to fire.',
      PANEL_X + 14, 330, PANEL_W - 28, 15.5, '#c9d6f2', 22);
  } else {
    label(ctx, 'The enemy is moving… watch the queue.', PANEL_X + 14, 332, 16, '#c9d6f2', 'left', '700');
  }

  // Combat log.
  panelBox(ctx, PANEL_X, 616, PANEL_W, 92, 'COMBAT LOG');
  const lines = state.log.slice(-4);
  lines.forEach((entry, i) => {
    label(ctx, truncate(entry.text, 58), PANEL_X + 14, 646 + i * 17, 14.5, entry.color, 'left', '600');
  });
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function wrapText(ctx, text, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

export function drawLegendStrip(ctx, state) {
  const y = 664;
  ctx.fillStyle = 'rgba(16,23,48,0.94)';
  roundRect(ctx, 12, y, 758, 48, 10);
  ctx.fill();
  ctx.strokeStyle = '#2b3f6e';
  ctx.lineWidth = 1.6;
  roundRect(ctx, 12, y, 758, 48, 10);
  ctx.stroke();
  const chips = [
    ['▦ Cover', '-30% hit, blocks sight', '#a8d69a'],
    ['◈ Rift', '+2 Chrono', '#e3c8ff'],
    ['▲ High', '+1 range, ignores cover', '#ffd9a0'],
    ['═ Bridge', 'breaks after 2 crossings', '#e8c39a'],
    ['◎ Objective', 'hold 1 full round', '#aef3ff'],
  ];
  chips.forEach(([name, effect, color], i) => {
    const x = 26 + i * 150;
    label(ctx, name, x, y + 15, 15, color, 'left', '900');
    label(ctx, effect, x, y + 34, 12, '#aebedd', 'left', '600');
  });
}

export function drawPreviewBadges(ctx, state, previews) {
  for (const preview of previews) {
    const target = unitById(state, preview.defenderId);
    if (!target || !target.alive) continue;
    const cx = target.px;
    const cy = target.py - 58;
    const text = preview.losClear ? `${preview.hit}% · ${preview.dmgMin}–${preview.dmgMax}${preview.mightKill ? ' ☠' : ''}` : 'BLOCKED';
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = preview.kills ? 'rgba(120,20,32,0.95)' : 'rgba(10,14,30,0.92)';
    roundRect(ctx, cx - w / 2, cy - 12, w, 24, 7);
    ctx.fill();
    ctx.strokeStyle = preview.kills ? '#ff8f8f' : '#ffb454';
    ctx.lineWidth = 1.8;
    roundRect(ctx, cx - w / 2, cy - 12, w, 24, 7);
    ctx.stroke();
    label(ctx, text, cx, cy + 1, 14, '#ffffff', 'center', '800');
  }
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const t = nowMs(state);
  const remaining = state.banner.until - t;
  ctx.save();
  ctx.globalAlpha = state.shotMode ? 1 : Math.min(1, remaining / 500);
  ctx.fillStyle = 'rgba(8,11,26,0.78)';
  ctx.fillRect(0, 300, 782, 104);
  ctx.strokeStyle = '#c792ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 300); ctx.lineTo(782, 300); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 404); ctx.lineTo(782, 404); ctx.stroke();
  label(ctx, state.banner.text, 391, 340, 40, '#ffffff', 'center', '900');
  if (state.banner.sub) label(ctx, state.banner.sub, 391, 376, 19, '#e3c8ff', 'center', '700');
  ctx.restore();
}

export function drawTitleScreen(ctx, state, hoverId) {
  drawBackground(ctx, state);
  label(ctx, 'CHRONO RIFT', VIEW_W / 2, 108, 84, '#aef3ff', 'center', '900');
  label(ctx, 'Turn-based tactics where every mistake can be rewound — if you have the Chrono.', VIEW_W / 2, 162, 21, '#eaf2ff', 'center', '700');
  label(ctx, '6 missions · 5 classes · 5 terrains · rewindable turns · one Riftlord', VIEW_W / 2, 196, 19, '#ffd166', 'center', '800');

  // The squad, silhouettes in a row with class names.
  ROSTER.forEach((member, i) => {
    const cx = 290 + i * 175;
    ctx.fillStyle = 'rgba(16,23,48,0.9)';
    roundRect(ctx, cx - 76, 232, 152, 168, 14);
    ctx.fill();
    ctx.strokeStyle = CLASSES[member.cls].color;
    ctx.lineWidth = 2.4;
    roundRect(ctx, cx - 76, 232, 152, 168, 14);
    ctx.stroke();
    drawSilhouette(ctx, member.cls, cx, 302, 1.9, 1);
    label(ctx, member.name, cx, 356, 19, '#ffffff', 'center', '900');
    label(ctx, CLASSES[member.cls].name, cx, 379, 15, CLASSES[member.cls].color, 'center', '800');
  });
  for (const button of computeButtons(state)) drawButton(ctx, button, hoverId);
  label(ctx, 'Mouse + keyboard · Space ends turn · R rewinds · Esc pauses · progress saves locally', VIEW_W / 2, 652, 15.5, '#8fa5cf', 'center', '600');
}

export function drawCampaignScreen(ctx, state, hoverId) {
  drawBackground(ctx, state);
  label(ctx, 'CAMPAIGN — THE FRACTURED ROAD', VIEW_W / 2, 70, 40, '#aef3ff', 'center', '900');
  label(ctx, 'Six missions. Linear unlock. Your roster keeps its XP and levels between battles.', VIEW_W / 2, 108, 18, '#c9d6f2', 'center', '700');
  // Path line through the nodes.
  ctx.strokeStyle = 'rgba(150,90,255,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  MISSIONS.forEach((m, i) => {
    const cx = 190 + i * 182;
    if (i === 0) ctx.moveTo(cx, 345);
    else ctx.lineTo(cx, 345);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  MISSIONS.forEach((m, i) => {
    const x = 110 + i * 182;
    const locked = m.id > state.campaign.unlocked;
    const done = state.campaign.completed.includes(m.id);
    const next = !locked && !done;
    ctx.fillStyle = locked ? 'rgba(24,30,52,0.92)' : 'rgba(18,42,62,0.95)';
    roundRect(ctx, x, 250, 160, 190, 14);
    ctx.fill();
    ctx.strokeStyle = next ? '#ffe27a' : done ? '#51e07a' : '#2b3f6e';
    ctx.lineWidth = next ? 4 : 2.2;
    roundRect(ctx, x, 250, 160, 190, 14);
    ctx.stroke();
    label(ctx, locked ? '🔒' : done ? '✓' : `${m.id}`, x + 80, 292, 34, locked ? '#55648c' : done ? '#51e07a' : '#ffe27a', 'center', '900');
    label(ctx, locked ? 'LOCKED' : `MISSION ${m.id}`, x + 80, 330, 17, '#ffffff', 'center', '900');
    wrapCentered(ctx, m.short, x + 80, 358, 146, 16, '#ffd166');
    label(ctx, `${m.enemies.length} enemies`, x + 80, 416, 14, '#8fa5cf', 'center', '700');
    if (next) label(ctx, '▶ NEXT', x + 80, 238, 15, '#ffe27a', 'center', '900');
  });
  drawRosterStrip(ctx, state, 478);
  for (const button of computeButtons(state)) {
    if (button.id.startsWith('mission:')) continue; // cards drawn above
    drawButton(ctx, button, hoverId);
  }
}

function wrapCentered(ctx, text, cx, y, maxWidth, size, color) {
  ctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => label(ctx, l, cx, y + i * (size + 5), size, color, 'center', '800'));
}

export function drawRosterStrip(ctx, state, y) {
  label(ctx, 'YOUR ROSTER', 110, y - 6, 14, '#8fa5cf', 'left', '900');
  ROSTER.forEach((member, i) => {
    const x = 110 + i * 222;
    const entry = state.campaign.roster[member.id];
    ctx.fillStyle = 'rgba(16,23,48,0.92)';
    roundRect(ctx, x, y + 8, 206, 96, 12);
    ctx.fill();
    ctx.strokeStyle = CLASSES[member.cls].color;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y + 8, 206, 96, 12);
    ctx.stroke();
    drawSilhouette(ctx, member.cls, x + 40, y + 56, 1.15, 1);
    label(ctx, `${member.name}`, x + 74, y + 34, 18, '#ffffff', 'left', '900');
    label(ctx, `${CLASSES[member.cls].name} · Lv ${entry.level}`, x + 74, y + 56, member.cls === 'chronomancer' ? 11.5 : 13.5, CLASSES[member.cls].color, 'left', '800');
    // XP bar to next level.
    const into = entry.xp % 100;
    ctx.fillStyle = '#1a2138';
    roundRect(ctx, x + 78, y + 72, 112, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#51e07a';
    if (into > 0) { roundRect(ctx, x + 78, y + 72, 112 * into / 100, 12, 5); ctx.fill(); }
    label(ctx, `${entry.xp} XP`, x + 78, y + 96, 12.5, '#aebedd', 'left', '700');
  });
}

export function drawResultScreen(ctx, state, hoverId) {
  drawBackground(ctx, state);
  const victory = state.screen === 'victory';
  label(ctx, victory ? '✦ VICTORY ✦' : '✕ DEFEAT', VIEW_W / 2, 76, 64, victory ? '#7ee787' : '#ff8f8f', 'center', '900');
  label(ctx, victory
    ? `${state.mission.short} cleared in ${state.round} rounds · ${state.kills} enemies defeated · ${state.rewindsUsed} rewinds used`
    : `${state.mission.short} — the rift keeps this road. Rewind your plan and retry.`,
    VIEW_W / 2, 124, 20, '#eaf2ff', 'center', '700');
  if (state.resultLines && state.resultLines.length) {
    label(ctx, state.resultLines.join('   ·   '), VIEW_W / 2, 154, 17, '#ffd166', 'center', '800');
  }
  drawRosterStrip(ctx, state, 196);
  // Campaign progress with the next mission highlighted.
  label(ctx, 'CAMPAIGN MAP', 110, 348, 14, '#8fa5cf', 'left', '900');
  MISSIONS.forEach((m, i) => {
    const x = 110 + i * 182;
    const done = state.campaign.completed.includes(m.id);
    const next = victory && m.id === state.mission.id + 1;
    const locked = m.id > state.campaign.unlocked;
    ctx.fillStyle = locked ? 'rgba(24,30,52,0.92)' : 'rgba(18,42,62,0.95)';
    roundRect(ctx, x, 366, 160, 150, 14);
    ctx.fill();
    ctx.strokeStyle = next ? '#ffe27a' : done ? '#51e07a' : '#2b3f6e';
    ctx.lineWidth = next ? 4.5 : 2.2;
    roundRect(ctx, x, 366, 160, 150, 14);
    ctx.stroke();
    label(ctx, done ? '✓' : locked ? '🔒' : `${m.id}`, x + 80, 404, 32, done ? '#51e07a' : locked ? '#55648c' : '#ffe27a', 'center', '900');
    wrapCentered(ctx, m.short, x + 80, 442, 146, 16, '#ffffff');
    if (next) label(ctx, '▶ NEXT MISSION', x + 80, 492, 15, '#ffe27a', 'center', '900');
    else if (done) label(ctx, 'CLEARED', x + 80, 492, 14, '#51e07a', 'center', '800');
  });
  label(ctx, victory && state.mission.id === 6
    ? 'The Riftlord is unmade. The road is whole again — campaign complete!'
    : 'XP is banked. Levels raise HP and damage for the next mission.',
    VIEW_W / 2, 562, 18, '#c9d6f2', 'center', '700');
  for (const button of computeButtons(state)) drawButton(ctx, button, hoverId);
}

export function drawHelpOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,18,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panelBox(ctx, 140, 60, 1000, 600, null);
  label(ctx, 'HOW TO PLAY — CHRONO RIFT', VIEW_W / 2, 104, 34, '#aef3ff', 'center', '900');
  const left = [
    ['Your turn', 'Units act in initiative order (top bar). The active ally is ringed in gold.'],
    ['Move', 'Click a blue tile. The dashed line previews the path and its cost.'],
    ['Attack', 'Red wash is weapon range. Hover an enemy: hit %, damage, and why. Click to pin, click again (or ATTACK) to fire.'],
    ['Abilities', 'Each class has a button: Shield Bash pushes, Aimed Shot ignores cover, turrets shoot alone, Slipstream moves after attacking, Time Bolt slows.'],
    ['End turn', 'Space or END TURN. Ending on a rift tile grants +2 Chrono.'],
  ];
  const right = [
    ['◈ Chrono', 'Attacks, kills, and rift tiles fill the shared pool (top right).'],
    ['⟲ Rewind (3)', 'Undo your last ally activation: position, HP, and action restored. A ghost marks where they were.'],
    ['⏩ Fast-forward (2)', 'Pull the next waiting ally to act immediately after you.'],
    ['Terrain', '▦ Cover -30% hit and blocks sight · ▲ High +1 range, ignores cover · ═ Bridges break after 2 crossings · ◎ Hold the objective a full round to win.'],
    ['Keys', 'Space end turn · R rewind · F fast-forward · 1/2 abilities · Esc pause · M mute.'],
  ];
  const column = (items, x) => {
    let y = 156;
    for (const [head, body] of items) {
      label(ctx, head, x, y, 19, '#ffd166', 'left', '900');
      y = wrapText(ctx, body, x, y + 26, 440, 16, '#eaf2ff', 22) + 44;
    }
  };
  column(left, 180);
  column(right, 680);
  label(ctx, 'Click anywhere or press Esc / ? to close', VIEW_W / 2, 628, 16, '#8fa5cf', 'center', '700');
}

export function drawPauseOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label(ctx, '❚❚ PAUSED', VIEW_W / 2, 320, 52, '#ffffff', 'center', '900');
  label(ctx, 'Esc or the ▶ button resumes · ? opens help · M mutes', VIEW_W / 2, 372, 19, '#c9d6f2', 'center', '700');
}
