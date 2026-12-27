# Test design: Home, lesson path and progress

Part of the [change folder for #23](design.md).

The cases the tests must cover, and what the code tasks (T3, T5) and the test
tasks (T4, T6) must agree on. T4 writes the unit tests (Vitest, `node`), T6 the
end-to-end tests (Playwright).

## Shared fixtures and conventions

### Exports (T3)

```ts
// lessons/path.ts
export interface PathLesson {
  readonly number: number;
  readonly name: string;
  readonly address: string | null;
}
export const LESSON_PATH: readonly PathLesson[];

// progress/types.ts
export interface Progress {
  readonly version: 1;
  readonly completed: Readonly<Record<string, string>>;
  readonly secondsByDay: Readonly<Record<string, number>>;
}
export type ParsedProgress =
  | { readonly kind: 'ok'; readonly progress: Progress }
  | { readonly kind: 'unreadable' }
  | { readonly kind: 'newer' };
export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface StorageEvents {
  addEventListener(type: 'storage', listener: (event: { readonly key: string | null }) => void): void;
}
export interface ProgressStoreOptions {
  readonly storage: ProgressStorage | null;
  readonly now: () => Date;
  readonly events?: StorageEvents; // `window` in the app
}
export interface ProgressStore {
  getSnapshot(): Progress;
  subscribe(listener: () => void): () => void;
  addPractice(seconds: number): void;
  completeLesson(lesson: number): void;
}
export interface Recorder {
  played(ms: number): void;
  flush(): void;
  completed(lesson: number): void;
}

// progress/progress.ts
export function emptyProgress(): Progress;
export function addPractice(p: Progress, day: string, seconds: number): Progress;
export function completeLesson(p: Progress, lesson: number, day: string): Progress;
export function practiceMinutes(p: Progress): number;
export function streak(p: Progress, today: string): number;
export function parseProgress(text: string): ParsedProgress;
export function dayOf(date: Date): string;

// progress/store.ts
export function createProgressStore(options: ProgressStoreOptions): ProgressStore;
// progress/recorder.ts
export function createRecorder(store: Pick<ProgressStore, 'addPractice' | 'completeLesson'>): Recorder;
// progress/app-progress.ts
export const progressStore: ProgressStore;
export const recorder: Recorder; // one for the app; flushed on `pagehide`
export function today(): string; // dayOf(new Date())
```

### Rules

- The pure functions change no input. `progress.ts` may use `Date.UTC` for
  calendar arithmetic but never reads the clock.
- `addPractice` (pure and store) with seconds that are not finite or not above
  0 changes nothing. Fractions are kept.
- A day counts for the streak when its seconds are at least 60 or it is a value
  in `completed`. Days after `today` are ignored.
- `parseProgress`: not JSON, or not an object, is `unreadable`. A numeric
  `version` above 1 is `newer`, whatever else it holds. Any other `version` but
  the number 1 is `unreadable`. Version 1 is `ok` only if `completed` and
  `secondsByDay` are objects (not arrays or null); each `completed` key matches
  `[1-9][0-9]*` and its value is a day; each `secondsByDay` key is a day and its
  value a finite number of at least 0. A day is `YYYY-MM-DD` and exists in the
  calendar. One bad entry makes the whole value `unreadable`. Other properties
  are dropped.
- The store reads once when made and never writes without a change. A change
  reads again, and writes only after a read that did not throw and did not find
  `newer`. No error leaves the store.
- `getSnapshot()` is the stored progress plus every change this store has not
  managed to write; a later successful write stores those once. A read that
  throws or finds `newer` leaves the last known stored progress; one that finds
  nothing or `unreadable` makes it empty.
- The snapshot is the same object until the progress differs; then it is a new
  one and each listener is called once, after it is set. The members work when
  passed unbound.
- The store listens on `events` from when it is made. On `key`
  `'shifu.progress'` or `null` it reads again, without writing.
- The day of a change is `dayOf(now())` at the call. So up to 10 s played just
  before midnight may count for the next day.
- The recorder ignores `ms` that is not finite or not above 0. It adds up `ms`;
  at 10000 or more it writes. A write is `addPractice(whole seconds)` when that
  is at least 1, and the rest stays. `flush()` writes at any amount.
  `completed(n)` flushes, then calls `completeLesson(n)`.
- `app-progress.ts` gets `window.localStorage` inside `try`, since the getter
  itself can throw, and passes `null` then.

### What the screens call (T5)

- In `step`: if playing before the clock advances (`playback.playing`, or the
  session's state `playing`), `recorder.played(dtMs)`, then advance. So the
  last frame counts, at any speed as real time, and a session's explanations
  and holds count too.
- When the playback or session changes and is not playing: `recorder.flush()`.
  In the cleanup that `start` returns: `recorder.flush()`.
- Session event `completed`: `recorder.completed(1)`. `exited`: nothing more.

### The path

`number` is 1 to 24 in this order. Only number 1 has an `address`,
`'/lesson/1'`; the others `null`. Apostrophes are U+0027. The form does single
whip twice, so 9 and 11 have the same name.

| No. | Name | No. | Name |
|---|---|---|---|
| 1 | Commencing form | 13 | Kick with the right heel |
| 2 | Part the wild horse's mane | 14 | Strike the ears with both fists |
| 3 | White crane spreads its wings | 15 | Turn and kick with the left heel |
| 4 | Brush knee and step forward | 16 | Snake creeps down, left |
| 5 | Play the lute | 17 | Snake creeps down, right |
| 6 | Repulse the monkey | 18 | Fair lady works the shuttles |
| 7 | Grasp the sparrow's tail, left | 19 | Needle at sea bottom |
| 8 | Grasp the sparrow's tail, right | 20 | Fan through the back |
| 9 | Single whip | 21 | Turn, deflect, parry and punch |
| 10 | Wave hands like clouds | 22 | Apparent close-up |
| 11 | Single whip | 23 | Cross hands |
| 12 | High pat on horse | 24 | Closing form |

### Home (T5)

In DOM order inside `main`:

1. `h1` "Shifu" and today's line, unchanged.
2. The primary link, `class="button-primary"`, to `#/lesson/<n>`: for the first
   lesson with an address that is not completed, `Start lesson <n>`; else
   `Practise lesson <n> again` for the first with an address.
3. The progress line, a `p`, only when the total seconds are above 0 or a
   lesson is completed. In it, each in its own element: `<m> minutes practised`
   (`1 minute practised`; `Less than a minute practised` below 60 seconds), and, when the streak is
   at least 1, `<s> days in a row` (`1 day in a row`). Numbers have no
   separators.
4. `h2` "Yang 24", then one `ol` of 24 `li`; no other list. No list markers are
   shown, so the number is not doubled.
   - Each `li` has `<n>. <name>` as the whole text of one element: with an
     address, a link whose accessible name is exactly that
     (`1. Commencing form`); else not a link or button.
   - Without an address, an element with the text `Coming soon`.
   - Completed, an element with the text `Completed`, outside the link, and a
     tick in another element with `aria-hidden="true"`.

There are no other headings, links or buttons. Classes, wrappers and layout are
free. Every link is at least 44 by 44.

### Unit tests (T4)

- Files start with `// @vitest-environment node`; test names start with the
  scenario ID. Stored text is parsed and compared with `toEqual`; key order is
  free.
- Shorthand below: `P(c, s)` is `{version: 1, completed: c, secondsByDay: s}`;
  `T` is `'2028-02-29'`.
- The fakes, in `store.test.ts`:
  - `fakeStorage(text?)`: a `Map` seeded at `shifu.progress`, with `fail.get`
    and `fail.set` that make `getItem` or `setItem` throw, and `writes`, the
    values written.
  - `fakeClock(local)`: `now()` returns a new `Date` of a local time such as
    `'2028-02-29T12:00'`, without `Z`; `set(local)` changes it.
  - `fakeEvents()`: a `StorageEvents` with `emit(key)`.
- `recorder.test.ts` uses a fake store that logs calls as `add <s>` and
  `complete <n>`, and passes only integer `ms`.
- The `dayOf` cases set `process.env.TZ = 'Europe/Amsterdam'`, restore it, and
  first assert that `new Date('2026-03-28T23:00:00Z').getHours()` is 0, so a
  zone that did not take fails.

### End-to-end tests (T6)

- New helpers live in `home.spec.ts`. `test.use({ timezoneId:
  'Europe/Amsterdam' })`. No case needs real time, so none is tagged
  `@real-time`.
- **Clock:** `clock.install({ time: NOW })`, `clock.pauseAt(NOW + 1000 ms)`
  before `goto`, with `NOW` = `2028-03-01T12:00:00+01:00`; `M` below is
  `'2028-03-01'`.
- **Step:** `clock.fastForward(250)`, one frame. After `Play` on the lesson the
  first step counts 0 ms, so `k` steps count `(k - 1) * 250`. Open the lesson
  with `advance(100)` twice first. On `#/session`, one step after load draws the
  first frame (0 ms); "session at x s" steps until `.lesson` has
  `data-time` x. The bar fades while stepping: use `clickBar`.
- **Stored** is the parsed `localStorage` value, polled.
- **Seed:** an init script sets the key once, guarded by a `sessionStorage`
  flag, so a reload does not set it again. Each test starts with empty storage.
- Issue #18 adds two camera buttons to the drawer in a parallel change. No case
  here counts drawer controls or depends on their order.

### Existing tests of Home

| File | Change |
|---|---|
| `shell.spec.ts` | `homeControls` gets the link `1. Commencing form`. SHELL-4.1 Home keeps `expectNoScroll(page, false)`, which already allows scrolling down and not sideways; the same with progress is SHELL-9.1 case d, in `home.spec.ts`. SHELL-1.3 gets case b below |
| `bar.spec.ts` | SHELL-8.1, Tab and Enter: the first Tab and the lesson's Tab order stay. Add, per theme: on a fresh Home, Tab twice focuses `1. Commencing form` with the ring, and Enter opens `#/lesson/1` |
| `theme.spec.ts`, `lesson.spec.ts` | None. They use `h1`, `Start lesson 1` by exact name, and "no link to the session", which all still hold |

### Evidence (T6)

With `SHIFU_EVIDENCE=1`, seeded as SHELL-9.3 case a, full-page screenshots of
Home to `docs/changes/23-home-progress/evidence/`:
`home-390x844-light.png`, `home-390x844-dark.png`, `home-844x390-light.png`,
`home-844x390-dark.png`, `home-1440x900-light.png`, `home-1440x900-dark.png`.

### Trial break

T4 makes `dayOf` return `date.toISOString().slice(0, 10)`. PROGRESS-3.2 case h
must fail. T4 reverts it and reports the failure.

## Cases

### PROGRESS-1.1: Only playing counts

Implemented by: T4 (a, b, in `recorder.test.ts`), T6 (c to g, in
`home.spec.ts`).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `played(250)` 39 times, then once more | No call, then `add 10` |
| b | edge | `played(0)`, `(-5)`, `(NaN)`, `(Infinity)`, `(1000)`, `flush()` | Only `add 1` |
| c | normal | Lesson, paused at start, 40 steps; `Play`, 42 steps; `Pause`; 40 steps | Nothing stored; then `P({}, {M: 10})`, unchanged after the last steps |
| d | edge | Lesson, speed 2, `Play`, 18 steps, `Pause` | `data-time` `8.50`; stored `M: 4` |
| e | edge | Lesson, `Play`, 50 steps; 40 more | `data-time` `12.00`, `Play`; stored `M: 12` both times |
| f | normal | Session at 5.50 s, `Pause`, 20 steps; `Play`, 5 steps, `Pause` | `M: 5`; then `M: 6` (the half second was kept) |
| g | edge | Session to `completed` with no input; 40 more steps | `P({"1": M}, {M: 49})` both times |

### PROGRESS-1.2: Leaving loses nothing

Implemented by: T4 (a to d), T6 (e to h).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `played(1600)`, `flush()`, `flush()`, `played(400)`, `flush()` | `add 1`, nothing, `add 1` |
| b | edge | `flush()`; `played(999)`, `flush()`; `played(1)`, `flush()` | No call, no call, `add 1` |
| c | edge | `played(10500)`, `flush()`, `played(500)`, `flush()` | `add 10`, nothing, `add 1` |
| d | edge | `played(250)` 100 times, `flush()` twice | `add 10`, `add 10`, `add 5` and no more |
| e | edge | Lesson, `Play`, 40 steps; 2 more | Nothing stored (9.75 s); then `M: 10` while still playing |
| f | normal | Lesson, `Play`, 14 steps, the `Home` link | Nothing stored before the press; then `M: 3` |
| g | normal | Lesson, `Play`, 14 steps, `page.reload()` | `M: 3` (written by `pagehide`) |
| h | edge | Session at 3.25 s, the `Home` link | `M: 3` |

### PROGRESS-2.1: To the end

Implemented by: T4 (a to d; a, b in `progress.test.ts` and `store.test.ts`, c
in `recorder.test.ts`), T6 (e, f).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Store at `T`: `completeLesson(1)` | Snapshot and stored `P({"1": T}, {})` |
| b | edge | Again with the clock at `2028-03-01`, then at `2028-02-01`; also pure `completeLesson` with those days | Day stays `T`; same snapshot object, no listener call |
| c | normal | `played(3200)`, `completed(1)`; `completed(1)` | `add 3`, `complete 1`; `complete 1` |
| d | edge | Clock `2028-02-29T23:59:59`, `addPractice(1)`; `2028-03-01T00:00:00`, `addPractice(1)` | `{T: 1, '2028-03-01': 1}` |
| e | normal | Session with no input to `completed` | Stored `P({"1": M}, {M: 49})`; `Home` shows `Completed` at lesson 1 |
| f | edge | Session at 2.25 s, `Next` four times | `P({"1": M}, {M: 2})` |

### PROGRESS-2.2: Leaving early

Implemented by: T6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Session at 5.50 s, `Exit` | `P({}, {M: 5})` |
| b | normal | Session at 5.50 s, the `Home` link | `P({}, {M: 5})`; no `Completed`; `Start lesson 1` |
| c | edge | Session at 2.25 s, `Next` three times, the `Home` link | `completed` is `{}` |
| d | edge | Session at 5.50 s, `page.reload()` | `completed` is `{}` |
| e | edge | Lesson played to its end | `completed` is `{}` |

### PROGRESS-3.1: Days in a row

Implemented by: T4, in `progress.test.ts`. `t` is `'2028-03-15'`, `t-1` the day
before; seconds are 60 unless given.

| Case | Kind | Given | Expected `streak(p, t)` |
|---|---|---|---|
| a | normal | `t`, `t-1`, `t-2` | 3 |
| b | edge | `t: 60`; `t: 59`; empty progress | 1; 0; 0 |
| c | edge | `t-1`, `t-2`, without `t`; the same with `t: 59` | 2; 2 |
| d | edge | Only `t-2` | 0 |
| e | edge | `t`, `t-1`, `t-3` | 2 |
| f | normal | `completed {"1": t}`, no seconds; `completed {"1": t-1}` and `t` | 1; 2 |
| g | edge | `addPractice(t, 30)` twice | 1 |
| h | edge | Only `t+1: 600`; `t` and `t+1` | 0; 1 |
| i | edge | `t-1`, `t`, `t+1`, `t+2` (the clock went back) | 2 |

`practiceMinutes`, in the same file:

| Case | Kind | Given | Expected |
|---|---|---|---|
| j | edge | Total 0; 59; 59.999; 60; 119; 120 | 0; 0; 0; 1; 1; 2 |
| k | edge | 30 on each of two days; only a completed lesson | 1; 0 |

### PROGRESS-3.2: Calendar days

Implemented by: T4, in `progress.test.ts`. Each listed day has 60 s; `today` is
the last one.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `2027-01-31`, `2027-02-01` | streak 2 |
| b | edge | `2026-12-31`, `2027-01-01` | 2 |
| c | edge | `2028-02-28`, `2028-02-29`, `2028-03-01` | 3 |
| d | edge | `2028-02-28`, `2028-03-01` | 1 |
| e | edge | `2027-02-28`, `2027-03-01` | 2 |
| f | edge | `2026-03-28`, `29`, `30`, in Europe/Amsterdam | 3 |
| g | edge | `2026-10-24`, `25`, `26`, in Europe/Amsterdam | 3 |
| h | edge | Amsterdam, `dayOf` of `2026-03-28T23:00:00Z`, `2026-03-29T22:00:00Z`, `2026-10-24T22:00:00Z`, `2026-10-25T22:59:59Z`, `2026-10-25T23:00:00Z` | `2026-03-29`, `2026-03-30`, `2026-10-25`, `2026-10-25`, `2026-10-26` |
| i | edge | `dayOf(new Date(2027, 0, 5))`; `new Date(2026, 11, 31, 23, 59, 59, 999)` | `2027-01-05`; `2026-12-31` |

### PROGRESS-4.1: It survives a reload

Implemented by: T6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Lesson, `Play`, 42 steps, `Pause`, `Home`, reload | Stored equals what it was; `Less than a minute practised` |
| b | normal | Seed as SHELL-9.3 case a, reload | The same stored string and Home texts |
| c | edge | Case a with every request to another origin aborted and all requests recorded | The same; no request to another origin, and every request is a `GET` |

### PROGRESS-4.2: Storage that fails

Implemented by: T4 (a to i; a to g in `store.test.ts`, h, i in
`progress.test.ts`), T6 (j to l).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | failure | `storage: null`; `addPractice(10)`, `addPractice(5)`, `completeLesson(1)` | Snapshot `P({"1": T}, {T: 15})`, no throw |
| b | failure | `fail.get` from the start; `addPractice(10)` twice | Snapshot `{T: 20}`; `writes` empty |
| c | failure | Stored `{T: 100}`, `fail.set`; `addPractice(10)` twice; clear it; `addPractice(5)` | Snapshot 120, stored 100; then both 125 |
| d | edge | Stored `{T: 100}`; `fail.get`, `addPractice(10)`; clear it; `addPractice(5)` | Snapshot 110, nothing written; then both 115 |
| e | failure | Stored `not json` | Snapshot empty, text untouched; after `addPractice(10)` stored `P({}, {T: 10})` |
| f | edge | `addPractice(0)`, `(-1)`, `(NaN)`, `(Infinity)` | Same snapshot object, no listener call, no write |
| g | edge | `fail.set`; `completeLesson(1)`; clock `2028-03-01`, clear it, `addPractice(1)` | Stored `P({"1": T}, {'2028-03-01': 1})` |
| h | normal | `parseProgress` of `P({}, {})`; `P({"1": T}, {T: 0, '2028-03-01': 12.5})`; `P({}, {})` with `"x": 1` | `ok` with that progress; the third without `x` |
| i | failure | Each of: empty, `not json`, `{`, `null`, `5`, `"a"`, `true`, `[]`, `{}`; `version` `"1"`, `0`, `-1`; `{"version":1}`; `completed` `null`, `[]`, `{"1":5}`, `{"a":T}`, `{"0":T}`, `{"01":T}`, `{"1":"2027-02-29"}`; a second of `-1`, `"10"`, `null`, `1e999`; a day key `2028-2-9`, `2027-02-29`, `2028-13-01`, `2028-01-00`, `today` | `{kind: 'unreadable'}` for each. A row that varies one field is otherwise a valid version 1 |
| j | failure | Init script: the `localStorage` getter throws `SecurityError`. Session at 2.25 s, `Next` four times, `Home` link | `Practise lesson 1 again`, `Less than a minute practised`, `1 day in a row`, `Completed`; no page error, no `alert` role |
| k | failure | Init script: `Storage.prototype.setItem` throws `QuotaExceededError`; the same steps | The same |
| l | failure | Seed `not json` | Home with no progress line, text untouched; after lesson, `Play`, 6 steps, `Home`: stored `P({}, {M: 1})`, no page error |

### PROGRESS-4.3: A newer version

Implemented by: T4, in `store.test.ts` (a, b) and `progress.test.ts` (c).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Stored `{"version":2,"things":[1]}`; `addPractice(10)`, `completeLesson(1)` | Text unchanged, `writes` empty; snapshot `P({"1": T}, {T: 10})` |
| b | edge | Stored `{T: 100}`; store made; text replaced by `{"version":2}`; `addPractice(10)` | Text stays `{"version":2}`; snapshot `{T: 110}` |
| c | edge | `parseProgress` of `{"version":2}`, `{"version":99,"x":1}`, `{"version":1.5}`, `P({}, {})` with version 2 | `{kind: 'newer'}` for each |

### PROGRESS-4.4: Two tabs

Implemented by: T4, in `store.test.ts`. A and B are stores on one fake storage.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `A.addPractice(10)`, `B.addPractice(20)`, `A.addPractice(5)` | Stored and A's snapshot `{T: 35}` |
| b | normal | `A.completeLesson(1)`, `B.addPractice(10)` | Stored `P({"1": T}, {T: 10})` |
| c | normal | `A.addPractice(10)`, `eventsB.emit('shifu.progress')` | B's snapshot `{T: 10}`, its listener called once, nothing written by B |
| d | edge | Then `emit('other')`, `emit('shifu.progress')` | Same object, no call |
| e | edge | Storage map cleared, `emit(null)` | Empty progress |
| f | edge | One store: `getSnapshot` twice; subscribe, `addPractice(1)`; unsubscribe, `addPractice(1)` | One object; then a new one, the old unchanged, one call; then no call |

### SHELL-1.3: To the lesson and back

Implemented by: T6, in `shell.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The existing tests | Unchanged |
| b | normal | On Home, the link `1. Commencing form`; then `Home` | `#/lesson/1` with the figure; then `#/` and Home |

### SHELL-9.1: The path

Implemented by: T4 (a, in `path.test.ts`), T6 (b to e, in `home.spec.ts`).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `LESSON_PATH` | 24 entries; numbers 1 to 24; names equal the table's array; addresses `'/lesson/1'`, then 23 `null` |
| b | normal | Fresh Home | `h2` `Yang 24`; one `ol`, no `ul`, 24 items whose `<n>. <name>` texts are the table's in order |
| c | normal | The same | In the list one link, `1. Commencing form`, `href` `#/lesson/1`; 23 `Coming soon`, none in the first item. On Home 2 links, no button |
| d | edge | At 390 x 844, 844 x 390 and 1440 x 900, seeded as SHELL-9.3 case a | No sideways scroll; both links reachable and at least 44 by 44; `24. Closing form` is in the viewport after `scrollIntoViewIfNeeded` |
| e | edge | Seed `completed {"2": M}` | Item 2 has `Completed` and `Coming soon`, no link |

### SHELL-9.2: The next step

Implemented by: T6, in `home.spec.ts`. With one open lesson, "the first such"
of several cannot be tested yet.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Fresh Home | One `.button-primary`, `Start lesson 1`, `href` `#/lesson/1` |
| b | normal | Seed `completed {"1": M}`; press it | `Practise lesson 1 again`, no `Start lesson 1`; `#/lesson/1` opens |
| c | edge | Seed `P({}, {M: 600})` | `Start lesson 1` |
| d | edge | Seed `completed {"2": M}` | `Start lesson 1` |

### SHELL-9.3: Progress

Implemented by: T6, in `home.spec.ts`, on the clock at `NOW`. "No streak": no
text ends in `in a row`.

| Case | Kind | Given (seed) | Expected |
|---|---|---|---|
| a | normal | `P({"1": '2028-02-28'}, {'2028-02-28': 600, '2028-02-29': 90, M: 60})` | `12 minutes practised`, `3 days in a row`, one `Completed`, in item 1 |
| b | edge | `P({}, {M: 60})` | `1 minute practised`, `1 day in a row` |
| c | edge | `P({}, {M: 59})` | `Less than a minute practised`, no streak |
| d | edge | `P({}, {'2028-02-20': 600})` | `10 minutes practised`, no streak |
| e | edge | `P({"1": M}, {})` | `Less than a minute practised`, `1 day in a row`, `Completed` |
| f | edge | `P({}, {'2028-02-29': 60, '2028-02-28': 60})` | `2 minutes practised`, `2 days in a row` |
| g | normal | No seed; then `P({}, {M: 0})` | No text matching `practised`, `in a row` or `Completed`, both times |
| h | edge | Home open; a second page of the same context sets `P({"1": M}, {M: 600})` | Without a reload: `10 minutes practised`, `1 day in a row`, `Completed`, `Practise lesson 1 again` |
