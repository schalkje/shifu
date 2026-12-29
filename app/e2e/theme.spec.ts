/**
 * SHELL-2 (the light and the dark theme) and SHELL-7 (the app's own font).
 * Cases from `docs/changes/17-app-shell/test-design.md`. The colours are written
 * here as literals, not read from the stylesheet.
 */

import { expect, type Page, test } from './fixtures';
import {
  buttonOf,
  classCountsOf,
  clickBar,
  expectMinimums,
  imageDiffOf,
  linkOf,
  openApp,
  openDrawer,
  outputOf,
  pauseAt,
  readTime,
  rotate,
  rotationOf,
  settle,
  shot,
  THEMES,
  type ThemeName,
} from './helpers';

const PAGE_COLOURS: Readonly<Record<ThemeName, { background: string; color: string }>> = {
  light: { background: 'rgb(246, 242, 233)', color: 'rgb(34, 37, 42)' },
  dark: { background: 'rgb(20, 24, 31)', color: 'rgb(236, 231, 220)' },
};

const SCREENS = [
  { name: 'Home', address: '/#/', heading: 'Shifu' },
  { name: 'lesson 1', address: '/#/lesson/1', heading: 'Commencing form' },
  { name: 'the Movement screen', address: '/#/movement/1', heading: 'Wuji to Qi Shi' },
];

const headingOf = (page: Page) => page.getByRole('heading', { level: 1 });

async function expectPageColours(page: Page, theme: ThemeName): Promise<void> {
  const body = page.locator('body');
  await expect(body).toHaveCSS('background-color', PAGE_COLOURS[theme].background);
  await expect(body).toHaveCSS('color', PAGE_COLOURS[theme].color);
}

test.describe('theme', () => {
  for (const { name, address, heading } of SCREENS) {
    for (const theme of THEMES) {
      test(`SHELL-2.1: ${name} opens in ${theme} when the system is ${theme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(address);
        await expect(headingOf(page)).toHaveText(heading);
        await expectPageColours(page, theme);
        // So native parts, such as the open list of a select, follow too.
        await expect(page.locator('html')).toHaveCSS('color-scheme', 'light dark');
      });
    }

    test(`SHELL-2.1: ${name} follows a change of the system without a reload`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto(address);
      await expect(headingOf(page)).toHaveText(heading);
      await expectPageColours(page, 'light');
      await page.evaluate(() => {
        (window as unknown as { __mark: number }).__mark = 1;
      });
      for (const theme of ['dark', 'light'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await expectPageColours(page, theme);
      }
      expect(await page.evaluate(() => (window as unknown as { __mark?: number }).__mark)).toBe(1);
    });
  }

  /** Not the azimuth at the start, so that a reset by the theme would show. */
  const AZIMUTH = 30;

  test('SHELL-2.2: the paused figure is redrawn in the new theme, at the same time and angle', async ({
    page,
  }) => {
    await openApp(page, 'dark');
    await pauseAt(page, 6);
    await rotate(page, AZIMUTH);
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await settle(page);
      const counts = await classCountsOf(page, await shot(page), theme);
      expectMinimums(counts, ['background', 'grid', 'segment', 'joint']);
      await expect(outputOf(page)).toHaveAttribute('data-time', '6.00');
      await openDrawer(page);
      await expect(rotationOf(page)).toHaveValue(String(AZIMUTH));
    }
  });

  test('SHELL-2.2: a change to light gives the picture of a page opened in light', async ({
    page,
  }) => {
    await openApp(page, 'dark');
    await pauseAt(page, 6);
    await rotate(page, AZIMUTH);
    await page.emulateMedia({ colorScheme: 'light' });
    await settle(page);
    const changed = await shot(page);

    const fresh = await page.context().newPage();
    await openApp(fresh, 'light');
    await pauseAt(fresh, 6);
    await rotate(fresh, AZIMUTH);
    await settle(fresh);
    expect(await imageDiffOf(fresh, changed, await shot(fresh), 2)).toBeLessThanOrEqual(20);
  });

  test('SHELL-2.2: a change of theme leaves the movement playing', {
    tag: '@real-time',
  }, async ({ page }) => {
    await openApp(page, 'dark');
    await clickBar(page, 'Play');
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await expectPageColours(page, theme);
      await expect(buttonOf(page, 'Pause')).toBeVisible();
      const time = await readTime(page);
      await expect.poll(() => readTime(page)).toBeGreaterThan(time);
    }
  });
});

test.describe('font', () => {
  /** Opens Home, lesson 1, the Movement screen and its drawer, and the session; calls `check` on each. */
  async function visitAll(page: Page, check: (heading: string) => Promise<void>): Promise<void> {
    await page.goto('/#/');
    await check('Shifu');
    await linkOf(page, 'Start lesson 1').click();
    await check('Commencing form');
    await page.goto('/#/movement/1');
    await check('Wuji to Qi Shi');
    await openDrawer(page);
    await page.goto('/#/session');
    await expect(page.locator('.lesson')).toBeVisible();
    await check('Raising and lowering the arms');
  }

  /** The requested URLs that are neither the app's own nor inside the page. */
  function foreign(urls: readonly string[], baseURL: string | undefined): string[] {
    const own = new URL(baseURL ?? '').origin;
    return urls.filter((url) => {
      const { protocol, origin } = new URL(url);
      return protocol !== 'data:' && protocol !== 'blob:' && origin !== own;
    });
  }

  /** The status of each face of the app's font. */
  const faces = (page: Page) =>
    page.evaluate(() =>
      [...document.fonts]
        .filter((face) => face.family.replace(/["']/g, '') === 'Source Serif 4')
        .map((face) => face.status),
    );

  test('SHELL-7.1: the font loads from the app, headings and captions use it, and nothing comes from elsewhere', async ({
    page,
    baseURL,
  }) => {
    const urls: string[] = [];
    const fonts: { url: string; status: number }[] = [];
    page.on('request', (request) => urls.push(request.url()));
    page.on('response', (response) => {
      if (new URL(response.url()).pathname.endsWith('.woff2')) {
        fonts.push({ url: response.url(), status: response.status() });
      }
    });
    const family = (selector: string) =>
      page.locator(selector).evaluate((el) => getComputedStyle(el).fontFamily);

    await visitAll(page, async (heading) => {
      await expect(headingOf(page)).toHaveText(heading);
      expect(await family('h1'), heading).toMatch(/^"Source Serif 4"/);
      expect(await family('body'), heading).not.toContain('Source Serif 4');
    });
    expect(await family('.caption')).toMatch(/^"Source Serif 4"/);

    await expect.poll(() => faces(page)).toContain('loaded');
    expect(urls.length).toBeGreaterThan(0);
    expect(foreign(urls, baseURL)).toEqual([]);
    const own = fonts.filter(({ url }) => foreign([url], baseURL).length === 0);
    expect(own.map(({ status }) => status)).toContain(200);
  });

  test('SHELL-7.1: without the font file the headings still show, and nothing comes from elsewhere', async ({
    page,
    baseURL,
  }) => {
    const urls: string[] = [];
    page.on('request', (request) => urls.push(request.url()));
    let aborted = 0;
    await page.route('**/*.woff2', (route) => {
      aborted++;
      return route.abort();
    });
    await visitAll(page, async (heading) => {
      await expect.poll(() => faces(page)).toEqual(['error']);
      await expect(headingOf(page)).toHaveText(heading);
      await expect(headingOf(page)).toBeVisible();
    });
    expect(aborted).toBeGreaterThanOrEqual(1);
    expect(foreign(urls, baseURL)).toEqual([]);
  });
});

test('temporary: fails on purpose, for AC5 of #85', async ({ page }) => {
  await page.goto('/');
  expect(await page.title()).toBe('fails on purpose');
});
