// Checks the combat room (Sala de combate), this build's entry point: the game boots straight into the
// Arena on the REAL world, offers the custom flexymon to play as, drops you into a room with the OTHER
// custom flexymon as rivals, and walking up to one and talking (two messages) starts an arena battle
// against it — writing no save. The room reads the real content (arena species in flexymon.json), so
// this spec drops the test-world switch (playwright.config.ts sets it for the older specs) before loading.
import { test, expect, type Page } from '@playwright/test';

interface Tile {
  x: number;
  y: number;
  facing: string;
  moving: boolean;
}
interface ArenaView {
  ui: 'select' | 'room' | 'battle';
  fighter: string | null;
  roster: string[];
  rivals: { id: string; x: number; y: number }[];
  player: Tile | null;
  menu: { options: { label: string; enabled: boolean }[]; cursor: number } | null;
  dialog: { full: string } | null;
}
interface BattleView {
  kind: string;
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

/** Boot the real world straight into the combat room, collecting console errors. */
async function openRoom(page: Page): Promise<string[]> {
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
  return errors;
}

/** One step up (turning first if needed), resolving once the player stands on the tile above, not moving. */
async function stepUp(page: Page): Promise<void> {
  const before = (await arena(page))!.player!;
  if (before.facing !== 'up') {
    await press(page, 'ArrowUp');
    await expect.poll(async () => (await arena(page))?.player?.facing).toBe('up');
  }
  const target = { x: before.x, y: before.y - 1 };
  await press(page, 'ArrowUp');
  await expect
    .poll(async () => {
      const p = (await arena(page))?.player;
      return p ? { x: p.x, y: p.y, moving: p.moving } : null;
    })
    .toEqual({ ...target, moving: false });
}

test('boots into the combat room offering the custom flexymon as characters', async ({ page }, testInfo) => {
  const errors = await openRoom(page);

  const view = await arena(page);
  expect(view?.ui).toBe('select');
  // Only the custom "person" flexymon (flexymon.json › arena: true) are pickable: no built-ins.
  expect(view?.roster).toEqual(expect.arrayContaining(['ferri', 'ferrando', 'manu', 'fran']));
  expect(view?.menu?.options.length).toBe(view!.roster.length);
  expect(view?.player).toBeNull();

  await page.screenshot({ path: testInfo.outputPath(`arena-select-${testInfo.project.name}.png`) });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('pick a character, walk to a rival, talk (two messages) and fight it; no save', async ({
  page,
}, testInfo) => {
  const errors = await openRoom(page);

  // A on the first character (ferri, first in file order) → the room, with the other three as rivals.
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('room');
  const room = (await arena(page))!;
  expect(room.fighter).toBe('ferri');
  expect(room.rivals.map((r) => r.id).sort()).toEqual(['ferrando', 'fran', 'manu']);
  // A rival stands straight above the spawn (same column): walk up to it.
  const ahead = room.rivals.find((r) => r.x === room.player!.x);
  expect(ahead, 'a rival should stand in the spawn column').toBeTruthy();

  // Walk up until standing right below that rival (it blocks the tile, so the player stops one short).
  while ((await arena(page))!.player!.y > ahead!.y + 1) await stepUp(page);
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

  // A sparring match writes no save.
  expect(await hook<string | null>(page, 'savedGame')).toBeNull();
  expect(errors, errors.join('\n')).toEqual([]);
});
