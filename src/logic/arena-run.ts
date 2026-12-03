/**
 * Combat-room progress (docs/GAME-RULES.md › Combat room): one **run** (from picking a character until going back to
 * the character select) and the lasting **record** behind the "Empleado del mes" board.
 *
 * - Run: which rivals the chosen character has beaten so far, and whether this run already earned the title. The
 *   character's HP lives in its instance (carried from fight to fight by the scene), not here.
 * - {@link afterDuel}: a win marks the rival beaten and adds a win to the fighter's record; the first time every
 *   rival of the run is beaten, the fighter is named **Empleado del mes** (one title per run). A loss means the
 *   character fainted (the scene heals it at the Horno Isa); a flee changes nothing.
 * - Record: wins and titles per character id, kept in its own storage slot (`src/core/arena-store.ts`). A record that
 *   cannot be read starts empty — it is a bit of fun, never worth an error.
 */
import { z } from 'zod';

/** Version of the stored record format. */
export const ARENA_RECORD_VERSION = 1;

/** Wins and Empleado-del-mes titles per character (species id). */
export interface ArenaRecord {
  wins: Record<string, number>;
  titles: Record<string, number>;
}

/** One character's line on the board. */
export interface BoardRow {
  id: string;
  wins: number;
  titles: number;
}

/** The current run: the rivals beaten so far and whether the title was already given. */
export interface ArenaRun {
  beaten: string[];
  titled: boolean;
}

/** What a finished duel changed. */
export interface DuelOutcome {
  run: ArenaRun;
  record: ArenaRecord;
  /** True when this win made the fighter Empleado del mes. */
  title: boolean;
  /** True when the fighter lost (it fainted). */
  fainted: boolean;
}

const countsSchema = z.record(z.string(), z.int().min(0));
const recordSchema = z.object({
  version: z.literal(ARENA_RECORD_VERSION),
  wins: countsSchema,
  titles: countsSchema,
});

/** A record with nothing in it. */
export function emptyRecord(): ArenaRecord {
  return { wins: {}, titles: {} };
}

/** Read a stored record; missing, unreadable or invalid text gives an empty record. */
export function parseRecord(text: string | null): ArenaRecord {
  if (text === null) return emptyRecord();
  try {
    const r = recordSchema.safeParse(JSON.parse(text));
    return r.success ? { wins: r.data.wins, titles: r.data.titles } : emptyRecord();
  } catch {
    return emptyRecord();
  }
}

/** The text stored for a record. */
export function serializeRecord(record: ArenaRecord): string {
  return JSON.stringify({ version: ARENA_RECORD_VERSION, wins: record.wins, titles: record.titles });
}

const bump = (counts: Record<string, number>, id: string) => ({ ...counts, [id]: (counts[id] ?? 0) + 1 });

/** A fresh run: nobody beaten, no title yet. */
export function newRun(): ArenaRun {
  return { beaten: [], titled: false };
}

/** True if the run's character already beat `rivalId`. */
export function isBeaten(run: ArenaRun, rivalId: string): boolean {
  return run.beaten.includes(rivalId);
}

/**
 * Apply a duel's result: `fighterId` fought `rivalId`; `rivalIds` are all the rivals of the run (the title needs
 * every one of them beaten).
 */
export function afterDuel(
  run: ArenaRun,
  record: ArenaRecord,
  fighterId: string,
  rivalId: string,
  rivalIds: readonly string[],
  result: 'win' | 'lose' | 'fled',
): DuelOutcome {
  if (result !== 'win') return { run, record, title: false, fainted: result === 'lose' };
  const beaten = isBeaten(run, rivalId) ? run.beaten : [...run.beaten, rivalId];
  let next: ArenaRecord = { ...record, wins: bump(record.wins, fighterId) };
  const title = !run.titled && rivalIds.length > 0 && rivalIds.every((id) => beaten.includes(id));
  if (title) next = { ...next, titles: bump(next.titles, fighterId) };
  return { run: { beaten, titled: run.titled || title }, record: next, title, fainted: false };
}

/** The board: every character of `roster`, most titles first, then most wins, then roster order. */
export function boardRows(record: ArenaRecord, roster: readonly string[]): BoardRow[] {
  return roster
    .map((id, i) => ({ id, wins: record.wins[id] ?? 0, titles: record.titles[id] ?? 0, i }))
    .sort((a, b) => b.titles - a.titles || b.wins - a.wins || a.i - b.i)
    .map(({ id, wins, titles }) => ({ id, wins, titles }));
}
