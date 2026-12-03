# Wordlink — the word-chain domino game

[![Word Game](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/dhanimo90/Wordlink/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/dhanimo90/Wordlink/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete word game for the [make.fun word game bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01): link words into a chain, each new word starting with the last letter of the one before it.

## How to play

You get a hand of seven word tiles. Click a tile (or press 1–7) to play it into the chain:

1. **The chain rule** — each new word must start with the last letter of the word before it. APPLE → ELEPHANT → TIGER → RABBIT.
2. **Wild tiles** — a ★ tile breaks the rule once. Play it any time.
3. **Swap** — stuck? Press S (or the SWAP button) to trade a tile for a fresh word. Costs 5 points, 3 swaps per round.
4. **Three rounds, 60 seconds each** — a longer chain multiplies your points: the first word scores its letters once, the fifth scores them five times. Play all seven tiles for a +25 perfect-chain bonus.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network: `game/` is plain static files. `main.ts` hands the entry in — it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.

## License

MIT — see [LICENSE](LICENSE).
