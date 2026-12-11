/**
 * Schema for `public/data/attacks.json`. Effect types: damage (power 1–200), heal (percent 1–100),
 * buff/debuff (stat, percent 1–100, turns 1–9), swap_hp (the user and the foe swap their current HP). Rule: heal and
 * buff target `self`; damage, debuff and swap_hp target `enemy`. A buff/debuff attack may carry an `effectMessage`: the text shown instead of the generic
 * "stat sube / baja" message when the effect lands (`{name}`, `{stat}` and `{turns}` are filled in).
 * Any attack may add a `bonus` self buff (on a buff attack, of a different stat than the buff's own). Any attack may
 * add `recoil`: the percent of the user's max HP it loses when the attack hits, and with it a `recoilMessage` shown
 * instead of the generic one (`{name}` is filled in). A self-target attack may add
 * `overuse`: what happens when the same flexymon repeats it in one battle (docs/GAME-RULES.md › Overuse). Any attack
 * may add `transform`: after `uses` uses in one battle it turns into the attack `into` (docs/GAME-RULES.md ›
 * Transforming attacks).
 */
import { z } from 'zod';
import { idSchema, modStatSchema, soundPathSchema, textSchema } from './common';

const percentSchema = z.int().min(1).max(100);
const turnsSchema = z.int().min(1).max(9);

/** Effect of an attack, discriminated by `type`. */
export const attackEffectSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('damage'), power: z.int().min(1).max(200) }),
  z.strictObject({ type: z.literal('heal'), percent: percentSchema }),
  z.strictObject({
    type: z.literal('buff'),
    stat: modStatSchema,
    percent: percentSchema,
    turns: turnsSchema,
  }),
  z.strictObject({
    type: z.literal('debuff'),
    stat: modStatSchema,
    percent: percentSchema,
    turns: turnsSchema,
  }),
  z.strictObject({ type: z.literal('swap_hp') }),
]);

/** The extra self buff of an attack (on a buff attack, of another stat). */
const bonusSchema = z.strictObject({ stat: modStatSchema, percent: percentSchema, turns: turnsSchema });

/** Repeating an attack: use number `uses` shows `message`; every later use only damages the user. */
const overuseSchema = z.strictObject({
  uses: z.int().min(2).max(9),
  message: textSchema,
  selfDamagePercent: percentSchema,
});

/** Turning into another attack: after `uses` uses, the next one shows `message` and is the attack `into`. */
const transformSchema = z.strictObject({
  uses: z.int().min(1).max(9),
  into: idSchema,
  message: textSchema,
});

/** Which target each effect type must use. */
const REQUIRED_TARGET = {
  damage: 'enemy',
  debuff: 'enemy',
  swap_hp: 'enemy',
  heal: 'self',
  buff: 'self',
} as const;

/** One attack. */
export const attackSchema = z
  .strictObject({
    id: idSchema,
    name: textSchema,
    sound: soundPathSchema,
    accuracy: z.int().min(1).max(100),
    target: z.enum(['enemy', 'self']),
    effect: attackEffectSchema,
    effectMessage: textSchema.optional(),
    bonus: bonusSchema.optional(),
    recoil: percentSchema.optional(),
    recoilMessage: textSchema.optional(),
    overuse: overuseSchema.optional(),
    transform: transformSchema.optional(),
  })
  .superRefine((attack, ctx) => {
    if (
      attack.effectMessage !== undefined &&
      attack.effect.type !== 'buff' &&
      attack.effect.type !== 'debuff'
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['effectMessage'],
        message: 'only a buff or debuff attack can have an effectMessage',
      });
    }
    if (
      attack.bonus !== undefined &&
      attack.effect.type === 'buff' &&
      attack.bonus.stat === attack.effect.stat
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['bonus'],
        message: "a buff attack's bonus must raise a different stat",
      });
    }
    if (attack.recoilMessage !== undefined && attack.recoil === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['recoilMessage'],
        message: 'only an attack with recoil can have a recoilMessage',
      });
    }
    if (attack.overuse !== undefined && attack.target !== 'self') {
      ctx.addIssue({
        code: 'custom',
        path: ['overuse'],
        message: 'only a self-target attack can have overuse',
      });
    }
    if (attack.transform !== undefined && attack.overuse !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['transform'],
        message: 'an attack cannot have both transform and overuse',
      });
    }
    if (attack.transform?.into === attack.id) {
      ctx.addIssue({
        code: 'custom',
        path: ['transform', 'into'],
        message: 'an attack cannot turn into itself',
      });
    }
    const required = REQUIRED_TARGET[attack.effect.type];
    if (attack.target !== required) {
      ctx.addIssue({
        code: 'custom',
        path: ['target'],
        message: `a ${attack.effect.type} attack must target "${required}"`,
      });
    }
  });

/** The whole file: an array of attacks. */
export const attacksFileSchema = z.array(attackSchema);

export type AttackEffect = z.infer<typeof attackEffectSchema>;
export type Attack = z.infer<typeof attackSchema>;
