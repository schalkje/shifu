/**
 * VOICE-1 to 4: the voice on the session screen at `/#/session`. Cases and
 * expected values from `docs/changes/58-recorded-voice/test-design.md`, which
 * builds on that of #21. The cue texts and the voices are written here as
 * literals, not imported from the app, so a wrong one in the app fails the
 * tests. Only the names of the clip files are read from the app's list.
 *
 * Every case but VOICE-1.1 s puts a fake in place of the audio element, which
 * logs its calls, or takes audio away. VOICE-1.1 s plays a real recording. Every
 * case on the session page runs on Playwright's controlled clock, paused before
 * the page loads: each step of 250 ms draws one frame of 250 ms, so the session
 * plays only as far as a test steps it.
 *
 * With `SHIFU_EVIDENCE=1` the last tests save pictures of the session to the
 * change folder's `evidence/`, in Chromium; without it they are skipped.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  closeDrawer,
  installClock,
  linkOf,
  openDrawer,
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

/** The spoken cues of the lesson, each once. */
const TEXTS: readonly string[] = [A, C, D, E, F, G, H, I];
const EMMA = 'bf_emma';
const MICHAEL = 'am_michael';

// ---------------------------------------------------------------------------
// The fake audio element
// ---------------------------------------------------------------------------

/** The text of each clip, by the name of its file. */
const CLIPS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(
    (
      JSON.parse(
        readFileSync(new URL('../src/voice/recordings.json', import.meta.url), 'utf8'),
      ) as { clips: Record<string, { file: string }> }
    ).clips,
  ).map(([text, { file }]) => [file, text]),
);

/**
 * One call of the element; `at` is the lesson's `data-time` at that moment.
 * `speak` is `play()` of a clip, `unlock` is `play()` of anything else and
 * `cancel` is `pause()`.
 */
interface Call {
  readonly type: 'cancel' | 'speak' | 'unlock';
  readonly at: string | null;
  readonly text?: string;
  readonly voice?: string;
}

interface FakeAudio {
  readonly calls: Call[];
  /** The paths of the clips asked for with `fetch`. */
  readonly fetched: string[];
  /** The paths of the clips read to their end. */
  readonly read: string[];
  /** The elements made. */
  instances: number;
  /** Finishes the element's clip. */
  end(): void;
  /** Fires the element's `onerror`. */
  fail(): void;
}

type AudioWindow = typeof window & { __audio: FakeAudio };

interface FakeOptions {
  readonly clips: Readonly<Record<string, string>>;
  readonly playThrows: boolean;
  /** The first `play()` of a clip is refused. */
  readonly refuseFirst: boolean;
}

/** Runs in the page, before the app: it must use nothing from outside itself. */
function installFake({ clips, playThrows, refuseFirst }: FakeOptions): void {
  const calls: Call[] = [];
  const fetched: string[] = [];
  const read: string[] = [];
  const at = () => document.querySelector('.lesson')?.getAttribute('data-time') ?? null;
  /** The voice and file of a clip's address, or `null` for any other address. */
  const clipOf = (address: string) => /\/voice\/([^/]+)\/([^/]+)\.mp3$/.exec(address);
  let element: FakeElement | null = null;
  let refuse = refuseFirst;

  class FakeElement {
    paused = true;
    ended = false;
    onended: ((event: unknown) => void) | null = null;
    onerror: ((event: unknown) => void) | null = null;
    private address = '';

    constructor() {
      element = this;
      audio.instances++;
    }

    get src(): string {
      return this.address;
    }

    set src(address: string) {
      this.address = address;
      this.paused = true;
      this.ended = false;
    }

    play(): Promise<void> {
      const clip = clipOf(this.address);
      calls.push(
        clip
          ? { type: 'speak', at: at(), text: clips[clip[2]], voice: clip[1] }
          : { type: 'unlock', at: at() },
      );
      if (playThrows) throw new Error('play');
      if (clip && refuse) {
        refuse = false;
        return Promise.reject(new DOMException('play', 'NotAllowedError'));
      }
      this.paused = false;
      return Promise.resolve();
    }

    pause(): void {
      calls.push({ type: 'cancel', at: at() });
      this.paused = true;
    }
  }

  const audio: FakeAudio = {
    calls,
    fetched,
    read,
    instances: 0,
    end() {
      if (element === null) return;
      element.paused = true;
      element.ended = true;
      element.onended?.({});
    },
    fail: () => element?.onerror?.({}),
  };

  const pathOf = (address: string) => new URL(address, location.href).pathname;
  const realFetch = window.fetch;
  window.fetch = (input, init) => {
    const asked = pathOf(input instanceof Request ? input.url : String(input));
    if (clipOf(asked)) fetched.push(asked);
    return realFetch.call(window, input, init);
  };
  const realArrayBuffer = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function arrayBuffer() {
    const bytes = await realArrayBuffer.call(this);
    if (this.url && clipOf(pathOf(this.url))) read.push(pathOf(this.url));
    return bytes;
  };

  Object.defineProperty(window, 'Audio', { configurable: true, value: FakeElement });
  Object.defineProperty(window, '__audio', { configurable: true, value: audio });
}

/** A browser without audio. Runs in the page. */
function removeAudio(): void {
  Object.defineProperty(window, 'Audio', { configurable: true, value: undefined });
}

/** The log in the notation of the test design: `cancel`, or `speak <text>`. */
const c = 'cancel';
const s = (text: string): string => `speak ${text}`;
const cs = (text: string): string[] => [c, s(text)];
/** Every call, `unlock` too. */
const raw = (calls: readonly Call[]): string[] =>
  calls.map((call) => (call.type === 'speak' ? s(call.text ?? '') : call.type));
const notation = (calls: readonly Call[]): string[] =>
  raw(calls).filter((call) => call !== 'unlock');

/** The calls since the last `takeCalls`, `take` or `takeRaw`. */
const takeCalls = (page: Page): Promise<Call[]> =>
  page.evaluate(() => (window as AudioWindow).__audio.calls.splice(0));
const take = async (page: Page): Promise<string[]> => notation(await takeCalls(page));
const takeRaw = async (page: Page): Promise<string[]> => raw(await takeCalls(page));
const spokenOf = (calls: readonly Call[]): Call[] => calls.filter((call) => call.type === 'speak');

const end = (page: Page): Promise<void> =>
  page.evaluate(() => (window as AudioWindow).__audio.end());
const instancesOf = (page: Page): Promise<number> =>
  page.evaluate(() => (window as AudioWindow).__audio.instances);
/** The voice and text of each clip asked for with `fetch`. */
const fetchedOf = async (page: Page): Promise<{ voice: string; text: string }[]> => {
  const paths = await page.evaluate(() => (window as AudioWindow).__audio.fetched);
  return paths.map((clip) => {
    const [, , voice, file] = clip.split('/');
    return { voice, text: CLIPS[file.replace(/\.mp3$/, '')] };
  });
};
/** Waits until this many clips have been read to their end. */
async function waitForRead(page: Page, count: number): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => (window as AudioWindow).__audio.read.length))
    .toBe(count);
}

/** Puts the page away as a locked phone does, or brings it back. */
const setVisibility = (page: Page, state: 'hidden' | 'visible'): Promise<void> =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => value === 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
const hide = (page: Page): Promise<void> => setVisibility(page, 'hidden');
const show = (page: Page): Promise<void> => setVisibility(page, 'visible');
const pageHide = (page: Page): Promise<void> =>
  page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
  });

// ---------------------------------------------------------------------------
// The real audio element
// ---------------------------------------------------------------------------

interface AudioEvent {
  readonly type: string;
  readonly src: string;
}

type EventsWindow = typeof window & { __events: AudioEvent[] };

/** Records what a real element does. Runs in the page, before the app. */
function watchAudio(): void {
  const events: AudioEvent[] = [];
  const Real = window.Audio;
  function watched(): HTMLAudioElement {
    const element = new Real();
    for (const type of ['playing', 'ended', 'error']) {
      element.addEventListener(type, () => events.push({ type, src: element.src }));
    }
    return element;
  }
  Object.defineProperty(window, 'Audio', { configurable: true, value: watched });
  Object.defineProperty(window, '__events', { configurable: true, value: events });
}

/** The events of clips, not of the silence. */
const clipEvents = async (page: Page): Promise<AudioEvent[]> => {
  const events = await page.evaluate(() => (window as EventsWindow).__events);
  return events.filter(({ src }) => src.includes('/voice/'));
};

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

/** Loads the session page on a paused clock, with whatever audio the test installed. */
async function load(page: Page, theme: ThemeName): Promise<void> {
  await installClock(page);
  await page.emulateMedia({ colorScheme: theme });
  await page.goto('/#/session');
  await firstFrame(page);
}

interface OpenOptions {
  readonly playThrows?: boolean;
  readonly refuseFirst?: boolean;
  readonly theme?: ThemeName;
}

/** Installs the fake on a page, before it loads. */
async function fakeAudio(page: Page, { playThrows = false, refuseFirst = false } = {}) {
  await page.addInitScript(installFake, { clips: CLIPS, playThrows, refuseFirst });
}

/** Installs the fake and loads the session page. */
async function openSession(
  page: Page,
  { theme = 'dark', ...options }: OpenOptions = {},
): Promise<void> {
  await fakeAudio(page, options);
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
    test.slow(); // Steps through the whole lesson: WebKit needs more than 30 s on a busy machine.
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
      expect(call.voice, `${text} at ${t} s`).toBe(EMMA);
    }
  });

  test("VOICE-1.1 q: fetches ahead the lesson's clips in the voice in use", async ({ page }) => {
    await openSession(page);
    await waitForRead(page, TEXTS.length);

    const fetched = await fetchedOf(page);
    expect(fetched.map(({ voice }) => voice)).toEqual(TEXTS.map(() => EMMA));
    expect(fetched.map(({ text }) => text).sort()).toEqual([...TEXTS].sort());
  });

  test('VOICE-1.1 r: the first press unlocks the one element of the app', async ({ page }) => {
    await fakeAudio(page);
    await page.goto('/#/');
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    expect(await takeRaw(page)).toEqual([]);
    await linkOf(page, 'Start lesson 1').click();
    await expect(canvasOf(page)).toBeVisible();
    expect(await takeRaw(page)).toEqual(['unlock']);
    // The silence ends, as a real one does, so that only the unlocking itself holds back another.
    await end(page);
    await linkOf(page, 'Home').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shifu');
    expect(await takeRaw(page)).toEqual([]);
    expect(await instancesOf(page)).toBe(1);

    // A page opened by its address has had no press yet.
    const session = await page.context().newPage();
    await page.close();
    await openSession(session);
    await stepTo(session, 1);
    expect(await takeRaw(session)).toEqual(cs(A));
    await buttonOf(session, 'Pause').click();
    expect(await takeRaw(session)).toEqual([c]);
    await buttonOf(session, 'Play').click();
    expect(await takeRaw(session)).toEqual(['unlock', ...cs(A)]);
    expect(await instancesOf(session)).toBe(1);
  });

  test('VOICE-1.1 s: plays a real recording to its end, and not again', async ({ page }) => {
    const loaded = new Set<string>();
    page.on('requestfinished', (request) => {
      // Not the modules of the dev server, which are under `src/voice/`.
      if (/\/voice\/[^/]+\/[^/]+\.mp3$/.test(request.url())) loaded.add(request.url());
    });
    await page.addInitScript(watchAudio);
    await load(page, 'dark');
    await expect.poll(() => loaded.size).toBe(TEXTS.length);
    await page.evaluate(() => {
      (window as EventsWindow).__events.length = 0;
    });

    // Exit and Play give the cue a new activation, so it is spoken whether or not it was on opening.
    await buttonOf(page, 'Exit').click();
    await buttonOf(page, 'Play').click();
    await step(page, 2);
    await expect
      .poll(async () => (await clipEvents(page)).filter(({ type }) => type === 'ended'), {
        message: 'a clip played to its end',
        timeout: 10_000,
      })
      .toEqual([
        {
          type: 'ended',
          src: expect.stringMatching(/\/voice\/bf_emma\/raise-and-lower-the-arms-[^/]*\.mp3$/),
        },
      ]);

    const before = (await clipEvents(page)).length;
    await buttonOf(page, 'Pause').click();
    await buttonOf(page, 'Play').click();
    // Real time: the clock of the page stands still, so only the sound could go on.
    await page.waitForTimeout(1000);
    const events = await clipEvents(page);
    expect(events.slice(before).filter(({ type }) => type === 'playing')).toEqual([]);
    expect(events.filter(({ type }) => type === 'error')).toEqual([]);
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
    await step(page, 4);
    expect(await take(page)).toEqual([c]);
  });

  test('VOICE-2.2 n: the end of the session stops the speech', async ({ page }) => {
    test.slow(); // Steps through the whole lesson, as 1.1 e does.
    await openSession(page);
    await stepTo(page, 49);

    const last = (await takeCalls(page)).at(-1);
    expect(last?.type).toBe('cancel');
    expect(Number(last?.at)).toBeGreaterThanOrEqual(48.75);
    expect(Number(last?.at)).toBeLessThanOrEqual(49);
  });
});

test.describe('putting the page away', () => {
  /** Opens the session, steps to 7 s, while C is spoken, and takes the log. */
  async function openAtSeven(page: Page): Promise<void> {
    await openSession(page);
    await stepTo(page, 7);
    await take(page);
  }

  const timeOf = (page: Page) => lessonOf(page).getAttribute('data-time');
  const expectState = (page: Page, state: string) =>
    expect(lessonOf(page)).toHaveAttribute('data-state', state);

  test('VOICE-2.3 a: closing the page pauses the session and stops the speech', async ({
    page,
  }) => {
    await openAtSeven(page);

    await pageHide(page);
    expect(await take(page)).toEqual([c]);
    await expectState(page, 'paused');
    await step(page, 4);
    expect(await take(page)).toEqual([]);
    await buttonOf(page, 'Play').click();
    expect(await take(page)).toEqual(cs(C));
  });

  test('VOICE-2.3 b: hiding the page pauses the session and stops the speech', async ({ page }) => {
    await openAtSeven(page);

    await hide(page);
    expect(await take(page)).toEqual([c]);
    await expectState(page, 'paused');
    const time = await timeOf(page);
    await step(page, 4);
    expect(await timeOf(page)).toBe(time);
    expect(await take(page)).toEqual([]);
  });

  test('VOICE-2.3 c: hiding a paused session changes nothing', async ({ page }) => {
    await openAtSeven(page);
    await buttonOf(page, 'Pause').click();
    await take(page);

    await hide(page);
    expect(await take(page)).toEqual([]);
    await expectState(page, 'paused');
  });

  test('VOICE-2.3 d: back on the page it stays paused until Play', async ({ page }) => {
    await openAtSeven(page);
    await hide(page);
    await take(page);
    const time = await timeOf(page);

    await show(page);
    await step(page, 4);
    expect(await take(page)).toEqual([]);
    await expectState(page, 'paused');
    expect(await timeOf(page)).toBe(time);

    await buttonOf(page, 'Play').click();
    expect(await take(page)).toEqual(cs(C));
    await expectState(page, 'playing');
  });

  test('VOICE-2.3 e: hiding and then closing stops the speech once', async ({ page }) => {
    await openAtSeven(page);

    await hide(page);
    await pageHide(page);
    expect(await take(page)).toEqual([c]);
    await expectState(page, 'paused');
  });

  test('VOICE-2.3 f: a page that is shown while playing goes on', async ({ page }) => {
    await openAtSeven(page);

    await show(page);
    expect(await take(page)).toEqual([]);
    await expectState(page, 'playing');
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
  const selected = (page: Page) => expect(voiceOf(page));

  test('VOICE-3.2 h: the chosen voice speaks the next cue and is remembered', async ({ page }) => {
    await openSession(page);
    await stepTo(page, 1);
    await openDrawer(page);
    const options = voiceOf(page).getByRole('option');
    await expect(options).toHaveText(['Emma (UK)', 'Heart (US)', 'Michael (US)']);
    expect(
      await options.evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value)),
    ).toEqual([EMMA, 'af_heart', MICHAEL]);
    await selected(page).toHaveValue(EMMA);
    await take(page);

    await voiceOf(page).selectOption(MICHAEL);
    await selected(page).toHaveValue(MICHAEL);
    expect(await take(page)).toEqual([]);
    await stepTo(page, 5);
    const spoken = spokenOf(await takeCalls(page));
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: C, voice: MICHAEL });

    await reopen(page);
    await openDrawer(page);
    await selected(page).toHaveValue(MICHAEL);
    const again = spokenOf(await takeCalls(page));
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ text: A, voice: MICHAEL });
  });

  test("VOICE-3.2 n: choosing a voice fetches the lesson's clips in it", async ({ page }) => {
    await openSession(page);
    await waitForRead(page, TEXTS.length);
    await take(page);

    await openDrawer(page);
    await voiceOf(page).selectOption(MICHAEL);
    await waitForRead(page, 2 * TEXTS.length);
    const more = (await fetchedOf(page)).slice(TEXTS.length);
    expect(more.map(({ voice }) => voice)).toEqual(TEXTS.map(() => MICHAEL));
    expect(more.map(({ text }) => text).sort()).toEqual([...TEXTS].sort());
    expect(await take(page)).toEqual([]);
  });

  test('VOICE-3.2 o: a stored voice that is not listed gives the default', async ({ page }) => {
    const stored = '{"version":1,"muted":false,"voiceURI":"urn:ben"}';
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: SETTINGS_KEY,
      value: stored,
    });
    await openSession(page);
    await openDrawer(page);
    await selected(page).toHaveValue(EMMA);
    const spoken = spokenOf(await takeCalls(page));
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: A, voice: EMMA });
    expect(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)).toBe(stored);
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

  test('VOICE-3.2 j: Tab goes from Exit to Mute, More and Voice, before the camera', async ({
    page,
  }) => {
    await openSession(page);
    await buttonOf(page, 'Exit').focus();
    await page.keyboard.press('Tab');
    await expect(muteOf(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(buttonOf(page, 'More')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(voiceOf(page)).toBeFocused();
    expect(await isBeforeRotation(page, muteOf(page))).toBe(true);
    expect(await isBeforeRotation(page, voiceOf(page))).toBe(true);
  });
});

test.describe('no speech', () => {
  test('VOICE-4.1 h: without audio the session plays with captions', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await page.addInitScript(removeAudio);
    await load(page, 'dark');
    await expectCaptionsToSeven(page);
    await openDrawer(page);
    await expectNoVoiceControls(page);
    expect(errors).toEqual([]);
  });

  test('VOICE-4.1 k: a play that throws shows no error', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await openSession(page, { playThrows: true });
    await expectCaptionsToSeven(page);
    await expect(muteOf(page)).toBeVisible();
    // It did throw: both cues were tried.
    expect((await take(page)).filter((call) => call !== c)).toEqual([s(A), s(C)]);
    expect(errors).toEqual([]);
  });

  async function expectNoErrorShown(page: Page): Promise<void> {
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText(/error|not.?allowed|failed/i)).toHaveCount(0);
  }

  test('VOICE-4.1 l: a refused play shows no error and the next cue is tried', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await openSession(page, { refuseFirst: true });
    await stepTo(page, 5);
    expect(await take(page)).toContain(s(C));
    await expect(captionOf(page)).toHaveText(C);
    await expectNoErrorShown(page);
    expect(errors).toEqual([]);
  });

  test('VOICE-4.1 r: clips that do not load show no error', async ({ page }) => {
    const errors = pageErrorsOf(page);
    await page.route('**/voice/*/*.mp3', (route) => route.abort());
    await openSession(page);
    await page.evaluate(() => (window as AudioWindow).__audio.fail());
    await stepTo(page, 5);
    expect(await take(page)).toContain(s(C));
    await expect(captionOf(page)).toHaveText(C);
    expect(errors).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

test.describe('evidence', () => {
  test.skip(process.env.SHIFU_EVIDENCE !== '1', 'Set SHIFU_EVIDENCE=1 to save the pictures');
  test.skip(({ browserName }) => browserName !== 'chromium', 'The pictures are of Chromium');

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
      await openDrawer(page);
      await expect(voiceOf(page)).toHaveValue(EMMA);
      await closeDrawer(page);
      if (muted) await muteOf(page).click();
      await expect(muteOf(page)).toHaveAttribute('aria-pressed', String(muted));
      await waitForFigure(page, theme);
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      // The config file is in app/; the change folder is beside app/.
      const file = path.resolve(
        path.dirname(testInfo.config.configFile ?? ''),
        '../docs/changes/58-recorded-voice/evidence',
        name,
      );
      await page.screenshot({ path: file, fullPage: true });
    });
  }
});
