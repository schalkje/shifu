/**
 * FIGURE-12: the figure keeps its width in CSS pixels at any device pixel
 * ratio. Runs in both projects, `chromium` (ratio 1) and `chromium-dpr2`
 * (ratio 2). Cases from `docs/changes/5-stick-plus-figure/test-design.md`.
 *
 * FIGURE-12.2 (a ratio change without a resize) is left to the unit tests in
 * `src/render/view.test.ts`: its optional e2e case 12.2 i was dropped because
 * Chromium's `Emulation.setDeviceMetricsOverride` changes
 * `window.devicePixelRatio` without firing the `change` event of a
 * `(resolution: ...)` media query list, so the browser cannot show it.
 */

import { expect, test } from '@playwright/test';
import {
  canvasOf,
  classCountsOf,
  openApp,
  pauseAt,
  shankWidthCss,
  shot,
  VIEWPORT,
} from './helpers';

test.describe('density', () => {
  test('FIGURE-12.1: the shank is as wide in CSS pixels at ratio 1 as at ratio 2', async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Opens both ratios itself; runs once.');
    const baseURL = testInfo.project.use.baseURL;
    const measured: { box: { width: number; height: number }; imageWidth: number }[] = [];
    const widths: { widthCss: number; rows: number }[] = [];
    for (const dsf of [1, 2]) {
      const context = await browser.newContext({
        baseURL,
        viewport: VIEWPORT,
        deviceScaleFactor: dsf,
      });
      try {
        const page = await context.newPage();
        await openApp(page);
        await pauseAt(page, 0);
        const png = await shot(page);
        await testInfo.attach(`shank-dpr${dsf}.png`, { body: png, contentType: 'image/png' });
        const box = await canvasOf(page).boundingBox();
        if (!box) throw new Error('No canvas box');
        const counts = await classCountsOf(page, png);
        measured.push({ box, imageWidth: counts.width });
        widths.push(await shankWidthCss(page, png, dsf));
      } finally {
        await context.close();
      }
    }
    const [one, two] = measured;
    expect(Math.abs(one.box.width - two.box.width)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(one.box.height - two.box.height)).toBeLessThanOrEqual(0.5);
    expect(two.imageWidth).toBe(2 * one.imageWidth);

    const [w1, w2] = widths;
    testInfo.annotations.push({
      type: 'shank width (CSS px)',
      description: `ratio 1: ${w1.widthCss.toFixed(2)} over ${w1.rows} rows; ratio 2: ${w2.widthCss.toFixed(2)} over ${w2.rows} rows`,
    });
    expect(Math.abs(w1.widthCss - w2.widthCss)).toBeLessThanOrEqual(1.0);
    // A real width, not a one-device-pixel line.
    for (const w of [w1, w2]) {
      expect(w.widthCss).toBeGreaterThanOrEqual(6);
      expect(w.widthCss).toBeLessThanOrEqual(40);
      expect(w.rows).toBeGreaterThanOrEqual(5);
    }
  });

  test('FIGURE-12.1: the drawing buffer is the CSS size times the device pixel ratio', async ({
    page,
  }) => {
    await openApp(page);
    const sizes = await canvasOf(page).evaluate((el) => {
      const canvas = el as HTMLCanvasElement;
      return {
        width: canvas.width,
        height: canvas.height,
        clientWidth: canvas.clientWidth,
        clientHeight: canvas.clientHeight,
        ratio: window.devicePixelRatio,
      };
    });
    expect(sizes.width).toBe(Math.floor(sizes.clientWidth * sizes.ratio));
    expect(sizes.height).toBe(Math.floor(sizes.clientHeight * sizes.ratio));
    const counts = await classCountsOf(page, await shot(page));
    expect(counts.width).toBe(sizes.clientWidth * sizes.ratio);
  });
});
