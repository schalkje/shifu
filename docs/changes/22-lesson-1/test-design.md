# Test design: Lesson 1, Wuji to Qi Shi

Part of the [change folder for #22](design.md).

The cases the tests must cover, and what the code tasks (T3, T5) and the test
tasks (T4, T6) must agree on. T4 writes the unit tests (Vitest, `node`), T6 the
end-to-end tests (Playwright). T3 moves the tests that only change their
subject.

## Shared fixtures and conventions

### Names

| Where | What |
|---|---|
| `movements/wuji-qishi.ts` | `WUJI_QISHI`, name `Wuji to Qi Shi`; `WUJI_QISHI_PHASES` = `{start: 0, step: 2, stepped: 6, peak: 10, lowered: 14, end: 16}` |
| `movements/test-planted.ts` | `TEST_PLANTED`, name `Test planted`; `TEST_PLANTED_PHASES` = `{start: 0, peak: 6, lowered: 10, end: 12}`; all else as today's movement |
| `lessons/lesson-1.ts` | `LESSON_1: Lesson<StickPlusJointName>` |
| `lessons/path.ts` | `PathLesson.movement: string \| null`; `'/movement/1'` for lesson 1, `null` for the other 23 |

### The movement's data (T3)

- Keyframe times are exactly 0, 2, 3.5, 5, 6, 10, 14 and 16. Each keys root x
  and y with the values of decision 3; root z is 0.
- `steps` has two entries, `leftAnkle` then `rightAnkle`, with
  `STICK_PLUS_SOLE`, heading 0 and z 0. The left one starts at x = -0.10, stays
  until 3.5 and lands at x = 0.20 at 5 with `lift` 0.05. The right one stands at
  x = -0.20 and never lifts.
- No `constraints`. A plant at the rest ankle would pull a blend off the
  stance.
- The arm angles are Build's to tune within the bounds below, so no test
  asserts an arm angle of the shipped movement.

### The screens (T5)

- `/lesson/1` renders `SessionScreen` with `LESSON_1` and number 1; `/session`
  (development only) renders it with `SAMPLE_LESSON` and number 1, so what it
  completes is lesson 1, as today. Give each route's element its own `key`:
  otherwise a move between the two addresses in one page keeps the first
  lesson's session.
- The lesson page's heading is the lesson's title, `Commencing form`. The
  Movement screen's heading stays `Wuji to Qi Shi`. The canvas label is
  unchanged on both.
- Home: a completed lesson with a `movement` has a link with the accessible
  name `Study the movement`, `href` `#/movement/1`, inside its `li` and after
  the lesson's link in DOM order. It is at least 44 by 44, is not
  `.button-primary` and adds no `aria-hidden` element.

### Unit tests (T3, T4)

- Files start with `// @vitest-environment node`; test names start with the
  scenario ID.
- Samples: "10 ms" is `sampleMovement(WUJI_QISHI, skeleton, 0.01, keyframe
  times)`, 1601 samples; "1 ms" is the same at 0.001, 16001 samples.
- Loops over more than a few thousand samples collect the worst value or a
  list of violations and assert once. No `expect` per sample. Write a bound as
  `!(value <= bound)`, so that `NaN` is a violation.
- Tolerances: times and places 1e-6 unless given; planned spans 1e-9.
- The heel of a foot is the ankle's world position plus
  `quatRotate(ankle rotation, STICK_PLUS_SOLE.heel)`.
- `lesson-1.test.ts` may not import from `voice/` (`layers.test.ts`), and may
  not name a variable `document` or `window`. The voice fit of `LESSON_1` is
  checked in `fit.test.ts`.

### Existing unit tests (T3, T4)

| File | Task | Change |
|---|---|---|
| `movements/wuji-qishi.test.ts` to `movements/test-planted.test.ts` | T3 | Moves with today's movement. Only names change: the import, `TEST_PLANTED`, `TEST_PLANTED_PHASES`, `Wuji to Qi Shi` to `Test planted` in the titles and in the name assertion. Every value and count stays (12 s, 1201 and 12001 samples, 15 channels, 60 segments) |
| `lessons/session.test.ts` | T3 | `WUJI_QISHI` to `TEST_PLANTED`; no value changes |
| `animation/blend.test.ts`, `animation/playback.test.ts`, `animation/transition.test.ts`, `render/view.test.ts` | T3 | The same; titles that name Wuji to Qi Shi say "the planted test movement" |
| `animation/unchanged.test.ts` | T3 | `MOVEMENTS = { WUJI_QISHI: TEST_PLANTED, TEST_WAVE }`. The key stays, since `recorded-poses.json` uses it and is not written again |
| `voice/fit.test.ts` | T4 | `SHIPPED` is `[LESSON_1, SAMPLE_LESSON]`; the `lesson()` helper spreads `TEST_PLANTED`. No expected value changes |
| `lessons/path.test.ts` | T4 | Gets SHELL-9.4 case a |
| `lessons/validate.test.ts`, `voice/voice.test.ts` | none | Unchanged: they use the sample lesson |

### The shipped movement keeps its old guarantees (T4)

Its old test file leaves with the fixture, so the new `wuji-qishi.test.ts` has
the cases of FIGURE-4.1 to 8.2 below, and these for FIGURE-6.1 and 6.3, which
the change does not modify.

| Case | Kind | Given | Expected |
|---|---|---|---|
| 6.1 a | normal | Times 1e-6 s either side of each of the 6 inner keyframes (2, 3.5, 5, 6, 10, 14) | Every joint moves less than 1e-5 m; its velocity, by differences over 1e-6 s on each side, differs by less than 1 % of the peak joint speed, which is above 0.05 m/s |
| 6.3 a | normal | Every channel of every pair of its keys, at 1 ms (`boundViolations`) | No violation; at least 14 channels |
| 6.3 b | edge | `root.y` at 1 ms | -0.02 from 0 to 2 and from 6 to 10; within [-0.035, -0.02] from 0 to 6; -0.07 from 14 to 16 (1e-9) |
| 6.3 c | edge | `root.x` at 1 ms | -0.15 from 0 to 2; within [-0.20, 0]; 0 from 6 to 16 (1e-9) |
| 6.3 d | edge | Left shoulder x at 1 ms | From 0 to 6 the value at 0; nowhere below the value at 10 (1e-9); from 14 to 16 the value at 14 |

### End-to-end tests (T6)

- The movement player is at `/#/movement/1`: `openApp` and `openOnClock` in
  `helpers.ts` go there, and its duration is 16 s.
- The sample session stays at `/#/session` on the development server, which
  is what the suite runs against. Its tests in `lesson.spec.ts`,
  `voice.spec.ts` and `home.spec.ts` keep their values.
- Lesson 1's own cases go in a new `e2e/lesson-1.spec.ts`. It takes speech
  away (as `lesson.spec.ts` does) and writes cue texts as literals. "Lesson 1
  at t s": on the controlled clock, one step of 250 ms after load draws the
  first frame (time 0.00); every later step adds 0.25 s, so `4t` steps give
  `data-time` t.
- A move between two hash addresses keeps the page, so a test that needs the
  Movement screen again uses `goto` or `goBack`, not a link that Home does not
  have.

### Existing end-to-end tests (T6)

| File | Change |
|---|---|
| `helpers.ts` | `openApp`, `openOnClock` and the header comment: `/#/movement/1` |
| `bar.spec.ts` | SHELL-5.1 readout `0.0 / 12.0 s` to `0.0 / 16.0 s`; "Escape with the drawer closed" hash to `#/movement/1`; SHELL-6.1 end of the movement: scrub 11.5 to 15.5, loop while below 12 to below 16, `12.00` to `16.00`. SHELL-8.1 "Tab and Enter open the lesson": without speech, `Start lesson 1` opens `#/lesson/1` and Tab goes `Home`, `Pause`, `Back`, `Next`, `Exit`, each with the ring; add, per theme, on a fresh load of `/#/movement/1` Tab goes `Home`, `Play`, `Restart`, `More` |
| `camera.spec.ts` | FIGURE-10.1 "Rotation slider circles the camera" and FIGURE-10.2 "wider from the front and rear": `pauseAt(page, 0)` to `pauseAt(page, 6)`, because at 0 the figure stands 0.15 m beside the camera's target. Comment "12 s" to "16 s" |
| `density.spec.ts` | FIGURE-12.1 shank width: `pauseAt(page, 0)` to `pauseAt(page, 6)`, where the legs are apart and upright |
| `playback.spec.ts` | No literal changes: it reads the end from the slider and the peak from `WUJI_QISHI_PHASES` (now 10) |
| `stickplus.spec.ts` | `goto('/#/lesson/1')` to `/#/movement/1`; the peak is 10 through the import; time 0 stays |
| `viewpoint.spec.ts` | "the Lesson screen" is "the Movement screen". "Opens mirrored again after Rear and Home": `goBack()` in place of pressing `Start lesson 1`. FIGURE-17.1's two loops over screens get a third, lesson 1 at `/#/lesson/1`. Comment "12 s" to "16 s". FIGURE-17.2 stays at 6 s, where the figure is symmetric |
| `shell.spec.ts` | See SHELL-1.1 and 1.3. `expectLesson` splits: lesson 1 (`h1` `Commencing form`, one canvas, `Pause`, `Exit`, no `More`, `.lesson` `data-state` `playing`) and Movement (`h1` `Wuji to Qi Shi`, one canvas, `Play`, `More`). The SHELL-4 tests of "the lesson" are of the Movement screen and keep their values |
| `theme.spec.ts` | SHELL-2.1 screens: Home; lesson 1 `/#/lesson/1`, `Commencing form`; Movement `/#/movement/1`, `Wuji to Qi Shi`. SHELL-7.1 `visitAll`: Home, `Start lesson 1` (`Commencing form`), `goto` `/#/movement/1` (`Wuji to Qi Shi`, open the drawer), `goto` `/#/session` |
| `home.spec.ts` | The lesson helpers (`openLesson`, `playLesson`, `drawLesson`) open `/#/movement/1`. PROGRESS-1.1 "waiting at the end" and PROGRESS-2.2 "played to its end": 50 steps to 66, `12.00` to `16.00`, stored `M: 12` to `M: 16`. PROGRESS-4.2 "unreadable value": `goto('/#/movement/1')` in place of pressing `Start lesson 1`. SHELL-9.1 "the path fits" (lesson 1 completed): 2 links to 3. Cases of SHELL-9.4 |
| `lesson.spec.ts`, `voice.spec.ts` | None |

SHELL-5.1 "the figure stays visible beside the open drawer" still opens at 0,
now with the figure off the centre. If it fails, report it; do not lower it.

### Evidence (T6)

With `SHIFU_EVIDENCE=1`, in `lesson-1.spec.ts`, to
`docs/changes/22-lesson-1/evidence/`: the Movement screen's canvas, Front, at
0, 4.25, 10, 14 and 16 s as `movement-1-wuji.png`, `movement-2-step.png`,
`movement-3-rise.png`, `movement-4-lower.png`, `movement-5-finish.png`; full
pages of Home as `home-before.png` (fresh) and `home-after.png` (lesson 1
completed). Run only that file with the variable set, so that the pictures of
earlier changes are not rewritten.

### Checked in Evidence, not by a test: the build has no `#/session`

The end-to-end suite runs against the development server, so it cannot test
this. After `npm --prefix app run build`, the Evidence stage searches the files
in `app/dist`. None holds `Raising and lowering the arms`,
`Raise and lower the arms.`, `sample-wuji-qishi` or `Test planted`. As a check
of the search itself, they do hold `If anything hurts, stop and rest.`.

### Trial break

T4 changes the left foot's landing in `wuji-qishi.ts` from x = 0.20 to 0.22.
FIGURE-8.2 case c must fail (0.42 m against 0.40 m). T4 reverts it and reports
the failure.

## Cases

### FIGURE-4.1: Lengths hold through a movement

Implemented by: T4, in `wuji-qishi.test.ts`. The test wave's case is unchanged.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 10 ms samples | 21 bones in each of 1601 samples, 33621 lengths, each within 1e-6 m of rest |

### FIGURE-5.3: Planted legs stay within limits

Implemented by: T4 (a to c), T3 (d: the moved test only changes its subject).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 10 ms samples, the solved hips, knees and ankles | 28818 angles (6 joints, 3 axes, 1601 samples) within their limits (1e-9) |
| b | edge | The same samples | Each knee's flexion at least 5 degrees and at most its limit |
| c | edge | The keyed channels of the other joints, every 10 ms, unclamped (`interpolateChannel`) | All within the limits; at least 10 channels |
| d | normal | The planted test movement | As today |

### FIGURE-6.2: No jumps between samples

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 1 ms samples | 16001 of them; the largest move of any joint between two is at most 0.002 m |
| b | edge | The same, knees only | Each knee's flexion at least 5 degrees in every sample |

### FIGURE-7.1: Planted feet do not slide

Implemented by: T3, in `test-planted.test.ts`; the moved tests only change
their subject. The shipped movement's feet are FIGURE-8.2.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The planted test movement, 10 ms | Each ankle and toe within 1 mm of its place at 0 |
| b | edge | The same, its data, its start and its foot rotations | As today: two plants at `rest`; at 0 the rest positions; feet flat in every sample |

### FIGURE-7.2: Nothing below the ground

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 10 ms samples | No joint and no heel below y = -1e-6 |
| b | edge | The same | The right toe and heel at y = 0 (1e-6) in every sample; the left toe and heel too for t <= 3.5 and t >= 5 |

### FIGURE-7.3: The body lowers with bent knees

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 14 s against 0 s | The pelvis 0.03 to 0.30 m lower; each knee bent more than 1 degree further |
| b | edge | 14 s against 10 s | The pelvis at least 0.01 m lower: it sinks in the lowering, not in the rise |
| c | edge | 14 s against 6 s | Both ankles within 1 mm: the feet stay while the pelvis sinks |

### FIGURE-8.1: The phases happen in order

Implemented by: T4. "Palms down" is the y of the palm direction
(`directionVectors`) at most -0.9. `dx`, `dy`, `dz` are the hand tip's offset
from the named joint. The rows hold for both sides.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The data | `WUJI_QISHI_PHASES` as in Names; duration 16; name `Wuji to Qi Shi`; keyframe times exactly 0, 2, 3.5, 5, 6, 10, 14, 16; root at each as in decision 3 (1e-9) |
| b | normal | 0 s and 6 s | Hand at least 0.05 m below the hip; `dx` from the pelvis 0.1 to 0.4 m away, positive left and negative right; `dz` from the pelvis at most 0.12 m either way |
| c | normal | 10 s | `dz` from the chest at least 0.2 m; `dy` from the shoulder at most 0.05 m either way; `dx` from the shoulder at most 0.15 m; palms down |
| d | normal | 14 s | Hand tip y 0.90 to 1.05 m; `dz` from the pelvis at least 0.15 m; `dx` from the shoulder at most 0.15 m; palms down |
| e | normal | Knees at 10 s and 14 s | At 14 each at least 10 degrees more than at 10 |
| f | edge | 0, 10 and 14 s | Hand tips rise at least 0.30 m from 0 to 10 and fall at least 0.25 m from 10 to 14; at 10 each knee at most 5 degrees more than at 0 |
| g | normal | 14 to 16 s | Every pose equals the one at 14 (1e-9), so the knees stay bent; at 16 every one of 22 joints moves at most 0.001 m/s (from 16 - 1e-4) |
| h | edge | `evaluate` at -1 and at 17 | Equal to 0 and to 16 |

### FIGURE-8.2: The step to shoulder width

Implemented by: T4. "Lifted": the lower of a foot's heel and toe is above
y = 1e-6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 0 s | Left ankle (-0.10, 0.07, 0), right (-0.20, 0.07, 0), 0.10 m apart; heels and toes at y = 0 |
| b | normal | 1 ms samples, the left foot | Lifted in exactly one unbroken run, whose first time is in (3.5, 3.51] and last in [4.99, 5); at 4.25 the ankle at y = 0.12 |
| c | normal | 1 ms samples from 5 s | The left ankle at (0.20, 0.07, 0) at 5; the ankles' distance within 0.01 m of the shoulders' in every sample |
| d | edge | 1 ms samples | The right ankle and toe within 1 mm of their places at 0, and never lifted |
| e | edge | 1 ms samples from 5 s | The left ankle and toe within 1 mm of their places at 5 |
| f | edge | 10 ms samples, both ankle rotations | Flat, toes to +z (each axis within 1e-9) |

### FIGURE-16.2: A blend keeps the figure's guarantees

Implemented by: T3; `blend.test.ts` only changes its subject. The shipped
movement's blends are inside LESSON-12.4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The pairs of today on `TEST_PLANTED` and `TEST_WAVE`, 1001 samples each | No violation of bone lengths, planted ankles or limits |

### FIGURE-18.7: Movements without steps are unchanged

Implemented by: T3; `unchanged.test.ts` only changes its subject.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `TEST_PLANTED` and `TEST_WAVE` against `recorded-poses.json`, unchanged | 23 poses and 32 blends within 1e-9 |
| b | failure | A recorded angle changed by 1e-6 (the existing test) | Reported |

### LESSON-9.1: The lesson plays on load

Implemented by: T6, in `lesson-1.spec.ts`. The sample session's cases in
`lesson.spec.ts` stay.

Case a presses nothing until the lesson has ended. It takes 1204 steps of
250 ms after the first frame: the view takes at most 250 ms a frame, so there
is no shorter way, and `test.setTimeout(300_000)`. It reads the page only at
these times, and takes its three pictures on the way.

| t (s) | `data-segment` | Caption |
|---|---|---|
| 2 | 0 | `Welcome. You will learn how the form begins.` |
| 13 | 0 | `If you have a health condition, ask your care team first.` |
| 25 | 1 | `Stand with your feet together.` |
| 84 | 4 | `Weight onto the right leg.` |
| 86 | 4 | `Breathe out, and step left.` |
| 91 | 4, `data-blending` `true` | `Weight in the middle.` |
| 101 | 5 | `Your feet are now shoulder-width apart.` |
| 130 | 7 | `Breathe in as the arms rise.` |
| 148 | 8 | `Arms at shoulder height, elbows a little bent.` |
| 173 | 10 | `Breathe out as the arms sink.` |
| 201 | 12, `data-blending` `true` | empty |
| 219 | 13 | `Breathe in, arms rise.` |
| 223 | 13 | `Breathe out, arms sink.` |
| 250 | 14 | `Twice more, with fewer words from me.` |
| 256 | 15 | empty |
| 262 | 15 | `Breathe in.` |
| 266 | 15 | `Breathe out.` |
| 290 | 16 | `Well done. That is how the form begins.` |
| 295 | 16 | `Practise it again whenever you like.` |

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Lesson 1, no input | The table, `data-state` `playing` at each; at 300.75 still `playing`; one more step: `completed`, `301.00`, empty caption. Canvas pictures at 2, 101 and 148 s differ, 2 from 101 and 101 from 148, by at least 500 pixels (tolerance 24). Then the `Home` link: `Completed` at lesson 1 and `Study the movement`, `href` `#/movement/1`; stored `completed` has the key `1` only, and the stored seconds sum to 301 |
| b | normal | `/#/lesson/1`, real clock, tag `@real-time` | `h1` `Commencing form`; `data-state` `playing` and `data-time` reaches 0.5 with no press; no page error |
| c | edge | The same page | `Pause`, `Back`, `Next`, `Exit` and the camera controls; no `Timeline`, `Speed` or `More` |
| d | edge | Lesson 1 at 5 s, reload, one step | `data-time` `0.00`, `data-segment` `0`, `playing` |

Failure without WebGL is SHELL-1.3 case e.

### LESSON-12.1: The course of the lesson

Implemented by: T4, in `lesson-1.test.ts` (a to e) and `fit.test.ts` (f).

The data: `id` `lesson-1`, `title` `Commencing form`, `movement` is
`WUJI_QISHI`, 17 segments with 52 cues. The test writes the whole script of
[`design.md`](design.md#the-script) as a literal and compares `segments` with
`toEqual`. A cue is `{at, text, breath, speak}`: `breath` is `in` or `out`
where the table says so, else `none`; `speak` is false only for `This quiet
standing is called Wuji.`. The segments carry `time` and `duration` (explain,
hold); `from`, `to`, `speed: 0.5`, `repeat: 2` (demonstrate); `repeat: 2`
(practise).

The planned spans of `createSession(LESSON_1, STICK_PLUS_SKELETON)`, as
`kind segment.repetition start+duration` in seconds:

```text
explain 0.0 0+24          explain 1.0 24+30         hold 2.0 54+14
explain 3.0 68+14         demonstrate 4.0 82+8      blend 4.1 90+2.2
demonstrate 4.1 92.2+8    hold 5.0 100.2+10         explain 6.0 110.2+18
demonstrate 7.0 128.2+8   blend 7.1 136.2+1         demonstrate 7.1 137.2+8
hold 8.0 145.2+8          explain 9.0 153.2+18      demonstrate 10.0 171.2+8
blend 10.1 179.2+1        demonstrate 10.1 180.2+8  hold 11.0 188.2+12
blend 12.0 200.2+2.2      explain 12.0 202.4+10     practise 13.0 212.4+16
blend 13.1 228.4+2.2      practise 13.1 230.6+16    blend 14.0 246.6+2.2
explain 14.0 248.8+6      practise 15.0 254.8+16    blend 15.1 270.8+2.2
practise 15.1 273+16      hold 16.0 289+12
```

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `validateLesson(LESSON_1)` | `[]` |
| b | normal | The data | As described above |
| c | normal | The session's plan | The 29 spans, in order (1e-9); `totalDuration` 301, and so between 270 and 330 |
| d | normal | The demonstrate segments | Three, `[from, to]` `[2, 6]`, `[6, 10]`, `[10, 14]`, each speed 0.5, repeat 2 |
| e | normal | The practise segments | Two, indexes 13 and 15, repeat 2 each, so 4 rounds; 5 spoken cues in the first, 2 in the second |
| f | edge | `cuesThatDoNotFit(LESSON_1)` | `[]` |

### LESSON-12.2: The health note

Implemented by: T4, in `lesson-1.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `segments[0]` | `explain`; among its cues, each with `speak` true: at 4 `Keep your knees soft, never locked.`, at 8 `If anything hurts, stop and rest.`, at 12 `If you have a health condition, ask your care team first.` |
| b | normal | A session played; `advance` to 4, 8 and 12 s | `segment` 0 and that text as the cue at each |
| c | edge | `lesson-1.md`, read with `node:fs` | Every one of the 52 cue texts is in it, as written and on one line (the list of missing texts is `[]`) |

Case c needs the file T2 writes.

### LESSON-12.3: Breathing

Implemented by: T4, in `lesson-1.test.ts`. The arms start to rise at movement
time 6 and to lower at 10.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `segments[7]` and `segments[10]` | A spoken cue at 6 with `breath` `in`, `Breathe in as the arms rise.`; at 10 with `out`, `Breathe out as the arms sink.` |
| b | normal | `segments[13]` and `segments[15]` | Spoken cues at 6 (`in`) and 10 (`out`): `Breathe in, arms rise.`, `Breathe out, arms sink.`; `Breathe in.`, `Breathe out.` |
| c | normal | A session, one `advance` to each rise: 128.2, 137.2, 218.4, 236.6, 260.8, 279 s | The active cue has `breath` `in` and `speak` true; 0.01 s earlier it does not (it is another cue or none) |
| d | normal | The same for each lowering: 171.2, 180.2, 222.4, 240.6, 264.8, 283 s | The same with `out` |

### LESSON-12.4: The figure never jumps

Implemented by: T4, in `lesson-1.test.ts`, as one pass in one test with a
timeout of 120000 ms.

The pass: create a session, `play`, take a sample, then `advance(1)` and
sample until the state is not `playing`. A sample is `getPose()`. When it is
the same object as the last one, only count it: nothing moved. Otherwise run
forward kinematics once and keep the worst of each measure.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The pass | 301001 samples; `state` `completed`, `skipped` `[]` |
| b | normal | Every joint, consecutive samples | Largest move at most 0.002 m |
| c | normal | Every bone, joint and heel | Length errors at most 1e-6 m; lowest y at least -1e-6 |
| d | edge | Every angle, and the right ankle | Within the joint limits (1e-9); the ankle within 1e-6 m of (-0.20, 0.07, 0) throughout |

Case d keeps for this movement's blends what FIGURE-16.2 asked of them.

### SHELL-1.1: Addresses

Implemented by: T6, in `shell.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `goto` `/#/`, `/#/lesson/1`, `/#/movement/1`, each then reloaded | Home, lesson 1, the Movement screen, both times; the hash kept |
| b | normal | From Home press `Start lesson 1`; back; forward. Then `goto` `/#/movement/1`; back; forward | Each step shows the screen of its hash: lesson 1, Home, lesson 1, Movement, lesson 1, Movement |
| c | edge | `/` and `/?player` | Home (unchanged) |
| d | failure | `#/movement`, `#/movement/2`, `#/movement/abc`, `#/movement/1/more`, added to the SHELL-1.2 list | Home at `#/`, no page error |

The SHELL-1.2 history case goes from `#/movement/1` to `#/nope` and back.

### SHELL-1.3: To the lesson and back

Implemented by: T6, in `shell.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Press `Start lesson 1`; then `Home` | `#/lesson/1`, `h1` `Commencing form`, `playing`, `data-time` above 0, the figure drawn; then Home |
| b | normal | The same with `1. Commencing form` | The same |
| c | normal | `/#/movement/1`, press `Home` | Home at `#/` |
| d | edge | Controlled clock: lesson 1 for 20 steps, `Home`, `Start lesson 1`, one step. Separately: Movement, `Play`, scrub to 5, `Home`, back | Each starts afresh: `data-segment` `0` and `data-time` `0.00`; on the Movement screen `0.00` and the drawer closed |
| e | failure | No WebGL, at `/#/lesson/1` and `/#/movement/1` | The WebGL message, no canvas, no `Play` or `Pause`; `Home` leads to Home |
| f | edge | 20 openings of lesson 1 (the existing case) | One live context on it, none on Home |

### SHELL-9.4: Study the movement

Implemented by: T4 (a, in `path.test.ts`), T6 (b to f, in `home.spec.ts`).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `LESSON_PATH` | `movement` is `'/movement/1'` for lesson 1, then 23 `null`; `address` unchanged |
| b | normal | Fresh Home; then lesson 1, `Next` three times, `Home` | No link `Study the movement`, both times |
| c | normal | Lesson 1, `Next` 17 times (`completed`), `Home`, press `Study the movement` | In item 1 the link, `href` `#/movement/1`, after `1. Commencing form`; it opens the Movement screen, paused at `0.00` |
| d | normal | Seed `completed {"1": M}`; reload | One such link, before and after, at least 44 by 44 |
| e | edge | Seed `completed {"2": M}` | No such link: lesson 2 has no movement |
| f | edge | The existing SHELL-9.3 case of another tab completing lesson 1 | The link appears without a reload |
