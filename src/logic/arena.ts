/**
 * Combat room (Sala de combate) rules: which flexymon the player may fight with and which ones may be
 * fought as rivals. Pure data in, plain arrays out; no Phaser. The ArenaScene (`src/scenes/arena-scene.ts`)
 * reads these to build its two pick menus.
 *
 * - Rivals are the species flagged `arena: true` in `flexymon.json` (the custom "person" flexymon).
 * - Fighters (the player's side) are every species, so any flexymon can spar against any rival.
 *
 * Both lists keep the species in the order of `flexymon.json`.
 */
import type { Species } from '../data/schemas';

/** The species offered as rivals in the room: those flagged `arena: true`, in file order. */
export function arenaRivals(flexymon: ReadonlyMap<string, Species>): Species[] {
  return [...flexymon.values()].filter((s) => s.arena === true);
}

/** The species the player may fight with: every species, in file order. */
export function arenaFighters(flexymon: ReadonlyMap<string, Species>): Species[] {
  return [...flexymon.values()];
}
