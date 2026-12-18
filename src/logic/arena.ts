/**
 * Combat room (Sala de combate) rules: which flexymon the player may fight with and which ones may be
 * fought as rivals. Pure data in, plain arrays out; no Phaser. The ArenaScene (`src/scenes/arena-scene.ts`)
 * reads these to build its two pick menus.
 *
 * Only the custom flexymon (those flagged `arena: true` in `flexymon.json`) take part in the room — both as the
 * player's fighter and as the rival. The built-in species (Portátil, Ratón…) are not offered. A character also flagged
 * `arenaLocked` takes no part: the picker only shows it, locked, after the others ({@link arenaLocked}). Every list
 * keeps the species in the order of `flexymon.json`.
 */
import type { Species } from '../data/schemas';

/** The species that take part in the combat room: those flagged `arena: true` and not `arenaLocked`, in file order. */
export function arenaRoster(flexymon: ReadonlyMap<string, Species>): Species[] {
  return [...flexymon.values()].filter((s) => s.arena === true && s.arenaLocked !== true);
}

/** The locked characters (`arena` and `arenaLocked`), in file order: shown last on the picker, never playable. */
export function arenaLocked(flexymon: ReadonlyMap<string, Species>): Species[] {
  return [...flexymon.values()].filter((s) => s.arena === true && s.arenaLocked === true);
}

/** The species offered as rivals in the room (the arena roster). */
export function arenaRivals(flexymon: ReadonlyMap<string, Species>): Species[] {
  return arenaRoster(flexymon);
}

/** The species the player may fight with (the arena roster — only the custom flexymon, not the built-in ones). */
export function arenaFighters(flexymon: ReadonlyMap<string, Species>): Species[] {
  return arenaRoster(flexymon);
}
