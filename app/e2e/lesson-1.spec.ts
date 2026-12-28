/**
 * LESSON-9.1: lesson 1, commencing form, plays on load at `/#/lesson/1`. Cases
 * from `docs/changes/22-lesson-1/test-design.md`; the captions are written here
 * as literals, not imported from the app, so a wrong cue in the app fails the
 * tests. The sample session's cases are in `lesson.spec.ts`.
 *
 * "Lesson 1 at t s": on the controlled clock, one step of 250 ms after the load
 * draws the first frame (time 0.00); every later step adds 0.25 s.
 *
 * With `SHIFU_EVIDENCE=1` the last tests save pictures to the change folder's
 * `evidence/`; without it they are skipped. Run only this file with it set.
 */

import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test';
import {
  buttonOf,
  canvasOf,
  imageDiffOf,
  installClock,
  linkOf,
  openApp,
  pauseAt,
  rotationOf,
  shot,
  shotAsIs,
  speedOf,
  timelineOf,
} from './helpers';

const STEP_MS = 250;
const KEY = 'shifu.progress';

const lessonOf = (page: Page): Locator => page.locator('.lesson');
/** The caption line: the page's only status region. */
const captionOf = (page: Page): Locator => page.getByRole('status');

// No speech, so that the machine's voices change neither the layout nor the sound.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['speechSynthesis', 'SpeechSynthesisUtterance']) {
      Object.defineProperty(window, name, { configurable: true, value: undefined });
    }
  });
});

/** One frame of 250 ms per step. */
async function step(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(STEP_MS);
}

/** Waits for the lesson, which plays at once, and draws its first frame, of 0 ms. */
async function drawFirstFrame(page: Page): Promise<void> {
  await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
  await expect(canvasOf(page)).toBeVisible();
  await step(page);
  await expect(lessonOf(page)).toHaveAttribute('data-time', '0.00');
}

/** Lesson 1 on the controlled clock, paused before the page loads, at 0 s. */
async function openLesson(page: Page): Promise<void> {
  await installClock(page);
  await page.goto('/#/lesson/1');
  await drawFirstFrame(page);
}

/** A time in the lesson, its segment and its caption; `blending` where it is checked. */
type Check = readonly [t: number, segment: number, caption: string, blending?: 'true'];

const CHECKS: readonly Check[] = [
  [2, 0, 'Welcome. You will learn how the form begins.'],
  [13, 0, 'If you have a health condition, ask your care team first.'],
  [25, 1, 'Stand with your feet together.'],
  [84, 4, 'Weight onto the right leg.'],
  [86, 4, 'Breathe out, and step left.'],
  [91, 4, 'Weight in the middle.', 'true'],
  [101, 5, 'Your feet are now shoulder-width apart.'],
  [130, 7, 'Breathe in as the arms rise.'],
  [148, 8, 'Arms at shoulder height, elbows a little bent.'],
  [173, 10, 'Breathe out as the arms sink.'],
  [201, 12, '', 'true'],
  [219, 13, 'Breathe in, arms rise.'],
  [223, 13, 'Breathe out, arms sink.'],
  [250, 14, 'Twice more, with fewer words from me.'],
  [256, 15, ''],
  [262, 15, 'Breathe in.'],
  [266, 15, 'Breathe out.'],
  [290, 16, 'Well done. That is how the form begins.'],
  [295, 16, 'Practise it again whenever you like.'],
];
/** The times at which the canvas is kept, to show that the figure moves. */
const PICTURES = [2, 101, 148];

test.describe('lesson 1', () => {
  test('LESSON-9.1: lesson 1 plays to its end with no input and is completed', async ({
    page,
  }, testInfo) => {
    // 1204 steps, one by one: the view takes at most 250 ms a frame.
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const started = Date.now();
    await openLesson(page);

    let now = 0;
    const playTo = async (t: number) => {
      await step(page, (t - now) * (1000 / STEP_MS));
      now = t;
      await expect(lessonOf(page)).toHaveAttribute('data-time', t.toFixed(2));
    };
    const pictures = new Map<number, Buffer>();
    for (const [t, segment, caption, blending] of CHECKS) {
      await playTo(t);
      await expect(lessonOf(page), `state at ${t} s`).toHaveAttribute('data-state', 'playing');
      await expect(lessonOf(page), `segment at ${t} s`).toHaveAttribute(
        'data-segment',
        String(segment),
      );
      await expect(captionOf(page), `caption at ${t} s`).toHaveText(caption);
      if (blending) {
        await expect(lessonOf(page), `blending at ${t} s`).toHaveAttribute(
          'data-blending',
          blending,
        );
      }
      if (PICTURES.includes(t)) pictures.set(t, await shotAsIs(page));
    }

    await playTo(300.75);
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
    await step(page);
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'completed');
    await expect(lessonOf(page)).toHaveAttribute('data-time', '301.00');
    await expect(captionOf(page)).toHaveText('');
    testInfo.annotations.push({
      type: 'play-through',
      description: `${((Date.now() - started) / 1000).toFixed(1)} s`,
    });

    for (const [a, b] of [
      [2, 101],
      [101, 148],
    ]) {
      const [first, second] = [pictures.get(a), pictures.get(b)];
      if (!first || !second) throw new Error(`No picture at ${a} s or ${b} s`);
      expect(
        await imageDiffOf(page, first, second, 24),
        `pixels changed from ${a} s to ${b} s`,
      ).toBeGreaterThanOrEqual(500);
    }

    await linkOf(page, 'Home').click();
    const first = page.locator('main ol > li').first();
    await expect(first.getByText('Completed', { exact: true })).toBeVisible();
    await expect(first.getByRole('link', { name: 'Study the movement' })).toHaveAttribute(
      'href',
      '#/movement/1',
    );
    const stored = JSON.parse(
      (await page.evaluate((key) => localStorage.getItem(key), KEY)) ?? 'null',
    ) as { completed: Record<string, string>; secondsByDay: Record<string, number> };
    expect(Object.keys(stored.completed)).toEqual(['1']);
    expect(Object.values(stored.secondsByDay).reduce((sum, s) => sum + s, 0)).toBe(301);
    expect(errors).toEqual([]);
  });

  test('LESSON-9.1: lesson 1 starts playing on load, on the real clock', {
    tag: '@real-time',
  }, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#/lesson/1');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Commencing form');
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
    await expect
      .poll(async () => Number(await lessonOf(page).getAttribute('data-time')))
      .toBeGreaterThanOrEqual(0.5);
    expect(errors).toEqual([]);
  });

  test('LESSON-9.1: lesson 1 has the lesson and camera controls, and none of the player', async ({
    page,
  }) => {
    await page.goto('/#/lesson/1');
    await expect(lessonOf(page)).toBeVisible();
    for (const name of ['Pause', 'Back', 'Next', 'Exit', 'Follow me', 'Front', 'Side', 'Rear']) {
      await expect(buttonOf(page, name)).toBeVisible();
    }
    await expect(buttonOf(page, 'Mirror')).toBeVisible();
    await expect(rotationOf(page)).toBeVisible();
    await expect(timelineOf(page)).toHaveCount(0);
    await expect(speedOf(page)).toHaveCount(0);
    await expect(buttonOf(page, 'More')).toHaveCount(0);
  });

  test('LESSON-9.1: a reload starts lesson 1 again from the beginning', async ({ page }) => {
    await openLesson(page);
    await step(page, 20);
    await expect(lessonOf(page)).toHaveAttribute('data-time', '5.00');
    await page.reload();
    await drawFirstFrame(page);
    await expect(lessonOf(page)).toHaveAttribute('data-segment', '0');
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
  });
});

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

/** The config file is in app/; the change folder is beside app/. */
const evidenceFile = (testInfo: TestInfo, file: string): string =>
  path.resolve(
    path.dirname(testInfo.config.configFile ?? ''),
    '../docs/changes/22-lesson-1/evidence',
    file,
  );

async function savePage(page: Page, testInfo: TestInfo, file: string): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({ path: evidenceFile(testInfo, file), fullPage: true });
}

test.describe('evidence', () => {
  test.skip(process.env.SHIFU_EVIDENCE !== '1', 'Set SHIFU_EVIDENCE=1 to save the pictures');

  test('LESSON-9.1: pictures of the movement', async ({ page }, testInfo) => {
    await openApp(page);
    for (const [t, file] of [
      [0, 'movement-1-wuji.png'],
      [4.25, 'movement-2-step.png'],
      [10, 'movement-3-rise.png'],
      [14, 'movement-4-lower.png'],
      [16, 'movement-5-finish.png'],
    ] as const) {
      await pauseAt(page, t);
      await shot(page);
      await canvasOf(page).screenshot({
        path: evidenceFile(testInfo, file),
        animations: 'disabled',
      });
    }
  });

  test('LESSON-9.1: pictures of Home before and after lesson 1', async ({ page }, testInfo) => {
    await installClock(page);
    await page.goto('/#/');
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    await savePage(page, testInfo, 'home-before.png');
    await linkOf(page, 'Start lesson 1').click();
    await drawFirstFrame(page);
    for (let i = 0; i < 17; i++) await buttonOf(page, 'Next').click();
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'completed');
    await linkOf(page, 'Home').click();
    await expect(linkOf(page, 'Study the movement')).toBeVisible();
    await savePage(page, testInfo, 'home-after.png');
  });

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 1440, height: 900 },
  ]) {
    const size = `${viewport.width}x${viewport.height}`;
    test(`LESSON-9.1: a picture of lesson 1 at ${size}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await openLesson(page);
      // 130 s of the lesson's plan is 1.8 s into segment 7, the first demonstration of
      // the arms, which begins at 128.2 s. `data-time` counts the time played, which
      // Next does not add to, so count from the end of the blend into the segment.
      for (let i = 0; i < 7; i++) await buttonOf(page, 'Next').click();
      await expect(lessonOf(page)).toHaveAttribute('data-segment', '7');
      const blending = () => lessonOf(page).getAttribute('data-blending');
      for (let i = 0; i < 20 && (await blending()) === 'true'; i++) await step(page);
      await expect(lessonOf(page)).toHaveAttribute('data-blending', 'false');
      await step(page, 7);
      await expect(captionOf(page)).toHaveText('Breathe in as the arms rise.');
      await savePage(page, testInfo, `lesson-${size}.png`);
    });
  }
});
