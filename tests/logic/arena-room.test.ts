import { describe, expect, it } from 'vitest';
import type { Species, Taunt } from '../../src/data/schemas';
import { assignRoutes, facingAlong, rivalLines, roomRivals, tauntLines } from '../../src/logic/arena-room';
import type { PatrolRoute } from '../../src/logic/patrol';

/** A minimal valid species; only `id`, `arena` and `taunt` matter for these rules. */
function sp(id: string, arena?: boolean, taunt?: Taunt): Species {
  return {
    id,
    name: id,
    sprite: { front: `${id}_f.png`, back: `${id}_b.png`, icon: `${id}_i.png` },
    cry: `${id}.ogg`,
    stats: { hp: 40, attack: 10, defense: 10, speed: 10 },
    attacks: ['a'],
    ...(arena === undefined ? {} : { arena }),
    ...(taunt ? { taunt } : {}),
  };
}

/** A lookup map in insertion order, as the loader builds it. */
function map(...species: Species[]): ReadonlyMap<string, Species> {
  return new Map(species.map((s) => [s.id, s]));
}

const route = (...path: [number, number][]): PatrolRoute => ({
  path: path.map(([x, y]) => ({ x, y })),
  waitMs: [0, 0],
});

describe('roomRivals', () => {
  it('is every arena species except the chosen fighter, in file order (option A)', () => {
    const data = map(sp('portatil'), sp('ferri', true), sp('raton'), sp('manu', true), sp('fran', true));
    expect(roomRivals('ferri', data).map((s) => s.id)).toEqual(['manu', 'fran']);
  });

  it('ignores a fighter id that is not an arena species', () => {
    const data = map(sp('ferri', true), sp('manu', true));
    expect(roomRivals('portatil', data).map((s) => s.id)).toEqual(['ferri', 'manu']);
  });
});

describe('facingAlong', () => {
  it('faces along the first leg', () => {
    expect(facingAlong({ x: 2, y: 2 }, { x: 5, y: 2 })).toBe('right');
    expect(facingAlong({ x: 5, y: 2 }, { x: 2, y: 2 })).toBe('left');
    expect(facingAlong({ x: 2, y: 5 }, { x: 2, y: 2 })).toBe('up');
    expect(facingAlong({ x: 2, y: 2 }, { x: 2, y: 5 })).toBe('down');
    expect(facingAlong({ x: 2, y: 2 }, { x: 2, y: 2 })).toBe('down');
  });
});

describe('assignRoutes', () => {
  it('puts each rival on the first point of its route, in order, facing the second point', () => {
    const routes = [route([5, 1], [5, 4]), route([9, 3], [2, 3]), route([1, 1], [4, 1])];
    const placed = assignRoutes([sp('a', true), sp('b', true), sp('c', true)], routes);
    expect(placed.map((p) => [p.species.id, p.x, p.y, p.facing])).toEqual([
      ['a', 5, 1, 'down'],
      ['b', 9, 3, 'left'],
      ['c', 1, 1, 'right'],
    ]);
    expect(placed[1]!.route).toBe(routes[1]);
  });

  it('leaves out rivals past the routes', () => {
    const placed = assignRoutes([sp('a', true), sp('b', true)], [route([1, 1], [3, 1])]);
    expect(placed.map((p) => p.species.id)).toEqual(['a']);
  });
});

describe('tauntLines', () => {
  const fallback = (name: string) => `¡${name} quiere pelear!`;

  it('uses the species taunt lines when present', () => {
    const s = sp('ferri', true, { lines: ['Hola', 'Adiós'] });
    expect(tauntLines(s, fallback)).toEqual(['Hola', 'Adiós']);
  });

  it('falls back to a single generic line when there is no taunt', () => {
    expect(tauntLines(sp('manu', true), fallback)).toEqual(['¡manu quiere pelear!']);
  });
});

describe('rivalLines', () => {
  const fallback = (name: string) => `${name} wants a fight`;
  it('says the rematch lines once beaten, the taunt before', () => {
    const s = sp('manu', true, { lines: ['hola', 'vamos'], rematch: ['me has ganado'] });
    expect(rivalLines(s, false, fallback)).toEqual(['hola', 'vamos']);
    expect(rivalLines(s, true, fallback)).toEqual(['me has ganado']);
  });
  it('without rematch lines a beaten rival says its taunt (or the generic line)', () => {
    expect(rivalLines(sp('fran', true, { lines: ['ey'] }), true, fallback)).toEqual(['ey']);
    expect(rivalLines(sp('nuevo', true), true, fallback)).toEqual(['nuevo wants a fight']);
  });
});
