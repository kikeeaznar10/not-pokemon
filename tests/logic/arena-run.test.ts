import { describe, expect, it } from 'vitest';
import {
  afterDuel,
  bossReady,
  clockIn,
  mustClockIn,
  boardRows,
  emptyRecord,
  isBeaten,
  newRun,
  parseRecord,
  serializeRecord,
  type ArenaRecord,
} from '../../src/logic/arena-run';

const RIVALS = ['ferrando', 'manu', 'fran'];

describe('afterDuel', () => {
  it('a win marks the rival beaten and adds a win to the fighter', () => {
    const r = afterDuel(newRun(), emptyRecord(), 'ferri', 'manu', RIVALS, 'win');
    expect(r.run.beaten).toEqual(['manu']);
    expect(isBeaten(r.run, 'manu')).toBe(true);
    expect(r.record.wins).toEqual({ ferri: 1 });
    expect(r.title).toBe(false);
    expect(r.fainted).toBe(false);
  });

  it('beating the same rival again counts the win but does not list it twice', () => {
    let o = afterDuel(newRun(), emptyRecord(), 'ferri', 'manu', RIVALS, 'win');
    o = afterDuel(o.run, o.record, 'ferri', 'manu', RIVALS, 'win');
    expect(o.run.beaten).toEqual(['manu']);
    expect(o.record.wins).toEqual({ ferri: 2 });
  });

  it('beating every rival of the run gives the title once', () => {
    let o = { run: newRun(), record: emptyRecord() as ArenaRecord };
    const titles: boolean[] = [];
    for (const id of [...RIVALS, 'manu']) {
      const r = afterDuel(o.run, o.record, 'ferri', id, RIVALS, 'win');
      titles.push(r.title);
      o = r;
    }
    expect(titles).toEqual([false, false, true, false]);
    expect(o.record.titles).toEqual({ ferri: 1 });
    expect(o.run.titled).toBe(true);
  });

  it('a loss means the fighter fainted and changes nothing else; a flee changes nothing', () => {
    const run = { beaten: ['manu'], titled: false, clockedIn: true };
    const rec = { wins: { ferri: 1 }, titles: {} };
    expect(afterDuel(run, rec, 'ferri', 'fran', RIVALS, 'lose')).toEqual({
      run,
      record: rec,
      title: false,
      bossUnlocked: false,
      fainted: true,
    });
    expect(afterDuel(run, rec, 'ferri', 'fran', RIVALS, 'fled').fainted).toBe(false);
  });
});

describe('afterDuel with a boss', () => {
  it('beating the three rivals unlocks the boss once; beating the boss gives the title', () => {
    let o = { run: newRun(), record: emptyRecord() as ArenaRecord };
    const seen: [boolean, boolean][] = [];
    for (const id of [...RIVALS, 'manu', 'david', 'david']) {
      const r = afterDuel(o.run, o.record, 'ferri', id, RIVALS, 'win', 'david');
      seen.push([r.bossUnlocked, r.title]);
      o = r;
    }
    expect(seen).toEqual([
      [false, false],
      [false, false],
      [true, false],
      [false, false],
      [false, true],
      [false, false],
    ]);
    expect(bossReady(o.run, RIVALS)).toBe(true);
    expect(o.record).toEqual({ wins: { ferri: 6 }, titles: { ferri: 1 } });
  });
});

describe('record storage format', () => {
  it('round-trips and reads bad text as an empty record', () => {
    const rec = { wins: { ferri: 3, manu: 1 }, titles: { ferri: 1 } };
    expect(parseRecord(serializeRecord(rec))).toEqual(rec);
    expect(parseRecord(null)).toEqual(emptyRecord());
    expect(parseRecord('{nope')).toEqual(emptyRecord());
    expect(parseRecord('{"version":9,"wins":{},"titles":{}}')).toEqual(emptyRecord());
    expect(parseRecord('{"version":1,"wins":{"a":-1},"titles":{}}')).toEqual(emptyRecord());
  });
});

describe('boardRows', () => {
  it('lists every character: most titles, then most wins, then roster order', () => {
    const rec = { wins: { ferri: 5, manu: 7, fran: 7 }, titles: { ferri: 1 } };
    expect(boardRows(rec, ['ferri', 'ferrando', 'manu', 'fran'])).toEqual([
      { id: 'ferri', wins: 5, titles: 1 },
      { id: 'manu', wins: 7, titles: 0 },
      { id: 'fran', wins: 7, titles: 0 },
      { id: 'ferrando', wins: 0, titles: 0 },
    ]);
  });
});

describe('clocking in', () => {
  it('a fresh run has not clocked in, so a room with a machine holds every duel until it does', () => {
    const run = newRun();
    expect(mustClockIn(run, true)).toBe(true);
    expect(mustClockIn(run, false)).toBe(false);
    expect(mustClockIn(clockIn(run), true)).toBe(false);
  });

  it('a duel keeps the run clocked in', () => {
    const o = afterDuel(clockIn(newRun()), emptyRecord(), 'ferri', 'manu', RIVALS, 'win');
    expect(o.run.clockedIn).toBe(true);
  });
});
