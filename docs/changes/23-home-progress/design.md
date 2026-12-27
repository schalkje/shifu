# Design: Home, lesson path and progress

Part of the [change folders](../README.md).

- **Issue:** #23, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #23, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** [`test-design.md`](test-design.md).
- **Spec deltas:** [progress](specs/progress/delta.md), a new capability, and
  [app-shell](specs/app-shell/delta.md).

## Approach

A new folder `app/src/progress/` holds what the user has practised: pure rules,
a store on `localStorage`, and a recorder the two playing screens feed. The
lesson path is data in the lessons layer. Home reads both.

## Decisions

1. **The path is data.** `app/src/lessons/path.ts` exports
   `LESSON_PATH: readonly PathLesson[]`, 24 entries of
   `{ number, name, address: string | null }` in Yang 24's order. `address` is
   the route that opens the lesson, `null` while it has no content. Only
   lesson 1 has one, `/lesson/1`. Names are the common English ones.
2. **What is stored.** `Progress` is
   `{ version: 1, completed: Record<string, string>, secondsByDay: Record<string, number> }`:
   per lesson number the day it was first completed, and per day the seconds
   practised. A day is `YYYY-MM-DD` in the device's own time zone. The key is
   `shifu.progress`.
3. **Pure rules** in `progress/progress.ts`, with the day passed in, never read
   from the clock: `emptyProgress()`, `addPractice(p, day, seconds)`,
   `completeLesson(p, lesson, day)`, which keeps the first day,
   `practiceMinutes(p)`, whole minutes of the total rounded down, and
   `streak(p, today)`. `parseProgress(text)` returns
   `{ kind: 'ok', progress } | { kind: 'unreadable' } | { kind: 'newer' }`.
   `dayOf(date)` gives the local day.
4. **The streak** counts the days in a row that end today, or yesterday when
   today does not count yet. A day counts with 60 seconds of practice or a
   lesson first completed on it.
5. **The store** in `progress/store.ts`:
   `createProgressStore({ storage, now, events })` with `getSnapshot`, `subscribe`,
   `addPractice(seconds)` and `completeLesson(lesson)`. Every change reads the
   stored value again before it adds, so two tabs do not erase each other's
   practice, and it listens to the browser's `storage` event. Storage that is
   missing or throws leaves the progress in memory, and a later write that
   succeeds stores what could not be written before. An unreadable value is
   replaced at the next change. A newer version is never written over: progress
   stays in memory. No case shows an error.
6. **The recorder** in `progress/recorder.ts`: `createRecorder(store)` with
   `played(ms)`, `flush()` and `completed(lesson)`. It adds up played time and
   writes at 10 seconds, on pause, on completion, on leaving the screen and on
   `pagehide`, so the storage is not written on every frame. It keeps a part of
   a second for the next write.
7. **What counts.** The screens call `played(dtMs)` from the figure source's
   `step`, and only while playing. The session's `completed` event completes the
   lesson; `exited` does not. Skipped segments do not matter: the user reached
   the end. The Lesson screen has no end and completes nothing.
8. **The sample session is lesson 1 for now.** `SessionScreen` records its
   completion as lesson 1, since it practises that lesson's movement. #22
   replaces it. It stays unlinked (LESSON-9).
9. **Home.** From top to bottom: the title and its line, the next step as the
   primary button, the progress line, and the path under the heading
   "Yang 24". The button is "Start lesson 1", for the first open lesson not
   completed; when every open lesson is completed it is "Practise lesson 1
   again", for the first. The progress line, "12 minutes practised" and
   "3 days in a row", is there only once there is something to show; below 60
   seconds it says "Less than a minute practised". A
   completed lesson has a tick and the word "Completed".
10. **The path is an ordered list.** An open lesson is a link named by its
    number and name; another is plain text with "Coming soon". Home may now
    scroll down at every size; it still never scrolls sideways.
11. **One store for the app,** made in `app/src/main.tsx`'s module graph as
    `progress/app-progress.ts`, which is the only file that touches
    `localStorage` and `pagehide` and reads the clock.

No ADR: the issue sets `localStorage` with a version, and no account or sync
depends on it.

## Where it lands

- `docs/specs/progress/spec.md` (new) and its row in `docs/specs/README.md`.
- `docs/specs/app-shell/spec.md`: SHELL-1, SHELL-1.3 and the new SHELL-9.
- `docs/architecture/README.md`: the progress folder and its place in the
  layers.
- `docs/changes/README.md`: the index row of this folder.
- `app/README.md`: what Home shows, what is stored, how to clear it, and the
  layout.
- `app/src/lessons/path.ts`, `app/src/progress/`, `app/src/ui/`: decisions 1 to
  11.

## Risks

- A storage format that has to change later: the version number, and the rule
  that a newer one is never overwritten.
- Time around midnight and summer time: days are compared as calendar days, not
  as spans of 24 hours, and the test design covers both.
- Counting twice when a screen is mounted twice or two tabs play: each change
  adds only its own time to the stored value.
