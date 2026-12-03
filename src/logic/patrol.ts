/**
 * Patrol routes for the combat room's rivals (`arena.json › routes`). Pure: the scene asks what to do whenever a
 * rival stands still (no step in progress) and performs the step it is given.
 *
 * Rules:
 * - A route is a closed loop of points joined by straight legs; the rival starts on the first point, heading for
 *   the second, and walks back to the first after the last (two points = back and forth).
 * - It walks one tile at a time towards the point it is heading for. On reaching a point it waits a random
 *   `rng.int(waitMs[0], waitMs[1])` ms (one `int` roll per point reached; also one on {@link createPatrol}), then
 *   heads for the next one.
 * - It holds still while the player is within {@link ARENA_HOLD_DISTANCE} tiles (Manhattan), so walking up to a rival
 *   stops it. A wait still runs down meanwhile.
 * - A blocked next tile (the player, another rival, anything the caller's `blocked` says) is never entered: the rival
 *   just waits and tries again on a later update.
 */
import type { Rng } from '../core/rng';
import { ARENA_HOLD_DISTANCE } from './constants';
import type { Point } from './npc-state';

/** One route (`arena.json › routes[i]`). */
export interface PatrolRoute {
  path: readonly Point[];
  waitMs: readonly [number, number];
}

/** Where a rival is in its route. */
export interface Patrol {
  /** Index in `path` of the point it is heading for. */
  target: number;
  /** Time left to wait before moving on (ms). */
  waitMs: number;
}

/** What {@link updatePatrol} needs to know about the world this update. */
export interface PatrolInput {
  /** The rival's tile (it is standing still). */
  at: Point;
  /** The player's tile. */
  player: Point;
  /** True if (x, y) cannot be entered now. */
  blocked: (x: number, y: number) => boolean;
}

/** A rival on the first point of `route`, heading for the second after a first wait. */
export function createPatrol(route: PatrolRoute, rng: Rng): Patrol {
  return { target: 1 % route.path.length, waitMs: rng.int(route.waitMs[0], route.waitMs[1]) };
}

/** The tile one step from `from` towards `to` (x first if both differ), or `null` when they are the same tile. */
export function stepToward(from: Point, to: Point): Point | null {
  if (from.x !== to.x) return { x: from.x + Math.sign(to.x - from.x), y: from.y };
  if (from.y !== to.y) return { x: from.x, y: from.y + Math.sign(to.y - from.y) };
  return null;
}

/** Manhattan distance between two tiles. */
export function tileDistance(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Advance a standing rival by `dtMs`. Returns its new patrol state and the adjacent tile to step onto now, or
 * `null` to stay put this update (waiting, holding for the player, just arrived, or blocked).
 */
export function updatePatrol(
  patrol: Patrol,
  route: PatrolRoute,
  dtMs: number,
  input: PatrolInput,
  rng: Rng,
): { patrol: Patrol; step: Point | null } {
  if (patrol.waitMs > 0)
    return { patrol: { ...patrol, waitMs: Math.max(0, patrol.waitMs - dtMs) }, step: null };
  if (tileDistance(input.at, input.player) <= ARENA_HOLD_DISTANCE) return { patrol, step: null };
  const goal = route.path[patrol.target];
  if (!goal) return { patrol, step: null };
  const step = stepToward(input.at, goal);
  if (step === null) {
    // Arrived: pause here, then head for the next point (back to the first after the last).
    const next = {
      target: (patrol.target + 1) % route.path.length,
      waitMs: rng.int(route.waitMs[0], route.waitMs[1]),
    };
    return { patrol: next, step: null };
  }
  if (input.blocked(step.x, step.y)) return { patrol, step: null };
  return { patrol, step };
}
