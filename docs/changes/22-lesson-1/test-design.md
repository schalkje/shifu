# Test design: Lesson 1, Wuji to Qi Shi

Part of the [change folder for #22](design.md).

The cases the tests must cover, and what the code tasks and the test tasks
must agree on. T3 to T6 built the first version. In the second version T9
writes the lesson and its recordings, T10 the unit tests (Vitest, `node`) and
T11 the end-to-end tests (Playwright). The cases of the movement, the
fixtures, the routes and Home are those of the first version.

## Shared fixtures and conventions

### Names

| Where | What |
|---|---|
| `movements/wuji-qishi.ts` | `WUJI_QISHI`, name `Wuji to Qi Shi`; `WUJI_QISHI_PHASES` = `{start: 0, step: 2, stepped: 6, peak: 10, lowered: 14, end: 16}` |
| `movements/test-planted.ts` | `TEST_PLANTED`, name `Test planted`; `TEST_PLANTED_PHASES` = `{start: 0, peak: 6, lowered: 10, end: 12}`; all else as today's movement |
| `lessons/lesson-1.ts` | `LESSON_1: Lesson<StickPlusJointName>`, id `lesson-1`, title `Commencing form` |
| `lessons/shipped.ts` | `SHIPPED_LESSONS` holds `LESSON_1` and `SAMPLE_LESSON` (id `sample-wuji-qishi`); no test depends on their order |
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

### The lesson's data (T9)

- Five segments, one a round. Each is `{kind: 'demonstrate', from: 2, to: 14,
  speed, repeat: 1, cues, turns: [{from: 5, to: 12, angle}]}`.
- Each round has three cues, at movement time 2, 6 and 10, all with `speak`
  true. `breath` is `none`, `in` and `out`, round 1 too.
- The turn angle is **positive** (settled here: the design gives no sign; the
  sample lesson's turn is positive too).
- The texts are exactly those of [LESSON-12.1](#lesson-121-the-course-of-the-lesson),
  with these full stops and commas.

### The screens (T5)

- `/lesson/1` renders `SessionScreen` with `LESSON_1` and number 1; `/session`
  (development only) renders it with `SAMPLE_LESSON` and number 1, so what it
  completes is lesson 1, as today. Give each route's element its own `key`:
  otherwise a move between the two addresses in one page keeps the first
  lesson's session.
- The lesson page's heading is the lesson's title, `Commencing form`. The
  Movement screen's heading stays `Wuji to Qi Shi`. The canvas label is
  unchanged on both.
- The lesson page is that of
  [#59](../59-lesson-screen/test-design.md#the-screen-t4): progress bar,
  caption, the buttons with `More`, and the panel `#lesson-more`.
- Home: a completed lesson with a `movement` has a link with the accessible
  name `Study the movement`, `href` `#/movement/1`, inside its `li` and after
  the lesson's link in DOM order. It is at least 44 by 44, is not
  `.button-primary` and adds no `aria-hidden` element.

### Unit tests

- Files start with `// @vitest-environment node`; test names start with the
  scenario ID.
- Samples of the movement: "10 ms" is `sampleMovement(WUJI_QISHI, skeleton,
  0.01, keyframe times)`, 1601 samples; "1 ms" is the same at 0.001, 16001
  samples. Samples of the lesson are taken from a session (LESSON-12.4, 12.5).
- Loops over more than a few thousand samples collect the worst value or a
  list of violations and assert once. No `expect` per sample. Write a bound as
  `!(value <= bound)`, so that `NaN` is a violation.
- Tolerances: times and places 1e-6 unless given; planned spans 1e-9.
- The heel of a foot is the ankle's world position plus
  `quatRotate(ankle rotation, STICK_PLUS_SOLE.heel)`.
- "At t" is a new session, `play`, and one `advance(t * 1000)`.
- `lesson-1.test.ts` may not import from `voice/` (`layers.test.ts`), and may
  not name a variable `document` or `window`. The voice fit of `LESSON_1` is
  VOICE-5.1.

### Existing unit tests (T3, T4)

| File | Task | Change |
|---|---|---|
| `movements/wuji-qishi.test.ts` to `movements/test-planted.test.ts` | T3 | Moves with today's movement. Only names change: the import, `TEST_PLANTED`, `TEST_PLANTED_PHASES`, `Wuji to Qi Shi` to `Test planted` in the titles and in the name assertion. Every value and count stays (12 s, 1201 and 12001 samples, 15 channels, 60 segments) |
| `lessons/session.test.ts` | T3 | `WUJI_QISHI` to `TEST_PLANTED`; no value changes |
| `animation/blend.test.ts`, `animation/playback.test.ts`, `animation/transition.test.ts`, `render/view.test.ts` | T3 | The same; titles that name Wuji to Qi Shi say "the planted test movement" |
| `animation/unchanged.test.ts` | T3 | `MOVEMENTS = { WUJI_QISHI: TEST_PLANTED, TEST_WAVE }`. The key stays, since `recorded-poses.json` uses it and is not written again |
| `voice/fit.test.ts` | T4 | The `lesson()` helper spreads `TEST_PLANTED`. No expected value changes |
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

### End-to-end tests

- The movement player is at `/#/movement/1`: `openApp` and `openOnClock` in
  `helpers.ts` go there, and its duration is 16 s.
- The sample session stays at `/#/session` on the development server, which
  is what the suite runs against. Its tests keep their values.
- Lesson 1's own cases are in `e2e/lesson-1.spec.ts`. It writes cue texts as
  literals. "Lesson 1 at t s": on the controlled clock, one step of 250 ms
  after load draws the first frame (time 0.00); every later step adds 0.25 s,
  so `4t` steps give `data-time` t.
- A move between two hash addresses keeps the page, so a test that needs the
  Movement screen again uses `goto` or `goBack`, not a link that Home does not
  have.
- `test` and `expect` come from `./fixtures`, which makes real audio silent.
- "Rotation" is the value of `#lesson-more input[type="range"]`, readable with
  the panel closed; a number allows `circularDistance <= 1`.

### Existing end-to-end tests (T6, first version)

| File | Change |
|---|---|
| `helpers.ts` | `openApp`, `openOnClock` and the header comment: `/#/movement/1` |
| `bar.spec.ts` | SHELL-5.1 readout `0.0 / 12.0 s` to `0.0 / 16.0 s`; "Escape with the drawer closed" hash to `#/movement/1`; SHELL-6.1 end of the movement: scrub 11.5 to 15.5, loop while below 12 to below 16, `12.00` to `16.00`. SHELL-8.1 "Tab and Enter open the lesson" opens `#/lesson/1`; per theme, on a fresh load of `/#/movement/1` Tab goes `Home`, `Play`, `Restart`, `More` |
| `camera.spec.ts` | FIGURE-10.1 "Rotation slider circles the camera" and FIGURE-10.2 "wider from the front and rear": `pauseAt(page, 0)` to `pauseAt(page, 6)`, because at 0 the figure stands 0.15 m beside the camera's target. Comment "12 s" to "16 s" |
| `density.spec.ts` | FIGURE-12.1 shank width: `pauseAt(page, 0)` to `pauseAt(page, 6)`, where the legs are apart and upright |
| `playback.spec.ts` | No literal changes: it reads the end from the slider and the peak from `WUJI_QISHI_PHASES` (now 10) |
| `stickplus.spec.ts` | `goto('/#/lesson/1')` to `/#/movement/1`; the peak is 10 through the import; time 0 stays |
| `viewpoint.spec.ts` | "the Lesson screen" is "the Movement screen". "Opens mirrored again after Rear and Home": `goBack()` in place of pressing `Start lesson 1`. FIGURE-17.1's two loops over screens include lesson 1 at `/#/lesson/1`. Comment "12 s" to "16 s". FIGURE-17.2 stays at 6 s, where the figure is symmetric |
| `shell.spec.ts` | See SHELL-1.1 and 1.3. `expectLesson` splits into lesson 1 and Movement (`h1` `Wuji to Qi Shi`, one canvas, `Play`, `More`). The SHELL-4 tests of "the lesson" are of the Movement screen and keep their values |
| `theme.spec.ts` | SHELL-2.1 screens: Home; lesson 1 `/#/lesson/1`, `Commencing form`; Movement `/#/movement/1`, `Wuji to Qi Shi`. SHELL-7.1 `visitAll`: Home, `Start lesson 1` (`Commencing form`), `goto` `/#/movement/1` (`Wuji to Qi Shi`, open the drawer), `goto` `/#/session` |
| `home.spec.ts` | The lesson helpers (`openLesson`, `playLesson`, `drawLesson`) open `/#/movement/1`. PROGRESS-1.1 "waiting at the end" and PROGRESS-2.2 "played to its end": 50 steps to 66, `12.00` to `16.00`, stored `M: 12` to `M: 16`. PROGRESS-4.2 "unreadable value": `goto('/#/movement/1')` in place of pressing `Start lesson 1`. SHELL-9.1 "the path fits" (lesson 1 completed): 2 links to 3. Cases of SHELL-9.4 |

SHELL-5.1 "the figure stays visible beside the open drawer" still opens at 0,
with the figure off the centre. If it fails, report it; do not lower it.

### End-to-end changes of the second version (T11)

The lesson page is now #59's, lesson 1 is recorded and has five segments.

| Where | Change |
|---|---|
| `playwright.config.ts` | `const APP_SHELL = /(shell\|theme\|bar\|voice\|lesson-screen\|lesson-1)\.spec\.ts/;` and its comment names lesson 1. So `webkit` and `webkit-real-time` run `lesson-1.spec.ts` |
| `lesson-1.spec.ts` | The `beforeEach` that removes speech goes (the voice is recorded). Cases as [LESSON-9.1](#lesson-91-the-lesson-plays-on-load) and [Evidence](#evidence-t11) |
| `fake-audio.ts` (new) | `installFake`, its types and the clip-name map move here from `voice.spec.ts`, unchanged; both specs import them |
| `shell.spec.ts` `expectLesson` | `More` has count 1, not 0 |
| `shell.spec.ts` SHELL-4.1 "lesson 1 fits" | The camera controls are behind More. Reach `Home`, `Pause`, `Back`, `Next`, `Exit`, `More`; then `openDrawer` and reach `Rotation`, `Follow me`, `Front`, `Side`, `Rear`, `Mirror`; no scroll before and after |
| `voice.spec.ts` VOICE-1.1 r | Lesson 1 now speaks when it opens. Leaving `cancel` out: after the press on `Start lesson 1` the log is one `unlock`, first, then only `speak Welcome. This is how the form begins. Watch it once.` (once or more); after `Home` it is empty. One element, as before. The session-page half is unchanged |
| `home.spec.ts` SHELL-9.4 "completing lesson 1" | `pressNext(page, 17)` to `pressNext(page, 5)` |

Run the whole suite afterwards: these rows come from reading the files, not
from a run.

### Evidence (T11)

With `SHIFU_EVIDENCE=1`, in `lesson-1.spec.ts`, to
`docs/changes/22-lesson-1/evidence/`, in Chromium only (`test.skip` for
another `browserName`):

- The Movement screen's canvas, Front, at 0, 4.25, 10, 14 and 16 s as
  `movement-1-wuji.png`, `movement-2-step.png`, `movement-3-rise.png`,
  `movement-4-lower.png`, `movement-5-finish.png` (unchanged).
- Full pages of Home as `home-before.png` (fresh) and `home-after.png` (lesson
  1 completed with `Next` 5 times).
- Full pages of lesson 1 at 14 s (56 steps after the first frame; caption
  `Keep your knees soft, and stop if anything hurts.`) as `lesson-390x844.png`,
  `lesson-844x390.png`, `lesson-1440x900.png`.

Run only that file with the variable set, so that the pictures of earlier
changes are not rewritten.

### Checked in Evidence, not by a test: the build has no `#/session`

The end-to-end suite runs against the development server, so it cannot test
this. After `npm --prefix app run build`, the Evidence stage searches the files
in `app/dist`. None holds `Raising and lowering the arms`, `sample-wuji-qishi`
or `Test planted`. As a check of the search itself, they do hold
`Keep your knees soft, and stop if anything hurts.`. The sample's cue texts,
such as `Raise and lower the arms.`, are expected there: the app imports
`recordings.json`, which lists them (decision 11).

### Trial break

- First version (T4): the left foot's landing in `wuji-qishi.ts` from x = 0.20
  to 0.22. FIGURE-8.2 case c fails (0.42 m against 0.40 m).
- Second version (T10): in `lesson-1.ts`, put
  `{kind: 'hold', time: 14, duration: 1, cues: []}` between rounds 1 and 2.
  LESSON-12.5 case a must fail with a list of still windows, and LESSON-12.1
  cases b and c. Revert it and report the failures.

### Which case catches what

| Fault | Fails |
|---|---|
| A round at the wrong speed | LESSON-12.1 b, c |
| A turn missing, or with the wrong angle or sign | LESSON-12.1 b, e; in round 1 also LESSON-9.1 a |
| A repeated sentence | LESSON-12.1 b, d |
| A hold between rounds | LESSON-12.5 a; LESSON-12.1 b, c |
| A breath mark missing or swapped | LESSON-12.1 b, 12.3 |
| Lesson 1 left out of `shipped.ts` | VOICE-5.2 d, e |
| A cue not recorded, or recorded from other words | VOICE-5.2 b to d; LESSON-9.1 a |
| A recording too long for its time | VOICE-5.1 a |
| A cue with no row in `lesson-1.md` | LESSON-12.1 f |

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

Implemented by: T11, in `lesson-1.spec.ts`. The sample session's cases in
`lesson.spec.ts` stay.

Case a is the only whole-lesson run (once per browser). It installs the fake
Audio of `voice.spec.ts`, then presses nothing until the lesson has ended: 420
steps of 250 ms after the first frame, `test.setTimeout(180_000)`. It reads
the page only at these times. "Label" is `.progress-label`. Rotation is read
where given.

| t (s) | `data-segment` | Caption | Label | `data-blending` | Rotation |
|---|---|---|---|---|---|
| 2 | 0 | `Welcome. This is how the form begins. Watch it once.` | `Round 1 of 5` | `false` | 0 |
| 10 | 0 | `Keep your knees soft, and stop if anything hurts.` | `Round 1 of 5` | `false` | |
| 14 | 0 | `Keep your knees soft, and stop if anything hurts.` | `Round 1 of 5` | `false` | 45 |
| 18 | 0 | `If you have a health condition, ask your care team first.` | `Round 1 of 5` | `false` | |
| 22 | 0 | `If you have a health condition, ask your care team first.` | `Round 1 of 5` | `false` | |
| 25 | 1 | empty | `Round 2 of 5` | `true` | 0 |
| 28 | 1 | `Now move with the figure. Shift your weight to the right, and step out with the left foot.` | `Round 2 of 5` | `false` | |
| 36 | 1 | `Breathe in, and let your arms float up to shoulder height.` | `Round 2 of 5` | `false` | |
| 44 | 1 | `Breathe out, let your arms sink, and softly bend your knees.` | `Round 2 of 5` | `false` | |
| 54 | 2 | `Again. Weight on the right leg, and the left foot steps to shoulder width.` | `Round 3 of 5` | `false` | |
| 62 | 2 | `Breathe in as your arms rise, with your shoulders relaxed.` | `Round 3 of 5` | `false` | |
| 70 | 2 | `Breathe out as your palms press down, with your back upright.` | `Round 3 of 5` | `false` | |
| 80 | 3 | `A little faster. Step left.` | `Round 4 of 5` | `false` | |
| 84 | 3 | `Breathe in, arms float up.` | `Round 4 of 5` | `false` | |
| 88 | 3 | `Breathe out, and sink down.` | `Round 4 of 5` | `false` | |
| 94 | 4 | `Once more.` | `Round 5 of 5` | `false` | |
| 98 | 4 | `Breathe in.` | `Round 5 of 5` | `false` | |
| 102 | 4 | `Breathe out. Well done.` | `Round 5 of 5` | `false` | |

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Lesson 1, no input | The table, `data-state` `playing` at each. Canvas pictures at 2, 18 and 22 s: 2 from 18 and 18 from 22 differ by at least 500 pixels (tolerance 24). At 104.75 still `playing`; one more step: `completed`, `104.80`, empty caption, label `Completed`. The fake's `speak` calls are exactly the 15 texts of LESSON-12.1 in that order, voice `bf_emma`, each with `at` within 0.25 of 0, 8, 16, 26.2, 34.2, 42.2, 52.4, 60.4, 68.4, 78.6, 82.6, 86.6, 92.8, 96.8, 100.8. The clips asked for with `fetch` are those 15 texts in `bf_emma`, no other. Then the `Home` link: `Completed` at lesson 1 and `Study the movement`, `href` `#/movement/1`; stored `completed` has the key `1` only; the stored seconds sum to 105 (420 frames of 250 ms; the last counts whole). No page error |
| b | normal | `/#/lesson/1`, real clock, tag `@real-time` (unchanged) | `h1` `Commencing form`; `data-state` `playing` and `data-time` reaches 0.5 with no press; no page error |
| c | edge | Lesson 1 on the controlled clock | The buttons of `.controls` are `Pause`, `Back`, `Next`, `Exit`, `Mute`, `More`. One progressbar named `Lesson progress` with 5 `.progress-part`; label `Round 1 of 5`. Panel closed, no `Rotation` by role. After `openDrawer`: `Voice`, `Rotation`, `Follow me`, `Front`, `Side`, `Rear`, `Mirror` visible. No `Timeline`, no `Speed` |
| d | edge | Lesson 1 at 5 s, reload, one step (unchanged) | `data-time` `0.00`, `data-segment` `0`, `playing` |

Failure without WebGL is SHELL-1.3 case e.

### LESSON-9.4: The captions fit

Added after the review (T12), in `lesson-1.spec.ts`, Chromium and WebKit.

- a. At 320 × 460, 320 × 568, 360 × 800, 390 × 844, 844 × 390 and 1440 × 900, each of the
  15 cues is put in the caption: its text starts at or below the progress bar and
  ends at or above the buttons.

### LESSON-12.1: The course of the lesson

Implemented by: T10, in `lesson-1.test.ts`.

The test writes this script as literals, not imported from the app. Cue times
are movement seconds. Every cue has `speak` true.

| Round (segment) | Speed | Turn angle | At | Breath | Text |
|---|---|---|---|---|---|
| 1 (0) | 0.5 | 45 | 2 | `none` | `Welcome. This is how the form begins. Watch it once.` |
| | | | 6 | `in` | `Keep your knees soft, and stop if anything hurts.` |
| | | | 10 | `out` | `If you have a health condition, ask your care team first.` |
| 2 (1) | 0.5 | 35 | 2 | `none` | `Now move with the figure. Shift your weight to the right, and step out with the left foot.` |
| | | | 6 | `in` | `Breathe in, and let your arms float up to shoulder height.` |
| | | | 10 | `out` | `Breathe out, let your arms sink, and softly bend your knees.` |
| 3 (2) | 0.5 | 35 | 2 | `none` | `Again. Weight on the right leg, and the left foot steps to shoulder width.` |
| | | | 6 | `in` | `Breathe in as your arms rise, with your shoulders relaxed.` |
| | | | 10 | `out` | `Breathe out as your palms press down, with your back upright.` |
| 4 (3) | 1 | 20 | 2 | `none` | `A little faster. Step left.` |
| | | | 6 | `in` | `Breathe in, arms float up.` |
| | | | 10 | `out` | `Breathe out, and sink down.` |
| 5 (4) | 1 | 20 | 2 | `none` | `Once more.` |
| | | | 6 | `in` | `Breathe in.` |
| | | | 10 | `out` | `Breathe out. Well done.` |

The planned spans of `createSession(LESSON_1, STICK_PLUS_SKELETON)`, as
`kind segment.repetition start+duration` in seconds:

```text
demonstrate 0.0 0+24       blend 1.0 24+2.2
demonstrate 1.0 26.2+24    blend 2.0 50.2+2.2
demonstrate 2.0 52.4+24    blend 3.0 76.4+2.2
demonstrate 3.0 78.6+12    blend 4.0 90.6+2.2
demonstrate 4.0 92.8+12
```

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `validateLesson(LESSON_1)` | `[]` |
| b | normal | The data | `id` `lesson-1`, `title` `Commencing form`, `movement` is `WUJI_QISHI`; `segments` `toEqual` the five `{kind: 'demonstrate', from: 2, to: 14, speed, repeat: 1, cues: [{at, text, breath, speak: true}], turns: [{from: 5, to: 12, angle}]}` of the table |
| c | normal | The session's plan | The 9 spans, in order (1e-9); `totalDuration` 104.8 (1e-9), so between 90 and 120 |
| d | edge | The texts of all cues | 15 of them, and a set of them has size 15 |
| e | edge | "At t", `getTurn()` at `from - 0.01`, `from`, `to - 0.01`, `to`, for `[from, to)` = [6, 20), [32.2, 46.2), [58.4, 72.4), [81.6, 88.6), [95.8, 102.8) | 0, angle, angle, 0, with angle 45, 35, 35, 20, 20 |
| f | edge | `lesson-1.md`, read with `node:fs` (AC8) | Each of the 15 texts is a whole cell of some table row: a line that starts with `\|`, split at `\|`, each part trimmed. The list of texts without such a row is `[]`. Needs T8 |

### LESSON-12.2: The health note

Implemented by: T10, in `lesson-1.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `segments[0].cues` | Contains `{at: 6, text: 'Keep your knees soft, and stop if anything hurts.', breath: 'in', speak: true}` and `{at: 10, text: 'If you have a health condition, ask your care team first.', breath: 'out', speak: true}` |
| b | normal | At 8 s and at 16 s | `segment` 0, and the active cue's text is the first, then the second of case a |

### LESSON-12.3: Breathing

Implemented by: T10, in `lesson-1.test.ts`. The arms start to rise at movement
time 6 and to lower at 10.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Each of `segments[1]` to `segments[4]` | A spoken cue at 6 with `breath` `in` and one at 10 with `out`, with the texts of LESSON-12.1 |
| b | normal | At 34.2, 60.4, 82.6 and 96.8 s | The active cue has `breath` `in` and `speak` true; at 0.01 s earlier `breath` is not `in` |
| c | normal | At 42.2, 68.4, 86.6 and 100.8 s | The same with `out` |

### LESSON-12.4: The figure never jumps

Implemented by: T10, in `lesson-1.test.ts`, as one pass in one test with a
timeout of 120000 ms (it takes a few seconds).

The pass: create a session, `play`, take a sample, then `advance(1)` and
sample while the state is `playing`, with a guard of 200000 samples. A sample
is `getPose()`. When it is the same object as the last one, only count it:
nothing moved. Otherwise run forward kinematics once and keep the worst of
each measure.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The pass | 104801 samples; `state` `completed`, `skipped` `[]` |
| b | normal | Every joint, consecutive samples | Largest move at most 0.002 m |
| c | normal | Every bone, joint and heel | Length errors at most 1e-6 m; lowest y at least -1e-6 |
| d | edge | Every angle, and the right ankle | Within the joint limits (1e-9); the ankle within 1e-6 m of (-0.20, 0.07, 0) throughout |

Case d keeps for this movement's blends what FIGURE-16.2 asked of them.

### LESSON-12.5: The figure never stands still

Implemented by: T10, in `lesson-1.test.ts`, as its own pass.

The pass: create a session, `play`, keep the world position of every joint
(`forwardKinematics`, 22 joints), then `advance(10)` and keep them again while
the state is `playing`, with a guard of 20000 samples. For each joint, a
step's move is the distance between two consecutive samples. A window is 20
consecutive steps (0.2 s), one starting at every step. A joint's move in a
window is the sum of its 20 step moves (its path), and the window's move is
the largest over the joints. Blends are in the pass.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Every window | The list of the start times (s) of windows whose move is not `>= 0.0003` m is `[]`. Assert it first, so a still stretch is reported as such |
| b | edge | The pass | 10481 samples, 10461 windows; `state` `completed` |

Measured on 2026-12-28, the smallest window moves 0.399 mm, at 26.18 and
52.38 s, so the bound has room.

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

Added in Build, after T11 found the fault: `SHELL-1.3: Home leaves a playing
lesson at once`. Press Home while lesson 1 plays, on the real clock; after a few
microtasks, with no timer or frame in between, `.lesson` is gone. It fails when
the router changes screens in a React transition.

### SHELL-9.4: Study the movement

Implemented by: T4 (a, in `path.test.ts`), T6 (b to f, in `home.spec.ts`);
T11 changes c.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `LESSON_PATH` | `movement` is `'/movement/1'` for lesson 1, then 23 `null`; `address` unchanged |
| b | normal | Fresh Home; then lesson 1, `Next` three times, `Home` | No link `Study the movement`, both times |
| c | normal | Lesson 1, `Next` 5 times (`completed`), `Home`, press `Study the movement` | In item 1 the link, `href` `#/movement/1`, after `1. Commencing form`; it opens the Movement screen, paused at `0.00` |
| d | normal | Seed `completed {"1": M}`; reload | One such link, before and after, at least 44 by 44 |
| e | edge | Seed `completed {"2": M}` | No such link: lesson 2 has no movement |
| f | edge | The existing SHELL-9.3 case of another tab completing lesson 1 | The link appears without a reload |

### VOICE-5.1: The shipped lessons

Implemented by: T10. The case in `voice/fit.test.ts` already runs over
`SHIPPED_LESSONS`; the file needs no change.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `it.each(SHIPPED_LESSONS)`: `sample-wuji-qishi` and `lesson-1` | `cuesThatDoNotFit(...)` is `[]` for both. For lesson 1 the longest recording over the three voices is at most 8 s for each cue of rounds 1 to 3, and 4 s for rounds 4 and 5 |

### VOICE-5.2: Every spoken cue is recorded

Implemented by: T10, in `voice/recordings.test.ts`, with the recordings of T9.
Cases a to d read `SHIPPED_LESSONS`; no literal list in the file changes (the
three voice ids are its only literals).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a to d | normal | The existing cases, over both lessons | Pass: 23 distinct spoken texts (8 of the sample, 15 of lesson 1), each with an MP3 in each of the 3 voices, 69 files; `recordings.json` and `public/voice/` hold nothing else |
| e | edge | New: the ids of `SHIPPED_LESSONS`, sorted | `['lesson-1', 'sample-wuji-qishi']` |
