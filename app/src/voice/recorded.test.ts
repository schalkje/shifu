// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createRecordedSynthesiser, type FetchClip, unlockOnFirstPress } from './recorded';
import type { AudioElement, Recordings, VoiceInfo, VoiceUtterance } from './types';

/** The made-up list of the test design. */
const RECORDINGS: Recordings = {
  voices: [
    { id: 'bf_emma', name: 'Emma (UK)', lang: 'en-GB' },
    { id: 'af_heart', name: 'Heart (US)', lang: 'en-US' },
    { id: 'am_michael', name: 'Michael (US)', lang: 'en-US' },
  ],
  clips: {
    'One.': { file: 'one-00000001', seconds: { bf_emma: 1, af_heart: 1.2, am_michael: 1.1 } },
    'Two.': { file: 'two-00000002', seconds: { bf_emma: 2, af_heart: 2, am_michael: 2 } },
  },
};

const E1 = '/app/voice/bf_emma/one-00000001.mp3';
const E2 = '/app/voice/bf_emma/two-00000002.mp3';
const H1 = '/app/voice/af_heart/one-00000001.mp3';
const H2 = '/app/voice/af_heart/two-00000002.mp3';
const M1 = '/app/voice/am_michael/one-00000001.mp3';
const M2 = '/app/voice/am_michael/two-00000002.mp3';
/** The address of the silence. */
const S = '/app/silence.wav';

const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** A fake of the audio element, with one log of what is done to it. */
function fakeAudio() {
  const log: string[] = [];
  let src = '';
  let paused = true;
  let ended = false;
  let throwing = false;
  let pending: { resolve(): void; reject(error: Error): void } | null = null;

  function reject(name: string): void {
    const promise = pending;
    pending = null;
    promise?.reject(Object.assign(new Error(name), { name }));
  }

  const element: AudioElement = {
    get src() {
      return src;
    },
    set src(value: string) {
      log.push(`src ${value}`);
      src = value;
      paused = true;
      ended = false;
      reject('AbortError');
    },
    get paused() {
      return paused;
    },
    get ended() {
      return ended;
    },
    onended: null,
    onerror: null,
    play() {
      log.push('play');
      if (throwing) {
        throw new Error('play');
      }
      paused = false;
      return new Promise<void>((resolve, rejectPlay) => {
        pending = { resolve, reject: rejectPlay };
      });
    },
    pause() {
      log.push('pause');
      paused = true;
      reject('AbortError');
    },
  };

  return {
    element,
    /** The calls since the last `take`. */
    take: (): string[] => log.splice(0),
    throwOnPlay(): void {
      throwing = true;
    },
    async start(): Promise<void> {
      pending?.resolve();
      pending = null;
      await wait();
    },
    finish(): void {
      paused = true;
      ended = true;
      element.onended?.({} as never);
    },
    fail(): void {
      element.onerror?.({} as never);
    },
    async refuse(name: string): Promise<void> {
      paused = true;
      reject(name);
      await wait();
    },
  };
}

/** A fake of `fetch`: every call stays pending until the test answers it. */
function fakeFetch() {
  const calls: {
    url: string;
    signal: AbortSignal;
    answer(ok: boolean): void;
    reject(): void;
  }[] = [];
  /** The addresses whose body was read. */
  const reads: string[] = [];
  const fetch: FetchClip = (url, { signal }) =>
    new Promise((resolve, reject) => {
      calls.push({
        url,
        signal,
        answer: (ok) =>
          resolve({
            ok,
            arrayBuffer: async () => {
              reads.push(url);
              return new ArrayBuffer(1);
            },
          }),
        reject: () => reject(new TypeError('Failed to fetch')),
      });
    });

  function last(url: string) {
    const call = [...calls].reverse().find((made) => made.url === url);
    if (call === undefined) {
      throw new Error(`Not fetched: ${url}`);
    }
    return call;
  }

  return {
    fetch,
    calls,
    reads,
    urls: (): string[] => calls.map(({ url }) => url),
    aborted: (url: string): boolean => last(url).signal.aborted,
    async answer(url: string, ok = true): Promise<void> {
      last(url).answer(ok);
      await wait();
    },
    async reject(url: string): Promise<void> {
      last(url).reject();
      await wait();
    },
  };
}

function setup() {
  const audio = fakeAudio();
  const net = fakeFetch();
  const player = createRecordedSynthesiser({
    recordings: RECORDINGS,
    audio: audio.element,
    texts: ['One.', 'Two.', 'One.', 'Gone.'],
    baseUrl: '/app/',
    fetch: net.fetch,
  });
  const emma = player.getVoices()[0];

  /** Speaks a text; returns its utterance, with a spy as `onend`. */
  function speak(text: string, voice: VoiceInfo | null = emma) {
    const onend = vi.fn();
    const utterance: VoiceUtterance = { text, voice, lang: '', rate: 1, onend };
    player.speak(utterance);
    return { onend };
  }

  return { audio, net, player, speak, emma };
}

/** The unlocking on a target of its own. */
function unlocking(audio = fakeAudio()) {
  const target = new EventTarget();
  const remove = unlockOnFirstPress({ target, audio: audio.element, silence: S });
  return {
    audio,
    remove,
    click: (): void => {
      target.dispatchEvent(new Event('click'));
    },
    key: (key: string): void => {
      target.dispatchEvent(Object.assign(new Event('keydown'), { key }));
    },
  };
}

describe('the player plays each cue once', () => {
  it('VOICE-1.1 f: plays the recording and ends the cue once, when it ends', () => {
    const { audio, speak } = setup();

    const one = speak('One.');
    expect(audio.take()).toEqual([`src ${E1}`, 'play']);
    expect(one.onend).not.toHaveBeenCalled();
    audio.finish();

    expect(one.onend).toHaveBeenCalledTimes(1);
    expect(audio.take()).toEqual([]);
  });

  it('VOICE-1.1 g: a late or early end finishes no cue', () => {
    const { audio, player, speak } = setup();
    const one = speak('One.');
    const late = audio.element.onended;
    expect(late).not.toBeNull();
    player.cancel();
    const two = speak('Two.');

    late?.({} as never);
    expect(audio.element.ended).toBe(false);
    audio.element.onended?.({} as never);
    expect(one.onend).not.toHaveBeenCalled();
    expect(two.onend).not.toHaveBeenCalled();
    audio.finish();

    expect(one.onend).not.toHaveBeenCalled();
    expect(two.onend).toHaveBeenCalledTimes(1);
    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause', `src ${E2}`, 'play']);
  });

  it('VOICE-1.1 g: a late end of an older clip of the same text finishes no cue', () => {
    const { audio, player, speak } = setup();
    const first = speak('One.');
    const late = audio.element.onended;
    player.cancel();
    const second = speak('One.');
    audio.finish();

    // The address and `ended` are now as they were for the first clip.
    late?.({} as never);

    expect(first.onend).not.toHaveBeenCalled();
    expect(second.onend).toHaveBeenCalledTimes(1);
    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause', `src ${E1}`, 'play']);
  });

  it('VOICE-1.1 h: a cancelled cue never ends', () => {
    const { audio, player, speak } = setup();
    const one = speak('One.');
    expect(audio.take()).toEqual([`src ${E1}`, 'play']);

    player.cancel();
    audio.finish();
    player.cancel();

    expect(audio.take()).toEqual(['pause', 'pause']);
    expect(audio.element.onended).toBeNull();
    expect(audio.element.onerror).toBeNull();
    expect(one.onend).not.toHaveBeenCalled();
  });

  it('VOICE-1.1 i: a new cue cuts off the last, whose interrupted play stops nothing', async () => {
    const { audio, speak } = setup();

    const one = speak('One.');
    speak('Two.');
    await wait();

    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause', `src ${E2}`, 'play']);
    expect(one.onend).not.toHaveBeenCalled();
  });

  it('VOICE-1.1 j: the end of something else finishes no cue', () => {
    const { audio, speak } = setup();
    const one = speak('One.');

    audio.element.src = 'x';
    audio.finish();

    expect(one.onend).not.toHaveBeenCalled();
    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'src x']);
  });

  it('VOICE-1.1 k: fetches each clip of a voice once and plays it from its address', async () => {
    const { audio, net, player, speak } = setup();

    player.fetchAhead('bf_emma');
    speak('One.');
    await net.answer(E2);
    await net.answer(E1);
    player.cancel();
    speak('One.');

    expect(net.urls()).toEqual([E1, E2]);
    expect(net.calls.map(({ signal }) => signal.aborted)).toEqual([false, false]);
    expect(net.reads).toEqual([E2, E1]);
    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause', `src ${E1}`, 'play']);

    player.fetchAhead('af_heart');
    player.fetchAhead('bf_emma');

    expect(net.urls()).toEqual([E1, E2, H1, H2]);
  });

  it('VOICE-1.1 l: a disposed player stops its clip and does nothing more', async () => {
    const { audio, net, player, speak } = setup();
    player.fetchAhead('bf_emma');
    await net.answer(E1);
    const one = speak('One.');
    expect(audio.take()).toEqual([`src ${E1}`, 'play']);

    player.dispose();
    expect(audio.take()).toEqual(['pause']);
    expect(net.aborted(E2)).toBe(true);
    await net.answer(E2);

    expect(() => {
      speak('One.');
      player.cancel();
      player.fetchAhead('af_heart');
      player.dispose();
    }).not.toThrow();
    expect(audio.take()).toEqual([]);
    expect(net.urls()).toEqual([E1, E2]);
    expect(one.onend).not.toHaveBeenCalled();
  });

  it('VOICE-1.1 l: disposing with nothing current leaves the element alone', () => {
    const { audio, player } = setup();

    player.dispose();

    expect(audio.take()).toEqual([]);
  });
});

describe('the first press unlocks the element', () => {
  it('VOICE-1.1 m: plays the silence at the first press only', async () => {
    const { audio, click } = unlocking();
    expect(audio.take()).toEqual([]);

    click();
    expect(audio.take()).toEqual([`src ${S}`, 'play']);
    await audio.start();
    audio.finish();
    click();

    expect(audio.take()).toEqual([]);
  });

  it('VOICE-1.1 m: the silence is a WAV of 4000 silent samples', () => {
    const wav = readFileSync(new URL('../../public/silence.wav', import.meta.url));

    expect(wav.length).toBe(4044);
    expect(wav.toString('latin1', 0, 4)).toBe('RIFF');
    expect(wav.toString('latin1', 8, 12)).toBe('WAVE');
    expect([...wav.subarray(-4000)].filter((sample) => sample !== 128)).toEqual([]);
  });

  it('VOICE-1.1 n: Escape does not unlock, another key does', () => {
    const { audio, key } = unlocking();

    key('Escape');
    expect(audio.take()).toEqual([]);
    key('a');

    expect(audio.take()).toEqual([`src ${S}`, 'play']);
  });

  it('VOICE-1.1 o: a press leaves a playing clip alone', () => {
    const { audio, speak } = setup();
    const { click } = unlocking(audio);
    const one = speak('One.');
    expect(audio.take()).toEqual([`src ${E1}`, 'play']);

    click();

    expect(audio.take()).toEqual([]);
    expect(audio.element.paused).toBe(false);
    audio.finish();
    expect(one.onend).toHaveBeenCalledTimes(1);
  });

  it('VOICE-1.1 o: a cue spoken in the same press replaces the silence', async () => {
    const { audio, speak } = setup();
    const { click } = unlocking(audio);

    click();
    const one = speak('One.');
    await wait();
    audio.finish();

    expect(audio.take()).toEqual([`src ${S}`, 'play', `src ${E1}`, 'play']);
    expect(one.onend).toHaveBeenCalledTimes(1);
  });

  it('VOICE-1.1 p: tries again after a refusal, until it is removed', async () => {
    const { audio, click, remove } = unlocking();

    click();
    await audio.refuse('NotAllowedError');
    click();
    expect(audio.take()).toEqual([`src ${S}`, 'play', `src ${S}`, 'play']);
    remove();
    audio.finish();
    click();

    expect(audio.take()).toEqual([]);
  });

  it('VOICE-1.1 p: a play that throws is not an uncaught error', async () => {
    const { audio, click } = unlocking();
    audio.throwOnPlay();
    // An error thrown by a listener of an `EventTarget` is reported to the process.
    const uncaught = vi.fn();
    process.on('uncaughtException', uncaught);

    click();
    await wait();
    click();
    await wait();
    process.off('uncaughtException', uncaught);

    expect(uncaught).not.toHaveBeenCalled();
    expect(audio.take()).toEqual([`src ${S}`, 'play', `src ${S}`, 'play']);
  });
});

describe('the player offers the recorded voices', () => {
  it('VOICE-3.2 k: lists the three voices, Emma the default', () => {
    const { player } = setup();
    const voice = (voiceURI: string, name: string, lang: string, isDefault: boolean) => ({
      voiceURI,
      name,
      lang,
      localService: true,
      default: isDefault,
    });

    expect(player.getVoices()).toEqual([
      voice('bf_emma', 'Emma (UK)', 'en-GB', true),
      voice('af_heart', 'Heart (US)', 'en-US', false),
      voice('am_michael', 'Michael (US)', 'en-US', false),
    ]);
    const listener = (): void => {};
    expect(() => {
      player.addEventListener('voiceschanged', listener);
      player.removeEventListener('voiceschanged', listener);
    }).not.toThrow();
  });

  it('VOICE-3.2 l: speaks with the voice of the utterance', () => {
    const { audio, player, speak } = setup();

    speak('One.', player.getVoices()[2]);

    expect(audio.take()).toEqual([`src ${M1}`, 'play']);
  });

  it('VOICE-3.2 m: fetches the clips of the chosen voice and gives up on the last', async () => {
    const { audio, net, player, speak } = setup();

    player.fetchAhead('bf_emma');
    await net.answer(E1);
    player.fetchAhead('am_michael');
    expect(net.aborted(E2)).toBe(true);
    expect(net.urls()).toEqual([E1, E2, M1, M2]);
    await net.answer(E2);
    await net.answer(M1);
    player.fetchAhead('bf_emma');

    expect(net.aborted(M2)).toBe(true);
    expect(net.urls()).toEqual([E1, E2, M1, M2, E2]);
    speak('One.');
    expect(audio.take()).toEqual([`src ${E1}`, 'play']);
  });
});

describe('the player ignores what cannot be played', () => {
  it('VOICE-4.1 m: plays nothing without a recording or a known voice', () => {
    const { audio, speak, emma } = setup();
    const spoken: ReturnType<typeof speak>[] = [];

    expect(() => {
      spoken.push(speak('Gone.'));
      spoken.push(speak('One.', { ...emma, voiceURI: 'nobody' }));
      spoken.push(speak('One.', null));
    }).not.toThrow();

    expect(audio.take()).toEqual([]);
    for (const { onend } of spoken) {
      expect(onend).not.toHaveBeenCalled();
    }
  });

  it.each(['NotAllowedError', 'NotSupportedError'])(
    'VOICE-4.1 n: after a %s the next cue is still played',
    async (name) => {
      const { audio, speak } = setup();
      const one = speak('One.');

      await audio.refuse(name);
      expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause']);
      speak('Two.');

      expect(audio.take()).toEqual([`src ${E2}`, 'play']);
      expect(one.onend).not.toHaveBeenCalled();
    },
  );

  it('VOICE-4.1 o: a clip that does not load is dropped', async () => {
    const { audio, speak } = setup();
    const one = speak('One.');

    audio.fail();
    audio.finish();
    await wait();

    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause']);
    expect(audio.element.onended).toBeNull();
    expect(audio.element.onerror).toBeNull();
    expect(one.onend).not.toHaveBeenCalled();
  });

  it('VOICE-4.1 p: a play that throws does not reach the caller', () => {
    const { audio, speak } = setup();
    audio.throwOnPlay();
    let one: ReturnType<typeof speak> | undefined;

    expect(() => {
      one = speak('One.');
    }).not.toThrow();

    expect(audio.take()).toEqual([`src ${E1}`, 'play', 'pause']);
    expect(one?.onend).not.toHaveBeenCalled();
  });

  // Vitest fails the run on an unhandled rejection.
  it('VOICE-4.1 q: a clip that cannot be fetched ahead is still played', async () => {
    const { audio, net, player, speak } = setup();

    player.fetchAhead('bf_emma');
    await net.answer(E1, false);
    await net.reject(E2);
    speak('One.');

    expect(net.reads).toEqual([]);
    expect(audio.take()).toEqual([`src ${E1}`, 'play']);
  });
});
