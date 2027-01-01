# Test design: Learn and Flow

Part of the [change folder for #94](design.md).

The contract between the authors of the engine and lesson code (T3, T4), the
screens (T6), the unit tests (T7) and the end-to-end tests (T8). It follows the
decisions in [`design.md`](design.md) and the deltas in `specs/`. Names, values
and rules here are fixed; a rule marked **(settled here)** fills a gap. What is
not named is free, and no test depends on it.

Numbers marked † were worked out by hand from the movement data and the code.
Build then measured the return, the angles and the speed at the join, which agree. If a
test shows another value, check the working given here first; do not just replace the
number.

## Interface

### `animation/link.ts` (T3)

```ts
export interface MovementPart<J extends string = string> {
  readonly movement: Movement<J>;
  /** Times of two keyframes of `movement`, seconds, `from < to`. */
  readonly from: number;
  readonly to: number;
}
export function linkMovements<J extends string>(
  name: string, parts: readonly MovementPart<J>[],
): Movement<J>;
```

- `duration` is the sum of `to - from`. Part 0 is not moved over the ground.
- A later part is moved by the difference of the two root places (`x` and `z`)
  at the join. This goes for its root keys, its feet and the `to` of its air keys.
- **Keyframes:** those within `[from, to]`, shifted in time. At a join there is
  one keyframe. A channel that only one of the two parts keys stays keyed there,
  so a `z` the next part does not key keeps the place reached.
- **Feet (settled here):** part 0's `start` is where the foot stands at `from`,
  also when it stepped before `from`. At every join each foot has a key: the
  part's own key at `to`, or else a `flat` key. A key runs from the key before
  it, so without this the first step or turn of the next part would begin in the
  part before. The rule, whatever keys are made: within a part `footAt` of the
  linked movement is `footAt` of the part's movement, moved and shifted, within
  `1e-9`.
- Arguments are not mutated. The files name no movement (FIGURE-13).

**Refused (settled here)** with a `RangeError` whose message starts with
`<name> part <index>: ` and names the channel (`root.y`, `leftShoulder.x`) or the
ankle where there is one. The rest of the words are free. The first that applies:

| When | Names |
|---|---|
| `from` or `to` is not the time of a keyframe, or `to <= from` | - |
| The movement has `constraints` | - |
| The keyframe at `from` or `to` lacks a channel that the movement keys anywhere | the channel |
| At `from` or `to` a foot has a pitch, or is inside a key that is not `flat` | the ankle |
| The feet in `steps` are not those of part 0 | - |
| At the join an angle differs by more than `1e-4` degrees or `root.y` by more than `1e-6` m; a channel only one part keys counts as 0 in the other | the channel |
| At the join a foot, after the move, stands more than `1e-6` m or `1e-4` degrees elsewhere | the ankle |

No parts at all is a `RangeError` too.

### `animation/mirror.ts` (T3)

```ts
export function mirrorMovement<J extends string>(movement: Movement<J>): Movement<J>;
```

- The plane is `x = p`, `p` the mean of the feet's `start.x`, 0 without `steps`.
- As decision 4. A joint changes sides when its name starts with `left` or
  `right`. `name`, `duration`, times, `y`, `z`, pitch and lift stay.
- **(settled here)** A movement that keys no root `x` gets `2p` in its first
  keyframe when `p` is not 0. No value is `-0`. `constraints` are refused with a
  `RangeError`.

### `lessons/types.ts` (T4)

```ts
// In each of the four segment types, after `kind`:
/** Shown beside the progress bar instead of the count of segments. */
readonly label?: string;
/** The movement it plays. Omitted: the lesson's. */
readonly movement?: Movement;

export interface FlowCue {
  readonly at: number;            // movement time of the lesson
  readonly text: string;
  readonly mirroredText?: string; // only where `text` names a side
  readonly breath: Breath;
}
export interface FlowPart {
  readonly from: number;
  readonly to: number;
  readonly rest: number;          // seconds; 0 for none
  readonly cues: readonly FlowCue[];
  readonly turns: readonly Turn[]; // as the taught round shows them
}
// In Lesson:   readonly flow?: FlowPart;
// In PlannedSpan, after `repetition`:   readonly label?: string;
```

- The segment types do not become generic: `LessonSegment` is used without a
  parameter throughout the tests.
- A span has the `label` of its segment, a blend that of the segment it leads
  into. Without a label the span has no `label` key.
- The validator takes the segment's own movement for every time it checks. Its
  messages do not change. `label`, `flow` and the movement are not checked.
- The session evaluates and blends with the movement of the segment it is in or
  goes to. `lessonProgress` gives `Completed`, else the current segment's label,
  else `Round <n> of <m>` as now.

### `lessons/path.ts`, `flow.ts`, `shipped.ts` (T4)

```ts
// path.ts: the lessons with content; lesson n is at index n - 1.
export const PATH_LESSONS: readonly Lesson<StickPlusJointName>[] = [LESSON_1, LESSON_2];

// flow.ts
export type FlowTimes = 1 | 2 | 3;
export function flowLesson(
  id: string, title: string,
  lessons: readonly Lesson<StickPlusJointName>[], pairs: FlowTimes,
): Lesson<StickPlusJointName>;
/** The main Flow of lessons 1 to `learned`, three pairs; null for 0. */
export function mainFlow(learned: number): Lesson<StickPlusJointName> | null;
/** The Flow at `#/flow/<number>?times=<times>`; null for no such lesson. */
export function lessonFlow(number: string, times: string | null): Lesson<StickPlusJointName> | null;
```

- `mainFlow(k)`: id `flow-main-<k>`, title `Flow`. `lessonFlow`: id
  `flow-<lesson id>`, title `Flow: <lesson title>`.
- **(settled here)** `number` is matched as `^[1-9][0-9]*$`. `times` is exactly
  `1`, `2` or `3`; anything else, also `null`, is 3.
- The linked movement's `name` is the title, so the canvas is labelled
  `Stick+ figure performing Flow`.
- `flowLesson` throws a `RangeError` that names the lesson's id when a lesson has
  no `flow`. Every cue has `speak: true`. `flow.ts` imports no `voice/`.
- All taught rounds share one movement object, and all mirrored rounds another.
- `SHIPPED_LESSONS` is `PATH_LESSONS`, the sample lesson, and then for each `n`
  the three-pair `lessonFlow` of lesson `n` and `mainFlow(n)`. Three pairs hold
  every text of one and two. The recorder and the voice tests read this list, so
  they cover every Flow. The app does not import `shipped.ts`.

### `progress/progress.ts` (T6)

```ts
/** How many of the first `open` lessons are completed in a row from lesson 1. */
export function learnedInARow(p: Progress, open: number): number;
```

### Screens (T6)

- `SessionScreenProps.number` becomes `number | null`, null for a Flow: then
  `recorder.completed` is never called. `recorder.played` is as now.
- `#/flow` plays `mainFlow(learnedInARow(progress, PATH_LESSONS.length))`, made
  once when it opens; its `times` is ignored. `#/flow/:number` plays `lessonFlow`.
  `null` goes to Home with `replace`.
- **(settled here)** The Flow pages have a key of number and times, so a changed
  address starts the other Flow afresh.

Home, as in the trial. `<n>` is the lesson's number:

| Element | Name and text | Where it leads |
|---|---|---|
| Primary, `.button-primary` | `Start lesson <n>` for the first open lesson not completed; `Flow` when all are | `#/lesson/<n>`; `#/flow` |
| Second, `.button-secondary` | `Flow`, when lesson 1 is completed and an open one is not | `#/flow` |
| In the item, in this order: the name | `<n>. <name>` | `#/lesson/<n>`; once completed `#/flow/<n>?times=<chosen>`, as the list says |
| Learn | text `Learn`, accessible name `Learn lesson <n>` | `#/lesson/<n>` |
| Flow | text `Flow`, accessible name `Flow of lesson <n>` | `#/flow/<n>?times=<chosen>` |
| List (`select`) | accessible name `Times for the Flow of lesson <n>`; `1 time`, `2 times`, `3 times` | values `1`, `2`, `3`; `3` at first |
| Then, as now | `Completed`, `Study the movement` | |

**(settled here)** The accessible names carry the lesson, so a screen reader can
tell the links apart, and so that `Flow` alone is the main Flow.

## The words

Times are seconds from the start of the segment, or for a round from the start of
that lesson's part. "Time" is what the cue has until the next one or the end.
"Clip" is the longest of the three voices; `new` is to be recorded.

| Part | At | Text as taught | Text mirrored | Breath | Time | Clip |
|---|---|---|---|---|---|---|
| Settle, 12 s | 0 | Stand quietly, and let your shoulders sink. | | none | 4 | new |
| | 4 | Breathe in. | | in | 4 | 1.032 |
| | 8 | Breathe out. | | out | 4 | new |
| Rest, 8 s | 0 | Once more. Breathe in. | The other side. Breathe in. | in | 4 | 1.56, new |
| | 4 | Breathe out. | the same | out | 4 | new |
| Lesson 1, 12 s (`at` 2, 6, 10) | 0 | Step left. | Step right. | none | 4 | new, new |
| | 4 | Breathe in, arms float up. | the same | in | 4 | 1.968 |
| | 8 | Breathe out, and sink down. | the same | out | 4 | 1.776 |
| Lesson 2, 24 s (`at` 1, 5.5, 9, 13.5, 17, 21.5) | 0 | Breathe in, and hold the ball. | the same | in | 4.5 | 1.896 |
| | 4.5 | Breathe out, left hand opens. | Breathe out, right hand opens. | out | 3.5 | 2.088, new |
| | 8 | In, and hold the ball. | the same | in | 4.5 | 1.656 |
| | 12.5 | Breathe out, right hand opens. | Breathe out, left hand opens. | out | 3.5 | new, 2.088 |
| | 16 | In, and hold the ball. | the same | in | 4.5 | 1.656 |
| | 20.5 | Breathe out, left hand opens. | Breathe out, right hand opens. | out | 3.5 | 2.088, new |
| Close, 20 s | 0 | Stand quietly again, and let the breath settle. | | none | 14 | new |
| | 14 | Well done. | | none | 6 | new |

- The rest takes the words of the round it leads to. A round without a rest
  before it needs no more: "Step right." says that the side changes.
- 15 texts, 7 recorded and 8 new: the list goes from 47 to 55 texts and the
  folder from 141 to 165 clips. The 47 entries stay as they are.
- The new texts are shorter than recorded ones of the same build, so they should
  fit by more than a second. VOICE-5.1 a decides after T5. One that does not fit
  gets other words, not more time: the owner settled the times.

`flow` of lesson 1: `from` 2, `to` 14, `rest` 0, turns `{5, 12, 45}`. Of lesson 2:
`from` 1, `to` 25, `rest` 8, turns `{2, 8, 35}`, `{10, 16, -35}`, `{18, 24, 35}`.

**In `lesson-1.md` and `lesson-2.md` (T4)**, under a heading "In Flow":
a table with the columns Kind, At, Text, Mirrored, Breath, Follows and the first
cell `Flow`; and one with Kind, From, To, Angle, Shows and the first cell `Turn`.
No mirrored text and no breath are `-`. In `lesson-2.md` no new first cell may be
a whole number or the name of a phase, as LESSON-13.1 g counts those rows.

## The plan of each Flow

`p` pairs give `2p + 2` segments without a rest and `4p + 1` with one. A return is
the blend into the segment after it.

| Flow | Round | Return | 1 pair | 2 pairs | 3 pairs | Segments (1, 2, 3) |
|---|---|---|---|---|---|---|
| Lesson 1 | 12 | 2.2, 1 step | 60.4 | 88.8 | 117.2 | 4, 6, 8 |
| Lesson 2 | 24 | 10.2, 6 steps | 108.4 | 192.8 | 277.2 | 5, 9, 13 |
| Main, both | 36 | 10.2, 6 steps | 132.4 | 240.8 | 349.2 | 5, 9, 13 |

The return of both takes 10.2 s: `12 + 2 * 36 + 2 * 10.2 + 8 + 20 = 132.4`. So do the rules of
`transition.ts` †: a walk of five steps leaves the feet 0.48 m apart after the
second, over the limit of 0.45. So 10.2 is the value here.

Spans with one pair, as start and duration; `b` is a blend, `h` a hold, `d` a round:

- Lesson 1: h 0, 12; d 12, 12; b 24, 2.2; d 26.2, 12; b 38.2, 2.2; h 40.4, 20.
- Lesson 2: h 0, 12; d 12, 24; b 36, 10.2; h 46.2, 8; d 54.2, 24; b 78.2, 10.2; h 88.4, 20.
- Main: h 0, 12; d 12, 36; b 48, 10.2; h 58.2, 8; d 66.2, 36; b 102.2, 10.2; h 112.4, 20.

## Shared conventions

- Unit test files start with `// @vitest-environment node`. A test name starts
  with its scenario ID, a colon or the case's letter. "At t" is a new session,
  played and advanced `t` seconds in one step.
- `F1`, `F2` and `FM` are `lessonFlow('1', '1')`, `lessonFlow('2', '1')` and
  `flowLesson('fm', 'Flow', PATH_LESSONS, 1)`. `taught(F)` and `mirrored(F)` are
  the movements of its first and second `demonstrate`.
- Times and durations agree within `1e-6`, keys and places of fixtures within
  `1e-9`. Texts, labels, percentages, turns and lists are exact.
- **Link fixtures**, without feet, with joints `arm`, `waist` and `neck`:
  - `A`, 4 s: at 0 root `{x 0, y 0}`, arm x 0; at 2 and 4 root `{x 0.1, y -0.05}`, arm x -30.
  - `B`, 5 s: at 0 and 1 root `{x 0.5, y -0.05, z 0.2}`, arm x -30, waist y 0;
    at 3 and 5 root `{x 0.7, y -0.05, z 0.6}`, arm x -60, waist y 20.
  - `C`, 1 s: at 0 root `{x 0, y -0.05}`, arm x -60, waist y 20; at 1 the same
    with root x 0.1 and waist y 0.
- **`W`**, 3 s, with feet and `STICK_PLUS_SOLE`: root `{0, -0.05, 0}` at 0 and 1,
  `{0, -0.05, 0.3}` at 3. Left foot from `{x 0.1, z 0}`: `air` to `{0.1, 0.3}` at 2.
  Right foot from `{x -0.1, z 0}`: `flat` until 2, `air` to `{-0.1, 0.3}` at 3.
- **End to end:** a new `app/e2e/flow.spec.ts` holds every case of T8 but the
  changed ones, and goes into `APP_SHELL`, so Chromium and WebKit run it;
  `home.spec.ts` runs in Chromium only. The paused clock of `helpers.ts`, steps of
  250 ms, a timeout of 180 s, and the progress seeded in `shifu.progress` as
  `home.spec.ts` does. `done(1)` is a seed with lesson 1 completed.

### Fast enough

- One pair holds every pose, join and return of a longer Flow, since the rounds
  share their movements (LESSON-14.1 e). Sampling uses `F1`, `F2` and `FM` only.
- 1 ms: from 0.5 s before each blend to 0.5 s after it, and 0.5 s to both sides
  of every join and of every other change of segment. 10 ms elsewhere. That is
  about 90 000 samples, fewer than `lesson-1.test.ts` takes alone.
- LESSON-15.3 has its own file, with one pass for each Flow whose result its
  tests share, as `lesson-2.test.ts` does. A session is made once in a test and
  reset with `exit()`, not once for each time.

### Trial breaks

T7 makes each, sees the named case fail, and reverts it: in `link.ts` no `flat`
key at a join (15.1 d and f); in `mirror.ts` the plane at `x = 0` (15.2 a); in
lesson 1's `flow` no `mirroredText` (14.5 a).

## Cases

### LESSON-1.4: A segment with its own movement

Implemented by: T7 (`validate.test.ts` a to c, `session.test.ts` d to f).
`TEST_WAVE` lasts 4 s, the sample's movement 12 s.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `WAVE_LESSON` with segment 3 on `TEST_PLANTED` at time 10 | `[]` |
| b | failure | The sample with `TEST_WAVE` on segment 2 (hold at 6); on segment 1 (2 to 6) | `segments[2].time: must be a time within 0 to 4 s, got 6`; `segments[1].to: must be a time within 0 to 4 s, got 6`. One message each |
| c | failure | The sample with `TEST_WAVE` on segment 3 (practise) | In order `segments[3].cues[2].at: must be at least 0 and before 4 s, got 6`; the same for `cues[3]`, got 10; `segments[3].turns[0].to: must be at most 4 s, got 8` |
| d | normal | On `TEST_PLANTED`: hold at 0 for 2 s, then practise once on `TEST_WAVE` | The practise span lasts 4 s. 1 s into it the pose equals `evaluate(TEST_WAVE, 1)`; 1 s into the hold `evaluate(TEST_PLANTED, 0)` |
| e | edge | `F1` at 27.2 (mirrored, 1 s in); then Back in the blend at 25 | `evaluate(mirrored(F1), 1)`; the blend ends in `evaluate(taught(F1), 0)` |
| f | edge | The sample lesson | Spans and poses as in the present tests; no span has a `label` key |

Fails if the validator, the plan, the pose or the blend uses `lesson.movement`.

### LESSON-10.3: Named parts

Implemented by: T7 (`lesson-progress.test.ts` a to d), T8 (e).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `F1` ready; at 18, 25 (return), 39 (return), 50.4, 60.4 | `Settle` 0 %; `Round 1 of 2` 32; `Round 2 of 2` 42; `Close` 64; `Close` 82; `Completed` 100 |
| b | normal | `F2` at 40 (return), 50 (rest), 60 | `Round 2 of 2` each; 40, 45, 56 % |
| c | edge | Labels of `F2`'s segments with 3 pairs | `Settle`, `Round 1 of 6`, then `Round 2 of 6` to `Round 6 of 6` twice each, `Close` |
| d | edge | Lessons 1 and 2 at 1 s | `Round 1 of 5`, `Round 1 of 6` |
| e | normal | `#/flow/1?times=1` at data-time 0, 18, 25, 50.5, and completed | Labels as in a; `aria-valuetext` `Settle, 0 %`, `Round 1 of 2, 32 %`, `Round 2 of 2, 42 %`, `Close, 82 %`, `Completed` |

### LESSON-14.1: The course of a Flow

Implemented by: T7 (`flow.test.ts` a to h), T8 (i, j).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `totalDuration` of each Flow with 1, 2 and 3 pairs | The nine values of "The plan" |
| b | normal | Spans of `F1`, `F2`, `FM` | Kinds, starts and durations of "The plan"; `validateLesson` gives `[]` |
| c | normal | Every `demonstrate` | `from` 0, `to` the movement's duration, `speed` 1, `repeat` 1 |
| d | normal | Ankles and root at the start of every hold and round, `F1`, `F2`, `FM` | As at session time 0 within `1e-6` m |
| e | edge | Each Flow with 3 pairs | Rounds 1, 3, 5 have the same movement object (`toBe`), 2, 4, 6 another one |
| f | edge | `flowLesson` with the two lessons the other way round; with the sample lesson | `RangeError`; `RangeError` that names `sample-wuji-qishi` |
| g | edge | `F2`, each on its own: at 5 Next; at 60 Back; at 55 Back; at 50 Back; at 47 Back | Segment 1, not blending, skipped `[0]`; segment 3, blending; segment 2, blending; segment 2 at `segmentTime` 0, not blending; segment 1, not blending |
| h | edge | `F1` at 18: Next, then Back | Segment 2, blending; segment 1, blending, skipped `[]`. It plays on to `completed` |
| i | normal | `#/flow/1?times=1` at data-time 18: Pause, 8 steps, Play; Next; Back; Exit | `data-time` stays 18.00; `data-segment` 2, `data-blending` `true`; 1; state `ready`, label `Settle`, Rotation `0` |
| j | edge | Main Flow, `done(1)`: Next 8 times | `completed`, label `Completed` |

### LESSON-14.2: The main Flow

Implemented by: T7 (`progress.test.ts` a; `flow.test.ts` b, c; `path.test.ts` d), T8 (e).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `learnedInARow(p, 2)` with completed none; 1; 1 and 2; 2 only; 1 and 3; 1, 2 and 3 | 0, 1, 2, 0, 1, 2 |
| b | normal | `mainFlow(1)`, `mainFlow(2)` | Six rounds of 12 s; six of 36 s. Title `Flow`, ids `flow-main-1`, `flow-main-2` |
| c | edge | `mainFlow(0)` | `null` |
| d | edge | `PATH_LESSONS` beside the entries of `LESSON_PATH` with an address | The same count, the first ones of the path without a gap, titles equal to the names, each with a `flow` |
| e | normal | `#/flow` with `done(1)`; with both; with 1 and 3 | 8, 13 and 8 `.progress-part`; heading `Flow` |

### LESSON-14.3: The Flow of one lesson

Implemented by: T7 (`flow.test.ts` a to c), T8 (d to f).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `lessonFlow('2', '2')` | 9 segments, 4 rounds of 24 s, 192.8 s, title `Flow: Part the wild horse's mane`, id `flow-lesson-2` |
| b | edge | `lessonFlow('1', t)` for `t` null, `''`, `0`, `4`, `-1`, `1.5`, `02`, `2 `, `abc` | 8 segments each; for `1`, `2`, `3`: 4, 6, 8 |
| c | failure | `lessonFlow(n, '1')` for `n` `0`, `3`, `01`, `1.0`, `abc`, `''` | `null` each |
| d | normal | `#/flow/2?times=2`, with nothing completed; Next | Heading `Flow: Part the wild horse's mane`, 9 parts, playing, label `Settle`; then `Round 1 of 4` |
| e | edge | `#/flow/2`; `#/flow/2?times=9`. On `#/flow/1?times=1` at 5 s the hash becomes `#/flow/2?times=1` | 13 parts; 13 parts; heading and 5 parts of lesson 2, `data-time` from 0 |
| f | failure | `#/flow/3`, `#/flow/0`, `#/flow/abc`, `#/flow/1/more` | Home, hash `#/`, no page error |

### LESSON-14.4: Breathing

Implemented by: T7 (`flow.test.ts`).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The cues of each segment of `F1`, `F2`, `FM` | "The words": `at`, text, breath, `speak` true |
| b | normal | Every `demonstrate` of every Flow in `SHIPPED_LESSONS` | At least one cue with breath `in` and one with `out`, in that order |
| c | edge | Every Flow cue with a breath, both texts | `in` matches `/\bin\b/i`, `out` matches `/\bout\b/i` |
| d | normal | `FM` at 16, 20, 24, 28.5 | Breath `in`, `out`, `in`, `out` |

### LESSON-14.5: Left and right in words

Implemented by: T7 (`flow.test.ts` a to c; d by the present VOICE-5.1 a and
VOICE-5.2 b to d), T8 (e).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Every `FlowCue` of `PATH_LESSONS` | It has a `mirroredText` exactly when `text` has the word `left` or `right`, and that text is `text` with the two words swapped |
| b | normal | `F1` at 12 and 26.2; `FM` at 28.5, 36.5, 44.5 and 82.7, 90.7, 98.7 | `Step left.`, `Step right.`; left, right, left `hand opens`, then right, left, right |
| c | edge | `F2` with 3 pairs: first cue of each rest | `The other side.` before rounds 2, 4, 6; `Once more.` before 3, 5 |
| d | normal | `SHIPPED_LESSONS` | 55 spoken texts, all in the list and the folder for three voices, and each fits its time |
| e | normal | `#/flow/1?times=1` | The page fetches 9 different clips of its voice, one of them `step-right-*.mp3`, all with an ok response |

If a later cue uses "right" in another sense, a names it as an exception.

### LESSON-14.6: The camera turns in a Flow

Implemented by: T7 (`flow.test.ts` a to d), T8 (e to g).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `getTurn` of `F1` at 14.99, 15, 21.99, 22, 29.19, 29.2, 36.19, 36.2 | 0, 45, 45, 0, 0, -45, -45, 0 |
| b | normal | `F2`: session ranges | 13 to 19 is 35, 21 to 27 -35, 29 to 35 35; from 55.2, 63.2 and 71.2, 6 s each, -35, 35, -35. 0 outside them |
| c | normal | `FM`: session ranges | 15 to 22 is 45, 25 to 31 35, 33 to 39 -35, 41 to 47 35; 69.2 to 76.2 -45, 79.2 to 85.2 -35, 87.2 to 93.2 35, 95.2 to 101.2 -35 |
| d | edge | Every lesson in `PATH_LESSONS` and its `lesson-<n>.md` | At least one turn; a `Turn` row for each, with from, to, angle and a reason; a `Flow` row for each cue |
| e | normal | `#/flow/1?times=1` at data-time 21.75 and 35.75 | Rotation 45 and 315 † |
| f | edge | The same, Side pressed at 18 | Rotation `90` at 21.75 and 35.75 |
| g | edge | The same with reduced motion | Rotation `0` at both; it plays on |

### LESSON-15.1: Without a stop

Implemented by: T7 (`link.test.ts` a to c and g to l, `flow.test.ts` d to f).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `A` 0 to 2, `B` 1 to 3 | Duration 4; keyframes at 0, 2, 4. At 2 root `{0.1, -0.05, 0}`, arm x -30, waist y 0; at 4 root `{0.3, -0.05, 0.4}`, arm x -60, waist y 20. Arm x is -11.25 at 1 and -48.75 at 3; with a stop it would be -15 and -45 |
| b | edge | `C` 0 to 1 after these; `B` 1 to 3 alone | At 5 root `{0.4, -0.05, 0.4}`: `z` stays, though `C` does not key it. Alone: duration 2, root x from 0.5 to 0.7 |
| c | edge | `W` 0 to 3 twice | At 3.5 the left foot is at z 0.346875 †; at 6 the feet stand at `{0.1, 0.6}` and `{-0.1, 0.6}`, and root z is 0.6 |
| d | normal | `taught(FM)`: both feet every 50 ms | Lesson 1's `footAt(t + 2)` up to 12 s and lesson 2's `footAt(t - 11)` after it, within `1e-9`. So the right foot stands flat with heading 0 until 12, and has heading -20 and pitch 14 at 12.8 |
| e | normal | `taught(FM)` and `mirrored(FM)`, 7 to 17 s every 10 ms | The longest stretch in which no joint moves 0.3 mm in 0.2 s is at most 1 s. At 12 the taught right elbow's `x` changes by -14.25 degrees a second † (within 0.05), not 0 |
| f | edge | `taught(FM)` beside the two lessons: every angle, every 20 ms | From 8 to 12 at most 8.5 degrees apart †, from 12 to 15 at most 6.4 †, elsewhere within `1e-6` |
| g | edge | Movement 1 from 5 to 14 | The left foot starts and stays at x 0.2 |
| h | edge | `B` with arm x -29.99995 at 0 and 1; with y -0.0500005 there | Both accepted |
| i | failure | `B` with, at 0 and 1: arm x -29.999; root y -0.05001; waist y 5 | `RangeError` from `part 1: `, naming `arm.x`; `root.y`; `waist.y` |
| j | failure | `A` with neck y 10 at every keyframe, then `B`; the same with neck y 0 | `RangeError` naming `neck.y`; accepted, neck y 0 throughout |
| k | failure | `A` from 0 to 1.5; `A` from 2 to 2; `A` without arm x at 2, from 0 to 2; movement 2 from 1 to 4; `TEST_PLANTED`; no parts | `RangeError` each; the third names `arm.x`, the fourth `leftAnkle` |
| l | failure | `W`, then `W` with the right foot from x -0.11; movement 2 from 1 to 25, then movement 1 from 2 to 14 | `RangeError` from `part 1: `; the first names `rightAnkle` |

The trial fails d: its right foot rolls on its heel from 0 to 12.8 s, all through
Commencing form, because the `flat` key at lesson 2's `from` was dropped.

### LESSON-15.2: The exact mirror image

Implemented by: T7 (`mirror.test.ts` a to d, `flow.test.ts` e).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Movements 1 and 2 and their mirror images, every 50 ms, all 22 joints | The joint of the other side is at `{2p - x, y, z}` within `1e-6` m, with `p` -0.15 and 0 |
| b | normal | Left foot start `{0.2, 0, heading 10}` with keys `flat`, `heel` (heading 20, pitch 14) and `air` to `{0.4, 0.5}` (heading 15, pitch 18, lift 0.05); right foot start `{0, 0.1, heading 0}`; root x 0.3; left shoulder `{10, 20, 30}`; chest y 5 | `p` is 0.1. Right foot start `{0, 0, -10}`, `flat` the same, heading -20, pitch 14, `to` `{-0.2, 0.5}`, heading -15, pitch 18, lift 0.05; left foot start `{0.2, 0.1, 0}`; root x -0.1; right shoulder `{10, -20, -30}`; chest y -5. No `-0` |
| c | edge | b without root x; a movement without `steps` and root x 0.3 | Root x is 0.2 at every time; -0.3 |
| d | edge | Twice mirrored, movements 1 and 2; `TEST_PLANTED` | The movement itself within `1e-12`; `RangeError` |
| e | normal | `F1`, `F2`, `FM`: `taught` beside `mirrored`, every 50 ms | As a, with `p` -0.15, 0, -0.15. At 0 each ankle is in the same place in both |

### LESSON-15.3: The figure never jumps

Implemented by: T7 (`flow-steps.test.ts` a, b; `press-mid-step.test.ts` c).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `F1`, `F2`, `FM` from play to the end, sampled as in "Fast enough" | No joint moves more than 2 mm in 1 ms, or 20 mm in 10 ms. The session ends `completed` at 60.4, 108.4 and 132.4 s |
| b | normal | The same samples | Every bone within `1e-6` m of its length; no joint or heel below `-1e-6` m; every angle within its limits by `1e-9` degrees, but for the ankles while blending, as FIGURE-19 and LESSON-13.1 i have it |
| c | edge | `FM`: Next and Back at every 5 % of both rounds | The pelvis never more than 0.17 m below its rest height (FIGURE-19.5). Build measured 0.153 m on the trial's code: if it is deeper, T7 reports it to Build and does not raise the number |

### SHELL-9.1: The path

Implemented by: T8 (`home.spec.ts`; "Present cases that change").

### SHELL-9.2: The next step

Implemented by: T8.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Nothing completed; `done(1)` | One `.button-primary`: `Start lesson 1` to `#/lesson/1`; `Start lesson 2` to `#/lesson/2` |
| b | normal | Both completed; click it | One `.button-primary`, `Flow` to `#/flow`; no `.button-secondary`, no `Start lesson`. It opens the main Flow with 13 parts |
| c | edge | Only 2 completed; only 3 completed | `Start lesson 1` |

### SHELL-9.5: Learn and Flow of a lesson

Implemented by: T8.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Nothing completed, items 1 and 2 | Links in order: the name and Learn to `#/lesson/<n>`, Flow to `#/flow/<n>?times=3`; one list with value `3` and the three options |
| b | normal | Choose `1 time` at lesson 1; then reload | Flow of lesson 1 leads to `?times=1`, of lesson 2 still to `?times=3`; after the reload 3 again. Nothing is stored |
| c | normal | `done(1)` | The name of lesson 1 leads to `#/flow/1?times=3`, and with `1 time` chosen to `?times=1`, 4 parts; that of lesson 2 to `#/lesson/2`; Learn of lesson 1 to `#/lesson/1` |
| d | normal | With `hasTouch`: choose 2, `tap` Flow of lesson 1; Home; `tap` Learn of lesson 1 | `#/flow/1?times=2`, 6 parts; `#/lesson/1`, `Round 1 of 5` |
| e | normal | Keyboard, skipped where `bar.spec.ts` skips Tab on links: Tab from `Start lesson 1` | Focus goes name, Learn, Flow, list. ArrowUp gives 2, Shift+Tab is on Flow, Enter opens `#/flow/1?times=2` |
| f | edge | Both completed, at 390 x 844, 844 x 390 and 1440 x 900 | No sideways scroll; every link and list inside the viewport, hit at its centre, at least 44 x 44 |
| g | edge | Lesson 3 completed | No link and no list in its item |

### SHELL-9.6: The main Flow

Implemented by: T8.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `done(1)` at 390 x 844; click the second button | `.button-secondary` `Flow` to `#/flow`, its top within 1 px of the primary's and to its right. It opens the main Flow with 8 parts |
| b | edge | Nothing completed; only 2 completed | No link named exactly `Flow`; `#/flow` shows Home with hash `#/`, no page error, and no entry in the history. With only 2 completed `#/flow/2` still plays |

### PROGRESS-1.3: A Flow counts

Implemented by: T7 (`flow.test.ts` a), T8 (b, c).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `lessonFlow(n, '1')` of every open lesson | `totalDuration` at least 60; the smallest is 60.4 |
| b | normal | `#/flow/1?times=1` to its end, then Home | Stored: 60 s today, `completed` `{}`. Home shows `1 minute practised` and `1 day in a row` |
| c | edge | The same, paused at 5.5, then 20 steps | 5 s stored |

### PROGRESS-2.3: A Flow completes nothing

Implemented by: T8.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | PROGRESS-1.3 b | `completed` `{}`; no `Completed` and `Start lesson 1` on Home |
| b | edge | `#/flow/1?times=1` at 2.25, Next 4 times; the main Flow with `done(1)`, Next 8 times | `completed` `{}`; `completed` only holds lesson 1, with its first day |
| c | normal | Learn of lesson 1, Next 5 times (the present SHELL-9.4 case) | Lesson 1 is completed |

### LESSON-9.4, as LESSON-9 now covers the Flows

Implemented by: T8 (`lesson-screen.spec.ts`).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `#/flow/2` at each of `CAPTION_SIZES`, all 15 texts of the Flows in `SHIPPED_LESSONS` (ids from `flow-`) | `misfits` gives `[]` |
| b | edge | `#/flow/2`, the longest title, at the same sizes | The heading is inside the viewport; nothing scrolls |

## Learn is unchanged

- LESSON-12.1 b, c and e and LESSON-13.1 b, c and e hold the segments, cues, turns
  and spans of lessons 1 and 2 as literals. T7 changes none of these values.
- T7 adds to both files: no segment has the key `movement` or `label`, and no span
  has the key `label`. `toEqual` would pass over an undefined one.
- `lesson-1.spec.ts` and `lesson-2.spec.ts` stay as they are.
- Of `recordings.json` the first 47 entries and their files stay as they are; Build
  sees this in the diff of T5.

## Present cases that change

| Where | Change |
|---|---|
| `home.spec.ts`, SHELL-9.1 "only lessons 1 and 2 are links" | Six links in the list, per lesson the name, Learn and Flow; 7 links on the page, 2 lists, still no button |
| `home.spec.ts`, SHELL-9.1 "the path fits" | With lesson 1 completed 9 links, and the two lists, can be reached |
| `home.spec.ts`, SHELL-9.2 "with every open lesson completed" | `Practise lesson 1 again` is gone: case 9.2 b |
| `home.spec.ts`, SHELL-9.4 "completing lesson 1 gives a link" | Four links in the item: name, Learn, Flow, `Study the movement`, the last at index 3 |
| `shell.spec.ts`, SHELL-1.2 | Add `#/flow`, `#/flow/3`, `#/flow/abc` |
| `recordings.test.ts`, VOICE-5.2 e | The ids are `flow-lesson-1`, `flow-lesson-2`, `flow-main-1`, `flow-main-2`, `lesson-1`, `lesson-2`, `sample-wuji-qishi` |
| `fit.test.ts`, VOICE-5.1 a | No edit: it runs for the four Flows too |
| `playwright.config.ts` | `flow` in `APP_SHELL` |
| `bar.spec.ts` "Tab twice", `lesson-2.spec.ts` "opens from Home" | None: with nothing completed the name comes right after the primary button and opens Learn |

## Evidence pictures

T8 writes the tests, run in Chromium with `SHIFU_EVIDENCE=1`; T10 runs them. At
390 x 844 and 1440 x 900, into `docs/changes/94-learn-and-flow/evidence/`:

- `home-<none|one|both>-<w>x<h>.png`: light, the whole page, with no, one and both
  lessons completed, and 120 s practised today for the last two.
- `flow-<taught|mirrored>-<w>x<h>.png`: dark, `#/flow` with both completed, at
  data-time 30.75 (`Round 1 of 6`) and 84.75 (`Round 2 of 6`), where the same
  moment is seen from the two sides.
