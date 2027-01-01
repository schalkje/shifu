/**
 * SHELL-1 (screens and addresses) and SHELL-4 (layout at three sizes). Cases
 * from `docs/changes/17-app-shell/test-design.md`.
 */

import { expect, type Locator, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  clickBar,
  closeDrawer,
  drawerOf,
  installClock,
  linkOf,
  openApp,
  openDrawer,
  outputOf,
  rotationOf,
  scrub,
  speedOf,
  timelineOf,
  waitForFigure,
} from './helpers';

// The theme whose pixel classes `waitForFigure` uses by default.
test.use({ colorScheme: 'dark' });

const hashOf = (page: Page): string => new URL(page.url()).hash;

async function expectHome(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
  await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
}

const lessonOf = (page: Page): Locator => page.locator('.lesson');

/** Lesson 1, which plays on load. */
async function expectLesson(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Commencing form');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(canvasOf(page)).toBeVisible();
  await expect(buttonOf(page, 'Pause')).toBeVisible();
  await expect(buttonOf(page, 'Exit')).toBeVisible();
  await expect(buttonOf(page, 'More')).toHaveCount(1);
  await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
  await expect(linkOf(page, 'Start lesson 1')).toHaveCount(0);
}

/** The Movement screen, the player of lesson 1's movement. */
async function expectMovement(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wuji to Qi Shi');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(canvasOf(page)).toBeVisible();
  await expect(buttonOf(page, 'Play')).toBeVisible();
  await expect(buttonOf(page, 'More')).toBeVisible();
  await expect(linkOf(page, 'Start lesson 1')).toHaveCount(0);
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.describe('screens', () => {
  test('SHELL-1.1: Home, lesson 1 and the movement have their addresses, also after a reload', async ({
    page,
  }) => {
    for (const [hash, expectScreen] of [
      ['#/', expectHome],
      ['#/lesson/1', expectLesson],
      ['#/movement/1', expectMovement],
    ] as const) {
      await page.goto(`/${hash}`);
      await expectScreen(page);
      await page.reload();
      await expectScreen(page);
      expect(hashOf(page)).toBe(hash);
    }
  });

  test('SHELL-1.1: back and forward move between the screens visited', async ({ page }) => {
    const expectAt = async (hash: string, expectScreen: (page: Page) => Promise<void>) => {
      await expectScreen(page);
      expect(hashOf(page)).toBe(hash);
    };
    await page.goto('/#/');
    await linkOf(page, 'Start lesson 1').click();
    await expectAt('#/lesson/1', expectLesson);
    await page.goBack();
    await expectAt('#/', expectHome);
    await page.goForward();
    await expectAt('#/lesson/1', expectLesson);
    await page.goto('/#/movement/1');
    await expectAt('#/movement/1', expectMovement);
    await page.goBack();
    await expectAt('#/lesson/1', expectLesson);
    await page.goForward();
    await expectAt('#/movement/1', expectMovement);
  });

  for (const address of ['/', '/?player']) {
    test(`SHELL-1.1: ${address} without a hash shows Home`, async ({ page }) => {
      await page.goto(address);
      await expectHome(page);
    });
  }

  for (const hash of ['#/nope', '#/lesson', '#/lesson/3', '#/lesson/abc', '#/lesson/1/more'].concat(
    ['#/movement', '#/movement/3', '#/movement/abc', '#/movement/1/more'],
    // The main Flow too, as nothing is learned yet.
    ['#/flow', '#/flow/3', '#/flow/abc'],
  )) {
    test(`SHELL-1.2: the unknown address ${hash} shows Home`, async ({ page }) => {
      const errors = collectPageErrors(page);
      await page.goto(`/${hash}`);
      await expectHome(page);
      await expect.poll(() => hashOf(page)).toBe('#/');
      expect(errors).toEqual([]);
    });
  }

  test('SHELL-1.2: an unknown address leaves no entry in the history', async ({ page }) => {
    await page.goto('/#/movement/1');
    await expectMovement(page);
    await page.evaluate(() => {
      location.hash = '#/nope';
    });
    await expectHome(page);
    await expect.poll(() => hashOf(page)).toBe('#/');
    await page.goBack();
    await expectMovement(page);
    expect(hashOf(page)).toBe('#/movement/1');
  });

  test('SHELL-1.3: Start lesson 1 opens the lesson, and Home leads back', async ({ page }) => {
    await page.goto('/#/');
    await linkOf(page, 'Start lesson 1').click();
    await expectLesson(page);
    expect(hashOf(page)).toBe('#/lesson/1');
    await expect
      .poll(async () => Number(await lessonOf(page).getAttribute('data-time')))
      .toBeGreaterThan(0);
    await waitForFigure(page);
    await linkOf(page, 'Home').click();
    await expectHome(page);
    expect(hashOf(page)).toBe('#/');
  });

  test('SHELL-1.3: lesson 1 in the path opens the lesson, and Home leads back', async ({
    page,
  }) => {
    await page.goto('/#/');
    await linkOf(page, '1. Commencing form').click();
    await expectLesson(page);
    expect(hashOf(page)).toBe('#/lesson/1');
    await expect
      .poll(async () => Number(await lessonOf(page).getAttribute('data-time')))
      .toBeGreaterThan(0);
    await waitForFigure(page);
    await linkOf(page, 'Home').click();
    await expectHome(page);
    expect(hashOf(page)).toBe('#/');
  });

  // A playing lesson renders at every frame, which holds back a screen change that
  // is not urgent, by seconds on a slow device. An urgent one is done at the press.
  test('SHELL-1.3: Home leaves a playing lesson at once', async ({ page }) => {
    await page.goto('/#/lesson/1');
    await expectLesson(page);
    const left = await linkOf(page, 'Home').evaluate(async (link: HTMLAnchorElement) => {
      link.click();
      // Microtasks only: no timer, frame or other task runs in between.
      for (let i = 0; i < 5; i++) await Promise.resolve();
      return document.querySelector('.lesson') === null;
    });
    expect(left).toBe(true);
    await expectHome(page);
  });

  test('SHELL-1.3: from the movement, Home leads back', async ({ page }) => {
    await page.goto('/#/movement/1');
    await expectMovement(page);
    await linkOf(page, 'Home').click();
    await expectHome(page);
    expect(hashOf(page)).toBe('#/');
  });

  test('SHELL-1.3: each opening of the lesson starts afresh', async ({ page }) => {
    await installClock(page);
    await page.goto('/#/');
    await linkOf(page, 'Start lesson 1').click();
    await expectLesson(page);
    // The first step draws the first frame, of 0 ms.
    for (let i = 0; i < 20; i++) await page.clock.fastForward(250);
    await expect(lessonOf(page)).toHaveAttribute('data-time', '4.75');
    await linkOf(page, 'Home').click();
    await linkOf(page, 'Start lesson 1').click();
    await expectLesson(page);
    await page.clock.fastForward(250);
    await expect(lessonOf(page)).toHaveAttribute('data-segment', '0');
    await expect(lessonOf(page)).toHaveAttribute('data-time', '0.00');
  });

  test('SHELL-1.3: each opening of the movement starts afresh', async ({ page }) => {
    await page.goto('/#/');
    await expectHome(page);
    await openApp(page);
    await clickBar(page, 'Play');
    await scrub(page, 5);
    await linkOf(page, 'Home').click();
    await expectHome(page);
    await page.goBack();
    await expectMovement(page);
    await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
    await expect(drawerOf(page)).toHaveAttribute('data-open', 'false');
  });

  test('SHELL-1.3: leaving the lesson releases its WebGL context', async ({ page }) => {
    test.slow();
    const errors = collectPageErrors(page);
    await page.addInitScript(() => {
      const contexts = new Set<WebGLRenderingContext>();
      (window as unknown as { __contexts: typeof contexts }).__contexts = contexts;
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args) {
        const context = original.apply(this, args as never);
        if (/^webgl/.test(args[0]) && context) contexts.add(context as WebGLRenderingContext);
        return context;
      } as typeof original;
    });
    const contexts = (live: boolean) =>
      page.evaluate((onlyLive) => {
        const all = [
          ...(window as unknown as { __contexts: Set<WebGLRenderingContext> }).__contexts,
        ];
        return onlyLive ? all.filter((c) => !c.isContextLost()).length : all.length;
      }, live);

    // A paused clock, so that the lesson, which plays on load, draws no frame after frame.
    await installClock(page);
    await page.goto('/#/');
    for (let i = 1; i <= 20; i++) {
      await linkOf(page, 'Start lesson 1').click();
      await expect(canvasOf(page)).toBeVisible();
      await expect.poll(() => contexts(true), `live on lesson ${i}`).toBe(1);
      await linkOf(page, 'Home').click();
      await expectHome(page);
      await expect.poll(() => contexts(true), `live on Home after lesson ${i}`).toBe(0);
    }
    expect(await contexts(false)).toBe(20);
    await linkOf(page, 'Start lesson 1').click();
    await expectLesson(page);
    await page.clock.fastForward(250);
    await waitForFigure(page);
    expect(errors).toEqual([]);
  });

  for (const [screen, hash] of [
    ['the lesson', '#/lesson/1'],
    ['the movement', '#/movement/1'],
  ]) {
    test(`SHELL-1.3: without WebGL ${screen} says so, and Home still leads back`, async ({
      page,
    }) => {
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args) {
          return /^webgl2?$/.test(args[0]) ? null : original.apply(this, args as never);
        } as typeof original;
      });
      await page.goto(`/${hash}`);
      await expect(
        page.getByText(
          'Shifu needs WebGL to draw the figure, and this browser could not start it.',
          {
            exact: true,
          },
        ),
      ).toBeVisible();
      await expect(page.locator('canvas')).toHaveCount(0);
      await expect(buttonOf(page, 'Play')).toHaveCount(0);
      await expect(buttonOf(page, 'Pause')).toHaveCount(0);
      await linkOf(page, 'Home').click();
      await expectHome(page);
      expect(hashOf(page)).toBe('#/');
    });
  }
});

const PHONE = { width: 390, height: 844 };
const PHONE_SIDEWAYS = { width: 844, height: 390 };
const LAPTOP = { width: 1440, height: 900 };

/** Each size with the least height of the canvas there: 60 %, 80 % and 60 %. */
const SIZES = [
  { viewport: PHONE, leastHeight: 506.4 },
  { viewport: PHONE_SIDEWAYS, leastHeight: 312 },
  { viewport: LAPTOP, leastHeight: 540 },
];

const homeControls = (page: Page): Locator[] => [
  linkOf(page, 'Start lesson 1'),
  linkOf(page, '1. Commencing form'),
];
const lessonControls = (page: Page): Locator[] => [
  linkOf(page, 'Home'),
  buttonOf(page, 'Play'),
  buttonOf(page, 'Restart'),
  buttonOf(page, 'More'),
];
const lessonPageControls = (page: Page): Locator[] => [
  linkOf(page, 'Home'),
  buttonOf(page, 'Pause'),
  buttonOf(page, 'Back'),
  buttonOf(page, 'Next'),
  buttonOf(page, 'Exit'),
  buttonOf(page, 'More'),
];
/** The camera controls, in the panel behind More on the lesson page. */
const lessonPanelControls = (page: Page): Locator[] => [
  rotationOf(page),
  buttonOf(page, 'Follow me'),
  buttonOf(page, 'Front'),
  buttonOf(page, 'Side'),
  buttonOf(page, 'Rear'),
  buttonOf(page, 'Mirror'),
];
const drawerControls = (page: Page): Locator[] => [
  speedOf(page),
  timelineOf(page),
  rotationOf(page),
  buttonOf(page, 'Follow me'),
  buttonOf(page, 'Front'),
  buttonOf(page, 'Side'),
  buttonOf(page, 'Rear'),
  buttonOf(page, 'Mirror'),
];

/** Case a: the page does not scroll sideways, nor down when `vertically` is given. */
async function expectNoScroll(page: Page, vertically: boolean): Promise<void> {
  const root = await page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
    return { scrollWidth, clientWidth, scrollHeight, clientHeight };
  });
  expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  if (vertically) expect(root.scrollHeight).toBeLessThanOrEqual(root.clientHeight);
}

/** Cases b and c: each control can be pressed at its centre, and is at least 44 by 44. */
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

async function expectLessonWithDrawer(page: Page): Promise<void> {
  await expectNoScroll(page, true);
  await expectReachable([...lessonControls(page), ...drawerControls(page)]);
}

async function canvasBox(page: Page) {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error('No canvas box');
  return box;
}

test.describe('layout', () => {
  for (const { viewport, leastHeight } of SIZES) {
    const size = `${viewport.width} x ${viewport.height}`;

    test(`SHELL-4.1: Home fits ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/#/');
      await expectHome(page);
      await expectNoScroll(page, false);
      await expectReachable(homeControls(page));
    });

    test(`SHELL-4.1: the lesson fits ${size}, with the drawer closed and open`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openApp(page);
      await expectNoScroll(page, true);
      await expectReachable(lessonControls(page));
      await openDrawer(page);
      await expectLessonWithDrawer(page);
      await closeDrawer(page);
      await expectNoScroll(page, true);
    });

    test(`SHELL-4.1: lesson 1 fits ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await installClock(page);
      await page.goto('/#/lesson/1');
      await expectLesson(page);
      await page.clock.fastForward(250);
      await expectNoScroll(page, true);
      await expectReachable(lessonPageControls(page));
      await openDrawer(page);
      await expectNoScroll(page, true);
      await expectReachable(lessonPanelControls(page));
      await expectNoScroll(page, true);
    });

    test(`SHELL-4.2: the canvas is large at ${size} and keeps its size`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openApp(page);
      const closed = await canvasBox(page);
      expect(closed.height).toBeGreaterThanOrEqual(leastHeight);
      expect(Math.abs(closed.height - (viewport.height - 56))).toBeLessThanOrEqual(1);
      expect(closed.width).toBe(viewport.width);
      await openDrawer(page);
      expect(await canvasBox(page)).toEqual(closed);
    });
  }

  test('SHELL-4.1: turning the phone keeps the drawer open and in reach', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openApp(page);
    await openDrawer(page);
    await page.setViewportSize(PHONE_SIDEWAYS);
    await expect.poll(async () => (await canvasBox(page)).width).toBe(PHONE_SIDEWAYS.width);
    await expect(drawerOf(page)).toHaveAttribute('data-open', 'true');
    await expect(drawerOf(page)).toBeVisible();
    await expectLessonWithDrawer(page);
  });
});
