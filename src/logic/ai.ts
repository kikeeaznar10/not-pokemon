/**
 * Opponent AI (docs/GAME-RULES.md › Opponent AI).
 * - Wild: a random attack, equal chance (`rng.pick`).
 * - NPC enemy: below `NPC_LOW_HP` of max HP with a heal attack → heals (first heal attack in its list).
 *   Otherwise the damage attack with the highest `power × accuracy` (first one on a tie). No damage
 *   attack → a random one. NPCs never use items or switch.
 * - Arena (Sala de combate): a random attack weighted by effect type (`ARENA_WEIGHT_*`), so every move and its
 *   sound gets used but not senselessly — damage more often than a buff/debuff, a heal or an HP swap only when not
 *   at full HP (except a heal with a `transform`, which is used anyway to reach the attack it turns into).
 */
import type { Rng } from '../core/rng';
import type { Attack } from '../data/schemas';
import { ARENA_WEIGHT_DAMAGE, ARENA_WEIGHT_HEAL, ARENA_WEIGHT_SUPPORT, NPC_LOW_HP } from './constants';

/** Who the AI is playing for. */
export type OpponentKind = 'wild' | 'npc' | 'arena';

/** What the AI needs to know: its attacks (in species order) and its HP. */
export interface AiInput {
  kind: OpponentKind;
  attacks: readonly Attack[];
  currentHp: number;
  maxHp: number;
}

/**
 * The weight an arena rival gives an attack: a heal counts for nothing when it is already at full HP, unless it has
 * a `transform` (using it is how the rival reaches the attack it turns into).
 */
function arenaWeight(attack: Attack, input: AiInput): number {
  switch (attack.effect.type) {
    case 'damage':
      return ARENA_WEIGHT_DAMAGE;
    case 'heal':
      return input.currentHp >= input.maxHp && !attack.transform ? 0 : ARENA_WEIGHT_HEAL;
    case 'swap_hp':
      // Swapping from full HP can only lose HP.
      return input.currentHp >= input.maxHp ? 0 : ARENA_WEIGHT_SUPPORT;
    default:
      // buff / debuff
      return ARENA_WEIGHT_SUPPORT;
  }
}

/** Choose the opponent's attack id for this round. Throws if the species has no attacks. */
export function chooseOpponentAttack(input: AiInput, rng: Rng): string {
  const { attacks } = input;
  if (attacks.length === 0) throw new Error('chooseOpponentAttack: no attacks');
  if (input.kind === 'wild') return rng.pick(attacks).id;

  if (input.kind === 'arena') {
    const choices = attacks
      .map((a) => ({ id: a.id, weight: arenaWeight(a, input) }))
      .filter((c) => c.weight > 0);
    // Everything weighed 0 (e.g. only a heal, and at full HP): fall back to a plain random attack.
    return choices.length > 0 ? rng.weighted(choices).id : rng.pick(attacks).id;
  }

  if (input.currentHp < input.maxHp * NPC_LOW_HP) {
    const healer = attacks.find((a) => a.effect.type === 'heal');
    if (healer) return healer.id;
  }
  let best: Attack | null = null;
  let bestScore = -1;
  for (const a of attacks) {
    if (a.effect.type !== 'damage') continue;
    const score = a.effect.power * a.accuracy;
    if (score > bestScore) {
      best = a;
      bestScore = score;
    }
  }
  return best ? best.id : rng.pick(attacks).id;
}
