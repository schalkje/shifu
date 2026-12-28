/**
 * LESSON-9: the session screen at `/#/session`, which plays the sample lesson on
 * load, and its buttons; and FIGURE-15.1 on that screen. Cases and expected
 * values from `docs/changes/20-guided-session/test-design.md`, with LESSON-9.1 b
 * to d from `docs/changes/17-app-shell/test-design.md`; the captions are written
 * here as literals, not imported from the app, so a wrong cue in the app fails
 * the tests.
 *
 * All cases but the 9.1 ones on the controls, the links and the real clock, and
 * 15.1, run on Playwright's controlled clock, paused before the page loads: each
 * step of 250 ms draws one frame of 250 ms, the longest the view takes, so the
 * lesson plays only as far as a test steps it.
 */

import { expect, type Locator, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  expectMinimums,
  imageDiffOf,
  installClock,
  linkOf,
  rotationOf,
  speedOf,
  THEMES,
  type ThemeName,
  timelineOf,
  waitForFigure,
} from './helpers';

const A = 'Raise and lower the arms.';
const B = 'Watch the figure first.';
const C = 'Breathe in as the arms rise.';
const D = 'Keep the shoulders relaxed.';
const E = 'Breathe softly.';
const F = 'Follow the figure.';
const G = 'Breathe in, arms up.';
const H = 'Breathe out, arms down.';
const I = 'Stand still.';
const NONE = '';

const STEP_MS = 250;
/** Twice the steps of the whole lesson (49 s), so a stopped clock fails instead of looping. */
const MAX_STEPS = 400;

const lessonOf = (page: Page): Locator => page.locator('.lesson');
/** The caption line: the page's only status region. */
const captionOf = (page: Page): Locator => page.getByRole('status');

async function lessonTime(page: Page): Promise<number> {
  return Number(await lessonOf(page).getAttribute('data-time'));
}

/** One frame of 250 ms. */
async function step(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(STEP_MS);
}

/** Steps until the session's time is at least `t` seconds. */
async function stepTo(page: Page, t: number): Promise<void> {
  for (let i = 0; i < MAX_STEPS; i++) {
    if ((await lessonTime(page)) >= t) return;
    await step(page);
  }
  throw new Error(`The lesson did not reach ${t} s; it stands at ${await lessonTime(page)} s.`);
}

/**
 * Loads the lesson page on a paused clock and draws its first frame, whose
 * step is 0, so the session is at time 0 and every later step counts.
 */
async function openLesson(page: Page, theme: ThemeName = 'dark'): Promise<void> {
  await installClock(page);
  await page.emulateMedia({ colorScheme: theme });
  await page.goto('/#/session');
  await expect(canvasOf(page)).toBeVisible();
  await expect(lessonOf(page)).toBeVisible();
  await step(page);
}

/** Loads the lesson page and plays it to `t` seconds. */
async function openLessonAt(page: Page, t: number, theme: ThemeName = 'dark'): Promise<void> {
  await openLesson(page, theme);
  await stepTo(page, t);
}

async function expectState(page: Page, state: string): Promise<void> {
  await expect(lessonOf(page)).toHaveAttribute('data-state', state);
  await expect(buttonOf(page, state === 'playing' ? 'Pause' : 'Play')).toBeVisible();
}

async function canvasSize(page: Page): Promise<{ width: number; height: number }> {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error('No canvas box');
  return { width: box.width, height: box.height };
}

test.describe('lesson page', () => {
  // No audio, so that there are no voice controls to change the layout and no clip is played.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'Audio', { configurable: true, value: undefined });
    });
  });

  test('LESSON-9.1: the sample lesson plays to its end with no input', async ({ page }) => {
    await openLesson(page);
    // The controlled clock: one step is one frame of 250 ms.
    await expect(lessonOf(page)).toHaveAttribute('data-time', '0.00');
    await step(page);
    await expect(lessonOf(page)).toHaveAttribute('data-time', '0.25');

    const captions: readonly (readonly [number, string])[] = [
      [1, A],
      [2.5, B],
      [3.5, NONE],
      [7, C],
      [11, D],
      [12.5, D],
      [13.5, D],
      [16, C],
      [20, D],
      [22, E],
      [23.5, NONE],
      [25, F],
      [28, G],
      [32, H],
      [35, I],
      [36.5, I],
      [38, F],
      [41, G],
      [45, H],
      [48, I],
    ];
    for (const [t, text] of captions) {
      await stepTo(page, t);
      await expect(captionOf(page), `caption at ${t} s`).toHaveText(text);
      await expectState(page, 'playing');
    }

    await stepTo(page, 49);
    await expectState(page, 'completed');
    await expect(lessonOf(page)).toHaveAttribute('data-time', '49.00');
    await expect(captionOf(page)).toHaveText(NONE);
  });

  test('LESSON-9.1: the figure moves as the lesson plays', async ({ page }) => {
    await openLessonAt(page, 1);
    const { png: standing } = await waitForFigure(page);
    await stepTo(page, 20);
    const { png: raised } = await waitForFigure(page);
    expect(await imageDiffOf(page, standing, raised, 24)).toBeGreaterThanOrEqual(500);
  });

  test('LESSON-9.1: the canvas keeps its size with a caption and without', async ({ page }) => {
    await openLessonAt(page, 1);
    await expect(captionOf(page)).toHaveText(A);
    const withCaption = await canvasSize(page);
    await stepTo(page, 3.5);
    await expect(captionOf(page)).toHaveText(NONE);
    expect(await canvasSize(page)).toEqual(withCaption);
  });

  test('LESSON-9.1: the session screen has the camera controls, and none of the player', async ({
    page,
  }) => {
    await page.goto('/#/session');
    await expect(lessonOf(page)).toBeVisible();
    await expect(timelineOf(page)).toHaveCount(0);
    await expect(speedOf(page)).toHaveCount(0);
    await expect(buttonOf(page, 'More')).toHaveCount(1);
    const names = ['Follow me', 'Front', 'Side', 'Rear', 'Mirror'];
    await expect(rotationOf(page)).toHaveCount(0);
    for (const name of names) await expect(buttonOf(page, name)).toHaveCount(0);

    await buttonOf(page, 'More').click();
    await expect(rotationOf(page)).toBeVisible();
    for (const name of names) await expect(buttonOf(page, name)).toBeVisible();
  });

  test('LESSON-9.1: no link on Home leads to the session', async ({ page }) => {
    await page.goto('/#/');
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    const hrefs = await page
      .locator('a')
      .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
    expect(hrefs.length).toBeGreaterThanOrEqual(1);
    for (const href of hrefs) expect(new URL(href).hash).not.toBe('#/session');
  });

  for (const theme of THEMES) {
    test(`LESSON-9.1: the session's figure has the colours of the ${theme} theme`, async ({
      page,
    }) => {
      await openLessonAt(page, 1, theme);
      const { counts } = await waitForFigure(page, theme);
      expectMinimums(counts, ['background', 'segment', 'joint']);
    });
  }

  test('LESSON-9.1: the lesson plays on the real clock without a page error', {
    tag: '@real-time',
  }, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/#/session');
    await expect(canvasOf(page)).toBeVisible();
    await expect.poll(() => lessonTime(page), { timeout: 10_000 }).toBeGreaterThanOrEqual(0.5);
    expect(errors).toEqual([]);
  });

  test('LESSON-9.2: Pause holds the session and Play resumes it', async ({ page }) => {
    await openLessonAt(page, 7);
    await buttonOf(page, 'Pause').click();
    await expectState(page, 'paused');
    const paused = await lessonTime(page);
    await step(page, 5);
    await expectState(page, 'paused');
    expect(await lessonTime(page)).toBe(paused);
    await expect(captionOf(page)).toHaveText(C);

    await buttonOf(page, 'Play').click();
    await step(page, 2);
    await expectState(page, 'playing');
    await expect.poll(() => lessonTime(page)).toBeGreaterThan(paused);
  });

  test('LESSON-9.2: Next goes to the next segment', async ({ page }) => {
    await openLessonAt(page, 7);
    await buttonOf(page, 'Next').click();
    await expect(lessonOf(page)).toHaveAttribute('data-segment', '2');
    await expect(lessonOf(page)).toHaveAttribute('data-blending', 'true');
    await expectState(page, 'playing');
    await expect(captionOf(page)).toHaveText(NONE);
    await step(page, 8);
    await expect(captionOf(page)).toHaveText(E);
  });

  test('LESSON-9.2: Back restarts the segment, and again goes to the one before', async ({
    page,
  }) => {
    await openLessonAt(page, 7);
    await buttonOf(page, 'Back').click();
    await expect(lessonOf(page)).toHaveAttribute('data-segment', '1');
    await expect(lessonOf(page)).toHaveAttribute('data-blending', 'true');
    await buttonOf(page, 'Back').click();
    await expect(lessonOf(page)).toHaveAttribute('data-segment', '0');
  });

  test('LESSON-9.2: Exit leaves the session at its start, not playing, until Play', async ({
    page,
  }) => {
    await openLessonAt(page, 7);
    const expectStart = async () => {
      await expectState(page, 'ready');
      await expect(lessonOf(page)).toHaveAttribute('data-time', '0.00');
      await expect(lessonOf(page)).toHaveAttribute('data-segment', '0');
      await expect(captionOf(page)).toHaveText(NONE);
    };
    await buttonOf(page, 'Exit').click();
    await expectStart();
    await step(page, 5);
    await expectStart();

    await buttonOf(page, 'Play').click();
    await step(page, 2);
    await expectState(page, 'playing');
    await expect(captionOf(page)).toHaveText(A);
  });

  test('LESSON-9.2: Next through every segment completes the lesson', async ({ page }) => {
    await openLessonAt(page, 1);
    for (let i = 0; i < 4; i++) await buttonOf(page, 'Next').click();
    await expectState(page, 'completed');
  });

  test('FIGURE-15.1: the page requests no frame while the lesson does not play', {
    tag: '@real-time',
  }, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __rafCount: number };
      w.__rafCount = 0;
      const original = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => {
        w.__rafCount++;
        return original(callback);
      };
    });
    const rafCount = () =>
      page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    await page.goto('/#/session');
    await expectState(page, 'playing');
    const first = await rafCount();
    await expect.poll(rafCount).toBeGreaterThan(first + 5);

    for (const [button, state] of [
      ['Pause', 'paused'],
      ['Exit', 'ready'],
    ]) {
      await buttonOf(page, button).click();
      await expectState(page, state);
      await page.waitForTimeout(250);
      const before = await rafCount();
      await page.waitForTimeout(1000);
      expect(await rafCount(), `after ${button}`).toBe(before);
    }
  });
});
