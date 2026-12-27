/**
 * Types of the progress folder: what the user has practised, where it is kept
 * and how the screens record it (decisions 2, 3, 5 and 6 of
 * `docs/changes/23-home-progress/design.md`, PROGRESS-1 to 4; the names are
 * fixed in "Exports" of its `test-design.md`).
 *
 * A day is `YYYY-MM-DD` in the device's own time zone.
 */

/** What is stored. */
export interface Progress {
  readonly version: 1;
  /** Per lesson number, the day it was first completed. */
  readonly completed: Readonly<Record<string, string>>;
  /** Per day, the seconds practised. */
  readonly secondsByDay: Readonly<Record<string, number>>;
}

/** What a stored text holds: `newer` is a version this app does not know. */
export type ParsedProgress =
  | { readonly kind: 'ok'; readonly progress: Progress }
  | { readonly kind: 'unreadable' }
  | { readonly kind: 'newer' };

/** The part of `Storage` the store uses; both members may throw. */
export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Where changes made in other tabs are announced. */
export interface StorageEvents {
  addEventListener(
    type: 'storage',
    listener: (event: { readonly key: string | null }) => void,
  ): void;
}

export interface ProgressStoreOptions {
  /** `null` when the browser has no storage to offer. */
  readonly storage: ProgressStorage | null;
  readonly now: () => Date;
  /** `window` in the app. */
  readonly events?: StorageEvents;
}

/** The progress as a store for `useSyncExternalStore`. */
export interface ProgressStore {
  /** The same object until the progress differs. */
  getSnapshot(): Progress;
  subscribe(listener: () => void): () => void;
  /** Adds practice to today. */
  addPractice(seconds: number): void;
  /** Records a lesson as completed today, unless it already was. */
  completeLesson(lesson: number): void;
}

/** Collects played time and writes it now and then. */
export interface Recorder {
  /** `ms` milliseconds of real time were played. */
  played(ms: number): void;
  /** Writes the whole seconds collected so far. */
  flush(): void;
  /** The lesson was practised to its end. */
  completed(lesson: number): void;
}
