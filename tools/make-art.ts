/**
 * `npm run art` — draws the game's styled sprites (see `docs/ART.md` and
 * `tools/art/`) at the asset paths the content JSON names, replacing the labelled placeholder squares:
 * - `assets/sprites/player.png` and every `assets/sprites/npcs/<name>.png`: 64 × 128 character sheets
 *   (`tools/art/characters.ts`; a sprite name without a hand-picked look gets one made from its name);
 * - `assets/sprites/flexymon/<id>_front.png` / `_back.png` (64 × 64) and `_icon.png` (16 × 16)
 *   (`tools/art/flexymon.ts`; ids without hand-made art get a generic blob creature);
 * - `assets/sprites/items/<id>.png` (16 × 16), `assets/sprites/car/*.png` (96 × 40), the combat room's clock-in
 *   machine `assets/sprites/arena/fichaje.png` (32 × 32) and the title picture
 *   (`intro.json › titleImage`, 512 × 288) (`tools/art/sprites.ts`).
 *
 * Any other PNG path is left alone. Like the other tools it never overwrites an existing file: pass `--force` to
 * redraw everything (after changing the art code), or `--dry-run` to list what would be written.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawCharacterSheet, lookFor, PERSON_LOOKS, PLAYER_LOOK } from './art/characters';
import { drawFlexymon, drawFlexymonIcon, SUPPLIED_SPECIES } from './art/flexymon';
import { drawPersonSheet } from './art/people';
import { drawCar, drawClockIn, drawItem, drawTitle } from './art/sprites';
import { readAssetPaths, TITLE_IMAGE } from './make-placeholders';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = join(ROOT, 'public');
/** The player sheet (not named in any content file; see `src/world/player.ts › PLAYER_SPRITE`). */
export const PLAYER_PATH = 'assets/sprites/player.png';
/** The combat room's clock-in machine (`arena.json › clock.image`). */
export const CLOCK_IN_PATH = 'assets/sprites/arena/fichaje.png';

/** The styled art for an asset path, or null if the art tool does not draw that path. */
export function artFor(assetPath: string): Buffer | null {
  const name = basename(assetPath, '.png');
  if (!assetPath.endsWith('.png')) return null;
  if (assetPath === PLAYER_PATH) return drawCharacterSheet(PLAYER_LOOK);
  if (assetPath === TITLE_IMAGE) return drawTitle();
  if (assetPath.startsWith('assets/sprites/npcs/')) return drawCharacterSheet(lookFor(name));
  if (assetPath.startsWith('assets/sprites/items/')) return drawItem(name);
  if (assetPath.startsWith('assets/sprites/car/')) return drawCar();
  if (assetPath === CLOCK_IN_PATH) return drawClockIn();
  if (assetPath.startsWith('assets/sprites/flexymon/')) {
    const m = /^(.*)_(front|back|icon|overworld)$/.exec(name);
    if (!m) return null;
    const [, id, kind] = m;
    // The combat-room "person" flexymon get a walk sheet: hand-drawn (`art/people.ts`) when there is one, else a
    // GBA chibi from their look; others have no overworld sprite.
    if (kind === 'overworld') {
      const hand = drawPersonSheet(id!);
      if (hand) return hand;
      const look = PERSON_LOOKS[id!];
      return look ? drawCharacterSheet(look) : null;
    }
    return kind === 'icon' ? drawFlexymonIcon(id!) : drawFlexymon(id!, kind as 'front' | 'back');
  }
  return null;
}

/** True for a flexymon sprite whose PNG was supplied by hand: it is never regenerated, not even with `--force`. */
function isSuppliedFlexymon(assetPath: string): boolean {
  const m = /^assets\/sprites\/flexymon\/(.*)_(front|back|icon)\.png$/.exec(assetPath);
  return m !== null && SUPPLIED_SPECIES.has(m[1]!);
}

/** Run the tool; returns the asset paths written (or that would be written with `dryRun`). */
export function makeArt(force: boolean, dryRun = false): string[] {
  const written: string[] = [];
  for (const assetPath of [PLAYER_PATH, ...readAssetPaths()]) {
    const file = join(PUBLIC_DIR, assetPath);
    if (existsSync(file) && (!force || isSuppliedFlexymon(assetPath))) continue;
    const png = artFor(assetPath);
    if (!png) continue;
    written.push(assetPath);
    if (dryRun) continue;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, png);
  }
  return written;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dryRun = process.argv.includes('--dry-run');
  const written = makeArt(process.argv.includes('--force'), dryRun);
  for (const rel of written) process.stdout.write(`${dryRun ? 'would write' : 'wrote'} public/${rel}\n`);
  process.stdout.write(written.length ? `${written.length} file(s).\n` : 'Nothing to write (use --force).\n');
}
