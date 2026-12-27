/**
 * Types of the voice, which speaks a session's cues (VOICE-1 to 4; decisions 1
 * to 8 of `docs/changes/21-voice-cues/design.md`, the names fixed in
 * `test-design.md` of the same folder).
 *
 * The synthesiser and its voices and utterances are described by the parts of
 * the Web Speech API that are used, so the browser's own objects fit them and
 * so does a test's fake.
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
  onend: ((event: never) => void) | null; // `never`: a real utterance stays assignable
}

export interface VoiceSynthesiser {
  getVoices(): readonly VoiceInfo[];
  speak(utterance: VoiceUtterance): void;
  cancel(): void;
  addEventListener(type: 'voiceschanged', listener: () => void): void;
  removeEventListener(type: 'voiceschanged', listener: () => void): void;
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
  /** The English voices, sorted; empty without speech. */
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
