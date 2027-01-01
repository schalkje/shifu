import { defineConfig, devices } from '@playwright/test';

// SHIFU_E2E_PORT moves the run off 5199, for example when another worktree's
// dev server holds it. Run one e2e suite at a time (see app/README.md).
const PORT = Number(process.env.SHIFU_E2E_PORT ?? 5199);
const BASE_URL = `http://localhost:${PORT}`;
const VIEWPORT = { width: 1280, height: 720 };
// Tests that measure real time or count frames: playing on the real clock, or a
// CSS transition. Other work on the CPU, such as the software WebGL renderer of
// another test, slows the app down and makes them fail.
const REAL_TIME = /@real-time/;
// The app shell (#37), the recorded voice (#58), the lesson screen (#59), the
// Flows (#94), lessons 1 (#22) and 2 (#24) and the hand shapes (#98, the page
// `hands`), tested in WebKit too, the engine of the iPhone's browser.
const APP_SHELL = /(shell|theme|bar|voice|flow|lesson-screen|lesson-1|lesson-2|hands)\.spec\.ts/;

export default defineConfig({
  testDir: 'e2e',
  reporter: [['list'], ['html', { open: 'never' }]],
  // Tests run side by side, on a third of the owner's 12 processors and most of
  // the CI runner's 4, except the @real-time ones (see the projects).
  workers: process.env.CI ? 3 : 4,
  fullyParallel: true,
  use: {
    baseURL: BASE_URL,
    // A failing test keeps its trace and a screenshot in the HTML report.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      grepInvert: REAL_TIME,
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, deviceScaleFactor: 1 },
    },
    {
      // FIGURE-12: the density tests again at device pixel ratio 2.
      name: 'chromium-dpr2',
      testMatch: /density\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, deviceScaleFactor: 2 },
    },
    {
      name: 'webkit',
      testMatch: APP_SHELL,
      grepInvert: REAL_TIME,
      use: { ...devices['Desktop Safari'], viewport: VIEWPORT, deviceScaleFactor: 1 },
    },
    {
      // One at a time, and only after every other test has finished. When one of
      // those fails, these do not run.
      name: 'chromium-real-time',
      grep: REAL_TIME,
      workers: 1,
      fullyParallel: false,
      dependencies: ['chromium', 'chromium-dpr2', 'webkit'],
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, deviceScaleFactor: 1 },
    },
    {
      // After Chromium's, so that these run alone too.
      name: 'webkit-real-time',
      testMatch: APP_SHELL,
      grep: REAL_TIME,
      workers: 1,
      fullyParallel: false,
      dependencies: ['chromium-real-time'],
      use: { ...devices['Desktop Safari'], viewport: VIEWPORT, deviceScaleFactor: 1 },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    // Always start this app's own server, so a stale server on the port is never tested.
    reuseExistingServer: false,
  },
});
