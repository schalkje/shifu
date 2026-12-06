/**
 * Subscribe/snapshot adapters for `useSyncExternalStore` (decision 11 of
 * `docs/changes/5-stick-plus-figure/design.md`). They keep the playback state
 * machine and the view free of React.
 */

import type { Playback, PlaybackSnapshot } from '../animation/types';

/** What `useSyncExternalStore` needs: a stable snapshot until something changes. */
export interface Store<T> {
  subscribe(listener: () => void): () => void;
  getSnapshot(): T;
}

/** The playback as a store; its snapshot object is stable until a change. */
export function createPlaybackStore(playback: Playback): Store<PlaybackSnapshot> {
  return {
    subscribe: (listener) => playback.subscribe(listener),
    getSnapshot: () => playback.getSnapshot(),
  };
}

/** A store of one value, with a setter that notifies only on a change. */
export interface ValueStore<T> extends Store<T> {
  set(value: T): void;
}

export function createValueStore<T>(initial: T): ValueStore<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => value,
    set(next) {
      if (Object.is(next, value)) {
        return;
      }
      value = next;
      for (const listener of [...listeners]) {
        listener();
      }
    },
  };
}
