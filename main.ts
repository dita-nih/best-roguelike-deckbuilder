// Ember Archive — hand-in program for the make.fun roguelike deckbuilder bounty.
//
// Node 22, standard library only. It copies this repository's game/ and screenshots/
// folders to the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally)
// and writes dossier.json there with buildDossier from the vendored make.fun library,
// so the judge reads exactly the files this repository ships.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: text_max_bytes shapes the dossier text; the rest refuse an entry
// the gate would refuse (more than 4 screenshots or one over 256 KiB; more than 993
// entries in game/, over 48 MiB of game files, or a game/ path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  // Fail with a sentence a human can act on when the entry is incomplete,
  // instead of a bare filesystem error from deep inside the copy.
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new Error('game/index.html is missing: build the game before handing it in');
  }
  if (!existsSync(join(here, 'screenshots'))) {
    throw new Error('screenshots/ is missing: add 3 or 4 screenshots (the first by name is the cover)');
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: handed in game/ + screenshots/ and wrote dossier.json (${dossier.length} bytes) to ${out}`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(`main.ts: hand-in failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
}
