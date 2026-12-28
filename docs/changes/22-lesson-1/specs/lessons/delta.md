# Delta: lessons

Part of the [change folder for #22](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement LESSON-12: Lesson 1

The app SHALL ship lesson 1, which teaches Wuji to Qi Shi to a beginner in about
5 minutes. Its movement and cues SHALL follow the published references listed in
`app/src/lessons/lesson-1.md`.

#### Scenario LESSON-12.1: The course of the lesson

- **WHEN** lesson 1 is validated and its session planned
- **THEN** no problem is reported and it lasts between 4:30 and 5:30
- **AND** it shows the step, the rise and the lowering of the arms twice each at speed 0.5
- **AND** it then practises the whole movement 4 times, the last two with fewer cues

#### Scenario LESSON-12.2: The health note

- **WHEN** the first segment plays
- **THEN** it says to keep the knees soft, to stop if anything hurts, and to ask your care team first if you have a health condition

#### Scenario LESSON-12.3: Breathing

- **WHEN** the arms rise or lower in a demonstration or a practice round
- **THEN** a cue says to breathe in as they start to rise, and to breathe out as they start to lower

#### Scenario LESSON-12.4: The figure never jumps

- **WHEN** lesson 1 is sampled every 1 ms from start to end
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m, and no joint goes below the ground

## MODIFIED

### Requirement LESSON-9: Lesson page

The app SHALL have a page at `#/lesson/<id>` that plays a lesson, with the
active cue as a caption and buttons to pause or resume, go back, go to the next
segment and exit. Only the development server also plays the sample lesson, at
`#/session`, for the tests.

#### Scenario LESSON-9.1: The lesson plays on load

- **WHEN** `#/lesson/1` opens
- **THEN** lesson 1 plays to its end with no input
- **AND** the figure follows the session and the caption shows the active cue

## REMOVED

None.

## Retired by this change

None.
