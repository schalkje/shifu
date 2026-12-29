/**
 * LESSON-13.3 and LESSON-13.4: lesson 2, Part the wild horse's mane, stays in
 * view while it travels, and opens from Home. Cases from
 * `docs/changes/24-lesson-2/test-design.md`; the names are written here as
 * literals, not imported from the app, so a wrong name in the app fails the
 * tests. The lesson's data and timing are in `src/lessons/lesson-2.test.ts`.
 *
 * Every case runs on the controlled clock, at 0 s after `openLessonOnClock`.
 */

import { expect, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  drawFirstFrame,
  figureBoundsOf,
  installClock,
  lessonOf,
  linkOf,
  openLessonOnClock,
  outputOf,
  shotAsIs,
  stepFrames,
} from './helpers';

const KEY = 'shifu.progress';
const TITLE = "Part the wild horse's mane";
const MOVEMENT = "Part the Wild Horse's Mane";
/** The canvas label, up to the movement's name. */
const PERFORMING = 'Stick+ figure performing ';

const headingOf = (page: Page) => page.getByRole('heading', { level: 1 });

test.describe('lesson 2 in view', () => {
  // The theme whose pixel classes `figureBoundsOf` uses by default.
  test.use({ colorScheme: 'dark' });

  /** The steps between two pictures: 2 s of the lesson. */
  const STEPS = 8;
  /** Well over the lesson's 136.8 s in samples, so a stopped lesson fails instead of looping. */
  const MAX_SAMPLES = 90;

  // Where the figure stands in the picture does not depend on the browser's engine.
  test.skip(({ browserName }) => browserName !== 'chromium', 'one engine is enough');

  // On the narrow screen the whole lesson; on the wide one, with more room, the last
  // two rounds, which walk the whole way at full speed and step back over it.
  for (const { viewport, skipped, stepBacks } of [
    { viewport: { width: 390, height: 844 }, skipped: 0, stepBacks: 8 },
    { viewport: { width: 1440, height: 900 }, skipped: 4, stepBacks: 4 },
  ]) {
    const size = `${viewport.width} x ${viewport.height}`;
    test(`LESSON-13.3: at ${size} the whole figure stays in view, also while it steps back`, async ({
      page,
    }) => {
      // A picture every 2 s.
      test.setTimeout(180_000);
      await page.setViewportSize(viewport);
      await openLessonOnClock(page, 2);
      for (let i = 0; i < skipped; i++) await buttonOf(page, 'Next').click();
      if (skipped > 0) await stepFrames(page);

      const outside: string[] = [];
      let blending = 0;
      /** Looks at the frame shown now. */
      const look = async (): Promise<void> => {
        const lesson = lessonOf(page);
        const time = await lesson.getAttribute('data-time');
        if ((await lesson.getAttribute('data-blending')) === 'true') blending++;
        const png = await shotAsIs(page);
        const b = await figureBoundsOf(page, png);
        const inView =
          b !== null &&
          b.left >= 2 &&
          b.top >= 2 &&
          b.right <= b.imageWidth - 3 &&
          b.bottom <= b.imageHeight - 3 &&
          b.height >= 0.3 * b.imageHeight;
        if (!inView) outside.push(`at ${time} s: ${JSON.stringify(b)}`);
      };

      await look();
      let samples = 1;
      while ((await lessonOf(page).getAttribute('data-state')) !== 'completed') {
        expect(samples, 'the lesson comes to its end').toBeLessThan(MAX_SAMPLES);
        await stepFrames(page, STEPS);
        await look();
        samples++;
      }

      expect(outside).toEqual([]);
      expect(blending, 'samples while the figure steps back').toBeGreaterThanOrEqual(stepBacks);
    });
  }
});

test.describe('lesson 2 from Home', () => {
  test('LESSON-13.4: lesson 2 opens from Home and plays', async ({ page }) => {
    await installClock(page);
    await page.goto('/#/');
    await linkOf(page, `2. ${TITLE}`).click();
    await expect(headingOf(page)).toHaveText(TITLE);
    expect(new URL(page.url()).hash).toBe('#/lesson/2');
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
    await expect(page.locator('.progress-label')).toHaveText('Round 1 of 6');
  });

  test('LESSON-13.4: the movement of lesson 2 has its own address', async ({ page }) => {
    await installClock(page);
    await page.goto('/#/movement/2');
    await expect(headingOf(page)).toHaveText(MOVEMENT);
    await expect(buttonOf(page, 'Play')).toBeVisible();
    await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
    expect(new URL(page.url()).hash).toBe('#/movement/2');
  });

  test('LESSON-13.4: finishing lesson 2 marks it, and not lesson 1, as completed', async ({
    page,
  }) => {
    await openLessonOnClock(page, 2);
    for (let i = 0; i < 6; i++) await buttonOf(page, 'Next').click();
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'completed');
    await linkOf(page, 'Home').click();

    const items = page.locator('main ol > li');
    const second = items.nth(1);
    await expect(second.getByText('Completed', { exact: true })).toBeVisible();
    await expect(second.getByRole('link', { name: 'Study the movement' })).toHaveAttribute(
      'href',
      '#/movement/2',
    );
    await expect(items.nth(0).getByText('Completed', { exact: true })).toHaveCount(0);
    const stored = JSON.parse(
      (await page.evaluate((key) => localStorage.getItem(key), KEY)) ?? 'null',
    ) as { completed: Record<string, string> };
    expect(Object.keys(stored.completed)).toEqual(['2']);
  });

  test('LESSON-13.4: each screen names its own movement on the canvas', async ({ page }) => {
    await openLessonOnClock(page, 2);
    await expect(canvasOf(page)).toHaveAttribute('aria-label', PERFORMING + MOVEMENT);
    await page.goto('/#/movement/2');
    await expect(headingOf(page)).toHaveText(MOVEMENT);
    await expect(canvasOf(page)).toHaveAttribute('aria-label', PERFORMING + MOVEMENT);
    await page.goto('/#/lesson/1');
    await drawFirstFrame(page);
    await expect(canvasOf(page)).toHaveAttribute('aria-label', `${PERFORMING}Wuji to Qi Shi`);
  });
});
