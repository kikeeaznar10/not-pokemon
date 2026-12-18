// Checks the combat room (Sala de combate), this build's entry point: the game boots straight into the
// Arena on the REAL world, offers the custom flexymon to play as, drops you into the town with the OTHER
// custom flexymon walking their routes (arena.json), and catching up with one and talking (two messages)
// starts an arena battle against it — writing no save. Rivals hold still once the player is within
// ARENA_HOLD_DISTANCE tiles, so the spec waits for one to come close, walks up to it and talks. The room reads
// the real content, so this spec drops the test-world switch (playwright.config.ts sets it) before loading.
import { test, expect, type Page } from '@playwright/test';

interface Tile {
  x: number;
  y: number;
  facing: string;
  moving: boolean;
}
interface ArenaView {
  ui: 'notice' | 'select' | 'room' | 'battle';
  fighter: string | null;
  roster: string[];
  rivals: { id: string; x: number; y: number; moving: boolean; done: boolean }[];
  player: Tile | null;
  menu: { options: { label: string; enabled: boolean }[]; cursor: number } | null;
  dialog: { full: string } | null;
  hp: { current: number; max: number } | null;
  beaten: string[];
  titleScreen: boolean;
  clockedIn: boolean;
  email: boolean;
  goalSign: boolean;
}
interface BattleView {
  kind: string;
  ui: string;
  player: { speciesId: string };
  opponent: { speciesId: string };
}
type Hooks = Record<string, (...a: unknown[]) => unknown>;

const hook = <T>(page: Page, name: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(
    ([n, a]) => (window as unknown as { __E2E__: Hooks }).__E2E__[n as string]!(...(a as unknown[])),
    [name, args] as const,
  ) as Promise<T>;
const arena = (page: Page) => hook<ArenaView | null>(page, 'arena');
const battle = (page: Page) => hook<BattleView | null>(page, 'battle');
const scene = (page: Page) => hook<string | null>(page, 'currentScene');

/** Press a key and give the game a few frames to see it (a menu/box ignores input on the frame it opens). */
async function press(page: Page, key: string): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  await page.keyboard.press(key);
  await page.waitForTimeout(80);
}

/**
 * Boot the real world straight into the combat room, collecting console errors; A closes the opening notice
 * (headphones) unless `keepNotice`.
 */
async function openRoom(page: Page, keepNotice = false): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.addInitScript(() => window.localStorage.removeItem('flexymon.e2e.world'));
  await page.goto('/');
  await page.waitForFunction(
    () =>
      (window as unknown as { __E2E__?: { preloadComplete(): boolean } }).__E2E__?.preloadComplete() === true,
  );
  await expect.poll(() => scene(page)).toBe('Arena');
  await expect.poll(async () => (await arena(page))?.ui).toBe('notice');
  if (!keepNotice) {
    await press(page, 'z');
    await expect.poll(async () => (await arena(page))?.ui).toBe('select');
  }
  return errors;
}

type Dir = 'up' | 'down' | 'left' | 'right';
const KEY: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** The way to go from `a` one tile towards `b` (x first). */
const toward = (a: { x: number; y: number }, b: { x: number; y: number }): Dir =>
  b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up';

/** Turn to `dir` (standing still, a new direction only turns), then settle. */
async function face(page: Page, dir: Dir): Promise<void> {
  if ((await arena(page))!.player!.facing === dir) return;
  await press(page, KEY[dir]);
  await expect.poll(async () => (await arena(page))?.player?.facing).toBe(dir);
}

/**
 * One step `dir` (turning first if needed). True once the player stands on the next tile, not moving; false if it
 * did not get there in time (another rival walking by can take the tile first) — the caller looks again.
 */
async function step(page: Page, dir: Dir): Promise<boolean> {
  await face(page, dir);
  const before = (await arena(page))!.player!;
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  await press(page, KEY[dir]);
  const deadline = Date.now() + 2_000;
  while (Date.now() < deadline) {
    const p = (await arena(page))?.player;
    if (p && !p.moving && p.x === before.x + d[0]! && p.y === before.y + d[1]!) return true;
    await page.waitForTimeout(50);
  }
  return false;
}

type Rival = ArenaView['rivals'][number];

/** Standing at the spawn, wait for a rival to come close (it then holds still), walk up next to it and face it. */
async function catchRival(page: Page): Promise<Rival> {
  let rival: Rival | undefined;
  await expect
    .poll(
      async () => {
        const v = (await arena(page))!;
        rival = v.rivals.find((r) => !r.moving && dist(r, v.player!) <= 2);
        return rival !== undefined;
      },
      { timeout: 25_000 },
    )
    .toBe(true);
  const walkUntil = Date.now() + 20_000;
  while (dist((await arena(page))!.player!, rival!) > 1 && Date.now() < walkUntil)
    await step(page, toward((await arena(page))!.player!, rival!));
  expect(dist((await arena(page))!.player!, rival!)).toBe(1);
  await face(page, toward((await arena(page))!.player!, rival!));
  return rival!;
}

/** Clock in at the machine on the Ahora wall (arena.json › clock, tile (12, 6)), then go back to the spawn. */
async function clockInAndReturn(page: Page): Promise<void> {
  const spawn = (await arena(page))!.player!;
  expect(await hook<boolean>(page, 'arenaPlace', 12, 7, 'up')).toBe(true);
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.dialog?.full ?? '').toContain('máquina de fichar');
  while ((await arena(page))?.dialog) await press(page, 'z');
  expect((await arena(page))!.clockedIn).toBe(true);
  expect(await hook<boolean>(page, 'arenaPlace', spawn.x, spawn.y, spawn.facing)).toBe(true);
}

test('opens on the headphones notice; A goes on to the character select', async ({ page }, testInfo) => {
  const errors = await openRoom(page, true);
  expect((await arena(page))?.menu).toBeNull();
  await page.screenshot({ path: testInfo.outputPath(`arena-notice-${testInfo.project.name}.png`) });
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('select');
  expect((await arena(page))?.menu).not.toBeNull();
  expect(errors).toEqual([]);
});

test('boots into the combat room offering the custom flexymon as characters', async ({ page }, testInfo) => {
  const errors = await openRoom(page);

  const view = await arena(page);
  expect(view?.ui).toBe('select');
  // Only the custom "person" flexymon (flexymon.json › arena: true) are pickable: no built-ins.
  expect(view?.roster).toEqual(expect.arrayContaining(['ferri', 'ferrando', 'manu', 'fran']));
  // A locked character (arenaLocked: Enrique) is shown last, greyed out, and is not in the roster.
  expect(view?.roster).not.toContain('enrique');
  expect(view?.menu?.options.length).toBe(view!.roster.length + 1);
  expect(view?.menu?.options.at(-1)).toEqual({ label: 'Enrique', enabled: false });
  expect(view?.player).toBeNull();

  // Pressing A on it does nothing: still on the picker.
  await press(page, 'ArrowLeft');
  expect((await arena(page))?.menu?.cursor).toBe(view!.roster.length);
  await page.screenshot({ path: testInfo.outputPath(`arena-locked-${testInfo.project.name}.png`) });
  await press(page, 'z');
  expect((await arena(page))?.ui).toBe('select');

  await page.screenshot({ path: testInfo.outputPath(`arena-select-${testInfo.project.name}.png`) });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('pick a character, catch a walking rival, talk (two messages) and fight it; no save', async ({
  page,
}, testInfo) => {
  const errors = await openRoom(page);

  // A on the first character (ferri, first in file order) → the town, with the others walking about.
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('room');
  const room = (await arena(page))!;
  expect(room.fighter).toBe('ferri');
  // The goal sign shows over the town (it fades on its own) without stopping the character.
  expect(room.goalSign).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`arena-goal-${testInfo.project.name}.png`) });
  expect(room.rivals.map((r) => r.id).sort()).toEqual([
    'dani',
    'ferrando',
    'fran',
    'manu',
    'orts',
    'rafa',
    'sandoval',
    'toni',
  ]);
  expect(room.clockedIn).toBe(false);

  expect(room.rivals.every((r) => !r.done)).toBe(true);

  // Clock in first, then catch a rival walking its route near the spawn.
  await clockInAndReturn(page);
  const ahead = await catchRival(page);
  // A rival beaten earlier in the run is greyed out with a green tick; the others are not
  // (the one nearest the player, so the screenshot shows it).
  const now = (await arena(page))!;
  const far = (r: Rival): number => Math.abs(r.x - now.player!.x) + Math.abs(r.y - now.player!.y);
  const other = now.rivals.filter((r) => r.id !== ahead!.id).sort((p, q) => far(p) - far(q))[0]!;
  expect(await hook<boolean>(page, 'arenaBeat', other.id)).toBe(true);
  const marked = (await arena(page))!.rivals;
  expect(marked.filter((r) => r.done).map((r) => r.id)).toEqual([other.id]);
  await page.screenshot({ path: testInfo.outputPath(`arena-room-${testInfo.project.name}.png`) });

  // A talks: two messages appear, then the battle starts.
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.dialog).not.toBeNull();
  const seen: string[] = [];
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const d = (await arena(page))?.dialog;
    if (!d) break;
    if (seen.at(-1) !== d.full) seen.push(d.full);
    await press(page, 'z');
  }
  expect(seen.length).toBe(2); // exactly the two taunt lines

  // The battle is an arena match: our fighter (ferri) vs the rival we talked to.
  await expect.poll(() => scene(page)).toBe('Battle');
  const b = await battle(page);
  expect(b?.kind).toBe('arena');
  expect(b?.player.speciesId).toBe('ferri');
  expect(b?.opponent.speciesId).toBe(ahead!.id);

  // Once the intro is read, Atacar opens the attack list, each attack with its icon (what it does).
  const attackUntil = Date.now() + 20_000;
  while ((await battle(page))?.ui !== 'attack' && Date.now() < attackUntil) await press(page, 'z');
  expect((await battle(page))?.ui).toBe('attack');
  await page.screenshot({ path: testInfo.outputPath(`arena-attacks-${testInfo.project.name}.png`) });

  // A sparring match writes no save.
  expect(await hook<string | null>(page, 'savedGame')).toBeNull();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('before clocking in, talking to a rival shows the management email and starts no duel', async ({
  page,
}, testInfo) => {
  const errors = await openRoom(page);
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('room');
  await catchRival(page);

  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.email).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`arena-email-${testInfo.project.name}.png`) });
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.dialog?.full ?? '').toContain('fichar');
  while ((await arena(page))?.dialog) await press(page, 'z');
  const v = (await arena(page))!;
  expect(v.email).toBe(false);
  expect(v.ui).toBe('room');
  expect(await scene(page)).toBe('Arena');

  // The machine on the Ahora wall clocks in; a second A says it already has.
  expect(await hook<boolean>(page, 'arenaPlace', 12, 7, 'up')).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`arena-clock-${testInfo.project.name}.png`) });
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.clockedIn).toBe(true);
  while ((await arena(page))?.dialog) await press(page, 'z');
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.dialog?.full ?? '').toContain('Ya has fichado');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the Horno Isa heals the character and the Ahora board lists the record', async ({ page }, testInfo) => {
  const errors = await openRoom(page);
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('room');
  const max = (await arena(page))!.hp!.max;

  // Hurt, in front of the Horno Isa's door (arena.json › respawn faces it): A → Isa's cake, full HP.
  expect(await hook<boolean>(page, 'arenaPlace', 13, 19, 'up', 3)).toBe(true);
  expect((await arena(page))!.hp!.current).toBe(3);
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.dialog).not.toBeNull();
  await page.screenshot({ path: testInfo.outputPath(`arena-heal-${testInfo.project.name}.png`) });
  expect((await arena(page))!.hp!.current).toBe(max);
  while ((await arena(page))?.dialog) await press(page, 'z');

  // In front of the Ahora office: A reads the Empleado del mes board (nobody has won yet).
  expect(await hook<boolean>(page, 'arenaPlace', 14, 7, 'up')).toBe(true);
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.dialog?.full ?? '').toContain('EMPLEADO DEL MES');
  expect(await hook<string | null>(page, 'arenaRecord')).toBeNull();
  expect(await hook<string | null>(page, 'savedGame')).toBeNull();
  expect(errors, errors.join('\n')).toEqual([]);
});
