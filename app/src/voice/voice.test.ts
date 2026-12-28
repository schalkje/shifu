// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { SAMPLE_LESSON } from '../lessons/sample-lesson';
import { createSession } from '../lessons/session';
import type { ActiveCue, Session, SessionSnapshot } from '../lessons/types';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { createSettingsStore, SETTINGS_KEY } from './settings';
import type { VoiceInfo, VoiceSession, VoiceSynthesiser, VoiceUtterance } from './types';
import { createBrowserVoice, createVoice } from './voice';

type StickSession = Session<StickPlusJointName>;

/** The texts of the sample lesson's cues, by the letter the test design gives them. */
const TEXT = {
  A: 'Raise and lower the arms.',
  B: 'Watch the figure first.',
  C: 'Breathe in as the arms rise.',
  D: 'Keep the shoulders relaxed.',
  E: 'Breathe softly.',
  F: 'Follow the figure.',
  G: 'Breathe in, arms up.',
  H: 'Breathe out, arms down.',
  I: 'Stand still.',
} as const;

type Letter = keyof typeof TEXT;

const voiceInfo = (
  voiceURI: string,
  name: string,
  lang: string,
  localService = true,
  isDefault = false,
): VoiceInfo => Object.freeze({ voiceURI, name, lang, localService, default: isDefault });

const ANNA = voiceInfo('urn:anna', 'Anna', 'en-GB');
const BEN = voiceInfo('urn:ben', 'Ben', 'en-US', true, true);
const AARON = voiceInfo('urn:aaron', 'Aaron', 'en_AU', false);
const DAAN = voiceInfo('urn:daan', 'Daan', 'nl-NL');
/** In the order the fake is given them. */
const VOICES: readonly VoiceInfo[] = [AARON, DAAN, BEN, ANNA];

/** A `cancel()` in the log. */
const c = 'cancel';
/** A `speak` of the cue with this letter in the log. */
const s = (letter: Letter): string => `speak ${TEXT[letter]}`;
/** A cancel and then a speak. */
const cs = (letter: Letter): string[] => [c, s(letter)];

interface FakeUtterance extends VoiceUtterance {
  onerror: ((event: { error: string }) => void) | null;
}

function fakeUtterance(text: string): FakeUtterance {
  return { text, voice: null, lang: '', rate: 0, onend: null, onerror: null };
}

/** Fires the `end` event of an utterance. */
const end = (utterance: VoiceUtterance): void => utterance.onend?.({} as never);

function fakeSynthesiser(initial: readonly VoiceInfo[] = VOICES) {
  let voices = initial;
  const listeners = new Set<() => void>();
  const log: string[] = [];
  const utterances: FakeUtterance[] = [];
  const throws = { getVoices: false, speak: false, cancel: false };
  const options = { cancelFiresEnd: false };

  const synthesiser: VoiceSynthesiser = {
    getVoices() {
      if (throws.getVoices) {
        throw new Error('getVoices');
      }
      return voices;
    },
    speak(utterance) {
      log.push(`speak ${utterance.text}`);
      utterances.push(utterance as FakeUtterance);
      if (throws.speak) {
        throw new Error('speak');
      }
    },
    cancel() {
      log.push('cancel');
      const last = utterances.at(-1);
      if (options.cancelFiresEnd && last !== undefined) {
        end(last);
      }
      if (throws.cancel) {
        throw new Error('cancel');
      }
    },
    addEventListener(_type, listener) {
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener);
    },
  };

  return {
    synthesiser,
    utterances,
    throws,
    options,
    /** The calls since the last `take`. */
    take: (): string[] => log.splice(0),
    listenerCount: (): number => listeners.size,
    setVoices(list: readonly VoiceInfo[]): void {
      voices = list;
      for (const listener of [...listeners]) {
        listener();
      }
    },
    /** The last utterance it was given. */
    last(): FakeUtterance {
      const utterance = utterances.at(-1);
      if (utterance === undefined) {
        throw new Error('Nothing was spoken');
      }
      return utterance;
    },
  };
}

function memoryStorage(item?: string) {
  const items = new Map<string, string>(item === undefined ? [] : [[SETTINGS_KEY, item]]);
  let writes = 0;
  return {
    getItem: (key: string): string | null => items.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      writes += 1;
      items.set(key, value);
    },
    writes: (): number => writes,
    stored: (): unknown => JSON.parse(items.get(SETTINGS_KEY) ?? 'null'),
  };
}

const item = (muted: boolean, voiceURI: string | null): string =>
  JSON.stringify({ version: 1, muted, voiceURI });

const newSession = (): StickSession => createSession(SAMPLE_LESSON, STICK_PLUS_SKELETON);

/** Advances in steps of 250 ms until the session time is `t` seconds. */
function runTo(session: StickSession, t: number): void {
  while (session.getSnapshot().time < t - 1e-9) {
    const { time } = session.getSnapshot();
    session.advance(250);
    if (session.getSnapshot().time === time) {
      throw new Error(`The session stands still at ${time} s`);
    }
  }
}

interface SetupOptions {
  readonly voices?: readonly VoiceInfo[];
  readonly storage?: ReturnType<typeof memoryStorage>;
  readonly session?: StickSession;
  readonly fake?: ReturnType<typeof fakeSynthesiser>;
}

/** A voice on a session, with the fake synthesiser and a storage. */
function setup({
  voices,
  storage = memoryStorage(),
  session = newSession(),
  fake = fakeSynthesiser(voices),
}: SetupOptions = {}) {
  const createUtterance = vi.fn(fakeUtterance);
  const voice = createVoice({
    session,
    synthesiser: fake.synthesiser,
    createUtterance,
    settings: createSettingsStore(() => storage),
  });
  return { session, voice, fake, storage, createUtterance };
}

/** "Ready": a voice on a new session, then `play()`; the log of that is taken. */
function ready(options: SetupOptions = {}) {
  const context = setup(options);
  context.session.play();
  expect(context.fake.take()).toEqual(cs('A'));
  return context;
}

/** "Ready", run to `t`, with the log taken. */
function readyAt(t: number, options: SetupOptions = {}) {
  const context = ready(options);
  runTo(context.session, t);
  context.fake.take();
  return context;
}

describe('each cue once', () => {
  it('VOICE-1.1 a: speaks the first cue on play, not before', () => {
    const { session, fake } = setup();
    expect(fake.take()).toEqual([]);

    session.play();

    expect(fake.take()).toEqual(cs('A'));
    expect(fake.last().voice).toBe(BEN);
    expect(fake.last().lang).toBe('en-US');
    expect(fake.last().rate).toBe(1);
  });

  it('VOICE-1.1 b: speaks every spoken cue once over the whole lesson', () => {
    const { session, fake } = setup();
    const log: [number, string[]][] = [];
    const record = (): void => {
      const calls = fake.take();
      if (calls.length > 0) {
        log.push([session.getSnapshot().time, calls]);
      }
    };

    session.play();
    record();
    for (let step = 1; step <= 49 * 4; step++) {
      runTo(session, step / 4);
      record();
    }

    expect(log).toEqual([
      [0, cs('A')],
      [3, [c]],
      [5, cs('C')],
      [10, cs('D')],
      [14, cs('C')],
      [19, cs('D')],
      [21, [c]],
      [21.5, cs('E')],
      [23, [c]],
      [24, cs('F')],
      [26, cs('G')],
      [30, cs('H')],
      [34, cs('I')],
      [37, cs('F')],
      [39, cs('G')],
      [43, cs('H')],
      [47, cs('I')],
      [49, [c]],
    ]);
    expect(fake.utterances).toHaveLength(14);
  });

  it('VOICE-1.1 c: speaks the cue of a session that already plays', () => {
    const session = newSession();
    session.play();

    const { fake } = setup({ session });

    expect(fake.take()).toEqual(cs('A'));
  });

  it('VOICE-1.1 d: speaks the first cue again when the lesson is played again', () => {
    const { session, fake } = readyAt(49);

    session.play();

    expect(fake.take()).toEqual(cs('A'));
  });
});

describe('speech never falls behind', () => {
  it('VOICE-1.2 a: cancels a cue that has not ended before the next', () => {
    const { session, fake } = readyAt(5);

    runTo(session, 10);

    expect(fake.take()).toEqual(cs('D'));
  });

  it('VOICE-1.2 b: a silent cue cuts nothing off', () => {
    const { session, fake } = ready();

    runTo(session, 1.5);
    expect(fake.take()).toEqual([]);
    runTo(session, 2.75);
    expect(fake.take()).toEqual([]);
  });

  /** Runs a session without a voice beside one with `fake`, comparing at every step. */
  function compareWithSilent(fake: ReturnType<typeof fakeSynthesiser>): void {
    const silent = newSession();
    const { session } = setup({ fake });
    silent.play();
    session.play();
    expect(session.getSnapshot()).toEqual(silent.getSnapshot());
    for (let step = 1; step <= 49 * 4; step++) {
      silent.advance(250);
      session.advance(250);
      expect(session.getSnapshot()).toEqual(silent.getSnapshot());
    }
    expect(session.getSnapshot().state).toBe('completed');
  }

  it('VOICE-1.2 c: a voice that never ends does not hold the session back', () => {
    const fake = fakeSynthesiser();

    compareWithSilent(fake);

    expect(fake.utterances).toHaveLength(14);
  });

  it('VOICE-1.2 d: a synthesiser that throws does not hold the session back', () => {
    const fake = fakeSynthesiser();
    fake.throws.speak = true;
    fake.throws.cancel = true;

    compareWithSilent(fake);

    expect(fake.utterances).toHaveLength(14);
  });
});

describe('pause and resume', () => {
  it('VOICE-2.1 a: stops at a pause and says the cue again on each resume', () => {
    const { session, fake } = readyAt(7);

    for (let round = 0; round < 2; round++) {
      session.pause();
      expect(fake.take()).toEqual([c]);
      session.play();
      expect(fake.take()).toEqual(cs('C'));
    }
  });

  it('VOICE-2.1 b: does not say a finished cue again', () => {
    const { session, fake } = readyAt(7);
    end(fake.last());

    session.pause();
    expect(fake.take()).toEqual([c]);
    session.play();
    expect(fake.take()).toEqual([]);
  });

  it('VOICE-2.1 c: an end after the pause does not finish the cue', () => {
    const { session, fake } = readyAt(7);
    const utterance = fake.last();

    session.pause();
    expect(fake.take()).toEqual([c]);
    end(utterance);
    expect(fake.take()).toEqual([]);
    session.play();
    expect(fake.take()).toEqual(cs('C'));
  });

  it('VOICE-2.1 d: an end fired inside cancel does not finish the cue', () => {
    const { session, fake } = readyAt(7);
    fake.options.cancelFiresEnd = true;

    session.pause();
    fake.take();
    session.play();

    expect(fake.take()).toEqual(cs('C'));
  });

  it('VOICE-2.1 e: a late end of an earlier cue changes nothing', () => {
    const { session, fake } = readyAt(5);
    const spokenC = fake.last();
    expect(spokenC.text).toBe(TEXT.C);
    runTo(session, 10);
    expect(fake.take()).toEqual(cs('D'));

    end(spokenC);
    session.pause();
    fake.take();
    session.play();

    expect(fake.take()).toEqual(cs('D'));
  });

  it('VOICE-2.1 f: does not say a cue that a silent one has replaced', () => {
    const { session, fake } = readyAt(2);

    session.pause();
    expect(fake.take()).toEqual([c]);
    session.play();
    expect(fake.take()).toEqual([]);
  });

  it('VOICE-2.1 g: says the cue shown in a blend again, unless it had finished', () => {
    const unfinished = readyAt(12.5);
    unfinished.session.pause();
    expect(unfinished.fake.take()).toEqual([c]);
    unfinished.session.play();
    expect(unfinished.fake.take()).toEqual(cs('D'));

    const finished = readyAt(12.5);
    end(finished.fake.last());
    finished.session.pause();
    expect(finished.fake.take()).toEqual([c]);
    finished.session.play();
    expect(finished.fake.take()).toEqual([]);
  });

  it.each(['canceled', 'interrupted', 'not-allowed', 'synthesis-failed'])(
    'VOICE-2.1 h: after the error %s the cue is said again only on resume',
    (error) => {
      const { session, fake } = readyAt(7);

      expect(() => fake.last().onerror?.({ error })).not.toThrow();
      expect(fake.take()).toEqual([]);
      runTo(session, 9.75);
      expect(fake.take()).toEqual([]);
      session.pause();
      expect(fake.take()).toEqual([c]);
      session.play();
      expect(fake.take()).toEqual(cs('C'));
    },
  );
});

describe('moving on and leaving', () => {
  it('VOICE-2.2 a: next stops the cue and the new segment is spoken', () => {
    const { session, fake } = readyAt(7);

    session.next();
    expect(fake.take()).toEqual([c]);
    runTo(session, 8.5);
    expect(fake.take()).toEqual(cs('E'));
  });

  it('VOICE-2.2 b: back stops the cue and it is spoken again when reached', () => {
    const { session, fake } = readyAt(7);

    session.back();
    expect(fake.take()).toEqual([c]);
    runTo(session, 9);
    expect(fake.take()).toEqual(cs('C'));
  });

  it('VOICE-2.2 c: next while paused says nothing until the new cue', () => {
    const { session, fake } = readyAt(7);

    session.pause();
    expect(fake.take()).toEqual([c]);
    session.next();
    expect(fake.take()).toEqual([]);
    session.play();
    expect(fake.take()).toEqual([]);
    runTo(session, 8.5);
    expect(fake.take()).toEqual(cs('E'));
  });

  it('VOICE-2.2 d: back while paused says nothing until the cue is reached', () => {
    const { session, fake } = readyAt(7);

    session.pause();
    expect(fake.take()).toEqual([c]);
    session.back();
    expect(fake.take()).toEqual([]);
    session.play();
    expect(fake.take()).toEqual([]);
    runTo(session, 9);
    expect(fake.take()).toEqual(cs('C'));
  });

  it('VOICE-2.2 e: exit stops the cue, and play starts from the first', () => {
    const { session, fake } = readyAt(7);

    session.exit();
    expect(fake.take()).toEqual([c]);
    session.play();
    expect(fake.take()).toEqual(cs('A'));
  });

  it('VOICE-2.2 f: exit from a pause makes no further call', () => {
    const { session, fake } = readyAt(7);

    session.pause();
    expect(fake.take()).toEqual([c]);
    session.exit();
    expect(fake.take()).toEqual([]);
  });

  it('VOICE-2.2 g: skipping to the end only cancels', () => {
    const { session, fake } = readyAt(7);

    for (let press = 0; press < 3; press++) {
      session.next();
      expect(fake.take()).toEqual([c]);
    }
    expect(session.getSnapshot().state).toBe('completed');
  });

  it('VOICE-2.2 h: a restart of the segment on a silent cue stops the speech', () => {
    type Seen = Pick<SessionSnapshot, 'state' | 'segment' | 'segmentTime' | 'cue'>;
    const activeCue = (text: string, speak: boolean, activation: number): ActiveCue => ({
      text,
      breath: 'none',
      speak,
      activation,
    });
    let snapshot: Seen = {
      state: 'playing',
      segment: 0,
      segmentTime: 5,
      cue: activeCue(TEXT.A, true, 1),
    };
    let notify = (): void => {};
    const session: VoiceSession = {
      subscribe(listener) {
        notify = listener;
        return () => {};
      },
      getSnapshot: () => snapshot,
    };
    const fake = fakeSynthesiser();
    createVoice({
      session,
      synthesiser: fake.synthesiser,
      createUtterance: fakeUtterance,
      settings: createSettingsStore(() => memoryStorage()),
    });
    expect(fake.take()).toEqual(cs('A'));

    snapshot = { state: 'playing', segment: 0, segmentTime: 0, cue: activeCue(TEXT.B, false, 2) };
    notify();

    expect(fake.take()).toEqual([c]);
  });

  it('VOICE-2.2 i: after dispose nothing calls the synthesiser', () => {
    const { session, voice, fake } = readyAt(7);
    const utterance = fake.last();
    const listener = vi.fn();
    voice.subscribe(listener);

    voice.dispose();
    expect(fake.take()).toEqual([c]);

    end(utterance);
    fake.setVoices([ANNA]);
    voice.setMuted(true);
    runTo(session, 15);
    voice.dispose();

    expect(fake.take()).toEqual([]);
    expect(fake.listenerCount()).toBe(0);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('mute', () => {
  it('VOICE-3.1 a: mute stops the speech, and the lesson goes on', () => {
    const { session, voice, fake, storage } = readyAt(6);
    const listener = vi.fn();
    voice.subscribe(listener);

    voice.setMuted(true);
    expect(fake.take()).toEqual([c]);
    runTo(session, 20);

    expect(fake.take()).toEqual([]);
    expect(voice.getSnapshot().muted).toBe(true);
    expect(storage.stored()).toEqual({ version: 1, muted: true, voiceURI: null });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(session.getSnapshot().cue?.text).toBe(TEXT.D);
  });

  it.each([
    [7, 'C'],
    [11, 'D'],
  ] as const)('VOICE-3.1 b: unmute at %d s says the cue on screen, %s', (t, letter) => {
    const { session, voice, fake } = readyAt(6);
    voice.setMuted(true);
    runTo(session, t);
    fake.take();

    voice.setMuted(false);

    expect(fake.take()).toEqual(cs(letter));
  });

  it('VOICE-3.1 c: unmute does not say a finished cue', () => {
    const { voice, fake } = readyAt(6);
    end(fake.last());

    voice.setMuted(true);
    expect(fake.take()).toEqual([c]);
    voice.setMuted(false);
    expect(fake.take()).toEqual([]);
  });

  it.each([
    ['on a silent cue', 1, 2],
    ['with no cue', 3.5, 3.5],
  ])('VOICE-3.1 d: unmute %s says nothing', (_name, muteAt, unmuteAt) => {
    const { session, voice, fake } = readyAt(muteAt);

    voice.setMuted(true);
    expect(fake.take()).toEqual([c]);
    runTo(session, unmuteAt);
    voice.setMuted(false);

    expect(fake.take()).toEqual([]);
  });

  it('VOICE-3.1 e: mute and unmute in a pause say nothing until resume', () => {
    const { session, voice, fake } = readyAt(7);

    session.pause();
    expect(fake.take()).toEqual([c]);
    voice.setMuted(true);
    expect(fake.take()).toEqual([]);
    voice.setMuted(false);
    expect(fake.take()).toEqual([]);
    session.play();
    expect(fake.take()).toEqual(cs('C'));
  });

  it('VOICE-3.1 e: resume while muted says nothing until unmute', () => {
    const { session, voice, fake } = readyAt(7);

    session.pause();
    expect(fake.take()).toEqual([c]);
    voice.setMuted(true);
    expect(fake.take()).toEqual([]);
    session.play();
    expect(fake.take()).toEqual([]);
    voice.setMuted(false);
    expect(fake.take()).toEqual(cs('C'));
  });

  it('VOICE-3.1 f: a stored mute keeps the whole lesson silent', () => {
    const { session, voice, fake } = setup({ storage: memoryStorage(item(true, null)) });

    session.play();
    runTo(session, 49);

    expect(fake.take()).toEqual([]);
    expect(voice.getSnapshot().muted).toBe(true);
  });

  it('VOICE-3.1 g: unmute when not muted does nothing', () => {
    const { voice, fake, storage } = ready();
    const listener = vi.fn();
    voice.subscribe(listener);
    const snapshot = voice.getSnapshot();

    voice.setMuted(false);

    expect(fake.take()).toEqual([]);
    expect(storage.writes()).toBe(0);
    expect(listener).not.toHaveBeenCalled();
    expect(voice.getSnapshot()).toBe(snapshot);
  });

  it('VOICE-3.1 h: mute keeps a stored voice that is gone', () => {
    const storage = memoryStorage(item(false, 'urn:gone'));
    const { voice } = setup({ storage });

    voice.setMuted(true);

    expect(storage.stored()).toEqual({ version: 1, muted: true, voiceURI: 'urn:gone' });
  });
});

describe('choosing a voice', () => {
  it('VOICE-3.2 a: offers the English voices, the default in use', () => {
    const { voice } = setup();

    expect(voice.getSnapshot().voices).toEqual([
      { voiceURI: 'urn:anna', name: 'Anna' },
      { voiceURI: 'urn:ben', name: 'Ben' },
      { voiceURI: 'urn:aaron', name: 'Aaron' },
    ]);
    expect(voice.getSnapshot().voiceURI).toBe('urn:ben');
  });

  it('VOICE-3.2 b: the chosen voice speaks from the next utterance', () => {
    const { session, voice, fake, storage } = readyAt(6);

    voice.chooseVoice('urn:aaron');
    expect(fake.take()).toEqual([]);

    runTo(session, 10);
    expect(fake.take()).toEqual(cs('D'));
    expect(fake.last().voice).toBe(AARON);
    expect(fake.last().lang).toBe('en_AU');

    session.pause();
    fake.take();
    session.play();
    expect(fake.take()).toEqual(cs('D'));
    expect(fake.last().voice).toBe(AARON);
    expect(storage.stored()).toEqual({ version: 1, muted: false, voiceURI: 'urn:aaron' });
  });

  it('VOICE-3.2 c: a new voice remembers the choice', () => {
    const storage = memoryStorage();
    const first = setup({ storage });
    first.voice.chooseVoice('urn:aaron');
    first.voice.dispose();

    const { voice, fake, session } = setup({ storage });
    expect(voice.getSnapshot().voiceURI).toBe('urn:aaron');
    session.play();

    expect(fake.take()).toEqual(cs('A'));
    expect(fake.last().voice).toBe(AARON);
  });

  it('VOICE-3.2 d: a chosen voice that is gone stays chosen', () => {
    const storage = memoryStorage(item(false, 'urn:aaron'));
    const { voice, fake } = setup({ storage, voices: [DAAN, BEN, ANNA] });

    expect(voice.getSnapshot().voiceURI).toBe('urn:ben');
    expect(storage.stored()).toEqual({ version: 1, muted: false, voiceURI: 'urn:aaron' });

    fake.setVoices(VOICES);

    expect(voice.getSnapshot().voiceURI).toBe('urn:aaron');
  });

  it('VOICE-3.2 e: lists only English voices, the first in use without a default', () => {
    const { voice } = setup({
      voices: [
        voiceInfo('urn:en', 'Yara', 'en', false),
        voiceInfo('urn:en-gb', 'Zoe', 'EN-gb'),
        voiceInfo('urn:eng', 'Abe', 'eng'),
        voiceInfo('urn:fr', 'Bea', 'fr-FR'),
        voiceInfo('urn:none', 'Cas', ''),
        voiceInfo('urn:de', 'Dee', 'de-en'),
      ],
    });

    expect(voice.getSnapshot().voices.map(({ voiceURI }) => voiceURI)).toEqual([
      'urn:en-gb',
      'urn:en',
    ]);
    expect(voice.getSnapshot().voiceURI).toBe('urn:en-gb');
  });

  it('VOICE-3.2 f: ignores a voice that is not listed', () => {
    const { voice, storage } = setup();
    const listener = vi.fn();
    voice.subscribe(listener);
    const snapshot = voice.getSnapshot();

    voice.chooseVoice('urn:daan');
    voice.chooseVoice('nope');

    expect(storage.writes()).toBe(0);
    expect(listener).not.toHaveBeenCalled();
    expect(voice.getSnapshot()).toBe(snapshot);
  });

  it('VOICE-3.2 g: the same list again changes nothing', () => {
    const { voice, fake } = readyAt(6);
    const listener = vi.fn();
    voice.subscribe(listener);
    const snapshot = voice.getSnapshot();

    fake.setVoices([...VOICES]);

    expect(fake.take()).toEqual([]);
    expect(voice.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('no speech', () => {
  const NO_VOICES = { muted: false, voices: [], voiceURI: null };

  it('VOICE-4.1 a: without a synthesiser the lesson runs and nothing throws', () => {
    const session = newSession();
    const createUtterance = vi.fn(fakeUtterance);
    const voice = createVoice({
      session,
      synthesiser: null,
      createUtterance,
      settings: createSettingsStore(() => memoryStorage()),
    });

    expect(() => {
      session.play();
      runTo(session, 49);
      voice.setMuted(true);
      voice.chooseVoice('urn:ben');
      voice.dispose();
    }).not.toThrow();
    expect(createUtterance).not.toHaveBeenCalled();
    expect(voice.getSnapshot().voices).toEqual([]);
    expect(voice.getSnapshot().voiceURI).toBeNull();
  });

  it('VOICE-4.1 b: the browser voice is silent where there is no audio', () => {
    const session = newSession();

    const voice = createBrowserVoice(session, [TEXT.A]);

    expect(voice.getSnapshot()).toEqual(NO_VOICES);
    expect(() => {
      session.play();
      runTo(session, 10);
      voice.dispose();
    }).not.toThrow();
  });

  it('VOICE-4.1 c: without an English voice nothing is spoken', () => {
    const { session, voice, fake } = setup({ voices: [DAAN] });

    session.play();
    runTo(session, 49);

    expect(fake.take()).toEqual([]);
    expect(voice.getSnapshot().voices).toEqual([]);
    voice.dispose();
    expect(fake.take().filter((call) => call !== c)).toEqual([]);
  });

  it('VOICE-4.1 d: voices that arrive late speak the cue on screen', () => {
    const { session, voice, fake } = setup({ voices: [] });
    const listener = vi.fn();
    voice.subscribe(listener);
    session.play();
    runTo(session, 1);
    expect(fake.take()).toEqual([]);

    fake.setVoices(VOICES);

    expect(fake.take()).toEqual(cs('A'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('VOICE-4.1 e: voices that arrive on a silent cue say nothing', () => {
    const { session, fake } = setup({ voices: [] });
    session.play();
    runTo(session, 2);

    fake.setVoices(VOICES);

    expect(fake.take()).toEqual([]);
  });

  it('VOICE-4.1 e: voices that arrive in a pause speak on resume', () => {
    const { session, fake } = setup({ voices: [] });
    session.play();
    runTo(session, 1);
    session.pause();

    fake.setVoices(VOICES);
    expect(fake.take()).toEqual([]);
    session.play();

    expect(fake.take()).toEqual(cs('A'));
  });

  it('VOICE-4.1 f: voices that go and come back stop and say the cue', () => {
    const { fake } = readyAt(7);

    fake.setVoices([]);
    expect(fake.take()).toEqual([c]);
    fake.setVoices(VOICES);
    expect(fake.take()).toEqual(cs('C'));
  });

  it.each(['speak', 'cancel', 'createUtterance', 'getVoices'] as const)(
    'VOICE-4.1 g: %s throwing does not reach the lesson',
    (method) => {
      const fake = fakeSynthesiser();
      const session = newSession();
      const createUtterance = vi.fn((text: string) => {
        if (method === 'createUtterance') {
          throw new Error('createUtterance');
        }
        return fakeUtterance(text);
      });
      if (method !== 'createUtterance') {
        fake.throws[method] = true;
      }

      expect(() => {
        createVoice({
          session,
          synthesiser: fake.synthesiser,
          createUtterance,
          settings: createSettingsStore(() => memoryStorage()),
        });
        session.play();
        runTo(session, 10);
      }).not.toThrow();

      const spoken = fake.take().filter((call) => call !== c);
      const expected = method === 'speak' || method === 'cancel';
      expect(spoken).toEqual(expected ? [s('A'), s('C'), s('D')] : []);
    },
  );
});
