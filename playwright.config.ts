import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE_URL = `http://localhost:${PORT}`;

// Software WebGL so Phaser renders in headless Chromium without a GPU.
const chromiumWebGL = {
  launchOptions: {
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
};

// On a portrait phone the game shows "Gira el móvil" and pauses. The older tests drive the game
// on the portrait profiles (android, iphone), so those profiles start with this E2E-only switch on, which turns
// the portrait guard off (src/main.ts). tests/e2e/mobile-minimap.spec.ts removes it to test the guard itself.
//
// The real world replaced the test maps. The older specs drive the frozen test world
// (src/data/world.ts: public/test-world/data/ + public/maps/test/), so every profile starts with
// `flexymon.e2e.world = test`. Specs about the real world (world.spec.ts) remove it before the page loads.
const testWorld = { name: 'flexymon.e2e.world', value: 'test' };
const testWorldOnly = { cookies: [], origins: [{ origin: BASE_URL, localStorage: [testWorld] }] };
const allowPortrait = {
  cookies: [],
  origins: [
    { origin: BASE_URL, localStorage: [testWorld, { name: 'flexymon.e2e.allowPortrait', value: '1' }] },
  ],
};

export default defineConfig({
  testDir: './tests/e2e',
  // This build ships only the combat room (Sala de combate), so only its e2e specs run: smoke (a clean boot)
  // and arena (the room on the real world, which also proves the real content loads). The specs for the
  // set-aside world / story / shops / title stay in tests/e2e but are not collected. Widen this to run them.
  testMatch: ['**/smoke.spec.ts', '**/arena.spec.ts'],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',

  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },

  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        ...chromiumWebGL,
        storageState: testWorldOnly,
      },
    },
    {
      name: 'android',
      use: { ...devices['Pixel 7'], ...chromiumWebGL, storageState: allowPortrait },
    },
    {
      name: 'android-landscape',
      use: { ...devices['Pixel 7 landscape'], ...chromiumWebGL, storageState: testWorldOnly },
    },
    {
      // WebKit is the closest headless stand-in for iOS Safari.
      name: 'iphone',
      use: { ...devices['iPhone 14'], storageState: allowPortrait },
    },
  ],

  // Build with test hooks enabled, then serve the production bundle.
  // Override with E2E_SERVER_CMD if your build script differs (e.g. build-nolog).
  webServer: {
    command:
      process.env.E2E_SERVER_CMD ??
      `VITE_E2E=1 npm run build && npx vite preview --outDir dist --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
