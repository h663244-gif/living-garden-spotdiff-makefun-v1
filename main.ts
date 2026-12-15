// Living Garden — hand-in program for make.fun's spot-the-difference bounty.
//
// The game is the static site under game/ (index.html plus ES modules, no build
// step, no network): two living pictures, 480 procedurally grown scenes,
// 36 kinds of sneaky change, 60 levels. This program copies game/ and
// screenshots/ from beside this file into the output directory (/output in
// the grader, or MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there
// with the vendored make.fun library, under the scorer's caps.
//
// Before copying it preflights the entry the way the gate will read it —
// game/index.html present, 3–4 screenshots, each a PNG or JPEG of at most
// 256 KiB — and refuses with a named reason instead of handing in a dossier
// the scorer would reject. It is deterministic: two runs over the same
// repository write byte-identical output (no timestamps, no randomness).
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game tree limits that share the output directory's entry cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every reason this entry would be refused, checked before anything is copied. */
function preflight(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens, at game/ root)');
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (it holds 3 or 4 PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} files (the gate wants 3 or 4)`);
  }
  for (const name of shots) {
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > caps.screenshots!.max_bytes) {
      problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const problem of problems) console.error(`Living Garden: ${problem}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`Living Garden: dossier.json written to ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`Living Garden: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
