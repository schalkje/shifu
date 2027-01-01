/**
 * FIGURE-22.1 and FIGURE-22.3: the development page `#/hands` shows every hand shape,
 * from three sides and in both themes. Cases k to q of "FIGURE-22.1: Four shapes" in
 * `docs/changes/98-hand-shapes/test-design.md`.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  classCountsOf,
  expectMinimums,
  expectNoSidewaysScroll,
  figureBoundsOf,
  imageDiffOf,
  settle,
  shot,
  THEMES,
  type ThemeName,
  waitForFigure,
} from './helpers';

const LABEL = 'Stick+ figure performing hand shapes';
const SHAPES = ['relaxed', 'settled', 'fist', 'hook'] as const;
type Shape = (typeof SHAPES)[number];
const ARMS = ['raised', 'hanging'] as const;
const VIEWS = ['front', 'side', 'rear'] as const;
/** What the page opens on. */
const OPENS_ON = ['relaxed', 'raised', 'front'] as const;
const BUTTONS = [...SHAPES, ...ARMS, ...VIEWS] as const;

/**
 * The fewest pixels two shapes of one theme differ by (case m). The smallest pair
 * measured, fist and hook from the side at 1280 by 720, was about twice this.
 */
const MIN_SHAPE_DIFFERENCE = 100;
/** The largest channel difference that still counts as the same pixel. */
const TOLERANCE = 24;

async function expectPressed(page: Page, name: string, pressed = true): Promise<void> {
  await expect(buttonOf(page, name)).toHaveAttribute('aria-pressed', String(pressed));
}

/** Of the four shape buttons, only `shape` is pressed. */
async function expectOnlyShape(page: Page, shape: Shape): Promise<void> {
  for (const name of SHAPES) await expectPressed(page, name, name === shape);
}

/** Opens `#/hands` in a theme and waits for its first frame. */
async function openHands(page: Page, theme: ThemeName): Promise<void> {
  await page.emulateMedia({ colorScheme: theme });
  await page.goto('/#/hands');
  await expect(canvasOf(page)).toHaveAttribute('aria-label', LABEL);
  await waitForFigure(page, theme);
}

/** Presses a button of the page and returns the picture drawn after it. */
async function choose(page: Page, name: string): Promise<Buffer> {
  await buttonOf(page, name).click();
  await expectPressed(page, name);
  await settle(page);
  return shot(page);
}

const differenceOf = (page: Page, a: Buffer, b: Buffer): Promise<number> =>
  imageDiffOf(page, a, b, TOLERANCE);

/**
 * One picture of the upper body of each of `pngs`, side by side with its name, all
 * cropped to the same rectangle.
 */
async function upperBodies(
  page: Page,
  pngs: readonly Buffer[],
  names: readonly string[],
  theme: ThemeName,
): Promise<Buffer> {
  const boxes = [];
  for (const png of pngs) {
    const box = await figureBoundsOf(page, png, theme);
    if (box === null) throw new Error('No figure');
    boxes.push(box);
  }
  const margin = 12;
  const left = Math.max(0, Math.min(...boxes.map((b) => b.left)) - margin);
  const top = Math.max(0, Math.min(...boxes.map((b) => b.top)) - margin);
  const right = Math.min(boxes[0].imageWidth, Math.max(...boxes.map((b) => b.right)) + margin);
  // Down to the hips and a little further, where the hanging hands are.
  const bottom = Math.max(...boxes.map((b) => b.top + Math.round(0.65 * b.height)));
  const base64 = await page.evaluate(
    async ({ images, names, left, top, width, height, ink }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width * images.length;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No 2D context');
      context.font = '16px sans-serif';
      for (const [i, image] of images.entries()) {
        const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        context.drawImage(bitmap, left, top, width, height, i * width, 0, width, height);
        context.fillStyle = ink;
        context.fillText(names[i], i * width + 6, height - 8);
      }
      return canvas.toDataURL('image/png').split(',')[1];
    },
    {
      images: pngs.map((png) => png.toString('base64')),
      names: [...names],
      left,
      top,
      width: right - left,
      height: bottom - top,
      ink: theme === 'light' ? '#22252a' : '#ece7dc',
    },
  );
  return Buffer.from(base64, 'base64');
}

test('FIGURE-22.1: the hands page opens on a relaxed raised hand from the front, with no error', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/#/hands');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hands');
  await expect(page.getByRole('img', { name: LABEL, exact: true })).toBeVisible();
  for (const name of BUTTONS) {
    await expectPressed(page, name, (OPENS_ON as readonly string[]).includes(name));
  }
  await waitForFigure(page, 'light');
  expect(errors).toEqual([]);
});

for (const theme of THEMES) {
  test.describe(`hand shapes, ${theme} theme`, () => {
    test('FIGURE-22.3: each shape button draws the hands in the two colours of the theme', async ({
      page,
    }) => {
      await openHands(page, theme);
      // Relaxed last, so that every button changes the shape.
      for (const shape of [...SHAPES.slice(1), SHAPES[0]]) {
        const png = await choose(page, shape);
        await expectOnlyShape(page, shape);
        expectMinimums(await classCountsOf(page, png, theme), ['segment', 'joint']);
      }
    });

    test('FIGURE-22.1: the pictures of every two shapes differ', async ({ page }, testInfo) => {
      await openHands(page, theme);
      // Hanging arms have the same pose for every shape, so only the hands differ. This
      // also shows that the shapes reach the drawing.
      await choose(page, 'hanging');
      await choose(page, 'side');
      const pictures = new Map<Shape, Buffer>();
      for (const shape of SHAPES) pictures.set(shape, await choose(page, shape));

      const differences: Record<string, number> = {};
      for (const [i, first] of SHAPES.entries()) {
        for (const second of SHAPES.slice(i + 1)) {
          differences[`${first}/${second}`] = await differenceOf(
            page,
            pictures.get(first) as Buffer,
            pictures.get(second) as Buffer,
          );
        }
      }
      testInfo.annotations.push({
        type: 'differing pixels',
        description: JSON.stringify(differences),
      });
      for (const [pair, count] of Object.entries(differences)) {
        expect(count, pair).toBeGreaterThanOrEqual(MIN_SHAPE_DIFFERENCE);
      }
    });
  });
}

test('FIGURE-22.1: hanging arms, side and rear change the picture and keep the shape', async ({
  page,
}) => {
  await openHands(page, 'light');
  let before = await choose(page, 'settled');
  for (const name of ['hanging', 'side', 'rear']) {
    const after = await choose(page, name);
    expect(await differenceOf(page, before, after), name).toBeGreaterThanOrEqual(
      MIN_SHAPE_DIFFERENCE,
    );
    await expectOnlyShape(page, 'settled');
    before = after;
  }
  await expectPressed(page, 'hanging');
  await expectPressed(page, 'rear');
});

for (const [from, to] of [
  ['light', 'dark'],
  ['dark', 'light'],
] as const) {
  test(`FIGURE-22.3: a fist stays when the theme changes from ${from} to ${to}`, async ({
    page,
  }) => {
    await openHands(page, from);
    await choose(page, 'fist');
    await page.emulateMedia({ colorScheme: to });
    const { counts } = await waitForFigure(page, to);
    expectMinimums(counts, ['background', 'segment', 'joint']);
    expect((await classCountsOf(page, await shot(page), from)).background).toBe(0);
    await expectOnlyShape(page, 'fist');
  });
}

test('FIGURE-22.1: on a phone every button is in the page and can be pressed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openHands(page, 'light');
  await expectNoSidewaysScroll(page);
  // Each group ends away from what the page opens on, so that every press changes it.
  for (const name of [
    ...SHAPES.slice(1),
    'relaxed',
    'hanging',
    'raised',
    'side',
    'rear',
    'front',
  ]) {
    const button = buttonOf(page, name);
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.click();
    await expectPressed(page, name);
  }
  await expectNoSidewaysScroll(page);
});

/** Case q: attached to the report, and with `SHIFU_EVIDENCE=1` also written as evidence. */
for (const theme of THEMES) {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    const size = `${viewport.width}x${viewport.height}`;
    test(`FIGURE-22.1: pictures of each shape from three sides, ${theme}, ${size}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await openHands(page, theme);
      const evidenceDir =
        process.env.SHIFU_EVIDENCE === '1'
          ? // The config file is in app/; the change folder is beside app/.
            path.resolve(
              path.dirname(testInfo.config.configFile ?? ''),
              '../docs/changes/98-hand-shapes/evidence',
            )
          : null;

      for (const view of VIEWS) {
        await buttonOf(page, view).click();
        const pictures: Buffer[] = [];
        for (const shape of SHAPES) {
          const png = await choose(page, shape);
          await expectPressed(page, view);
          const counts = await classCountsOf(page, png, theme);
          expect(counts.segment, `${shape}, ${view}`).toBeGreaterThan(0);
          expect(counts.joint, `${shape}, ${view}`).toBeGreaterThan(0);
          pictures.push(png);
        }
        const picture = await upperBodies(page, pictures, SHAPES, theme);
        const file = `hands-${SHAPES.join('-')}-${view}-${theme}-${size}.png`;
        await testInfo.attach(file, { body: picture, contentType: 'image/png' });
        if (evidenceDir !== null) {
          mkdirSync(evidenceDir, { recursive: true });
          writeFileSync(path.join(evidenceDir, file), picture);
        }
      }
    });
  }
}
