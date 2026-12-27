# Delta: lessons

Part of the [change folder for #19](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

#### Scenario LESSON-4.3: Steps back where the feet stand elsewhere

- **GIVEN** a lesson on the stepping test movement
- **WHEN** the session goes to a pose whose feet stand elsewhere, at a repetition, a new segment, Next or Back
- **THEN** the figure steps there, one foot at a time, the other still within 1 mm
- **AND** no joint moves more than 2 mm between samples 1 ms apart
- **AND** the time the planned steps take is in the durations the session reports before it starts

## MODIFIED

### Requirement LESSON-4: No jumps

When the pose at the end of a segment or repetition differs from the pose the
next one starts in, the session SHALL insert a blend between them. It lasts 1 s
when the feet stand in the same places; otherwise the figure steps there, for
as long as the steps take. Exit, and play after the end, go to the start pose
at once.

#### Scenario LESSON-4.1: Blends only where poses differ

- **WHEN** a session lists its segments and blends
- **THEN** there is a blend wherever two consecutive poses differ, and none where they are the same
- **AND** it lasts 1 s wherever the feet of the two poses stand in the same places

Scenario LESSON-4.2 does not change.

## REMOVED

None.

## Retired by this change

None.
