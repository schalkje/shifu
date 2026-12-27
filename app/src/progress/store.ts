/**
 * The progress on a storage (decision 5 of
 * `docs/changes/23-home-progress/design.md`, PROGRESS-4; the details are in
 * "Rules" of its `test-design.md`).
 *
 * Every change reads the stored value again before it adds, so two tabs do not
 * erase each other's practice. What could not be written stays pending and is
 * added on top of what is read, until a write succeeds. A newer version is
 * never written over, and no storage error leaves the store.
 */

import { addPractice, completeLesson, dayOf, emptyProgress, parseProgress } from './progress';
import type { Progress, ProgressStore, ProgressStoreOptions } from './types';

const KEY = 'shifu.progress';

function sameRecord<T>(a: Readonly<Record<string, T>>, b: Readonly<Record<string, T>>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

function sameProgress(a: Progress, b: Progress): boolean {
  return sameRecord(a.completed, b.completed) && sameRecord(a.secondsByDay, b.secondsByDay);
}

export function createProgressStore({ storage, now, events }: ProgressStoreOptions): ProgressStore {
  /** The stored progress as last known. */
  let stored = emptyProgress();
  /** Seconds per day not written yet. */
  const pendingSeconds = new Map<string, number>();
  /** Lessons not written yet, each with the day it was first completed. */
  const pendingCompleted = new Map<number, string>();
  const listeners = new Set<() => void>();

  /** Reads the storage into `stored`; returns whether it may be written to. */
  function read(): boolean {
    if (storage === null) {
      return false;
    }
    let text: string | null;
    try {
      text = storage.getItem(KEY);
    } catch {
      return false;
    }
    if (text === null) {
      stored = emptyProgress();
      return true;
    }
    const parsed = parseProgress(text);
    if (parsed.kind === 'newer') {
      return false;
    }
    // An unreadable value is replaced at the next change.
    stored = parsed.kind === 'ok' ? parsed.progress : emptyProgress();
    return true;
  }

  function withPending(base: Progress): Progress {
    let progress = base;
    for (const [day, seconds] of pendingSeconds) {
      progress = addPractice(progress, day, seconds);
    }
    for (const [lesson, day] of pendingCompleted) {
      progress = completeLesson(progress, lesson, day);
    }
    return progress;
  }

  read();
  let snapshot = stored;

  /** Replaces the snapshot and notifies, if the progress differs from it. */
  function publish(): void {
    const next = withPending(stored);
    if (sameProgress(next, snapshot)) {
      return;
    }
    snapshot = next;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  /** Writes the pending changes, if there is anything new and the storage takes it. */
  function commit(): void {
    if (read()) {
      const next = withPending(stored);
      try {
        if (!sameProgress(next, stored)) {
          storage?.setItem(KEY, JSON.stringify(next));
          stored = next;
        }
        pendingSeconds.clear();
        pendingCompleted.clear();
      } catch {
        // The changes stay pending for a later write.
      }
    }
    publish();
  }

  events?.addEventListener('storage', ({ key }) => {
    // A `null` key means the whole storage was cleared.
    if (key === KEY || key === null) {
      read();
      publish();
    }
  });

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    addPractice(seconds) {
      if (!Number.isFinite(seconds) || seconds <= 0) {
        return;
      }
      const day = dayOf(now());
      pendingSeconds.set(day, (pendingSeconds.get(day) ?? 0) + seconds);
      commit();
    },
    completeLesson(lesson) {
      if (!pendingCompleted.has(lesson)) {
        pendingCompleted.set(lesson, dayOf(now()));
      }
      commit();
    },
  };
}
