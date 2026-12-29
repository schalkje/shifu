/**
 * Home, the lesson path and progress: PROGRESS-1, 2 and 4, and SHELL-9. Cases
 * and expected values from `docs/changes/23-home-progress/test-design.md`; the
 * lessons' names and the texts are written here as literals, not imported from
 * the app, so a wrong name in the app fails the tests.
 *
 * Every case runs on Playwright's controlled clock, which also fixes the day:
 * paused before the page loads, so the movement plays only as far as a test
 * steps it, one frame of 250 ms at a time. After `Play` on the movement the first
 * frame counts 0 ms, so `k` steps count `(k - 1) * 250` ms.
 *
 * With `SHIFU_EVIDENCE=1` the last tests save pictures of Home to the change
 * folder's `evidence/`; without it they are skipped.
 */

import path from 'node:path';
import { expect, type Locator, type Page, test } from './fixtures';
import {
  advance,
  buttonOf,
  canvasOf,
  clickBar,
  linkOf,
  outputOf,
  setSpeed,
  THEMES,
} from './helpers';

test.use({ timezoneId: 'Europe/Amsterdam' });

const NOW = Date.parse('2028-03-01T12:00:00+01:00');
/** The day of `NOW`. */
const M = '2028-03-01';

const KEY = 'shifu.progress';
const STEP_MS = 250;
/** Twice the steps of the whole session (49 s), so a stopped clock fails instead of looping. */
const MAX_STEPS = 400;

const NAMES = [
  'Commencing form',
  "Part the wild horse's mane",
  'White crane spreads its wings',
  'Brush knee and step forward',
  'Play the lute',
  'Repulse the monkey',
  "Grasp the sparrow's tail, left",
  "Grasp the sparrow's tail, right",
  'Single whip',
  'Wave hands like clouds',
  'Single whip',
  'High pat on horse',
  'Kick with the right heel',
  'Strike the ears with both fists',
  'Turn and kick with the left heel',
  'Snake creeps down, left',
  'Snake creeps down, right',
  'Fair lady works the shuttles',
  'Needle at sea bottom',
  'Fan through the back',
  'Turn, deflect, parry and punch',
  'Apparent close-up',
  'Cross hands',
  'Closing form',
];
const LESSON_1 = '1. Commencing form';
const LESSON_2 = "2. Part the wild horse's mane";
const STUDY = 'Study the movement';

const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
];

interface Progress {
  readonly version: 1;
  readonly completed: Record<string, string>;
  readonly secondsByDay: Record<string, number>;
}

const P = (completed: Record<string, string>, secondsByDay: Record<string, number>): Progress => ({
  version: 1,
  completed,
  secondsByDay,
});

/** The seed of SHELL-9.3 case a. */
const SEED_A = P({ '1': '2028-02-28' }, { '2028-02-28': 600, '2028-02-29': 90, [M]: 60 });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
  await page.clock.pauseAt(NOW + 1000);
});

// ---------------------------------------------------------------------------
// The storage
// ---------------------------------------------------------------------------

/** Sets the stored text before the first load only, so that a reload keeps what the app wrote. */
async function seed(page: Page, progress: Progress | string): Promise<void> {
  const text = typeof progress === 'string' ? progress : JSON.stringify(progress);
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, value);
    },
    [KEY, text] as const,
  );
}

const storedText = (page: Page): Promise<string | null> =>
  page.evaluate((key) => localStorage.getItem(key), KEY);

async function stored(page: Page): Promise<Progress | null> {
  const text = await storedText(page);
  return text === null ? null : (JSON.parse(text) as Progress);
}

async function expectStored(page: Page, progress: Progress): Promise<void> {
  await expect.poll(() => stored(page)).toEqual(progress);
}

/** Something is stored, and no lesson is completed in it. */
async function expectNothingCompleted(page: Page): Promise<void> {
  await expect.poll(async () => (await stored(page))?.completed).toEqual({});
}

// ---------------------------------------------------------------------------
// The screens
// ---------------------------------------------------------------------------

const itemsOf = (page: Page): Locator => page.locator('main ol > li');
const textOf = (page: Page, text: string): Locator => page.getByText(text, { exact: true });

/** One frame of 250 ms per step. */
async function step(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(STEP_MS);
}

async function openHome(page: Page): Promise<void> {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
}

/** Waits for the Movement screen and draws its first frames. */
async function drawLesson(page: Page): Promise<void> {
  await expect(canvasOf(page)).toBeVisible();
  await advance(page, 100);
  await advance(page, 100);
}

async function openLesson(page: Page): Promise<void> {
  await page.goto('/#/movement/1');
  await drawLesson(page);
}

/** Presses Play on the lesson and steps `count` frames. */
async function playLesson(page: Page, count: number): Promise<void> {
  await clickBar(page, 'Play');
  await expect(buttonOf(page, 'Pause')).toBeVisible();
  await step(page, count);
}

const sessionOf = (page: Page): Locator => page.locator('.lesson');

/** Loads the session, which plays at once; one step draws its first frame, of 0 ms. */
async function openSession(page: Page): Promise<void> {
  await page.goto('/#/session');
  await expect(sessionOf(page)).toHaveAttribute('data-state', 'playing');
  await expect(page.locator('canvas')).toBeVisible();
  await step(page);
}

async function openSessionAt(page: Page, seconds: number): Promise<void> {
  await openSession(page);
  await step(page, (seconds * 1000) / STEP_MS);
  await expect(sessionOf(page)).toHaveAttribute('data-time', seconds.toFixed(2));
}

async function completeSession(page: Page): Promise<void> {
  await openSession(page);
  for (let i = 0; i < MAX_STEPS; i++) {
    if ((await sessionOf(page).getAttribute('data-state')) === 'completed') break;
    await step(page);
  }
  await expect(sessionOf(page)).toHaveAttribute('data-state', 'completed');
}

async function pressNext(page: Page, times: number): Promise<void> {
  for (let i = 0; i < times; i++) await buttonOf(page, 'Next').click();
}

/** The Home link of the Movement screen and the lesson page. */
async function goHome(page: Page): Promise<void> {
  await linkOf(page, 'Home').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function expectNoProgress(page: Page): Promise<void> {
  await expect(page.getByText(/practised/)).toHaveCount(0);
  await expect(page.getByText(/in a row/)).toHaveCount(0);
  await expect(page.getByText(/Completed/)).toHaveCount(0);
}

const expectNoStreak = (page: Page): Promise<void> =>
  expect(page.getByText(/in a row$/)).toHaveCount(0);

/** One "Completed", at lesson 1. */
async function expectLesson1Completed(page: Page): Promise<void> {
  await expect(textOf(page, 'Completed')).toHaveCount(1);
  await expect(itemsOf(page).nth(0).getByText('Completed', { exact: true })).toBeVisible();
}

/** The control can be pressed at its centre, and is at least 44 by 44. */
async function expectReachable(control: Locator): Promise<void> {
  // To the middle: a scroll by whole pixels can leave a part of a pixel past the edge.
  await control.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const found = await control.evaluate((el) => {
    const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return {
      inside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight,
      onTop: el.contains(hit),
      width,
      height,
    };
  });
  const what = control.toString();
  expect(found.inside, `${what} is inside the viewport`).toBe(true);
  expect(found.onTop, `${what} is not covered`).toBe(true);
  expect(found.width, `width of ${what}`).toBeGreaterThanOrEqual(44 - 0.01);
  expect(found.height, `height of ${what}`).toBeGreaterThanOrEqual(44 - 0.01);
}

// ---------------------------------------------------------------------------
// PROGRESS-1: practice time
// ---------------------------------------------------------------------------

test.describe('practice time', () => {
  test('PROGRESS-1.1: on the lesson only the time it plays counts', async ({ page }) => {
    await openLesson(page);
    await step(page, 40);
    expect(await storedText(page)).toBeNull();
    await playLesson(page, 42);
    await clickBar(page, 'Pause');
    await expectStored(page, P({}, { [M]: 10 }));
    await step(page, 40);
    await expectStored(page, P({}, { [M]: 10 }));
  });

  test('PROGRESS-1.1: at speed 2 the time played counts, not the time of the movement', async ({
    page,
  }) => {
    await openLesson(page);
    await setSpeed(page, '2');
    await playLesson(page, 18);
    await clickBar(page, 'Pause');
    await expect(outputOf(page)).toHaveAttribute('data-time', '8.50');
    await expect.poll(async () => (await stored(page))?.secondsByDay).toEqual({ [M]: 4 });
  });

  test('PROGRESS-1.1: waiting at the end of the movement does not count', async ({ page }) => {
    await openLesson(page);
    await playLesson(page, 66);
    await expect(outputOf(page)).toHaveAttribute('data-time', '16.00');
    await expect(buttonOf(page, 'Play')).toBeVisible();
    await expect.poll(async () => (await stored(page))?.secondsByDay).toEqual({ [M]: 16 });
    await step(page, 40);
    await expect.poll(async () => (await stored(page))?.secondsByDay).toEqual({ [M]: 16 });
  });

  test('PROGRESS-1.1: a paused session does not count, and the part of a second is kept', async ({
    page,
  }) => {
    await openSessionAt(page, 5.5);
    await buttonOf(page, 'Pause').click();
    await step(page, 20);
    await expect.poll(async () => (await stored(page))?.secondsByDay).toEqual({ [M]: 5 });
    await buttonOf(page, 'Play').click();
    await step(page, 5);
    await buttonOf(page, 'Pause').click();
    await expect.poll(async () => (await stored(page))?.secondsByDay).toEqual({ [M]: 6 });
  });

  test('PROGRESS-1.1: a session counts to its end and not after it', async ({ page }) => {
    await completeSession(page);
    await expectStored(page, P({ '1': M }, { [M]: 49 }));
    await step(page, 40);
    await expectStored(page, P({ '1': M }, { [M]: 49 }));
  });

  test('PROGRESS-1.2: while the movement plays the time is stored at 10 s', async ({ page }) => {
    await openLesson(page);
    await playLesson(page, 40);
    expect(await storedText(page)).toBeNull();
    await step(page, 2);
    await expectStored(page, P({}, { [M]: 10 }));
    await expect(buttonOf(page, 'Pause')).toBeVisible();
  });

  test('PROGRESS-1.2: the Home link stores the time of a playing lesson', async ({ page }) => {
    await openLesson(page);
    await playLesson(page, 14);
    expect(await storedText(page)).toBeNull();
    await goHome(page);
    await expectStored(page, P({}, { [M]: 3 }));
  });

  test('PROGRESS-1.2: a reload stores the time of a playing lesson', async ({ page }) => {
    await openLesson(page);
    await playLesson(page, 14);
    await page.reload();
    await expectStored(page, P({}, { [M]: 3 }));
  });

  test('PROGRESS-1.2: the Home link stores the time of a playing session', async ({ page }) => {
    await openSessionAt(page, 3.25);
    await goHome(page);
    await expectStored(page, P({}, { [M]: 3 }));
  });
});

// ---------------------------------------------------------------------------
// PROGRESS-2: completed lessons
// ---------------------------------------------------------------------------

test.describe('completed lessons', () => {
  test('PROGRESS-2.1: a session played to its end completes lesson 1', async ({ page }) => {
    await completeSession(page);
    await expectStored(page, P({ '1': M }, { [M]: 49 }));
    await goHome(page);
    await expectLesson1Completed(page);
  });

  test('PROGRESS-2.1: a session with every segment skipped completes lesson 1', async ({
    page,
  }) => {
    await openSessionAt(page, 2.25);
    await pressNext(page, 4);
    await expect(sessionOf(page)).toHaveAttribute('data-state', 'completed');
    await expectStored(page, P({ '1': M }, { [M]: 2 }));
  });

  test('PROGRESS-2.2: Exit completes nothing', async ({ page }) => {
    await openSessionAt(page, 5.5);
    await buttonOf(page, 'Exit').click();
    await expect(sessionOf(page)).toHaveAttribute('data-state', 'ready');
    await expectStored(page, P({}, { [M]: 5 }));
  });

  test('PROGRESS-2.2: leaving the session by the Home link completes nothing', async ({ page }) => {
    await openSessionAt(page, 5.5);
    await goHome(page);
    await expectStored(page, P({}, { [M]: 5 }));
    await expect(textOf(page, 'Completed')).toHaveCount(0);
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
  });

  test('PROGRESS-2.2: leaving in the last segment completes nothing', async ({ page }) => {
    await openSessionAt(page, 2.25);
    await pressNext(page, 3);
    await expect(sessionOf(page)).toHaveAttribute('data-segment', '3');
    await goHome(page);
    await expectNothingCompleted(page);
  });

  test('PROGRESS-2.2: a reload during the session completes nothing', async ({ page }) => {
    await openSessionAt(page, 5.5);
    await page.reload();
    await expectNothingCompleted(page);
  });

  test('PROGRESS-2.2: a lesson played to its end completes nothing', async ({ page }) => {
    await openLesson(page);
    await playLesson(page, 66);
    await expect(outputOf(page)).toHaveAttribute('data-time', '16.00');
    await expectNothingCompleted(page);
  });
});

// ---------------------------------------------------------------------------
// PROGRESS-4: storage
// ---------------------------------------------------------------------------

/** Ten seconds of the lesson, then Home and a reload. */
async function practiseAndReload(page: Page): Promise<void> {
  await openLesson(page);
  await playLesson(page, 42);
  await clickBar(page, 'Pause');
  await goHome(page);
  await expectStored(page, P({}, { [M]: 10 }));
  const before = await storedText(page);
  await page.reload();
  await expect(textOf(page, 'Less than a minute practised')).toBeVisible();
  expect(await storedText(page)).toBe(before);
}

/** A session completed by skipping, then Home, where the progress shows without any storage. */
async function expectProgressInMemory(page: Page): Promise<void> {
  const errors = collectPageErrors(page);
  await openSessionAt(page, 2.25);
  await pressNext(page, 4);
  await goHome(page);
  await expect(linkOf(page, 'Start lesson 2')).toBeVisible();
  await expect(textOf(page, 'Less than a minute practised')).toBeVisible();
  await expect(textOf(page, '1 day in a row')).toBeVisible();
  await expectLesson1Completed(page);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
}

test.describe('storage', () => {
  test('PROGRESS-4.1: the practice survives a reload', async ({ page }) => {
    await practiseAndReload(page);
  });

  test('PROGRESS-4.1: a stored progress shows the same after a reload', async ({ page }) => {
    await seed(page, SEED_A);
    await openHome(page);
    const expectTexts = async () => {
      await expect(textOf(page, '12 minutes practised')).toBeVisible();
      await expect(textOf(page, '3 days in a row')).toBeVisible();
      await expectLesson1Completed(page);
    };
    await expectTexts();
    const before = await storedText(page);
    expect(before).toBe(JSON.stringify(SEED_A));
    await page.reload();
    await expectTexts();
    expect(await storedText(page)).toBe(before);
  });

  test('PROGRESS-4.1: it survives a reload with no other origin, and nothing is sent', async ({
    page,
    baseURL,
  }) => {
    const own = new URL(baseURL ?? '').origin;
    const isForeign = (url: URL) =>
      url.protocol !== 'data:' && url.protocol !== 'blob:' && url.origin !== own;
    const requests: { url: string; method: string }[] = [];
    page.on('request', (request) =>
      requests.push({ url: request.url(), method: request.method() }),
    );
    await page.route(isForeign, (route) => route.abort());
    await practiseAndReload(page);
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.filter(({ url }) => isForeign(new URL(url)))).toEqual([]);
    expect(requests.filter(({ method }) => method !== 'GET')).toEqual([]);
  });

  test('PROGRESS-4.2: blocked storage keeps the progress while the page is open', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    });
    await expectProgressInMemory(page);
    // The block took, so what Home showed came from memory.
    await expect(storedText(page)).rejects.toThrow('SecurityError');
  });

  test('PROGRESS-4.2: full storage keeps the progress while the page is open', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError');
      };
    });
    await expectProgressInMemory(page);
    expect(await storedText(page)).toBeNull();
  });

  test('PROGRESS-4.2: an unreadable value is left alone until practice replaces it', async ({
    page,
  }) => {
    const errors = collectPageErrors(page);
    await seed(page, 'not json');
    await openHome(page);
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    await expectNoProgress(page);
    expect(await storedText(page)).toBe('not json');

    await page.goto('/#/movement/1');
    await drawLesson(page);
    await playLesson(page, 6);
    await goHome(page);
    await expectStored(page, P({}, { [M]: 1 }));
    expect(errors).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// SHELL-9: Home
// ---------------------------------------------------------------------------

test.describe('the path', () => {
  test('SHELL-9.1: Home lists the 24 lessons of Yang 24 in order', async ({ page }) => {
    await openHome(page);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText('Yang 24');
    await expect(page.locator('ol')).toHaveCount(1);
    await expect(page.locator('ul')).toHaveCount(0);
    await expect(itemsOf(page)).toHaveCount(24);
    for (const [i, name] of NAMES.entries()) {
      await expect(
        itemsOf(page)
          .nth(i)
          .getByText(`${i + 1}. ${name}`, { exact: true }),
      ).toBeVisible();
    }
  });

  test('SHELL-9.1: only lessons 1 and 2 are links, and the others are coming soon', async ({
    page,
  }) => {
    await openHome(page);
    const inList = page.locator('main ol').getByRole('link');
    await expect(inList).toHaveCount(2);
    for (const [i, name] of [LESSON_1, LESSON_2].entries()) {
      await expect(inList.nth(i)).toHaveAccessibleName(name);
      await expect(inList.nth(i)).toHaveAttribute('href', `#/lesson/${i + 1}`);
      await expect(itemsOf(page).nth(i).getByText('Coming soon', { exact: true })).toHaveCount(0);
    }
    await expect(textOf(page, 'Coming soon')).toHaveCount(22);
    for (let i = 2; i < 24; i++) {
      await expect(itemsOf(page).nth(i).getByText('Coming soon', { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('link')).toHaveCount(3);
    await expect(page.getByRole('button')).toHaveCount(0);
  });

  for (const viewport of SIZES) {
    const size = `${viewport.width} x ${viewport.height}`;
    test(`SHELL-9.1: at ${size} the path fits and its links can be pressed`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await seed(page, SEED_A);
      await openHome(page);
      await expect(textOf(page, '12 minutes practised')).toBeVisible();
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      await expect(page.getByRole('link')).toHaveCount(4);
      for (const link of await page.getByRole('link').all()) await expectReachable(link);
      const last = textOf(page, '24. Closing form');
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
    });
  }

  test('SHELL-9.1: a completed lesson without content says so and stays no link', async ({
    page,
  }) => {
    await seed(page, P({ '3': M }, {}));
    await openHome(page);
    const third = itemsOf(page).nth(2);
    await expect(third.getByText('Completed', { exact: true })).toBeVisible();
    await expect(third.getByText('Coming soon', { exact: true })).toBeVisible();
    await expect(third.getByRole('link')).toHaveCount(0);
  });
});

test.describe('the next step', () => {
  test('SHELL-9.2: a fresh Home offers to start lesson 1', async ({ page }) => {
    await openHome(page);
    const primary = page.locator('.button-primary');
    await expect(primary).toHaveCount(1);
    await expect(primary).toHaveText('Start lesson 1');
    await expect(primary).toHaveAttribute('href', '#/lesson/1');
  });

  test('SHELL-9.2: with every open lesson completed it offers to practise lesson 1 again', async ({
    page,
  }) => {
    await seed(page, P({ '1': M, '2': M }, {}));
    await openHome(page);
    await expect(linkOf(page, 'Practise lesson 1 again')).toBeVisible();
    await expect(linkOf(page, 'Start lesson 1')).toHaveCount(0);
    await linkOf(page, 'Practise lesson 1 again').click();
    await expect(canvasOf(page)).toBeVisible();
    expect(new URL(page.url()).hash).toBe('#/lesson/1');
  });

  test('SHELL-9.2: practice alone leaves lesson 1 to start', async ({ page }) => {
    await seed(page, P({}, { [M]: 600 }));
    await openHome(page);
    await expect(textOf(page, '10 minutes practised')).toBeVisible();
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
  });

  test('SHELL-9.2: a completed lesson without content leaves lesson 1 to start', async ({
    page,
  }) => {
    await seed(page, P({ '3': M }, {}));
    await openHome(page);
    await expect(textOf(page, 'Completed')).toBeVisible();
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
  });
});

test.describe('progress', () => {
  test('SHELL-9.3: Home shows the minutes, the streak and the completed lesson', async ({
    page,
  }) => {
    await seed(page, SEED_A);
    await openHome(page);
    await expect(textOf(page, '12 minutes practised')).toBeVisible();
    await expect(textOf(page, '3 days in a row')).toBeVisible();
    await expectLesson1Completed(page);
    // The tick is for the eye only, and neither it nor the word is part of the link's name.
    await expect(itemsOf(page).nth(0).locator('[aria-hidden="true"]')).toHaveCount(1);
    await expect(linkOf(page, LESSON_1)).toBeVisible();
  });

  const CASES: readonly {
    readonly title: string;
    readonly progress: Progress;
    readonly minutes: string;
    readonly streak: string | null;
    readonly completed: boolean;
  }[] = [
    {
      title: 'one minute and one day are in the singular',
      progress: P({}, { [M]: 60 }),
      minutes: '1 minute practised',
      streak: '1 day in a row',
      completed: false,
    },
    {
      title: 'below a minute there is no streak',
      progress: P({}, { [M]: 59 }),
      minutes: 'Less than a minute practised',
      streak: null,
      completed: false,
    },
    {
      title: 'an old day counts for the minutes, not for a streak',
      progress: P({}, { '2028-02-20': 600 }),
      minutes: '10 minutes practised',
      streak: null,
      completed: false,
    },
    {
      title: 'a completed lesson alone counts for the day',
      progress: P({ '1': M }, {}),
      minutes: 'Less than a minute practised',
      streak: '1 day in a row',
      completed: true,
    },
    {
      title: 'two days across the leap day',
      progress: P({}, { '2028-02-29': 60, '2028-02-28': 60 }),
      minutes: '2 minutes practised',
      streak: '2 days in a row',
      completed: false,
    },
  ];

  for (const { title, progress, minutes, streak, completed } of CASES) {
    test(`SHELL-9.3: ${title}`, async ({ page }) => {
      await seed(page, progress);
      await openHome(page);
      await expect(textOf(page, minutes)).toBeVisible();
      if (streak === null) await expectNoStreak(page);
      else await expect(textOf(page, streak)).toBeVisible();
      if (completed) await expectLesson1Completed(page);
      else await expect(textOf(page, 'Completed')).toHaveCount(0);
    });
  }

  test('SHELL-9.3: before any practice Home shows no progress', async ({ page }) => {
    await openHome(page);
    await expectNoProgress(page);
    const zero = JSON.stringify(P({}, { [M]: 0 }));
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, zero] as const);
    await page.reload();
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    await expectNoProgress(page);
    expect(await storedText(page)).toBe(zero);
  });

  test('SHELL-9.3, SHELL-9.4: an open Home follows the progress of another tab', async ({
    page,
    context,
  }) => {
    await openHome(page);
    await expectNoProgress(page);
    await expect(linkOf(page, STUDY)).toHaveCount(0);
    await page.evaluate(() => {
      (window as unknown as { __mark: number }).__mark = 1;
    });
    const other = await context.newPage();
    await other.goto('/#/');
    await other.evaluate(([key, value]) => localStorage.setItem(key, value), [
      KEY,
      JSON.stringify(P({ '1': M }, { [M]: 600 })),
    ] as const);
    await expect(textOf(page, '10 minutes practised')).toBeVisible();
    await expect(textOf(page, '1 day in a row')).toBeVisible();
    await expectLesson1Completed(page);
    await expect(linkOf(page, 'Start lesson 2')).toBeVisible();
    await expect(linkOf(page, STUDY)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __mark?: number }).__mark)).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// SHELL-9.4: study the movement
// ---------------------------------------------------------------------------

/** Loads lesson 1, which plays at once, and draws its first frame. */
async function openLesson1(page: Page): Promise<void> {
  await page.goto('/#/lesson/1');
  await expect(sessionOf(page)).toHaveAttribute('data-state', 'playing');
  await expect(canvasOf(page)).toBeVisible();
  await step(page);
}

test.describe('study the movement', () => {
  test('SHELL-9.4: no link before lesson 1 is completed, also after a part of it', async ({
    page,
  }) => {
    await openHome(page);
    await expect(linkOf(page, STUDY)).toHaveCount(0);
    await openLesson1(page);
    await pressNext(page, 3);
    await goHome(page);
    await expect(linkOf(page, STUDY)).toHaveCount(0);
  });

  test('SHELL-9.4: completing lesson 1 gives a link to its movement', async ({ page }) => {
    await openLesson1(page);
    await pressNext(page, 5);
    await expect(sessionOf(page)).toHaveAttribute('data-state', 'completed');
    await goHome(page);
    const links = itemsOf(page).nth(0).getByRole('link');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAccessibleName(LESSON_1);
    await expect(links.nth(1)).toHaveAccessibleName(STUDY);
    await expect(links.nth(1)).toHaveAttribute('href', '#/movement/1');
    await linkOf(page, STUDY).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wuji to Qi Shi');
    await drawLesson(page);
    await expect(buttonOf(page, 'Play')).toBeVisible();
    await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
  });

  test('SHELL-9.4: a completed lesson 1 keeps one link, large enough, after a reload', async ({
    page,
  }) => {
    await seed(page, P({ '1': M }, {}));
    await openHome(page);
    const expectLink = async () => {
      await expect(linkOf(page, STUDY)).toHaveCount(1);
      await expectReachable(linkOf(page, STUDY));
    };
    await expectLink();
    await page.reload();
    await expectLink();
  });

  test('SHELL-9.4: a completed lesson without a movement has no link', async ({ page }) => {
    await seed(page, P({ '3': M }, {}));
    await openHome(page);
    await expect(itemsOf(page).nth(2).getByText('Completed', { exact: true })).toBeVisible();
    await expect(linkOf(page, STUDY)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

test.describe('evidence', () => {
  test.skip(process.env.SHIFU_EVIDENCE !== '1', 'Set SHIFU_EVIDENCE=1 to save the pictures');

  for (const viewport of SIZES) {
    const size = `${viewport.width}x${viewport.height}`;
    for (const theme of THEMES) {
      test(`SHELL-9.3: a picture of Home at ${size}, ${theme}`, async ({ page }, testInfo) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: theme });
        await seed(page, SEED_A);
        await openHome(page);
        await expect(textOf(page, '3 days in a row')).toBeVisible();
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        // The config file is in app/; the change folder is beside app/.
        const file = path.resolve(
          path.dirname(testInfo.config.configFile ?? ''),
          '../docs/changes/23-home-progress/evidence',
          `home-${size}-${theme}.png`,
        );
        await page.screenshot({ path: file, fullPage: true });
      });
    }
  }
});
