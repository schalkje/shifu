/**
 * FIGURE-9 (playback controls) and FIGURE-15 (frames on demand) in the
 * browser, on the Lesson screen. Cases from
 * `docs/changes/5-stick-plus-figure/test-design.md`, and FIGURE-15.2 n and o from
 * `docs/changes/17-app-shell/test-design.md`.
 * Anything that depends on real time states a bound, not a point.
 */

import { expect, type Page, test } from '@playwright/test';
import { WUJI_QISHI_PHASES } from '../src/movements/wuji-qishi';
import {
  buttonOf,
  clickBar,
  imageDiffOf,
  openApp,
  openDrawer,
  outputOf,
  pauseAt,
  preset,
  readTime,
  rotate,
  scrub,
  setSpeed,
  settle,
  shot,
  timelineOf,
} from './helpers';

/** Readings of the time readout, `count` of them `intervalMs` apart, the first at once. */
async function readings(page: Page, count: number, intervalMs: number): Promise<number[]> {
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    if (i > 0) await page.waitForTimeout(intervalMs);
    values.push(await readTime(page));
  }
  return values;
}

function expectNonDecreasing(values: readonly number[]): void {
  for (let i = 1; i < values.length; i++) {
    expect(values[i], `reading ${i} of ${values.join(', ')}`).toBeGreaterThanOrEqual(values[i - 1]);
  }
}

/** The Timeline slider's `max` attribute: the duration. */
async function timelineMax(page: Page): Promise<number> {
  await openDrawer(page);
  return Number(await timelineOf(page).getAttribute('max'));
}

test.describe('playback', { tag: '@real-time' }, () => {
  test('FIGURE-9.1: Play advances the time readout and the Timeline with it', async ({ page }) => {
    await openApp(page);
    expect(await readTime(page)).toBe(0);
    // Open, so that the Timeline can be read; the readout is always there.
    await openDrawer(page);
    await clickBar(page, 'Play');
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    const output = await outputOf(page).elementHandle();
    const slider = await timelineOf(page).elementHandle();
    const pairs: { time: number; slider: number }[] = [];
    for (let i = 0; i < 4; i++) {
      if (i > 0) await page.waitForTimeout(300);
      pairs.push(
        await page.evaluate(
          ([o, s]) => ({
            time: Number(o?.getAttribute('data-time')),
            slider: Number((s as HTMLInputElement | null)?.value),
          }),
          [output, slider] as const,
        ),
      );
    }
    for (let i = 1; i < pairs.length; i++) {
      expect(pairs[i].time).toBeGreaterThan(pairs[i - 1].time);
    }
    expect(pairs[3].time - pairs[0].time).toBeGreaterThanOrEqual(0.5);
    for (const pair of pairs) {
      expect(Math.abs(pair.slider - pair.time)).toBeLessThanOrEqual(0.05);
    }
  });

  test('FIGURE-9.1: the figure moves while playing', async ({ page }) => {
    const { png: first } = await openApp(page);
    await setSpeed(page, '2');
    await clickBar(page, 'Play');
    await expect
      .poll(() => readTime(page), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(WUJI_QISHI_PHASES.peak);
    await clickBar(page, 'Pause');
    await settle(page);
    const second = await shot(page);
    expect(await imageDiffOf(page, first, second, 24)).toBeGreaterThanOrEqual(500);
  });

  test('FIGURE-9.2: Pause holds the time and the figure, and Play resumes from there', async ({
    page,
  }) => {
    await openApp(page);
    await setSpeed(page, '2');
    await clickBar(page, 'Play');
    await expect.poll(() => readTime(page), { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
    await clickBar(page, 'Pause');
    await settle(page);
    const tp = await outputOf(page).getAttribute('data-time');
    const shot1 = await shot(page);
    await page.waitForTimeout(1000);
    expect(await outputOf(page).getAttribute('data-time')).toBe(tp);
    const shot2 = await shot(page);
    expect(await imageDiffOf(page, shot1, shot2, 2)).toBeLessThanOrEqual(20);
    await expect(buttonOf(page, 'Play')).toBeVisible();

    const paused = Number(tp);
    await clickBar(page, 'Play');
    const values = await readings(page, 11, 100);
    for (const value of values) expect(value).toBeGreaterThanOrEqual(paused);
    expect(values[0]).toBeLessThanOrEqual(paused + 1.0);
    expect(values[values.length - 1] - paused).toBeGreaterThanOrEqual(0.3);
  });

  test('FIGURE-9.2: quick Pause and Play never move the time back', async ({ page }) => {
    await openApp(page);
    await clickBar(page, 'Play');
    const values = [await readTime(page)];
    for (let i = 0; i < 5; i++) {
      await clickBar(page, 'Pause');
      values.push(await readTime(page));
      await clickBar(page, 'Play');
      values.push(await readTime(page));
    }
    expectNonDecreasing(values);
  });

  test('FIGURE-9.3: Restart while paused plays from 0', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 4);
    const start = Date.now();
    await clickBar(page, 'Restart');
    const values = await readings(page, 6, 100);
    // At speed 1 the time cannot pass 1.0 within 1 s of the click; later readings may.
    const elapsed = Date.now() - start;
    if (elapsed < 1000) {
      for (const value of values) expect(value).toBeLessThan(1.0);
    } else {
      expect(values[0]).toBeLessThan(1.0);
    }
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    expectNonDecreasing(values);
    expect(values[values.length - 1]).toBeGreaterThan(values[0]);
  });

  test('FIGURE-9.3: Restart while playing falls back to 0 and keeps playing', async ({ page }) => {
    await openApp(page);
    await clickBar(page, 'Play');
    await scrub(page, 5);
    await expect.poll(() => readTime(page)).toBeGreaterThanOrEqual(5);
    await clickBar(page, 'Restart');
    await expect.poll(() => readTime(page), { timeout: 1000 }).toBeLessThan(1.0);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
  });

  test('FIGURE-9.3: Restart at the end plays from 0', async ({ page }) => {
    await openApp(page);
    const max = await timelineMax(page);
    await scrub(page, max);
    await expect(outputOf(page)).toHaveAttribute('data-time', max.toFixed(2));
    await expect(buttonOf(page, 'Play')).toBeVisible();
    const start = Date.now();
    await clickBar(page, 'Restart');
    const values = await readings(page, 6, 100);
    const elapsed = Date.now() - start;
    expect(values[0]).toBeLessThan(1.0);
    if (elapsed < 1000) {
      for (const value of values) expect(value).toBeLessThan(1.0);
    }
    expectNonDecreasing(values);
    expect(values[values.length - 1]).toBeGreaterThan(values[0]);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
  });

  test('FIGURE-9.4: at 2x and 0.5x the time advances at that rate', async ({ page }) => {
    await openApp(page);
    const rate = async (speed: string): Promise<number> => {
      await pauseAt(page, 0);
      await setSpeed(page, speed);
      await clickBar(page, 'Play');
      // Start once the first played frame has drawn, so the clocks agree.
      await expect.poll(() => readTime(page)).toBeGreaterThan(0);
      const sample = () =>
        page.evaluate(() => ({
          t: Number(document.querySelector('output')?.getAttribute('data-time')),
          n: performance.now(),
        }));
      const a = await sample();
      await page.waitForTimeout(1500);
      const b = await sample();
      await clickBar(page, 'Pause');
      return (b.t - a.t) / ((b.n - a.n) / 1000);
    };
    const fast = await rate('2');
    const slow = await rate('0.5');
    expect(Math.abs(fast - 2) / 2).toBeLessThanOrEqual(0.15);
    expect(Math.abs(slow - 0.5) / 0.5).toBeLessThanOrEqual(0.15);
    expect(fast / slow).toBeGreaterThanOrEqual(3.4);
    expect(fast / slow).toBeLessThanOrEqual(4.6);
  });

  test('FIGURE-9.5: the Timeline sets the time readout', async ({ page }) => {
    await openApp(page);
    await scrub(page, 4.5);
    await settle(page);
    await expect(outputOf(page)).toHaveAttribute('data-time', '4.50');
    expect(await outputOf(page).textContent()).toMatch(/^4\.5 \/ /);
    expect(Number(await timelineOf(page).inputValue())).toBe(4.5);
  });

  test('FIGURE-9.5: two scrubs to the same time draw the same image', async ({ page }) => {
    await openApp(page);
    await pauseAt(page, 4.5);
    const a = await shot(page);
    await pauseAt(page, 9);
    const b = await shot(page);
    await pauseAt(page, 4.5);
    const c = await shot(page);
    expect(await imageDiffOf(page, a, c, 2)).toBeLessThanOrEqual(20);
    expect(await imageDiffOf(page, a, b, 24)).toBeGreaterThanOrEqual(300);
  });

  test('FIGURE-9.5: the pose at 0 is the same however it is reached', async ({ page }) => {
    const { png: first } = await openApp(page);
    await pauseAt(page, 4.5);
    await pauseAt(page, 0);
    const again = await shot(page);
    expect(await imageDiffOf(page, first, again, 2)).toBeLessThanOrEqual(20);
  });

  test('FIGURE-9.5: scrubbing to the end stops there', async ({ page }) => {
    await openApp(page);
    const max = await timelineMax(page);
    await scrub(page, max);
    await expect(outputOf(page)).toHaveAttribute('data-time', max.toFixed(2));
    await expect(buttonOf(page, 'Play')).toBeVisible();
  });

  test('FIGURE-9.5: scrubbing while playing keeps playing from the new time', async ({ page }) => {
    await openApp(page);
    await clickBar(page, 'Play');
    await scrub(page, 2);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    await expect.poll(() => readTime(page), { timeout: 1000 }).toBeGreaterThanOrEqual(2.0);
    expect(await readTime(page)).toBeLessThanOrEqual(3.5);
    await page.waitForTimeout(500);
    const later = await readTime(page);
    expect(later).toBeGreaterThanOrEqual(2.0);
    expect(later).toBeLessThanOrEqual(3.5);
  });

  test('FIGURE-9.5: scrubbing to 0 at 0 is harmless', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openApp(page);
    await scrub(page, 0);
    await settle(page);
    await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
    expect(errors).toEqual([]);
  });

  test('FIGURE-9.6: playback stops at the end, and Play restarts from 0', async ({ page }) => {
    await openApp(page);
    const max = await timelineMax(page);
    await setSpeed(page, '2');
    await pauseAt(page, 0);
    await clickBar(page, 'Play');
    await expect.poll(() => readTime(page), { timeout: 15_000 }).toBe(max);
    await expect(buttonOf(page, 'Play')).toBeVisible();
    await page.waitForTimeout(500);
    expect(await readTime(page)).toBe(max);
    await clickBar(page, 'Play');
    await expect.poll(() => readTime(page), { timeout: 1000 }).toBeLessThan(1.0);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    const values = await readings(page, 6, 100);
    expectNonDecreasing(values);
    expect(values[values.length - 1]).toBeGreaterThan(values[0]);
  });
});

test.describe('frames on demand', { tag: '@real-time' }, () => {
  test.beforeEach(async ({ page }) => {
    // Counts the page's animation frame requests (a test-side wrapper; the app has no hook).
    await page.addInitScript(() => {
      const w = window as unknown as { __rafCount: number };
      w.__rafCount = 0;
      const original = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => {
        w.__rafCount++;
        return original(callback);
      };
    });
  });

  const rafCount = (page: Page) =>
    page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);

  test('FIGURE-15.1: an idle page requests no frame', async ({ page }) => {
    await openApp(page);
    await page.waitForTimeout(250);
    const before = await rafCount(page);
    expect(before).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(1000);
    expect(await rafCount(page)).toBe(before);
  });

  test('FIGURE-15.2: a scrub, a rotation and a preset each request one frame', async ({ page }) => {
    await openApp(page);
    await openDrawer(page);
    await page.waitForTimeout(250);
    const steps: [string, () => Promise<void>][] = [
      ['Timeline to 3', () => scrub(page, 3)],
      ['Rotation to 120', () => rotate(page, 120)],
      ['Side', () => preset(page, 'Side')],
    ];
    for (const [name, step] of steps) {
      const before = await rafCount(page);
      await step();
      await page.waitForTimeout(250);
      expect(await rafCount(page), name).toBe(before + 1);
    }
  });

  test('FIGURE-15.2: a resize requests one or two frames, then none', async ({ page }) => {
    await openApp(page);
    await openDrawer(page);
    await page.waitForTimeout(250);
    const before = await rafCount(page);
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.waitForTimeout(250);
    const after = await rafCount(page);
    expect(after - before).toBeGreaterThanOrEqual(1);
    expect(after - before).toBeLessThanOrEqual(2);
    await page.waitForTimeout(250);
    expect(await rafCount(page)).toBe(after);
  });

  test('FIGURE-15.2: a change of theme requests one frame', async ({ page }) => {
    await openApp(page, 'dark');
    await page.waitForTimeout(250);
    for (const theme of ['light', 'dark'] as const) {
      const before = await rafCount(page);
      await page.emulateMedia({ colorScheme: theme });
      await page.waitForTimeout(250);
      expect(await rafCount(page), `to ${theme}`).toBe(before + 1);
    }
  });
});
