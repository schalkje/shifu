/**
 * Playwright's `test` for every spec, which makes the pages silent on the
 * computer's speakers. Specs import `test` and `expect` from here, not from
 * `@playwright/test`.
 *
 * Headless Chromium is started with `--mute-audio`. WebKit has no such switch,
 * and neither has a headed run, so every real audio element gets volume 0 as it
 * is made. Not `muted`: a muted element may play without a press, which would
 * hide an autoplay fault. It plays and fires its events as before.
 *
 * The script is each context's, so it is in every page, and runs before a
 * page's own: a fake `Audio`, or none, replaces what it installs.
 */

import { type Browser, test as base } from '@playwright/test';

export { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

/** Runs in the page, before the app: it must use nothing from outside itself. */
function silenceAudio(): void {
  const Real = window.Audio;
  // A browser without audio stays one.
  if (!Real) return;
  // biome-ignore lint/complexity/useArrowFunction: `new Audio()` cannot call an arrow.
  const silent = function (src?: string): HTMLAudioElement {
    // `new Audio(undefined)` would ask for the address "undefined".
    const element = src === undefined ? new Real() : new Real(src);
    element.volume = 0;
    return element;
  };
  silent.prototype = Real.prototype;
  Object.defineProperty(window, 'Audio', { configurable: true, writable: true, value: silent });
}

export const test = base.extend<object, { browser: Browser }>({
  // At the browser, so that a context a test makes itself is silent too. Its
  // `newPage`, and the `context` and `page` fixtures, make theirs here as well.
  browser: [
    async ({ browser }, use) => {
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (options) => {
        const context = await newContext(options);
        await context.addInitScript(silenceAudio);
        return context;
      };
      await use(browser);
      browser.newContext = newContext;
    },
    { scope: 'worker' },
  ],
});
