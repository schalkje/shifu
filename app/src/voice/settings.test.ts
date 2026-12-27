// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSettingsStore, DEFAULT_SETTINGS, SETTINGS_KEY } from './settings';
import type { VoiceStorage } from './types';

const DEFAULTS = { muted: false, voiceURI: null };
const CHOSEN = { muted: true, voiceURI: 'urn:ben' };

function memoryStorage(item?: string) {
  const items = new Map<string, string>(item === undefined ? [] : [[SETTINGS_KEY, item]]);
  return {
    getItem: (key: string): string | null => items.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      items.set(key, value);
    },
    item: (): string | null => items.get(SETTINGS_KEY) ?? null,
  };
}

const fail = (): never => {
  throw new Error('storage');
};

describe('voice settings', () => {
  it('VOICE-3.1 i: saves the settings and loads them back', () => {
    const storage = memoryStorage();
    const store = createSettingsStore(() => storage);
    expect(store.load()).toEqual(DEFAULTS);
    expect(DEFAULT_SETTINGS).toEqual(DEFAULTS);

    store.save(CHOSEN);

    expect(JSON.parse(storage.item() ?? 'null')).toEqual({ version: 1, ...CHOSEN });
    expect(createSettingsStore(() => storage).load()).toEqual(CHOSEN);
  });

  it.each([
    'x',
    'null',
    '[]',
    '{}',
    '{"version":1,"muted":"yes","voiceURI":null}',
    '{"version":1,"muted":true}',
    '{"version":1,"muted":true,"voiceURI":5}',
    '{"version":0,"muted":true,"voiceURI":null}',
  ])('VOICE-3.1 j: the unreadable item %s gives the defaults and is written over', (item) => {
    const storage = memoryStorage(item);
    const store = createSettingsStore(() => storage);

    expect(store.load()).toEqual(DEFAULTS);
    store.save(CHOSEN);

    expect(JSON.parse(storage.item() ?? 'null')).toEqual({ version: 1, ...CHOSEN });
  });

  it('VOICE-3.1 k: leaves the settings of a newer version as they are', () => {
    const newer = '{"version":2,"muted":true,"voiceURI":"urn:x"}';
    const storage = memoryStorage(newer);
    const store = createSettingsStore(() => storage);

    expect(store.load()).toEqual(DEFAULTS);
    store.save(CHOSEN);

    expect(storage.item()).toBe(newer);
  });

  it.each<[string, () => VoiceStorage | null]>([
    ['there is no storage', () => null],
    ['getting the storage throws', fail],
    ['getItem throws', () => ({ ...memoryStorage(), getItem: fail })],
    ['setItem throws', () => ({ ...memoryStorage(), setItem: fail })],
  ])('VOICE-3.1 l: gives the defaults and does not throw when %s', (_name, getStorage) => {
    const store = createSettingsStore(getStorage);

    expect(store.load()).toEqual(DEFAULTS);
    expect(() => store.save(CHOSEN)).not.toThrow();
  });
});
