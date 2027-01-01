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
 * With `SHIFU_EVIDENCE=1` the last tests save pictures of the page to their
 * change folder's `evidence/`, in Chromium; without it they are skipped.
 *
 * The SHELL-4.3 cases, the lesson page sideways (#57), are the cases a to u of
 * `docs/changes/57-lesson-sideways/test-design.md`.
 *
 * The caption cases (#65) open the lessons of the path instead, and read their
 * captions from the app, so that a new lesson is covered without a change here. So
 * do those of the Flows (#94), from `docs/changes/94-learn-and-flow/test-design.md`.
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
  figureBoundsOf,
  imageDiffOf,
  installClock,
  linkOf,
  openDrawer,
  rotationOf,
  setRange,
  shot,
  shotAsIs,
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
    test(`LESSON-9.3: at ${viewport.width} x ${viewport.height} the panel leaves the canvas its size and turning by hand`, async ({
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
      // On a phone held sideways it lies beside the canvas (SHELL-4.3, case l).
      if (viewport.width !== 844) {
        expect(Math.abs(panel.bottom - (closed.y + closed.height))).toBeLessThanOrEqual(1);
        expect(panel.height).toBeLessThanOrEqual(0.6 * closed.height + 1);
      }

      // Clear of the panel the canvas still turns the figure.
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
  // The same of phones of 800 x 360 and 568 x 320, held sideways.
  { width: 800, height: 280 },
  { width: 568, height: 240 },
  { width: 1440, height: 900 },
] as const;

/** Every caption of the lessons, spoken or not, each once. */
const captionsIn = (lessons: typeof SHIPPED_LESSONS): string[] => [
  ...new Set(
    lessons.flatMap(({ segments }) => segments.flatMap(({ cues }) => cues.map(({ text }) => text))),
  ),
];

/** Every caption of the path's lesson of this name. */
function captionsOf(name: string): string[] {
  const lesson = SHIPPED_LESSONS.find(({ title }) => title === name);
  if (!lesson) throw new Error(`"${name}" is in the path but not in SHIPPED_LESSONS`);
  return captionsIn([lesson]);
}

/**
 * The captions that do not fit between the progress bar and the buttons, or
 * between the edges of the block they are in, and by how much.
 */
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
      const { top, bottom, left, right } = range.getBoundingClientRect();
      const column = caption.closest('.lesson');
      if (!column) throw new Error('No .lesson');
      const sides = column.getBoundingClientRect();
      const above = top - edge('.progress').bottom;
      const below = edge('.controls').top - bottom;
      const room = Math.min(above, below, left - sides.left, sides.right - right);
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

  for (const viewport of CAPTION_SIZES) {
    const size = `${viewport.width} x ${viewport.height}`;
    test(`LESSON-9.4: the longest title and every caption of the Flows fit at ${size}`, async ({
      page,
    }) => {
      const texts = captionsIn(SHIPPED_LESSONS.filter(({ id }) => id.startsWith('flow-')));
      expect(texts).toHaveLength(15);
      await page.setViewportSize(viewport);
      await openLesson(page, '/flow/2');
      const heading = page.getByRole('heading', { level: 1 });
      await expect(heading).toHaveText("Flow: Part the wild horse's mane");
      const inside = await heading.evaluate((element) => {
        // The words, not the box, which they could stick out of.
        const range = document.createRange();
        range.selectNodeContents(element);
        const { left, top, right, bottom } = range.getBoundingClientRect();
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
      });
      expect(inside, `the title is inside the viewport at ${size}`).toBe(true);
      await expectNoScroll(page);
      expect(
        await misfits(page, texts),
        `captions of the Flows that do not fit at ${size}`,
      ).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------
// SHELL-4.3: the lesson page sideways
// ---------------------------------------------------------------------------

/** [left, top, width, height] in CSS px. */
type Box = [number, number, number, number];

/** A phone held sideways, and the width of the column beside the figure. */
const SIDEWAYS = [
  { width: 844, height: 390, column: 286.96 },
  { width: 568, height: 320, column: 256 },
] as const;

const CONTROL_NAMES = ['Pause', 'Back', 'Next', 'Exit', 'Mute', 'More'] as const;

const rightOf = ([left, , width]: Box): number => left + width;
const bottomOf = ([, top, , height]: Box): number => top + height;

/** The boxes of the lesson page, read in one call. */
const layoutOf = (page: Page) =>
  page.evaluate(() => {
    const boxOf = (element: Element | null): Box => {
      if (!element) throw new Error('A part of the lesson page is missing');
      const { left, top, width, height } = element.getBoundingClientRect();
      return [left, top, width, height];
    };
    const one = (selector: string) => boxOf(document.querySelector(selector));
    return {
      canvas: one('canvas'),
      progress: one('.lesson .progress'),
      caption: one('.lesson .caption'),
      controls: one('.lesson .controls'),
      column: one('.lesson'),
      buttons: [...document.querySelectorAll('.lesson .controls button')].map((button) => ({
        name: button.textContent?.trim() ?? '',
        box: boxOf(button),
      })),
    };
  });

/** Each number within its tolerance; a failure shows both boxes. */
function expectBox(actual: Box, expected: Box, what: string, tolerance: Box = [1, 1, 1, 1]): void {
  const snapped = actual.map((value, i) =>
    Math.abs(value - expected[i]) <= tolerance[i] ? expected[i] : value,
  );
  expect(snapped, `${what} [left, top, width, height]`).toEqual(expected);
}

/** Within 1 px. */
function expectNear(actual: number, expected: number, what: string): void {
  expect(Math.abs(actual - expected), `${what}: ${actual}, not ${expected}`).toBeLessThanOrEqual(1);
}

const overlap = (a: Box, b: Box): boolean =>
  Math.min(rightOf(a), rightOf(b)) - Math.max(a[0], b[0]) > 0.5 &&
  Math.min(bottomOf(a), bottomOf(b)) - Math.max(a[1], b[1]) > 0.5;

/** The figure on the left over the full height, the column of width `column` on the right. */
async function expectSideways(
  page: Page,
  { width, height, column }: { width: number; height: number; column: number },
): Promise<void> {
  const layout = await layoutOf(page);
  expectBox(layout.canvas, [0, 0, width - column, height], 'canvas');
  expectBox(layout.column, [width - column, 0, column, height], 'column');
}

/** The figure over the full width, and the buttons below it. */
async function expectStacked(page: Page, width: number): Promise<void> {
  const { canvas, controls } = await layoutOf(page);
  expectBox([canvas[0], canvas[1], canvas[2], 0], [0, 0, width, 0], 'canvas');
  expect(controls[1], 'top of the controls, below the canvas').toBeGreaterThanOrEqual(
    bottomOf(canvas) - 0.5,
  );
}

const pageControls = (page: Page): Locator[] => [
  linkOf(page, 'Home'),
  ...CONTROL_NAMES.map((name) => buttonOf(page, name)),
];

test.describe('sideways', () => {
  // The browser's text size, and pages on which the layout then exists: it needs 35rem.
  for (const [text, width, height] of [
    [16, 568, 320],
    [16, 568, 365],
    [16, 844, 390],
    [20, 740, 360],
    [20, 844, 390],
    [24, 844, 340],
    [24, 844, 390],
  ] as const) {
    // Issue #78: the figure as it stands at the start, between the title and the caption.
    test(`SHELL-4.3: at ${width} x ${height} with text of ${text} px the figure stands clear of the title and the caption with the panel open`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openLesson(page, '/lesson/1');
      await page.evaluate((px) => {
        document.documentElement.style.fontSize = `${px}px`;
      }, text);
      // The canvas gets its new size with a picture taken, and is drawn at the next step.
      await shotAsIs(page);
      await step(page);
      // This closes the panel, so it comes first.
      await waitForFigure(page, 'dark');
      await openDrawer(page);
      await expectPanel(page, true);
      await step(page);

      const texts = LESSON_PATH.flatMap(({ name, address }) =>
        address === null ? [] : captionsOf(name),
      );
      const longest = texts.reduce((a, b) => (b.length > a.length ? b : a));
      const { title, caption } = await captionOf(page).evaluate((el, text) => {
        el.textContent = text;
        const heading = document.querySelector('.stage-title');
        if (!heading) throw new Error('No title');
        const { top } = el.getBoundingClientRect();
        // Transparent, so that they hide nothing of the figure; `hidden` would take the role.
        (el as HTMLElement).style.opacity = '0';
        (heading as HTMLElement).style.opacity = '0';
        return { title: heading.getBoundingClientRect().bottom, caption: top };
      }, longest);
      const bounds = await figureBoundsOf(page, await shotAsIs(page));
      if (bounds === null) throw new Error('No figure on the canvas');
      const scale = height / bounds.imageHeight;
      expect(bounds.top * scale, 'the head, below the title').toBeGreaterThan(title);
      expect(bounds.bottom * scale, 'the feet, above the caption').toBeLessThan(caption);
    });
  }

  for (const viewport of SIDEWAYS) {
    const { width, height, column } = viewport;
    const size = `${width} x ${height}`;

    test(`SHELL-4.3: at ${size} the progress bar, the caption and the buttons stand beside the figure`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openLesson(page, '/lesson/1');

      // Cases a and b.
      await expectSideways(page, viewport);
      const layout = await layoutOf(page);
      if (width === 844) expect(layout.canvas[2], 'canvas width').toBeGreaterThanOrEqual(506.4);

      // Case c.
      const { canvas, progress, caption, controls, buttons } = layout;
      for (const [name, box] of Object.entries({ progress, caption, controls })) {
        expect(box[0], `left of ${name}`).toBeGreaterThanOrEqual(width - column - 1);
        expect(rightOf(box), `right of ${name}`).toBeLessThanOrEqual(width + 1);
        expect(box[1], `top of ${name}`).toBeGreaterThanOrEqual(-1);
        expect(bottomOf(box), `bottom of ${name}`).toBeLessThanOrEqual(height + 1);
      }
      expect(bottomOf(progress), 'progress above the caption').toBeLessThanOrEqual(
        caption[1] + 0.5,
      );
      expect(bottomOf(caption), 'caption above the controls').toBeLessThanOrEqual(
        controls[1] + 0.5,
      );
      expect(buttons.map(({ name }) => name)).toEqual([...CONTROL_NAMES]);
      const parts = [
        { name: 'progress', box: progress },
        { name: 'caption', box: caption },
      ];
      parts.push(...buttons);
      for (const [i, a] of parts.entries()) {
        expect(overlap(a.box, canvas), `${a.name} overlaps the canvas`).toBe(false);
        for (const b of parts.slice(i + 1)) {
          expect(overlap(a.box, b.box), `${a.name} overlaps ${b.name}`).toBe(false);
        }
      }
      expect(bottomOf(controls), 'bottom of the controls').toBeGreaterThanOrEqual(height - 16);

      // Case d: two rows of three.
      const [pause, back, next, exit, mute, more] = buttons.map(({ box }) => box);
      for (const [i, button] of buttons.entries()) {
        expectNear(button.box[2], pause[2], `width of ${button.name}`);
        expectNear(button.box[1], i < 3 ? pause[1] : exit[1], `top of ${button.name}`);
      }
      expect(exit[1], 'the second row is lower').toBeGreaterThanOrEqual(bottomOf(pause) - 0.5);
      expectNear(exit[0], pause[0], 'left of Exit');
      expectNear(mute[0], back[0], 'left of Mute');
      expectNear(more[0], next[0], 'left of More');
    });

    test(`SHELL-4.3: at ${size} nothing scrolls, and the panel opens beside the figure`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openLesson(page, '/lesson/1');

      // Case i.
      await expectNoScroll(page);
      await expectReachable(pageControls(page));
      const closed = await canvasSize(page);

      // Case k.
      await openDrawer(page);
      await expectPanel(page, true);
      expect(await canvasSize(page), 'canvas with the panel open').toEqual(closed);

      // Case l.
      const [left, top, panelWidth, panelHeight] = await panelOf(page).evaluate((panel): Box => {
        const box = panel.getBoundingClientRect();
        return [box.left, box.top, box.width, box.height];
      });
      const { progress, controls } = await layoutOf(page);
      expectNear(left, width - column, 'left of the panel, at the column');
      expectNear(left + panelWidth, width, 'right of the panel');
      expect(left, 'the panel leaves the canvas free').toBeGreaterThanOrEqual(
        closed.x + closed.width - 0.5,
      );
      expect(top, 'top of the panel').toBeGreaterThanOrEqual(-1);
      expect(top, 'the panel covers the progress bar').toBeLessThanOrEqual(progress[1]);
      expect(top + panelHeight, 'but no button').toBeLessThanOrEqual(controls[1] + 0.5);

      // Case j.
      await expectNoScroll(page);
      await expectReachable([
        ...pageControls(page),
        ...PANEL_CONTROLS.map((name) => panelControl(page, name)),
      ]);
      await expectNoScroll(page);

      await closeDrawer(page);
      await expectPanel(page, false);
      expect(await canvasSize(page), 'canvas with the panel closed again').toEqual(closed);
    });

    // Case v, also with the browser's text larger.
    for (const text of [16, 20, 24]) {
      test(`SHELL-4.3: at ${size} with text of ${text} px the caption stays in view with the panel open`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await openLessonAt(page, 1);
        await page.evaluate((px) => {
          document.documentElement.style.fontSize = `${px}px`;
        }, text);
        const closed = await layoutOf(page);
        await openDrawer(page);
        await expectPanel(page, true);

        await expect(captionOf(page)).toBeVisible();
        await expect(captionOf(page)).not.toHaveText('');
        const { canvas, caption, controls } = await layoutOf(page);
        expect(canvas, 'canvas').toEqual(closed.canvas);
        expect(controls, 'controls').toEqual(closed.controls);
        expectNear(rightOf(caption), rightOf(canvas), 'right of the caption');
        expectNear(bottomOf(caption), height, 'bottom of the caption');
        expect(caption[1], 'top of the caption, below the head').toBeGreaterThan(height / 3);
        const panelBottom = await panelOf(page).evaluate((el) => el.getBoundingClientRect().bottom);
        expect(panelBottom, 'the panel covers no button').toBeLessThanOrEqual(controls[1] + 0.5);

        await closeDrawer(page);
        await expectPanel(page, false);
        expect((await layoutOf(page)).caption, 'closed again').toEqual(closed.caption);
      });
    }

    test(`SHELL-4.3: at ${size} without audio the last place of the second row is empty`, async ({
      page,
    }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'Audio', { configurable: true, value: undefined });
      });
      await page.setViewportSize({ width, height });
      await openLesson(page, '/lesson/1');

      // Case e.
      await expectSideways(page, viewport);
      const { buttons } = await layoutOf(page);
      expect(buttons.map(({ name }) => name)).toEqual(['Pause', 'Back', 'Next', 'Exit', 'More']);
      const [pause, back, , exit, more] = buttons.map(({ box }) => box);
      for (const button of buttons) expectNear(button.box[2], pause[2], `width of ${button.name}`);
      expect(exit[1], 'the second row is lower').toBeGreaterThanOrEqual(bottomOf(pause) - 0.5);
      expectNear(more[1], exit[1], 'top of More');
      expectNear(exit[0], pause[0], 'left of Exit');
      expectNear(more[0], back[0], 'left of More');
    });

    for (const { number, name, address } of LESSON_PATH) {
      if (address === null) continue;
      test(`SHELL-4.3: at ${size} every caption of lesson ${number} fits the column and moves nothing`, async ({
        page,
      }) => {
        const texts = captionsOf(name);
        expect(texts.length).toBeGreaterThan(0);
        await page.setViewportSize({ width, height });
        await openLesson(page, address);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
        await expectSideways(page, viewport);
        const before = await layoutOf(page);

        // Case f.
        expect(
          await misfits(page, texts),
          `captions of lesson ${number} that do not fit at ${size}`,
        ).toEqual([]);

        // Case g.
        const after = await layoutOf(page);
        expect(after.canvas, 'canvas').toEqual(before.canvas);
        expect(after.progress, 'progress').toEqual(before.progress);
        expect(after.controls, 'controls').toEqual(before.controls);
        expect(after.buttons, 'buttons').toEqual(before.buttons);

        // Case h: the longest caption stands in the middle of the room left to it.
        const longest = texts.reduce((a, b) => (b.length > a.length ? b : a));
        const textBox = await captionOf(page).evaluate((caption, text) => {
          caption.textContent = text;
          const range = document.createRange();
          range.selectNodeContents(caption);
          const { top, bottom } = range.getBoundingClientRect();
          return { top, bottom };
        }, longest);
        const above = textBox.top - bottomOf(after.progress);
        const below = after.controls[1] - textBox.bottom;
        expect(
          Math.abs(above - below),
          `room above the text ${above} px, below it ${below} px`,
        ).toBeLessThanOrEqual(12);
      });
    }

    test(`SHELL-4.3: at ${size} the canvas and the buttons stay while the cues change`, async ({
      page,
    }) => {
      // Case m.
      await page.setViewportSize({ width, height });
      await openLessonAt(page, 1);
      await expectSideways(page, viewport);
      await expect(captionOf(page)).not.toHaveText('');
      const boxes = async () => ({
        canvas: await canvasSize(page),
        buttons: (await layoutOf(page)).buttons.map(({ box }) => box),
      });
      const withCue = await boxes();
      expect(withCue.buttons).toHaveLength(6);
      await stepTo(page, 3.5);
      await expect(captionOf(page)).toHaveText('');
      expect(await boxes(), 'without a cue').toEqual(withCue);
      await nextToEnd(page, 4);
      await expect(labelOf(page)).toHaveText('Completed');
      await expect(buttonOf(page, 'Play')).toBeVisible();
      expect(await boxes(), 'completed').toEqual(withCue);
    });
  }

  // Cases n to r: where the layout applies. `column` is null where it does not.
  for (const { width, height, column, why } of [
    { width: 844, height: 480, column: 286.96, why: '30rem high' },
    { width: 844, height: 481, column: null, why: 'higher than 30rem' },
    { width: 560, height: 320, column: 256, why: '35rem wide' },
    { width: 559, height: 320, column: null, why: 'narrower than 35rem' },
    { width: 1200, height: 480, column: 320, why: 'the widest column' },
  ]) {
    const layout = column === null ? 'stacked' : 'sideways';
    test(`SHELL-4.3: at ${width} x ${height}, ${why}, the page is ${layout}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openLesson(page, '/lesson/1');
      if (column === null) await expectStacked(page, width);
      else await expectSideways(page, { width, height, column });
    });
  }

  test('SHELL-4.3: turning the phone changes the layout and turning it back restores it', async ({
    page,
  }) => {
    // Case s.
    await page.setViewportSize({ width: 390, height: 844 });
    await openLesson(page, '/lesson/1');
    await expectStacked(page, 390);
    await page.setViewportSize({ width: 844, height: 390 });
    await step(page);
    await expectSideways(page, SIDEWAYS[0]);
    await page.setViewportSize({ width: 390, height: 844 });
    await step(page);
    await expectStacked(page, 390);
  });

  // Case t: the sizes measured before the change.
  const BEFORE: { width: number; height: number; boxes: Record<string, Box> }[] = [
    {
      width: 390,
      height: 844,
      boxes: {
        canvas: [0, 0, 390, 599],
        progress: [16, 607, 358, 27],
        caption: [16, 638, 358, 88],
        controls: [16, 734, 358, 98],
      },
    },
    {
      width: 1440,
      height: 900,
      boxes: {
        canvas: [0, 0, 1440, 736],
        progress: [400, 744, 640, 27],
        caption: [16, 775, 1408, 60],
        controls: [16, 843, 1408, 45],
      },
    },
  ];
  for (const { width, height, boxes } of BEFORE) {
    test(`SHELL-4.3: at ${width} x ${height} the sizes are those from before`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openLesson(page, '/lesson/1');
      const layout = await layoutOf(page);
      const { canvas, progress, caption, controls } = layout;
      for (const [name, box] of Object.entries({ canvas, progress, caption, controls })) {
        // CI has other fonts: more room on every top and height.
        expectBox(box, boxes[name], name, [1, 8, 1, 8]);
      }
      expectBox([canvas[0], canvas[1], canvas[2], 0], [0, 0, width, 0], 'canvas', [0, 0, 0, 0]);
      expect(progress[1], 'progress below the canvas').toBeGreaterThanOrEqual(
        bottomOf(canvas) - 0.5,
      );
      expect(caption[1], 'caption below the progress').toBeGreaterThanOrEqual(
        bottomOf(progress) - 0.5,
      );
      expect(controls[1], 'controls below the caption').toBeGreaterThanOrEqual(
        bottomOf(caption) - 0.5,
      );
    });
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

  test('SHELL-4.3: pictures of the lesson page sideways', async ({ page }, testInfo) => {
    // The config file is in app/; the change folder is beside app/.
    const folder = path.resolve(
      path.dirname(testInfo.config.configFile ?? ''),
      '../docs/changes/57-lesson-sideways/evidence',
    );
    const picture = (name: string) =>
      page.screenshot({
        path: path.join(folder, `lesson-sideways-${name}.png`),
        fullPage: true,
      });
    const drawn = async () => {
      await waitForFigure(page, 'dark');
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
    };

    await page.setViewportSize({ width: 844, height: 390 });
    await openLesson(page, '/lesson/1');
    await drawn();
    await picture('844x390-closed');
    await openDrawer(page);
    await expectPanel(page, true);
    await picture('844x390-open');

    await page.setViewportSize({ width: 568, height: 320 });
    await page.reload();
    await firstFrame(page);
    await drawn();
    await picture('568x320-closed');
  });
});
