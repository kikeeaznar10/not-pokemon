/**
 * Schema for `public/data/arena.json`: the combat room (Sala de combate) — the town map it is played on, where the
 * chosen character appears, and the patrol routes the rivals walk.
 *
 * - `map`: a zone id (checked against zones.json); `spawn`: the player's tile and facing on it.
 * - `routes`: one per rival, given in order (the first rival walks the first route…). A route is a closed loop of
 *   `path` points walked in order and back to the first; every leg (each point to the next, the last back to the
 *   first) must be a straight line, so two points make a back-and-forth walk. The rival starts on the first point and
 *   waits a random `waitMs` [min, max] at every point. The tiles themselves are checked against the map at load
 *   (`src/data/map-checks.ts`), and there must be a route for every rival (`src/data/cross-refs.ts`).
 * - Route starts are distinct and none is the player's spawn, so nobody starts on someone else's tile.
 * - `healer`: the tiles of the Horno Isa's door — A while facing one heals the character fully. `board`: the tiles of
 *   the "Empleado del mes" board — A while facing one reads it. `respawn`: where a character that lost wakes up,
 *   healed (in front of the Horno Isa). Each must be on the map; `respawn` must be walkable (`map-checks.ts`).
 * - `boss` (optional): the final boss — a species (it need not be `arena: true`) that appears standing on `stand` once
 *   the run has beaten every walking rival; beating it makes you Empleado del mes. `stand` must be on the map; the
 *   player talks to it from the tile it faces.
 * - `clock` (optional): the clock-in machine on the Ahora wall. `tiles`: where it hangs (A while facing one clocks
 *   in; each must be on the map); `image`: its picture, drawn over each tile. With a machine, no duel starts until
 *   the run has clocked in: talking to a rival or the boss shows `email` instead (the reminder from management —
 *   `from`, `to`, `date`, `subject`, `body` paragraphs, `signature` lines, `avatar` picture).
 */
import { z } from 'zod';
import {
  facingSchema,
  idSchema,
  imagePathSchema,
  textSchema,
  tileCoordSchema,
  tilePointSchema,
} from './common';

/** One patrol route: a closed loop of straight legs, with a wait at every point. */
export const routeSchema = z
  .strictObject({
    path: z.array(tilePointSchema).min(2, 'needs at least 2 points'),
    waitMs: z.tuple([z.int().min(0), z.int().min(0)]),
  })
  .superRefine((r, ctx) => {
    if (r.waitMs[0] > r.waitMs[1])
      ctx.addIssue({ code: 'custom', path: ['waitMs'], message: 'min must not be greater than max' });
    r.path.forEach((p, i) => {
      const next = r.path[(i + 1) % r.path.length]!;
      if (p.x === next.x && p.y === next.y)
        ctx.addIssue({ code: 'custom', path: ['path', i], message: 'is the same tile as the next point' });
      else if (p.x !== next.x && p.y !== next.y)
        ctx.addIssue({
          code: 'custom',
          path: ['path', i],
          message: 'every leg (to the next point, and the last back to the first) must be a straight line',
        });
    });
  });

/** The clock-in machine and the email shown when a duel is tried before clocking in. */
export const clockSchema = z.strictObject({
  tiles: z.array(tilePointSchema).min(1, 'needs at least one tile'),
  image: imagePathSchema,
  email: z.strictObject({
    from: textSchema,
    to: textSchema,
    date: textSchema,
    subject: textSchema,
    avatar: imagePathSchema,
    body: z.array(textSchema).min(1, 'needs at least one paragraph'),
    signature: z.array(textSchema),
  }),
});

/** The whole file. */
export const arenaFileSchema = z
  .strictObject({
    map: idSchema,
    spawn: z.strictObject({ x: tileCoordSchema, y: tileCoordSchema, facing: facingSchema }),
    routes: z.array(routeSchema).min(1, 'needs at least one route'),
    healer: z.array(tilePointSchema).min(1, 'needs at least one tile'),
    board: z.array(tilePointSchema).min(1, 'needs at least one tile'),
    respawn: z.strictObject({ x: tileCoordSchema, y: tileCoordSchema, facing: facingSchema }),
    boss: z
      .strictObject({
        species: idSchema,
        stand: z.strictObject({ x: tileCoordSchema, y: tileCoordSchema, facing: facingSchema }),
      })
      .optional(),
    clock: clockSchema.optional(),
  })
  .superRefine((a, ctx) => {
    const seen = new Set<string>([`${a.spawn.x},${a.spawn.y}`]);
    a.routes.forEach((r, i) => {
      const start = r.path[0];
      if (!start) return;
      const key = `${start.x},${start.y}`;
      if (seen.has(key))
        ctx.addIssue({
          code: 'custom',
          path: ['routes', i, 'path', 0],
          message: 'starts on the spawn or on another route start',
        });
      seen.add(key);
    });
  });

export type Route = z.infer<typeof routeSchema>;
export type Arena = z.infer<typeof arenaFileSchema>;
export type ArenaClock = z.infer<typeof clockSchema>;
