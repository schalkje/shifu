/**
 * A fake audio element in place of the real one, which logs its calls and the
 * clips the app asks for, so that no sound is needed to know what is spoken.
 * `voice.spec.ts` and `lesson-1.spec.ts` install it with `addInitScript`. Only
 * the names of the clip files are read from the app's list.
 */

import { readFileSync } from 'node:fs';
import type { Page } from './fixtures';

/** The text of each clip, by the name of its file. */
export const CLIPS: Readonly<Record<string, string>> = Object.fromEntries(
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
export interface Call {
  readonly type: 'cancel' | 'speak' | 'unlock';
  readonly at: string | null;
  readonly text?: string;
  readonly voice?: string;
}

export interface FakeAudio {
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

export type AudioWindow = typeof window & { __audio: FakeAudio };

export interface FakeOptions {
  readonly clips: Readonly<Record<string, string>>;
  readonly playThrows: boolean;
  /** The first `play()` of a clip is refused. */
  readonly refuseFirst: boolean;
}

/** Runs in the page, before the app: it must use nothing from outside itself. */
export function installFake({ clips, playThrows, refuseFirst }: FakeOptions): void {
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

/** The voice and text of each clip asked for with `fetch`. */
export const fetchedOf = async (page: Page): Promise<{ voice: string; text: string }[]> => {
  const paths = await page.evaluate(() => (window as AudioWindow).__audio.fetched);
  return paths.map((clip) => {
    const [, , voice, file] = clip.split('/');
    return { voice, text: CLIPS[file.replace(/\.mp3$/, '')] };
  });
};
