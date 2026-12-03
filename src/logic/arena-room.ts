/**
 * Combat-room (Sala de combate) layout and rules: a single screen-sized room you walk around after
 * picking a character. Pure — no Phaser; the scene draws the result. The pickable characters and the
 * rivals are the custom flexymon flagged `arena: true` (see `arena.ts`).
 *
 * Option A: once you pick a character, the OTHER arena species stand in the room as rivals (you never
 * fight a copy of yourself). Walk up to one and talk to fight it; see `arena-scene.ts`.
 */
import type { Facing, Species } from '../data/schemas';
import type { Point } from './npc-state';
import { arenaRoster } from './arena';

/** The room is exactly one screen (no scrolling): 16 × 9 tiles. */
export const ROOM_SIZE = { cols: 16, rows: 9 } as const;

/** An inclusive tile rectangle (both corners walkable). */
export interface RoomRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The walkable floor (inclusive). It stops above the bottom rows so characters are never hidden behind
 * the dialogue box (80 px ≈ 2.5 tiles), and inside the side/top walls.
 */
export const ROOM_FLOOR: RoomRect = { x0: 2, y0: 1, x1: 13, y1: 5 };

/** Where the chosen character starts: bottom-centre of the floor, looking up into the room. */
export const ROOM_SPAWN: { x: number; y: number; facing: Facing } = { x: 8, y: 5, facing: 'up' };

/**
 * Tiles rivals stand on, filled in roster order. The first is straight above {@link ROOM_SPAWN}; the
 * rest spread across the top, then a second row, so 1–7 rivals are laid out tidily. All face `down`
 * (towards the player) until talked to.
 */
export const RIVAL_SLOTS: readonly Point[] = [
  { x: 8, y: 1 },
  { x: 4, y: 1 },
  { x: 12, y: 1 },
  { x: 6, y: 3 },
  { x: 10, y: 3 },
  { x: 3, y: 3 },
  { x: 13, y: 3 },
];

/** A rival placed in the room. */
export interface RivalPlacement {
  species: Species;
  x: number;
  y: number;
  facing: Facing;
}

/**
 * The rivals for a chosen fighter: every arena species except that fighter (option A), in
 * `flexymon.json` order.
 */
export function roomRivals(fighterId: string, flexymon: ReadonlyMap<string, Species>): Species[] {
  return arenaRoster(flexymon).filter((s) => s.id !== fighterId);
}

/**
 * Put `rivals` on the room's slots, in order. Rivals past the available slots are dropped (the room
 * only has so much space); with the four custom flexymon only three ever appear, so this never happens.
 */
export function placeRivals(rivals: readonly Species[]): RivalPlacement[] {
  return rivals.slice(0, RIVAL_SLOTS.length).map((species, i) => {
    const slot = RIVAL_SLOTS[i]!;
    return { species, x: slot.x, y: slot.y, facing: 'down' as Facing };
  });
}

/** True if tile (x, y) cannot be entered: outside the floor, or a tile something already occupies. */
export function roomBlocked(x: number, y: number, occupied: readonly Point[]): boolean {
  const f = ROOM_FLOOR;
  if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) return true;
  return occupied.some((p) => p.x === x && p.y === y);
}

/**
 * The lines a rival says before a fight: its `taunt.lines` (one or two), or a single generic line built
 * by `fallback` when it has no taunt yet (so a new arena species still works).
 */
export function tauntLines(species: Species, fallback: (name: string) => string): string[] {
  const lines = species.taunt?.lines;
  return lines && lines.length > 0 ? [...lines] : [fallback(species.name)];
}
