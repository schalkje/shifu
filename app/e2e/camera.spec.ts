/**
 * FIGURE-10: the camera orbits the figure horizontally, the presets set its
 * azimuth, and camera changes leave the playback alone. Cases from
 * `docs/changes/5-stick-plus-figure/test-design.md`. The camera is seen
 * through the figure's bounds in screenshots; the app has no test hook. The
 * controls are in the Lesson screen's drawer, which the helpers open.
 */

import { expect, type Page, test } from '@playwright/test';
import {
  type Bounds,
  buttonOf,
  canvasOf,
  clickBar,
  circularDistance,
  dragCanvas,
  figureBoundsOf,
  imageDiffOf,
  openApp,
  openDrawer,
  outputOf,
  pauseAt,
  preset,
  readTime,
  rotate,
  rotationOf,
  setSpeed,
  settle,
  shot,
} from './helpers';

async function rotationValue(page: Page): Promise<number> {
  await openDrawer(page);
  return Number(await rotationOf(page).inputValue());
}

async function boundsNow(page: Page): Promise<Bounds> {
  const bounds = await figureBoundsOf(page, await shot(page));
  if (bounds === null) throw new Error('No figure in the screenshot');
  return bounds;
}

/** Expects `a` within `fraction` of `b`, relative to `b`. */
function expectWithin(a: number, b: number, fraction: number, what: string): void {
  expect(Math.abs(a - b), `${what}: ${a} against ${b}`).toBeLessThanOrEqual(fraction * b);
}

async function canvasClientHeight(page: Page): Promise<number> {
  return canvasOf(page).evaluate((el) => el.clientHeight);
}

test.describe('camera', () => {
  test('FIGURE-10.1: the Rotation slider circles the camera at a fixed height, looking at the figure', async ({
    page,
  }) => {
    await openApp(page);
    await pauseAt(page, 6);
    const widths = new Map<number, number>();
    let first: Bounds | null = null;
    for (const azimuth of [0, 45, 90, 135, 180, 225, 270, 315, 359]) {
      await rotate(page, azimuth);
      await settle(page);
      const b = await boundsNow(page);
      first ??= b;
      widths.set(azimuth, b.width);
      expect(Math.abs(b.centerX - b.imageWidth / 2), `centre at ${azimuth}`).toBeLessThanOrEqual(
        0.06 * b.imageWidth,
      );
      expect(Math.abs(b.top - first.top), `top at ${azimuth}`).toBeLessThanOrEqual(
        0.04 * b.imageHeight,
      );
      expect(Math.abs(b.bottom - first.bottom), `bottom at ${azimuth}`).toBeLessThanOrEqual(
        0.04 * b.imageHeight,
      );
    }
    const w = (a: number) => widths.get(a) ?? Number.NaN;
    expect(w(0)).toBeGreaterThanOrEqual(1.15 * w(90));
    expectWithin(w(180), w(0), 0.08, 'width at 180');
    expectWithin(w(270), w(90), 0.08, 'width at 270');
    expectWithin(w(359), w(0), 0.08, 'width at 359');
  });

  test('FIGURE-10.1: a horizontal drag of a quarter of the height turns the camera 90 degrees, a full height 360', async ({
    page,
  }) => {
    await openApp(page);
    await pauseAt(page, 0);
    const height = await canvasClientHeight(page);
    // Start left of the centre so the full-height drag stays inside the canvas.
    const startDx = -height / 2;
    await dragCanvas(page, height / 4, 0, { startDx, steps: 40 });
    await settle(page);
    const quarter = await rotationValue(page);
    expect(Math.abs(circularDistance(quarter, 0) - 90), `value ${quarter}`).toBeLessThanOrEqual(4);

    await dragCanvas(page, height, 0, { startDx, steps: 80 });
    await settle(page);
    const full = await rotationValue(page);
    expect(circularDistance(full, quarter), `value ${full} after ${quarter}`).toBeLessThanOrEqual(
      4,
    );
  });

  test('FIGURE-10.1: a vertical drag neither tilts, pans nor zooms', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 0);
    const a = await shot(page);
    const before = await rotationValue(page);
    await dragCanvas(page, 0, 150, { startDx: 0, steps: 30 });
    await settle(page);
    const b = await shot(page);
    expect(await imageDiffOf(page, a, b, 24)).toBeLessThanOrEqual(50);
    expect(await rotationValue(page)).toBe(before);
  });

  test('FIGURE-10.1: the arrow key on the Rotation slider turns the camera by one degree', async ({
    page,
  }) => {
    await openApp(page);
    await pauseAt(page, 0);
    await rotate(page, 90);
    await settle(page);
    const a = await shot(page);
    await openDrawer(page);
    await rotationOf(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(rotationOf(page)).toHaveValue('91');
    await settle(page);
    const b = await shot(page);
    expect(await imageDiffOf(page, a, b, 24)).toBeGreaterThanOrEqual(50);
  });

  test('FIGURE-10.2: Front, Side and Rear set the azimuth to 0, 90 and 180', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 0);
    for (const [name, value] of [
      ['Front', 0],
      ['Side', 90],
      ['Rear', 180],
    ] as const) {
      await preset(page, name);
      expect(await rotationValue(page), name).toBe(value);
    }
  });

  test('FIGURE-10.2: a preset and the Rotation slider reach the same view', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 0);
    for (const [name, value] of [
      ['Front', 0],
      ['Side', 90],
      ['Rear', 180],
    ] as const) {
      await preset(page, name);
      await settle(page);
      const byPreset = await shot(page);
      // Move away first, so setting the slider is a change.
      await rotate(page, 45);
      await settle(page);
      await rotate(page, value);
      await settle(page);
      const bySlider = await shot(page);
      expect(await imageDiffOf(page, byPreset, bySlider, 2), name).toBeLessThanOrEqual(20);
    }
  });

  test('FIGURE-10.2: the presets give their azimuth from any azimuth and in any order', async ({
    page,
  }) => {
    await openApp(page);
    await pauseAt(page, 0);
    const value: Record<string, number> = { Front: 0, Side: 90, Rear: 180 };
    const order = ['Front', 'Side', 'Rear', 'Rear', 'Side', 'Front'];
    for (const name of order) {
      await preset(page, name);
      expect(await rotationValue(page), name).toBe(value[name]);
    }
    for (const from of [200, 340]) {
      for (const name of ['Front', 'Side', 'Rear']) {
        await rotate(page, from);
        expect(await rotationValue(page)).toBe(from);
        await preset(page, name);
        expect(await rotationValue(page), `${name} from ${from}`).toBe(value[name]);
      }
    }
  });

  test('FIGURE-10.2: the figure is wider from the front and rear than from the side', async ({
    page,
  }) => {
    await openApp(page);
    await pauseAt(page, 6);
    const width: Record<string, number> = {};
    for (const name of ['Front', 'Side', 'Rear']) {
      await preset(page, name);
      await settle(page);
      width[name] = (await boundsNow(page)).width;
    }
    expect(width.Front).toBeGreaterThanOrEqual(1.15 * width.Side);
    expectWithin(width.Rear, width.Front, 0.08, 'rear width');
  });

  test('FIGURE-10.3: camera changes during playback keep the time advancing', {
    tag: '@real-time',
  }, async ({ page }) => {
    await openApp(page);
    // Half speed: the actions take most of the 16 s of the movement on a slow machine.
    await setSpeed(page, '0.5');
    await clickBar(page, 'Play');
    const height = await canvasClientHeight(page);
    const actions: (() => Promise<unknown>)[] = [
      () => rotate(page, 90),
      () => preset(page, 'Side'),
      () => preset(page, 'Rear'),
      () => dragCanvas(page, height / 8, 0, { startDx: 0, steps: 20 }),
      () => preset(page, 'Front'),
    ];
    const values = [await readTime(page)];
    const start = Date.now();
    for (const action of actions) {
      await page.waitForTimeout(400);
      values.push(await readTime(page));
      await action();
      values.push(await readTime(page));
      await expect(buttonOf(page, 'Pause')).toBeVisible();
    }
    // Let at least 2 s pass in all.
    await page.waitForTimeout(Math.max(0, 2000 - (Date.now() - start)));
    values.push(await readTime(page));
    for (let i = 1; i < values.length; i++) {
      expect(values[i], `reading ${i} of ${values.join(', ')}`).toBeGreaterThanOrEqual(
        values[i - 1],
      );
    }
    expect(values[values.length - 1] - values[0]).toBeGreaterThanOrEqual(0.8);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
  });

  test('FIGURE-10.3: camera changes while paused leave the pose as it was', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 6);
    await preset(page, 'Front');
    await settle(page);
    const a = await shot(page);
    const height = await canvasClientHeight(page);
    const actions: (() => Promise<unknown>)[] = [
      () => rotate(page, 137),
      () => rotate(page, 271),
      () => preset(page, 'Side'),
      () => preset(page, 'Rear'),
      () => dragCanvas(page, height / 8, 0, { startDx: 0, steps: 20 }),
      // Not Front: Rear turned the mirroring off, and Front leaves it off.
      () => preset(page, 'Follow me'),
    ];
    for (const action of actions) {
      await action();
      await expect(outputOf(page)).toHaveAttribute('data-time', '6.00');
    }
    await settle(page);
    const b = await shot(page);
    expect(await imageDiffOf(page, a, b, 2)).toBeLessThanOrEqual(50);
  });
});
