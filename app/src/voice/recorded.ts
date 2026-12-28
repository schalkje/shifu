/**
 * The recorded voice: plays the recording of a cue on the app's one audio
 * element (VOICE-1, 3 and 4; decisions 3 to 5 of
 * `docs/changes/58-recorded-voice/design.md`, the rules in "The player" and
 * "Unlocking" of its `test-design.md`).
 *
 * The player implements the synthesiser that `createVoice` calls, which decides
 * when a cue is spoken or cut off. The browser's parts are passed in, and
 * nothing here touches a browser global at import.
 *
 * A recording that is missing, does not load or may not play is ignored: the
 * captions carry every word.
 */

import type { Lesson } from '../lessons/types';
import type { AudioElement, Recordings, VoiceInfo, VoiceSynthesiser } from './types';

/** The parts of the browser's `fetch` that are used. */
export type FetchClip = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<{ readonly ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;

export interface RecordedOptions {
  readonly recordings: Recordings;
  readonly audio: AudioElement;
  /** The texts whose clips are fetched ahead. */
  readonly texts: readonly string[];
  /** Ends with `/`. */
  readonly baseUrl: string;
  readonly fetch: FetchClip;
}

export interface RecordedSynthesiser extends VoiceSynthesiser {
  /**
   * Fetches the clips of the texts in this voice into the browser's cache, and
   * gives up on the unfinished ones of the last voice.
   */
  fetchAhead(voiceId: string): void;
  dispose(): void;
}

export function createRecordedSynthesiser({
  recordings,
  audio,
  texts,
  baseUrl,
  fetch,
}: RecordedOptions): RecordedSynthesiser {
  const voices: readonly VoiceInfo[] = recordings.voices.map(({ id, name, lang }, i) => ({
    voiceURI: id,
    name,
    lang,
    localService: true,
    default: i === 0,
  }));
  /** Stands for the clip that may still be playing: a new object for each `speak`. */
  let current: object | null = null;
  /** The addresses of the clips fetched to their end. */
  const fetched = new Set<string>();
  let ahead: { readonly voiceId: string; readonly fetches: AbortController } | null = null;
  let disposed = false;

  /** Where the clip of a text in a voice is, or `null` when it was not recorded. */
  function addressOf(text: string, voiceId: string): string | null {
    if (!Object.hasOwn(recordings.clips, text)) {
      return null;
    }
    const { file, seconds } = recordings.clips[text];
    return Object.hasOwn(seconds, voiceId) ? `${baseUrl}voice/${voiceId}/${file}.mp3` : null;
  }

  function drop(): void {
    current = null;
    audio.onended = null;
    audio.onerror = null;
  }

  function stop(): void {
    // Dropped first: pausing rejects a pending `play()`, and a cut-off clip has not failed.
    drop();
    audio.pause();
  }

  function play(address: string, onEnd: (event: never) => void): void {
    const clip = {};
    current = clip;
    const fail = () => {
      // An interrupted `play()` rejects late, and must not pause the clip after it.
      if (current === clip) {
        stop();
      }
    };
    try {
      audio.src = address;
      // An element gives back the full address.
      const src = audio.src;
      audio.onended = (event) => {
        // A late event of an older clip, or the end of the silence, ends no cue.
        if (current === clip && audio.ended && audio.src === src) {
          drop();
          onEnd(event);
        }
      };
      audio.onerror = fail;
      audio.play().catch(fail);
    } catch {
      fail();
    }
  }

  async function fetchClip(address: string, signal: AbortSignal): Promise<void> {
    try {
      const response = await fetch(address, { signal });
      if (!response.ok) {
        return;
      }
      // Read to the end and dropped: the browser then has the whole file in its cache.
      await response.arrayBuffer();
      if (!signal.aborted) {
        fetched.add(address);
      }
    } catch {
      // The clip is loaded when it is played.
    }
  }

  return {
    getVoices: () => voices,

    // The list never changes.
    addEventListener() {},
    removeEventListener() {},

    // Nothing is awaited here: a phone allows `play()` only within the press.
    speak(utterance) {
      if (disposed) {
        return;
      }
      if (current !== null) {
        stop();
      }
      const { text, voice } = utterance;
      const address = voice && addressOf(text, voice.voiceURI);
      if (address !== null) {
        play(address, (event) => utterance.onend?.(event));
      }
    },

    cancel() {
      if (!disposed) {
        stop();
      }
    },

    fetchAhead(voiceId) {
      const listed = voices.some(({ voiceURI }) => voiceURI === voiceId);
      if (disposed || !listed || voiceId === ahead?.voiceId) {
        return;
      }
      ahead?.fetches.abort();
      const fetches = new AbortController();
      ahead = { voiceId, fetches };
      const addresses = new Set(texts.map((text) => addressOf(text, voiceId)));
      for (const address of addresses) {
        if (address !== null && !fetched.has(address)) {
          void fetchClip(address, fetches.signal);
        }
      }
    },

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      if (current !== null) {
        stop();
      }
      ahead?.fetches.abort();
    },
  };
}

let element: AudioElement | null = null;

/**
 * The app's one element, made at the first call; `null` in a browser without
 * audio. One for the whole app, as a phone lets an element play by itself only
 * after a press has started that same element.
 */
export function appAudio(): AudioElement | null {
  if (element === null && globalThis.Audio) {
    element = new Audio();
  }
  return element;
}

export interface UnlockOptions {
  readonly target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  readonly audio: AudioElement;
  /** The address of `silence.wav`. */
  readonly silence: string;
}

/**
 * Starts the element with a moment of silence at the first press or key, so that
 * a phone lets it play the cues after it by itself. It listens to `click` and not
 * to `pointerdown`, as a touch gives no permission to play on that. In the capture
 * phase, so that a cue spoken by the same press comes after the silence and
 * replaces it.
 *
 * Returns a function that removes the listeners.
 */
export function unlockOnFirstPress({ target, audio, silence }: UnlockOptions): () => void {
  function press(event: Event): void {
    // Escape gives no permission to play. A clip that plays needs none.
    if (('key' in event && event.key === 'Escape') || !audio.paused) {
      return;
    }
    try {
      audio.src = silence;
      audio.play().then(remove, () => {
        // The next press tries again.
      });
    } catch {
      // The next press tries again.
    }
  }

  function remove(): void {
    target.removeEventListener('click', press, true);
    target.removeEventListener('keydown', press, true);
  }

  target.addEventListener('click', press, true);
  target.addEventListener('keydown', press, true);
  return remove;
}

/** The texts of the cues with `speak` true, in order of first appearance, each once. */
export function spokenTexts<J extends string>(lesson: Lesson<J>): readonly string[] {
  const spoken = lesson.segments.flatMap(({ cues }) => cues.filter(({ speak }) => speak));
  return [...new Set(spoken.map(({ text }) => text))];
}
