/**
 * Types of the voice, which speaks a session's cues (VOICE-1 to 4; decisions 1
 * to 8 of `docs/changes/21-voice-cues/design.md`, the names fixed in
 * `test-design.md` of the same folder).
 *
 * The synthesiser and its voices and utterances keep the names of the Web Speech
 * API, but what implements them is the player of recordings in `recorded.ts`
 * (decision 3 of `docs/changes/58-recorded-voice/design.md`), or a test's fake.
 */

import type { SessionSnapshot } from '../lessons/types';

export interface VoiceInfo {
  readonly voiceURI: string;
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
}

export interface VoiceUtterance {
  readonly text: string;
  voice: VoiceInfo | null;
  lang: string;
  rate: number;
  onend: ((event: never) => void) | null; // `never`: a handler of any event fits
}

export interface VoiceSynthesiser {
  getVoices(): readonly VoiceInfo[];
  speak(utterance: VoiceUtterance): void;
  cancel(): void;
  addEventListener(type: 'voiceschanged', listener: () => void): void;
  removeEventListener(type: 'voiceschanged', listener: () => void): void;
}

/** The list of the recordings, `recordings.json`; `tools/voice/record.mjs` writes it. */
export interface Recordings {
  /** The first is the default. */
  readonly voices: readonly { readonly id: string; readonly name: string; readonly lang: string }[];
  /** By the text of the cue; `file` has no folder and no extension, `seconds` is by voice id. */
  readonly clips: Readonly<
    Record<string, { readonly file: string; readonly seconds: Readonly<Record<string, number>> }>
  >;
}

/** The parts of an `HTMLAudioElement` that are used. */
export interface AudioElement {
  src: string;
  readonly paused: boolean;
  readonly ended: boolean;
  onended: ((event: never) => void) | null;
  onerror: ((event: never) => void) | null;
  play(): Promise<void>;
  pause(): void;
}

/** What the voice needs of a session: it follows it and never drives it. */
export interface VoiceSession {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Pick<SessionSnapshot, 'state' | 'segment' | 'segmentTime' | 'cue'>;
}

export interface VoiceSettings {
  readonly muted: boolean;
  readonly voiceURI: string | null;
}

export interface SettingsStore {
  load(): VoiceSettings;
  save(settings: VoiceSettings): void;
}

export type VoiceStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface VoiceChoice {
  readonly voiceURI: string;
  readonly name: string;
}

export interface VoiceSnapshot {
  readonly muted: boolean;
  /** The English voices, sorted; empty where there is no audio. */
  readonly voices: readonly VoiceChoice[];
  /** The voice in use; `null` only when `voices` is empty. */
  readonly voiceURI: string | null;
}

export interface Voice {
  subscribe(listener: () => void): () => void;
  /** The same object until something in it changes. */
  getSnapshot(): VoiceSnapshot;
  setMuted(muted: boolean): void;
  chooseVoice(voiceURI: string): void;
  dispose(): void;
}

export interface VoiceOptions {
  readonly session: VoiceSession;
  readonly synthesiser: VoiceSynthesiser | null;
  /** Called only when there is a synthesiser. */
  readonly createUtterance: (text: string) => VoiceUtterance;
  readonly settings: SettingsStore;
}
