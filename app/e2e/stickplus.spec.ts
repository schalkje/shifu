/**
 * FIGURE-1.1 and FIGURE-2.2: the figure is drawn in its palette, and its
 * direction cues show from the Front, Side and Rear presets. Cases from
 * `docs/changes/5-stick-plus-figure/test-design.md`.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { WUJI_QISHI_PHASES } from '../src/movements/wuji-qishi';
import {
  buttonOf,
  CANVAS_LABEL,
  CLASS_NAMES,
  type ClassCounts,
  classCountsOf,
  classifyName,
  cuesOf,
  expectMinimums,
  figureBoundsOf,
  imageDiffOf,
  openApp,
  outputOf,
  pauseAt,
  settle,
  shot,
} from './helpers';

test.describe('stick+ figure', () => {
  test('FIGURE-1.1: the canvas is an image with the label and shows the palette on the background', async ({
    page,
  }) => {
    await page.goto('/');
    const canvas = page.getByRole('img', { name: CANVAS_LABEL, exact: true });
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toBeVisible();
    expect(await canvas.evaluate((el) => el.tagName)).toBe('CANVAS');
    const box = await canvas.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(800);
    expect(box?.height).toBeGreaterThanOrEqual(400);

    const { counts } = await openApp(page);
    expectMinimums(counts, ['background', 'segment', 'joint', 'grid']);
  });

  test('FIGURE-1.1: the figure lies inside the canvas, away from its corners', async ({ page }) => {
    const { png, counts } = await openApp(page);
    expect(counts.corners.map((c) => CLASS_NAMES[c])).toEqual([
      'background',
      'background',
      'background',
      'background',
    ]);
    const bounds = await figureBoundsOf(page, png);
    if (bounds === null) throw new Error('No figure');
    expect(bounds.left).toBeGreaterThanOrEqual(2);
    expect(bounds.top).toBeGreaterThanOrEqual(2);
    expect(counts.width - 1 - bounds.right).toBeGreaterThanOrEqual(2);
    expect(counts.height - 1 - bounds.bottom).toBeGreaterThanOrEqual(2);
    expect(bounds.height / counts.height).toBeGreaterThanOrEqual(0.35);
    expect(bounds.height / counts.height).toBeLessThanOrEqual(0.92);
    expect(counts.other).toBeLessThanOrEqual(0.15 * counts.total);
  });

  test('FIGURE-1.1: loading and drawing the first frame reports no error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    await openApp(page);
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  test('FIGURE-1.1: the pixel classes sort the palette and its shades', () => {
    const triples: [number, number, number][] = [
      [53, 53, 56],
      [55, 51, 59],
      [90, 90, 94],
      [26, 140, 138],
      [13, 70, 69],
      [60, 200, 195],
      [163, 217, 207],
      [107, 145, 138],
      [200, 240, 228],
      [255, 0, 0],
      [0, 0, 0],
      [128, 128, 128],
      [70, 70, 74],
    ];
    expect(triples.map(([r, g, b]) => classifyName(r, g, b))).toEqual([
      'background',
      'background',
      'grid',
      'segment',
      'segment',
      'segment',
      'joint',
      'joint',
      'joint',
      'other',
      'other',
      'other',
      'other',
    ]);
  });

  test('FIGURE-2.2: the Front, Side and Rear presets show the figure differently at rest and at the peak', async ({
    page,
  }, testInfo) => {
    await openApp(page);
    const evidenceDir =
      process.env.SHIFU_EVIDENCE === '1'
        ? // The config file is in app/; the change folder is beside app/.
          path.resolve(
            path.dirname(testInfo.config.configFile ?? ''),
            '../docs/changes/5-stick-plus-figure/evidence',
          )
        : null;

    for (const [time, suffix] of [
      [0, ''],
      [WUJI_QISHI_PHASES.peak, '-peak'],
    ] as const) {
      await pauseAt(page, time);
      const pictures: Buffer[] = [];
      for (const preset of ['Front', 'Side', 'Rear']) {
        await buttonOf(page, preset).click();
        await settle(page);
        const png = await shot(page);
        pictures.push(png);
        const name = `figure-${preset.toLowerCase()}${suffix}.png`;
        await testInfo.attach(name, { body: png, contentType: 'image/png' });
        if (evidenceDir !== null) {
          mkdirSync(evidenceDir, { recursive: true });
          writeFileSync(path.join(evidenceDir, name), png);
        }
        const counts: ClassCounts = await classCountsOf(page, png);
        expectMinimums(counts, ['segment', 'joint']);
      }
      await expect(outputOf(page)).toHaveAttribute('data-time', time.toFixed(2));
      for (const [i, j] of [
        [0, 1],
        [0, 2],
        [1, 2],
      ]) {
        expect(
          await imageDiffOf(page, pictures[i], pictures[j], 24),
          `pictures ${i} and ${j} at t=${time}`,
        ).toBeGreaterThanOrEqual(300);
      }
    }
  });

  test('FIGURE-2.2: the face marker shows from the front and is hidden from the rear', async ({
    page,
  }) => {
    await openApp(page);
    await pauseAt(page, 0);
    await buttonOf(page, 'Front').click();
    await settle(page);
    const front = await cuesOf(page, await shot(page));
    await buttonOf(page, 'Rear').click();
    await settle(page);
    const rear = await cuesOf(page, await shot(page));
    expect(front.headJoint).toBeGreaterThanOrEqual(12);
    expect(front.headJoint).toBeGreaterThanOrEqual(3 * rear.headJoint);
  });

  test('FIGURE-2.2: from the side the face and the toes point the same way', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 0);
    await buttonOf(page, 'Side').click();
    await settle(page);
    const side = await cuesOf(page, await shot(page));
    // The camera at +x sees the figure, which faces +z, facing screen-left.
    expect(side.headJointCentroidX).toBeLessThanOrEqual(side.headCenterX - 1);
    const h = side.bounds.height;
    expect(side.axisX - side.footMinX).toBeGreaterThanOrEqual(
      side.footMaxX - side.axisX + 0.04 * h,
    );
  });
});
