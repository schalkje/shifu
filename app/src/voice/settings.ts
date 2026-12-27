/**
 * The voice settings, remembered in the browser's storage (VOICE-3; decision 7
 * of `docs/changes/21-voice-cues/design.md`). No failure of the storage reaches
 * the caller: the app then behaves as if nothing was stored.
 */

import type { SettingsStore, VoiceSettings, VoiceStorage } from './types';

export const SETTINGS_KEY = 'shifu.voice';

export const DEFAULT_SETTINGS: VoiceSettings = Object.freeze({ muted: false, voiceURI: null });

const VERSION = 1;

/** The fields of a stored item, unchecked; none if it is not a JSON object. */
function decode(item: string | null): Partial<Record<'version' | 'muted' | 'voiceURI', unknown>> {
  try {
    const data: unknown = JSON.parse(item ?? 'null');
    return typeof data === 'object' && data !== null ? data : {};
  } catch {
    return {};
  }
}

export function createSettingsStore(
  // Read on each use and inside `try`: a browser may throw on the property itself.
  getStorage: () => VoiceStorage | null = () => globalThis.localStorage,
): SettingsStore {
  return {
    load() {
      try {
        const item = getStorage()?.getItem(SETTINGS_KEY) ?? null;
        const { version, muted, voiceURI } = decode(item);
        if (
          version === VERSION &&
          typeof muted === 'boolean' &&
          (typeof voiceURI === 'string' || voiceURI === null)
        ) {
          return { muted, voiceURI };
        }
      } catch {
        // Failing storage: the defaults.
      }
      return DEFAULT_SETTINGS;
    },

    save({ muted, voiceURI }) {
      try {
        const storage = getStorage();
        if (!storage) {
          return;
        }
        // A newer app's settings are kept for it.
        const { version } = decode(storage.getItem(SETTINGS_KEY));
        if (typeof version === 'number' && version > VERSION) {
          return;
        }
        storage.setItem(SETTINGS_KEY, JSON.stringify({ version: VERSION, muted, voiceURI }));
      } catch {
        // Failing storage: the change holds only while the screen is open.
      }
    },
  };
}
