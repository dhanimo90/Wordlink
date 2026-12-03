// Keyboard and pointer input for Wordlink. One-shot presses (start, pause,
// restart, a tile click, a swap) are queued and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse
// hovers a hand tile to highlight it; a click plays it.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SWAP = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const SWAP = new Set(['KeyS']);

export function createInput(canvas, handTiles) {
  let actions = 0;
  let tileClicks = [];
  let hover = -1;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function hitTile(point) {
    const layout = handTiles();
    for (let i = 0; i < layout.tiles.length; i += 1) {
      const r = layout.tiles[i];
      if (point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h) return i;
    }
    const s = layout.swap;
    if (point.x >= s.x && point.x <= s.x + s.w && point.y >= s.y && point.y <= s.y + s.h) return 'swap';
    return -1;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (SWAP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWAP;
    } else if (/^Digit[1-7]$/.test(event.code)) {
      if (!event.repeat) tileClicks.push(Number(event.code.slice(5)) - 1);
    } else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const hit = hitTile(toLogical(event));
    hover = typeof hit === 'number' ? hit : -1;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const hit = hitTile(toLogical(event));
    if (hit === 'swap') actions |= ACTION_SWAP;
    else if (hit >= 0) tileClicks.push(hit);
    else actions |= ACTION_CONFIRM;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tile indices clicked (or keyed) since the last call, in order. */
    takeTileClicks() {
      const taken = tileClicks;
      tileClicks = [];
      return taken;
    },
    /** The hand tile the pointer is over right now, or -1. */
    hoverTile() {
      return hover;
    },
  };
}
