# Lessons

Part of the [Shifu specs](../README.md).

- **Prefix:** `LESSON`
- **Implemented by:** `app/src/lessons/`, `app/src/animation/blend.ts`,
  `app/src/animation/steps.ts`, `app/src/animation/transition.ts`,
  `app/src/animation/link.ts`, `app/src/animation/mirror.ts`,
  `app/src/ui/LessonControls.tsx`, `app/src/ui/LessonPanel.tsx`,
  `app/src/ui/LessonProgressBar.tsx`, `app/src/ui/SessionScreen.tsx`,
  `app/src/ui/camera-turn.ts`.
- **Decisions:** [ADR 0011](../../adr/0011-lessons-as-data.md),
  [ADR 0013](../../adr/0013-steps-as-foot-keys.md),
  [ADR 0015](../../adr/0015-flow-built-from-lessons.md).

A lesson guides practice of one movement through segments with timed cues. The
app plays it hands-free, so that you can follow along and step in only to
pause, repeat, skip or leave. Playing a lesson itself is called Learn; a Flow
([LESSON-14](#requirement-lesson-14-flow)) leads through lessons you know.

## Requirements

### Requirement LESSON-1: Lessons are data

A lesson SHALL be data with an id, a title, a movement and an ordered list
of segments; a segment may name its own movement
([LESSON-1.4](#scenario-lesson-14-a-segment-with-its-own-movement)). A segment
is one of:

- **explain**: the figure still at a movement time for a number of seconds;
- **demonstrate**: a time range of the movement at a playback speed, repeated
  a number of times;
- **hold**: the figure still at a movement time for a number of seconds;
- **practise**: the whole movement at speed 1, repeated a number of times.

Each segment has timed cues with a text, a breath marker (in, out or none)
and whether to speak it. A demonstrate or practise segment may have turns
(LESSON-11). An invalid lesson SHALL be rejected.

#### Scenario LESSON-1.1: A valid lesson is accepted

- **WHEN** a lesson with all four segment kinds and valid fields is validated
- **THEN** no problem is reported

**Verified by:** [`validate.test.ts`](../../../app/src/lessons/validate.test.ts)

#### Scenario LESSON-1.2: An invalid lesson is rejected

- **WHEN** a lesson has a time outside its movement, a demonstrate range whose end is not after its start, a speed that is not a playback speed, a repeat count that is not a whole number of at least 1, a duration of 0 or less, a number that is not finite, no segments, or a cue that is outside its segment, at its end, or not after the cue before it
- **THEN** a message names the segment and the field
- **AND** no session can be created from the lesson

**Verified by:** [`validate.test.ts`](../../../app/src/lessons/validate.test.ts), [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-1.3: Turns are checked

- **WHEN** a segment has a turn that is outside its time range, whose end is not after its start, that overlaps or comes before the turn before it, or whose angle is 0, not finite or beyond 180 degrees either way
- **THEN** a message names the segment and the field
- **AND** a lesson with valid turns, or with none, is accepted

**Verified by:** [`validate.test.ts`](../../../app/src/lessons/validate.test.ts)

#### Scenario LESSON-1.4: A segment with its own movement

- **WHEN** a segment names its own movement
- **THEN** its times are checked against that movement, and the session plays that movement in it
- **AND** a segment that names none uses the lesson's movement

**Verified by:** [`validate.test.ts`](../../../app/src/lessons/validate.test.ts), [`session.test.ts`](../../../app/src/lessons/session.test.ts)

### Requirement LESSON-2: Hands-free session

A session SHALL play a lesson from start to end with no input, and SHALL
report its planned duration before it plays. The same time steps SHALL give
the same state.

#### Scenario LESSON-2.1: Every segment plays in order

- **WHEN** a session is advanced with no input
- **THEN** it plays every segment in order, each demonstrate and practise segment its full number of repetitions
- **AND** it then emits `completed` with an empty list of skipped segments

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-2.2: The total time is known in advance

- **WHEN** a session plays to its end with no input
- **THEN** the time it took equals the sum of the segment and blend durations it reported before it started, whatever the size of the steps

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

### Requirement LESSON-3: Timed cues

A session SHALL expose at most one active cue, with its text, breath marker
and speak flag.

#### Scenario LESSON-3.1: Cues follow the movement

- **GIVEN** a demonstrate or practise segment
- **WHEN** the movement reaches a cue's time
- **THEN** that cue becomes active, on every repetition and at every speed

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-3.2: Cues follow the clock while the figure is still

- **GIVEN** an explain or hold segment
- **WHEN** a cue's seconds since the segment began have passed
- **THEN** that cue becomes active

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-3.3: A cue lasts until the next

- **WHEN** a cue is active
- **THEN** it stays active until the next cue starts or its segment ends
- **AND** no cue is active in a blend that leads into another segment

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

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

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts), [`session-steps.test.ts`](../../../app/src/lessons/session-steps.test.ts)

#### Scenario LESSON-4.2: The figure never jumps

- **WHEN** the sample lesson is sampled every 1 ms across every segment boundary and through every blend
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m
- **AND** every planted ankle stays within 1e-6 m of its target

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-4.3: Steps back where the feet stand elsewhere

- **GIVEN** a lesson on the stepping test movement
- **WHEN** the session goes to a pose whose feet stand elsewhere, at a repetition, a new segment, Next or Back
- **THEN** the figure steps there, one foot at a time, the other still within 1 mm
- **AND** no joint moves more than 2 mm between samples 1 ms apart
- **AND** the time the planned steps take is in the durations the session reports before it starts

**Verified by:** [`session-steps.test.ts`](../../../app/src/lessons/session-steps.test.ts)

### Requirement LESSON-5: Pause and resume

The session SHALL let the user pause and resume.

#### Scenario LESSON-5.1: Pause freezes the session

- **WHEN** the session is paused and time passes
- **THEN** the session time, the pose and the active cue do not change
- **AND** resume continues from the same point

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

### Requirement LESSON-6: Next

The session SHALL let the user skip to the next segment.

#### Scenario LESSON-6.1: Next skips the current segment

- **WHEN** the user goes to the next segment
- **THEN** the session moves to the start of the following segment, through a blend if the poses differ
- **AND** the segment left is recorded as skipped

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-6.2: Next on the last segment completes

- **WHEN** the user presses next in the last segment
- **THEN** the session ends and emits `completed` with that segment in the skipped list

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

### Requirement LESSON-7: Back

The session SHALL let the user repeat a segment or return to the previous one.

#### Scenario LESSON-7.1: Back early in a segment

- **WHEN** the user goes back less than 2 s after a segment that is not the first began, or during the blend that leads into it
- **THEN** the session moves to the start of the previous segment

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-7.2: Back later in a segment

- **WHEN** the user goes back 2 s or more after a segment began, or at any time in the first segment
- **THEN** the session restarts that segment

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario LESSON-7.3: A replayed segment is not skipped

- **GIVEN** a segment recorded as skipped
- **WHEN** the user goes back to it and it plays to its end
- **THEN** `completed` does not list it as skipped

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

### Requirement LESSON-8: Exit

The session SHALL let the user leave at any time.

#### Scenario LESSON-8.1: Exit stops the session

- **GIVEN** a session that has started and not completed
- **WHEN** the user exits
- **THEN** the session stops, returns to its start and emits `exited` with the segment it was in
- **AND** it does not emit `completed`

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts)

### Requirement LESSON-9: Lesson page

The app SHALL have a page at `#/lesson/<id>` that plays a lesson, and at `#/flow`
and `#/flow/<id>` the same page for a Flow (LESSON-14), with the
active cue as a caption and buttons to pause or resume, go back, go to the next
segment, exit and mute. The other controls SHALL be behind "More". The page names
what it plays, and for a Flow says so. Only the
development server also plays the sample lesson, at `#/session`, for the tests.

#### Scenario LESSON-9.1: The lesson plays on load

- **WHEN** `#/lesson/1` opens
- **THEN** lesson 1 plays to its end with no input
- **AND** the figure follows the session and the caption shows the active cue

**Verified by:** [`lesson-1.spec.ts`](../../../app/e2e/lesson-1.spec.ts), [`lesson.spec.ts`](../../../app/e2e/lesson.spec.ts)

#### Scenario LESSON-9.2: The buttons control the session

- **WHEN** the user presses Pause, Play, Back, Next or Exit
- **THEN** the session pauses, resumes, goes back, goes to the next segment or exits
- **AND** after Exit it stands at its start, not playing

**Verified by:** [`lesson.spec.ts`](../../../app/e2e/lesson.spec.ts)

#### Scenario LESSON-9.3: More

- **WHEN** the user presses "More" on the lesson page
- **THEN** a panel over the canvas, or on a phone held sideways over the progress bar ([SHELL-4.3](../app-shell/spec.md#scenario-shell-43-the-lesson-page-sideways)), shows Rotation, Follow me, Front, Side, Rear, Mirror and the choice of voice, and the lesson keeps playing
- **AND** pressing "More" again or Escape closes it
- **AND** the canvas keeps its size, whether the panel is open or closed

**Verified by:** [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

#### Scenario LESSON-9.4: The figure is large

- **WHEN** the lesson page is shown at 390 × 844 CSS px with the panel closed
- **THEN** the canvas takes at least 65 % of the viewport height
- **AND** at 390 × 844, 844 × 390 and 1440 × 900 the page does not scroll, every control can be reached, and every touch target is at least 44 × 44 CSS px
- **AND** at those sizes, 360 × 800, 320 × 568, 320 × 460, 800 × 280 and 568 × 240 every caption of every lesson in the path that has content, and of its Flow, stays clear of the progress bar and the buttons

**Verified by:** [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

### Requirement LESSON-10: Progress

The lesson page SHALL show how far the lesson is: one part for each segment, as
wide as the segment is long, with a label such as "Round 2 of 5" beside it. A
segment may have its own label.

#### Scenario LESSON-10.1: The bar follows the lesson

- **WHEN** the lesson plays, or the user goes to the next segment, goes back or exits
- **THEN** the parts before the current segment are full, its own part shows how much of it has played, and those after it are empty
- **AND** after the last segment every part is full

**Verified by:** [`lesson-progress.test.ts`](../../../app/src/lessons/lesson-progress.test.ts), [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

#### Scenario LESSON-10.2: The bar is named

- **WHEN** a screen reader reads the lesson page
- **THEN** it finds one progress bar with a name, the percentage played and that label

**Verified by:** [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

#### Scenario LESSON-10.3: Named parts

- **WHEN** the current segment has a label
- **THEN** the label beside the bar is that one
- **AND** in a Flow it is "Settle", "Round n of m" with only the rounds counted, or "Close"

**Verified by:** [`lesson-progress.test.ts`](../../../app/src/lessons/lesson-progress.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

### Requirement LESSON-11: Gentle turning

A segment that moves MAY ask for turns: a range of movement time and an angle
from which to see the figure. During a lesson the camera SHALL turn to that angle
and back to the front smoothly, and the user's own choice of view SHALL go first.

#### Scenario LESSON-11.1: The camera turns and comes back

- **WHEN** the lesson plays on after it reached a turn, passed its end, or left it by Next or Back
- **THEN** the camera turns towards the angle asked for, or back to the front, without passing it
- **AND** with angles within 60 degrees of the front it never moves more than 1 degree in 1/60 s
- **AND** the turning takes the same time whatever the frame rate

**Verified by:** [`session.test.ts`](../../../app/src/lessons/session.test.ts), [`camera-turn.test.ts`](../../../app/src/ui/camera-turn.test.ts), [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

#### Scenario LESSON-11.2: The user goes first

- **WHEN** the user drags the figure, or uses Rotation, Front, Side or Rear
- **THEN** the camera stays where the user put it, also at the next turn
- **AND** "Follow me" gives the follow-me view and lets the lesson turn the camera again

**Verified by:** [`camera-turn.test.ts`](../../../app/src/ui/camera-turn.test.ts), [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

#### Scenario LESSON-11.3: Pause and exit

- **WHEN** the session is paused while the camera turns
- **THEN** the camera stands still until the session goes on
- **AND** on Exit it is at the front at once, unless the user had moved it

**Verified by:** [`camera-turn.test.ts`](../../../app/src/ui/camera-turn.test.ts), [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

#### Scenario LESSON-11.4: Reduced motion

- **WHEN** the device asks for reduced motion
- **THEN** the lesson does not turn the camera

**Verified by:** [`camera-turn.test.ts`](../../../app/src/ui/camera-turn.test.ts), [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

### Requirement LESSON-12: Lesson 1

The app SHALL ship lesson 1, which teaches Wuji to Qi Shi to a beginner in under
2 minutes, while the figure keeps moving. Its movement and cues SHALL follow the
published references listed in
[`app/src/lessons/lesson-1.md`](../../../app/src/lessons/lesson-1.md).

#### Scenario LESSON-12.1: The course of the lesson

- **WHEN** lesson 1 is validated and its session planned
- **THEN** no problem is reported and it lasts between 1:30 and 2:00
- **AND** it plays five rounds from the start of the step to the lowered arms, the first three at speed 0.5 and the last two at speed 1
- **AND** no two cues of the lesson have the same words
- **AND** each round turns the figure once

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

#### Scenario LESSON-12.2: The health note

- **WHEN** the first round plays
- **THEN** it says to keep the knees soft, to stop if anything hurts, and to ask your care team first if you have a health condition

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

#### Scenario LESSON-12.3: Breathing

- **WHEN** the arms start to rise or to lower in a round after the first
- **THEN** a cue says to breathe in as they start to rise, and to breathe out as they start to lower

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

#### Scenario LESSON-12.4: The figure never jumps

- **WHEN** lesson 1 is sampled every 1 ms from start to end
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m, and no joint goes below the ground

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

#### Scenario LESSON-12.5: The figure never stands still

- **WHEN** lesson 1 plays from start to end, the steps back between the rounds included
- **THEN** within every 0.2 s some joint moves at least 0.3 mm

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

### Requirement LESSON-13: Lesson 2

The app SHALL include lesson 2, Part the wild horse's mane, which builds the
movement up from one side to the whole. Every phase of the movement and every cue
SHALL name the published reference it follows, or say that it has none and why.

#### Scenario LESSON-13.1: The course of the lesson

- **WHEN** lesson 2 plays
- **THEN** it shows the left side at half speed, then the right side at half speed, then left, right, left at full speed
- **AND** it says once to stop if anything hurts

**Verified by:** [`lesson-2.test.ts`](../../../app/src/lessons/lesson-2.test.ts)

#### Scenario LESSON-13.2: Breathing

- **WHEN** a cue of lesson 2 names the breath
- **THEN** the in-breath starts as the hands come to the ball, and the out-breath as they part

**Verified by:** [`lesson-2.test.ts`](../../../app/src/lessons/lesson-2.test.ts)

#### Scenario LESSON-13.3: In view

- **WHEN** lesson 2 plays at 390 × 844 and 1440 × 900 CSS px
- **THEN** the whole figure is in view all the time, also while it steps back

**Verified by:** [`lesson-2.spec.ts`](../../../app/e2e/lesson-2.spec.ts)

#### Scenario LESSON-13.4: From Home

- **WHEN** the user opens Home
- **THEN** lesson 2 opens at `#/lesson/2` and its movement at `#/movement/2`
- **AND** finishing lesson 2 marks it as done

**Verified by:** [`lesson-2.spec.ts`](../../../app/e2e/lesson-2.spec.ts)

### Requirement LESSON-14: Flow

A Flow SHALL lead the user through lessons they know: standing still, the form
of those lessons at speed 1 in pairs of rounds, one as taught and one mirrored,
and standing still again. It SHALL play hands-free, as a lesson does.

#### Scenario LESSON-14.1: The course of a Flow

- **WHEN** a Flow of one, two or three pairs plays with no input
- **THEN** the figure stands still for 12 s, does two rounds for each pair, as taught and mirrored in turn, and stands still for 20 s
- **AND** before every round but the first it returns to where the Flow began, and stands still there for 8 s when the round before ended with lesson 2, and not at all when it ended with lesson 1
- **AND** the form plays at speed 1

**Verified by:** [`flow.test.ts`](../../../app/src/lessons/flow.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

#### Scenario LESSON-14.2: The main Flow

- **WHEN** the main Flow is made for a number of completed lessons
- **THEN** each round holds the lessons from lesson 1 up to the first one not completed, in order
- **AND** it has three pairs

**Verified by:** [`progress.test.ts`](../../../app/src/progress/progress.test.ts), [`flow.test.ts`](../../../app/src/lessons/flow.test.ts), [`path.test.ts`](../../../app/src/lessons/path.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

#### Scenario LESSON-14.3: The Flow of one lesson

- **WHEN** `#/flow/2?times=2` opens
- **THEN** it plays two pairs of rounds of lesson 2 alone
- **AND** without a valid number of times it plays three

**Verified by:** [`flow.test.ts`](../../../app/src/lessons/flow.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

#### Scenario LESSON-14.4: Breathing

- **WHEN** a Flow plays
- **THEN** in every round a cue names the in-breath and the out-breath

**Verified by:** [`flow.test.ts`](../../../app/src/lessons/flow.test.ts)

#### Scenario LESSON-14.5: Left and right in words

- **WHEN** a cue of a Flow names a side
- **THEN** in a mirrored round it names the other side
- **AND** both texts have a recording in every voice

**Verified by:** [`flow.test.ts`](../../../app/src/lessons/flow.test.ts), [`fit.test.ts`](../../../app/src/voice/fit.test.ts), [`recordings.test.ts`](../../../app/src/voice/recordings.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

#### Scenario LESSON-14.6: The camera turns in a Flow

- **WHEN** a Flow plays and the user has not moved the camera
- **THEN** in each lesson's part of a round the camera turns as that lesson says for its own form, to show the movement, and back, as in LESSON-11
- **AND** in a mirrored round it turns the other way at the same moments
- **AND** every lesson with content has at least one turn for its Flow

**Verified by:** [`flow.test.ts`](../../../app/src/lessons/flow.test.ts), [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

### Requirement LESSON-15: Linked and mirrored

The form in a Flow SHALL be made from the movements of its lessons.

#### Scenario LESSON-15.1: Without a stop

- **WHEN** one lesson's movement goes over into the next within a round
- **THEN** the figure stands still for at most 1 s
- **AND** movements whose poses at the join differ are refused

**Verified by:** [`link.test.ts`](../../../app/src/animation/link.test.ts), [`flow.test.ts`](../../../app/src/lessons/flow.test.ts)

#### Scenario LESSON-15.2: The exact mirror image

- **WHEN** a mirrored round is compared with the round as taught at the same moment
- **THEN** every joint is at the mirrored place within 1e-6 m, left and right swapped, in the upright plane halfway between the feet at the start
- **AND** both rounds start with the feet in the same places when the form starts with the feet side by side, as those of lessons 1 and 2 do

**Verified by:** [`mirror.test.ts`](../../../app/src/animation/mirror.test.ts), [`flow.test.ts`](../../../app/src/lessons/flow.test.ts)

#### Scenario LESSON-15.3: The figure never jumps

- **WHEN** a Flow is sampled every 1 ms around every join, return and change of segment, and every 10 ms elsewhere
- **THEN** no joint moves more than 2 mm in 1 ms
- **AND** every angle stays within the joint limits, but for the ankles while the figure steps back, and every bone keeps its length

**Verified by:** [`flow-steps.test.ts`](../../../app/src/lessons/flow-steps.test.ts), [`press-mid-step.test.ts`](../../../app/src/lessons/press-mid-step.test.ts)

## Retired scenario IDs

None.
