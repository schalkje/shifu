/**
 * Helpers for the e2e tests of the Stick+ figure (T11 of
 * `docs/changes/5-stick-plus-figure/tasks.md`), after "e2e tests: the page
 * contract and the helpers" in `test-design.md`.
 *
 * `openApp` opens the movement player at `/?player`, which the FIGURE specs
 * test; the lesson page at `/` has its own helpers in `lesson.spec.ts`
 * (change #20).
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

export const canvasOf = (page: Page): Locator =>
  page.getByRole('img', { name: CANVAS_LABEL, exact: true });
export const timelineOf = (page: Page): Locator =>
  page.getByRole('slider', { name: 'Timeline', exact: true });
export const rotationOf = (page: Page): Locator =>
  page.getByRole('slider', { name: 'Rotation', exact: true });
export const speedOf = (page: Page): Locator =>
  page.getByRole('combobox', { name: 'Speed', exact: true });
export const buttonOf = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });
export const outputOf = (page: Page): Locator => page.locator('output');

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

/** Pauses (if playing), scrubs the Timeline to `t` and waits until that frame is drawn. */
export async function pauseAt(page: Page, t: number): Promise<void> {
  const pause = buttonOf(page, 'Pause');
  if (await pause.isVisible()) {
    await pause.click();
  }
  await setRange(timelineOf(page), t);
  await expect(outputOf(page)).toHaveAttribute('data-time', t.toFixed(2));
  await expect(buttonOf(page, 'Play')).toBeVisible();
  await settle(page);
}

/** A PNG of the canvas element, in device pixels. */
export async function shot(page: Page): Promise<Buffer> {
  return canvasOf(page).screenshot({ animations: 'disabled' });
}

// ---------------------------------------------------------------------------
// Pixel classes
// ---------------------------------------------------------------------------

export const CLASS_NAMES = ['background', 'grid', 'segment', 'joint', 'other'] as const;
export type PixelClass = (typeof CLASS_NAMES)[number];

/**
 * The class of one RGB pixel, as an index into `CLASS_NAMES`; first match
 * wins. Background (53, 53, 56) and grid (90, 90, 94) by distance; segment
 * (26, 140, 138) and joint (163, 217, 207) by hue and saturation, since
 * shading changes their lightness only. Self-contained: it runs in the page.
 */
export function classifyRgb(r: number, g: number, b: number): number {
  if (Math.abs(r - 53) <= 4 && Math.abs(g - 53) <= 4 && Math.abs(b - 56) <= 4) return 0;
  if (Math.abs(r - 90) <= 8 && Math.abs(g - 90) <= 8 && Math.abs(b - 94) <= 8) return 1;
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
  if (h >= 160 && h <= 195 && s >= 0.55 && v >= 0.2) return 2;
  if (h >= 150 && h <= 185 && s >= 0.12 && s <= 0.4 && v >= 0.45) return 3;
  return 4;
}

export function classifyName(r: number, g: number, b: number): PixelClass {
  return CLASS_NAMES[classifyRgb(r, g, b)];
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
  classifyRgb: typeof classifyRgb;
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
  const bg = [53, 53, 56];
  const px = (x: number, y: number) => {
    const i = (y * img.width + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const dist = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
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

const MEASURES = { classifyRgb, classCounts, figureBounds, imageDiff, shankWidth, cues };
const MEASURE_SOURCES = Object.fromEntries(
  Object.entries(MEASURES).map(([name, fn]) => [name, fn.toString()]),
);

/**
 * Decodes the PNGs in the page and calls the measure `name` with
 * `(lib, ...images, ...args)`.
 */
async function measure<T>(
  page: Page,
  name: keyof typeof MEASURES,
  pngs: readonly Buffer[],
  args: readonly unknown[] = [],
): Promise<T> {
  return page.evaluate(
    async ({ sources, name, images, args }) => {
      const lib: Record<string, unknown> = {};
      for (const [key, source] of Object.entries(sources)) {
        lib[key] = new Function(`return (${source});`)();
      }
      const classify = lib.classifyRgb as (r: number, g: number, b: number) => number;
      const decoded = await Promise.all(
        images.map(async (base64) => {
          const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          });
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) throw new Error('No 2D context');
          ctx.drawImage(bitmap, 0, 0);
          const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
          const cls = new Uint8Array(bitmap.width * bitmap.height);
          for (let i = 0, p = 0; p < cls.length; i += 4, p++) {
            cls[p] = classify(data[i], data[i + 1], data[i + 2]);
          }
          return { width: bitmap.width, height: bitmap.height, data, cls };
        }),
      );
      const fn = lib[name] as (...a: unknown[]) => unknown;
      return fn(lib, ...decoded, ...args);
    },
    { sources: MEASURE_SOURCES, name, images: pngs.map((p) => p.toString('base64')), args },
  ) as Promise<T>;
}

export const classCountsOf = (page: Page, png: Buffer) =>
  measure<ClassCounts>(page, 'classCounts', [png]);
export const figureBoundsOf = (page: Page, png: Buffer) =>
  measure<Bounds | null>(page, 'figureBounds', [png]);
export const imageDiffOf = (page: Page, a: Buffer, b: Buffer, tol: number) =>
  measure<number>(page, 'imageDiff', [a, b], [tol]);
export const shankWidthCss = (page: Page, png: Buffer, dsf: number) =>
  measure<ShankWidth>(page, 'shankWidth', [png], [dsf]);
export const cuesOf = (page: Page, png: Buffer) => measure<Cues>(page, 'cues', [png]);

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
export async function waitForFigure(page: Page): Promise<{ png: Buffer; counts: ClassCounts }> {
  let last: { png: Buffer; counts: ClassCounts } | null = null;
  await expect
    .poll(
      async () => {
        const png = await shot(page);
        const counts = await classCountsOf(page, png);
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
 * Loads the movement player at `/?player` and waits for its first frame. It
 * needs the real clock: on a paused `page.clock` no frame is drawn.
 */
export async function openApp(page: Page): Promise<{ png: Buffer; counts: ClassCounts }> {
  await page.goto('/?player');
  await expect(canvasOf(page)).toBeVisible();
  return waitForFigure(page);
}

/** Drags on the canvas with the left button, from its centre offset by `startDx`, by (dx, dy). */
export async function dragCanvas(
  page: Page,
  dx: number,
  dy: number,
  options: { startDx?: number; steps?: number } = {},
): Promise<void> {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error('No canvas box');
  const x0 = box.x + box.width / 2 + (options.startDx ?? 0);
  const y0 = box.y + box.height / 2;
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
