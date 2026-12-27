// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createProgressStore } from './store';
import type { Progress, ProgressStorage, StorageEvents } from './types';

const KEY = 'shifu.progress';
const T = '2028-02-29';

const P = (completed: Record<string, string>, secondsByDay: Record<string, number>): Progress => ({
  version: 1,
  completed,
  secondsByDay,
});

/** A storage that holds a map, can be made to throw, and logs what is written. */
function fakeStorage(text?: string) {
  const map = new Map<string, string>(text === undefined ? [] : [[KEY, text]]);
  const fail = { get: false, set: false };
  const writes: string[] = [];
  const storage: ProgressStorage = {
    getItem(key) {
      if (fail.get) {
        throw new Error('getItem failed');
      }
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      if (fail.set) {
        throw new Error('setItem failed');
      }
      writes.push(value);
      map.set(key, value);
    },
  };
  /** The stored value, parsed. */
  const value = (): unknown => JSON.parse(map.get(KEY) ?? 'null');
  return { ...storage, map, fail, writes, value };
}

/** A clock that shows a local time such as `2028-02-29T12:00`. */
function fakeClock(local: string) {
  let current = local;
  return {
    now: () => new Date(current),
    set(next: string) {
      current = next;
    },
  };
}

function fakeEvents() {
  const listeners: ((event: { readonly key: string | null }) => void)[] = [];
  const events: StorageEvents = {
    addEventListener(_type, listener) {
      listeners.push(listener);
    },
  };
  return {
    ...events,
    emit(key: string | null) {
      for (const listener of listeners) {
        listener({ key });
      }
    },
  };
}

/** A store at noon on `T`, on a storage seeded with `text`. */
function setup(text?: string) {
  const storage = fakeStorage(text);
  const clock = fakeClock(`${T}T12:00`);
  const store = createProgressStore({ storage, now: clock.now });
  return { storage, clock, store };
}

describe('completing a lesson', () => {
  it('PROGRESS-2.1 a: keeps and stores the day it was completed', () => {
    const { storage, store } = setup();
    store.completeLesson(1);
    expect(store.getSnapshot()).toEqual(P({ '1': T }, {}));
    expect(storage.value()).toEqual(P({ '1': T }, {}));
  });

  it('PROGRESS-2.1 b: the first day stays, and nothing changes', () => {
    const { storage, clock, store } = setup();
    store.completeLesson(1);
    const snapshot = store.getSnapshot();
    const listener = vi.fn();
    store.subscribe(listener);
    for (const day of ['2028-03-01', '2028-02-01']) {
      clock.set(`${day}T12:00`);
      store.completeLesson(1);
    }
    expect(store.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
    expect(storage.value()).toEqual(P({ '1': T }, {}));
  });

  it('PROGRESS-2.1 d: practice counts for the day of the change, across midnight', () => {
    const { storage, clock, store } = setup();
    clock.set('2028-02-29T23:59:59');
    store.addPractice(1);
    clock.set('2028-03-01T00:00:00');
    store.addPractice(1);
    const expected = P({}, { [T]: 1, '2028-03-01': 1 });
    expect(store.getSnapshot()).toEqual(expected);
    expect(storage.value()).toEqual(expected);
  });
});

describe('storage that fails', () => {
  it('PROGRESS-4.2 a: without a storage the progress is kept in memory', () => {
    const clock = fakeClock(`${T}T12:00`);
    const store = createProgressStore({ storage: null, now: clock.now });
    store.addPractice(10);
    store.addPractice(5);
    store.completeLesson(1);
    expect(store.getSnapshot()).toEqual(P({ '1': T }, { [T]: 15 }));
  });

  it('PROGRESS-4.2 b: when reading throws from the start, nothing is written', () => {
    const storage = fakeStorage();
    storage.fail.get = true;
    const store = createProgressStore({ storage, now: fakeClock(`${T}T12:00`).now });
    store.addPractice(10);
    store.addPractice(10);
    expect(store.getSnapshot()).toEqual(P({}, { [T]: 20 }));
    expect(storage.writes).toEqual([]);
  });

  it('PROGRESS-4.2 c: what could not be written is stored once by a later write', () => {
    const { storage, store } = setup(JSON.stringify(P({}, { [T]: 100 })));
    storage.fail.set = true;
    store.addPractice(10);
    store.addPractice(10);
    expect(store.getSnapshot()).toEqual(P({}, { [T]: 120 }));
    expect(storage.value()).toEqual(P({}, { [T]: 100 }));
    storage.fail.set = false;
    store.addPractice(5);
    expect(store.getSnapshot()).toEqual(P({}, { [T]: 125 }));
    expect(storage.value()).toEqual(P({}, { [T]: 125 }));
  });

  it('PROGRESS-4.2 d: a read that throws keeps the known progress and writes nothing', () => {
    const { storage, store } = setup(JSON.stringify(P({}, { [T]: 100 })));
    storage.fail.get = true;
    store.addPractice(10);
    expect(store.getSnapshot()).toEqual(P({}, { [T]: 110 }));
    expect(storage.writes).toEqual([]);
    storage.fail.get = false;
    store.addPractice(5);
    expect(store.getSnapshot()).toEqual(P({}, { [T]: 115 }));
    expect(storage.value()).toEqual(P({}, { [T]: 115 }));
  });

  it('PROGRESS-4.2 e: an unreadable value is left alone until a change replaces it', () => {
    const { storage, store } = setup('not json');
    expect(store.getSnapshot()).toEqual(P({}, {}));
    expect(storage.map.get(KEY)).toBe('not json');
    store.addPractice(10);
    expect(storage.value()).toEqual(P({}, { [T]: 10 }));
  });

  it('PROGRESS-4.2 f: seconds that are not finite or not above 0 change nothing', () => {
    const { storage, store } = setup();
    const snapshot = store.getSnapshot();
    const listener = vi.fn();
    store.subscribe(listener);
    for (const seconds of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      store.addPractice(seconds);
    }
    expect(store.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
    expect(storage.writes).toEqual([]);
  });

  it('PROGRESS-4.2 g: a lesson written later keeps the day it was completed', () => {
    const { storage, clock, store } = setup();
    storage.fail.set = true;
    store.completeLesson(1);
    clock.set('2028-03-01T12:00');
    storage.fail.set = false;
    store.addPractice(1);
    expect(storage.value()).toEqual(P({ '1': T }, { '2028-03-01': 1 }));
  });
});

describe('a newer version', () => {
  it('PROGRESS-4.3 a: is never written over, and the progress is kept in memory', () => {
    const text = '{"version":2,"things":[1]}';
    const { storage, store } = setup(text);
    store.addPractice(10);
    store.completeLesson(1);
    expect(storage.map.get(KEY)).toBe(text);
    expect(storage.writes).toEqual([]);
    expect(store.getSnapshot()).toEqual(P({ '1': T }, { [T]: 10 }));
  });

  it('PROGRESS-4.3 b: that appears after the store was made is left alone', () => {
    const { storage, store } = setup(JSON.stringify(P({}, { [T]: 100 })));
    storage.map.set(KEY, '{"version":2}');
    store.addPractice(10);
    expect(storage.map.get(KEY)).toBe('{"version":2}');
    expect(store.getSnapshot()).toEqual(P({}, { [T]: 110 }));
  });
});

/** Two stores on one storage, each with its own events, as in two tabs. */
function twoTabs() {
  const storage = fakeStorage();
  const now = fakeClock(`${T}T12:00`).now;
  const eventsA = fakeEvents();
  const eventsB = fakeEvents();
  const a = createProgressStore({ storage, now, events: eventsA });
  const b = createProgressStore({ storage, now, events: eventsB });
  return { storage, a, b, eventsB };
}

describe('two tabs', () => {
  it('PROGRESS-4.4 a: neither erases the practice of the other', () => {
    const { storage, a, b } = twoTabs();
    a.addPractice(10);
    b.addPractice(20);
    a.addPractice(5);
    expect(storage.value()).toEqual(P({}, { [T]: 35 }));
    expect(a.getSnapshot()).toEqual(P({}, { [T]: 35 }));
  });

  it('PROGRESS-4.4 b: a lesson completed in one survives practice in the other', () => {
    const { storage, a, b } = twoTabs();
    a.completeLesson(1);
    b.addPractice(10);
    expect(storage.value()).toEqual(P({ '1': T }, { [T]: 10 }));
  });

  it('PROGRESS-4.4 c: a storage event shows the change without writing', () => {
    const { storage, a, b, eventsB } = twoTabs();
    const listener = vi.fn();
    b.subscribe(listener);
    a.addPractice(10);
    const writes = storage.writes.length;
    eventsB.emit(KEY);
    expect(b.getSnapshot()).toEqual(P({}, { [T]: 10 }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(storage.writes).toHaveLength(writes);
  });

  it('PROGRESS-4.4 d: another key, or no difference, changes nothing', () => {
    const { a, b, eventsB } = twoTabs();
    a.addPractice(10);
    eventsB.emit(KEY);
    const snapshot = b.getSnapshot();
    const listener = vi.fn();
    b.subscribe(listener);
    eventsB.emit('other');
    eventsB.emit(KEY);
    expect(b.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
  });

  it('PROGRESS-4.4 e: a cleared storage empties the progress', () => {
    const { storage, a, b, eventsB } = twoTabs();
    a.addPractice(10);
    eventsB.emit(KEY);
    expect(b.getSnapshot()).toEqual(P({}, { [T]: 10 }));
    storage.map.clear();
    eventsB.emit(null);
    expect(b.getSnapshot()).toEqual(P({}, {}));
  });

  it('PROGRESS-4.4 f: the snapshot is one object until the progress differs', () => {
    const { store } = setup();
    const first = store.getSnapshot();
    expect(store.getSnapshot()).toBe(first);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.addPractice(1);
    const second = store.getSnapshot();
    expect(second).not.toBe(first);
    expect(second).toEqual(P({}, { [T]: 1 }));
    expect(first).toEqual(P({}, {}));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.addPractice(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
