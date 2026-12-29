/**
 * LESSON-9.3, 9.4, 10 and 11: the progress bar, the gentle turning and "More" on
 * the lesson page at `/#/session`. Cases and expected values from
 * `docs/changes/59-lesson-screen/test-design.md`.
 *
 * Every case runs on Playwright's controlled clock, paused before the page
 * loads: each step of 250 ms draws one frame of 250 ms, so the lesson plays only
 * as far as a test steps it. The audio element is the real one, so that Mute and
 * Voice are there; nothing depends on sound.
 *
 * "Rotation" is read from the slider in the panel, which follows the camera also
 * while the panel is closed. An angle written as a number allows 1 degree.
 *
 * With `SHIFU_EVIDENCE=1` the last tests save pictures of the page to the change
 * folder's `evidence/`, in Chromium; without it they are skipped.
 *
 * The caption cases (#65) open the lessons of the path instead, and read their
 * captions from the app, so that a new lesson is covered without a change here.
 */

import path from 'node:path';
import { LESSON_PATH } from '../src/lessons/path';
import { SHIPPED_LESSONS } from '../src/lessons/shipped';
import { expect, type Locator, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  circularDistance,
  closeDrawer,
  dragCanvas,
  imageDiffOf,
  installClock,
  linkOf,
  openDrawer,
  rotationOf,
  setRange,
  shot,
  waitForFigure,
} from './helpers';

// Most cases step far into the lesson, and each step draws a frame: in WebKit
// with the other workers busy that takes more than a minute, two runs of it more.
test.describe.configure({ timeout: 180_000 });

const STEP_MS = 250;
/** Twice the steps of the whole lesson (49 s), so a stopped clock fails instead of looping. */
const MAX_STEPS = 400;

const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
] as const;

const PANEL_BUTTONS = ['Follow me', 'Front', 'Side', 'Rear', 'Mirror'] as const;
const PANEL_CONTROLS = ['Voice', 'Rotation', ...PANEL_BUTTONS] as const;

const lessonOf = (page: Page): Locator => page.locator('.lesson');
const captionOf = (page: Page): Locator => page.getByRole('status');
const moreOf = (page: Page): Locator => buttonOf(page, 'More');
/** By its id, not its role: closed, the panel has none. */
const panelOf = (page: Page): Locator => page.locator('#lesson-more');
/** By its type, not its role, so that it is read while the panel is closed too. */
const rotationValueOf = (page: Page): Locator => page.locator('#lesson-more input[type="range"]');
const mirrorOf = (page: Page): Locator => buttonOf(page, 'Mirror');
const voiceOf = (page: Page): Locator => page.getByRole('combobox', { name: 'Voice', exact: true });
const progressOf = (page: Page): Locator => page.getByRole('progressbar');
const labelOf = (page: Page): Locator => page.locator('.progress-label');
const partsOf = (page: Page): Locator => page.locator('.progress-part');

const panelControl = (page: Page, name: (typeof PANEL_CONTROLS)[number]): Locator =>
  name === 'Voice' ? voiceOf(page) : name === 'Rotation' ? rotationOf(page) : buttonOf(page, name);

async function lessonTime(page: Page): Promise<number> {
  return Number(await lessonOf(page).getAttribute('data-time'));
}

/** One frame of 250 ms. */
async function step(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(STEP_MS);
}

/**
 * Steps until the session's time is at least `t` seconds. It reads the time only
 * after the steps that are due, as each call to the page is slow in WebKit.
 */
async function stepTo(page: Page, t: number): Promise<void> {
  for (let steps = 0; steps < MAX_STEPS; ) {
    const due = Math.ceil((t - (await lessonTime(page))) / (STEP_MS / 1000) - 1e-6);
    if (due <= 0) return;
    await step(page, due);
    steps += due;
  }
  throw new Error(`The lesson did not reach ${t} s; it stands at ${await lessonTime(page)} s.`);
}

/** Waits for the lesson page and draws its first frame, whose step is 0. */
async function firstFrame(page: Page): Promise<void> {
  await expect(canvasOf(page)).toBeVisible();
  await expect(lessonOf(page)).toBeVisible();
  await step(page);
}

/** Loads the lesson page on a paused clock, at time 0. */
async function openLesson(page: Page, address = '/session'): Promise<void> {
  await installClock(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(`/#${address}`);
  await firstFrame(page);
}

/** Loads the lesson page and plays it to `t` seconds. */
async function openLessonAt(page: Page, t: number): Promise<void> {
  await openLesson(page);
  await stepTo(page, t);
}

/** A new lesson in the same tab, played to `t` seconds. */
async function reopenAt(page: Page, t: number): Promise<void> {
  await page.reload();
  await firstFrame(page);
  await stepTo(page, t);
}

async function expectState(page: Page, state: string): Promise<void> {
  await expect(lessonOf(page)).toHaveAttribute('data-state', state);
}

/** Next on every segment from the first ones, which completes the lesson. */
async function nextToEnd(page: Page, times: number): Promise<void> {
  for (let i = 0; i < times; i++) await buttonOf(page, 'Next').click();
  await expectState(page, 'completed');
}

/** Rotation within 1 degree of `degrees`; a failure shows the angle it has. */
async function expectRotation(page: Page, degrees: number, message = ''): Promise<void> {
  await expect
    .poll(
      async () => {
        const value = Number(await rotationValueOf(page).inputValue());
        return circularDistance(value, degrees) <= 1 ? degrees : value;
      },
      { message: `Rotation ${message}` },
    )
    .toBe(degrees);
}

/** Drags the figure sideways, and gives the angle the drag left it at. */
async function dragAway(page: Page, from: number): Promise<string> {
  await dragCanvas(page, 120, 0);
  await expect
    .poll(async () => circularDistance(Number(await rotationValueOf(page).inputValue()), from))
    .toBeGreaterThan(10);
  return rotationValueOf(page).inputValue();
}

const focusInPanel = (page: Page): Promise<boolean> =>
  panelOf(page).evaluate((panel) => panel.contains(document.activeElement));

async function expectPanel(page: Page, open: boolean): Promise<void> {
  await expect(panelOf(page)).toHaveAttribute('data-open', String(open));
  await expect(moreOf(page)).toHaveAttribute('aria-expanded', String(open));
  await expect(panelOf(page)).toBeVisible({ visible: open });
}

/** The canvas's place and its drawing buffer. */
const canvasSize = (page: Page) =>
  canvasOf(page).evaluate((canvas) => {
    const { x, y, width, height } = canvas.getBoundingClientRect();
    const element = canvas as HTMLCanvasElement;
    return { x, y, width, height, buffer: [element.width, element.height] };
  });

// ---------------------------------------------------------------------------
// LESSON-9.3: More
// ---------------------------------------------------------------------------

test.describe('more', () => {
  test('LESSON-9.3: More opens the panel with its controls, and the lesson plays on', async ({
    page,
  }) => {
    await openLessonAt(page, 7);
    await expectPanel(page, false);
    await expect(rotationOf(page)).toHaveCount(0);
    await expect(mirrorOf(page)).toHaveCount(0);

    await moreOf(page).click();
    await expectPanel(page, true);
    for (const name of PANEL_CONTROLS) await expect(panelControl(page, name)).toBeVisible();
    // In document order, each by its label or its text.
    const names = await panelOf(page)
      .locator('select, input, button')
      .evaluateAll((controls) =>
        controls.map((control) =>
          ((control as HTMLInputElement).labels?.[0]?.firstChild ?? control).textContent?.trim(),
        ),
      );
    expect(names).toEqual([...PANEL_CONTROLS]);
    const row = page.locator('.controls');
    await expect(row.locator('button')).toHaveText([
      'Pause',
      'Back',
      'Next',
      'Exit',
      'Mute',
      'More',
    ]);
    await expect(row.locator('select, input')).toHaveCount(0);

    await expectState(page, 'playing');
    await expect(lessonOf(page)).toHaveAttribute('data-time', '7.00');
    await step(page, 4);
    await expect(lessonOf(page)).toHaveAttribute('data-time', '8.00');
  });

  test('LESSON-9.3: More again closes the panel', async ({ page }) => {
    await openLesson(page);
    await moreOf(page).click();
    await expectPanel(page, true);
    await moreOf(page).click();
    await expectPanel(page, false);
    await expect(panelOf(page)).toHaveAttribute('inert', '');
    // In WebKit a click does not focus More, so only the panel is looked at.
    expect(await focusInPanel(page)).toBe(false);
    await expectState(page, 'playing');
  });

  test('LESSON-9.3: Tab goes through the panel, and Escape closes it', async ({ page }) => {
    await openLesson(page);
    await moreOf(page).focus();
    await page.keyboard.press('Enter');
    await expectPanel(page, true);
    for (const name of PANEL_CONTROLS) {
      await page.keyboard.press('Tab');
      await expect(panelControl(page, name)).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expectPanel(page, false);
    await expect(moreOf(page)).toBeFocused();
  });

  test('LESSON-9.3: Enter opens and closes the panel, and More keeps the focus', async ({
    page,
  }) => {
    await openLesson(page);
    await moreOf(page).focus();
    await page.keyboard.press('Enter');
    await expectPanel(page, true);
    await expect(moreOf(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expectPanel(page, false);
    await expect(moreOf(page)).toBeFocused();
  });

  test('LESSON-9.3: the closed panel takes no Escape and no focus', async ({ page }) => {
    await openLesson(page);
    await page.keyboard.press('Escape');
    await expectPanel(page, false);
    await expectState(page, 'playing');
    await moreOf(page).focus();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      expect(await focusInPanel(page), `after Tab ${i + 1}`).toBe(false);
    }
    await expectPanel(page, false);
  });

  for (const viewport of SIZES) {
    test(`LESSON-9.3: at ${viewport.width} x ${viewport.height} the panel lies over the canvas, which keeps its size`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openLesson(page);
      const closed = await canvasSize(page);

      await openDrawer(page);
      await expectPanel(page, true);
      expect(await canvasSize(page), 'open').toEqual(closed);
      const panel = await panelOf(page).evaluate((el) => {
        const { bottom, height } = el.getBoundingClientRect();
        return { bottom, height };
      });
      expect(Math.abs(panel.bottom - (closed.y + closed.height))).toBeLessThanOrEqual(1);
      expect(panel.height).toBeLessThanOrEqual(0.6 * closed.height + 1);

      // Above the panel the canvas still turns the figure.
      await expect(rotationValueOf(page)).toHaveValue('0');
      const x = closed.x + closed.width / 2;
      const y = closed.y + 0.2 * closed.height;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 120, y, { steps: 10 });
      await page.mouse.up();
      await expect(rotationValueOf(page)).not.toHaveValue('0');
      await expectPanel(page, true);

      await closeDrawer(page);
      await expectPanel(page, false);
      expect(await canvasSize(page), 'closed again').toEqual(closed);
    });
  }

  test('LESSON-9.3: without audio the panel has the camera controls and no voice', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'Audio', { configurable: true, value: undefined });
    });
    await openLesson(page);
    await expect(moreOf(page)).toBeVisible();
    await openDrawer(page);
    await expectPanel(page, true);
    await expect(buttonOf(page, 'Mute')).toHaveCount(0);
    await expect(voiceOf(page)).toHaveCount(0);
    await expect(panelOf(page).getByText('Voice')).toHaveCount(0);
    await expect(rotationOf(page)).toBeVisible();
    for (const name of PANEL_BUTTONS) await expect(buttonOf(page, name)).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// LESSON-9.4: the figure is large
// ---------------------------------------------------------------------------

async function expectNoScroll(page: Page): Promise<void> {
  const root = await page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
    return { scrollWidth, clientWidth, scrollHeight, clientHeight };
  });
  expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  expect(root.scrollHeight).toBeLessThanOrEqual(root.clientHeight);
}

/** Each control can be brought into view, pressed at its centre, and is at least 44 by 44. */
async function expectReachable(controls: readonly Locator[]): Promise<void> {
  for (const control of controls) {
    await control.scrollIntoViewIfNeeded();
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
}

test.describe('sizes', () => {
  test('LESSON-9.4: on a phone the canvas takes at least 65 % of the height', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openLessonAt(page, 7);
    expect((await canvasSize(page)).height).toBeGreaterThanOrEqual(548.6);
  });

  for (const viewport of SIZES) {
    test(`LESSON-9.4: at ${viewport.width} x ${viewport.height} nothing scrolls and every control can be reached`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openLesson(page);
      const controls = () => [
        linkOf(page, 'Home'),
        ...['Pause', 'Back', 'Next', 'Exit', 'Mute', 'More'].map((name) => buttonOf(page, name)),
      ];
      await expectNoScroll(page);
      await expectReachable(controls());

      await openDrawer(page);
      await expectPanel(page, true);
      await expectNoScroll(page);
      await expectReachable([
        ...controls(),
        ...PANEL_CONTROLS.map((name) => panelControl(page, name)),
      ]);
      await expectNoScroll(page);
    });
  }

  test('LESSON-9.4: the canvas keeps its size with a cue, without one and at the end', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openLessonAt(page, 1);
    await expect(captionOf(page)).not.toHaveText('');
    const withCue = await canvasSize(page);
    await stepTo(page, 3.5);
    await expect(captionOf(page)).toHaveText('');
    expect(await canvasSize(page), 'without a cue').toEqual(withCue);
    await nextToEnd(page, 4);
    await expect(labelOf(page)).toHaveText('Completed');
    expect(await canvasSize(page), 'completed').toEqual(withCue);
  });
});

/** The longest captions take three lines on a phone and four on the narrowest one. */
const CAPTION_SIZES = [
  // What the toolbars of a browser leave of a phone of 320 x 568.
  { width: 320, height: 460 },
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
] as const;

/** Every caption of the path's lesson of this name, spoken or not, each once. */
function captionsOf(name: string): string[] {
  const lesson = SHIPPED_LESSONS.find(({ title }) => title === name);
  if (!lesson) throw new Error(`"${name}" is in the path but not in SHIPPED_LESSONS`);
  return [...new Set(lesson.segments.flatMap(({ cues }) => cues.map(({ text }) => text)))];
}

/** The captions that do not fit between the progress bar and the buttons, and by how much. */
async function misfits(page: Page, texts: readonly string[]): Promise<string[]> {
  // On the paused clock nothing renders the caption again, so each can be put in it.
  return captionOf(page).evaluate(async (caption, all) => {
    await document.fonts.ready;
    const edge = (selector: string) => {
      const element = document.querySelector(`.lesson ${selector}`);
      if (!element) throw new Error(`No ${selector}`);
      return element.getBoundingClientRect();
    };
    return all.flatMap((text) => {
      caption.textContent = text;
      const range = document.createRange();
      range.selectNodeContents(caption);
      const { top, bottom } = range.getBoundingClientRect();
      const above = top - edge('.progress').bottom;
      const below = edge('.controls').top - bottom;
      const room = Math.min(above, below);
      return room >= 0 ? [] : [`"${text}" lacks ${(-room).toFixed(1)} px`];
    });
  }, texts);
}

test.describe('captions', () => {
  for (const { number, name, address } of LESSON_PATH) {
    if (address === null) continue;
    for (const viewport of CAPTION_SIZES) {
      const size = `${viewport.width} x ${viewport.height}`;
      test(`LESSON-9.4: every caption of lesson ${number} fits its place at ${size}`, async ({
        page,
      }) => {
        const texts = captionsOf(name);
        expect(texts.length).toBeGreaterThan(0);
        await page.setViewportSize(viewport);
        await openLesson(page, address);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
        expect(
          await misfits(page, texts),
          `captions of lesson ${number} that do not fit at ${size}`,
        ).toEqual([]);
      });
    }
  }
});

// ---------------------------------------------------------------------------
// LESSON-10: progress
// ---------------------------------------------------------------------------

async function expectPlayed(page: Page, ...played: readonly string[]): Promise<void> {
  await expect(partsOf(page)).toHaveCount(played.length);
  for (const [i, value] of played.entries()) {
    await expect(partsOf(page).nth(i)).toHaveAttribute('data-played', value);
  }
}

test.describe('progress', () => {
  test('LESSON-10.1: the parts are as wide as the segments and filled as far as played', async ({
    page,
  }) => {
    await openLessonAt(page, 10.5);
    await expectPlayed(page, '1.000', '0.382', '0.000', '0.000');
    const widths = await partsOf(page).evaluateAll((parts) =>
      parts.map((part) => ({
        part: part.getBoundingClientRect().width,
        fill: (part.firstElementChild as Element).getBoundingClientRect().width,
        played: Number(part.getAttribute('data-played')),
      })),
    );
    const sum = widths.reduce((total, { part }) => total + part, 0);
    for (const [i, seconds] of [3, 17, 2, 25].entries()) {
      const { part, fill, played } = widths[i];
      expect(Math.abs(part / sum - seconds / 47), `width of part ${i}`).toBeLessThanOrEqual(0.01);
      expect(Math.abs(fill / part - played), `fill of part ${i}`).toBeLessThanOrEqual(0.01);
    }

    await expect(labelOf(page)).toHaveText('Round 2 of 4');
    await expect(labelOf(page)).toBeVisible();
    const bar = await progressOf(page).boundingBox();
    const label = await labelOf(page).boundingBox();
    if (!bar || !label) throw new Error('No box');
    // Beside: to its right, on the same line.
    expect(label.x).toBeGreaterThanOrEqual(bar.x + bar.width);
    expect(label.y).toBeLessThan(bar.y + bar.height);
    expect(label.y + label.height).toBeGreaterThan(bar.y);
  });

  test('LESSON-10.1: Next, Back, Exit and the end move the bar', async ({ page }) => {
    await openLessonAt(page, 7);
    await buttonOf(page, 'Next').click();
    await expectPlayed(page, '1.000', '1.000', '0.000', '0.000');

    await reopenAt(page, 7);
    await buttonOf(page, 'Back').click();
    await expectPlayed(page, '1.000', '0.000', '0.000', '0.000');
    await buttonOf(page, 'Exit').click();
    await expectPlayed(page, '0.000', '0.000', '0.000', '0.000');
    await expect(labelOf(page)).toHaveText('Round 1 of 4');

    await reopenAt(page, 7);
    await nextToEnd(page, 3);
    await expectPlayed(page, '1.000', '1.000', '1.000', '1.000');
    await expect(labelOf(page)).toHaveText('Completed');
  });

  test('LESSON-10.2: a screen reader finds one named progress bar and is not told of each change', async ({
    page,
  }) => {
    await openLessonAt(page, 10.5);
    await expect(progressOf(page)).toHaveCount(1);
    const bar = page.getByRole('progressbar', { name: 'Lesson progress', exact: true });
    await expect(bar).toHaveAttribute('aria-valuemin', '0');
    await expect(bar).toHaveAttribute('aria-valuemax', '100');
    await expect(bar).toHaveAttribute('aria-valuenow', '20');
    await expect(bar).toHaveAttribute('aria-valuetext', 'Round 2 of 4, 20 %');
    await expect(labelOf(page)).toHaveAttribute('aria-hidden', 'true');
    const live = await bar.evaluate(
      (el) =>
        el.closest('[aria-live], [role="status"], [role="alert"], [role="log"], output') !== null,
    );
    expect(live, 'a live region on or above the bar').toBe(false);
  });

  test('LESSON-10.2: the value and its text at the start and at the end', async ({ page }) => {
    await openLesson(page);
    await expect(progressOf(page)).toHaveAttribute('aria-valuenow', '0');
    await expect(progressOf(page)).toHaveAttribute('aria-valuetext', 'Round 1 of 4, 0 %');
    await nextToEnd(page, 4);
    await expect(progressOf(page)).toHaveAttribute('aria-valuenow', '100');
    await expect(progressOf(page)).toHaveAttribute('aria-valuetext', 'Completed');
  });
});

// ---------------------------------------------------------------------------
// LESSON-11.1: the camera turns and comes back
// ---------------------------------------------------------------------------

test.describe('turning', () => {
  test('LESSON-11.1: the camera turns to the angle asked for and back, on both repetitions', async ({
    page,
  }) => {
    await openLesson(page);
    for (const [t, degrees] of [
      [25.75, 0],
      [27, 14],
      [28, 24],
      [29, 28],
      [31.75, 30],
      [33, 15],
      [34, 6],
      [38, 0],
      [41, 24],
    ]) {
      await stepTo(page, t);
      await expectRotation(page, degrees, `at ${t} s`);
    }
  });

  test('LESSON-11.1: Back in a turn brings the camera back to the front', async ({ page }) => {
    await openLessonAt(page, 28);
    await buttonOf(page, 'Back').click();
    await stepTo(page, 29.25);
    await expectRotation(page, 14, 'at 29.25 s');
    await stepTo(page, 30.75);
    await expectRotation(page, 4, 'at 30.75 s');
  });

  test('LESSON-11.1: at the end the camera stays, and playing again turns it back', async ({
    page,
  }) => {
    await openLessonAt(page, 28);
    await expectRotation(page, 24);
    const turned = await rotationValueOf(page).inputValue();
    await nextToEnd(page, 1);
    await step(page, 8);
    await expect(rotationValueOf(page)).toHaveValue(turned);

    await buttonOf(page, 'Play').click();
    await stepTo(page, 4);
    await expectRotation(page, 0, '4 s after Play');
  });

  test('LESSON-11.1: the picture of the figure turns', async ({ page }) => {
    await openLessonAt(page, 28);
    await expectRotation(page, 24);
    const turned = await shot(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reopenAt(page, 28);
    await expect(rotationValueOf(page)).toHaveValue('0');
    const front = await shot(page);
    expect(await imageDiffOf(page, turned, front, 24)).toBeGreaterThanOrEqual(500);
  });
});

// ---------------------------------------------------------------------------
// LESSON-11.2: the user goes first
// ---------------------------------------------------------------------------

/** The camera stays at `angle` while the lesson asks for its turns (33 s and 41 s). */
async function expectStays(page: Page, angle: string): Promise<void> {
  for (const t of [33, 41]) {
    await stepTo(page, t);
    await expect(rotationValueOf(page), `at ${t} s`).toHaveValue(angle);
  }
}

test.describe('the user goes first', () => {
  test('LESSON-11.2: after a drag the lesson no longer turns the camera', async ({ page }) => {
    await openLessonAt(page, 28);
    await expectRotation(page, 24);
    await expectStays(page, await dragAway(page, 24));
  });

  for (const { name, angle, act } of [
    { name: 'Side', angle: '90', act: (page: Page) => buttonOf(page, 'Side').click() },
    { name: 'Rear', angle: '180', act: (page: Page) => buttonOf(page, 'Rear').click() },
    { name: 'Rotation', angle: '45', act: (page: Page) => setRange(rotationOf(page), 45) },
  ]) {
    test(`LESSON-11.2: after ${name} the lesson no longer turns the camera`, async ({ page }) => {
      await openLessonAt(page, 28);
      await openDrawer(page);
      await act(page);
      await expect(rotationValueOf(page)).toHaveValue(angle);
      await expectStays(page, angle);
    });
  }

  test('LESSON-11.2: Front before the turn, which moves nothing, ends the turning', async ({
    page,
  }) => {
    await openLessonAt(page, 10);
    await openDrawer(page);
    await buttonOf(page, 'Front').click();
    await stepTo(page, 28);
    await expect(rotationValueOf(page)).toHaveValue('0');
  });

  test('LESSON-11.2: Mirror does not end the turning', async ({ page }) => {
    await openLessonAt(page, 10);
    await openDrawer(page);
    await mirrorOf(page).click();
    await expect(mirrorOf(page)).toHaveAttribute('aria-pressed', 'false');
    await stepTo(page, 28);
    await expectRotation(page, 24);
    await expect(mirrorOf(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('LESSON-11.2: Follow me gives the follow-me view and turns the camera again', async ({
    page,
  }) => {
    await openLessonAt(page, 28);
    await openDrawer(page);
    await buttonOf(page, 'Side').click();
    await expect(rotationValueOf(page)).toHaveValue('90');
    await buttonOf(page, 'Follow me').click();
    await expect(rotationValueOf(page)).toHaveValue('0');
    await expect(mirrorOf(page)).toHaveAttribute('aria-pressed', 'true');
    await stepTo(page, 29.25);
    await expectRotation(page, 14, 'at 29.25 s');
  });
});

// ---------------------------------------------------------------------------
// LESSON-11.3: pause and exit
// ---------------------------------------------------------------------------

test.describe('pause and exit', () => {
  test('LESSON-11.3: the camera stands still while the lesson is paused', async ({ page }) => {
    await openLessonAt(page, 28);
    await buttonOf(page, 'Pause').click();
    await expectState(page, 'paused');
    await expectRotation(page, 24);
    const paused = await rotationValueOf(page).inputValue();
    await step(page, 8);
    await expect(rotationValueOf(page)).toHaveValue(paused);

    await buttonOf(page, 'Play').click();
    await stepTo(page, 29);
    await expectRotation(page, 28, 'at 29 s');
  });

  test('LESSON-11.3: Exit sets the camera to the front at once, and Play turns it again', async ({
    page,
  }) => {
    await openLessonAt(page, 28);
    await expectRotation(page, 24);
    await buttonOf(page, 'Exit').click();
    await expect(rotationValueOf(page)).toHaveValue('0');

    await buttonOf(page, 'Play').click();
    await stepTo(page, 28);
    await expectRotation(page, 24, 'at 28 s again');
  });

  test('LESSON-11.3: Exit from a paused turn sets the camera to the front', async ({ page }) => {
    await openLessonAt(page, 28);
    await expectRotation(page, 24);
    await buttonOf(page, 'Pause').click();
    await expectState(page, 'paused');
    await buttonOf(page, 'Exit').click();
    await expect(rotationValueOf(page)).toHaveValue('0');
  });

  test('LESSON-11.3: Exit leaves a camera the user moved', async ({ page }) => {
    await openLessonAt(page, 28);
    await openDrawer(page);
    await buttonOf(page, 'Side').click();
    await buttonOf(page, 'Exit').click();
    await expectState(page, 'ready');
    await expect(rotationValueOf(page)).toHaveValue('90');

    // A drag, with no frame between it and Exit.
    await reopenAt(page, 28);
    await expectRotation(page, 24);
    const dragged = await dragAway(page, 24);
    await buttonOf(page, 'Exit').click();
    await expectState(page, 'ready');
    await expect(rotationValueOf(page)).toHaveValue(dragged);
  });
});

// ---------------------------------------------------------------------------
// LESSON-11.4: reduced motion
// ---------------------------------------------------------------------------

test.describe('reduced motion', () => {
  test('LESSON-11.4: with reduced motion the lesson plays and the camera stays at the front', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openLesson(page);
    for (const t of [28, 41]) {
      await stepTo(page, t);
      await expect(rotationValueOf(page), `at ${t} s`).toHaveValue('0');
      await expectState(page, 'playing');
    }
  });

  test('LESSON-11.4: a change of the preference during the lesson counts', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openLessonAt(page, 28);
    await expectRotation(page, 24);
    const turned = await rotationValueOf(page).inputValue();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await step(page, 8);
    await expect(lessonOf(page)).toHaveAttribute('data-time', '30.00');
    await expect(rotationValueOf(page)).toHaveValue(turned);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await stepTo(page, 31.75);
    await expectRotation(page, 28, 'at 31.75 s');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await buttonOf(page, 'Exit').click();
    await expect(rotationValueOf(page)).toHaveValue('0');
  });
});

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

test.describe('evidence', () => {
  test.skip(process.env.SHIFU_EVIDENCE !== '1', 'Set SHIFU_EVIDENCE=1 to save the pictures');
  test.skip(({ browserName }) => browserName !== 'chromium', 'The pictures are of Chromium');

  for (const viewport of SIZES) {
    const size = `${viewport.width}x${viewport.height}`;
    test(`LESSON-9.4: pictures of the lesson page at ${size}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await openLessonAt(page, 28);
      await waitForFigure(page, 'dark');
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      // The config file is in app/; the change folder is beside app/.
      const folder = path.resolve(
        path.dirname(testInfo.config.configFile ?? ''),
        '../docs/changes/59-lesson-screen/evidence',
      );
      const picture = (panel: string) =>
        page.screenshot({
          path: path.join(folder, `lesson-screen-${size}-${panel}.png`),
          fullPage: true,
        });
      await picture('closed');
      await openDrawer(page);
      await expectPanel(page, true);
      await picture('open');
    });
  }
});
