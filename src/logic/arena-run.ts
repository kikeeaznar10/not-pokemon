/**
 * Combat-room progress (docs/GAME-RULES.md › Combat room): one **run** (from picking a character until going back to
 * the character select) and the lasting **record** behind the "Empleado del mes" board.
 *
 * - Run: which rivals the chosen character has beaten so far, whether this run already earned the title, and whether
 *   the character has clocked in at the Ahora clock-in machine (`arena.json › clock`): with a machine in the room,
 *   no duel starts until it has ({@link mustClockIn}). The character's HP lives in its instance (carried from fight
 *   to fight by the scene), not here.
 * - {@link afterDuel}: a win marks the rival beaten and adds a win to the fighter's record. With a **boss**
 *   (`arena.json › boss`), beating every rival of the run unlocks it (`bossUnlocked`, once) and beating the boss names
 *   the fighter **Empleado del mes**; without a boss, beating every rival does. One title per run. A loss means the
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

/** The current run: the rivals beaten so far, whether the title was already given and whether it clocked in. */
export interface ArenaRun {
  beaten: string[];
  titled: boolean;
  clockedIn: boolean;
}

/** What a finished duel changed. */
export interface DuelOutcome {
  run: ArenaRun;
  record: ArenaRecord;
  /** True when this win made the fighter Empleado del mes. */
  title: boolean;
  /** True when this win beat the last rival, so the boss now appears. */
  bossUnlocked: boolean;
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

/** A fresh run: nobody beaten, no title yet, not clocked in. */
export function newRun(): ArenaRun {
  return { beaten: [], titled: false, clockedIn: false };
}

/** The run after clocking in at the machine (it stays clocked in until the run ends). */
export function clockIn(run: ArenaRun): ArenaRun {
  return { ...run, clockedIn: true };
}

/** True when a duel must wait: the room has a clock-in machine (`hasClock`) and the run has not clocked in yet. */
export function mustClockIn(run: ArenaRun, hasClock: boolean): boolean {
  return hasClock && !run.clockedIn;
}

/** True if the run's character already beat `rivalId`. */
export function isBeaten(run: ArenaRun, rivalId: string): boolean {
  return run.beaten.includes(rivalId);
}

/** True once every rival of the run (`rivalIds`, not counting the boss) is beaten: the boss is out. */
export function bossReady(run: ArenaRun, rivalIds: readonly string[]): boolean {
  return rivalIds.length > 0 && rivalIds.every((id) => run.beaten.includes(id));
}

/**
 * Apply a duel's result: `fighterId` fought `rivalId`; `rivalIds` are the walking rivals of the run; `bossId` is the
 * boss species (`null` when the room has none).
 */
export function afterDuel(
  run: ArenaRun,
  record: ArenaRecord,
  fighterId: string,
  rivalId: string,
  rivalIds: readonly string[],
  result: 'win' | 'lose' | 'fled',
  bossId: string | null = null,
): DuelOutcome {
  if (result !== 'win') return { run, record, title: false, bossUnlocked: false, fainted: result === 'lose' };
  const wasReady = bossReady(run, rivalIds);
  const beaten = isBeaten(run, rivalId) ? run.beaten : [...run.beaten, rivalId];
  const after = { ...run, beaten };
  let next: ArenaRecord = { ...record, wins: bump(record.wins, fighterId) };
  const earned = bossId === null ? bossReady(after, rivalIds) : rivalId === bossId;
  const title = !run.titled && earned;
  if (title) next = { ...next, titles: bump(next.titles, fighterId) };
  const bossUnlocked = bossId !== null && !wasReady && bossReady(after, rivalIds);
  return {
    run: { ...run, beaten, titled: run.titled || title },
    record: next,
    title,
    bossUnlocked,
    fainted: false,
  };
}

/** The board: every character of `roster`, most titles first, then most wins, then roster order. */
export function boardRows(record: ArenaRecord, roster: readonly string[]): BoardRow[] {
  return roster
    .map((id, i) => ({ id, wins: record.wins[id] ?? 0, titles: record.titles[id] ?? 0, i }))
    .sort((a, b) => b.titles - a.titles || b.wins - a.wins || a.i - b.i)
    .map(({ id, wins, titles }) => ({ id, wins, titles }));
}
