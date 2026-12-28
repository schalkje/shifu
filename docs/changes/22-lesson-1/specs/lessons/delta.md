# Delta: lessons

Part of the [change folder for #22](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement LESSON-12: Lesson 1

The app SHALL ship lesson 1, which teaches Wuji to Qi Shi to a beginner in under
2 minutes, while the figure keeps moving. Its movement and cues SHALL follow the
published references listed in `app/src/lessons/lesson-1.md`.

#### Scenario LESSON-12.1: The course of the lesson

- **WHEN** lesson 1 is validated and its session planned
- **THEN** no problem is reported and it lasts between 1:30 and 2:00
- **AND** it plays five rounds from the start of the step to the lowered arms, the first three at speed 0.5 and the last two at speed 1
- **AND** no two cues of the lesson have the same words
- **AND** each round turns the figure once

#### Scenario LESSON-12.2: The health note

- **WHEN** the first round plays
- **THEN** it says to keep the knees soft, to stop if anything hurts, and to ask your care team first if you have a health condition

#### Scenario LESSON-12.3: Breathing

- **WHEN** the arms start to rise or to lower in a round after the first
- **THEN** a cue says to breathe in as they start to rise, and to breathe out as they start to lower

#### Scenario LESSON-12.4: The figure never jumps

- **WHEN** lesson 1 is sampled every 1 ms from start to end
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m, and no joint goes below the ground

#### Scenario LESSON-12.5: The figure never stands still

- **WHEN** lesson 1 plays from start to end, the steps back between the rounds included
- **THEN** within every 0.2 s some joint moves at least 0.3 mm

## MODIFIED

### Requirement LESSON-9: Lesson page

The app SHALL have a page at `#/lesson/<id>` that plays a lesson, with the
active cue as a caption and buttons to pause or resume, go back, go to the next
segment, exit and mute. The other controls SHALL be behind "More". Only the
development server also plays the sample lesson, at `#/session`, for the tests.

#### Scenario LESSON-9.1: The lesson plays on load

- **WHEN** `#/lesson/1` opens
- **THEN** lesson 1 plays to its end with no input
- **AND** the figure follows the session and the caption shows the active cue

#### Scenario LESSON-9.4: The figure is large

- **WHEN** the lesson page is shown at 390 × 844 CSS px with the panel closed
- **THEN** the canvas takes at least 65 % of the viewport height
- **AND** at 390 × 844, 844 × 390 and 1440 × 900 the page does not scroll, every control can be reached, and every touch target is at least 44 × 44 CSS px
- **AND** at those sizes, 360 × 800 and 320 × 460 every caption of lesson 1 stays clear of the progress bar and the buttons

## REMOVED

None.

## Retired by this change

None.
