// Mouse and keyboard input, translated into game actions. The canvas
// is letterboxed by CSS, so pointer coordinates are scaled back into
// the fixed 1280x720 view before anything else sees them.

import { VIEW_H, VIEW_W, pixelToTile } from './state.js';
import { ensureAudio } from './sound.js';

export function attachInput(canvas, handlers) {
  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      py: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toView(event);
    handlers.onHover(px, py, pixelToTile(px, py));
  });

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const { px, py } = toView(event);
    handlers.onClick(px, py, pixelToTile(px, py));
  });

  canvas.addEventListener('pointerleave', () => handlers.onHover(-1, -1, null));

  window.addEventListener('keydown', (event) => {
    ensureAudio();
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      handlers.onKey('end-turn');
    } else if (key === 'escape' || key === 'p') handlers.onKey('pause');
    else if (key === 'r') handlers.onKey('rewind');
    else if (key === 'f') handlers.onKey('fast-forward');
    else if (key === 'm') handlers.onKey('mute');
    else if (key === 'h' || key === '?') handlers.onKey('help');
    else if (key === '1') handlers.onKey('ability-0');
    else if (key === '2') handlers.onKey('ability-1');
    else if (key === 'tab') {
      event.preventDefault();
      handlers.onKey('cycle-preview');
    }
  });
}

export function buttonAt(buttons, px, py) {
  return buttons.find(
    (b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h,
  ) || null;
}
