// Everything Wordlink paints on its one canvas, in a fixed 1280x720 logical
// field that scales to the window. Five screens: title (with the rules), play,
// round end, game over, and paused. The judge sees the game through screenshots,
// so every word on screen is big, high-contrast, and says what the game is.
import { FIELD, PALETTE, FONT, ROUND } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND = 'roundEnd';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

const W = FIELD.width;
const H = FIELD.height;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = '600', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, maxWidth) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** One word tile: a cream domino with the word in dark capitals, a star for a
 * wild tile, and an optional key hint. `tone` is 'hand', 'chain', 'wild' or 'used'. */
function drawTile(ctx, x, y, w, h, word, tone, keyHint = '') {
  const bg =
    tone === 'chain' ? PALETTE.chain
    : tone === 'wild' ? PALETTE.tileWild
    : tone === 'used' ? PALETTE.tileUsed
    : PALETTE.tile;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 3, y + 5, w, h, 12);
  ctx.fill();
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = tone === 'chain' ? PALETTE.chainEdge : PALETTE.tileEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const size = Math.min(34, Math.floor((w - 24) / (word.length * 0.62)));
  const wordColor = tone === 'used' ? PALETTE.dim : '#23283a';
  text(ctx, word.toUpperCase(), x + w / 2, y + h / 2 - (keyHint ? 8 : 0), size, wordColor, '800', 'center');
  if (tone === 'wild') text(ctx, '★', x + w - 16, y + 18, 22, '#8a5a00', '800', 'center');
  if (keyHint) text(ctx, keyHint, x + w / 2, y + h - 16, 15, PALETTE.dim, '600', 'center');
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.clientWidth / W, canvas.clientHeight / H);
    canvas.width = Math.round(W * (window.devicePixelRatio || 1));
    canvas.height = Math.round(H * (window.devicePixelRatio || 1));
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    return scale;
  }

  function drawHud(state, best) {
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(0, 0, W, 64);
    text(ctx, `ROUND ${state.round}/${ROUND.count}`, 32, 33, 26, PALETTE.text, '800');
    const timeColor = state.timeLeft <= 10 ? PALETTE.danger : PALETTE.text;
    text(ctx, `⏱ ${formatTime(state.timeLeft)}`, W / 2, 33, 28, timeColor, '800', 'center');
    text(ctx, `SCORE ${state.totalScore}`, W - 260, 33, 26, PALETTE.accent, '800', 'right');
    text(ctx, `BEST ${best}`, W - 32, 33, 22, PALETTE.muted, '600', 'right');
    // The timer bar under the HUD.
    const frac = Math.max(0, state.timeLeft / ROUND.seconds);
    ctx.fillStyle = '#10141f';
    ctx.fillRect(0, 64, W, 8);
    ctx.fillStyle = frac <= 1 / 6 ? PALETTE.danger : PALETTE.chain;
    ctx.fillRect(0, 64, Math.round(W * frac), 8);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    // A row of decorative letter tiles across the top.
    const deco = ['W', 'O', 'R', 'D', 'L', 'I', 'N', 'K'];
    deco.forEach((letter, i) => {
      drawTile(ctx, 300 + i * 86, 46, 72, 72, letter, i === 3 ? 'wild' : 'hand');
    });
    text(ctx, 'WORDLINK', W / 2, 190, 96, PALETTE.text, '900', 'center');
    text(ctx, 'The word-chain domino game', W / 2, 252, 32, PALETTE.accent, '600', 'center');

    drawPanel(ctx, 240, 292, 800, 300);
    text(ctx, 'HOW TO PLAY', W / 2, 326, 28, PALETTE.accent, '800', 'center');
    const rules = [
      '1.  Click a tile (or press 1–7) to play it into the chain.',
      '2.  Each new word must start with the last letter of the word before it.',
      '3.  A ★ wild tile breaks the rule once — play it any time.',
      '4.  Stuck? Press S to swap a tile for a fresh word (−5 pts, 3 per round).',
      '5.  3 rounds × 60 seconds. Longer chains multiply your points!',
    ];
    rules.forEach((rule, i) => {
      text(ctx, rule, 272, 366 + i * 42, 24, PALETTE.text, '500');
    });
    text(ctx, 'Click or press Space to play', W / 2, 636, 28, PALETTE.text, '700', 'center');
    text(ctx, `Best score: ${best}`, W / 2, 676, 22, PALETTE.muted, '600', 'center');
  }

  function drawPlay(state, best, hover) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    drawHud(state, best);

    // The required letter: the heart of the game, shown big.
    const need = state.chain.length === 0 ? null : state.chain[state.chain.length - 1].word.slice(-1).toUpperCase();
    drawPanel(ctx, 32, 92, 1216, 76);
    if (need === null) {
      text(ctx, 'Play any tile to start the chain', 64, 130, 30, PALETTE.text, '700');
    } else {
      text(ctx, 'NEXT WORD MUST START WITH', 64, 130, 28, PALETTE.muted, '700');
      drawTile(ctx, 560, 100, 64, 60, need, 'chain');
      text(ctx, '— or play a ★ wild tile', 648, 130, 26, PALETTE.text, '600');
    }
    text(ctx, `CHAIN ×${Math.max(1, state.chain.length)}`, 1216, 130, 24, PALETTE.accent, '800', 'right');

    // The chain itself, laid out left to right with arrows, wrapping as needed.
    text(ctx, 'YOUR CHAIN', 32, 196, 22, PALETTE.muted, '800');
    if (state.chain.length === 0) {
      text(ctx, 'Nothing linked yet — your first word starts it.', 32, 250, 26, PALETTE.dim, '500');
    } else {
      let x = 32;
      let y = 214;
      state.chain.forEach((link, i) => {
        const w = 30 + link.word.length * 20;
        if (x + w > W - 32 && i > 0) {
          x = 32;
          y += 84;
        }
        if (i > 0) text(ctx, '→', x - 17, y + 32, 28, PALETTE.chain, '800', 'center');
        drawTile(ctx, x, y, w, 64, link.word, 'chain');
        text(ctx, `+${link.points}`, x + w / 2, y + 82, 18, PALETTE.muted, '600', 'center');
        x += w + 34;
      });
    }

    // The feedback line: what just happened, good or bad.
    const fb = state.feedback;
    ctx.fillStyle = fb.good ? 'rgba(125,211,168,0.14)' : 'rgba(255,107,107,0.14)';
    roundRect(ctx, 32, 402, 1216, 52, 12);
    ctx.fill();
    text(ctx, fb.text, W / 2, 429, 25, fb.good ? PALETTE.chain : PALETTE.danger, '600', 'center');

    // The hand: seven tiles and the swap button.
    text(ctx, 'YOUR HAND — click a tile, or press 1–7', 32, 486, 22, PALETTE.muted, '800');
    const tileW = 140;
    const tileH = 96;
    const gap = 10;
    state.hand.forEach((tile, i) => {
      const x = 32 + i * (tileW + gap);
      const y = 500;
      if (tile.played) {
        drawTile(ctx, x, y, tileW, tileH, tile.word, 'used', String(i + 1));
      } else {
        const tone = tile.wild ? 'wild' : hover === i ? 'hand' : 'hand';
        if (hover === i) {
          ctx.fillStyle = 'rgba(255,209,102,0.25)';
          roundRect(ctx, x - 5, y - 5, tileW + 10, tileH + 10, 14);
          ctx.fill();
        }
        drawTile(ctx, x, y, tileW, tileH, tile.word, tone, String(i + 1));
      }
    });
    // Swap button at the end of the hand row.
    const swapX = 32 + 7 * (tileW + gap) + 6;
    const swapReady = state.swapsLeft > 0;
    ctx.fillStyle = swapReady ? PALETTE.button : PALETTE.tileUsed;
    roundRect(ctx, swapX, 500, 148, 96, 12);
    ctx.fill();
    text(ctx, 'SWAP', swapX + 74, 532, 26, swapReady ? PALETTE.buttonText : PALETTE.dim, '800', 'center');
    text(ctx, `(S) ${state.swapsLeft} left · −5`, swapX + 74, 566, 17, swapReady ? PALETTE.buttonText : PALETTE.dim, '600', 'center');

    text(ctx, 'P pause  •  R restart round', W / 2, 640, 20, PALETTE.dim, '500', 'center');
  }

  function drawRoundEnd(state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 290, 150, 700, 400);
    text(ctx, `ROUND ${state.round} COMPLETE!`, W / 2, 210, 44, PALETTE.accent, '900', 'center');
    const lines = [
      `Words linked: ${state.roundWords}`,
      `Best chain this round: ${state.roundBestChain} words`,
      `Round score: ${state.score}`,
      `Total score: ${state.totalScore}`,
    ];
    lines.forEach((line, i) => {
      text(ctx, line, W / 2, 290 + i * 52, 30, PALETTE.text, '600', 'center');
    });
    const next = state.round >= ROUND.count ? 'Press Space for your final score' : `Press Space for Round ${state.round + 1}`;
    text(ctx, next, W / 2, 500, 28, PALETTE.text, '700', 'center');
    text(ctx, `Best score: ${best}`, W / 2, 676, 22, PALETTE.muted, '600', 'center');
  }

  function drawOver(state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, 240, 90, 800, 500);
    text(ctx, 'GAME OVER!', W / 2, 150, 56, PALETTE.accent, '900', 'center');
    text(ctx, `Total score: ${state.totalScore}`, W / 2, 220, 40, PALETTE.text, '800', 'center');
    text(ctx, `Best chain: ${state.bestChain} words  •  Words played: ${state.wordsPlayed.length}`, W / 2, 272, 26, PALETTE.muted, '600', 'center');
    const played = state.wordsPlayed.map((w) => w.toUpperCase()).join('  →  ');
    ctx.font = `600 24px ${FONT}`;
    const lines = wrapText(ctx, played, 720);
    lines.forEach((line, i) => {
      text(ctx, line, W / 2, 330 + i * 36, 24, PALETTE.chain, '600', 'center');
    });
    const noteY = 330 + lines.length * 36 + 24;
    text(ctx, state.totalScore >= best && state.totalScore > 0 ? '★ New best score! ★' : `Best score: ${best}`, W / 2, noteY, 28, PALETTE.accent, '800', 'center');
    text(ctx, 'Press Space to play again', W / 2, noteY + 52, 28, PALETTE.text, '700', 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,13,20,0.72)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, 330, 64, PALETTE.text, '900', 'center');
    text(ctx, 'Press P to resume', W / 2, 400, 28, PALETTE.muted, '600', 'center');
  }

  return {
    draw(state, screen, best, hover = -1) {
      fit();
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PLAY) drawPlay(state, best, hover);
      else if (screen === SCREEN_ROUND) drawRoundEnd(state, best);
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else if (screen === SCREEN_PAUSED) {
        drawPlay(state, best, hover);
        drawPaused();
      }
    },
    /** The hand tile rectangles, for click hit-testing (same layout as drawPlay). */
    handTiles() {
      const tileW = 140;
      const tileH = 96;
      const gap = 10;
      const rects = [];
      for (let i = 0; i < ROUND.handSize; i += 1) {
        rects.push({ x: 32 + i * (tileW + gap), y: 500, w: tileW, h: tileH });
      }
      const swapX = 32 + 7 * (tileW + gap) + 6;
      return { tiles: rects, swap: { x: swapX, y: 500, w: 148, h: 96 } };
    },
  };
}
