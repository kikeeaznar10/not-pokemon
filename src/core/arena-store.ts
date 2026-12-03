/**
 * Combat-room record store: the wins and "Empleado del mes" titles behind the board in the Sala de combate, kept in
 * `localStorage` under {@link ARENA_RECORD_KEY} (its own slot, apart from the game save). The format and its rules are
 * `src/logic/arena-run.ts`; this file only reads and writes. Writing never throws; without storage it does nothing.
 */
import { parseRecord, serializeRecord, type ArenaRecord } from '../logic/arena-run';
import { warn } from './log';
import { browserStorage, type KeyValueStore } from './save-store';

/** `localStorage` key of the combat-room record. */
export const ARENA_RECORD_KEY = 'flexymon.arena.v1';

/** Reads and writes the combat-room record. */
export class ArenaRecordStore {
  /** @param storage where to keep the record (`null` = nowhere; reads give an empty record) */
  constructor(private readonly storage: KeyValueStore | null) {}

  /** The stored record (empty if there is none or it cannot be read). */
  load(): ArenaRecord {
    try {
      return parseRecord(this.storage?.getItem(ARENA_RECORD_KEY) ?? null);
    } catch {
      return parseRecord(null);
    }
  }

  /** Store `record`. False if the storage refused it. */
  write(record: ArenaRecord): boolean {
    if (!this.storage) return false;
    try {
      this.storage.setItem(ARENA_RECORD_KEY, serializeRecord(record));
      return true;
    } catch (e) {
      warn('Arena: could not write the record', e);
      return false;
    }
  }
}

/** The game's combat-room record store, over the browser's `localStorage`. */
export const arenaRecordStore = new ArenaRecordStore(browserStorage());
