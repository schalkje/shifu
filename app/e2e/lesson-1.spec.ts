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
import { type AudioWindow, CLIPS, fetchedOf, installFake } from './fake-audio';
import { expect, type Locator, type Page, type TestInfo, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  circularDistance,
  imageDiffOf,
  installClock,
  linkOf,
  openApp,
  openDrawer,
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

/** A time in the lesson and what the page shows then; `rotation` where it is read. */
type Check = readonly [
  t: number,
  segment: number,
  caption: string,
  round: number,
  blending: boolean,
  rotation?: number,
];

const WELCOME = 'Welcome. This is how the form begins. Watch it once.';
const KNEES = 'Keep your knees soft, and stop if anything hurts.';
const CARE = 'If you have a health condition, ask your care team first.';
const SHIFT =
  'Now move with the figure. Shift your weight to the right, and step out with the left foot.';
const FLOAT = 'Breathe in, and let your arms float up to shoulder height.';
const SINK = 'Breathe out, let your arms sink, and softly bend your knees.';
const AGAIN = 'Again. Weight on the right leg, and the left foot steps to shoulder width.';
const RISE = 'Breathe in as your arms rise, with your shoulders relaxed.';
const PRESS = 'Breathe out as your palms press down, with your back upright.';
const FASTER = 'A little faster. Step left.';
const UP = 'Breathe in, arms float up.';
const DOWN = 'Breathe out, and sink down.';
const ONCE = 'Once more.';
const IN = 'Breathe in.';
const OUT = 'Breathe out. Well done.';

/** The spoken cues in the order of the lesson, each with the lesson time it starts at. */
const CUES: readonly (readonly [at: number, text: string])[] = [
  [0, WELCOME],
  [8, KNEES],
  [16, CARE],
  [26.2, SHIFT],
  [34.2, FLOAT],
  [42.2, SINK],
  [52.4, AGAIN],
  [60.4, RISE],
  [68.4, PRESS],
  [78.6, FASTER],
  [82.6, UP],
  [86.6, DOWN],
  [92.8, ONCE],
  [96.8, IN],
  [100.8, OUT],
];

const CHECKS: readonly Check[] = [
  [2, 0, WELCOME, 1, false, 0],
  [10, 0, KNEES, 1, false],
  [14, 0, KNEES, 1, false, 45],
  [18, 0, CARE, 1, false],
  [22, 0, CARE, 1, false],
  [25, 1, '', 2, true, 0],
  [28, 1, SHIFT, 2, false],
  [36, 1, FLOAT, 2, false],
  [44, 1, SINK, 2, false],
  [54, 2, AGAIN, 3, false],
  [62, 2, RISE, 3, false],
  [70, 2, PRESS, 3, false],
  [80, 3, FASTER, 4, false],
  [84, 3, UP, 4, false],
  [88, 3, DOWN, 4, false],
  [94, 4, ONCE, 5, false],
  [98, 4, IN, 5, false],
  [102, 4, OUT, 5, false],
];
/** The times at which the canvas is kept, to show that the figure moves. */
const PICTURES = [2, 18, 22];

const labelOf = (page: Page): Locator => page.locator('.progress-label');

test.describe('lesson 1', () => {
  test('LESSON-9.1: lesson 1 plays to its end with no input and is completed', async ({
    page,
  }, testInfo) => {
    // 420 steps, one by one: the view takes at most 250 ms a frame.
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const started = Date.now();
    await page.addInitScript(installFake, {
      clips: CLIPS,
      playThrows: false,
      refuseFirst: false,
    });
    await openLesson(page);

    let now = 0;
    const playTo = async (t: number) => {
      await step(page, (t - now) * (1000 / STEP_MS));
      now = t;
      await expect(lessonOf(page)).toHaveAttribute('data-time', t.toFixed(2));
    };
    const pictures = new Map<number, Buffer>();
    for (const [t, segment, caption, round, blending, rotation] of CHECKS) {
      await playTo(t);
      await expect(lessonOf(page), `state at ${t} s`).toHaveAttribute('data-state', 'playing');
      await expect(lessonOf(page), `segment at ${t} s`).toHaveAttribute(
        'data-segment',
        String(segment),
      );
      await expect(captionOf(page), `caption at ${t} s`).toHaveText(caption);
      await expect(labelOf(page), `label at ${t} s`).toHaveText(`Round ${round} of 5`);
      await expect(lessonOf(page), `blending at ${t} s`).toHaveAttribute(
        'data-blending',
        String(blending),
      );
      if (rotation !== undefined) {
        // The panel is closed, so the slider has no role.
        const slider = page.locator('#lesson-more input[type="range"]');
        await expect
          .poll(async () => circularDistance(Number(await slider.inputValue()), rotation), {
            message: `rotation at ${t} s, expected ${rotation}`,
          })
          .toBeLessThanOrEqual(1);
      }
      if (PICTURES.includes(t)) pictures.set(t, await shotAsIs(page));
    }

    await playTo(104.75);
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
    await step(page);
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'completed');
    await expect(lessonOf(page)).toHaveAttribute('data-time', '104.80');
    await expect(captionOf(page)).toHaveText('');
    await expect(labelOf(page)).toHaveText('Completed');
    testInfo.annotations.push({
      type: 'play-through',
      description: `${((Date.now() - started) / 1000).toFixed(1)} s`,
    });

    for (const [a, b] of [
      [2, 18],
      [18, 22],
    ]) {
      const [first, second] = [pictures.get(a), pictures.get(b)];
      if (!first || !second) throw new Error(`No picture at ${a} s or ${b} s`);
      expect(
        await imageDiffOf(page, first, second, 24),
        `pixels changed from ${a} s to ${b} s`,
      ).toBeGreaterThanOrEqual(500);
    }

    const calls = await page.evaluate(() => (window as AudioWindow).__audio.calls);
    const spoken = calls.filter((call) => call.type === 'speak');
    expect(spoken.map((call) => call.text)).toEqual(CUES.map(([, text]) => text));
    for (const [i, [at, text]] of CUES.entries()) {
      expect(spoken[i].voice, `voice of ${text}`).toBe('bf_emma');
      expect(Math.abs(Number(spoken[i].at) - at), `${text} at ${at} s`).toBeLessThanOrEqual(0.25);
    }
    const fetched = await fetchedOf(page);
    expect(fetched.map(({ voice }) => voice)).toEqual(CUES.map(() => 'bf_emma'));
    expect(fetched.map(({ text }) => text).sort()).toEqual(CUES.map(([, text]) => text).sort());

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
    expect(Object.values(stored.secondsByDay).reduce((sum, s) => sum + s, 0)).toBe(105);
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

  test('LESSON-9.1: lesson 1 has the controls of the lesson page, and none of the player', async ({
    page,
  }) => {
    await openLesson(page);
    await expect(page.locator('.controls button')).toHaveText([
      'Pause',
      'Back',
      'Next',
      'Exit',
      'Mute',
      'More',
    ]);
    await expect(
      page.getByRole('progressbar', { name: 'Lesson progress', exact: true }),
    ).toHaveCount(1);
    await expect(page.locator('.progress-part')).toHaveCount(5);
    await expect(labelOf(page)).toHaveText('Round 1 of 5');
    await expect(rotationOf(page)).toHaveCount(0);

    await openDrawer(page);
    await expect(page.getByRole('combobox', { name: 'Voice', exact: true })).toBeVisible();
    await expect(rotationOf(page)).toBeVisible();
    for (const name of ['Follow me', 'Front', 'Side', 'Rear', 'Mirror']) {
      await expect(buttonOf(page, name)).toBeVisible();
    }
    await expect(timelineOf(page)).toHaveCount(0);
    await expect(speedOf(page)).toHaveCount(0);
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

  // The longest cues take three lines on a phone and four on the narrowest one.
  for (const viewport of [
    // What the toolbars of a browser leave of a phone of 320 x 568.
    { width: 320, height: 460 },
    { width: 320, height: 568 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 1440, height: 900 },
  ]) {
    test(`LESSON-9.4: every caption fits its place at ${viewport.width} x ${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openLesson(page);
      // On the paused clock nothing renders the caption again, so each cue can be put in it.
      const places = await captionOf(page).evaluate(
        (caption, texts) => {
          const edge = (selector: string) => {
            const element = document.querySelector(`.lesson ${selector}`);
            if (!element) throw new Error(`No ${selector}`);
            return element.getBoundingClientRect();
          };
          return texts.map((text) => {
            caption.textContent = text;
            const range = document.createRange();
            range.selectNodeContents(caption);
            const { top, bottom } = range.getBoundingClientRect();
            return {
              text,
              above: top - edge('.progress').bottom,
              below: edge('.controls').top - bottom,
            };
          });
        },
        CUES.map(([, text]) => text),
      );
      expect(places).toHaveLength(15);
      for (const { text, above, below } of places) {
        expect(above, `room above "${text}"`).toBeGreaterThanOrEqual(0);
        expect(below, `room below "${text}"`).toBeGreaterThanOrEqual(0);
      }
    });
  }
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
  test.skip(({ browserName }) => browserName !== 'chromium', 'The pictures are Chromium only');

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
    for (let i = 0; i < 5; i++) await buttonOf(page, 'Next').click();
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
      // 14 s: in round 1, after its second cue.
      await step(page, 56);
      await expect(lessonOf(page)).toHaveAttribute('data-time', '14.00');
      await expect(captionOf(page)).toHaveText(KNEES);
      await savePage(page, testInfo, `lesson-${size}.png`);
    });
  }
});
