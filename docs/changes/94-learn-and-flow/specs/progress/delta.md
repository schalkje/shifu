# Delta: progress

Part of the [change folder for #94](../../design.md). Changes the
[progress spec](../../../../specs/progress/spec.md).

## ADDED

#### Scenario PROGRESS-1.3: A Flow counts

- **WHEN** a Flow plays
- **THEN** the time it plays is added to today's practice
- **AND** the shortest full Flow is at least 60 s, so that the day counts in the streak

#### Scenario PROGRESS-2.3: A Flow completes nothing

- **WHEN** a Flow plays to its end
- **THEN** no lesson is recorded as completed

## MODIFIED

### Requirement PROGRESS-2: Completed lessons

The app SHALL record a lesson as completed when its session in Learn plays to its
end.

#### Scenario PROGRESS-2.1: To the end

- **WHEN** a session in Learn emits `completed`, with or without skipped segments
- **THEN** its lesson is recorded as completed, with the day of the first time

## REMOVED

None.

## Retired by this change

None.
