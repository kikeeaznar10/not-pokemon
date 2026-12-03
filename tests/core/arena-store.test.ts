import { describe, expect, it } from 'vitest';
import { ARENA_RECORD_KEY, ArenaRecordStore } from '../../src/core/arena-store';
import { SAVE_KEY } from '../../src/core/save-store';
import { memoryStorage } from './memory-storage';

describe('ArenaRecordStore', () => {
  it('keeps the record in its own slot, apart from the game save', () => {
    const mem = memoryStorage();
    const store = new ArenaRecordStore(mem);
    expect(store.load()).toEqual({ wins: {}, titles: {} });
    expect(store.write({ wins: { ferri: 2 }, titles: { ferri: 1 } })).toBe(true);
    expect(ARENA_RECORD_KEY).toBe('flexymon.arena.v1');
    expect(store.load()).toEqual({ wins: { ferri: 2 }, titles: { ferri: 1 } });
    expect(mem.map.has(SAVE_KEY)).toBe(false);
  });

  it('never throws: no storage, or a storage that refuses writes', () => {
    expect(new ArenaRecordStore(null).write({ wins: {}, titles: {} })).toBe(false);
    expect(new ArenaRecordStore(null).load()).toEqual({ wins: {}, titles: {} });
    const full = {
      ...memoryStorage(),
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(new ArenaRecordStore(full).write({ wins: {}, titles: {} })).toBe(false);
  });
});
