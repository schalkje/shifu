# Progress

Part of the [Shifu specs](../README.md).

- **Prefix:** `PROGRESS`
- **Implemented by:** `app/src/progress/`, `app/src/ui/`.

The app keeps what you have practised: the time, the lessons completed and the
days in a row. It stays in your browser. What Home shows of it is in
[SHELL-9](../app-shell/spec.md#requirement-shell-9-home).

## Requirements

### Requirement PROGRESS-1: Practice time

The app SHALL count the time the figure plays, on the Movement screen and in a
session, as practice on the current day of the device's calendar.

#### Scenario PROGRESS-1.1: Only playing counts

- **WHEN** the movement or session plays, is paused, or waits at its start or end
- **THEN** only the time it plays is added to today's practice

**Verified by:** [`recorder.test.ts`](../../../app/src/progress/recorder.test.ts), [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario PROGRESS-1.2: Leaving loses nothing

- **WHEN** the user pauses, leaves the screen or closes the page while practising
- **THEN** the time played until then is stored, to within a second

**Verified by:** [`recorder.test.ts`](../../../app/src/progress/recorder.test.ts), [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario PROGRESS-1.3: A Flow counts

- **WHEN** a Flow plays
- **THEN** the time it plays is added to today's practice
- **AND** the shortest full Flow is at least 60 s, so that the day counts in the streak

**Verified by:** [`flow.test.ts`](../../../app/src/lessons/flow.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

### Requirement PROGRESS-2: Completed lessons

The app SHALL record a lesson as completed when its session in Learn plays to its
end.

#### Scenario PROGRESS-2.1: To the end

- **WHEN** a session in Learn emits `completed`, with or without skipped segments
- **THEN** its lesson is recorded as completed, with the day of the first time

**Verified by:** [`progress.test.ts`](../../../app/src/progress/progress.test.ts), [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario PROGRESS-2.2: Leaving early

- **WHEN** a session emits `exited`, or its screen is left before the end
- **THEN** no lesson is recorded as completed

**Verified by:** [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario PROGRESS-2.3: A Flow completes nothing

- **WHEN** a Flow plays to its end
- **THEN** no lesson is recorded as completed

**Verified by:** [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

### Requirement PROGRESS-3: Streak

The app SHALL compute the streak: the number of days in a row with at least
60 seconds of practice or a lesson first completed on that day.

#### Scenario PROGRESS-3.1: Days in a row

- **WHEN** the streak is computed
- **THEN** it counts back from today, or from yesterday when today does not count yet
- **AND** it stops at the first day that does not count, and is 0 when neither today nor yesterday counts

**Verified by:** [`progress.test.ts`](../../../app/src/progress/progress.test.ts)

#### Scenario PROGRESS-3.2: Calendar days

- **WHEN** the days cross a month, a year, a leap day or a change to or from summer time
- **THEN** each calendar day counts as one day

**Verified by:** [`progress.test.ts`](../../../app/src/progress/progress.test.ts)

### Requirement PROGRESS-4: Storage

The app SHALL keep the progress in the browser, with a version number, and
SHALL send it nowhere.

#### Scenario PROGRESS-4.1: It survives a reload

- **WHEN** the page is reloaded, also without a network connection to anything but the app itself
- **THEN** the progress is the same as before

**Verified by:** [`store.test.ts`](../../../app/src/progress/store.test.ts), [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario PROGRESS-4.2: Storage that fails

- **WHEN** the storage is blocked, throws, is full, or holds a value that cannot be read
- **THEN** the app works, keeps the progress for as long as the page is open, and shows no error

**Verified by:** [`store.test.ts`](../../../app/src/progress/store.test.ts), [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario PROGRESS-4.3: A newer version

- **WHEN** the stored value has a version the app does not know
- **THEN** the app does not change it, and works as in PROGRESS-4.2

**Verified by:** [`store.test.ts`](../../../app/src/progress/store.test.ts)

#### Scenario PROGRESS-4.4: Two tabs

- **WHEN** two tabs record practice in turn
- **THEN** the stored progress holds the practice of both

**Verified by:** [`store.test.ts`](../../../app/src/progress/store.test.ts)

## Retired scenario IDs

None.
