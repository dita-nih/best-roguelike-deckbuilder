# Ember Archive

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/dita-nih/best-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/dita-nih/best-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder in a burning sky-library. You are the last
**Archivist**: ink-beasts nest in the stacks, cinder wraiths guard the
stairs, and on the sixteenth floor the **Vellum Tyrant** is rewriting the
catalogue — with your name in it.

- **A deck that grows your way** — 35 cards across attacks, skills and
  powers, with Scorched burn synergies, Block-scaling strikes, exhaust
  engines and draw combos. Win a battle, choose 1 of 3 cards (or skip),
  upgrade pages at rest sites, burn the weak ones at the shop.
- **Intents you can plan against** — every enemy telegraphs its next move
  (Attack 7×3, Defend + Buff, Hex, Summon) with the real numbers, so each
  turn is a small puzzle: block the hit, race the kill, or set up a combo.
- **A climb that branches** — a seeded map of 16 floors with battles,
  elites, shops, rests, events and treasure, ending at the boss. Relics,
  potions and persistent HP make every path a different run.
- **Feel you can hear** — fanned cards that lift under the cursor, floating
  damage numbers, hit flashes, and fully procedural WebAudio sound.

## Play

- **Mouse:** click a card to play it; enemy-target cards then ask you to
  click an enemy. Click rooms on the map to travel.
- **Keys:** 1–9 play cards · ← → + Enter pick a target · E or Space ends
  the turn · D deck view · H help · M mute · Esc cancels.
- Spend **3 Energy** a turn, draw 5 cards, and use **Block** to absorb the
  hits the intents promise. Scorched burns at turn start, Exposed takes
  +50% damage, Dimmed deals −25%, Might adds damage per hit.
- The same **seed** always builds the same library — share a seed, share a run.

## Run it

The game is static files with no build step and no network requests:

```sh
node serve.ts          # then open http://localhost:8080
# or open game/index.html in desktop Chrome directly
```

Hand the entry in (copies `game/` + `screenshots/` to the output folder and
writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Requires Node 22+ for `main.ts`/`serve.ts`; the game itself is plain
HTML/CSS/JavaScript with zero dependencies. Tests: `node dev/test-combat.mjs`
(logic), `node dev/simulate.mjs` (balance), `node dev/playtest.mjs` (browser).

## Layout

- `game/index.html` — page shell; `game/style.css` — all presentation
- `game/src/cards.js` — the 35-card library and reward rolls
- `game/src/enemies.js` — ink-beasts, elites, the boss, intent logic
- `game/src/combat.js` — the turn-based battle engine (DOM-free, tested)
- `game/src/map.js` — branching 16-floor map generation
- `game/src/relics.js` — relics, potions and their modifiers
- `game/src/art.js` — procedural SVG card art, creatures and icons
- `game/src/render.js` — every screen as HTML (combat, map, shop, ...)
- `game/src/main.js` — run flow, input, animation, screenshot staging
- `game/src/audio.js` — procedural WebAudio sound; `game/src/rng.js` — seeded RNG
- `main.ts` — entrypoint: copies the game out and builds the dossier
- `vendor/makefun-game.ts` — make.fun kit library (unchanged)
- `screenshots/` — four real renders of the game (`?shot=1..4` stages them)

## License

MIT — see `LICENSE`.
