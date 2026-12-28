/**
 * SHELL-5 (the control bar and the drawer), SHELL-6 (the bar fades) and SHELL-8
 * (keyboard only). Cases from `docs/changes/17-app-shell/test-design.md`.
 *
 * SHELL-6 and SHELL-8 run on the controlled clock: it stands still but for
 * `advance`, so the 3 s are exact. The CSS transitions run in real time.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  advance,
  barOf,
  buttonOf,
  canvasOf,
  centreOf,
  classCountsOf,
  clickBar,
  closeDrawer,
  drawerOf,
  linkOf,
  openApp,
  openDrawer,
  openOnClock,
  outputOf,
  readTime,
  rotationOf,
  scrub,
  shotAsIs,
  speedOf,
  stageOf,
  THEMES,
  type ThemeName,
  timelineOf,
} from './helpers';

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

async function expectOpen(page: Page, open: boolean): Promise<void> {
  await expect(drawerOf(page)).toHaveAttribute('data-open', String(open));
  await expect(buttonOf(page, 'More')).toHaveAttribute('aria-expanded', String(open));
  await expect(drawerOf(page)).toBeVisible({ visible: open });
}

/** A point of the canvas that the open drawer leaves free, in landscape. */
async function canvasPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error('No canvas box');
  return { x: box.x + box.width / 4, y: box.y + box.height / 2 };
}

async function pressCanvas(page: Page): Promise<void> {
  const { x, y } = await canvasPoint(page);
  await page.mouse.click(x, y);
}

/**
 * As in Safari by default, Tab goes past links in Playwright's WebKit, except on
 * Linux, where CI runs these tests in it. On Windows no key reaches a link.
 */
function skipWhereTabPassesLinks(browserName: string): void {
  test.skip(
    browserName === 'webkit' && process.platform !== 'linux',
    'Tab goes past links in this WebKit',
  );
}

/** Presses Tab until `target` has the focus. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let i = 0; i < 10; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.describe('drawer', () => {
  test('SHELL-5.1: More opens the drawer with its controls', async ({ page }) => {
    await openApp(page);
    await expectOpen(page, false);
    await buttonOf(page, 'More').click();
    await expectOpen(page, true);
    await expect(speedOf(page)).toHaveValue('1');
    await expect(timelineOf(page)).toHaveValue('0');
    await expect(rotationOf(page)).toHaveValue('0');
    await expect(outputOf(page)).toHaveText('0.0 / 16.0 s');
    for (const control of [...drawerControls(page), outputOf(page)]) {
      await expect(control).toBeVisible();
      await expect(control).toBeInViewport({ ratio: 1 });
    }
  });

  test('SHELL-5.1: More closes it: with the mouse focus goes to the stage', async ({ page }) => {
    await openApp(page);
    await buttonOf(page, 'More').click();
    await expectOpen(page, true);
    await buttonOf(page, 'More').click();
    await expectOpen(page, false);
    await expect(stageOf(page)).toBeFocused();
  });

  test('SHELL-5.1: More closes it: with Enter focus stays on More', async ({ page }) => {
    await openApp(page);
    await tabTo(page, buttonOf(page, 'More'));
    await page.keyboard.press('Enter');
    await expectOpen(page, true);
    await page.keyboard.press('Enter');
    await expectOpen(page, false);
    await expect(buttonOf(page, 'More')).toBeFocused();
  });

  test('SHELL-5.1: Escape closes it from the Timeline and from the canvas, and focuses More', async ({
    page,
  }) => {
    await openApp(page);
    await openDrawer(page);
    await timelineOf(page).focus();
    await page.keyboard.press('Escape');
    await expectOpen(page, false);
    await expect(buttonOf(page, 'More')).toBeFocused();

    await openDrawer(page);
    await pressCanvas(page);
    await expectOpen(page, true);
    await expect(stageOf(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expectOpen(page, false);
    await expect(buttonOf(page, 'More')).toBeFocused();
  });

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 1440, height: 900 },
  ]) {
    const size = `${viewport.width} x ${viewport.height}`;
    test(`SHELL-5.1: at ${size} the figure stays visible beside the open drawer`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await openApp(page);
      const figurePixels = async (name: string) => {
        const png = await shotAsIs(page);
        await testInfo.attach(`${name}.png`, { body: png, contentType: 'image/png' });
        const { segment, joint } = await classCountsOf(page, png);
        return segment + joint;
      };
      const closed = await figurePixels('closed');
      await openDrawer(page);
      const open = await figurePixels('open');
      testInfo.annotations.push({ type: 'figure pixels', description: `${open} of ${closed}` });
      expect(open).toBeGreaterThanOrEqual(closed / 2);
    });
  }

  test('SHELL-5.1: no control of the closed drawer can be reached', async ({ page }) => {
    await openApp(page);
    for (const control of drawerControls(page)) await expect(control).toHaveCount(0);
    await tabTo(page, buttonOf(page, 'More'));
    await page.keyboard.press('Tab');
    await expect(buttonOf(page, 'More')).not.toBeFocused();
    expect(await drawerOf(page).evaluate((el) => el.contains(document.activeElement))).toBe(false);
  });

  test('SHELL-5.1: the movement plays on while the drawer opens and closes', {
    tag: '@real-time',
  }, async ({ page }) => {
    await openApp(page);
    await clickBar(page, 'Play');
    await expect.poll(() => readTime(page)).toBeGreaterThan(0);
    // Every change of the readout and of the Play button, not only the ones a poll meets.
    await page.evaluate(() => {
      const seen = { times: [] as number[], labels: [] as string[] };
      (window as unknown as { __seen: typeof seen }).__seen = seen;
      const output = document.querySelector('output');
      const play = document.querySelector('.play');
      if (!output || !play) throw new Error('No readout or no Play button');
      const note = () => {
        seen.times.push(Number(output.getAttribute('data-time')));
        seen.labels.push(play.textContent);
      };
      note();
      const observer = new MutationObserver(note);
      observer.observe(output, { attributes: true });
      observer.observe(play, { characterData: true, childList: true, subtree: true });
    });
    await openDrawer(page);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    await closeDrawer(page);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    const { times, labels } = await page.evaluate(
      () => (window as unknown as { __seen: { times: number[]; labels: string[] } }).__seen,
    );
    expect(times.length).toBeGreaterThan(5);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[times.length - 1]).toBeGreaterThan(times[0]);
    expect(new Set(labels)).toEqual(new Set(['Pause']));
  });

  test('SHELL-5.1: Escape with the drawer closed does nothing', async ({ page }) => {
    await openApp(page);
    await page.keyboard.press('Escape');
    await expectOpen(page, false);
    expect(new URL(page.url()).hash).toBe('#/movement/1');
  });
});

const expectFaded = (page: Page, faded: boolean): Promise<void> =>
  expect(barOf(page)).toHaveAttribute('data-faded', String(faded));

/** Exactly 3 s from the last input: not yet at 2999 ms, faded at 3000 ms. */
async function expectFadesAt3s(page: Page): Promise<void> {
  await advance(page, 2999);
  await expectFaded(page, false);
  await advance(page, 1);
  await expectFaded(page, true);
}

async function expectStays(page: Page): Promise<void> {
  for (const ms of [3000, 10_000]) {
    await advance(page, ms);
    await expectFaded(page, false);
  }
}

/** "Faded" as a start: plays with the mouse, which stays where it is, for 3 s. */
async function playUntilFaded(page: Page): Promise<void> {
  await buttonOf(page, 'Play').click();
  await advance(page, 3000);
  await expectFaded(page, true);
}

/** The bar is back, and the input did nothing else. */
async function expectBack(page: Page): Promise<void> {
  await expectFaded(page, false);
  await expect(barOf(page)).toHaveCSS('opacity', '1');
  await expect(buttonOf(page, 'Pause')).toBeVisible();
}

/** The movement plays: the clock moves it. Its first frame after a pause is a step of 0. */
async function expectPlaying(page: Page): Promise<void> {
  await expect(buttonOf(page, 'Pause')).toBeVisible();
  const time = await readTime(page);
  await advance(page, 100);
  await advance(page, 100);
  expect(await readTime(page)).toBeGreaterThan(time);
}

test.describe('fade', () => {
  test('SHELL-6.1: the bar fades 3 s after Play', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await expectFadesAt3s(page);
    await expect(barOf(page)).toHaveCSS('opacity', '0');
  });

  test('SHELL-6.1: the canvas keeps its size when the bar fades', async ({ page }) => {
    await openOnClock(page);
    const size = () =>
      canvasOf(page).evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        const canvas = el as HTMLCanvasElement;
        return { x, y, width, height, buffer: [canvas.width, canvas.height] };
      });
    const before = await size();
    await playUntilFaded(page);
    await expect(barOf(page)).toHaveCSS('opacity', '0');
    expect(await size()).toEqual(before);
  });

  test('SHELL-6.1: a mouse move over the canvas brings the bar back', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    await expectBack(page);
  });

  test('SHELL-6.1: a mouse press on the canvas brings the bar back', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    const { x, y } = await canvasPoint(page);
    // The mouse gets there first, so that the press alone brings the bar back.
    await page.mouse.move(x, y);
    await advance(page, 3000);
    await expectFaded(page, true);
    await page.mouse.down();
    await expectBack(page);
    await page.mouse.up();
    await expectBack(page);
  });

  test('SHELL-6.1: a key brings the bar back', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    await page.keyboard.press('ArrowLeft');
    await expectBack(page);
  });

  test('SHELL-6.1: input before the 3 s are over starts them again', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await advance(page, 2000);
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    await expectFaded(page, false);
    await expectFadesAt3s(page);
  });

  test('SHELL-6.1: the bar that came back fades again after 3 s', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    await expectFaded(page, false);
    await expectFadesAt3s(page);
  });

  test('SHELL-6.1: the first click on the faded bar only brings it back', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    const { x, y } = await centreOf(buttonOf(page, 'Pause'));
    await page.mouse.click(x, y);
    await expectBack(page);
    await expectPlaying(page);
    await page.mouse.click(x, y);
    await expect(buttonOf(page, 'Play')).toBeVisible();
  });

  test('SHELL-6.1: after a press on the faded bar that gives no click, the next click counts', async ({
    page,
  }) => {
    await openOnClock(page);
    const pause = buttonOf(page, 'Pause');
    // A click without a pointer, as assistive technology sends it.
    const clickWithoutPointer = () => pause.evaluate((el) => (el as HTMLElement).click());

    await playUntilFaded(page);
    const { x, y } = await centreOf(pause);
    await page.mouse.click(x, y, { button: 'right' });
    await expectBack(page);
    await clickWithoutPointer();
    await expect(buttonOf(page, 'Play')).toBeVisible();

    await playUntilFaded(page);
    await page.mouse.down();
    const canvas = await canvasPoint(page);
    await page.mouse.move(canvas.x, canvas.y);
    await page.mouse.up();
    await expectBack(page);
    await advance(page, 500);
    await clickWithoutPointer();
    await expect(buttonOf(page, 'Play')).toBeVisible();
  });

  test('SHELL-6.1: the end of the movement brings the bar back', async ({ page }) => {
    await openOnClock(page);
    await scrub(page, 15.5);
    await closeDrawer(page);
    await playUntilFaded(page);
    for (let i = 0; i < 5 && (await readTime(page)) < 16; i++) await advance(page, 250);
    await expect(buttonOf(page, 'Play')).toBeVisible();
    await expect(outputOf(page)).toHaveAttribute('data-time', '16.00');
    await expectFaded(page, false);
  });

  test('SHELL-6.2: the bar stays before the first Play', async ({ page }) => {
    await openOnClock(page);
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    await expectStays(page);
  });

  test('SHELL-6.2: the bar stays while paused', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await advance(page, 250);
    await buttonOf(page, 'Pause').click();
    await expect(buttonOf(page, 'Play')).toBeVisible();
    await expectStays(page);
  });

  test('SHELL-6.2: the bar stays while the drawer is open', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await openDrawer(page);
    await pressCanvas(page);
    await expect(stageOf(page)).toBeFocused();
    await expectOpen(page, true);
    await expectStays(page);
    await expect(buttonOf(page, 'Pause')).toBeVisible();
  });

  test('SHELL-6.2: the bar stays while Tab has put focus in it', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await tabTo(page, buttonOf(page, 'Pause'));
    await expectStays(page);
  });

  test('SHELL-6.2: the bar stays after Enter on Play, until focus leaves it', async ({
    page,
    browserName,
  }) => {
    skipWhereTabPassesLinks(browserName);
    await openOnClock(page);
    await tabTo(page, buttonOf(page, 'Play'));
    await page.keyboard.press('Enter');
    await expect(buttonOf(page, 'Pause')).toBeFocused();
    await expectStays(page);

    await page.keyboard.press('Shift+Tab');
    await expect(linkOf(page, 'Home')).toBeFocused();
    await expectFadesAt3s(page);
  });

  test('SHELL-6.2: the bar stays under a long press, which still counts', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    await page.mouse.down();
    await expectStays(page);
    await page.mouse.up();
    await expect(buttonOf(page, 'Play')).toBeVisible();
  });

  test('SHELL-6.2: focus reaching the faded bar brings it back and holds it', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    await buttonOf(page, 'Pause').evaluate((el) => el.focus());
    await expectFaded(page, false);
    await expectStays(page);
  });

  test('SHELL-6.2: focus on More holds the bar until a press on the canvas', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await tabTo(page, buttonOf(page, 'More'));
    await page.keyboard.press('Enter');
    await expectOpen(page, true);
    await page.keyboard.press('Enter');
    await expectOpen(page, false);
    await expect(buttonOf(page, 'More')).toBeFocused();
    await expectStays(page);

    await pressCanvas(page);
    await expect(stageOf(page)).toBeFocused();
    await advance(page, 3000);
    await expectFaded(page, true);
  });

  test('SHELL-6.3: after a click on Play focus is on the stage and the bar fades', async ({
    page,
  }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await expect(stageOf(page)).toBeFocused();
    await expectFadesAt3s(page);
  });

  test('SHELL-6.3: after a click on Restart too, playing from 0', async ({ page }) => {
    await openOnClock(page);
    await scrub(page, 5);
    await closeDrawer(page);
    await expect(outputOf(page)).toHaveAttribute('data-time', '5.00');
    await buttonOf(page, 'Restart').click();
    await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    await expect(stageOf(page)).toBeFocused();
    await expectFadesAt3s(page);
    await expectPlaying(page);
  });

  test('SHELL-6.3: a click takes the focus that Tab gave to Play', async ({ page }) => {
    await openOnClock(page);
    await tabTo(page, buttonOf(page, 'Play'));
    await buttonOf(page, 'Play').click();
    await expect(stageOf(page)).toBeFocused();
    await expectFadesAt3s(page);
  });

  test('SHELL-6.3: closing the drawer with the mouse starts the 3 s', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').click();
    await buttonOf(page, 'More').click();
    await expectOpen(page, true);
    await advance(page, 5000);
    await buttonOf(page, 'More').click();
    await expectOpen(page, false);
    await expect(stageOf(page)).toBeFocused();
    await expectFadesAt3s(page);
  });
});

test.describe('by touch', () => {
  test.use({ hasTouch: true });

  test('SHELL-5.1: More closes the drawer: by touch focus goes to the stage', async ({ page }) => {
    await openApp(page);
    await buttonOf(page, 'More').tap();
    await expectOpen(page, true);
    await buttonOf(page, 'More').tap();
    await expectOpen(page, false);
    await expect(stageOf(page)).toBeFocused();
  });

  test('SHELL-6.1: a tap on the canvas brings the bar back', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    const { x, y } = await canvasPoint(page);
    await page.touchscreen.tap(x, y);
    await expectBack(page);
  });

  test('SHELL-6.1: the first tap on the faded bar only brings it back', async ({ page }) => {
    await openOnClock(page);
    await playUntilFaded(page);
    const { x, y } = await centreOf(buttonOf(page, 'Pause'));
    await page.touchscreen.tap(x, y);
    await expectBack(page);
    await expectPlaying(page);
    await page.touchscreen.tap(x, y);
    await expect(buttonOf(page, 'Play')).toBeVisible();
  });

  test('SHELL-6.3: after a tap on Play focus is on the stage and the bar fades', async ({
    page,
  }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').tap();
    await expect(buttonOf(page, 'Pause')).toBeVisible();
    await expect(stageOf(page)).toBeFocused();
    await expectFadesAt3s(page);
  });

  test('SHELL-6.3: closing the drawer by touch starts the 3 s', async ({ page }) => {
    await openOnClock(page);
    await buttonOf(page, 'Play').tap();
    await buttonOf(page, 'More').tap();
    await expectOpen(page, true);
    await advance(page, 5000);
    await buttonOf(page, 'More').tap();
    await expectOpen(page, false);
    await expect(stageOf(page)).toBeFocused();
    await expectFadesAt3s(page);
  });
});

/** What the bar or the drawer looked like at the moment its attribute changed. */
interface Change {
  readonly name: string;
  readonly value: string | null;
  readonly opacity: string;
  readonly visibility: string;
  readonly animations: number;
}

async function recordChanges(page: Page): Promise<void> {
  await page.evaluate(() => {
    const changes: Change[] = [];
    (window as unknown as { __changes: Change[] }).__changes = changes;
    const observer = new MutationObserver((records) => {
      for (const { target, attributeName } of records) {
        const element = target as HTMLElement;
        const { opacity, visibility } = getComputedStyle(element);
        const name = attributeName ?? '';
        changes.push({
          name,
          value: element.getAttribute(name),
          opacity,
          visibility,
          animations: element.getAnimations().length,
        });
      }
    });
    for (const [selector, attribute] of [
      ['.bar', 'data-faded'],
      ['#more-drawer', 'data-open'],
    ]) {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`No ${selector}`);
      observer.observe(element, { attributes: true, attributeFilter: [attribute] });
    }
  });
}

const changesOf = (page: Page): Promise<Change[]> =>
  page.evaluate(() => (window as unknown as { __changes: Change[] }).__changes);

/** The distinct transition durations of an element. */
const durationsOf = (target: Locator): Promise<string[]> =>
  target.evaluate((el) => [...new Set(getComputedStyle(el).transitionDuration.split(', '))]);

test.describe('reduced motion', () => {
  test('SHELL-6.4: with reduced motion the bar hides and shows at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openOnClock(page);
    await recordChanges(page);
    expect(await durationsOf(barOf(page))).toEqual(['0s']);
    await playUntilFaded(page);
    expect(await durationsOf(barOf(page))).toEqual(['0s']);
    const { x, y } = await canvasPoint(page);
    await page.mouse.move(x, y);
    await expectFaded(page, false);
    expect(await changesOf(page)).toEqual([
      { name: 'data-faded', value: 'true', opacity: '0', visibility: 'visible', animations: 0 },
      { name: 'data-faded', value: 'false', opacity: '1', visibility: 'visible', animations: 0 },
    ]);
  });

  test('SHELL-6.4: with reduced motion the drawer opens and closes at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openOnClock(page);
    await recordChanges(page);
    expect(await durationsOf(drawerOf(page))).toEqual(['0s']);
    await buttonOf(page, 'More').click();
    await expectOpen(page, true);
    expect(await durationsOf(drawerOf(page))).toEqual(['0s']);
    await buttonOf(page, 'More').click();
    await expectOpen(page, false);
    expect(await changesOf(page)).toEqual([
      { name: 'data-open', value: 'true', opacity: '1', visibility: 'visible', animations: 0 },
      { name: 'data-open', value: 'false', opacity: '1', visibility: 'hidden', animations: 0 },
    ]);
  });

  test('SHELL-6.4: without it the bar fades in 0.3 s', {
    tag: '@real-time',
  }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openOnClock(page);
    await recordChanges(page);
    expect(await durationsOf(barOf(page))).toEqual(['0.3s']);
    await playUntilFaded(page);
    const [change] = await changesOf(page);
    expect(change).toMatchObject({ name: 'data-faded', value: 'true' });
    expect(Number(change.opacity)).toBeGreaterThan(0);
    expect(change.animations).toBeGreaterThanOrEqual(1);
  });
});

const RING_COLOUR: Readonly<Record<ThemeName, string>> = {
  light: 'rgb(166, 61, 47)',
  dark: 'rgb(229, 138, 118)',
};

async function expectRing(target: Locator, theme: ThemeName): Promise<void> {
  await expect(target).toBeFocused();
  await expect(target).toHaveCSS('outline-style', 'solid');
  await expect(target).toHaveCSS('outline-width', '3px');
  await expect(target).toHaveCSS('outline-color', RING_COLOUR[theme]);
}

async function press(page: Page, key: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) await page.keyboard.press(key);
}

test('SHELL-8.1: a new screen has the focus as soon as it is there, so that no Tab is undone', async ({
  page,
}) => {
  await page.goto('/#/');
  await linkOf(page, 'Start lesson 1').focus();
  // The observer runs right after the screen is put in the page, before any key can arrive.
  const focused = page.evaluate(
    () =>
      new Promise<string | undefined>((resolve) => {
        new MutationObserver((_, observer) => {
          if (!document.querySelector('canvas')) return;
          observer.disconnect();
          resolve(document.activeElement?.localName);
        }).observe(document.body, { childList: true, subtree: true });
      }),
  );
  await press(page, 'Enter');
  expect(await focused).toBe('main');
});

// No test here uses the mouse, but for the last.
for (const theme of THEMES) {
  test.describe(`keyboard, ${theme} theme`, () => {
    test('SHELL-8.1: Tab and Enter open the lesson, and Tab goes through its bar', async ({
      page,
      browserName,
    }) => {
      skipWhereTabPassesLinks(browserName);
      await page.emulateMedia({ colorScheme: theme });
      // Without speech, so that the machine's voices add no control to the lesson.
      await page.addInitScript(() => {
        for (const name of ['speechSynthesis', 'SpeechSynthesisUtterance']) {
          Object.defineProperty(window, name, { configurable: true, value: undefined });
        }
      });
      await page.goto('/#/');
      await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
      await press(page, 'Tab');
      await expectRing(linkOf(page, 'Start lesson 1'), theme);
      await press(page, 'Enter');
      await expect(canvasOf(page)).toBeVisible();
      expect(new URL(page.url()).hash).toBe('#/lesson/1');
      for (const control of [
        linkOf(page, 'Home'),
        buttonOf(page, 'Pause'),
        buttonOf(page, 'Back'),
        buttonOf(page, 'Next'),
        buttonOf(page, 'Exit'),
      ]) {
        await press(page, 'Tab');
        await expectRing(control, theme);
      }
    });

    test('SHELL-8.1: Tab goes through the bar of the movement', async ({ page, browserName }) => {
      skipWhereTabPassesLinks(browserName);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/#/movement/1');
      await expect(canvasOf(page)).toBeVisible();
      for (const control of [
        linkOf(page, 'Home'),
        buttonOf(page, 'Play'),
        buttonOf(page, 'Restart'),
        buttonOf(page, 'More'),
      ]) {
        await press(page, 'Tab');
        await expectRing(control, theme);
      }
    });

    test('SHELL-8.1: Tab twice and Enter open lesson 1 from the path', async ({
      page,
      browserName,
    }) => {
      skipWhereTabPassesLinks(browserName);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/#/');
      await expect(linkOf(page, '1. Commencing form')).toBeVisible();
      await press(page, 'Tab', 2);
      await expectRing(linkOf(page, '1. Commencing form'), theme);
      await press(page, 'Enter');
      await expect(canvasOf(page)).toBeVisible();
      expect(new URL(page.url()).hash).toBe('#/lesson/1');
    });

    test('SHELL-8.1: Tab goes through the open drawer, and Escape and Shift+Tab lead Home', async ({
      page,
      browserName,
    }) => {
      skipWhereTabPassesLinks(browserName);
      await openOnClock(page, theme);
      const more = buttonOf(page, 'More');
      await tabTo(page, more);
      await press(page, 'Enter');
      await expectOpen(page, true);
      await expectRing(more, theme);
      for (const control of drawerControls(page)) {
        await press(page, 'Tab');
        await expectRing(control, theme);
      }

      await press(page, 'Escape');
      await expectOpen(page, false);
      await expectRing(more, theme);
      for (const control of [
        buttonOf(page, 'Restart'),
        buttonOf(page, 'Play'),
        linkOf(page, 'Home'),
      ]) {
        await press(page, 'Shift+Tab');
        await expectRing(control, theme);
      }
      await press(page, 'Enter');
      await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
      expect(new URL(page.url()).hash).toBe('#/');
    });

    test('SHELL-8.1: every control works with its keys', async ({ page, browserName }) => {
      skipWhereTabPassesLinks(browserName);
      await openOnClock(page, theme);
      await press(page, 'Tab', 2);
      await expect(buttonOf(page, 'Play')).toBeFocused();
      await press(page, 'Space');
      await expect(buttonOf(page, 'Pause')).toBeFocused();
      await expectPlaying(page);
      await press(page, 'Space');
      await expect(buttonOf(page, 'Play')).toBeFocused();

      await press(page, 'Tab');
      await expect(buttonOf(page, 'Restart')).toBeFocused();
      await press(page, 'Enter');
      await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
      await expectPlaying(page);
      await press(page, 'Shift+Tab');
      await expect(buttonOf(page, 'Pause')).toBeFocused();
      await press(page, 'Enter');
      await expect(buttonOf(page, 'Play')).toBeFocused();

      await press(page, 'Tab', 2);
      await expect(buttonOf(page, 'More')).toBeFocused();
      await press(page, 'Enter');
      await press(page, 'Tab');
      await expect(speedOf(page)).toBeFocused();
      await press(page, 'ArrowDown');
      await expect(speedOf(page)).toHaveValue('2');
      await press(page, 'Tab', 2);
      await expect(rotationOf(page)).toBeFocused();
      await press(page, 'ArrowRight');
      await expect(rotationOf(page)).toHaveValue('1');
      await press(page, 'Tab', 3);
      await expect(buttonOf(page, 'Side')).toBeFocused();
      await press(page, 'Enter');
      await expect(rotationOf(page)).toHaveValue('90');
      await press(page, 'Shift+Tab', 4);
      await expect(timelineOf(page)).toBeFocused();
      // The key Home puts the slider, and so the movement, at 0.
      await press(page, 'Home');
      await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
      await press(page, 'ArrowRight');
      await expect(outputOf(page)).toHaveAttribute('data-time', '0.01');
      await expect(buttonOf(page, 'Play')).toBeVisible();
    });

    test('SHELL-8.1: a press with the mouse shows no ring', async ({ page }) => {
      await openOnClock(page, theme);
      await buttonOf(page, 'Play').click();
      await expect(buttonOf(page, 'Pause')).toBeVisible();
      await expect(stageOf(page)).toBeFocused();
      await expect(stageOf(page)).toHaveCSS('outline-style', 'none');
      await expect(buttonOf(page, 'Pause')).toHaveCSS('outline-style', 'none');
    });
  });
}
