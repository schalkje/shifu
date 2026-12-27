/**
 * VOICE-1 to 4: the voice on the session screen at `/#/session`. Cases and
 * expected values from `docs/changes/21-voice-cues/test-design.md`; the texts
 * and the voices are written here as literals, not imported from the app, so a
 * wrong one in the app fails the tests.
 *
 * No case uses the browser's own voices: every test installs a fake synthesiser
 * that logs its calls, or takes speech away. Every case runs on Playwright's
 * controlled clock, paused before the page loads: each step of 250 ms draws one
 * frame of 250 ms, so the session plays only as far as a test steps it.
 *
 * With `SHIFU_EVIDENCE=1` the last tests save pictures of the session to the
 * change folder's `evidence/`; without it they are skipped.
 */

import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  buttonOf,
  canvasOf,
  installClock,
  linkOf,
  rotationOf,
  type ThemeName,
  waitForFigure,
} from './helpers';

const A = 'Raise and lower the arms.';
const B = 'Watch the figure first.';
const C = 'Breathe in as the arms rise.';
const D = 'Keep the shoulders relaxed.';
const E = 'Breathe softly.';
const F = 'Follow the figure.';
const G = 'Breathe in, arms up.';
const H = 'Breathe out, arms down.';
const I = 'Stand still.';

const STEP_MS = 250;
/** Twice the steps of the whole lesson (49 s), so a stopped clock fails instead of looping. */
const MAX_STEPS = 400;
const SETTINGS_KEY = 'shifu.voice';

// ---------------------------------------------------------------------------
// The fake synthesiser
// ---------------------------------------------------------------------------

interface FakeVoice {
  readonly voiceURI: string;
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
}

const voice = (
  voiceURI: string,
  name: string,
  lang: string,
  localService = true,
  isDefault = false,
): FakeVoice => ({ voiceURI, name, lang, localService, default: isDefault });

const ANNA = voice('urn:anna', 'Anna', 'en-GB');
const BEN = voice('urn:ben', 'Ben', 'en-US', true, true);
const AARON = voice('urn:aaron', 'Aaron', 'en_AU', false);
const DAAN = voice('urn:daan', 'Daan', 'nl-NL');
/** In the order the fake is given them. */
const VOICES: readonly FakeVoice[] = [AARON, DAAN, BEN, ANNA];

/** One call of the synthesiser; `at` is the lesson's `data-time` at that moment. */
interface Call {
  readonly type: 'cancel' | 'speak';
  readonly at: string | null;
  readonly text?: string;
  readonly voiceURI?: string | null;
  readonly lang?: string;
  readonly rate?: number;
}

interface Speech {
  readonly calls: Call[];
  setVoices(voices: readonly FakeVoice[]): void;
  /** Fires `end` on the last utterance. */
  end(): void;
  /** Fires `error` on the last utterance, if it listens. */
  fail(error: string): void;
}

type SpeechWindow = typeof window & { __speech: Speech };

interface FakeOptions {
  readonly voices: readonly FakeVoice[];
  readonly speakThrows: boolean;
}

/** Runs in the page, before the app: it must use nothing from outside itself. */
function installFake({ voices: initial, speakThrows }: FakeOptions): void {
  class Utterance {
    voice: FakeVoice | null = null;
    lang = '';
    rate = 0;
    onend: ((event: unknown) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    constructor(readonly text: string) {}
  }

  let voices = initial.map((v) => Object.freeze({ ...v }));
  const listeners = new Set<() => void>();
  const calls: Call[] = [];
  let last: Utterance | null = null;
  const at = () => document.querySelector('.lesson')?.getAttribute('data-time') ?? null;

  const synthesiser = {
    getVoices: () => voices,
    speak(utterance: Utterance) {
      calls.push({
        type: 'speak',
        at: at(),
        text: utterance.text,
        voiceURI: utterance.voice?.voiceURI ?? null,
        lang: utterance.lang,
        rate: utterance.rate,
      });
      last = utterance;
      if (speakThrows) throw new Error('speak');
    },
    cancel() {
      calls.push({ type: 'cancel', at: at() });
    },
    addEventListener(_type: string, listener: () => void) {
      listeners.add(listener);
    },
    removeEventListener(_type: string, listener: () => void) {
      listeners.delete(listener);
    },
  };

  const speech: Speech = {
    calls,
    setVoices(list) {
      voices = list.map((v) => Object.freeze({ ...v }));
      for (const listener of [...listeners]) listener();
    },
    end: () => last?.onend?.({}),
    fail: (error) => last?.onerror?.({ error }),
  };

  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesiser });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: Utterance,
  });
  Object.defineProperty(window, '__speech', { configurable: true, value: speech });
}

/** A browser without speech. Runs in the page. */
function removeSpeech(): void {
  for (const name of ['speechSynthesis', 'SpeechSynthesisUtterance']) {
    Object.defineProperty(window, name, { configurable: true, value: undefined });
  }
}

/** The log in the notation of the test design: `cancel`, or `speak <text>`. */
const c = 'cancel';
const s = (text: string): string => `speak ${text}`;
const cs = (text: string): string[] => [c, s(text)];
const notation = (calls: readonly Call[]): string[] =>
  calls.map((call) => (call.type === 'cancel' ? c : s(call.text ?? '')));

/** The calls since the last `takeCalls` or `take`. */
const takeCalls = (page: Page): Promise<Call[]> =>
  page.evaluate(() => (window as SpeechWindow).__speech.calls.splice(0));
const take = async (page: Page): Promise<string[]> => notation(await takeCalls(page));

const end = (page: Page): Promise<void> =>
  page.evaluate(() => (window as SpeechWindow).__speech.end());
const setVoices = (page: Page, voices: readonly FakeVoice[]): Promise<void> =>
  page.evaluate((list) => (window as SpeechWindow).__speech.setVoices(list), voices);

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

const lessonOf = (page: Page): Locator => page.locator('.lesson');
/** The caption line: the page's only status region. */
const captionOf = (page: Page): Locator => page.getByRole('status');
const muteOf = (page: Page): Locator => buttonOf(page, 'Mute');
const voiceOf = (page: Page): Locator => page.getByRole('combobox', { name: 'Voice', exact: true });

async function lessonTime(page: Page): Promise<number> {
  return Number(await lessonOf(page).getAttribute('data-time'));
}

/** One frame of 250 ms. */
async function step(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(STEP_MS);
}

/** Steps until the session's time is at least `t` seconds. */
async function stepTo(page: Page, t: number): Promise<void> {
  for (let i = 0; i < MAX_STEPS; i++) {
    if ((await lessonTime(page)) >= t) return;
    await step(page);
  }
  throw new Error(`The lesson did not reach ${t} s; it stands at ${await lessonTime(page)} s.`);
}

/** Waits for the session screen and draws its first frame, whose step is 0. */
async function firstFrame(page: Page): Promise<void> {
  await expect(canvasOf(page)).toBeVisible();
  await expect(lessonOf(page)).toBeVisible();
  await step(page);
}

/** Loads the session page on a paused clock, with whatever speech the test installed. */
async function load(page: Page, theme: ThemeName): Promise<void> {
  await installClock(page);
  await page.emulateMedia({ colorScheme: theme });
  await page.goto('/#/session');
  await firstFrame(page);
}

interface OpenOptions {
  readonly voices?: readonly FakeVoice[];
  readonly speakThrows?: boolean;
  readonly theme?: ThemeName;
}

/** Installs the fake and loads the session page. */
async function openSession(
  page: Page,
  { voices = VOICES, speakThrows = false, theme = 'dark' }: OpenOptions = {},
): Promise<void> {
  await page.addInitScript(installFake, { voices, speakThrows });
  await load(page, theme);
}

/** Reloads the session page; the fake and its log start anew, the storage stays. */
async function reopen(page: Page): Promise<void> {
  await page.reload();
  await firstFrame(page);
}

function pageErrorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** The session plays with its captions: A at 1 s and C at 7 s (VOICE-4.1 h). */
async function expectCaptionsToSeven(page: Page): Promise<void> {
  await stepTo(page, 1);
  await expect(captionOf(page)).toHaveText(A);
  await stepTo(page, 7);
  await expect(captionOf(page)).toHaveText(C);
  await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
}

async function expectNoVoiceControls(page: Page): Promise<void> {
  await expect(muteOf(page)).toHaveCount(0);
  await expect(voiceOf(page)).toHaveCount(0);
}

// ---------------------------------------------------------------------------
// The cases
// ---------------------------------------------------------------------------

test.describe('spoken cues', () => {
  test('VOICE-1.1 e: speaks every spoken cue once, when it starts', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 49);
    const calls = await takeCalls(page);

    const cues: readonly (readonly [number, string])[] = [
      [0, A],
      [5, C],
      [10, D],
      [14, C],
      [19, D],
      [21.5, E],
      [24, F],
      [26, G],
      [30, H],
      [34, I],
      [37, F],
      [39, G],
      [43, H],
      [47, I],
    ];
    const spoken = calls.flatMap((call, i) =>
      call.type === 'speak' ? [{ call, before: calls[i - 1]?.type }] : [],
    );
    expect(spoken.map(({ call }) => call.text)).toEqual(cues.map(([, text]) => text));
    expect(spoken.map(({ call }) => call.text)).not.toContain(B);
    expect(spoken[0].call.at).toBe('0.00');
    for (const [i, [t, text]] of cues.entries()) {
      const { call, before } = spoken[i];
      expect(before, `before ${text}`).toBe('cancel');
      expect(Number(call.at), `${text} at ${t} s`).toBeGreaterThanOrEqual(t - 0.25);
      expect(Number(call.at), `${text} at ${t} s`).toBeLessThanOrEqual(t);
      expect(call, `${text} at ${t} s`).toMatchObject({
        voiceURI: 'urn:ben',
        lang: 'en-US',
        rate: 1,
      });
    }
  });
});

test.describe('speech stops with the session', () => {
  test('VOICE-2.1 i: pause cuts a cue off and resume says it again, unless finished', async ({
    page,
  }) => {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);

    await buttonOf(page, 'Pause').click();
    expect(await take(page)).toEqual([c]);
    await step(page, 4);
    expect(await take(page)).toEqual([]);
    await buttonOf(page, 'Play').click();
    expect(await take(page)).toEqual(cs(C));

    await end(page);
    await buttonOf(page, 'Pause').click();
    expect(await take(page)).toEqual([c]);
    await buttonOf(page, 'Play').click();
    expect(await take(page)).toEqual([]);
  });

  test('VOICE-2.2 j: Next stops the speech and the new segment speaks', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);

    await buttonOf(page, 'Next').click();
    expect(await take(page)).toEqual([c]);
    await step(page, 8);
    expect(await take(page)).toEqual(cs(E));
  });

  test('VOICE-2.2 k: Back stops the speech and the segment speaks again', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);

    await buttonOf(page, 'Back').click();
    expect(await take(page)).toEqual([c]);
    await step(page, 8);
    expect(await take(page)).toEqual(cs(C));
  });

  test('VOICE-2.2 l: Exit stops the speech until Play', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);

    await buttonOf(page, 'Exit').click();
    expect(await take(page)).toEqual([c]);
    await step(page, 4);
    expect(await take(page)).toEqual([]);
    await buttonOf(page, 'Play').click();
    await step(page, 2);
    expect(await take(page)).toEqual(cs(A));
  });

  test('VOICE-2.2 m: leaving for Home stops the speech for good', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);

    await linkOf(page, 'Home').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
    await expect(lessonOf(page)).toHaveCount(0);
    expect(await take(page)).toEqual([c]);
    await setVoices(page, [ANNA]);
    await step(page, 4);
    expect(await take(page)).toEqual([]);
  });

  test('VOICE-2.2 n: the end of the session stops the speech', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 49);

    const last = (await takeCalls(page)).at(-1);
    expect(last?.type).toBe('cancel');
    expect(Number(last?.at)).toBeGreaterThanOrEqual(48.75);
    expect(Number(last?.at)).toBeLessThanOrEqual(49);
  });

  test('VOICE-2.2 o: putting the page away pauses the session and stops the speech', async ({
    page,
  }) => {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);

    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    expect(await take(page)).toEqual([c]);
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'paused');
    await step(page, 4);
    expect(await take(page)).toEqual([]);
    await buttonOf(page, 'Play').click();
    expect(await take(page)).toEqual(cs(C));
  });
});

test.describe('mute', () => {
  test('VOICE-3.1 m: Mute stops the speech and keeps the captions', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 1);
    await take(page);

    await muteOf(page).click();
    await expect(muteOf(page)).toHaveAttribute('aria-pressed', 'true');
    expect(await take(page)).toEqual([c]);
    await stepTo(page, 7);
    await expect(captionOf(page)).toHaveText(C);
    await stepTo(page, 15);
    await expect(captionOf(page)).toHaveText(C);
    expect(await take(page)).toEqual([]);
  });

  test('VOICE-3.1 n: Mute is remembered after a reload, and unmuting speaks', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 1);
    await muteOf(page).click();
    await expect(muteOf(page)).toHaveAttribute('aria-pressed', 'true');

    await reopen(page);
    await stepTo(page, 5);
    await expect(muteOf(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(captionOf(page)).toHaveText(C);
    expect(await take(page)).toEqual([]);

    await muteOf(page).click();
    await expect(muteOf(page)).toHaveAttribute('aria-pressed', 'false');
    expect(await take(page)).toEqual(cs(C));
  });

  test('VOICE-3.1 o: Mute pressed twice speaks the cue from its start', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 1);
    await take(page);

    await muteOf(page).click();
    expect(await take(page)).toEqual([c]);
    await muteOf(page).click();
    expect(await take(page)).toEqual(cs(A));
    const stored = await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY);
    expect(JSON.parse(stored ?? 'null')).toMatchObject({ muted: false });
  });
});

test.describe('choosing a voice', () => {
  test('VOICE-3.2 h: the chosen voice speaks the next cue and is remembered', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 1);
    const options = voiceOf(page).getByRole('option');
    await expect(options).toHaveText(['Anna', 'Ben', 'Aaron']);
    expect(
      await options.evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value)),
    ).toEqual(['urn:anna', 'urn:ben', 'urn:aaron']);
    await expect(voiceOf(page)).toHaveValue('urn:ben');
    await take(page);

    await voiceOf(page).selectOption('urn:aaron');
    await expect(voiceOf(page)).toHaveValue('urn:aaron');
    expect(await take(page)).toEqual([]);
    await stepTo(page, 5);
    const spoken = (await takeCalls(page)).filter((call) => call.type === 'speak');
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: C, voiceURI: 'urn:aaron', lang: 'en_AU' });

    await reopen(page);
    await expect(voiceOf(page)).toHaveValue('urn:aaron');
    const again = (await takeCalls(page)).filter((call) => call.type === 'speak');
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ text: A, voiceURI: 'urn:aaron' });
  });

  test('VOICE-3.2 i: one English voice gives no choice', async ({ page }) => {
    await openSession(page, { voices: [BEN, DAAN] });
    await expect(muteOf(page)).toBeVisible();
    await expect(voiceOf(page)).toHaveCount(0);
    const spoken = (await takeCalls(page)).filter((call) => call.type === 'speak');
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: A, voiceURI: 'urn:ben' });
  });

  /** Whether the element comes before the Rotation slider in the document. */
  async function isBeforeRotation(page: Page, element: Locator): Promise<boolean> {
    const rotation = await rotationOf(page).elementHandle();
    return element.evaluate(
      (node, other) =>
        other !== null &&
        (node.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      rotation,
    );
  }

  test('VOICE-3.2 j: Tab goes from Exit to Mute and Voice, before the camera', async ({ page }) => {
    await openSession(page);
    await buttonOf(page, 'Exit').focus();
    await page.keyboard.press('Tab');
    await expect(muteOf(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(voiceOf(page)).toBeFocused();
    expect(await isBeforeRotation(page, muteOf(page))).toBe(true);
    expect(await isBeforeRotation(page, voiceOf(page))).toBe(true);
  });

  test('VOICE-3.2 j: with one voice, Tab goes from Exit to Mute', async ({ page }) => {
    await openSession(page, { voices: [BEN] });
    await buttonOf(page, 'Exit').focus();
    await page.keyboard.press('Tab');
    await expect(muteOf(page)).toBeFocused();
    await expect(voiceOf(page)).toHaveCount(0);
    expect(await isBeforeRotation(page, muteOf(page))).toBe(true);
  });
});

test.describe('no speech', () => {
  test('VOICE-4.1 h: without speech the session plays with captions', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await page.addInitScript(removeSpeech);
    await load(page, 'dark');
    await expectCaptionsToSeven(page);
    await expectNoVoiceControls(page);
    expect(errors).toEqual([]);
  });

  test('VOICE-4.1 i: without an English voice nothing is spoken', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await openSession(page, { voices: [DAAN] });
    await expectCaptionsToSeven(page);
    await expectNoVoiceControls(page);
    expect((await take(page)).filter((call) => call !== c)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('VOICE-4.1 j: voices that arrive late bring the controls and speak', async ({ page }) => {
    await openSession(page, { voices: [] });
    await stepTo(page, 1);
    await expect(captionOf(page)).toHaveText(A);
    await expectNoVoiceControls(page);
    expect(await take(page)).toEqual([]);

    await setVoices(page, VOICES);
    await expect(muteOf(page)).toBeVisible();
    await expect(voiceOf(page)).toBeVisible();
    expect(await take(page)).toEqual(cs(A));
  });

  test('VOICE-4.1 k: a speak that throws shows no error', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await openSession(page, { speakThrows: true });
    await expectCaptionsToSeven(page);
    await expect(muteOf(page)).toBeVisible();
    // It did throw: both cues were tried.
    expect((await take(page)).filter((call) => call !== c)).toEqual([s(A), s(C)]);
    expect(errors).toEqual([]);
  });

  test('VOICE-4.1 l: a refused utterance shows no error and the next cue is tried', async ({
    page,
  }) => {
    const errors = pageErrorsOf(page);
    await openSession(page);
    await page.evaluate(() => (window as SpeechWindow).__speech.fail('not-allowed'));
    await stepTo(page, 5);
    expect(await take(page)).toContain(s(C));
    await expect(captionOf(page)).toHaveText(C);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText(/error|not.?allowed|failed/i)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

test.describe('evidence', () => {
  test.skip(process.env.SHIFU_EVIDENCE !== '1', 'Set SHIFU_EVIDENCE=1 to save the pictures');

  const PICTURES = [
    { width: 390, height: 844, theme: 'light', muted: false },
    { width: 844, height: 390, theme: 'light', muted: false },
    { width: 1440, height: 900, theme: 'dark', muted: false },
    { width: 1440, height: 900, theme: 'dark', muted: true },
  ] as const;

  for (const { width, height, theme, muted } of PICTURES) {
    const name = `voice-${muted ? 'muted-' : ''}${width}x${height}-${theme}.png`;
    test(`VOICE-3.1: a picture of the session, ${name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height });
      await openSession(page, { theme });
      await stepTo(page, 7);
      await expect(captionOf(page)).toHaveText(C);
      await expect(voiceOf(page)).toHaveValue('urn:ben');
      if (muted) await muteOf(page).click();
      await expect(muteOf(page)).toHaveAttribute('aria-pressed', String(muted));
      await waitForFigure(page, theme);
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      // The config file is in app/; the change folder is beside app/.
      const file = path.resolve(
        path.dirname(testInfo.config.configFile ?? ''),
        '../docs/changes/21-voice-cues/evidence',
        name,
      );
      await page.screenshot({ path: file, fullPage: true });
    });
  }
});
