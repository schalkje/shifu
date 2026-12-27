/**
 * Adds up played time and writes it to the progress store in whole seconds, so
 * the storage is not written on every frame (decision 6 of
 * `docs/changes/23-home-progress/design.md`, PROGRESS-1 and 2; the details are
 * in "Rules" of its `test-design.md`). The screens say when to flush.
 */

import type { ProgressStore, Recorder } from './types';

/** Played time is written once it reaches this, milliseconds. */
const WRITE_AFTER_MS = 10_000;

export function createRecorder(
  store: Pick<ProgressStore, 'addPractice' | 'completeLesson'>,
): Recorder {
  /** Milliseconds played and not yet handed to the store. */
  let unwritten = 0;

  /** Hands over the whole seconds; the rest waits for the next write. */
  function flush(): void {
    const seconds = Math.floor(unwritten / 1000);
    if (seconds >= 1) {
      unwritten -= seconds * 1000;
      store.addPractice(seconds);
    }
  }

  return {
    played(ms) {
      if (!Number.isFinite(ms) || ms <= 0) {
        return;
      }
      unwritten += ms;
      if (unwritten >= WRITE_AFTER_MS) {
        flush();
      }
    },
    flush,
    completed(lesson) {
      flush();
      store.completeLesson(lesson);
    },
  };
}
