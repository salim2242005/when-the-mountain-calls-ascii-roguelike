// When the Mountain Calls: the ASCII roguelike — hand-in program.
//
// Node 22, standard library only. It copies the game (game/) and its
// screenshots (screenshots/) into the output directory and writes the
// dossier (dossier.json) the kit library builds from those two, so the
// gate can rebuild the same bytes and compare.
//
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
//
// With no MAKEFUN_OUTPUT_DIR it writes to /output, the directory the
// grader hands it.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The caps the bounty gate hands buildDossier: the source text cap,
// at most 4 screenshots of at most 256 KiB each, at most 993 entries
// and 48 MiB under game/, paths at most 1000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// The repository root is the directory this file lives in; the sandbox
// mounts it read-only as /bot and hands us a writable /output.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Copy one directory tree, clearing a stale copy first so a rerun
// never leaves files from an older hand-in behind.
function copyTree(name: string): void {
  const from = join(REPO_ROOT, name);
  const to = join(OUT_DIR, name);
  if (!existsSync(from) || !statSync(from).isDirectory()) {
    throw new Error(`main: ${name}/ is missing from the repository`);
  }
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

// Check the copied hand-in before the dossier is built, so a bad
// copy fails here with a plain message instead of deep in the library.
function verifyHandIn(): void {
  const index = join(OUT_DIR, 'game', 'index.html');
  if (!existsSync(index) || !statSync(index).isFile()) {
    throw new Error('main: game/index.html did not reach the output directory');
  }
  const shots = readdirSync(join(OUT_DIR, 'screenshots'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name);
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`main: screenshots/ holds ${shots.length} images, expected 3 or 4`);
  }
  console.log(`copied game/ and ${shots.length} screenshots (${shots.join(', ')})`);
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  verifyHandIn();

  const dossier = buildDossier(OUT_DIR, CAPS);
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
  const sha256 = createHash('sha256').update(dossier).digest('hex');
  console.log(`hand-in written to ${OUT_DIR}`);
  console.log(`dossier.json: ${dossier.length} bytes, sha256 ${sha256}`);
}

main();
