# Delta: progress

Part of the [change folder for #23](../../design.md). A new capability:
`docs/specs/progress/spec.md`, prefix `PROGRESS`. The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement PROGRESS-1: Practice time

The app SHALL count the time the figure plays, on the Lesson screen and in a
session, as practice on the current day of the device's calendar.

#### Scenario PROGRESS-1.1: Only playing counts

- **WHEN** the movement or session plays, is paused, or waits at its start or end
- **THEN** only the time it plays is added to today's practice

#### Scenario PROGRESS-1.2: Leaving loses nothing

- **WHEN** the user pauses, leaves the screen or closes the page while practising
- **THEN** the time played until then is stored, to within a second

### Requirement PROGRESS-2: Completed lessons

The app SHALL record a lesson as completed when its session plays to its end.

#### Scenario PROGRESS-2.1: To the end

- **WHEN** a session emits `completed`, with or without skipped segments
- **THEN** its lesson is recorded as completed, with the day of the first time

#### Scenario PROGRESS-2.2: Leaving early

- **WHEN** a session emits `exited`, or its screen is left before the end
- **THEN** no lesson is recorded as completed

### Requirement PROGRESS-3: Streak

The app SHALL compute the streak: the number of days in a row with at least
60 seconds of practice or a lesson first completed on that day.

#### Scenario PROGRESS-3.1: Days in a row

- **WHEN** the streak is computed
- **THEN** it counts back from today, or from yesterday when today does not count yet
- **AND** it stops at the first day that does not count, and is 0 when neither today nor yesterday counts

#### Scenario PROGRESS-3.2: Calendar days

- **WHEN** the days cross a month, a year, a leap day or a change to or from summer time
- **THEN** each calendar day counts as one day

### Requirement PROGRESS-4: Storage

The app SHALL keep the progress in the browser, with a version number, and
SHALL send it nowhere.

#### Scenario PROGRESS-4.1: It survives a reload

- **WHEN** the page is reloaded, also without a network connection to anything but the app itself
- **THEN** the progress is the same as before

#### Scenario PROGRESS-4.2: Storage that fails

- **WHEN** the storage is blocked, throws, is full, or holds a value that cannot be read
- **THEN** the app works, keeps the progress for as long as the page is open, and shows no error

#### Scenario PROGRESS-4.3: A newer version

- **WHEN** the stored value has a version the app does not know
- **THEN** the app does not change it, and works as in PROGRESS-4.2

#### Scenario PROGRESS-4.4: Two tabs

- **WHEN** two tabs record practice in turn
- **THEN** the stored progress holds the practice of both

## MODIFIED

None.

## REMOVED

None.

## Retired by this change

None.
