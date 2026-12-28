/**
 * FIGURE-1.1 and FIGURE-2.2: the figure is drawn in its palette, and its
 * direction cues show from the Front, Side and Rear presets, in both themes.
 * Cases from `docs/changes/5-stick-plus-figure/test-design.md` and
 * `docs/changes/17-app-shell/test-design.md`.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { WUJI_QISHI_PHASES } from '../src/movements/wuji-qishi';
import {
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
  type PixelClass,
  preset,
  settle,
  shot,
  THEMES,
  type ThemeName,
} from './helpers';

for (const theme of THEMES) {
  test.describe(`stick+ figure, ${theme} theme`, () => {
    test('FIGURE-1.1: the canvas is an image with the label and shows the palette on the background', async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/#/movement/1');
      const canvas = page.getByRole('img', { name: CANVAS_LABEL, exact: true });
      await expect(canvas).toHaveCount(1);
      await expect(canvas).toBeVisible();
      expect(await canvas.evaluate((el) => el.tagName)).toBe('CANVAS');
      const box = await canvas.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(800);
      expect(box?.height).toBeGreaterThanOrEqual(400);

      const { counts } = await openApp(page, theme);
      expectMinimums(counts, ['background', 'segment', 'joint', 'grid']);
    });

    test('FIGURE-1.1: the figure lies inside the canvas, away from its corners', async ({
      page,
    }) => {
      const { png, counts } = await openApp(page, theme);
      expect(counts.corners.map((c) => CLASS_NAMES[c])).toEqual([
        'background',
        'background',
        'background',
        'background',
      ]);
      const bounds = await figureBoundsOf(page, png, theme);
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
      await openApp(page, theme);
      await page.waitForTimeout(1000);
      expect(errors).toEqual([]);
    });

    test('FIGURE-2.2: the Front, Side and Rear presets show the figure differently at rest and at the peak', async ({
      page,
    }, testInfo) => {
      await openApp(page, theme);
      const evidenceDir =
        process.env.SHIFU_EVIDENCE === '1'
          ? // The config file is in app/; the change folder is beside app/.
            path.resolve(
              path.dirname(testInfo.config.configFile ?? ''),
              '../docs/changes/17-app-shell/evidence',
            )
          : null;

      for (const [time, suffix] of [
        [0, ''],
        [WUJI_QISHI_PHASES.peak, '-peak'],
      ] as const) {
        await pauseAt(page, time);
        const pictures: Buffer[] = [];
        for (const name of ['Front', 'Side', 'Rear']) {
          await preset(page, name);
          await settle(page);
          const png = await shot(page);
          pictures.push(png);
          const file = `figure-${name.toLowerCase()}${suffix}-${theme}.png`;
          await testInfo.attach(file, { body: png, contentType: 'image/png' });
          if (evidenceDir !== null) {
            mkdirSync(evidenceDir, { recursive: true });
            writeFileSync(path.join(evidenceDir, file), png);
          }
          const counts: ClassCounts = await classCountsOf(page, png, theme);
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
      await openApp(page, theme);
      await pauseAt(page, 0);
      await preset(page, 'Front');
      await settle(page);
      const front = await cuesOf(page, await shot(page), theme);
      await preset(page, 'Rear');
      await settle(page);
      const rear = await cuesOf(page, await shot(page), theme);
      expect(front.headJoint).toBeGreaterThanOrEqual(12);
      expect(front.headJoint).toBeGreaterThanOrEqual(3 * rear.headJoint);
    });

    test('FIGURE-2.2: from the side the face and the toes point the same way', async ({ page }) => {
      await openApp(page, theme);
      await pauseAt(page, 0);
      await preset(page, 'Side');
      await settle(page);
      const side = await cuesOf(page, await shot(page), theme);
      // The camera at +x sees the figure, which faces +z, facing screen-left.
      expect(side.headJointCentroidX).toBeLessThanOrEqual(side.headCenterX - 1);
      const h = side.bounds.height;
      expect(side.axisX - side.footMinX).toBeGreaterThanOrEqual(
        side.footMaxX - side.axisX + 0.04 * h,
      );
    });
  });
}

test.describe('pixel classes', () => {
  // "Pixel classes per theme" of the test design.
  type Examples = readonly (readonly [PixelClass, ...(readonly [number, number, number])[]])[];
  // biome-ignore format: one row for each cell of the table in the test design.
  const EXAMPLES: Readonly<Record<ThemeName, Examples>> = {
    light: [
      ['background', [246, 242, 233], [243, 245, 230]],
      ['grid', [213, 207, 194], [220, 200, 200]],
      ['segment', [36, 71, 74], [14, 34, 35], [40, 78, 81]],
      ['joint', [95, 144, 136], [47, 75, 70], [104, 157, 148]],
      // Edges, page colours, and the dark palette.
      ['other', [89, 114, 114], [141, 157, 154], [133, 169, 160]],
      ['other', [34, 37, 42], [166, 61, 47], [133, 129, 122]],
      ['other', [26, 140, 138], [163, 217, 207], [20, 24, 31]],
    ],
    dark: [
      ['background', [20, 24, 31], [23, 21, 28]],
      ['grid', [52, 59, 70]],
      ['segment', [26, 140, 138], [9, 72, 71], [29, 152, 150]],
      ['joint', [163, 217, 207], [85, 116, 110], [177, 235, 224]],
      // An edge, page colours, and the palettes of #5 and of the light theme.
      ['other', [22, 53, 58]],
      ['other', [236, 231, 220], [229, 138, 118], [115, 123, 135]],
      ['other', [53, 53, 56], [90, 90, 94], [36, 71, 74], [246, 242, 233]],
    ],
  };

  test('FIGURE-1.1: the pixel classes sort the palette and its shades', () => {
    for (const theme of THEMES) {
      for (const [expected, ...triples] of EXAMPLES[theme]) {
        for (const [r, g, b] of triples) {
          expect(classifyName(r, g, b, theme), `(${r}, ${g}, ${b}) in ${theme}`).toBe(expected);
        }
      }
    }
  });

  test('FIGURE-1.1: a picture in light has no background of the dark theme', async ({ page }) => {
    const { png, counts } = await openApp(page, 'light');
    expectMinimums(counts, ['background']);
    expect((await classCountsOf(page, png, 'dark')).background).toBe(0);
  });
});
