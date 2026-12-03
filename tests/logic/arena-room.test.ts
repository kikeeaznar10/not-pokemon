import { describe, expect, it } from 'vitest';
import type { Species, Taunt } from '../../src/data/schemas';
import {
  placeRivals,
  RIVAL_SLOTS,
  ROOM_FLOOR,
  roomBlocked,
  roomRivals,
  tauntLines,
} from '../../src/logic/arena-room';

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

describe('placeRivals', () => {
  it('puts the rivals on the slots in order, all facing down', () => {
    const placed = placeRivals([sp('a', true), sp('b', true), sp('c', true)]);
    expect(placed.map((p) => p.species.id)).toEqual(['a', 'b', 'c']);
    expect(placed.map((p) => ({ x: p.x, y: p.y }))).toEqual(RIVAL_SLOTS.slice(0, 3));
    expect(placed.every((p) => p.facing === 'down')).toBe(true);
  });

  it('drops rivals past the available slots', () => {
    const many = Array.from({ length: RIVAL_SLOTS.length + 2 }, (_, i) => sp(`r${i}`, true));
    expect(placeRivals(many)).toHaveLength(RIVAL_SLOTS.length);
  });

  it('places every slot inside the floor', () => {
    for (const slot of RIVAL_SLOTS) {
      expect(roomBlocked(slot.x, slot.y, [])).toBe(false);
    }
  });
});

describe('roomBlocked', () => {
  it('blocks tiles outside the floor rectangle', () => {
    expect(roomBlocked(ROOM_FLOOR.x0 - 1, ROOM_FLOOR.y0, [])).toBe(true);
    expect(roomBlocked(ROOM_FLOOR.x1 + 1, ROOM_FLOOR.y1, [])).toBe(true);
    expect(roomBlocked(ROOM_FLOOR.x0, ROOM_FLOOR.y0 - 1, [])).toBe(true);
    expect(roomBlocked(ROOM_FLOOR.x1, ROOM_FLOOR.y1 + 1, [])).toBe(true);
  });

  it('allows the floor corners', () => {
    expect(roomBlocked(ROOM_FLOOR.x0, ROOM_FLOOR.y0, [])).toBe(false);
    expect(roomBlocked(ROOM_FLOOR.x1, ROOM_FLOOR.y1, [])).toBe(false);
  });

  it('blocks an occupied tile', () => {
    const occupied = [{ x: ROOM_FLOOR.x0 + 1, y: ROOM_FLOOR.y0 }];
    expect(roomBlocked(ROOM_FLOOR.x0 + 1, ROOM_FLOOR.y0, occupied)).toBe(true);
    expect(roomBlocked(ROOM_FLOOR.x0, ROOM_FLOOR.y0, occupied)).toBe(false);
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
