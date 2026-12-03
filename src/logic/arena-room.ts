/**
 * Combat-room (Sala de combate) rules: who the rivals are and where they walk. Pure — no Phaser; the scene draws
 * the town map (`arena.json › map`) and the characters. The pickable characters and the rivals are the custom
 * flexymon flagged `arena: true` (see `arena.ts`).
 *
 * Option A: once you pick a character, the OTHER arena species walk the town as rivals (you never fight a copy of
 * yourself). Each rival patrols one route of `arena.json` (`src/logic/patrol.ts`); walk up to one and talk to fight
 * it. See `arena-scene.ts`.
 */
import type { Facing, Species } from '../data/schemas';
import { arenaRoster } from './arena';
import type { PatrolRoute } from './patrol';

/** A rival put on its route: it starts on the route's first point, facing the second. */
export interface RivalPlacement {
  species: Species;
  route: PatrolRoute;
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

/** The way to face to look from `from` along the first leg towards `to` (`down` when they are the same tile). */
export function facingAlong(from: { x: number; y: number }, to: { x: number; y: number }): Facing {
  if (to.x > from.x) return 'right';
  if (to.x < from.x) return 'left';
  if (to.y < from.y) return 'up';
  return 'down';
}

/**
 * Give each rival a route, in order (first rival → first route…). Rivals past the routes are left out; the load
 * checks (`src/data/cross-refs.ts`) require a route for every rival, so with valid content this never happens.
 */
export function assignRoutes(rivals: readonly Species[], routes: readonly PatrolRoute[]): RivalPlacement[] {
  return rivals.flatMap((species, i) => {
    const route = routes[i];
    const start = route?.path[0];
    if (!route || !start) return [];
    const next = route.path[1] ?? start;
    return [{ species, route, x: start.x, y: start.y, facing: facingAlong(start, next) }];
  });
}

/**
 * The lines a rival says before a fight: its `taunt.lines` (one or two), or a single generic line built
 * by `fallback` when it has no taunt yet (so a new arena species still works).
 */
export function tauntLines(species: Species, fallback: (name: string) => string): string[] {
  const lines = species.taunt?.lines;
  return lines && lines.length > 0 ? [...lines] : [fallback(species.name)];
}

/**
 * The lines a rival says when the character you play has already beaten it (`beaten`): its `taunt.rematch` when it
 * has one, else the usual {@link tauntLines}.
 */
export function rivalLines(species: Species, beaten: boolean, fallback: (name: string) => string): string[] {
  const rematch = species.taunt?.rematch;
  return beaten && rematch && rematch.length > 0 ? [...rematch] : tauntLines(species, fallback);
}
