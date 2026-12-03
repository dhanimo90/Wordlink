// Wordlink's rules, kept apart from any drawing or input: a hand of word tiles,
// a chain the player builds one tile at a time, a timer, and three rounds.
// The one rule that matters: each new word must start with the last letter of the
// word before it. A wild tile (marked with a star) breaks that rule once.
import { ROUND, SCORING } from './config.js';
import { BY_FIRST, WORDS } from './words.js';
import { randomInt, shuffle } from './random.js';

export const EVENT_PLAY = 1;
export const EVENT_BAD = 2;
export const EVENT_SWAP = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_OVER = 16;

/** A chain of `length` linked words, built by walking the deck: each next word
 * starts with the last letter of the one before it. Retries the whole walk when
 * it runs into a dead end, so a hand always holds a real chain. */
function buildChain(random, length) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const used = new Set();
    const chain = [];
    let word = WORDS[randomInt(random, WORDS.length)];
    used.add(word);
    chain.push(word);
    while (chain.length < length) {
      const next = (BY_FIRST.get(chain[chain.length - 1].slice(-1)) || [])
        .filter((candidate) => !used.has(candidate));
      if (next.length === 0) break;
      word = next[randomInt(random, next.length)];
      used.add(word);
      chain.push(word);
    }
    if (chain.length === length) return chain;
  }
  // The deck is wide enough that the walk above almost never fails; this is the
  // fallback so a hand is never left short.
  return ['apple', 'elephant', 'tiger', 'rabbit', 'table'];
}

/** A fresh hand: the guaranteed chain words plus decoys, shuffled, with one
 * tile turned wild. Every tile is an object so the renderer can mark it. */
function buildHand(random) {
  const chainWords = buildChain(random, ROUND.chainWords);
  const used = new Set(chainWords);
  const tiles = chainWords.map((word) => ({ word, wild: false, played: false }));
  while (tiles.length < ROUND.handSize) {
    const word = WORDS[randomInt(random, WORDS.length)];
    if (used.has(word)) continue;
    used.add(word);
    tiles.push({ word, wild: false, played: false });
  }
  const shuffled = shuffle(random, tiles);
  shuffled[randomInt(random, shuffled.length)].wild = true;
  return shuffled;
}

export function createWorld(random) {
  const state = {
    phase: 'title',
    round: 1,
    timeLeft: ROUND.seconds,
    hand: [],
    chain: [],
    score: 0,
    totalScore: 0,
    swapsLeft: ROUND.maxSwaps,
    bestChain: 0,
    roundBestChain: 0,
    roundWords: 0,
    wordsPlayed: [],
    roundStartTotal: 0,
    feedback: { text: 'Link words into a chain — each word starts with the last letter of the one before it.', good: true },
  };

  function requiredLetter() {
    if (state.chain.length === 0) return null;
    return state.chain[state.chain.length - 1].word.slice(-1);
  }

  function dealRound() {
    state.hand = buildHand(random);
    state.chain = [];
    state.timeLeft = ROUND.seconds;
    state.score = 0;
    state.roundStartTotal = state.totalScore;
    state.swapsLeft = ROUND.maxSwaps;
    state.roundBestChain = 0;
    state.roundWords = 0;
  }

  function finishRound(perfect) {
    if (perfect) {
      state.score += SCORING.perfectBonus;
      state.totalScore += SCORING.perfectBonus;
    }
    state.bestChain = Math.max(state.bestChain, state.roundBestChain);
    state.phase = 'roundEnd';
    return EVENT_ROUND_END;
  }

  return {
    state,
    requiredLetter,

    /** Tiles that can legally be played right now (chain rule or wild). */
    playable() {
      const need = requiredLetter();
      return state.hand
        .map((tile, index) => ({ tile, index }))
        .filter(({ tile }) => !tile.played && (need === null || tile.wild || tile.word[0] === need))
        .map(({ index }) => index);
    },

    reset() {
      state.phase = 'title';
      state.round = 1;
      state.totalScore = 0;
      state.bestChain = 0;
      state.wordsPlayed = [];
      state.hand = buildHand(random);
      state.chain = [];
      state.timeLeft = ROUND.seconds;
      state.score = 0;
      state.swapsLeft = ROUND.maxSwaps;
      state.roundBestChain = 0;
      state.roundWords = 0;
      state.feedback = { text: 'Link words into a chain — each word starts with the last letter of the one before it.', good: true };
    },

    start() {
      state.phase = 'play';
      state.round = 1;
      state.totalScore = 0;
      state.bestChain = 0;
      state.wordsPlayed = [];
      dealRound();
      state.feedback = { text: 'Round 1 — play any tile to start the chain.', good: true };
    },

    /** Play the tile at `index`. Returns an event flag; an illegal tile only
     * changes the feedback line, never the score. */
    playTile(index) {
      if (state.phase !== 'play') return 0;
      const tile = state.hand[index];
      if (!tile || tile.played) return 0;
      const need = requiredLetter();
      if (need !== null && !tile.wild && tile.word[0] !== need) {
        state.feedback = {
          text: `${tile.word.toUpperCase()} must start with ${need.toUpperCase()} — the last letter of ${state.chain[state.chain.length - 1].word.toUpperCase()}.`,
          good: false,
        };
        return EVENT_BAD;
      }
      tile.played = true;
      const position = state.chain.length + 1;
      const points = tile.word.length * position;
      state.chain.push({ word: tile.word, wild: tile.wild, points });
      state.score += points;
      state.totalScore += points;
      state.roundWords += 1;
      state.roundBestChain = Math.max(state.roundBestChain, state.chain.length);
      state.wordsPlayed.push(tile.word);
      state.feedback = {
        text: `${tile.word.toUpperCase()} links the chain! +${points} (${tile.word.length} letters × ${position})${tile.wild ? ' — wild tile!' : ''}`,
        good: true,
      };
      if (state.hand.every((t) => t.played)) {
        state.feedback = { text: `Perfect chain — all ${ROUND.handSize} tiles! +${SCORING.perfectBonus} bonus.`, good: true };
        return EVENT_PLAY | finishRound(true);
      }
      return EVENT_PLAY;
    },

    /** Swap one unplayed tile for a fresh word from the deck. Costs points,
     * and a round allows only a few. */
    swapTile() {
      if (state.phase !== 'play' || state.swapsLeft <= 0) return 0;
      const open = state.hand
        .map((tile, index) => ({ tile, index }))
        .filter(({ tile }) => !tile.played);
      if (open.length === 0) return 0;
      const picked = open[randomInt(random, open.length)];
      const taken = new Set([...state.hand.map((t) => t.word), ...state.chain.map((c) => c.word)]);
      let fresh = WORDS[randomInt(random, WORDS.length)];
      for (let attempt = 0; attempt < 40 && taken.has(fresh); attempt += 1) {
        fresh = WORDS[randomInt(random, WORDS.length)];
      }
      const old = picked.tile.word;
      picked.tile.word = fresh;
      picked.tile.wild = false;
      state.swapsLeft -= 1;
      state.score = Math.max(0, state.score - ROUND.swapCost);
      state.totalScore = Math.max(0, state.totalScore - ROUND.swapCost);
      state.feedback = { text: `Swapped ${old.toUpperCase()} for ${fresh.toUpperCase()} (−${ROUND.swapCost} points).`, good: true };
      return EVENT_SWAP;
    },

    /** Start the current round over with a fresh hand: the round's points are
     * given back, so restarting never banks a half-played round. */
    restartRound() {
      if (state.phase !== 'play') return;
      state.totalScore = state.roundStartTotal;
      dealRound();
      state.feedback = { text: `Round ${state.round} restarted — fresh hand, fresh chain.`, good: true };
    },

    /** Move on from a finished round: the next round, or game over after the last. */
    nextRound() {
      if (state.phase !== 'roundEnd') return 0;
      if (state.round >= ROUND.count) {
        state.phase = 'over';
        return EVENT_OVER;
      }
      state.round += 1;
      state.phase = 'play';
      dealRound();
      state.feedback = { text: `Round ${state.round} — fresh hand, fresh chain.`, good: true };
      return 0;
    },

    /** Advance the clock; the round ends when the minute runs out. */
    step(dt) {
      if (state.phase !== 'play') return 0;
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        return finishRound(false);
      }
      return 0;
    },
  };
}
