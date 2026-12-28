# Test design: Lesson screen: progress, gentle turning and More

Part of the [change folder for #59](design.md).

The contract between the authors of the lesson data (T3), the screen (T4), the
unit tests (T5) and the end-to-end tests (T6). It follows the decisions in
[`design.md`](design.md) and the [spec delta](specs/lessons/delta.md). Names,
values and rules here are fixed; a rule marked **(settled here)** fills a gap.
What is not named is free, and no test depends on it.

## How fast it turns

From rest the spring's top speed is `change * 1.3 / e` degrees per second: 0.24
degrees in 1/60 s for the sample's 30, and 0.96 for a change of 120, from -60 to
60. So LESSON-11.1 bounds it to 1 degree for angles within 60 degrees of the
front. Larger angles are valid and turn faster.

## Interface

### `lessons/types.ts` (T3)

```ts
/** `[from, to)` in movement seconds, on every repetition. */
export interface Turn {
  readonly from: number;
  readonly to: number;
  /** Degrees, as the camera's azimuth, signed: -180 to 180, not 0. */
  readonly angle: number;
}
// In DemonstrateSegment and PractiseSegment, after `cues`:
readonly turns?: readonly Turn[];
// In Session:
/** The angle asked for now, degrees; 0 for none. Changes nothing. */
getTurn(): number;
```

`getTurn` **(settled here)**:

- 0 in `ready` and `completed`, in every blend, and in `explain` and `hold`.
- Otherwise the `angle` of the turn holding the movement time
  `from + elapsed * speed`, else 0. A boundary is reached as the session's
  other boundaries are (from `1e-9` s before it).
- In `paused` it is the angle at the position, so Next or Back while paused
  changes it at once.

### Validator messages (T3)

Exact strings. `<start>` and `<end>` are `from` and `to` of a demonstrate, or 0
and the movement's duration of a practise.

| Path | Reason, after `<path>: ` | When |
|---|---|---|
| `segments[i].turns[k].from` | `must be finite, got <from>` | not finite |
| same | `must be at least <start> and before <end> s, got <from>` | outside `[start, end)` |
| same | `must not be before the turn before it ends (<previous to> s), got <from>` | overlaps or comes before it; `from` equal to that `to` is valid |
| `segments[i].turns[k].to` | `must be finite, got <to>` | not finite |
| same | `must be at most <end> s, got <to>` | above `end` |
| same | `must be after from (<from> s), got <to>` | `to <= from`, checked when `from` is valid |
| `segments[i].turns[k].angle` | `must be finite, not 0 and within -180 to 180 degrees, got <angle>` | else |

**(settled here)** At most one message per path, the first that applies in the
table. Per segment the order is: fields, cues, then turns (`from`, `to`,
`angle`). The order check uses the turn just before, and only if its `from`
and `to` had no message. With an unknown range (a bad `demonstrate` range) the
range checks are skipped. `turns: []` is valid. `turns` on `explain` or `hold`
is not checked.

### `lessons/lesson-progress.ts` (T3)

```ts
export interface ProgressPart {
  /** Planned seconds of the segment. */
  readonly seconds: number;
  /** The share played, 0 to 1. */
  readonly played: number;
}
export interface LessonProgress {
  readonly parts: readonly ProgressPart[]; // one for each segment
  readonly percent: number; // whole, 0 to 100
  readonly label: string; // 'Round <n> of <m>' or 'Completed'
}
export function lessonProgress(
  spans: readonly PlannedSpan[], snapshot: SessionSnapshot,
): LessonProgress;
```

- `seconds` of segment `i`: the sum of its spans, but for a `blend` with
  `repetition` 0 (the blend that leads into it).
- `segmentTime` (as it is today, no change): 0 in the blend into the segment.
  In repetition `r` it is the repetitions and blends before `r`, plus the
  elapsed time. In a blend between repetitions it runs on from the end of one
  to the start of the next. So at the segment's end it equals `seconds`.
- `played`: in `completed` 1 for every part. Otherwise 1 before
  `snapshot.segment`, 0 after it, and for it
  `min(1, max(0, segmentTime / seconds))`.
- `percent`: in `completed` 100. Otherwise
  `floor(100 * sum(played * seconds) / sum(seconds) + 1e-9)`, so 100 means
  completed **(settled here)**.
- `label`: `Completed`, or `Round <segment + 1> of <parts.length>`; in `ready`
  `Round 1 of <m>`.

### `ui/camera-turn.ts` (T4): no DOM, no Three.js, no React

```ts
export const TURN_RATE = 1.3; // per second
export interface Spring { readonly angle: number; readonly velocity: number; }
export function stepSpring(spring: Spring, target: number, dtSeconds: number): Spring;

export interface TurnFrame {
  readonly dtMs: number;
  readonly asked: number;          // session.getTurn()
  readonly azimuth: number;        // view.getAzimuth(), [0, 360)
  readonly reducedMotion: boolean;
  readonly playing: boolean;       // state === 'playing'
}
export interface CameraTurn {
  /** The azimuth to give the view, in [0, 360), or null: leave the camera. */
  step(frame: TurnFrame): number | null;
  /** The user takes over: Rotation, Front, Side, Rear. */
  stop(): void;
  /** Follow me: turning again, from angle 0 at rest. */
  follow(): void;
  /** Exit, with the view's azimuth: 0 to set at once, or null if the user moved. */
  exit(azimuth: number): number | null;
}
export function createCameraTurn(): CameraTurn; // following, angle 0, at rest
```

**The exact step**, with `w = 1.3`, `dt` in seconds, `x = angle - target`,
`v = velocity`:

```text
B  = v + w * x
x' = (x + B * dt) * exp(-w * dt)
v' = (v - w * B * dt) * exp(-w * dt)
```

The result is `{ angle: target + x', velocity: v' }`. **(settled here)** If `x`
and `x'` have opposite signs, the result is `{ angle: target, velocity: 0 }`:
it never passes the asked angle, also when the target changes while it moves.
`dt <= 0` or `NaN` changes nothing. The angle is signed and not wrapped: -170
to 170 goes through the front.

**`step`**, in this order:

1. While following, if `azimuth` differs from the unit's angle (taken into
   `[0, 360)`) by more than **0.01 degrees** around the circle, the user moved
   the camera: following ends, as after `stop`. This is checked on every frame,
   also paused and with reduced motion.
2. Not following: `null`.
3. `reducedMotion`: the velocity becomes 0, the angle stays; `null`.
4. Not `playing`, or not `dtMs > 0`: angle and velocity stay; `null`.
5. `stepSpring` toward `asked`. `null` if the angle did not change, else the
   angle in `[0, 360)`.

`exit(azimuth)` does check 1; then `null` if not following, else angle and
velocity 0 and returns 0, also with reduced motion. Following, once ended,
restarts only by `follow`: not by Exit, Play, Back or Next.

### The screen (T4)

**A frame, in order:** the session advances by `dtMs`; then `step` with that
`dtMs`, the new `getTurn()`, state and `view.getAzimuth()`, and
`(prefers-reduced-motion: reduce)` read now; a number goes to
`view.setAzimuth`; then the pose is set and drawn. All in one frame.

- Rotation, Front, Side and Rear call `stop()`. Follow me calls `follow()` and
  still gives the follow-me view. Mirror calls neither.
- **Exit** (the state becomes `ready`, also from `completed`): `exit()`, and
  its 0 goes to the view at once, with no frame of the clock needed.
- **Completed** (the last segment ends, or Next on it): the camera stays where
  it is **(settled here, decision 3)**.
- **Play after the end:** nothing is reset; the camera turns on from where it
  stands.
- **A hidden tab:** the session pauses, so the camera stands. The view caps a
  frame at 250 ms, and the exact step is stable for any `dt`.

**DOM.** More is the last button of `.controls`, after Mute (after Exit without
audio). The panel is a component in `ui/LessonPanel.tsx`, after `.controls` in
document order, inside `.lesson`.

```html
<div class="lesson" data-state="playing" data-segment="1" data-blending="false" data-time="10.50">
  <div class="progress">
    <div class="progress-bar" role="progressbar" aria-label="Lesson progress"
         aria-valuemin="0" aria-valuemax="100" aria-valuenow="20" aria-valuetext="Round 2 of 4, 20 %">
      <span class="progress-part" data-played="1.000"><span class="progress-fill"></span></span>
      <!-- one part for each segment -->
    </div>
    <span class="progress-label" aria-hidden="true">Round 2 of 4</span>
  </div>
  <p class="caption" role="status">Keep the shoulders relaxed.</p>
  <div class="controls"><!-- Play, Back, Next, Exit, Mute, More --></div>
  <section id="lesson-more" class="more-panel" aria-label="More controls" data-open="false" inert>
    <!-- Voice, Rotation, Follow me, Front, Side, Rear, Mirror -->
  </section>
</div>
```

- `aria-valuetext` is `<label>, <percent> %`, and only `Completed` at the end.
- `data-played` is `played.toFixed(3)`. Part widths are as their `seconds`,
  and each fill's width is `played` of its part.
- More: `aria-expanded`, `aria-controls="lesson-more"`. The panel is exported
  as `LESSON_PANEL_ID`. Without audio it has no Voice and no label "Voice".
- Tab, panel open, from More: Voice, Rotation, Follow me, Front, Side, Rear,
  Mirror.
- Closed: `inert`, `visibility: hidden`. It starts closed on each opening of
  the page. Only More and Escape close it.
- Escape, panel open: focus goes to More, then it closes. Closed: nothing.
  More by keyboard keeps the focus on More; by pointer the app moves no focus
  **(settled here)**.
- Place: its bottom edge is the canvas's bottom edge, its height at most 60 %
  of the canvas's height, and it scrolls inside itself. It takes no room. Its
  width is free. Its transition uses `--duration-drawer`.
- No `<output>` in the lesson page, and no live region but the caption.

### The sample lesson (T3)

Segment 3 (practise) gets `turns: [{ from: 2, to: 8, angle: 30 }]`. Nothing
else changes. The turn is asked at session time `[26, 32)` and `[39, 45)`.

## Shared fixtures and conventions

- Unit test files start with `// @vitest-environment node`; every test name
  starts with its scenario ID and a colon. "At t", `SAMPLE_LESSON`,
  `WAVE_LESSON` and `SHORT_LESSON` are those of
  [#20's test design](../20-guided-session/test-design.md).
- Worked angles, velocities and shares agree within `1e-6`. Messages, labels,
  percentages and `null` are exact.
- `TURN_LESSON`, on `WUJI_QISHI`, one segment: demonstrate 2 to 6 at speed 0.5,
  `repeat` 2, no cues, `turns` `{2, 3, -45}` and `{3, 4, 90}`. Spans: 0 to 8,
  blend to 9, 9 to 17.
- Turn cases: "frame(asked, azimuth, ms)" is `step` with `playing` true and
  `reducedMotion` false. A frame's `azimuth` is the last number returned (0 at
  first) unless the case says otherwise. "A" is a new turn after
  frame(30, 0, 1000), which returns 11.195306.
- **End to end:** a new `app/e2e/lesson-screen.spec.ts`, added to `APP_SHELL`
  in `playwright.config.ts`, so Chromium and WebKit run it. The paused
  `page.clock`, `openLesson`, `step` (250 ms) and `stepTo` as in
  `lesson.spec.ts`. Real `Audio`, not faked, so that Mute and Voice are there;
  nothing depends on sound.
- "Rotation" is the value of `#lesson-more input[type="range"]`, which
  `toHaveValue` and `inputValue` read also while the panel is closed. An
  expected value written as a number allows `circularDistance <= 1`;
  "unchanged" is exact.
- `openDrawer` and `closeDrawer` in `helpers.ts` also serve `#lesson-more`,
  through its More button (no `clickBar`).
- "Canvas size" is `getBoundingClientRect` (`x`, `y`, `width`, `height`) and
  the canvas's `width` and `height` attributes, compared with `toEqual`.

### Trial break

T5 replaces the exact step in `stepSpring` with an Euler step
(`v += (-2 w v - w² x) dt; x += v dt`), runs the tests, and reverts it.
LESSON-11.1 case e must fail: at 4 steps a second the angle is off by degrees.

## Cases

### LESSON-1.3: Turns are checked

Implemented by: T5 (`validate.test.ts`). Each changes `turns` of segment 1
(demonstrate 2 to 6) or 3 (practise) of the sample.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The sample; seg 1 without `turns`, `[]`, `{2,6,90}`, `{2,4,-180}` `{4,6,180}`; seg 3 `{0,12,0.5}` | `[]` for each |
| b | failure | seg 1 `{1.9,3,30}`; seg 3 `{-1,2,30}` | `segments[1].turns[0].from: must be at least 2 and before 6 s, got 1.9`; `segments[3].turns[0].from: must be at least 0 and before 12 s, got -1` |
| c | failure | seg 1 `{3,6.5,30}`; seg 3 `{10,12.5,30}` | `segments[1].turns[0].to: must be at most 6 s, got 6.5`; `segments[3].turns[0].to: must be at most 12 s, got 12.5` |
| d | failure | seg 1 `{3,3,30}`; `{4,3,30}` | `segments[1].turns[0].to: must be after from (3 s), got 3`; `segments[1].turns[0].to: must be after from (4 s), got 3` |
| e | failure | seg 1 `{2,4,30}` `{3.9,5,30}`; `{4,5,30}` `{2,3,30}` | `segments[1].turns[1].from: must not be before the turn before it ends (4 s), got 3.9`; the same with `(5 s), got 2` |
| f | failure | seg 1 `{3,4,a}` for `a` 0, 180.5, -181, NaN, Infinity | `segments[1].turns[0].angle: must be finite, not 0 and within -180 to 180 degrees, got <a>` |
| g | failure | seg 1 `{NaN,4,30}`; `{3,Infinity,30}` | `segments[1].turns[0].from: must be finite, got NaN`; `segments[1].turns[0].to: must be finite, got Infinity` |
| h | edge | seg 1 cue 0 `at` 1.9 and `turns` `{1,3,0}` | Three messages, in order: paths `segments[1].cues[0].at`, `segments[1].turns[0].from`, `segments[1].turns[0].angle` |
| i | failure | `createSession` with the lesson of d's first | Throws `RangeError` whose message contains that message |

Each of b to g gives exactly the one message.

### LESSON-9.3: More

Implemented by: T6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | At data-time 7; click More | Panel closed before: `data-open` `false`, `aria-expanded` `false`, no Rotation or Mirror by role. After: `true`, `true`, visible: Voice, Rotation, Follow me, Front, Side, Rear, Mirror, in that document order; none of these is in `.controls`. `data-state` `playing`, and 4 steps add 1.00 to `data-time` |
| b | normal | Open; click More | Closed again, `inert`, focus not inside the panel; still playing |
| c | normal | Focus More, Enter; Tab 7 times; then Escape | Focus goes Voice, Rotation, Follow me, Front, Side, Rear, Mirror. Escape: closed, focus on More |
| d | edge | Focus More, Enter, Enter | Open, then closed; focus stays on More |
| e | edge | Panel closed: Escape; then Tab from More | Still closed; `data-state` unchanged; the focus is never in the panel |
| f | edge | At 390 x 844, 844 x 390 and 1440 x 900: canvas size closed, open, closed | All three equal |
| g | edge | At the three sizes, open | Panel bottom within 1 px of canvas bottom; panel height at most 0.6 canvas height + 1; a drag at 20 % of the canvas's height changes Rotation and leaves the panel open |
| h | failure | `window.Audio` removed; open | No Mute, no Voice; More, Rotation and the five buttons are there |

### LESSON-9.4: The figure is large

Implemented by: T6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 390 x 844, closed, data-time 7 | Canvas height at least 548.6 |
| b | edge | Each of the three sizes, closed, then open | `scrollWidth <= clientWidth` and `scrollHeight <= clientHeight`. Home, Pause, Back, Next, Exit, Mute, More, and when open the seven panel controls: after `scrollIntoViewIfNeeded`, inside the viewport, hit at their centre, at least 44 x 44 |
| c | edge | 390 x 844: canvas size at data-time 1, at 3.5 (no caption) and completed (label `Completed`) | All equal |
| d | normal | With `SHIFU_EVIDENCE=1`, dark, at data-time 28, three sizes, closed and open | `docs/changes/59-lesson-screen/evidence/lesson-screen-<w>x<h>-<closed\|open>.png`, six pictures |

### LESSON-10.1: The bar follows the lesson

Implemented by: T5 (a to e, `lesson-progress.test.ts`), T6 (f, g). The sample's
`seconds` are 3, 17, 2, 25 (47 in all: the blends at 3 and 23 are not counted).

| Case | Kind | Given | Expected `played`; `percent`; `label` |
|---|---|---|---|
| a | normal | New session (`ready`) | 0 0 0 0; 0; `Round 1 of 4` |
| b | normal | At 1.5 | 0.5 0 0 0; 3; `Round 1 of 4` |
| | | At 3 | 1 0 0 0; 6; `Round 2 of 4` |
| | | At 10.5 | 1 6.5/17 0 0; 20; `Round 2 of 4` |
| | | At 12.5 (blend between repetitions) | 1 0.5 0 0; 24; `Round 2 of 4` |
| | | At 21 | 1 1 0 0; 42; `Round 3 of 4` |
| | | At 22 | 1 1 0.5 0; 44; `Round 3 of 4` |
| | | At 23; at 24 | 1 1 1 0; 46; `Round 4 of 4` |
| | | At 36.5 | 1 1 1 0.5; 73; `Round 4 of 4` |
| | | At 48 | 1 1 1 0.96; 97; `Round 4 of 4` |
| | | At 49 | 1 1 1 1; 100; `Completed` |
| c | normal | At 1 next; at 8 next; at 8 back; at 10.5 exit; at 40 next | 1 0 0 0, 6, `Round 2 of 4`; 1 1 0 0, 42, `Round 3 of 4`; 1 0 0 0, 6, `Round 2 of 4`; 0 0 0 0, 0, `Round 1 of 4`; 1 1 1 1, 100, `Completed` |
| d | edge | `WAVE_LESSON`; `SHORT_LESSON`, new session | `seconds` 2, 8, 3, 1.5; 1, 3.5 |
| e | edge | Sample in 250 ms steps to the end | Every `played` in [0, 1]; `percent` never falls; 100 only in `completed` |
| f | normal | Page at data-time 10.5 | `data-played` `1.000`, `0.382`, `0.000`, `0.000`. Each part's width over the four widths' sum is 3, 17, 2, 25 over 47, within 0.01. Each fill over its part is its `data-played`, within 0.01. Label `Round 2 of 4` visible beside the bar |
| g | normal | At 7: Next; new page at 7: Back; Exit; new page at 7: Next to the end (Next 3 times) | `1.000 1.000 0.000 0.000`; `1.000 0.000 0.000 0.000`; all `0.000`, `Round 1 of 4`; all `1.000`, `Completed` |

### LESSON-10.2: The bar is named

Implemented by: T6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | At data-time 10.5 | One element of role `progressbar`, named `Lesson progress`; `aria-valuemin` 0, `max` 100, `now` 20, `valuetext` `Round 2 of 4, 20 %`. The visible label is `aria-hidden`; no `aria-live` on or above the bar |
| b | edge | At the start (first frame); completed | `now` 0, `valuetext` `Round 1 of 4, 0 %`; `now` 100, `valuetext` `Completed` |

### LESSON-11.1: The camera turns and comes back

Implemented by: T5 (a to c in `session.test.ts`; d to i in
`ui/camera-turn.test.ts`), T6 (j to m).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Sample `getTurn`: ready; at 1, 10, 22, 25.999, 26, 31.999, 32, 39, 44.999, 45, 49 | 0; 0, 0, 0, 0, 30, 30, 0, 30, 30, 0, 0. At 26 also after 260 steps of 100 ms: 30 |
| b | edge | `TURN_LESSON` at 0, 1.999, 2, 4, 8.5, 9, 11, 13 | -45, -45, 90, 0, 0, -45, 90, 0 |
| c | edge | Sample at 28, then: pause; back; next; exit | 30; 0; 0; 0. `getTurn` changes no snapshot and calls no listener |
| d | normal | `stepSpring` from `{0, 0}` toward 30 with dt 1/60, 1, 2 | `{0.006941, 0.826889}`, `{11.195306, 13.817362}`, `{21.978454, 7.531341}` |
| | | `{30, 0}` toward 0, dt 1; `{11.195306, 13.817362}` toward 0, dt 1 | `{18.804694, -13.817362}`; `{10.783147, -6.286021}` |
| | edge | `{0, 100}` toward 10, dt 1; dt 0, -1, NaN | `{10, 0}`; the same values |
| e | normal | frame asked 30 for 6 s then 0 for 4 s, at 4, 30, 60 and 144 frames a second | At 6, 7 and 10 s: 29.891830, 18.770859, 1.025132 at every rate (within 1e-5); every value in [0, 30] |
| f | edge | asked -30, one frame of 1000; then asked 0 at 60 a second for 10 s | 348.804694; then towards 360, never read as the user's move: each frame returns a number, the last within 0.01 of 0 around the circle |
| g | edge | At 60 a second: asked -60 for 10 s, then 60 for 10 s; then -60 and 60 in turn every 0.75 s for 30 s | Each frame moves at most 1 degree; the largest in the first change is between 0.95 and 0.96 |
| h | edge | frame(30, 0, 60000) | 30 within 1e-6 |
| i | failure | frame(30, 0, 0); (30, 0, -5); (30, 0, NaN); (0, 0, 1000) | `null` each |
| j | normal | Page at data-time 25.75, 27, 28, 29, 31.75, 33, 34, 38, 41 | Rotation 0, 14, 24, 28, 30, 15, 6, 0, 24 |
| k | normal | At 28, Back | Rotation 14 at 29.25 and 4 at 30.75 |
| l | edge | At 28, Next (the last segment: completes); 8 steps; then Play, `stepTo` 4 | Rotation 24, unchanged by the steps; after Play it falls to 0 (within 1) |
| m | normal | Canvas at 28, and at 28 on a page with reduced motion | `imageDiffOf(a, b, 24)` at least 500: the picture turned |

### LESSON-11.2: The user goes first

Implemented by: T5 (a to c), T6 (d to h).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | A, then `stop()`; more frames, also asked 0 and -30 | `null` each |
| b | edge | A new turn, one frame(30, x, 1000) with `x` 0.005, 359.995; 0.02, 359.98, 90 | 11.195306 twice; `null` for the last three, and `null` for later frames with any azimuth |
| c | edge | Two new turns, each one frame with azimuth 90: one not `playing`, one with `reducedMotion`; then a playing frame each. Then `follow()`, frame(30, 0, 1000) | `null` each; after `follow`, 11.195306 |
| d | normal | At data-time 28, drag the canvas 120 px sideways; then `stepTo` 33, 41 | Rotation after the drag differs from 24 by more than 10, and is unchanged at 33 and 41 |
| e | normal | At 28, Side; and, each on its own page: Rear; Rotation set to 45 | 90; 180; 45. Unchanged at 33 and 41 |
| f | edge | At 10, Front (the angle does not change); `stepTo` 28 | Rotation `0` |
| g | edge | At 10, Mirror; `stepTo` 28 | Rotation 24, Mirror unpressed |
| h | normal | At 28, Side, then Follow me; `stepTo` 29.25 | At once Rotation `0` and Mirror pressed; at 29.25 Rotation 14 |

### LESSON-11.3: Pause and exit

Implemented by: T5 (a to d), T6 (e to h).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | A; not `playing`, 5000 ms; then frame(30, 11.195306, 1000) | `null`; then 21.978454: the velocity was kept |
| b | normal | A, `exit(11.195306)`; then frame(30, 0, 1000) | 0; 11.195306 again |
| c | edge | A, `stop()`, `exit(11.195306)`; then a frame | `null`; `null` |
| d | edge | A new turn, `exit(90)` with no frame before it; then frame(30, 90, 1000) | `null`; `null` |
| e | normal | At data-time 28, Pause; 8 steps; Play; `stepTo` 29 | Rotation unchanged by the paused steps (24); at 29 it is 28 |
| f | normal | At 28, Exit, no step; then Play, `stepTo` 28 | Rotation `0` at once; 24 at 28 |
| g | edge | At 28, Pause, Exit; no step | Rotation `0` |
| h | edge | At 28: Side, Exit. New page at 28: drag, Exit with no step between | Rotation 90; the dragged value, unchanged |

### LESSON-11.4: Reduced motion

Implemented by: T5 (a, b), T6 (c, d).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | A new turn, asked 30, `reducedMotion`, 60 frames of 1000 | `null` each; `exit(0)` returns 0 |
| b | edge | A; `reducedMotion` for 1000 ms; then frame(30, 11.195306, 1000) | `null`; 18.212783: from where it stood, at rest |
| c | normal | `emulateMedia` reduce before loading; `stepTo` 28, 41 | Rotation `0` both times; the lesson plays |
| d | edge | No preference, at 28; then reduce, 8 steps; then no preference, `stepTo` 31.75; reduce, Exit | Rotation 24, unchanged under reduce; 28 at 31.75; `0` after Exit |

## Present cases that change

T6 makes these; no present unit test changes. Expected results stay unless
said.

| Where | Change |
|---|---|
| `lesson.spec.ts`, LESSON-9.1 "the session screen has the camera controls" | More is there (count 1); no Rotation, Follow me, Front, Side, Rear or Mirror until it is pressed, then all are visible. Still no Timeline and no Speed |
| `viewpoint.spec.ts`, the session cases of FIGURE-17.1, 17.2 and 17.3 | Open the panel (`openDrawer`) before a camera control is read or pressed, again after a reload. In "a playing session", before the faces are reset |
| `voice.spec.ts` (#58's version) | The voice choice is behind More: open it before `Voice` is read or chosen (3.2 h, n, o, the pictures, which close it before the shot), and before "no Voice" (4.1 h). 3.2 j: from Exit, Tab to Mute, then More; Enter; Tab to Voice, before Rotation |
| `helpers.ts` | `openDrawer` and `closeDrawer` serve the panel |
| `playwright.config.ts` | `lesson-screen` in `APP_SHELL` |
| `bar.spec.ts`, `shell.spec.ts`, `home.spec.ts`, `theme.spec.ts` | None |

The turn starts at data-time 26. The present cases that play past it
(LESSON-9.1 to the end, VOICE-1.1 e and 2.2 n, the completed sessions of
`home.spec.ts`) look at no camera and need no protection.
