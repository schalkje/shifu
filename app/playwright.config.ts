import { defineConfig, devices } from '@playwright/test';

// SHIFU_E2E_PORT moves the run off 5199, for example when another worktree's
// dev server holds it. Run one e2e suite at a time (see app/README.md).
const PORT = Number(process.env.SHIFU_E2E_PORT ?? 5199);
const BASE_URL = `http://localhost:${PORT}`;
const VIEWPORT = { width: 1280, height: 720 };

export default defineConfig({
  testDir: 'e2e',
  reporter: [['list'], ['html', { open: 'never' }]],
  // The playback tests depend on real time; one worker keeps them from
  // competing for the CPU with the software WebGL renderer.
  workers: 1,
  use: {
    baseURL: BASE_URL,
    // A failing test keeps its trace and a screenshot in the HTML report.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, deviceScaleFactor: 1 },
    },
    {
      // FIGURE-12: the density tests again at device pixel ratio 2.
      name: 'chromium-dpr2',
      testMatch: /density\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT, deviceScaleFactor: 2 },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    // Always start this app's own server, so a stale server on the port is never tested.
    reuseExistingServer: false,
  },
});
