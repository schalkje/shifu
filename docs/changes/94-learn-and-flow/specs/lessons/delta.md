# Delta: lessons

Part of the [change folder for #94](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md).

## ADDED

#### Scenario LESSON-1.4: A segment with its own movement

- **WHEN** a segment names its own movement
- **THEN** its times are checked against that movement, and the session plays that movement in it
- **AND** a segment that names none uses the lesson's movement

#### Scenario LESSON-10.3: Named parts

- **WHEN** the current segment has a label
- **THEN** the label beside the bar is that one
- **AND** in a Flow it is "Settle", "Round n of m" with only the rounds counted, or "Close"

### Requirement LESSON-14: Flow

A Flow SHALL lead the user through lessons they know: standing still, the form
of those lessons at speed 1 in pairs of rounds, one as taught and one mirrored,
and standing still again. It SHALL play hands-free, as a lesson does.

#### Scenario LESSON-14.1: The course of a Flow

- **WHEN** a Flow of one, two or three pairs plays with no input
- **THEN** the figure stands still for 12 s, does two rounds for each pair, as taught and mirrored in turn, and stands still for 20 s
- **AND** before every round but the first it returns to where the Flow began, and stands still there for 8 s when the round before ended with lesson 2, and not at all when it ended with lesson 1
- **AND** the form plays at speed 1

#### Scenario LESSON-14.2: The main Flow

- **WHEN** the main Flow is made for a number of completed lessons
- **THEN** each round holds the lessons from lesson 1 up to the first one not completed, in order
- **AND** it has three pairs

#### Scenario LESSON-14.3: The Flow of one lesson

- **WHEN** `#/flow/2?times=2` opens
- **THEN** it plays two pairs of rounds of lesson 2 alone
- **AND** without a valid number of times it plays three

#### Scenario LESSON-14.4: Breathing

- **WHEN** a Flow plays
- **THEN** in every round a cue names the in-breath and the out-breath

#### Scenario LESSON-14.5: Left and right in words

- **WHEN** a cue of a Flow names a side
- **THEN** in a mirrored round it names the other side
- **AND** both texts have a recording in every voice

#### Scenario LESSON-14.6: The camera turns in a Flow

- **WHEN** a Flow plays and the user has not moved the camera
- **THEN** in each lesson's part of a round the camera turns as that lesson says for its own form, to show the movement, and back, as in LESSON-11
- **AND** in a mirrored round it turns the other way at the same moments
- **AND** every lesson with content has at least one turn for its Flow

### Requirement LESSON-15: Linked and mirrored

The form in a Flow SHALL be made from the movements of its lessons.

#### Scenario LESSON-15.1: Without a stop

- **WHEN** one lesson's movement goes over into the next within a round
- **THEN** the figure stands still for at most 1 s
- **AND** movements whose poses at the join differ are refused

#### Scenario LESSON-15.2: The exact mirror image

- **WHEN** a mirrored round is compared with the round as taught at the same moment
- **THEN** every joint is at the mirrored place within 1e-6 m, left and right swapped, in the upright plane halfway between the feet at the start
- **AND** both rounds start with the feet in the same places when the form starts with the feet side by side, as those of lessons 1 and 2 do

#### Scenario LESSON-15.3: The figure never jumps

- **WHEN** a Flow is sampled every 1 ms around every join, return and change of segment, and every 10 ms elsewhere
- **THEN** no joint moves more than 2 mm in 1 ms
- **AND** every angle stays within the joint limits, but for the ankles while the figure steps back, and every bone keeps its length

## MODIFIED

### Requirement LESSON-1: Lessons are data

A lesson SHALL be data with an id, a title, a movement and an ordered list
of segments; a segment may name its own movement
([LESSON-1.4](../../../../specs/lessons/spec.md#scenario-lesson-14-a-segment-with-its-own-movement)). A segment
is one of:

- **explain**: the figure still at a movement time for a number of seconds;
- **demonstrate**: a time range of the movement at a playback speed, repeated
  a number of times;
- **hold**: the figure still at a movement time for a number of seconds;
- **practise**: the whole movement at speed 1, repeated a number of times.

Each segment has timed cues with a text, a breath marker (in, out or none)
and whether to speak it. A demonstrate or practise segment may have turns
(LESSON-11). An invalid lesson SHALL be rejected.

#### Scenario LESSON-9.4: The figure is large

- **WHEN** the lesson page is shown at 390 × 844 CSS px with the panel closed
- **THEN** the canvas takes at least 65 % of the viewport height
- **AND** at 390 × 844, 844 × 390 and 1440 × 900 the page does not scroll, every control can be reached, and every touch target is at least 44 × 44 CSS px
- **AND** at those sizes, 360 × 800, 320 × 568, 320 × 460, 800 × 280 and 568 × 240 every caption of every lesson in the path that has content, and of its Flow, stays clear of the progress bar and the buttons

### Requirement LESSON-9: Lesson page

The app SHALL have a page at `#/lesson/<id>` that plays a lesson, and at `#/flow`
and `#/flow/<id>` the same page for a Flow (LESSON-14), with the
active cue as a caption and buttons to pause or resume, go back, go to the next
segment, exit and mute. The other controls SHALL be behind "More". The page names
what it plays, and for a Flow says so. Only the
development server also plays the sample lesson, at `#/session`, for the tests.

### Requirement LESSON-10: Progress

The lesson page SHALL show how far the lesson is: one part for each segment, as
wide as the segment is long, with a label such as "Round 2 of 5" beside it. A
segment may have its own label.

## REMOVED

None.

## Retired by this change

None.
