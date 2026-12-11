import { describe, expect, it } from 'vitest';
import { chooseOpponentAttack } from '../../src/logic/ai';
import type { Attack } from '../../src/data/schemas';
import { gameData, scriptedRng } from './helpers';

const data = gameData();
const atk = (id: string): Attack => data.attacks.get(id) as Attack;
const portatilAttacks = ['compilar', 'pantallazo_azul', 'actualizacion'].map(atk);
const none = scriptedRng({});

describe('opponent AI', () => {
  it('wild: a random attack with rng.pick (equal chance)', () => {
    const input = { kind: 'wild' as const, attacks: portatilAttacks, currentHp: 1, maxHp: 40 };
    expect(chooseOpponentAttack(input, scriptedRng({ pick: [1] }))).toBe('pantallazo_azul');
    expect(chooseOpponentAttack(input, scriptedRng({ pick: [2] }))).toBe('actualizacion');
  });

  it('NPC below 25% HP with a heal attack heals', () => {
    expect(
      chooseOpponentAttack({ kind: 'npc', attacks: portatilAttacks, currentHp: 9, maxHp: 40 }, none),
    ).toBe('actualizacion');
  });

  it('NPC at exactly 25% does not heal; uses the best power × accuracy damage attack', () => {
    expect(
      chooseOpponentAttack({ kind: 'npc', attacks: portatilAttacks, currentHp: 10, maxHp: 40 }, none),
    ).toBe('compilar');
    // compilar 40 × 95 = 3800 vs pulsacion 35 × 100 = 3500
    expect(
      chooseOpponentAttack(
        { kind: 'npc', attacks: [atk('pulsacion'), atk('compilar')], currentHp: 40, maxHp: 40 },
        none,
      ),
    ).toBe('compilar');
  });

  it('NPC low on HP without a heal attack still attacks', () => {
    expect(
      chooseOpponentAttack(
        { kind: 'npc', attacks: [atk('rueda_scroll'), atk('pulsacion')], currentHp: 1, maxHp: 30 },
        none,
      ),
    ).toBe('pulsacion');
  });

  it('NPC with no damage attack picks a random one', () => {
    const attacks = [atk('rueda_scroll'), atk('atajo_teclado')];
    expect(
      chooseOpponentAttack({ kind: 'npc', attacks, currentHp: 30, maxHp: 30 }, scriptedRng({ pick: [1] })),
    ).toBe('atajo_teclado');
  });

  it('arena picks among the weighted attacks with rng.weighted', () => {
    // actualizacion is a heal, compilar a damage attack. Below full HP both weigh in; weighted index 0 = the first.
    const attacks = [atk('actualizacion'), atk('compilar')];
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks, currentHp: 20, maxHp: 40 },
        scriptedRng({ weighted: [0] }),
      ),
    ).toBe('actualizacion');
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks, currentHp: 20, maxHp: 40 },
        scriptedRng({ weighted: [1] }),
      ),
    ).toBe('compilar');
  });

  it('arena does not offer a heal at full HP (it is weighed out)', () => {
    // At full HP the heal is dropped, so the only weighted choice is the damage attack, whatever the order.
    const attacks = [atk('actualizacion'), atk('compilar')];
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks, currentHp: 40, maxHp: 40 },
        scriptedRng({ weighted: [0] }),
      ),
    ).toBe('compilar');
  });

  it('arena still offers a heal with a transform at full HP (it leads to the attack it turns into)', () => {
    const drink: Attack = { ...atk('actualizacion'), transform: { uses: 2, into: 'compilar', message: 'x' } };
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks: [drink, atk('compilar')], currentHp: 40, maxHp: 40 },
        scriptedRng({ weighted: [0] }),
      ),
    ).toBe('actualizacion');
  });

  it('arena weighs out an HP swap at full HP, and offers it when hurt', () => {
    const swap: Attack = { ...atk('compilar'), id: 'swap', target: 'enemy', effect: { type: 'swap_hp' } };
    const attacks = [swap, atk('compilar')];
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks, currentHp: 40, maxHp: 40 },
        scriptedRng({ weighted: [0] }),
      ),
    ).toBe('compilar');
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks, currentHp: 10, maxHp: 40 },
        scriptedRng({ weighted: [0] }),
      ),
    ).toBe('swap');
  });

  it('arena falls back to a random attack when every weight is 0 (only a heal, at full HP)', () => {
    expect(
      chooseOpponentAttack(
        { kind: 'arena', attacks: [atk('actualizacion')], currentHp: 40, maxHp: 40 },
        scriptedRng({ pick: [0] }),
      ),
    ).toBe('actualizacion');
  });

  it('throws without attacks', () => {
    expect(() => chooseOpponentAttack({ kind: 'wild', attacks: [], currentHp: 1, maxHp: 1 }, none)).toThrow();
  });
});
