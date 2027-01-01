/**
 * Helpers for the e2e tests: the page contract, the Movement screen's bar and
 * drawer, the controlled clock, and the measures on screenshots. After "The
 * screens" and "Shared conventions" in
 * `docs/changes/17-app-shell/test-design.md`, and the measures of
 * `docs/changes/5-stick-plus-figure/test-design.md`.
 *
 * `openDrawer` and `closeDrawer` also serve the panel behind More on the lesson
 * page.
 *
 * `openApp` opens the Movement screen at `/#/movement/1` in a theme, dark unless
 * told otherwise. The sample session at `/#/session` has its own helpers in
 * `lesson.spec.ts`.
 *
 * Screenshots are element screenshots of the canvas (`preserveDrawingBuffer`
 * is off, so the canvas is never read back). They are decoded and measured
 * inside the page, so no PNG library is needed: each measure below is a
 * self-contained function whose source is sent to the page and rebuilt there.
 * The palette is written here as literals, not imported from the app, so a
 * wrong colour in the app fails the tests.
 */

import { expect, type Locator, type Page } from '@playwright/test';

// ---------------------------------------------------------------------------
// The page contract
// ---------------------------------------------------------------------------

export const CANVAS_LABEL = 'Stick+ figure performing Wuji to Qi Shi';
export const VIEWPORT = { width: 1280, height: 720 } as const;

/**
 * The figure's canvas on any screen: its label ends in the name of the movement
 * shown. `CANVAS_LABEL` is the whole label of movement 1.
 */
export const canvasOf = (page: Page): Locator =>
  page.getByRole('img', { name: /^Stick\+ figure performing / });
export const timelineOf = (page: Page): Locator =>
  page.getByRole('slider', { name: 'Timeline', exact: true });
export const rotationOf = (page: Page): Locator =>
  page.getByRole('slider', { name: 'Rotation', exact: true });
export const speedOf = (page: Page): Locator =>
  page.getByRole('combobox', { name: 'Speed', exact: true });
export const buttonOf = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });
export const linkOf = (page: Page, name: string): Locator =>
  page.getByRole('link', { name, exact: true });
/** The time readout; an attribute of it can be read while the drawer is closed. */
export const outputOf = (page: Page): Locator => page.locator('output');
export const stageOf = (page: Page): Locator => page.locator('.stage');
export const barOf = (page: Page): Locator =>
  page.getByRole('group', { name: 'Playback controls', exact: true });
/** By its id, not its role: closed, the drawer has none. */
export const drawerOf = (page: Page): Locator => page.locator('#more-drawer');

export type ThemeName = 'light' | 'dark';
export const THEMES: readonly ThemeName[] = ['light', 'dark'];

/**
 * Sets a range input's value through the prototype's native setter and fires
 * bubbling `input` and `change` events, so React's value tracking sees it.
 */
export async function setRange(slider: Locator, value: number): Promise<void> {
  await slider.evaluate((element, v) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('No native value setter');
    setter.call(input, String(v));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

/** The playback time from the readout's `data-time`, in seconds. */
export async function readTime(page: Page): Promise<number> {
  return Number(await outputOf(page).getAttribute('data-time'));
}

/** Two nested animation frames, so a requested frame has been drawn and presented. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

// ---------------------------------------------------------------------------
// The bar and the drawer
// ---------------------------------------------------------------------------

/** The centre of an element, in viewport coordinates. */
export async function centreOf(target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox();
  if (!box) throw new Error('The element has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Clicks a button of the bar, which may have faded: a move of the mouse over the
 * canvas brings it back first. Two points, so one of them is always a move.
 */
export async function clickBar(page: Page, name: string): Promise<void> {
  const { x, y } = await centreOf(canvasOf(page));
  await page.mouse.move(x - 20, y);
  await page.mouse.move(x + 20, y);
  await expect(barOf(page)).toHaveAttribute('data-faded', 'false');
  await buttonOf(page, name).click();
}

async function toggleDrawer(page: Page, open: boolean): Promise<void> {
  // In one call: while the movement plays, each call to the page waits for a frame.
  const state = () =>
    page.evaluate(() => {
      const drawer = document.querySelector('#more-drawer, #lesson-more');
      return drawer
        ? {
            id: drawer.id,
            open: drawer.getAttribute('data-open'),
            visibility: getComputedStyle(drawer).visibility,
            animations: drawer.getAnimations().length,
          }
        : null;
    });
  const before = await state();
  // Home has neither.
  if (before === null) return;
  if (before.open !== String(open)) {
    // The lesson page's row of buttons does not fade.
    if (before.id === 'more-drawer') await clickBar(page, 'More');
    else await buttonOf(page, 'More').click();
  }
  // Its transition is over.
  const visibility = open ? 'visible' : 'hidden';
  await expect.poll(state).toMatchObject({ open: String(open), visibility, animations: 0 });
}

/**
 * Opens the drawer, or the lesson page's panel, with the mouse, unless it is open,
 * and waits until it stands still.
 */
export const openDrawer = (page: Page): Promise<void> => toggleDrawer(page, true);
/** Closes the drawer or the panel with the mouse, unless it is closed, and waits until it has gone. */
export const closeDrawer = (page: Page): Promise<void> => toggleDrawer(page, false);

/** Sets the Timeline to `t` seconds, in the drawer. */
export async function scrub(page: Page, t: number): Promise<void> {
  await openDrawer(page);
  await setRange(timelineOf(page), t);
}

/** Sets the Rotation slider to `deg` degrees, in the drawer. */
export async function rotate(page: Page, deg: number): Promise<void> {
  await openDrawer(page);
  await setRange(rotationOf(page), deg);
}

/** Presses Front, Side or Rear, in the drawer. */
export async function preset(page: Page, name: string): Promise<void> {
  await openDrawer(page);
  await buttonOf(page, name).click();
}

/** Chooses a speed, in the drawer. */
export async function setSpeed(page: Page, speed: string): Promise<void> {
  await openDrawer(page);
  await speedOf(page).selectOption(speed);
}

/**
 * Pauses (if playing), scrubs the Timeline to `t` and waits until that frame is
 * drawn. Leaves the drawer open. Not for the controlled clock, where `settle` hangs.
 */
export async function pauseAt(page: Page, t: number): Promise<void> {
  if ((await buttonOf(page, 'Pause').count()) > 0) {
    await clickBar(page, 'Pause');
  }
  await scrub(page, t);
  await expect(outputOf(page)).toHaveAttribute('data-time', t.toFixed(2));
  await expect(buttonOf(page, 'Play')).toBeVisible();
  await settle(page);
}

/** A PNG of the canvas element, in device pixels, with whatever lies over it. */
export async function shotAsIs(page: Page): Promise<Buffer> {
  return canvasOf(page).screenshot({ animations: 'disabled' });
}

/** A PNG of the canvas element, in device pixels. Closes the drawer, and leaves it closed. */
export async function shot(page: Page): Promise<Buffer> {
  await closeDrawer(page);
  return shotAsIs(page);
}

// ---------------------------------------------------------------------------
// The controlled clock
// ---------------------------------------------------------------------------

/**
 * Puts the page on a clock that stands still unless a test moves it, one second
 * after `now`. Call it before `goto`. It rules timers, animation frames, the date
 * and `performance.now`, not CSS transitions.
 */
export async function installClock(page: Page, now = 0): Promise<void> {
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
}

/**
 * Moves the controlled clock by `ms`, then gives React time to render. Each due
 * callback runs once, so the movement gets one frame, of at most 250 ms.
 */
export async function advance(page: Page, ms: number): Promise<void> {
  await page.clock.fastForward(ms);
  await page.waitForTimeout(50);
}

// ---------------------------------------------------------------------------
// The lesson page on the controlled clock
// ---------------------------------------------------------------------------

/** One step of the controlled clock: the most time one frame of the view takes. */
export const STEP_MS = 250;

export const lessonOf = (page: Page): Locator => page.locator('.lesson');

/** One frame of `STEP_MS` per step. */
export async function stepFrames(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(STEP_MS);
}

/** Waits for a lesson, which plays at once, and draws its first frame, of 0 ms. */
export async function drawFirstFrame(page: Page): Promise<void> {
  await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
  await expect(canvasOf(page)).toBeVisible();
  await stepFrames(page);
  await expect(lessonOf(page)).toHaveAttribute('data-time', '0.00');
}

/** Lesson `number` on the controlled clock, paused before the page loads, at 0 s. */
export async function openLessonOnClock(page: Page, number: number): Promise<void> {
  await installClock(page);
  await page.goto(`/#/lesson/${number}`);
  await drawFirstFrame(page);
}

/** Presses Next `times` times. */
export async function pressNext(page: Page, times: number): Promise<void> {
  for (let i = 0; i < times; i++) await buttonOf(page, 'Next').click();
}

// ---------------------------------------------------------------------------
// Home and the stored progress
// ---------------------------------------------------------------------------

/** The moment of the tests of progress, in the time zone Europe/Amsterdam. */
export const NOW = Date.parse('2028-03-01T12:00:00+01:00');
/** The day of `NOW`. */
export const TODAY = '2028-03-01';

export const PROGRESS_KEY = 'shifu.progress';

export interface Progress {
  readonly version: 1;
  readonly completed: Record<string, string>;
  readonly secondsByDay: Record<string, number>;
}

export const progressOf = (
  completed: Record<string, string>,
  secondsByDay: Record<string, number>,
): Progress => ({ version: 1, completed, secondsByDay });

/** Sets the stored text before the first load only, so that a reload keeps what the app wrote. */
export async function seed(page: Page, progress: Progress | string): Promise<void> {
  const text = typeof progress === 'string' ? progress : JSON.stringify(progress);
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, value);
    },
    [PROGRESS_KEY, text] as const,
  );
}

export const storedText = (page: Page): Promise<string | null> =>
  page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY);

export async function stored(page: Page): Promise<Progress | null> {
  const text = await storedText(page);
  return text === null ? null : (JSON.parse(text) as Progress);
}

export async function expectStored(page: Page, progress: Progress): Promise<void> {
  await expect.poll(() => stored(page)).toEqual(progress);
}

/** The 24 lessons of the path. */
export const itemsOf = (page: Page): Locator => page.locator('main ol > li');
export const textOf = (page: Page, text: string): Locator => page.getByText(text, { exact: true });

export async function openHome(page: Page): Promise<void> {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
}

/** The Home link of the Movement screen and the lesson page. */
export async function goHome(page: Page): Promise<void> {
  await linkOf(page, 'Home').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
}

/** The page is not wider than the window. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

/** The control of Home can be pressed at its centre, and is at least 44 by 44. */
export async function expectReachable(control: Locator): Promise<void> {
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
// Pixel classes
// ---------------------------------------------------------------------------

export const CLASS_NAMES = ['background', 'grid', 'segment', 'joint', 'other'] as const;
export type PixelClass = (typeof CLASS_NAMES)[number];

type Rgb = readonly [number, number, number];
type Range = readonly [number, number];

/** How one theme's pixels are told apart. */
interface ClassRules {
  /** Each channel within the tolerance of the colour. */
  readonly background: { readonly rgb: Rgb; readonly tolerance: number };
  readonly grid: { readonly rgb: Rgb; readonly tolerance: number };
  /** Hue in degrees, saturation and value (HSV), bounds included. */
  readonly segment: { readonly h: Range; readonly s: Range; readonly v: Range };
  readonly joint: { readonly h: Range; readonly s: Range; readonly v: Range };
}

/**
 * "Pixel classes per theme" of the test design. Segments and joints go by hue
 * and saturation, since shading hardly changes those.
 */
const CLASS_RULES: Readonly<Record<ThemeName, ClassRules>> = {
  light: {
    background: { rgb: [246, 242, 233], tolerance: 4 },
    grid: { rgb: [213, 207, 194], tolerance: 8 },
    segment: { h: [175, 195], s: [0.44, 1], v: [0.1, 0.36] },
    joint: { h: [155, 178], s: [0.24, 0.44], v: [0.25, 0.68] },
  },
  dark: {
    background: { rgb: [20, 24, 31], tolerance: 4 },
    grid: { rgb: [52, 59, 70], tolerance: 8 },
    segment: { h: [160, 195], s: [0.55, 1], v: [0.25, 1] },
    joint: { h: [150, 185], s: [0.12, 0.4], v: [0.42, 1] },
  },
};

/**
 * The class of one RGB pixel, as an index into `CLASS_NAMES`; first match
 * wins. Self-contained: it runs in the page.
 */
function classify(rules: ClassRules, r: number, g: number, b: number): number {
  const near = ({ rgb, tolerance }: ClassRules['grid']) =>
    Math.abs(r - rgb[0]) <= tolerance &&
    Math.abs(g - rgb[1]) <= tolerance &&
    Math.abs(b - rgb[2]) <= tolerance;
  if (near(rules.background)) return 0;
  if (near(rules.grid)) return 1;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === 0 || max === min) return 4;
  const d = max - min;
  const v = max / 255;
  const s = d / max;
  let h: number;
  if (max === r) h = 60 * ((g - b) / d);
  else if (max === g) h = 60 * ((b - r) / d + 2);
  else h = 60 * ((r - g) / d + 4);
  if (h < 0) h += 360;
  const inside = (x: number, range: Range) => x >= range[0] && x <= range[1];
  const matches = (c: ClassRules['segment']) => inside(h, c.h) && inside(s, c.s) && inside(v, c.v);
  if (matches(rules.segment)) return 2;
  if (matches(rules.joint)) return 3;
  return 4;
}

/** The class of one RGB pixel in a theme, as an index into `CLASS_NAMES`. */
export function classifyRgb(r: number, g: number, b: number, theme: ThemeName = 'dark'): number {
  return classify(CLASS_RULES[theme], r, g, b);
}

export function classifyName(
  r: number,
  g: number,
  b: number,
  theme: ThemeName = 'dark',
): PixelClass {
  return CLASS_NAMES[classifyRgb(r, g, b, theme)];
}

/**
 * Minimum class counts as fractions of the screenshot's pixel count A. The
 * test design set them for a figure about 400 CSS px tall; the values
 * measured on the first correct render (1280 by 720, Front, time 0) are
 * noted beside each. None was lowered.
 */
export const MIN_FRACTION = {
  background: 0.4, // measured 0.943
  segment: 0.002, // measured 0.0162 (0.0098 from the side)
  joint: 0.0005, // measured 0.0045 (0.0020 from the side)
  grid: 0.0005, // measured 0.0063
} as const;

// ---------------------------------------------------------------------------
// Measures (self-contained; they run in the page)
// ---------------------------------------------------------------------------

/** A decoded image and its pixel classes. */
interface Img {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
  readonly cls: Uint8Array;
}

/** The measures, rebuilt in the page; each gets this object as `lib`. */
interface Lib {
  /** The rules of the theme the images are in. */
  rules: ClassRules;
  classify: typeof classify;
  classCounts: typeof classCounts;
  figureBounds: typeof figureBounds;
  imageDiff: typeof imageDiff;
  shankWidth: typeof shankWidth;
  cues: typeof cues;
}

export interface ClassCounts {
  readonly background: number;
  readonly grid: number;
  readonly segment: number;
  readonly joint: number;
  readonly other: number;
  /** The pixel count A. */
  readonly total: number;
  readonly width: number;
  readonly height: number;
  /** The classes of the pixels 2 px in from the four corners. */
  readonly corners: readonly number[];
}

function classCounts(_lib: Lib, img: Img): ClassCounts {
  const n = [0, 0, 0, 0, 0];
  for (let i = 0; i < img.cls.length; i++) n[img.cls[i]]++;
  const at = (x: number, y: number) => img.cls[y * img.width + x];
  const w = img.width;
  const h = img.height;
  return {
    background: n[0],
    grid: n[1],
    segment: n[2],
    joint: n[3],
    other: n[4],
    total: w * h,
    width: w,
    height: h,
    corners: [at(2, 2), at(w - 3, 2), at(2, h - 3), at(w - 3, h - 3)],
  };
}

export interface Bounds {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
  readonly centerX: number;
  readonly imageWidth: number;
  readonly imageHeight: number;
}

/** The box of the segment and joint pixels, over rows and columns holding at least 3 of them. */
function figureBounds(_lib: Lib, img: Img): Bounds | null {
  const rows = new Array<number>(img.height).fill(0);
  const cols = new Array<number>(img.width).fill(0);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const c = img.cls[y * img.width + x];
      if (c === 2 || c === 3) {
        rows[y]++;
        cols[x]++;
      }
    }
  }
  const top = rows.findIndex((v) => v >= 3);
  const left = cols.findIndex((v) => v >= 3);
  if (top < 0 || left < 0) return null;
  let bottom = rows.length - 1;
  while (rows[bottom] < 3) bottom--;
  let right = cols.length - 1;
  while (cols[right] < 3) right--;
  return {
    left,
    right,
    top,
    bottom,
    width: right - left + 1,
    height: bottom - top + 1,
    centerX: (left + right) / 2,
    imageWidth: img.width,
    imageHeight: img.height,
  };
}

/** The number of pixels whose largest channel difference is above `tol`. */
function imageDiff(_lib: Lib, a: Img, b: Img, tol: number): number {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(`imageDiff: sizes differ, ${a.width}x${a.height} and ${b.width}x${b.height}`);
  }
  let count = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
    );
    if (d > tol) count++;
  }
  return count;
}

export interface ShankWidth {
  /** The shank width in CSS px (the median row width divided by `dsf`). */
  readonly widthCss: number;
  /** The band rows that held exactly two runs. */
  readonly rows: number;
}

/**
 * The shank width in CSS px: in the band of rows 12 % to 20 % of the figure's
 * height above its bottom, the rows with exactly two runs of at least 3
 * segment pixels; a run's width is its length plus the coverage of its two
 * edge neighbours; the row's width is the mean of its two runs; the median
 * over the rows, divided by `dsf`.
 */
function shankWidth(lib: Lib, img: Img, dsf: number): ShankWidth {
  const box = lib.figureBounds(lib, img);
  if (box === null) throw new Error('shankWidth: no figure');
  const h = box.height;
  const from = box.bottom - Math.round(0.2 * h);
  const to = box.bottom - Math.round(0.12 * h);
  const bg = lib.rules.background.rgb;
  const px = (x: number, y: number) => {
    const i = (y * img.width + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const dist = (p: readonly number[], q: readonly number[]) =>
    Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const coverage = (x: number, y: number, coreX: number) => {
    if (x < 0 || x >= img.width) return 0;
    const core = dist(px(coreX, y), bg);
    if (core === 0) return 0;
    return Math.min(1, Math.max(0, dist(px(x, y), bg) / core));
  };
  const widths: number[] = [];
  for (let y = from; y <= to; y++) {
    const runs: number[] = [];
    let x = 0;
    while (x < img.width) {
      if (img.cls[y * img.width + x] !== 2) {
        x++;
        continue;
      }
      const start = x;
      while (x < img.width && img.cls[y * img.width + x] === 2) x++;
      const end = x - 1;
      const length = end - start + 1;
      if (length >= 3) {
        runs.push(length + coverage(start - 1, y, start) + coverage(end + 1, y, end));
      }
    }
    if (runs.length === 2) widths.push((runs[0] + runs[1]) / 2);
  }
  if (widths.length < 5) {
    throw new Error(`shankWidth: only ${widths.length} band rows hold exactly two runs`);
  }
  widths.sort((p, q) => p - q);
  const mid = Math.floor(widths.length / 2);
  const median = widths.length % 2 ? widths[mid] : (widths[mid - 1] + widths[mid]) / 2;
  return { widthCss: median / dsf, rows: widths.length };
}

export interface Cues {
  readonly bounds: Bounds;
  /** Joint-class pixels in the head region (rows `top` to `top + round(0.12 h)`). */
  readonly headJoint: number;
  /** The centroid x of those pixels (NaN when there are none). */
  readonly headJointCentroidX: number;
  /** The centre x of the figure pixels' box in the head region. */
  readonly headCenterX: number;
  /** The centroid x of the figure pixels in the rows 45 % to 65 % of the height. */
  readonly axisX: number;
  /** The leftmost and rightmost figure pixel in the bottom 6 % of the rows. */
  readonly footMinX: number;
  readonly footMaxX: number;
}

/** The direction cues of FIGURE-2.2: the face marker in the head region and the feet. */
function cues(lib: Lib, img: Img): Cues {
  const box = lib.figureBounds(lib, img);
  if (box === null) throw new Error('cues: no figure');
  const h = box.height;
  const isFigure = (c: number) => c === 2 || c === 3;
  let headJoint = 0;
  let headJointSumX = 0;
  let headMin = Number.POSITIVE_INFINITY;
  let headMax = Number.NEGATIVE_INFINITY;
  for (let y = box.top; y <= box.top + Math.round(0.12 * h); y++) {
    for (let x = 0; x < img.width; x++) {
      const c = img.cls[y * img.width + x];
      if (c === 3) {
        headJoint++;
        headJointSumX += x;
      }
      if (isFigure(c)) {
        headMin = Math.min(headMin, x);
        headMax = Math.max(headMax, x);
      }
    }
  }
  let axisSum = 0;
  let axisCount = 0;
  for (let y = box.top + Math.round(0.45 * h); y <= box.top + Math.round(0.65 * h); y++) {
    for (let x = 0; x < img.width; x++) {
      if (isFigure(img.cls[y * img.width + x])) {
        axisSum += x;
        axisCount++;
      }
    }
  }
  let footMinX = Number.POSITIVE_INFINITY;
  let footMaxX = Number.NEGATIVE_INFINITY;
  for (let y = box.bottom - Math.round(0.06 * h) + 1; y <= box.bottom; y++) {
    for (let x = 0; x < img.width; x++) {
      if (isFigure(img.cls[y * img.width + x])) {
        footMinX = Math.min(footMinX, x);
        footMaxX = Math.max(footMaxX, x);
      }
    }
  }
  return {
    bounds: box,
    headJoint,
    headJointCentroidX: headJoint ? headJointSumX / headJoint : Number.NaN,
    headCenterX: (headMin + headMax) / 2,
    axisX: axisSum / axisCount,
    footMinX,
    footMaxX,
  };
}

const MEASURES = { classify, classCounts, figureBounds, imageDiff, shankWidth, cues };
const MEASURE_SOURCES = Object.fromEntries(
  Object.entries(MEASURES).map(([name, fn]) => [name, fn.toString()]),
);

/**
 * Decodes the PNGs in the page, classes their pixels by the theme's rules and
 * calls the measure `name` with `(lib, ...images, ...args)`.
 */
async function measure<T>(
  page: Page,
  name: keyof typeof MEASURES,
  pngs: readonly Buffer[],
  theme: ThemeName,
  args: readonly unknown[] = [],
): Promise<T> {
  return page.evaluate(
    async ({ sources, name, images, rules, args }) => {
      const lib: Record<string, unknown> = { rules };
      for (const [key, source] of Object.entries(sources)) {
        lib[key] = new Function(`return (${source});`)();
      }
      const classifyPixel = lib.classify as (
        rules: unknown,
        r: number,
        g: number,
        b: number,
      ) => number;
      const decoded = await Promise.all(
        images.map(async (base64) => {
          const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          });
          // Not an OffscreenCanvas: Playwright's WebKit for Windows has none.
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) throw new Error('No 2D context');
          ctx.drawImage(bitmap, 0, 0);
          const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
          const cls = new Uint8Array(bitmap.width * bitmap.height);
          for (let i = 0, p = 0; p < cls.length; i += 4, p++) {
            cls[p] = classifyPixel(rules, data[i], data[i + 1], data[i + 2]);
          }
          return { width: bitmap.width, height: bitmap.height, data, cls };
        }),
      );
      const fn = lib[name] as (...a: unknown[]) => unknown;
      return fn(lib, ...decoded, ...args);
    },
    {
      sources: MEASURE_SOURCES,
      name,
      images: pngs.map((p) => p.toString('base64')),
      rules: CLASS_RULES[theme],
      args,
    },
  ) as Promise<T>;
}

export const classCountsOf = (page: Page, png: Buffer, theme: ThemeName = 'dark') =>
  measure<ClassCounts>(page, 'classCounts', [png], theme);
export const figureBoundsOf = (page: Page, png: Buffer, theme: ThemeName = 'dark') =>
  measure<Bounds | null>(page, 'figureBounds', [png], theme);
/** Compares colours, not classes, so it needs no theme. */
export const imageDiffOf = (page: Page, a: Buffer, b: Buffer, tol: number) =>
  measure<number>(page, 'imageDiff', [a, b], 'dark', [tol]);
export const shankWidthCss = (page: Page, png: Buffer, dsf: number, theme: ThemeName = 'dark') =>
  measure<ShankWidth>(page, 'shankWidth', [png], theme, [dsf]);
export const cuesOf = (page: Page, png: Buffer, theme: ThemeName = 'dark') =>
  measure<Cues>(page, 'cues', [png], theme);

/** Asserts the class minimums on counts. */
export function expectMinimums(
  counts: ClassCounts,
  classes: readonly (keyof typeof MIN_FRACTION)[],
): void {
  for (const name of classes) {
    expect(counts[name], `${name} pixels`).toBeGreaterThanOrEqual(
      MIN_FRACTION[name] * counts.total,
    );
  }
}

/**
 * Polls a screenshot every 250 ms for up to 10 s until the segment count
 * reaches its minimum: the first frame is drawn. Returns that screenshot.
 */
export async function waitForFigure(
  page: Page,
  theme: ThemeName = 'dark',
): Promise<{ png: Buffer; counts: ClassCounts }> {
  let last: { png: Buffer; counts: ClassCounts } | null = null;
  await expect
    .poll(
      async () => {
        const png = await shot(page);
        const counts = await classCountsOf(page, png, theme);
        last = { png, counts };
        return counts.segment / counts.total;
      },
      {
        message: 'the fraction of segment-coloured pixels (the first frame is drawn)',
        timeout: 10_000,
        intervals: [250],
      },
    )
    .toBeGreaterThanOrEqual(MIN_FRACTION.segment);
  if (last === null) throw new Error('No screenshot');
  return last;
}

/**
 * Loads the Movement screen in a theme and waits for its first frame. It needs the
 * real clock: on a paused `page.clock` no frame is drawn (`openOnClock`).
 */
export async function openApp(
  page: Page,
  theme: ThemeName = 'dark',
): Promise<{ png: Buffer; counts: ClassCounts }> {
  await page.emulateMedia({ colorScheme: theme });
  await page.goto('/#/movement/1');
  await expect(canvasOf(page)).toBeVisible();
  return waitForFigure(page, theme);
}

/** Loads the Movement screen in a theme on the controlled clock and draws its first frames. */
export async function openOnClock(page: Page, theme: ThemeName = 'dark'): Promise<void> {
  await installClock(page);
  await page.emulateMedia({ colorScheme: theme });
  await page.goto('/#/movement/1');
  await expect(canvasOf(page)).toBeVisible();
  await advance(page, 100);
  await advance(page, 100);
}

/**
 * Drags on the canvas with the left button, from its centre offset by `startDx`,
 * by (dx, dy). Closes the drawer first, since that covers a part of the canvas.
 */
export async function dragCanvas(
  page: Page,
  dx: number,
  dy: number,
  options: { startDx?: number; steps?: number } = {},
): Promise<void> {
  await closeDrawer(page);
  const { x, y: y0 } = await centreOf(canvasOf(page));
  const x0 = x + (options.startDx ?? 0);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + dx, y0 + dy, { steps: options.steps ?? 30 });
  await page.mouse.up();
}

/** The circular distance between two azimuths in degrees. */
export function circularDistance(a: number, b: number): number {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d);
}
