import { describe, expect, it } from 'vitest';
import type { Species } from '../../src/data/schemas';
import { arenaFighters, arenaRivals } from '../../src/logic/arena';

/** A minimal valid species; only `id` and `arena` matter for these rules. */
function sp(id: string, arena?: boolean): Species {
  return {
    id,
    name: id,
    sprite: { front: `${id}_f.png`, back: `${id}_b.png`, icon: `${id}_i.png` },
    cry: `${id}.ogg`,
    stats: { hp: 40, attack: 10, defense: 10, speed: 10 },
    attacks: ['a'],
    ...(arena === undefined ? {} : { arena }),
  };
}

/** A lookup map in insertion order, as the loader builds it. */
function map(...species: Species[]): ReadonlyMap<string, Species> {
  return new Map(species.map((s) => [s.id, s]));
}

describe('arenaRivals', () => {
  it('returns only the species flagged arena, in file order', () => {
    const data = map(sp('portatil'), sp('fran', true), sp('raton', false), sp('manu', true));
    expect(arenaRivals(data).map((s) => s.id)).toEqual(['fran', 'manu']);
  });

  it('is empty when no species is flagged', () => {
    expect(arenaRivals(map(sp('portatil'), sp('raton')))).toEqual([]);
  });
});

describe('arenaFighters', () => {
  it('returns only the flagged species (the custom flexymon), in file order', () => {
    const data = map(sp('portatil'), sp('fran', true), sp('raton'), sp('manu', true));
    expect(arenaFighters(data).map((s) => s.id)).toEqual(['fran', 'manu']);
  });

  it('matches the rival list (same roster on both sides)', () => {
    const data = map(sp('portatil'), sp('ferri', true), sp('raton', false), sp('manu', true));
    expect(arenaFighters(data).map((s) => s.id)).toEqual(arenaRivals(data).map((s) => s.id));
  });
});
