// Synthesized WebAudio effects: no audio files, every blip is an
// oscillator with an envelope. Starts on the first user gesture.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'square', gain = 0.05, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + dur);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.06, 'sine', 0.03),
  move: () => tone(240, 0.09, 'triangle', 0.035, 330),
  shoot: () => tone(920, 0.14, 'sawtooth', 0.045, 180),
  hit: () => { tone(180, 0.16, 'square', 0.06, 70); tone(1200, 0.05, 'square', 0.025); },
  crit: () => { tone(140, 0.25, 'square', 0.08, 50); tone(1560, 0.12, 'sawtooth', 0.04, 700); },
  miss: () => tone(520, 0.16, 'sine', 0.04, 240),
  death: () => tone(320, 0.4, 'triangle', 0.06, 45),
  chrono: () => { tone(880, 0.12, 'sine', 0.04); tone(1320, 0.16, 'sine', 0.04, null, 0.07); },
  rewind: () => tone(1400, 0.45, 'sine', 0.055, 220),
  deploy: () => { tone(440, 0.08, 'square', 0.04); tone(660, 0.1, 'square', 0.04, null, 0.08); },
  repair: () => tone(520, 0.2, 'sine', 0.045, 780),
  push: () => tone(150, 0.18, 'square', 0.06, 80),
  crack: () => tone(90, 0.22, 'sawtooth', 0.05, 40),
  turn: () => tone(392, 0.08, 'triangle', 0.035),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.055, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.26, 'triangle', 0.055, null, i * 0.15)),
};
