# Delta: lessons

Part of the [change folder for #59](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#spec-deltas).

## ADDED

#### Scenario LESSON-1.3: Turns are checked

- **WHEN** a segment has a turn that is outside its time range, whose end is not after its start, that overlaps or comes before the turn before it, or whose angle is 0, not finite or beyond 180 degrees either way
- **THEN** a message names the segment and the field
- **AND** a lesson with valid turns, or with none, is accepted

#### Scenario LESSON-9.3: More

- **WHEN** the user presses "More" on the lesson page
- **THEN** a panel over the canvas shows Rotation, Follow me, Front, Side, Rear, Mirror and the choice of voice, and the lesson keeps playing
- **AND** pressing "More" again or Escape closes it
- **AND** the canvas keeps its size, whether the panel is open or closed

#### Scenario LESSON-9.4: The figure is large

- **WHEN** the lesson page is shown at 390 × 844 CSS px with the panel closed
- **THEN** the canvas takes at least 65 % of the viewport height
- **AND** at 390 × 844, 844 × 390 and 1440 × 900 the page does not scroll, every control can be reached, and every touch target is at least 44 × 44 CSS px

### Requirement LESSON-10: Progress

The lesson page SHALL show how far the lesson is: one part for each segment, as
wide as the segment is long, with a label such as "Round 2 of 5" beside it.

#### Scenario LESSON-10.1: The bar follows the lesson

- **WHEN** the lesson plays, or the user goes to the next segment, goes back or exits
- **THEN** the parts before the current segment are full, its own part shows how much of it has played, and those after it are empty
- **AND** after the last segment every part is full

#### Scenario LESSON-10.2: The bar is named

- **WHEN** a screen reader reads the lesson page
- **THEN** it finds one progress bar with a name, the percentage played and that label

### Requirement LESSON-11: Gentle turning

A segment that moves MAY ask for turns: a range of movement time and an angle
from which to see the figure. During a lesson the camera SHALL turn to that angle
and back to the front smoothly, and the user's own choice of view SHALL go first.

#### Scenario LESSON-11.1: The camera turns and comes back

- **WHEN** the lesson plays on after it reached a turn, passed its end, or left it by Next or Back
- **THEN** the camera turns towards the angle asked for, or back to the front, without passing it
- **AND** with angles within 60 degrees of the front it never moves more than 1 degree in 1/60 s
- **AND** the turning takes the same time whatever the frame rate

#### Scenario LESSON-11.2: The user goes first

- **WHEN** the user drags the figure, or uses Rotation, Front, Side or Rear
- **THEN** the camera stays where the user put it, also at the next turn
- **AND** "Follow me" gives the follow-me view and lets the lesson turn the camera again

#### Scenario LESSON-11.3: Pause and exit

- **WHEN** the session is paused while the camera turns
- **THEN** the camera stands still until the session goes on
- **AND** on Exit it is at the front at once, unless the user had moved it

#### Scenario LESSON-11.4: Reduced motion

- **WHEN** the device asks for reduced motion
- **THEN** the lesson does not turn the camera

## MODIFIED

### Requirement LESSON-1: Lessons are data

A lesson SHALL be data with an id, a title, one movement and an ordered list
of segments. A segment is one of:

- **explain**: the figure still at a movement time for a number of seconds;
- **demonstrate**: a time range of the movement at a playback speed, repeated
  a number of times;
- **hold**: the figure still at a movement time for a number of seconds;
- **practise**: the whole movement at speed 1, repeated a number of times.

Each segment has timed cues with a text, a breath marker (in, out or none)
and whether to speak it. A demonstrate or practise segment may have turns
(LESSON-11). An invalid lesson SHALL be rejected.

### Requirement LESSON-9: Lesson page

The app SHALL have a page at `#/session` that plays a lesson, with the active
cue as a caption and buttons to pause or resume, go back, go to the next
segment, exit and mute. The other controls SHALL be behind "More".
