# Build Notes — Ember Archive

Entry for make.fun bounty `best-roguelike-deckbuilder-game-20261212-1600`
("Make the best roguelike deckbuilder game", $100 pot, deadline 13 Dec 2026 23:00 WIB).
Built by the builder subagent; submission is handled by the parent agent.

## The game

**Ember Archive** — an original roguelike deckbuilder. The player is the last
Archivist of a burning sky-library, climbing 16 floors of branching rooms to
defeat the Vellum Tyrant. All names, art (procedural SVG), sounds (procedural
WebAudio) and text are original to this entry.

Features:

- Branching seeded map: 15 floors + boss floor, battle / elite / rest /
  shop / event / treasure nodes, walked trail, room legend, run stats.
- Turn-based combat: 3 Energy (big orb), 5-card fanned hand, draw / discard /
  exhaust piles with counts, Block, persistent HP, gold.
- Enemies (10 types incl. 2 elites + boss) with readable intent pills
  (Attack N, Attack N×M, Defend, Buff, Hex, Summon), HP bars, Block badges,
  status chips (Scorched / Exposed / Dimmed / Might). Boss enrages below
  half HP and summons Margin Bats.
- 35 cards (+1 curse) across starter/common/uncommon/rare: attacks, skills,
  powers; synergies (Scorched doubling, Block-scaling damage, exhaust and
  draw engines, per-card-played finishers); every card has a + upgrade.
- Rewards: gold, 1-of-3 card choice or skip, potion drops; elites drop
  relics. 10 relics with real modifiers, 3 potions, shop (buy + card
  removal), rest (heal 30% or upgrade), 5 story events, treasure relics.
- Win/lose summary screens with score, deck-view overlay, help overlay,
  seed entry on the title screen.
- Feel: hover lift, click-to-target with arrow-key targeting, floating
  damage numbers, hit shake/flash, sequential enemy-turn playback,
  procedural sounds with mute. Keyboard: 1–9, arrows+Enter, E/Space, D, H,
  M, Esc. Mouse fully supported.
- Deterministic: mulberry32 seeded RNG only; no wall-clock or unseeded
  randomness anywhere in game code or main.ts.

## Layout

- `main.ts` — hand-in: copies `game/` + `screenshots/` to the output dir,
  writes `dossier.json` via `buildDossier` with the scorer's caps.
  (Written early, then revised with input validation + a summary log line.)
- `vendor/makefun-game.ts` — kit copy, unchanged
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- `game/index.html`, `game/style.css`, `game/src/{rng,cards,enemies,relics,map,combat,art,audio,render,main}.js`
- `serve.ts` — local static server on :8080.
- `dev/` — test tooling (not shipped in the dossier): `test-combat.mjs`,
  `simulate.mjs`, `shots.mjs`, `playtest.mjs`.
- `screenshots/` — 01-cover-combat.jpg (cover), 02-map.jpg, 03-reward.jpg,
  04-boss.jpg. Staged via `?shot=1..4`, rendered in headless Chrome at
  1280×720, JPEG ≤256 KiB each. All four visually inspected and iterated.
- `LICENSE` (MIT + SPDX line), `.makefun/owner.json` (wallet
  G3aPUZMsYVGtiwTHYPbsDyPHiStVqivhEJcderrPg7oo), `README.md` with badges.

## Test results

- `node dev/test-combat.mjs` — 20/20 checks pass: energy spend/refusal,
  Block absorption, Exposed/Dimmed/Might math, Scorched ticks, intent
  execution, reshuffle, win/lose, Phoenix Feather revive, powers,
  Paper Avalanche, reward distinctness, map boss-reachability (30 seeds),
  relic aggregation, same-seed determinism, combat termination.
- `node dev/simulate.mjs 60` — greedy bot full runs: 25 wins (42%),
  median death floor 16 (the boss). Challenging but winnable.
- `node dev/playtest.mjs` — CDP-driven real play in headless Chrome:
  title → help/deck overlays → map → combat with targeting and end-turn →
  3 reward screens, reached floor 6, zero console errors.
- `node dev/shots.mjs` — all 4 screenshots captured; console clean on
  title + all staged screens; DOM content assertions pass.
- `main.ts` run twice into two dirs: `diff -r` identical; dossier.json
  820,999 bytes (cap 1.5 MiB). Dossier text hits the 163,840-byte cap with
  only the tail of style.css truncated (0 source files omitted; all JS
  included in full).
- Gate-style checks: no http/https references in game/ (only an internal
  SVG `url(#…)` fragment), index.html 689 bytes, screenshots 1280×720
  JPEG 89–136 KiB, vendor sha256 verified unchanged.

## Known weaknesses

- Enemy/player art is bold flat SVG silhouettes — readable and characterful,
  but simpler than painted art.
- The greedy-bot balance (42% wins) implies skilled humans win more often;
  the boss remains the main wall (most bot deaths are on floor 16).
- Card hover preview relies on lift/scale rather than a separate zoom pane.
