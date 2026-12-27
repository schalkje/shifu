/**
 * The app's one progress store and recorder (decision 11 of
 * `docs/changes/23-home-progress/design.md`, PROGRESS-1.2 and 4). Only this
 * file touches `localStorage` and `pagehide` and reads the clock.
 */

import { dayOf } from './progress';
import { createRecorder } from './recorder';
import { createProgressStore } from './store';
import type { ProgressStorage, ProgressStore, Recorder } from './types';

function browserStorage(): ProgressStorage | null {
  // The getter itself throws when the browser blocks storage.
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const progressStore: ProgressStore = createProgressStore({
  storage: browserStorage(),
  now: () => new Date(),
  events: window,
});

export const recorder: Recorder = createRecorder(progressStore);

// Closing or reloading the page loses no played time.
window.addEventListener('pagehide', () => recorder.flush());

/** The current day on the device's calendar. */
export function today(): string {
  return dayOf(new Date());
}
