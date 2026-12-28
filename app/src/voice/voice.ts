/**
 * The voice: speaks the cues of a session (VOICE-1 to 4; decisions 1 to 6 of
 * `docs/changes/21-voice-cues/design.md`, the rules in "When speak and cancel
 * are called" of its `test-design.md`).
 *
 * It follows the session and never drives it, so a session is the same with and
 * without speech. It decides when a cue is spoken or cut off; the synthesiser it
 * calls plays the recordings (`recorded.ts`, decisions 3 to 7 of
 * `docs/changes/58-recorded-voice/design.md`). It cancels before it speaks, so
 * speech never queues up behind the movement. A cue cut off is spoken again from
 * its start.
 *
 * A failing synthesiser is ignored: the captions carry every word.
 */

import type { ActiveCue } from '../lessons/types';
import { appAudio, createRecordedSynthesiser } from './recorded';
import recordings from './recordings.json';
import { createSettingsStore } from './settings';
import type {
  Voice,
  VoiceInfo,
  VoiceOptions,
  VoiceSession,
  VoiceSnapshot,
  VoiceUtterance,
} from './types';

const ENGLISH = /^en([-_]|$)/i;

/** A segment time this much earlier, in seconds, is a restart and not rounding. */
const RESTART_TOLERANCE = 1e-6;

/** Local voices first, as they work offline, then by name. */
function compareVoices(a: VoiceInfo, b: VoiceInfo): number {
  return (
    Number(b.localService) - Number(a.localService) ||
    a.name.localeCompare(b.name, 'en') ||
    a.voiceURI.localeCompare(b.voiceURI, 'en')
  );
}

function sameSnapshot(a: VoiceSnapshot, b: VoiceSnapshot): boolean {
  return (
    a.muted === b.muted &&
    a.voiceURI === b.voiceURI &&
    a.voices.length === b.voices.length &&
    a.voices.every(
      ({ voiceURI, name }, i) => voiceURI === b.voices[i].voiceURI && name === b.voices[i].name,
    )
  );
}

export function createVoice({
  session,
  synthesiser,
  createUtterance,
  settings,
}: VoiceOptions): Voice {
  let stored = settings.load();
  /** The English voices, in the order they are offered. */
  let voices: readonly VoiceInfo[] = [];
  /** The utterance that may still be speaking. */
  let current: VoiceUtterance | null = null;
  /** The activation of the last cue spoken to its end. */
  let finished: number | null = null;
  let disposed = false;
  const listeners = new Set<() => void>();

  /** What the last sync saw. */
  const first = session.getSnapshot();
  let before = {
    able: false,
    activation: null as number | null,
    segment: first.segment,
    segmentTime: first.segmentTime,
  };

  function readVoices(): void {
    let listed: readonly VoiceInfo[] = [];
    try {
      listed = synthesiser?.getVoices() ?? [];
    } catch {
      // No voices.
    }
    const english = listed.filter(({ lang }) => ENGLISH.test(lang)).sort(compareVoices);
    voices = english.filter(
      ({ voiceURI }, i) => english.findIndex((other) => other.voiceURI === voiceURI) === i,
    );
  }

  /** The chosen voice while it is listed, else the default, else the first. */
  function voiceInUse(): VoiceInfo | undefined {
    return (
      voices.find(({ voiceURI }) => voiceURI === stored.voiceURI) ??
      voices.find((voice) => voice.default) ??
      voices[0]
    );
  }

  function takeSnapshot(): VoiceSnapshot {
    return Object.freeze({
      muted: stored.muted,
      voices: Object.freeze(voices.map(({ voiceURI, name }) => Object.freeze({ voiceURI, name }))),
      voiceURI: voiceInUse()?.voiceURI ?? null,
    });
  }

  function publish(): void {
    const latest = takeSnapshot();
    if (!sameSnapshot(latest, snapshot)) {
      snapshot = latest;
      for (const listener of [...listeners]) {
        listener();
      }
    }
  }

  function silence(): void {
    // Dropped first: an `end` fired inside `cancel` must not count, as a cut-off cue is not finished.
    current = null;
    try {
      synthesiser?.cancel();
    } catch {
      // The next cue is still tried.
    }
  }

  function say({ text, activation }: ActiveCue): void {
    const voice = voiceInUse();
    if (synthesiser === null || voice === undefined) {
      return;
    }
    try {
      const utterance = createUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 1;
      utterance.onend = () => {
        if (current === utterance) {
          finished = activation;
          current = null;
        }
      };
      current = utterance;
      synthesiser.speak(utterance);
    } catch {
      // The caption is there.
    }
  }

  /** Speaks or stops for what has changed since the last sync. */
  function sync(): void {
    if (disposed) {
      return;
    }
    const { state, segment, segmentTime, cue } = session.getSnapshot();
    const able = state === 'playing' && !stored.muted && voices.length > 0;
    const moved =
      segment !== before.segment ||
      segmentTime < before.segmentTime - RESTART_TOLERANCE ||
      (cue === null && before.activation !== null);
    const due =
      able &&
      cue?.speak === true &&
      cue.activation !== finished &&
      (!before.able || cue.activation !== before.activation);
    const stop = before.able && (!able || moved);
    before = { able, activation: cue?.activation ?? null, segment, segmentTime };

    if (due || stop) {
      silence();
    }
    if (due) {
      say(cue);
    }
  }

  function onVoicesChanged(): void {
    readVoices();
    sync();
    publish();
  }

  readVoices();
  let snapshot = takeSnapshot();
  synthesiser?.addEventListener('voiceschanged', onVoicesChanged);
  const unsubscribe = session.subscribe(sync);
  sync();

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getSnapshot: () => snapshot,

    setMuted(muted) {
      if (disposed || muted === stored.muted) {
        return;
      }
      stored = { ...stored, muted };
      settings.save(stored);
      sync();
      publish();
    },

    chooseVoice(voiceURI) {
      const listed = voices.some((voice) => voice.voiceURI === voiceURI);
      if (disposed || !listed || voiceURI === stored.voiceURI) {
        return;
      }
      stored = { ...stored, voiceURI };
      settings.save(stored);
      publish();
    },

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      unsubscribe();
      synthesiser?.removeEventListener('voiceschanged', onVoicesChanged);
      listeners.clear();
      silence();
    },
  };
}

/**
 * The recorded voice of this browser, silent where it cannot play audio. What
 * the page calls, with the texts of the lesson it opens: their clips are fetched
 * ahead in the voice in use, also while muted, so that unmuting speaks at once.
 */
export function createBrowserVoice(session: VoiceSession, texts: readonly string[]): Voice {
  const audio = appAudio();
  const player =
    audio &&
    createRecordedSynthesiser({
      recordings,
      audio,
      texts,
      baseUrl: import.meta.env.BASE_URL,
      fetch: (url, init) => fetch(url, init),
    });
  const voice = createVoice({
    session,
    synthesiser: player,
    createUtterance: (text) => ({ text, voice: null, lang: '', rate: 1, onend: null }),
    settings: createSettingsStore(),
  });

  function fetchAhead(): void {
    const { voiceURI } = voice.getSnapshot();
    if (voiceURI !== null) {
      player?.fetchAhead(voiceURI);
    }
  }
  fetchAhead();
  voice.subscribe(fetchAhead);

  return {
    ...voice,
    dispose() {
      voice.dispose();
      player?.dispose();
    },
  };
}
