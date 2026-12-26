# Test design: Guided session engine

Part of the [change folder for #20](design.md).

The contract between the authors of the code (T3, T4, T5, T8) and of the tests
(T6, T7, T9): the interface, the sample lesson, and the cases with their exact
results. It follows the decisions in [`design.md`](design.md) and the
[spec deltas](specs/lessons/delta.md). A rule marked **(settled here)** fills
a gap the design leaves open.

## The interface

Names, fields and values here are fixed. Unless said otherwise, times are in
seconds and indexes count from 0.

### `animation/blend.ts` (T3)

```ts
export function blendPoses<J extends string>(
  movement: Movement<J>, skeleton: Skeleton<J>, from: Pose<J>, to: Pose<J>, u: number,
): Pose<J>;
export function posesDiffer<J extends string>(a: Pose<J>, b: Pose<J>): boolean;
```

- `blendPoses`: `u <= 0` or `NaN` returns `from` itself and `u >= 1` returns
  `to` itself (the same object). In between, every root component and angle is
  `a + (b - a) * (3u^2 - 2u^3)`, then the movement's constraints are solved;
  every joint of the skeleton is present.
- `posesDiffer`: true when a root component differs by more than `1e-6` m or
  an angle by more than `1e-4` degrees. An absent joint counts as angles 0.
- The step shared with `evaluate` is exported from `evaluate.ts` as
  `solveConstraints(movement, skeleton, pose)`. No test calls it.

### `lessons/types.ts` (T4 the format, T5 the session)

```ts
export type Breath = 'in' | 'out' | 'none';
export interface Cue {
  readonly at: number; readonly text: string; readonly breath: Breath; readonly speak: boolean;
}
export interface ExplainSegment {
  readonly kind: 'explain'; readonly time: number; readonly duration: number;
  readonly cues: readonly Cue[];
}
export interface HoldSegment {
  readonly kind: 'hold'; readonly time: number; readonly duration: number;
  readonly cues: readonly Cue[];
}
export interface DemonstrateSegment {
  readonly kind: 'demonstrate'; readonly from: number; readonly to: number;
  readonly speed: PlaybackSpeed; readonly repeat: number; readonly cues: readonly Cue[];
}
export interface PractiseSegment {
  readonly kind: 'practise'; readonly repeat: number; readonly cues: readonly Cue[];
}
export type LessonSegment =
  | ExplainSegment | DemonstrateSegment | HoldSegment | PractiseSegment;
export interface Lesson<J extends string = string> {
  readonly id: string; readonly title: string;
  readonly movement: Movement<J>; readonly segments: readonly LessonSegment[];
}

export type SessionState = 'ready' | 'playing' | 'paused' | 'completed';

/** One stretch of the plan: one repetition of a segment, or a blend. */
export interface PlannedSpan {
  readonly kind: LessonSegment['kind'] | 'blend';
  /** For a blend: the segment and repetition it leads into. */
  readonly segment: number;
  readonly repetition: number;
  /** Seconds from the start of the session, and its length in real time. */
  readonly start: number;
  readonly duration: number;
}

export interface ActiveCue {
  readonly text: string; readonly breath: Breath; readonly speak: boolean;
  readonly activation: number;
}

export interface SessionSnapshot {
  readonly state: SessionState;
  /** Seconds played since the start. Paused time does not count; next and back leave it. */
  readonly time: number;
  readonly segment: number;
  readonly repetition: number;
  /** Seconds since the segment began, 0 during the blend that leads into it. */
  readonly segmentTime: number;
  /** In any blend, also one between two repetitions. */
  readonly blending: boolean;
  readonly cue: ActiveCue | null;
  /** Indexes of the skipped segments, ascending. */
  readonly skipped: readonly number[];
}

export type SessionEvent =
  | { readonly type: 'completed'; readonly skipped: readonly number[] }
  | { readonly type: 'exited'; readonly segment: number };

export interface Session<J extends string = string> {
  readonly lesson: Lesson<J>;
  /** The plan with no input. Next and back do not change it. */
  readonly spans: readonly PlannedSpan[];
  /** The sum of the spans' durations. */
  readonly totalDuration: number;
  play(): void;
  pause(): void;
  next(): void;
  back(): void;
  exit(): void;
  /** Real time in milliseconds. */
  advance(dtMs: number): void;
  getPose(): Pose<J>;
  getSnapshot(): SessionSnapshot;
  subscribe(listener: () => void): () => void;
  onEvent(listener: (event: SessionEvent) => void): () => void;
}
```

### The other modules

```ts
// lessons/validate.ts (T4)
export function validateLesson<J extends string>(lesson: Lesson<J>): readonly string[];
// lessons/session.ts (T5)
export function createSession<J extends string>(
  lesson: Lesson<J>, skeleton: Skeleton<J>,
): Session<J>;
// lessons/sample-lesson.ts (T4)
export const SAMPLE_LESSON: Lesson<StickPlusJointName>;
```

### Validator rules

- A message is `<path>: <reason>`. The path is `segments` (no segments),
  `segments[i].<field>` or `segments[i].cues[j].at`; the reason is free text.
- Accepted: `time`, `from` and `to` in `[0, movement.duration]`; `to > from`
  (reported on `to`); `duration > 0`; `speed` in `PLAYBACK_SPEEDS`; `repeat` a
  whole number of at least 1. A cue's `at` is in `[from, to)`,
  `[0, movement.duration)` for practise, or `[0, duration)` for explain and
  hold, and greater than the `at` before it (reported on the later cue). An
  empty `cues` is valid.
- **(settled here)** At most one message per path. A check that needs another
  field is made only when that field is valid, so a bad `to` does not also
  report the cues. Order: segments, then fields in the order of the types
  above, then cues. `id`, `title`, `text` and the movement itself are not
  checked.
- `createSession` throws a `RangeError` whose message contains every problem.

### Session rules

- **Time.** `advance` does something only while `playing` and for `dtMs > 0`.
  A span ends, a cue starts, and back's 2 s are reached at `1e-9` s before the
  exact time or later. Leftover time carries into the next span; what is left
  after the last span is dropped, so `time` ends at `totalDuration`. The
  session does not cap a step: the view caps a frame at 250 ms.
- **Snapshot.** Frozen, and the same object until something changes. Each call
  that changes something calls the `subscribe` listeners once, however many
  spans it crossed; a call that changes nothing calls none. Then the event, if
  any, goes to the `onEvent` listeners, who read the new snapshot.
- **Pose.** Computed when `getPose` is called, not in `advance`, and the same
  object until the position changes. In `completed` it stays the pose that was
  on screen **(settled here)**.
- **Ready** is `time` 0, segment 0, repetition 0, `segmentTime` 0, not
  blending, cue `null`, skipped `[]`, the pose of segment 0's start. A cue at
  0 starts on `play` **(settled here)**, so nothing is spoken before that.
- **Cues.** `activation` starts at 1 and adds 1 for each cue start reached,
  also one a large step passes, so it does not depend on the step size. It is
  never reset for the life of the session **(settled here)**. A cue reached
  again in the next repetition is a new activation, also when it is the only
  cue. The cue is `null` in `ready` and `completed`, and in every blend that
  leads into the start of a segment, also when back restarts the same one.
- **Next and back** go to repetition 0 of the target, with a 1 s blend from
  `getPose()` if `posesDiffer`, otherwise at once. They do nothing in
  `completed`, nor in `ready` **(settled here)**, which is by definition the
  start. Next in the last segment, or in the blend into it, completes.
- **A blend between repetitions** is part of its segment **(settled here)**:
  `segmentTime` runs on, and back follows the 2 s rule. The rule "back goes to
  the segment before" is for a blend into a segment's start. In a blend into
  segment 0, back starts that segment again.
- **Play in `completed` and exit** go to the start without a blend
  **(settled here)**, so a second run lasts as long as the first. Exit in
  `completed` returns to `ready` and emits nothing.

### The page (T8)

`/?player` (the query has a `player` key) is today's page, unchanged. `/` is:

```html
<div class="lesson" data-state="playing" data-segment="1" data-blending="false" data-time="7.00">
  <p class="caption" role="status">Breathe in as the arms rise.</p>
  <div class="controls"><!-- buttons, then the camera controls --></div>
</div>
```

- The data attributes are the snapshot's fields, `data-time` as
  `time.toFixed(2)`. The caption's text is exactly the cue's `text`, and empty
  without a cue.
- The caption keeps its height when empty, so the canvas never changes size.
- Buttons, by accessible name: `Pause` while `playing`, otherwise `Play` (one
  button), `Back`, `Next`, `Exit`. None is ever disabled. The camera controls
  keep their names: `Rotation`, `Front`, `Side`, `Rear`.
- The canvas keeps the label `Stick+ figure performing Wuji to Qi Shi` on both
  pages. `stickplus.spec.ts` opens `/` itself and looks for it.
- The page calls `play()` on load, once the view exists.

## Shared fixtures and conventions

### The sample lesson

`SAMPLE_LESSON`: id `sample-wuji-qishi`, title `Raising and lowering the arms`,
movement `WUJI_QISHI`.

| Segment | Fields | Cues: `at`, text, breath, speak |
|---|---|---|
| 0 explain | `time` 0, `duration` 3 | **A** 0, `We will raise and lower the arms.`, none, true |
| | | **B** 1.5, `Watch the figure first.`, none, false |
| 1 demonstrate | `from` 2, `to` 6, `speed` 0.5, `repeat` 2 | **C** 2.5, `Breathe in as the arms rise.`, in, true |
| | | **D** 5, `Keep the shoulders relaxed.`, none, true |
| 2 hold | `time` 6, `duration` 2 | **E** 0.5, `Hold here and breathe softly.`, none, true |
| 3 practise | `repeat` 2 | **F** 0, `Now move along with the figure.`, none, true |
| | | **G** 2, `Breathe in, arms up.`, in, true |
| | | **H** 6, `Breathe out, arms down.`, out, true |
| | | **I** 10, `Stand still.`, none, true |

Its plan. A demonstrate repetition lasts `(6 - 2) / 0.5 = 8` s.

| # | kind | segment | repetition | start | duration | Why |
|---|---|---|---|---|---|---|
| 0 | explain | 0 | 0 | 0 | 3 | |
| 1 | blend | 1 | 0 | 3 | 1 | pose at 0 to pose at 2 |
| 2 | demonstrate | 1 | 0 | 4 | 8 | |
| 3 | blend | 1 | 1 | 12 | 1 | pose at 6 to pose at 2 |
| 4 | demonstrate | 1 | 1 | 13 | 8 | |
| 5 | hold | 2 | 0 | 21 | 2 | pose at 6 on both sides: no blend |
| 6 | blend | 3 | 0 | 23 | 1 | pose at 6 to pose at 0 |
| 7 | practise | 3 | 0 | 24 | 12 | |
| 8 | blend | 3 | 1 | 36 | 1 | pose at 12 to pose at 0 |
| 9 | practise | 3 | 1 | 37 | 12 | ends at 49 |

Total: `3 + 1 + 8 + 1 + 8 + 2 + 1 + 12 + 1 + 12 = 49` s.

Its cues with no input. A demonstrate cue starts at
`span start + (at - from) / speed`: C at `4 + 0.5 / 0.5 = 5` and
`13 + 1 = 14`, D at `4 + 3 / 0.5 = 10` and `13 + 6 = 19`.

| Activation | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cue | A | B | C | D | C | D | E | F | G | H | I | F | G | H | I |
| Starts at | 0 | 1.5 | 5 | 10 | 14 | 19 | 21.5 | 24 | 26 | 30 | 34 | 37 | 39 | 43 | 47 |

No cue: from 3 to 5, 21 to 21.5, 23 to 24, and from 49. D stays from 10 to 14
and I from 34 to 37, through the blend between repetitions.

### `WAVE_LESSON`: speed 2 and no blends

Written in `session.test.ts` (T7) and `validate.test.ts` (T6), on `TEST_WAVE`,
whose poses at 0 and 4 s are equal, and those at 1 and 3 s too. Texts are free
but distinct.

| Segment | Fields | Cues at | Spans (start, duration) |
|---|---|---|---|
| 0 explain | `time` 0, `duration` 2 | none | (0, 2) |
| 1 practise | `repeat` 2 | 1 | (2, 4) (6, 4) |
| 2 demonstrate | `from` 1, `to` 3, `speed` 2, `repeat` 3 | 1, 2 | blend (10, 1); (11, 1) (12, 1) (13, 1) |
| 3 hold | `time` 3, `duration` 1.5 | 0.5 (breath out, speak false) | (14, 1.5) |

Total `2 + 8 + 1 + 3 + 1.5 = 15.5` s, 8 spans, one blend. Cues start at 3, 7
(practise), 11, 11.5, 12, 12.5, 13, 13.5 (demonstrate, `(2 - 1) / 2 = 0.5`
into each repetition) and 14.5 (hold): activations 1 to 9.

### `SHORT_LESSON`: a blend between repetitions early in a segment

On `WUJI_QISHI`: explain at 0 for 1 s, then demonstrate 2 to 3 s at speed 2,
`repeat` 3, no cues. Spans: explain 0 to 1, blend to 2, play to 2.5, blend to
3.5, play to 4, blend to 5, play to 5.5.

### Conventions

- Test files start with `// @vitest-environment node`, and every test name
  with its scenario ID and a colon. Sessions use `STICK_PLUS_SKELETON`; lessons
  go through `deepFreeze`, so a mutation throws.
- **At t** means: a new session, `play()`, `advance(t * 1000)` in one step.
  Then the named calls, then "advance x" for more seconds. The lesson is
  `SAMPLE_LESSON` unless named.
- `P(t)` is `evaluate(movement, STICK_PLUS_SKELETON, t)`.
- Times agree within `1e-6` s, span starts and durations within `1e-9` s.
  Poses agree when `maxPoseDifference <= 1e-6`. Counts, indexes, states, texts
  and activations are exact.
- `evaluate` is not cheap: sample poses every 1 ms only in LESSON-4.2.
  Elsewhere step with `advance` and read the snapshot, which evaluates nothing.
- The code is free in reason texts, caching, and the `segmentTime` and
  `repetition` of a completed session; tests do not check them. Listeners that
  throw or call the session are not tested.

### End to end

- Use Playwright's `page.clock`, installed and paused before `goto`, with
  `fastForward(250)` per step: one frame of 250 ms, the view's cap. `runFor`
  would draw about 3000 frames. The first frame has a step of 0. Check once
  that a step adds 0.25 to `data-time`.
- `stepTo(page, t)` steps until `data-time >= t`. The caption times below are
  at least 0.5 s before the next change, so an offset of one step is harmless.
- `settle()` waits for page animation frames and hangs on a paused clock. Do
  not use it, nor `pauseAt()`, on the lesson page.
- `openApp` goes to `/?player`. The lesson page gets its own helper.

### Trial break

T7 makes the session return the blend's `to` pose instead of calling
`blendPoses` (a cut), runs the tests, and reverts it. LESSON-4.2 case a must
fail: at 3 s the shoulders turn 4 degrees at once, which alone moves a hand tip
0.74 m away about 50 mm (`0.74 * 4 * pi / 180 = 0.052`), against 2 mm allowed.

## Cases

### LESSON-1.1: A valid lesson is accepted

Implemented by: T6.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `SAMPLE_LESSON`; `WAVE_LESSON` | `[]` for both |
| b | edge | Sample with, one at a time: segment 2 `time` 12; segment 1 `from` 0; segment 1 `to` 12; segment 1 cue C at 2 (the start); segment 3 `repeat` 1; segment 1 `speed` 0.25 and 2; segment 2 `cues` `[]` | `[]` for each |

### LESSON-1.2: An invalid lesson is rejected

Implemented by: T6, cases a to l; T7, case m, because T6 does not wait for
`session.ts`. Each of a to k changes one field of `SAMPLE_LESSON` and expects
exactly one message, starting with the path and a colon.

| Case | Kind | Change | Path |
|---|---|---|---|
| a | failure | segment 0 `time` -0.1; segment 2 `time` 12.001 | `segments[0].time`; `segments[2].time` |
| b | failure | segment 1 `from` -1; segment 1 `to` 12.5 | `segments[1].from`; `segments[1].to` |
| c | failure | segment 1 `to` 2 (equal to `from`); `to` 1 | `segments[1].to` |
| d | failure | segment 1 `speed` 1.5; 0 (with a cast) | `segments[1].speed` |
| e | failure | segment 1 `repeat` 0; 1.5; segment 3 `repeat` 0 | `segments[1].repeat`; `segments[3].repeat` |
| f | failure | segment 2 `duration` 0; -1 | `segments[2].duration` |
| g | failure | C at 1.9 (before the range); D at 6 (its end) | `segments[1].cues[0].at`; `segments[1].cues[1].at` |
| h | failure | E at -0.1; E at 2 (the end); I at 12 (the end) | `segments[2].cues[0].at` twice; `segments[3].cues[3].at` |
| i | failure | D at 2.5 (equal to C); D at 2.2 (before C) | `segments[1].cues[1].at` |
| j | failure | `NaN` for segment 0 `time`, segment 1 `to`, segment 1 `repeat`, C's `at`; `Infinity` for segment 2 `duration` | that field's path |
| k | failure | `segments` is `[]` | `segments` |
| l | edge | Three at once: segment 2 `duration` 0, segment 0 `time` 13, segment 1 `speed` 3 | Three messages, in the order `segments[0].time`, `segments[1].speed`, `segments[2].duration` |
| m | failure | `createSession` with the lessons of c, k and l | Each throws a `RangeError` whose message contains every message `validateLesson` returns for it |

### LESSON-2.1: Every segment plays in order

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Sample, 250 ms steps to the end; record `(segment, repetition, blending)` when it changes | `(0,0,no) (1,0,yes) (1,0,no) (1,1,yes) (1,1,no) (2,0,no) (3,0,yes) (3,0,no) (3,1,yes) (3,1,no)`. Then one event, `{ type: 'completed', skipped: [] }`, `state` `completed`, cue `null`, pose `P(12)` |
| b | normal | Two sessions, the same steps | Equal snapshots after every step |
| c | edge | A new session; `advance(1000)` before `play` | `state` `ready`, the same snapshot object, no listener called |
| d | edge | Sample completed, `advance(1000)`, then `play()` | The advance changes nothing. After play: `playing`, `time` 0, segment 0, not blending, skipped `[]`, cue A with activation 16, pose `P(0)`. It completes again at `time` 49 |
| e | edge | While `completed` is emitted, the listener reads the snapshot | `state` is already `completed`, and the `subscribe` listeners were called first |
| f | failure | `advance(0)`, `advance(-5)`, `advance(NaN)` while playing | The same snapshot object, no listener called |

### LESSON-2.2: The total time is known in advance

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `spans` and `totalDuration` before `play` | The two plans above: 10 spans and 49; 8 spans and 15.5 |
| b | normal | Sample to the end in steps of 1 ms (49000), 1000/60 ms (2940), 250 ms (196) and one of 49000 ms | `playing` before the last step and `completed` after it, `time` 49, one event |
| c | edge | One step of 60000 ms | As b: `time` 49, one event, one call of each `subscribe` listener |
| d | edge | At every whole second from 1 to 48, the three step sizes against one step of that length | The same `state`, `segment`, `repetition`, `blending`, `cue` (with its activation) and `skipped`; `time`, `segmentTime` and pose agree. The span boundaries at 3, 4, 12, 13, 21, 23, 24, 36 and 37 s are among them |

### LESSON-3.1: Cues follow the movement

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Sample in 1 ms steps; record `time`, text and activation when the activation changes | The rows of segments 1 and 3 in the sample's cue table: 0.5x on both repetitions (C 5 and 14, D 10 and 19), 1x on both (F 24 and 37, G 26 and 39, H 30 and 43, I 34 and 47) |
| b | normal | At 5 | `cue` is `{ text: C's, breath: 'in', speak: true, activation: 3 }` |
| c | edge | `WAVE_LESSON`, 1 ms steps | The nine starts above. Practise has one cue: activation 1 from 3 to 7, then the same text with activation 2 |
| d | edge | At 48, in one step | Cue I, activation 15: passed cues count |

### LESSON-3.2: Cues follow the clock while the figure is still

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Sample in 1 ms steps | A at 0 (activation 1), B at 1.5 (2), E at 21.5 (7) |
| b | edge | At 1.499; at 1.5 | A; B, with `speak` false |
| c | edge | `ready`; `play()` with no advance | `null`; A with activation 1 |

### LESSON-3.3: A cue lasts until the next

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Sample from 10 to 13.999; from 34 to 36.999 (250 ms steps, then the end) | D with activation 4 throughout; I with activation 11 throughout |
| b | normal | At 2.999; 3; 3.5; 4; 4.999 | B; `null` for the others |
| c | edge | At 20.999; 21; 21.499 | D (activation 6); `null`; `null`: a cue ends with its segment, also without a blend |
| d | edge | At 23; 23.999; 24 | `null`; `null`; F |

### LESSON-4.1: Blends only where poses differ

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Sample `spans` | Blends of 1 s exactly at 3, 12, 23 and 36; none at 21 |
| b | edge | `WAVE_LESSON` `spans` | One blend, at 10; none at 2, 6, 12, 13 or 14 |

### LESSON-4.2: The figure never jumps

Implemented by: T7. For two consecutive samples, no joint moves more than 2 mm;
in every sample each bone is its rest length within 1e-6 m, and both ankles are
at their `restPositions` within 1e-6 m.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Sample, each window from its start in 1 ms steps: 2.95 to 4.05, 11.95 to 13.05, 20.95 to 21.05, 22.95 to 24.05, 35.95 to 37.05 | The three bounds. The windows have `4 * 1101 + 101 = 4505` samples; assert that count |
| b | edge | After next at 8, next at 3.5, back at 19.5, back at 30 (raised arms to `P(0)`, the fastest pair, 1.60 mm per ms): the pose before the call, the pose after it, then 1050 steps of 1 ms | The three bounds; the first two poses agree |

### LESSON-5.1: Pause freezes the session

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 10.5, `pause()`, `advance(5000)` | `paused`, `time` 10.5, cue D with activation 4, pose `P(5.25)` (`2 + 6.5 * 0.5`); the advance leaves the snapshot and pose objects the same and calls no listener |
| b | normal | a, then `play()`, advance 0.5 | `playing`, `time` 11, `segmentTime` 7, D still activation 4; it completes at 49 |
| c | edge | At 3.5 (in a blend), `pause()`, `advance(5000)`, `play()`, advance 0.5 | `time` 4, segment 1, not blending, pose `P(2)` |
| d | edge | `pause()` in `ready`, `paused` and `completed`; `play()` while playing | Nothing changes, no listener called |

### LESSON-6.1: Next skips the current segment

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 1, next | Segment 1, blending, `segmentTime` 0, `time` 1, cue `null`, skipped `[0]`. Advance 1: not blending, pose `P(2)` |
| b | normal | At 8, next | Segment 2, blending, pose still `P(4)`, skipped `[1]`: a blend the plan does not have. Advance 1: pose `P(6)`. It completes at `8 + 1 + 28 = 37` (28 is 49 - 21) with `[1]` |
| c | edge | `WAVE_LESSON` at 1, next | Segment 1 at once, not blending, `segmentTime` 0, skipped `[0]`; the first cue starts at `time` 2 |
| d | edge | At 3.5 (blend into segment 1), next | Segment 2, blending, the pose unchanged, skipped `[1]`; completes at `3.5 + 1 + 28 = 32.5` |
| e | edge | At 1, next twice | Segment 2, blending, pose `P(0)`, skipped `[0, 1]` |
| f | edge | At 8, pause, next, `advance(1000)`, then play, advance 1 | `paused`, segment 2, blending, skipped `[1]`, unchanged by the advance; then `playing`, not blending, `time` 9, pose `P(6)` |
| g | failure | Next in `ready` | Nothing changes, no listener called |

### LESSON-6.2: Next on the last segment completes

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 40, next | One event `{ type: 'completed', skipped: [3] }`; `completed`, `time` 40, segment 3, not blending, cue `null`, pose still `P(3)` |
| b | edge | At 23.5 (blend into segment 3), next; at 40, pause, next | `completed` with `[3]` for both, the pose unchanged |
| c | edge | At 0, next four times | One event, `[0, 1, 2, 3]`, `time` 0 |
| d | failure | Next and back in `completed` | Nothing changes, no event |

### LESSON-7.1: Back early in a segment

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 5.999 (`segmentTime` 1.999), back | Segment 0, blending, cue `null`, pose unchanged. Advance 1: not blending, `segmentTime` 0, pose `P(0)`, cue A with activation 4 (after A, B, C) |
| b | edge | At 3.5 (blend into segment 1), back | Segment 0, blending, pose unchanged |
| c | edge | At 21 (`segmentTime` 0), back | Segment 1, repetition 0, blending, from `P(6)`; advance 1: pose `P(2)` |
| d | edge | `WAVE_LESSON` at 2, back | Segment 0 at once, not blending (equal poses) |
| e | edge | At 5, pause, back, then play, advance 1 | `paused`, segment 0, blending; then `playing`, not blending, `time` 6 |
| f | edge | `SHORT_LESSON` at 3 (blend between repetitions, `segmentTime` 1), back | Segment 0 |

### LESSON-7.2: Back later in a segment

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 6 (`segmentTime` exactly 2), back | Segment 1, repetition 0, blending from `P(3)`; advance 1: `segmentTime` 0, pose `P(2)`; skipped `[]` |
| b | edge | At 4, then 120 steps of 1000/60 ms, back | As a: rounding does not change the choice |
| c | edge | Back at 1; back at 2.5 (first segment) | Segment 0, not blending, `segmentTime` 0, `time` kept; cue A with activation 2; 3 |
| d | edge | Back at 12.5 (blend between repetitions, `segmentTime` 8.5); at 15 (repetition 1); `SHORT_LESSON` at 4.5 (`segmentTime` 2.5) | Segment 1, repetition 0, blending, pose unchanged, for each |
| e | edge | At 8, back twice | Segment 1 blending, then segment 0 blending: the second press is in the blend into segment 1 |
| f | edge | At 5.999, back, advance 0.5, back | Segment 0, blending, pose unchanged; it takes 1 s again |
| g | failure | Back in `ready` | Nothing changes, no listener called |
| h | edge | At 1, pause, back (no blend needed), then play | `paused`, segment 0, cue A with activation 2; play starts no new cue |

### LESSON-7.3: A replayed segment is not skipped

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 1, next, advance 2 (`segmentTime` 1), back | Skipped `[]`, segment 0. It completes with `[]` at `1 + 2 + 1 + 49 = 53` |
| b | edge | At 1, next twice, advance 1, back | Skipped `[0]`, segment 1. It completes with `[0]` at `1 + 1 + 1 + 45 = 48` (45 is 49 - 4) |
| c | edge | b's back, then next | `[0, 1]` |

### LESSON-8.1: Exit stops the session

Implemented by: T7.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 10.5, exit, `advance(60000)` | One event, `{ type: 'exited', segment: 1 }`; the ready snapshot, pose `P(0)`; the advance changes nothing and no `completed` comes |
| b | edge | Exit at 3.5 (blend into segment 1); at 10.5 after pause | `exited` with segment 1 for both |
| c | edge | At 1, next, exit, play | Skipped `[]` after the exit; it plays from 0 and completes at 49 with `[]` |
| d | failure | Exit in `ready`; exit in `completed` | No event for either. The first changes nothing; the second gives the ready snapshot |

### LESSON-9.1: The lesson plays on load

Implemented by: T9, at `/`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Controlled clock, `stepTo` each time, no input | `data-state` `playing`, `Pause` shown, and the caption: 1 A; 2.5 B; 3.5 empty; 7 C; 11, 12.5 and 13.5 D; 16 C; 20 D; 22 E; 23.5 empty; 25 F; 28 G; 32 H; 35 and 36.5 I; 38 F; 41 G; 45 H; 48 I. Then `data-state` `completed`, `data-time` `49.00`, empty caption, `Play` shown |
| b | normal | Screenshots at 1 and at 20 | `imageDiffOf` with tolerance 24 is at least 500: the figure moved |
| c | edge | The canvas box at 1 (caption) and at 3.5 (none) | The same size |
| d | edge | `/`; `/?player` | `/`: no Timeline and no Speed; Rotation, Front, Side and Rear shown. `/?player`: Timeline and Speed, no `.lesson`, time 0 and `Play` shown |
| e | edge | `/` with the real clock | `data-time` reaches 0.5 within 10 s, with no page error |

### LESSON-9.2: The buttons control the session

Implemented by: T9, with the controlled clock.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | At 7, Pause, five steps; then Play, two steps | `paused`, `Play` shown, `data-time` and caption C unchanged; then `playing`, `data-time` higher |
| b | normal | At 7, Next | `data-segment` `2`, `data-blending` `true`, `playing`, empty caption; eight steps (2 s) later, caption E |
| c | normal | At 7, Back; Back again | `data-segment` `1` and `data-blending` `true`; then `data-segment` `0` |
| d | normal | At 7, Exit, five steps; then Play, two steps | `ready`, `data-time` `0.00`, `data-segment` `0`, empty caption, `Play` shown, unchanged by the steps; then `playing`, caption A |
| e | edge | At 1, Next four times | `completed`, `Play` shown |

### FIGURE-15.1: Idle draws nothing

Implemented by: Build, after T11's review, in `lesson.spec.ts` with the real clock.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `/`, count `requestAnimationFrame` calls while playing; after Pause; after Exit | The count grows while playing, and stays the same for 1 s after each |

### FIGURE-14.1: Layers stay pure

Implemented by: T6, in `layers.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `lessons` added to `LAYER_FOLDERS`, allowed to import `lessons`, `movements`, `animation`, `skeleton` and `math` | The existing checks pass with it. No lower layer may import `lessons` |
| b | normal | Every pure-layer file, tests included | None imports `react`, `react/...`, `react-dom` or `react-dom/...` |
| c | failure | Scanner fixtures `import { useState } from 'react'`, `import { createRoot } from 'react-dom/client'`; `import x from './react-like'` | The first two are reported; the third is not |

### FIGURE-16.1: A blend starts and ends exactly

Implemented by: T6. `W(t)` is a pose of `TEST_WAVE`, `Q(t)` of `WUJI_QISHI`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `Q(6)` to `Q(0)`, and `W(0)` to `W(1)`, both frozen, `u` 0 and 1 | `toBe(from)`; `toBe(to)` |
| b | normal | `W(0)` to `W(1)`: `rightShoulder.z` 0 to -90, root x 0 to 0.015, root y -0.03 to -0.04. `u` 0.25 (eased `3/16 - 2/64 = 0.15625`) and 0.5 (0.5) | Within 1e-9: `z` -14.0625, x 0.00234375, y -0.0315625; `z` -45, x 0.0075, y -0.035 |
| c | edge | `u` -0.5, `NaN` and 1.5 | `from`, `from` and `to` themselves |
| d | edge | `posesDiffer` with a pose and: itself; root y + 0.9e-6; + 1.1e-6; an angle + 0.9e-4; + 1.1e-4; the rest pose with no rotations against one with every angle 0 | false; false; true; false; true; false |

### FIGURE-16.2: A blend keeps the figure's guarantees

Implemented by: T6. Each pair at `u = i / 1000`, `i` from 0 to 1000.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `Q`: 0 to 2, 6 to 2, 6 to 0, 12 to 0 (the sample lesson's), 4 to 10 | Bones at rest length and both ankles at `restPositions`, within 1e-6 m; every angle within its joint's limits, tolerance 1e-9 degrees |
| b | normal | `W`: 0 to 1, 1.5 to 3, 2 to 0 | The same, for the left ankle only: the wave plants no right foot |
