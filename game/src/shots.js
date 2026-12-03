// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (play the first
// legal tile, swap when nothing links), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** One autopilot move: advance a finished round, play the legal tile that
 * leaves the longest continuation, or swap when no tile links. */
function autopilotAct(world) {
  const state = world.state;
  if (state.phase === 'roundEnd') {
    world.nextRound();
    return;
  }
  if (state.phase !== 'play') return;
  const playable = world.playable();
  if (playable.length > 0) {
    // Prefer a tile whose last letter starts another unplayed tile: it keeps
    // the chain alive instead of stranding it.
    const keepsGoing = playable.find((i) =>
      state.hand.some((t, j) => !t.played && j !== i && t.word[0] === state.hand[i].word.slice(-1)),
    );
    world.playTile(keepsGoing ?? playable[0]);
  } else world.swapTile();
}

/** Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show. */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    world.reset();
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.start();
  if (name === 'play') {
    // Play until the chain holds four words, acting every 2.5 seconds of game
    // time: a round in full swing, with points and feedback on screen.
    let steps = 0;
    while (steps < 30 / STEP && world.state.chain.length < 4 && world.state.phase === 'play') {
      world.step(STEP);
      steps += 1;
      if (steps % 150 === 0) autopilotAct(world);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Play the whole game out: three rounds, acting every 2 seconds, until the
  // game-over screen. The autopilot is patient; the cap is only a guard.
  let steps = 0;
  while (steps < 600 / STEP && world.state.phase !== 'over') {
    world.step(STEP);
    steps += 1;
    if (steps % 120 === 0) autopilotAct(world);
  }
  return { screen: SCREEN_OVER, best: world.state.totalScore };
}
