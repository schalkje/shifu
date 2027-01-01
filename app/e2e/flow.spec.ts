/**
 * Learn and Flow: the Flows on the lesson page (LESSON-10.3 and LESSON-14), how
 * Home offers them (SHELL-9.5 and 9.6), and what they count for (PROGRESS-1.3 and
 * 2.3). Cases and expected values from
 * `docs/changes/94-learn-and-flow/test-design.md`; names, labels and times are
 * written here as literals, not imported from the app. The plan, the words and the
 * movement of a Flow are in `src/lessons/flow.test.ts`.
 *
 * Every case runs on the controlled clock, which also fixes the day: the first step
 * of 250 ms draws the first frame, of 0 ms, and every later one plays 0.25 s.
 *
 * With `SHIFU_EVIDENCE=1` the last tests save pictures to the change folder's
 * `evidence/`, in Chromium; without it they are skipped.
 */

import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo, test } from './fixtures';
import {
  buttonOf,
  drawFirstFrame,
  expectNoSidewaysScroll,
  expectReachable,
  expectStored,
  goHome,
  installClock,
  itemsOf,
  lessonOf,
  linkOf,
  NOW,
  openHome,
  preset,
  pressNext,
  progressOf,
  STEP_MS,
  seed,
  stepFrames,
  stored,
  storedText,
  TODAY,
  textOf,
  waitForFigure,
} from './helpers';

test.use({ timezoneId: 'Europe/Amsterdam' });

// Most cases step far into a Flow, and each step draws a frame, which is slow in
// WebKit with the other workers busy.
test.describe.configure({ timeout: 180_000 });

const MANE = "Part the wild horse's mane";

const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
] as const;

/** A progress with these lessons completed today. */
const done = (...lessons: readonly number[]) =>
  progressOf(Object.fromEntries(lessons.map((lesson) => [String(lesson), TODAY])), {});

const headingOf = (page: Page): Locator => page.getByRole('heading', { level: 1 });
const labelOf = (page: Page): Locator => page.locator('.progress-label');
const partsOf = (page: Page): Locator => page.locator('.progress-part');
/** By its type, not its role, so that it is read while the panel is closed too. */
const rotationValueOf = (page: Page): Locator => page.locator('#lesson-more input[type="range"]');
const timesOf = (page: Page, lesson: number): Locator =>
  page.getByRole('combobox', { name: `Times for the Flow of lesson ${lesson}`, exact: true });
const hashOf = (page: Page): string => new URL(page.url()).hash;

test.beforeEach(async ({ page }) => {
  await installClock(page, NOW);
});

/** Loads a Flow, which plays at once, at 0 s. */
async function openFlow(page: Page, address: string): Promise<void> {
  await page.goto(`/#${address}`);
  await drawFirstFrame(page);
}

/** Plays on to `t` seconds, a multiple of 0.25. */
async function playTo(page: Page, t: number): Promise<void> {
  const now = Number(await lessonOf(page).getAttribute('data-time'));
  await stepFrames(page, Math.round(((t - now) * 1000) / STEP_MS));
  await expect(lessonOf(page)).toHaveAttribute('data-time', t.toFixed(2));
}

/** Plays `#/flow/1?times=1`, of 60.4 s, to its end. */
async function playShortestToEnd(page: Page): Promise<void> {
  await playTo(page, 60.25);
  await expectState(page, 'playing');
  await stepFrames(page);
  await expectState(page, 'completed');
  await expect(lessonOf(page)).toHaveAttribute('data-time', '60.40');
}

async function expectState(page: Page, state: string): Promise<void> {
  await expect(lessonOf(page)).toHaveAttribute('data-state', state);
}

/** The segment the lesson is in, and whether the figure still goes to it. */
async function expectSegment(page: Page, segment: number, blending: boolean): Promise<void> {
  await expect(lessonOf(page)).toHaveAttribute('data-segment', String(segment));
  await expect(lessonOf(page)).toHaveAttribute('data-blending', String(blending));
}

/** Home as it is while lesson 1 is not completed, at its own address. */
async function expectHome(page: Page): Promise<void> {
  await expect(headingOf(page)).toHaveText('Shifu');
  await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect.poll(() => hashOf(page)).toBe('#/');
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

// ---------------------------------------------------------------------------
// LESSON-10 and LESSON-14: a Flow on the lesson page
// ---------------------------------------------------------------------------

test.describe('a Flow on the lesson page', () => {
  test('LESSON-10.3: the progress bar names the part of the Flow', async ({ page }) => {
    await openFlow(page, '/flow/1?times=1');
    const bar = page.getByRole('progressbar', { name: 'Lesson progress', exact: true });
    for (const [t, label, percent] of [
      [0, 'Settle', 0],
      [18, 'Round 1 of 2', 32],
      [25, 'Round 2 of 2', 42],
      [50.5, 'Close', 82],
    ] as const) {
      await playTo(page, t);
      await expect(labelOf(page), `label at ${t} s`).toHaveText(label);
      await expect(bar, `value at ${t} s`).toHaveAttribute(
        'aria-valuetext',
        `${label}, ${percent} %`,
      );
    }
    await playShortestToEnd(page);
    await expect(labelOf(page)).toHaveText('Completed');
    await expect(bar).toHaveAttribute('aria-valuetext', 'Completed');
  });

  test('LESSON-14.1: Mute, Pause, Next, Back and Exit work in a Flow', async ({ page }) => {
    await openFlow(page, '/flow/1?times=1');
    await playTo(page, 18);
    await expectSegment(page, 1, false);
    // Turned away from the front, so that Exit has something to bring back.
    await expect(rotationValueOf(page)).not.toHaveValue('0');

    await buttonOf(page, 'Mute').click();
    await expect(buttonOf(page, 'Mute')).toHaveAttribute('aria-pressed', 'true');
    await expect(textOf(page, 'Breathe in, arms float up.')).toBeVisible();
    await expectState(page, 'playing');

    await buttonOf(page, 'Pause').click();
    await expectState(page, 'paused');
    await stepFrames(page, 8);
    await expect(lessonOf(page)).toHaveAttribute('data-time', '18.00');
    await buttonOf(page, 'Play').click();
    await expectState(page, 'playing');

    await buttonOf(page, 'Next').click();
    await expectSegment(page, 2, true);
    await buttonOf(page, 'Back').click();
    await expect(lessonOf(page)).toHaveAttribute('data-segment', '1');

    await buttonOf(page, 'Exit').click();
    await expectState(page, 'ready');
    await expect(labelOf(page)).toHaveText('Settle');
    await expect(rotationValueOf(page)).toHaveValue('0');
  });

  test('LESSON-14.1: Next on every part of the main Flow comes to its end', async ({ page }) => {
    await seed(page, done(1));
    await openFlow(page, '/flow');
    await pressNext(page, 7);
    await expectState(page, 'playing');
    await pressNext(page, 1);
    await expectState(page, 'completed');
    await expect(labelOf(page)).toHaveText('Completed');
  });

  for (const { learned, parts } of [
    { learned: [1], parts: 8 },
    { learned: [1, 2], parts: 13 },
    { learned: [1, 3], parts: 8 },
  ]) {
    test(`LESSON-14.2: with lesson ${learned.join(' and ')} completed the main Flow has ${parts} parts`, async ({
      page,
    }) => {
      await seed(page, done(...learned));
      await openFlow(page, '/flow');
      await expect(headingOf(page)).toHaveText('Flow');
      await expect(partsOf(page)).toHaveCount(parts);
    });
  }

  test('LESSON-14.3: the Flow of lesson 2, two times, plays with nothing completed', async ({
    page,
  }) => {
    await openFlow(page, '/flow/2?times=2');
    await expect(headingOf(page)).toHaveText(`Flow: ${MANE}`);
    await expect(partsOf(page)).toHaveCount(9);
    await expectState(page, 'playing');
    await expect(labelOf(page)).toHaveText('Settle');
    await buttonOf(page, 'Next').click();
    await expect(labelOf(page)).toHaveText('Round 1 of 4');
  });

  for (const address of ['/flow/2', '/flow/2?times=9']) {
    test(`LESSON-14.3: #${address} plays the Flow three times`, async ({ page }) => {
      await openFlow(page, address);
      await expect(headingOf(page)).toHaveText(`Flow: ${MANE}`);
      await expect(partsOf(page)).toHaveCount(13);
    });
  }

  test('LESSON-14.3: another address starts the other Flow afresh', async ({ page }) => {
    await openFlow(page, '/flow/1?times=1');
    await expect(partsOf(page)).toHaveCount(4);
    await playTo(page, 5);
    await page.evaluate(() => {
      location.hash = '#/flow/2?times=1';
    });
    await expect(headingOf(page)).toHaveText(`Flow: ${MANE}`);
    await expect(partsOf(page)).toHaveCount(5);
    await drawFirstFrame(page);
    await playTo(page, 1);
  });

  for (const hash of ['#/flow/3', '#/flow/0', '#/flow/abc', '#/flow/1/more']) {
    test(`LESSON-14.3: ${hash} has no Flow and shows Home`, async ({ page }) => {
      const errors = collectPageErrors(page);
      await page.goto(`/${hash}`);
      await expectHome(page);
      expect(errors).toEqual([]);
    });
  }

  test('LESSON-14.5: the page fetches the clips of both sides', async ({ page }) => {
    const answers = new Map<string, boolean>();
    page.on('response', (response) => {
      const clip = /\/voice\/([^/]+\/[^/]+\.mp3)$/.exec(response.url());
      if (clip) answers.set(clip[1], response.ok());
    });
    await openFlow(page, '/flow/1?times=1');
    await expect.poll(() => answers.size).toBe(9);
    expect([...answers.values()]).toEqual(Array(9).fill(true));
    const clips = [...answers.keys()].map((clip) => clip.split('/'));
    expect(new Set(clips.map(([voice]) => voice)).size, 'voices').toBe(1);
    expect(clips.filter(([, file]) => file.startsWith('step-right-'))).toHaveLength(1);
  });

  test('LESSON-14.6: the camera turns to one side, and in the mirrored round to the other', async ({
    page,
  }) => {
    await openFlow(page, '/flow/1?times=1');
    await playTo(page, 21.75);
    await expect(rotationValueOf(page)).toHaveValue('45');
    await playTo(page, 35.75);
    await expect(rotationValueOf(page)).toHaveValue('315');
  });

  test('LESSON-14.6: after Side the Flow no longer turns the camera', async ({ page }) => {
    await openFlow(page, '/flow/1?times=1');
    await playTo(page, 18);
    await preset(page, 'Side');
    for (const t of [21.75, 35.75]) {
      await playTo(page, t);
      await expect(rotationValueOf(page), `at ${t} s`).toHaveValue('90');
    }
  });

  test('LESSON-14.6: with reduced motion the Flow plays and the camera stays at the front', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openFlow(page, '/flow/1?times=1');
    for (const t of [21.75, 35.75]) {
      await playTo(page, t);
      await expect(rotationValueOf(page), `at ${t} s`).toHaveValue('0');
      await expectState(page, 'playing');
    }
  });
});

// ---------------------------------------------------------------------------
// SHELL-9.5: Learn and Flow of a lesson
// ---------------------------------------------------------------------------

test.describe('Learn and Flow on Home', () => {
  test('SHELL-9.5: a lesson with content offers Learn, Flow and how many times', async ({
    page,
  }) => {
    await openHome(page);
    for (const [i, name] of ['1. Commencing form', `2. ${MANE}`].entries()) {
      const n = i + 1;
      const item = itemsOf(page).nth(i);
      const links = item.getByRole('link');
      await expect(links).toHaveText([name, 'Learn', 'Flow']);
      for (const [j, [accessibleName, href]] of [
        [name, `#/lesson/${n}`],
        [`Learn lesson ${n}`, `#/lesson/${n}`],
        [`Flow of lesson ${n}`, `#/flow/${n}?times=3`],
      ].entries()) {
        await expect(links.nth(j)).toHaveAccessibleName(accessibleName);
        await expect(links.nth(j)).toHaveAttribute('href', href);
      }
      await expect(item.getByRole('combobox')).toHaveCount(1);
      const times = timesOf(page, n);
      await expect(times).toHaveValue('3');
      await expect(times.locator('option')).toHaveText(['1 time', '2 times', '3 times']);
      expect(
        await times.evaluate((list) =>
          [...(list as HTMLSelectElement).options].map(({ value }) => value),
        ),
      ).toEqual(['1', '2', '3']);
    }
  });

  test('SHELL-9.5: the times chosen count for that lesson only, until a reload', async ({
    page,
  }) => {
    await openHome(page);
    const flow1 = linkOf(page, 'Flow of lesson 1');
    const flow2 = linkOf(page, 'Flow of lesson 2');
    await timesOf(page, 1).selectOption('1 time');
    await expect(flow1).toHaveAttribute('href', '#/flow/1?times=1');
    await expect(flow2).toHaveAttribute('href', '#/flow/2?times=3');
    expect(await storedText(page)).toBeNull();
    await page.reload();
    await expect(timesOf(page, 1)).toHaveValue('3');
    await expect(flow1).toHaveAttribute('href', '#/flow/1?times=3');
  });

  test('SHELL-9.5: the name of a lesson opens Learn, and its Flow once it is completed', async ({
    page,
  }) => {
    await seed(page, done(1));
    await openHome(page);
    const name = linkOf(page, '1. Commencing form');
    await expect(name).toHaveAttribute('href', '#/flow/1?times=3');
    await expect(linkOf(page, 'Learn lesson 1')).toHaveAttribute('href', '#/lesson/1');
    await expect(linkOf(page, `2. ${MANE}`)).toHaveAttribute('href', '#/lesson/2');
    // As many times as the list beside it says.
    await timesOf(page, 1).selectOption('1 time');
    await expect(name).toHaveAttribute('href', '#/flow/1?times=1');
    await name.click();
    await expect(headingOf(page)).toHaveText('Flow: Commencing form');
    await expect(partsOf(page)).toHaveCount(4);
  });

  test.describe('by touch', () => {
    test.use({ hasTouch: true });

    test('SHELL-9.5: a tap opens the Flow as many times as chosen, and Learn', async ({ page }) => {
      await openHome(page);
      await timesOf(page, 1).selectOption('2');
      await linkOf(page, 'Flow of lesson 1').tap();
      await expect(partsOf(page)).toHaveCount(6);
      expect(hashOf(page)).toBe('#/flow/1?times=2');
      await goHome(page);
      await linkOf(page, 'Learn lesson 1').tap();
      await expect(labelOf(page)).toHaveText('Round 1 of 5');
      expect(hashOf(page)).toBe('#/lesson/1');
    });
  });

  test('SHELL-9.5: Tab goes through them, the arrows choose the times and Enter opens the Flow', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit' && process.platform !== 'linux',
      'Tab goes past links in this WebKit',
    );
    await openHome(page);
    await linkOf(page, 'Start lesson 1').focus();
    for (const control of [
      linkOf(page, '1. Commencing form'),
      linkOf(page, 'Learn lesson 1'),
      linkOf(page, 'Flow of lesson 1'),
      timesOf(page, 1),
    ]) {
      await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
    }
    await page.keyboard.press('ArrowUp');
    await expect(timesOf(page, 1)).toHaveValue('2');
    await page.keyboard.press('Shift+Tab');
    await expect(linkOf(page, 'Flow of lesson 1')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(partsOf(page)).toHaveCount(6);
    expect(hashOf(page)).toBe('#/flow/1?times=2');
  });

  for (const viewport of SIZES) {
    const size = `${viewport.width} x ${viewport.height}`;
    test(`SHELL-9.5: at ${size} every link and list of Home can be pressed`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await seed(page, done(1, 2));
      await openHome(page);
      await expectNoSidewaysScroll(page);
      // The primary button, and name, Learn, Flow and Study the movement of both lessons.
      await expect(page.getByRole('link')).toHaveCount(9);
      await expect(page.getByRole('combobox')).toHaveCount(2);
      for (const control of [
        ...(await page.getByRole('link').all()),
        ...(await page.getByRole('combobox').all()),
      ]) {
        await expectReachable(control);
      }
    });
  }

  test('SHELL-9.5: a completed lesson without content offers neither', async ({ page }) => {
    await seed(page, done(3));
    await openHome(page);
    const third = itemsOf(page).nth(2);
    await expect(third.getByText('Completed', { exact: true })).toBeVisible();
    await expect(third.getByRole('link')).toHaveCount(0);
    await expect(third.getByRole('combobox')).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// SHELL-9.6: the main Flow
// ---------------------------------------------------------------------------

test.describe('the main Flow on Home', () => {
  test('SHELL-9.6: with lesson 1 completed a second button starts the main Flow', async ({
    page,
  }) => {
    await seed(page, done(1));
    await openHome(page);
    const second = page.locator('.button-secondary');
    await expect(second).toHaveCount(1);
    await expect(second).toHaveText('Flow');
    await expect(second).toHaveAttribute('href', '#/flow');

    // The narrow phones too, where the two buttons just fit.
    for (const width of [360, 375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const primaryBox = await page.locator('.button-primary').boundingBox();
      const secondBox = await second.boundingBox();
      if (!primaryBox || !secondBox) throw new Error('A button has no box');
      expect(Math.abs(secondBox.y - primaryBox.y), `at ${width}`).toBeLessThanOrEqual(1);
      expect(secondBox.x, `at ${width}`).toBeGreaterThanOrEqual(primaryBox.x + primaryBox.width);
    }

    await second.click();
    await expect(headingOf(page)).toHaveText('Flow');
    await expect(partsOf(page)).toHaveCount(8);
    expect(hashOf(page)).toBe('#/flow');
  });

  for (const { title, completed } of [
    { title: 'nothing completed', completed: [] },
    { title: 'only lesson 2 completed', completed: [2] },
  ]) {
    test(`SHELL-9.6: with ${title} there is no main Flow, and its address leads to Home`, async ({
      page,
    }) => {
      const errors = collectPageErrors(page);
      await seed(page, done(...completed));
      await openHome(page);
      await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
      await expect(linkOf(page, 'Flow')).toHaveCount(0);
      await expect(page.locator('.button-secondary')).toHaveCount(0);

      await openFlow(page, '/flow/2');
      await expect(headingOf(page)).toHaveText(`Flow: ${MANE}`);
      await page.evaluate(() => {
        location.hash = '#/flow';
      });
      await expectHome(page);
      // No entry of its own in the history: one step back is the screen before it.
      await page.goBack();
      await expect(headingOf(page)).toHaveText(`Flow: ${MANE}`);
      expect(hashOf(page)).toBe('#/flow/2');
      expect(errors).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------
// PROGRESS-1.3 and PROGRESS-2.3: what a Flow counts for
// ---------------------------------------------------------------------------

test.describe('the progress of a Flow', () => {
  test('PROGRESS-1.3, PROGRESS-2.3: the shortest Flow counts for the day and completes nothing', async ({
    page,
  }) => {
    await openFlow(page, '/flow/1?times=1');
    await playShortestToEnd(page);
    await expectStored(page, progressOf({}, { [TODAY]: 60 }));
    await goHome(page);
    await expect(textOf(page, '1 minute practised')).toBeVisible();
    await expect(textOf(page, '1 day in a row')).toBeVisible();
    await expect(textOf(page, 'Completed')).toHaveCount(0);
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    await expectStored(page, progressOf({}, { [TODAY]: 60 }));
  });

  test('PROGRESS-1.3: a paused Flow does not count', async ({ page }) => {
    await openFlow(page, '/flow/1?times=1');
    await playTo(page, 5.5);
    await buttonOf(page, 'Pause').click();
    await stepFrames(page, 20);
    await expectStored(page, progressOf({}, { [TODAY]: 5 }));
  });

  test('PROGRESS-2.3: a Flow with every part skipped completes nothing', async ({ page }) => {
    await openFlow(page, '/flow/1?times=1');
    await playTo(page, 2.25);
    await pressNext(page, 4);
    await expectState(page, 'completed');
    await expectStored(page, progressOf({}, { [TODAY]: 2 }));
  });

  test('PROGRESS-2.3: the main Flow leaves the completed lessons as they are', async ({ page }) => {
    const firstDay = '2028-02-28';
    await seed(page, progressOf({ '1': firstDay }, {}));
    await openFlow(page, '/flow');
    await playTo(page, 2.25);
    await pressNext(page, 8);
    await expectState(page, 'completed');
    // The time played is stored, so the end was too, had there been anything to store.
    await expect.poll(async () => (await stored(page))?.secondsByDay).toEqual({ [TODAY]: 2 });
    expect((await stored(page))?.completed).toEqual({ '1': firstDay });
  });
});

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

test.describe('evidence', () => {
  test.skip(process.env.SHIFU_EVIDENCE !== '1', 'Set SHIFU_EVIDENCE=1 to save the pictures');
  test.skip(({ browserName }) => browserName !== 'chromium', 'The pictures are of Chromium');

  async function savePage(page: Page, testInfo: TestInfo, file: string): Promise<void> {
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    // The config file is in app/; the change folder is beside app/.
    const folder = path.resolve(
      path.dirname(testInfo.config.configFile ?? ''),
      '../docs/changes/94-learn-and-flow/evidence',
    );
    await page.screenshot({ path: path.join(folder, file), fullPage: true });
  }

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    const size = `${viewport.width}x${viewport.height}`;

    for (const { name, completed } of [
      { name: 'none', completed: [] },
      { name: 'one', completed: [1] },
      { name: 'both', completed: [1, 2] },
    ]) {
      test(`SHELL-9.2, SHELL-9.5, SHELL-9.6: a picture of Home at ${size}, completed: ${name}`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: 'light' });
        if (completed.length > 0) {
          await seed(page, { ...done(...completed), secondsByDay: { [TODAY]: 120 } });
        }
        await openHome(page);
        await expect(textOf(page, '2 minutes practised')).toHaveCount(completed.length > 0 ? 1 : 0);
        await savePage(page, testInfo, `home-${name}-${size}.png`);
      });
    }

    test(`LESSON-14.1, LESSON-15.2: pictures of the main Flow at ${size}`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: 'dark' });
      await seed(page, done(1, 2));
      await openFlow(page, '/flow');
      // The same moment of a round as taught and of a mirrored one.
      for (const [t, name, label] of [
        [30.75, 'taught', 'Round 1 of 6'],
        [84.75, 'mirrored', 'Round 2 of 6'],
      ] as const) {
        await playTo(page, t);
        await expect(labelOf(page)).toHaveText(label);
        await waitForFigure(page, 'dark');
        await savePage(page, testInfo, `flow-${name}-${size}.png`);
      }
    });
  }
});
