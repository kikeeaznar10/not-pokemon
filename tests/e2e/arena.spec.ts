// Checks the combat room (Sala de combate), this build's entry point: the game boots straight into the
// Arena on the REAL world, the fighter and rival pick menus work, B goes back, and choosing a rival starts
// an arena battle (kind npc) against that custom flexymon with the chosen fighter — writing no save.
// The room reads the real content (its rivals are flexymon.json species flagged `arena`), so this spec drops
// the test-world switch (playwright.config.ts sets it for the older specs) before the page loads.
import { test, expect, type Page } from '@playwright/test';

interface ArenaView {
  ui: 'fighter' | 'rival' | 'battle';
  fighter: string | null;
  rivals: string[];
  menu: { options: { label: string; enabled: boolean }[]; cursor: number } | null;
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

/** Press a key and give the game a few frames to see it (a menu ignores input on the frame it opens). */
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

test('boots into the combat room offering the custom flexymon as rivals', async ({ page }, testInfo) => {
  const errors = await openRoom(page);

  const view = await arena(page);
  expect(view?.ui).toBe('fighter');
  // Only the custom "person" flexymon (flexymon.json › arena: true) take part, on both sides.
  expect(view?.rivals).toEqual(expect.arrayContaining(['ferri', 'ferrando', 'manu', 'fran']));
  // The fighter menu is the same custom roster: no built-in species (Portátil, Ratón…) to pick.
  expect(view?.menu?.options.length).toBe(view!.rivals.length);

  await page.screenshot({ path: testInfo.outputPath(`arena-${testInfo.project.name}.png`) });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('A picks a fighter then a rival and starts an arena battle; B goes back', async ({ page }) => {
  const errors = await openRoom(page);

  // A on the first fighter (ferri, first custom flexymon in file order) → rival menu.
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('rival');
  expect((await arena(page))?.fighter).toBe('ferri');

  // B goes back to the fighter menu, then A again to return to the rival menu.
  await press(page, 'x');
  await expect.poll(async () => (await arena(page))?.ui).toBe('fighter');
  await press(page, 'z');
  await expect.poll(async () => (await arena(page))?.ui).toBe('rival');

  // A on the first rival (ferri) starts an arena (npc) battle: our fighter vs that custom flexymon.
  await press(page, 'z');
  await expect.poll(() => scene(page)).toBe('Battle');
  const b = await battle(page);
  expect(b?.kind).toBe('npc');
  expect(b?.player.speciesId).toBe('ferri');
  expect(b?.opponent.speciesId).toBe('ferri');

  // A sparring match writes no save.
  expect(await hook<string | null>(page, 'savedGame')).toBeNull();
  expect(errors, errors.join('\n')).toEqual([]);
});
