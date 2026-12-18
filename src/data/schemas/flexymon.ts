/** Schema for `public/data/flexymon.json`: every species (name, sprites, cry, base stats, 1–3 attacks). */
import { z } from 'zod';
import { idSchema, imagePathSchema, soundPathSchema, textSchema } from './common';

const statSchema = z.int().min(1).max(999);

/** Base stats: whole numbers 1–999. */
export const statsSchema = z.strictObject({
  hp: statSchema,
  attack: statSchema,
  defense: statSchema,
  speed: statSchema,
});

/**
 * Two lines a combat-room rival says before fighting, plus an optional one-shot sound clip played when
 * it speaks (on top of the typing voice, which is the species `cry`). 1–2 lines.
 */
export const tauntSchema = z.strictObject({
  lines: z.array(textSchema).min(1, 'needs 1 or 2 lines').max(2, 'needs 1 or 2 lines'),
  sound: soundPathSchema.optional(),
  /** Said instead of `lines` when the character you play has already beaten this one (a rematch). 1–2 lines. */
  rematch: z.array(textSchema).min(1, 'needs 1 or 2 lines').max(2, 'needs 1 or 2 lines').optional(),
});

/**
 * One species. Sprites: front/back 64×64, icon 16×16; the optional `overworld` is a 64×128 walk sheet
 * (2 columns stand/stride × 4 rows down/left/right/up, like the player's) used when the species walks
 * around the combat room — without one its `front` sprite is shown as a still token.
 */
export const speciesSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  sprite: z.strictObject({
    front: imagePathSchema,
    back: imagePathSchema,
    icon: imagePathSchema,
    overworld: imagePathSchema.optional(),
    /** Optional big full-body picture (any size, transparent background) for the character select and title. */
    portrait: imagePathSchema.optional(),
  }),
  cry: soundPathSchema,
  stats: statsSchema,
  attacks: z.array(idSchema).min(1, 'needs 1 to 3 attacks').max(3, 'needs 1 to 3 attacks'),
  /** When true, this species takes part in the combat room (Sala de combate) as a pickable character and
   * a rival. Defaults to false. */
  arena: z.boolean().optional(),
  /** With `arena`, the character is locked: shown last on the combat room's picker, greyed out with a padlock, and
   * neither pickable nor a rival walking the town. Defaults to false. */
  arenaLocked: z.boolean().optional(),
  /** What this character says before a combat-room fight (two messages); see {@link tauntSchema}. */
  taunt: tauntSchema.optional(),
});

/** The whole file: an array of species. */
export const flexymonFileSchema = z.array(speciesSchema);

export type Stats = z.infer<typeof statsSchema>;
export type Species = z.infer<typeof speciesSchema>;
export type Taunt = z.infer<typeof tauntSchema>;
