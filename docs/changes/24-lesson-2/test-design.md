# Test design: Lesson 2, Part the Wild Horse's Mane

Part of the [change folder for #24](design.md).

The cases the tests must cover, and what the movement (T3), its tests (T4), the
lesson (T5) and the lesson's tests (T7, T8) must agree on.

## Shared fixtures and conventions

### Names

| Where | What |
|---|---|
| `movements/part-mane.ts` | `PART_MANE: Movement<StickPlusJointName>`, name `Part the Wild Horse's Mane`, duration 26, with `steps` for `leftAnkle` and `rightAnkle`, no `constraints` |
| same | `PART_MANE_PHASES` = `{start: 0, first: 1, second: 9, third: 17, still: 25, end: 26, hold: 1.5, step: 3, part: 4.5, settle: 7} as const`. `first`, `second`, `third` are the starts of the bow steps; `hold`, `step`, `part`, `settle` are offsets from such a start |
| `lessons/lesson-2.ts` | `LESSON_2: Lesson<StickPlusJointName>`, id `lesson-2`, title `Part the wild horse's mane` (the path name), movement `PART_MANE` |
| `lessons/shipped.ts` | `SHIPPED_LESSONS` also holds `LESSON_2`; no test depends on the order |
| `lessons/path.ts` | lesson 2: `address: '/lesson/2'`, `movement: '/movement/2'` |
| `ui/MovementScreen.tsx` | a required prop `movement`; `App.tsx` gives each route its own `key` |
| `ui/App.tsx` | `/lesson/2`: `SessionScreen` with `key="lesson-2"`, `LESSON_2`, number 2. `/movement/2`: `PART_MANE` |

All apostrophes are ASCII `'`. The canvas label is `Stick+ figure performing `
and the movement's name (decision 7 of [`design.md`](design.md)).

### The feet (T3, T4)

`s` is the step length: T3 chooses one value in [0.6, 0.7] m. The test reads it
as the left ankle's z at 9 s. An ankle's place is `(x, 0.07, z)`; heading is
in degrees, positive towards +x. "Turns on its heel" means the heel point stays,
so a foot turned 45 degrees has its ankle at x 0.0495 further out and z 0.0495
further on.

| Time (s) | Left ankle x, z; heading | Right ankle x, z; heading |
|---|---|---|
| 0 and 1 | 0.2, 0; 0 | -0.2, 0; 0 |
| 2.5 | 0.2, 0; 0 | -0.249497, -0.020503; -45 |
| 9 (bow 1) | 0.05, s; 0 | -0.249497, -0.020503; -45 |
| 10.5 | 0.099497, s - 0.020503; 45 | -0.249497, -0.020503; -45 |
| 17 (bow 2) | 0.099497, s - 0.020503; 45 | -0.2, 2s; 0 |
| 18.5 | 0.099497, s - 0.020503; 45 | -0.249497, 2s - 0.020503; -45 |
| 25 and 26 (bow 3) | 0.05, 3s; 0 | -0.249497, 2s - 0.020503; -45 |

- Places are exact within 1e-4 m, headings within 0.01 degrees.
- The first turn (right foot) and the later ones are done by `t + 1.5`, `t`
  being the start of the bow step.
- The stepping foot of bow 1, 2, 3 is left, right, left. It lands on its heel
  at `t + 4.5` with its toe up, and is flat by `t + 7`.
- The feet are 0.25 m apart between the heels, so 0.30 m between the ankles.
- Where the drawn-in foot touches, the lift heights and the landing pitch are
  free within the cases.

### Measures

- "At t" is `evaluate(PART_MANE, STICK_PLUS_SKELETON, t)` with forward
  kinematics. The heel is the ankle plus its rotation of
  `STICK_PLUS_SOLE.heel`, as in `test-steps.test.ts`; the toe is the toe joint.
- "Lifted": the lower of a foot's heel and toe is above y = 1e-6.
- A hand's point `P` is the middle of the wrist and the hand tip.
- A palm's direction is `skeleton.directions.leftPalm` or `rightPalm`: the axis
  turned by the wrist's world rotation. "Down": y <= -0.7. "Up": y >= 0.7.
  "Inwards": x <= -0.7 for the left palm, x >= 0.7 for the right.
- "Forward of" and "outward of" a joint use the horizontal, normalised local +z
  and (left +x, right -x) of the pelvis or chest named.
- "Front" is the stepping side of the bow step, "back" the other.
- Knee flexion is `kneeFlexionDeg`.

### Unit tests

- `// @vitest-environment node`; test names start with the scenario ID.
- Samples: `sampleMovement(PART_MANE, ...)` at 0.01 (2601 samples) and 0.001
  (26001). Freeze the movement with `deepFreeze`.
- Loops over many samples collect violations and assert once. Write a bound as
  `!(value <= bound)` so that `NaN` fails.
- `lesson-2.test.ts` does not import from `voice/`, and names no variable
  `document` or `window`.

### The lesson's data (T5)

Six segments, each `{kind: 'demonstrate', from, to, speed, repeat: 1, cues}`,
with `turns` of one turn where the angle is not 0, and **no `turns` key** where
it is 0. The design gives no turn times; they are settled here.

| Segment | from, to | speed | turns |
|---|---|---|---|
| 0 | 1, 9 | 0.5 | `[{from: 2, to: 8, angle: 35}]` |
| 1 | 1, 9 | 0.5 | none |
| 2 | 9, 17 | 0.5 | `[{from: 10, to: 16, angle: -35}]` |
| 3 | 9, 17 | 0.5 | none |
| 4 | 1, 25 | 1 | `[{from: 2, to: 24, angle: 20}]` |
| 5 | 1, 25 | 1 | `[{from: 2, to: 24, angle: -20}]` |

The cues are the 24 rows of [the script](design.md#the-script), with their
texts, `at` and breath (`-` is `none`), and `speak: true`.

`lesson-2.md` has two tables, as `lesson-1.md`: the phases, with the first cells
`Sit back`, `Hold the ball`, `Step`, `Part`, `Settle`; and the cues,
`| Round | At | Text | Breath | Follows |`, one row a cue. No `Follows` or
reference cell is empty.

### The session's length

Worked out by hand from `transition.ts`, and confirmed by LESSON-13.1 c with the
step of 0.61 m. A way of `n` steps lasts `1.6 n + 0.6` s. Stepping back happens four
times: 2, 2, 4 and 6 steps. A longer `s` can make the
last one 7 steps (11.8 s).

```text
demonstrate 0.0 0+16          blend 1.0 16+3.8
demonstrate 1.0 19.8+16       demonstrate 2.0 35.8+16
blend 3.0 51.8+3.8            demonstrate 3.0 55.6+16
blend 4.0 71.6+7.0            demonstrate 4.0 78.6+24
blend 5.0 102.6+10.2          demonstrate 5.0 112.8+24
```

Total 136.8 s: 112 s of rounds and 24.8 s of stepping back (18 %). There is no
blend into segment 2, which starts where segment 1 ends. If a run gives other
blend durations and the quarter bound holds, T7 writes the run's values and
says so. If the bound fails, round 6 goes (design.md, Risks).

### Present cases that change

| File, test | Task | Change |
|---|---|---|
| `lessons/path.test.ts`, `SHELL-9.1 a` | T7 | Addresses `'/lesson/1'`, `'/lesson/2'`, 22 `null`; title "the first two with an address" |
| same, `SHELL-9.4 a` | T7 | Movements `'/movement/1'`, `'/movement/2'`, 22 `null`; title to match |
| `voice/recordings.test.ts`, `VOICE-5.2 e` | T7 | `['lesson-1', 'lesson-2', 'sample-wuji-qishi']`. Cases a to d pass once T6 has recorded |
| `e2e/shell.spec.ts`, `SHELL-1.2: the unknown address ...` | T8 | `#/lesson/2` to `#/lesson/3`, `#/movement/2` to `#/movement/3` |
| `e2e/home.spec.ts`, `SHELL-9.1: only lesson 1 is a link ...` | T8 | Two list links (`#/lesson/1`, `#/lesson/2`), `Coming soon` 22 times, in items 3 to 24, 3 links on the page |
| same, `SHELL-9.1: at <size> the path fits ...` | T8 | 3 links to 4 |
| same, `SHELL-9.1: a completed lesson without content ...` | T8 | Seed `"3"`, item `nth(2)` |
| same, `SHELL-9.2: with every open lesson completed ...` | T8 | Seed `"1"` and `"2"` |
| same, `SHELL-9.2: a completed lesson without content leaves ...` | T8 | Seed `"3"` |
| same, `SHELL-9.3, SHELL-9.4: an open Home follows ... another tab` | T8 | `Practise lesson 1 again` to `Start lesson 2` |
| same, `expectProgressInMemory` (both `PROGRESS-4.2` storage cases) | T8 | `Practise lesson 1 again` to `Start lesson 2` |
| same, `SHELL-9.4: a completed lesson without a movement ...` | T8 | Seed `"3"`, item `nth(2)` |

`LESSON-9.4` captions (`lesson-screen.spec.ts`) and `VOICE-5.1 a` take lesson 2
by themselves and need no edit. Run the whole suite: these rows come from
reading the files.

### Trial breaks

- T4: in `part-mane.ts`, land the right foot of bow 2 at x = -0.02, not -0.2.
  FIGURE-21.1 c and FIGURE-21.3 b must fail (0.12 m sideways). Revert.
- T7: in `lesson-2.ts`, move the cue of segment 0 from 5.5 to 5. LESSON-13.1 b
  must fail. Revert.

## Cases

### FIGURE-21.1: The walk

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `PART_MANE` at 0 against `WUJI_QISHI` at 16 | Name, duration 26, `PART_MANE_PHASES` as in Names. All 22 joint positions and both palm directions equal within 1e-6 |
| b | edge | 10 ms samples from 0 to 1 and from 25 to 26 | Every joint equals its place at 0, respectively 25 (1e-9) |
| c | normal | The table "The feet" | Each given place and heading; `s` in [0.6, 0.7]; the landings at z = s, 2s, 3s (1e-4) |
| d | normal | 10 ms samples in [1, 9], [9, 17], [17, 25] | Only the left, only the right, only the left foot is ever lifted; in each window that foot is lifted at `t + 3.75` with heel and toe above 0.02 |
| e | normal | At `t + 4.5` for t = 1, 9, 17 | Stepping heel at y = 0 (1e-6), at x, z = landing x, landing z - 0.07 (1e-4); its toe y >= 0.05 |
| f | normal | Pelvis z at 26 minus at 0 | In [1.5, 2.5] m |

### FIGURE-21.2: Holding the ball

Implemented by: T4. Sampled at `t + 3` = 4, 12, 20; standing side right, left,
right.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The free foot | Toe y = 0 (1e-6), heel y >= 0.02; its ankle within 0.30 m (horizontal) of the standing ankle, and their z within 0.15 m |
| b | normal | The hand on the standing side | `P.y - chest.y` in [-0.12, 0.10]; palm down |
| c | normal | The other hand | `P.y - pelvis.y` in [-0.05, 0.22]; palm up |
| d | edge | Both hands | Upper `P` at least 0.20 m above the lower; horizontal distance between them at most 0.20 m; each at least 0.15 m forward of the chest |

### FIGURE-21.3: The bow stance

Implemented by: T4. Sampled at the end of each bow step, 9, 17, 25 (front
left, right, left).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The front knee | Flexion >= 30 degrees; horizontal distance to the front foot's heel-toe line <= 0.08 m; knee z - ankle z in [-0.05, 0.20] |
| b | normal | The feet | Front heading 0, back foot turned out 45 (-45 right, +45 left), so within 30 to 60; ankle x distance in [0.15, 0.35] (it is 0.2995) |
| c | edge | Both feet | Heels and toes at y = 0 (1e-6); also at 8, 16, 24 (flat by `t + 7`) |
| d | normal | The front hand | `P.y` in [chest.y - 0.03, front shoulder.y + 0.03]; `P.z - shoulder.z` >= 0.25; palm up or inwards |
| e | normal | The back-side hand | Horizontal distance from its hip <= 0.30 m; outward of the pelvis >= 0.15 m; `P.y - hip.y` in [-0.15, 0.15]; forward of the hip in [-0.10, 0.25]; palm down |
| f | edge | Weight and posture | `(pelvis.z - back ankle z) / (front ankle z - back ankle z)` in [0.50, 0.75]; the face direction, seen from above, within 30 degrees of +z |
| g | edge | Mirror: at 17 and 25 against 9 | Shoulder, elbow and wrist angles of 25 equal those of 9; at 17 each side equals the other side of 9 with x equal and y, z negated (1e-6 degrees) |

### FIGURE-21.4: The figure's guarantees

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Every span of `resolveSteps` with contact not `air`, 10 ms samples | The heel (contact `heel` or `flat`) and toe (`ball` or `flat`) stay within 1 mm of their place at the span's start |
| b | normal | 10 ms samples | 21 bones within 1e-6 m of rest; every solved angle within its limit (1e-9); no joint or heel below y = -1e-6 |
| c | edge | The same, unclamped keyed channels, every 1 ms | Within the limits, and no channel beyond its two neighbouring keys (no overshoot), as `boundViolations` in `wuji-qishi.test.ts` |
| d | normal | 10 ms samples where a foot is lifted | The other foot's heel and toe at y = 0 (1e-6), and the pelvis within 0.10 m, seen from above, of its heel-toe line |
| e | edge | 10 ms samples | Each knee's flexion at least 5 degrees |
| f | edge | Every keyframe and foot key time inside (0, 26), 1e-6 s either side | Each joint and heel moves < 1e-5 m; velocity changes by < 1 % of the peak joint speed, which is in (0.1, 2] m/s |
| g | normal | 1 ms samples | 26001; no joint moves more than 0.002 m between two |
| h | edge | 10 ms samples | The line pelvis to neck is at most 10 degrees from vertical |

### LESSON-13.1: The course of the lesson

Implemented by: T7, in `lesson-2.test.ts`, with the script as literals.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `validateLesson(LESSON_2)` | `[]` |
| b | normal | The data | `id`, `title` (also equal to `LESSON_PATH[1].name`), movement `PART_MANE`; `segments` `toEqual` "The lesson's data" with the script's cues |
| c | normal | `createSession(LESSON_2, ...)` | The spans and total of "The session's length" (1e-9) |
| d | edge | The same | Sum of blend spans <= 0.25 x `totalDuration` |
| e | normal | `getTurn()` at lesson time `start + (at - from) / speed`, 0.01 s before and at each turn's `from` and `to`, `start` from the session's spans | 0, angle, angle, 0 for segments 0, 2, 4, 5 |
| f | edge | All cue texts | 24, all different; exactly one matches `/hurts/`: `The hands part as the weight moves forward. Stop if anything hurts.` |
| g | edge | `lesson-2.md` | The rows of the cue table are the 24 cues in order: round, time, text, breath or `-`; each of the five phase names starts a row; no `Follows` cell of either is empty |
| h | normal | One pass of the whole lesson, `advance(1)` until not `playing`, sampled as LESSON-12.4 (timeout 120 s) | `completed`, `skipped` `[]`; no joint moves more than 0.002 m between samples, blends included |
| i | edge | The same pass | Bones within 1e-6 m, no joint or heel below -1e-6, every angle within its limit (1e-9), but for the ankles in blends, which FIGURE-19 allows to pass theirs in a step from a turned stance |

### LESSON-13.2: Breathing

Implemented by: T7. "The hands come to the ball" from the start `t` of a bow
step, and part from `t + 4.5`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The cues with breath `in` | At movement times 1 (segment 1); 9 (2); 9 (3); 1, 9, 17 (4 and 5): each the start of a bow step |
| b | normal | The cues with breath `out` | At 5.5 (1); 13.5 (2); 13.5 (3); 5.5, 13.5, 21.5 (4 and 5): each `t + part` |
| c | edge | Segment 0, and the cues at 4 and 12 of segments 1 to 3 | Breath `none` |
| d | normal | A session at each `in` and `out` cue's lesson time | The active cue is that text with that breath; 0.01 s earlier it is another |

### LESSON-13.3: In view

Implemented by: T8, in `e2e/lesson-2.spec.ts`. Needs the camera of #53 on the
branch; without it the case must fail, and is not loosened.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `/#/lesson/2` at 390 x 844, controlled clock, no input; after the first frame and every 8 steps of 250 ms (2 s) until `data-state` is `completed` | For a screenshot of the canvas, `figureBoundsOf` is not null, `left >= 2`, `top >= 2`, `right <= imageWidth - 3`, `bottom <= imageHeight - 3`, `height >= 0.3 imageHeight`. Collect failures with their `data-time`; the list is `[]`. At least 8 samples have `data-blending` `true` |
| b | normal | The same at 1440 x 900, from round 5 on (Next four times), the walk at full speed | The same, with at least 4 samples blending |

In Chromium only: where the figure stands in the picture does not depend on the
engine, and drawing every frame of the lesson takes about a minute.

### LESSON-13.4: From Home

Implemented by: T8, in `e2e/lesson-2.spec.ts`, controlled clock.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Fresh Home; press `2. Part the wild horse's mane` | Hash `#/lesson/2`, `h1` `Part the wild horse's mane`, `data-state` `playing`, label `Round 1 of 6` |
| b | normal | `goto('/#/movement/2')` | `h1` `Part the Wild Horse's Mane`, `Play` visible, `data-time` `0.00`; the hash stays |
| c | normal | Lesson 2, `Next` 6 times, `Home` | `completed` before leaving; item 2 says `Completed` and has `Study the movement` with `href` `#/movement/2`; stored `completed` has the key `2` only; item 1 has no `Completed` |
| d | edge | The canvas at `#/lesson/2`, `#/movement/2` and `#/lesson/1` | Label ending in `Part the Wild Horse's Mane` twice, then in `Wuji to Qi Shi` |

Unknown addresses (the failure side) are SHELL-1.2 in "Present cases that
change".
