// Every tuning number and colour for Wordlink, in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How a round works: three rounds, a minute each, seven tiles a hand. */
export const ROUND = {
  count: 3,
  seconds: 60,
  handSize: 7,
  /** Words in the hand that come from one guaranteed chain, the rest are decoys. */
  chainWords: 5,
  /** Swaps a round allows; each one costs points. */
  maxSwaps: 3,
  swapCost: 5,
  /** Bonus for playing every tile of a hand. */
  perfectBonus: 25,
};

/** A played word scores its letters times its place in the chain (1st word x1, 2nd x2, ...). */
export const SCORING = { perfectBonus: 25 };

export const PALETTE = {
  backdrop: '#141a26',
  board: '#1c2436',
  panel: '#232c42',
  panelEdge: '#33405e',
  tile: '#f5eeda',
  tileEdge: '#c9b98a',
  tileWild: '#ffd166',
  tileUsed: '#3a4358',
  tileHover: '#fff7dd',
  chain: '#7dd3a8',
  chainEdge: '#3f8f66',
  accent: '#ffd166',
  danger: '#ff6b6b',
  text: '#f2f0e6',
  muted: '#9aa5bd',
  dim: '#6b7690',
  button: '#e4572e',
  buttonText: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordlink.best';
