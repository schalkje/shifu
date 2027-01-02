# Delta: lessons

Part of the [change folder for #103](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#spec-deltas).

## ADDED

#### Scenario LESSON-14.7: A lead into the form

- **WHEN** a round of a Flow starts with lesson 3
- **THEN** it begins with the feet side by side and one bow step of lesson 2, with its cues, and goes on into the form of lesson 3
- **AND** in a round where lesson 2 comes before lesson 3, the form of lesson 3 follows its last bow step without another one

#### Scenario LESSON-15.4: An end on the ball of a foot

- **WHEN** the last movement of a round ends with a foot on its ball
- **THEN** the foot stays so until the figure steps back, and its ball stays within 1 mm of its place
- **AND** two movements that would join with a foot on its ball are refused

### Requirement LESSON-16: Lesson 3

The app SHALL include lesson 3, White crane spreads its wings, which builds the
movement up from slow to full speed. Every phase of the movement, every palm and every
cue SHALL name the published reference it follows, or say that it has none and why.

#### Scenario LESSON-16.1: The course of the lesson

- **WHEN** lesson 3 plays
- **THEN** every round starts with the feet side by side, does one bow step to the left and goes on into the form with at most 1 s of standing still
- **AND** the first rounds are at half speed and the last ones at full speed
- **AND** it says once to stop if anything hurts

#### Scenario LESSON-16.2: Breathing

- **WHEN** a cue of lesson 3 names the breath
- **THEN** the in-breath starts as the hands come to the ball, and the out-breath as they open, in the form from when the right hand rises

#### Scenario LESSON-16.3: In view

- **WHEN** lesson 3 plays at 390 × 844 and 1440 × 900 CSS px
- **THEN** the whole figure is in view all the time, also while it steps back

#### Scenario LESSON-16.4: From Home

- **WHEN** the user opens Home
- **THEN** lesson 3 opens at `#/lesson/3`, its movement at `#/movement/3` and its Flow at `#/flow/3`
- **AND** finishing lesson 3 marks it as done

## MODIFIED

#### Scenario LESSON-14.1: The course of a Flow

- **WHEN** a Flow of one, two or three pairs plays with no input
- **THEN** the figure stands still for 12 s, does two rounds for each pair, as taught and mirrored in turn, and stands still for 20 s
- **AND** before every round but the first it returns to where the Flow began, and stands still there for 8 s when the round before ended with lesson 2 or 3, and not at all when it ended with lesson 1
- **AND** the form plays at speed 1

#### Scenario LESSON-15.2: The exact mirror image

- **WHEN** a mirrored round is compared with the round as taught at the same moment
- **THEN** every joint is at the mirrored place within 1e-6 m, left and right swapped, in the upright plane halfway between the feet at the start
- **AND** both rounds start with the feet in the same places when the form starts with the feet side by side, as those of lessons 1 to 3 do

## REMOVED

None.

## Retired by this change

None.
