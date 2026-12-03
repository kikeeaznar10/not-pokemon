import { describe, expect, it } from 'vitest';
import { ARENA_HOLD_DISTANCE } from '../../src/logic/constants';
import {
  createPatrol,
  stepToward,
  tileDistance,
  updatePatrol,
  type Patrol,
  type PatrolRoute,
} from '../../src/logic/patrol';
import { scriptedRng } from './helpers';

/** A square loop (2,2) → (6,2) → (6,5) → (2,5), waiting 500–900 ms at every point. */
const loop: PatrolRoute = {
  path: [
    { x: 2, y: 2 },
    { x: 6, y: 2 },
    { x: 6, y: 5 },
    { x: 2, y: 5 },
  ],
  waitMs: [500, 900],
};
const far = { x: 20, y: 20 };
const open = () => false;
const none = scriptedRng({});

describe('patrol helpers', () => {
  it('steps one tile towards the target, x first, and null when there', () => {
    expect(stepToward({ x: 2, y: 2 }, { x: 6, y: 2 })).toEqual({ x: 3, y: 2 });
    expect(stepToward({ x: 6, y: 5 }, { x: 6, y: 2 })).toEqual({ x: 6, y: 4 });
    expect(stepToward({ x: 2, y: 2 }, { x: 4, y: 7 })).toEqual({ x: 3, y: 2 });
    expect(stepToward({ x: 3, y: 3 }, { x: 3, y: 3 })).toBeNull();
  });

  it('measures Manhattan distance', () => {
    expect(tileDistance({ x: 1, y: 1 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe('createPatrol', () => {
  it('heads for the second point after a first wait rolled from waitMs', () => {
    const rng = scriptedRng({ int: [700] });
    expect(createPatrol(loop, rng)).toEqual({ target: 1, waitMs: 700 });
    expect(rng.remaining().int).toEqual([]);
  });
});

describe('updatePatrol', () => {
  it('waits out its wait before moving', () => {
    const r = updatePatrol(
      { target: 1, waitMs: 300 },
      loop,
      200,
      { at: { x: 2, y: 2 }, player: far, blocked: open },
      none,
    );
    expect(r).toEqual({ patrol: { target: 1, waitMs: 100 }, step: null });
    const r2 = updatePatrol(r.patrol, loop, 200, { at: { x: 2, y: 2 }, player: far, blocked: open }, none);
    expect(r2.patrol.waitMs).toBe(0);
    expect(r2.step).toBeNull();
  });

  it('steps along the leg once the wait is over', () => {
    const r = updatePatrol(
      { target: 1, waitMs: 0 },
      loop,
      16,
      { at: { x: 2, y: 2 }, player: far, blocked: open },
      none,
    );
    expect(r).toEqual({ patrol: { target: 1, waitMs: 0 }, step: { x: 3, y: 2 } });
  });

  it('on reaching a point it pauses (one int roll) and heads for the next', () => {
    const rng = scriptedRng({ int: [650] });
    const r = updatePatrol(
      { target: 1, waitMs: 0 },
      loop,
      16,
      { at: { x: 6, y: 2 }, player: far, blocked: open },
      rng,
    );
    expect(r).toEqual({ patrol: { target: 2, waitMs: 650 }, step: null });
  });

  it('after the last point it heads back to the first (a closed loop)', () => {
    const rng = scriptedRng({ int: [500] });
    const r = updatePatrol(
      { target: 3, waitMs: 0 },
      loop,
      16,
      { at: { x: 2, y: 5 }, player: far, blocked: open },
      rng,
    );
    expect(r.patrol.target).toBe(0);
    const next = updatePatrol(
      { target: 0, waitMs: 0 },
      loop,
      16,
      { at: { x: 2, y: 5 }, player: far, blocked: open },
      none,
    );
    expect(next.step).toEqual({ x: 2, y: 4 });
  });

  it('holds still while the player is close, and walks on once they leave', () => {
    const p: Patrol = { target: 1, waitMs: 0 };
    const at = { x: 3, y: 2 };
    const near = { x: at.x + ARENA_HOLD_DISTANCE, y: at.y };
    expect(updatePatrol(p, loop, 16, { at, player: near, blocked: open }, none)).toEqual({
      patrol: p,
      step: null,
    });
    const gone = { x: at.x + ARENA_HOLD_DISTANCE + 1, y: at.y };
    expect(updatePatrol(p, loop, 16, { at, player: gone, blocked: open }, none).step).toEqual({ x: 4, y: 2 });
  });

  it('never steps onto a blocked tile: it waits there and tries again later', () => {
    const p: Patrol = { target: 1, waitMs: 0 };
    const blocked = (x: number, y: number) => x === 4 && y === 2;
    expect(updatePatrol(p, loop, 16, { at: { x: 3, y: 2 }, player: far, blocked }, none)).toEqual({
      patrol: p,
      step: null,
    });
  });

  it('a two-point route walks back and forth', () => {
    const line: PatrolRoute = {
      path: [
        { x: 1, y: 1 },
        { x: 3, y: 1 },
      ],
      waitMs: [0, 0],
    };
    const rng = scriptedRng({ int: [0, 0] });
    let p: Patrol = { target: 1, waitMs: 0 };
    let at = { x: 1, y: 1 };
    const visited: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      const r = updatePatrol(p, line, 16, { at, player: far, blocked: open }, rng);
      p = r.patrol;
      if (r.step) at = r.step;
      visited.push(`${at.x}`);
    }
    // 1→2→3, pause (turn round), 3→2→1, pause (turn round), then off again.
    expect(visited).toEqual(['2', '3', '3', '2', '1', '1', '2', '3']);
  });
});
