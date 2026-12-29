# Delta: lessons

Part of the [change folder for #24](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#spec-deltas).

## ADDED

### Requirement LESSON-13: Lesson 2

The app SHALL include lesson 2, Part the wild horse's mane, which builds the
movement up from one side to the whole. Every phase of the movement and every cue
SHALL name the published reference it follows, or say that it has none and why.

#### Scenario LESSON-13.1: The course of the lesson

- **WHEN** lesson 2 plays
- **THEN** it shows the left side at half speed, then the right side at half speed, then left, right, left at full speed
- **AND** it says once to stop if anything hurts

#### Scenario LESSON-13.2: Breathing

- **WHEN** a cue of lesson 2 names the breath
- **THEN** the in-breath starts as the hands come to the ball, and the out-breath as they part

#### Scenario LESSON-13.3: In view

- **WHEN** lesson 2 plays at 390 × 844 and 1440 × 900 CSS px
- **THEN** the whole figure is in view all the time, also while it steps back

#### Scenario LESSON-13.4: From Home

- **WHEN** the user opens Home
- **THEN** lesson 2 opens at `#/lesson/2` and its movement at `#/movement/2`
- **AND** finishing lesson 2 marks it as done

## MODIFIED

None.

## REMOVED

None.

## Retired by this change

None.
