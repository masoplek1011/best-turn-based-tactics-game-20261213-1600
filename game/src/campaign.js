// Campaign progress: unlocked missions and roster XP, kept in
// localStorage. Screenshot mode never reads or writes the save.

import { ROSTER } from './units.js';

const SAVE_KEY = 'chrono-rift-save-v1';

export function freshCampaign() {
  const roster = {};
  for (const member of ROSTER) roster[member.id] = { xp: 0, level: 1 };
  return { unlocked: 1, completed: [], roster, retries: 0 };
}

export function loadCampaign(shotMode) {
  if (shotMode) {
    const demo = freshCampaign();
    demo.unlocked = 4;
    demo.completed = [1, 2, 3];
    demo.roster.mara = { xp: 240, level: 3 };
    demo.roster.ivo = { xp: 210, level: 3 };
    demo.roster.petra = { xp: 160, level: 2 };
    demo.roster.jun = { xp: 190, level: 2 };
    demo.roster.sable = { xp: 225, level: 3 };
    return demo;
  }
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshCampaign();
    const parsed = JSON.parse(raw);
    const base = freshCampaign();
    return {
      unlocked: Math.max(1, Math.min(6, parsed.unlocked || 1)),
      completed: Array.isArray(parsed.completed) ? parsed.completed : [],
      roster: { ...base.roster, ...(parsed.roster || {}) },
      retries: parsed.retries || 0,
    };
  } catch {
    return freshCampaign();
  }
}

export function saveCampaign(campaign, shotMode) {
  if (shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(campaign));
  } catch {
    // Private mode or a full store: the campaign simply will not persist.
  }
}

export function levelForXp(xp) {
  return 1 + Math.floor(xp / 100);
}

// Award XP after a mission; returns human-readable level-up lines.
export function awardMissionXp(campaign, gains) {
  const lines = [];
  for (const member of ROSTER) {
    const entry = campaign.roster[member.id];
    const before = entry.level;
    entry.xp += gains[member.id] || 0;
    entry.level = levelForXp(entry.xp);
    if (entry.level > before) lines.push(`${member.name} reached level ${entry.level}!`);
  }
  return lines;
}

export function completeMission(campaign, missionId) {
  if (!campaign.completed.includes(missionId)) campaign.completed.push(missionId);
  campaign.unlocked = Math.max(campaign.unlocked, Math.min(6, missionId + 1));
}
