// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, round
// end, game over, and paused.
//
// ?seed=N fixes the hands. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BAD, EVENT_PLAY, EVENT_ROUND_END } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_RESTART,
  ACTION_SWAP,
  createInput,
} from './input.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_ROUND,
  SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => renderer.handTiles());
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each move.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.start();
    screen = SCREEN_PLAY;
    announce('Playing. Round 1: play any tile to start the chain.');
  }

  function endRound() {
    screen = SCREEN_ROUND;
    announce(`Round ${world.state.round} complete. Score ${world.state.totalScore}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.totalScore > best) {
      best = world.state.totalScore;
      saveBest(best);
    }
    announce(`Game over. Total score ${world.state.totalScore}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_ROUND) {
        const over = world.nextRound();
        if (over) endGame();
        else {
          screen = SCREEN_PLAY;
          announce(`Round ${world.state.round}.`);
        }
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_RESTART && screen === SCREEN_PLAY) {
      world.restartRound();
      announce('Round restarted with a fresh hand.');
    }
    if (actions & ACTION_SWAP && screen === SCREEN_PLAY) {
      world.swapTile();
    }
  }

  function handleTiles() {
    if (screen !== SCREEN_PLAY) {
      input.takeTileClicks();
      return;
    }
    for (const index of input.takeTileClicks()) {
      const events = world.playTile(index);
      if (events & EVENT_PLAY) announce(world.state.feedback.text);
      else if (events & EVENT_BAD) announce(world.state.feedback.text);
      if (events & EVENT_ROUND_END) endRound();
    }
  }

  function step() {
    const events = world.step(STEP);
    if (events & EVENT_ROUND_END) endRound();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleTiles();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, input.hoverTile());
  }

  // Leaving the tab pauses a running game rather than letting the minute run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordlink. Link words into a chain: each word starts with the last letter of the one before it. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
