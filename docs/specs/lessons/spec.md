# Lessons

Part of the [Shifu specs](../README.md).

- **Prefix:** `LESSON`
- **Implemented by:** `app/src/lessons/`, `app/src/animation/blend.ts`,
  `app/src/animation/steps.ts`, `app/src/animation/transition.ts`,
  `app/src/ui/LessonControls.tsx`, `app/src/ui/SessionScreen.tsx`.
- **Decisions:** [ADR 0011](../../adr/0011-lessons-as-data.md),
  [ADR 0013](../../adr/0013-steps-as-foot-keys.md).

A lesson guides practice of one movement through segments with timed cues. The
app plays it hands-free, so that you can follow along and step in only to
pause, repeat, skip or leave.

## Requirements

### Requirement LESSON-1: Lessons are data

A lesson SHALL be data with an id, a title, one movement and an ordered list
of segments. A segment is one of:

- **explain**: the figure still at a movement time for a number of seconds;
- **demonstrate**: a time range of the movement at a playback speed, repeated
  a number of times;
- **hold**: the figure still at a movement time for a number of seconds;
- **practise**: the whole movement at speed 1, repeated a number of times.

Each segment has timed cues with a text, a breath marker (in, out or none)
and whether to speak it. An invalid lesson SHALL be rejected.

#### Scenario LESSON-1.1: A valid lesson is accepted

- **WHEN** a lesson with all four segment kinds and valid fields is validated
- **THEN** no problem is reported

**Verified by:** [`validate.test.ts`](../../../app/src/lessons/validate.test.ts)

#### Scenario LESSON-1.2: An invalid lesson is rejected

- **WHEN** a lesson has a time outside its movement, a demonstrate range whose end is not after its start, a speed that is not a playback speed, a repeat count that is not a whole number of at least 1, a duration of 0 or less, a number that is not finite, no segments, or a cue that is outside its segment, at its end, or not after the cue before it
- **THEN** a message names the segment and the field
- **AND** no session can be created from the lesson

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

The app SHALL have a page at `#/lesson/<id>` that plays a lesson, with the
active cue as a caption and buttons to pause or resume, go back, go to the next
segment and exit. Only the development server also plays the sample lesson, at
`#/session`, for the tests.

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

### Requirement LESSON-10: Lesson 1

The app SHALL ship lesson 1, which teaches Wuji to Qi Shi to a beginner in about
5 minutes. Its movement and cues SHALL follow the published references listed in
[`app/src/lessons/lesson-1.md`](../../../app/src/lessons/lesson-1.md).

#### Scenario LESSON-10.1: The course of the lesson

- **WHEN** lesson 1 is validated and its session planned
- **THEN** no problem is reported and it lasts between 4:30 and 5:30
- **AND** it shows the step, the rise and the lowering of the arms twice each at speed 0.5
- **AND** it then practises the whole movement 4 times, the last two with fewer cues

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts), [`fit.test.ts`](../../../app/src/voice/fit.test.ts)

#### Scenario LESSON-10.2: The health note

- **WHEN** the first segment plays
- **THEN** it says to keep the knees soft, to stop if anything hurts, and to ask your care team first if you have a health condition

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

#### Scenario LESSON-10.3: Breathing

- **WHEN** the arms rise or lower in a demonstration or a practice round
- **THEN** a cue says to breathe in as they start to rise, and to breathe out as they start to lower

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

#### Scenario LESSON-10.4: The figure never jumps

- **WHEN** lesson 1 is sampled every 1 ms from start to end
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m, and no joint goes below the ground

**Verified by:** [`lesson-1.test.ts`](../../../app/src/lessons/lesson-1.test.ts)

## Retired scenario IDs

None.
