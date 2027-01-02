# Test design: Hands that show an open palm, a fist and a hook

Part of the [change folder for #98](design.md).

The contract between the authors of the pose code (T3), the drawing (T4), the
movements (T5), the unit tests (T6) and the end-to-end tests (T7). It follows the
decisions in [`design.md`](design.md) and the delta in `specs/`. Names, values and
rules here are fixed; a rule marked **(settled here)** fills a gap. What is not named
is free, and no test depends on it.

Numbers marked † were worked out by hand from the code and the movement data, with the
working beside them. If a test shows another value, check that working first; do not
just replace the number.

## Interface

### `skeleton/types.ts` and `skeleton/hands.ts` (new), T3

```ts
// types.ts
export const HAND_SHAPES = ['relaxed', 'settled', 'fist', 'hook'] as const;
export type HandShape = (typeof HAND_SHAPES)[number];
/** How much of each shape a hand has: each 0 to 1, together 1. */
export type HandWeights = Readonly<Record<HandShape, number>>;
export interface PoseHands { readonly left: HandWeights; readonly right: HandWeights }
// Pose gets: readonly hands?: PoseHands;

// hands.ts
export const RELAXED_HANDS: PoseHands;                       // frozen, also inside
export function handOfShape(shape: HandShape): HandWeights;  // 1 for it, 0 for the others
export function handsOf(pose: { readonly hands?: PoseHands }): PoseHands; // or RELAXED_HANDS
```

**(settled here)** `Pose.hands` always holds both hands with all four weights. Where a
pose has no shapes the key `hands` is left out, not set to `undefined`. This goes for
every function below, and for `Keyframe.hands` and its `left` and `right`.

### `animation/types.ts`, T3

`Keyframe` gets `readonly hands?: { readonly left?: HandShape; readonly right?: HandShape }`.

### Rules of the functions, T3

**`evaluate` (settled here).** Each hand has four channels, one per shape. A keyframe
that names a hand gives its four channels 1 for that shape and 0 for the others. A
keyframe that does not name it gives them no key. They go through `interpolate.ts` as an
angle does.

- † The weights need no correction. With values of only 0 and 1, an inner key is always
  a local extreme or beside an equal key, so every tangent is 0 (ADR 0009) and each
  segment is `a + (b - a)(3u² - 2u³)`. The four therefore stay within 0 to 1 and add up
  to 1, both within `1e-12`. So a hand comes to rest in the shape of each key.
- Before a hand's first key it has that key's shape, after its last key that one's.
- A hand that no keyframe names is relaxed throughout.
- `hands` is in the pose only if some keyframe of the movement names a hand.

**The others:**

| Function | Rule |
|---|---|
| `clampToLimits`, `solveTwoBoneIk` | The result has the pose's `hands`, unchanged |
| `blendPoses` | Each weight `a + (b - a)(3u² - 2u³)`, a missing `hands` counting as relaxed. `hands` is in the result if either pose has it. The ends still return `from` and `to` |
| `posesDiffer` | Also true if a weight of `handsOf` differs by more than `1e-6` **(settled here)** |
| `planTransition` | `hands` as `blendPoses`, over the whole duration, also with steps **(settled here)**. Poses that differ only in `hands` take the 1 s of a blend without steps |
| `linkMovements` | `hands.left` and `hands.right` are channels, see below |
| `mirrorMovement` | `left` and `right` change places, in each keyframe that has `hands` |

**Linking (settled here).** The refusals are the present ones, with the channel names
`hands.left` and `hands.right`, and the present message `<name> part <index>: ...`:

- the keyframe at `from` or `to` does not name a hand that the movement names anywhere;
- at the join the shapes of a hand differ. They are compared by name, and a hand that only
  one of the parts names is relaxed in the other.

At the join the keyframe has the hands that either part names. As with the other
channels, a hand that only one part names keeps its last shape in the next part.
That shape is relaxed, or the join was refused.

No function changes its arguments. Nothing in these files names a movement (FIGURE-13).

### `render/` and `ui/`, T4

- `View.setPose(transforms, hands?: PoseHands)`. Left out means both relaxed, also after
  a call that had `hands` **(settled here)**. The view neither keeps nor changes `hands`.
- `FigureStage` takes the pose once per frame:
  `const pose = source.step(dtMs, view)`, then
  `view.setPose(forwardKinematics(STICK_PLUS_SKELETON, pose), pose.hands)`. The trial's
  `FigureSource.hands` goes away.
- **The drawing** is the trial's, which the owner accepted: a palm block, four separate
  fingers of three parts and a thumb of two, with the sizes and angles of `design.md`.
  The issue recommended one group of fingers with shallow grooves; the accepted picture
  had four fingers, and that is built.
- **A mixture** has for every number of the table of shapes (bends, fan, the four angles
  of the thumb, palm thickness) the mean weighted by the hand's weights.
- **Groups (settled here).** Each part is a group with its origin at the part's base and
  the part along its local `-y`. The names are `leftIndex1`, `leftIndex2`, `leftIndex3`, the same
  for `Middle`, `Ring` and `Little`, then `leftThumb1` and `leftThumb2`; `right...` for the
  other hand. Index is the finger beside the thumb.
- **Meshes (settled here).** Each group has two meshes: `<group>Palm` in the joint
  material on the palm side and `<group>Back` in the segment material on the other. The
  palm block keeps the names `leftPalm` and `leftHandBack`, `rightPalm` and
  `rightHandBack`. So the present tests that look for `leftPalm` and `rightPalm` still
  find the palm, now without the fingers. No new material.
- **The page `#/hands`**, on the development server only: heading `Hands`, canvas label
  `Stick+ figure performing hand shapes`, and buttons with `aria-pressed` in three groups:
  `relaxed`, `settled`, `fist`, `hook`; `raised`, `hanging`; `front`, `side`, `rear`. It
  opens on relaxed, raised, front. The poses are the trial's, but the wrist bends up by 45 in
  the settled palm, and the relaxed hand hangs by 15, as the owner's analysis has them.

### `movements/`, T5

Angles are degrees for the left arm; the right has the same `x` and the opposite `z`.

**Which way is seated.** † The hand hangs along the wrist's local `-y` and the left palm
faces `-x`. A turn `z` takes the fingers to `(sin z, -cos z, 0)`, which for `z > 0` is
away from the palm. The wrist's frame follows the forearm, so this holds in every pose of
the arm: **positive `z` on the left and negative on the right lifts the fingers.** The
measure is `seat` = palm normal · direction from elbow to wrist = `sin z · cos x`: 0 for a
straight wrist, positive for a seated one.

| Pose | Wrist now | New | † Hand against forearm | † `seat` | † Palm normal `y` |
|---|---|---|---|---|---|
| `LOWERED` (wuji-qishi) and `QI_SHI` (part-mane) | `{x 5, z 0}` | `{x 5, z 35}` | 35° | .571 | -.914 |
| `PRESSED` (part-mane) | `{x 15, z 50}` | `{x 15, z 60}` | 61° | .836 | -.996 |

- † `LOWERED`: palm `y` = `-.9815 cos z - .1910 sin z` and palm `z` =
  `-.1798 cos z + .9422 sin z`. At 35 the palm faces down and .393 forward, and the
  fingers point 24° above level. This design first had 50. In the pictures the palms then
  seemed to push forward, and the owner chose 35.
- † `PRESSED`: the forearm hangs steeply, so the fingers are at
  `y` = `.4778 sin z - .8738 cos z`: 11° below level at 50, 1° below at 60.
- Both are within the wrist's limits, `x` -20 to 30 and `z` -80 to 70.
- `HANGING` (wuji-qishi): the shoulder goes from `z 8` to `z 11`, so that the curved fingers
  stay clear of the left thigh while that foot steps out.
- `RAISED` (wuji-qishi) goes from `{x 8, z 0}` to `{x 8, z -15}`, from the owner's analysis.
- No other wrist angle changes and no keyframe is added. † The fastest turn is that of
  `PRESSED` to `SCOOPING`, 46° in 1.6 s, at most 1.5 · 46 / 1.6 = 43° per second.

**Shapes.** Every keyframe that keys the arms names both hands:

| Movement | Settled | Relaxed |
|---|---|---|
| wuji-qishi | both at 14 and 16 s | both at 0, 2, 3.5, 5, 6 and 10 s |
| part-mane | both at 0 and 1 s; the right at 9 and 25 s; the left at 17 s | every other hand at every other keyframe, also `PRESSING`, `SCOOPING` and `TURNING` |

- So a hand settles in the last 2 s of a press (4 s in Commencing form), together with
  its wrist, and opens in 3 s after `QI_SHI` and in 1.6 or 2 s after a bow step. **No
  change takes less than 1 s** **(settled here)**.
- `lesson-1.md` and `lesson-2.md` get a section with a table of the palms, each row with
  its reference or "Shifu's own choice". Its first cells are not a whole number, not a
  phase name and not `Flow` or `Turn`: the lesson tests read those rows as others.

## Shared fixtures and conventions

- Every test name starts with its scenario ID. Pure-layer test files start with
  `// @vitest-environment node`. Inputs of a function under test are frozen.
- Weights are written below as, for example, relaxed .5 / settled .5; the rest are 0. The
  tolerance of a weight is `1e-9`, of a sum `1e-12`.
- **Helper** in `testing/helpers.ts`: `maxHandDifference(a, b)`, the greatest difference of
  a weight of `handsOf`. `maxPoseDifference` stays as it is: root and angles only.
- **Movement H**: stick+, 4 s, no steps, no angles. Hands: 0 s left relaxed, right fist;
  2 s left settled only; 4 s both hook.
- **Movement K**: 4 s, one keyframe at 2 s with `hands: { left: 'fist' }`, and one at 0 s
  with only `root.y` 1.
- **Hand frame**: the wrist's transform from `forwardKinematics`. `p` is towards the palm
  (local `-x` left, `+x` right), `d` is below the wrist (`-y`), `t` is towards the thumb
  (`+z`). A part's tip is its group's point `(0, -length, 0)` in the world, brought into
  this frame. Tolerance 1 mm.
- **End-to-end**: the clock and picture helpers of `app/e2e/helpers.ts`; pictures with
  `SHIFU_EVIDENCE=1` go to `docs/changes/98-hand-shapes/evidence/`.
- **Trial breaks**, each must fail a case: `mirrorMovement` without the swap (22.6 g),
  `posesDiffer` without `hands` (22.5 d), `solveTwoBoneIk` without `hands` (22.5 h), `FigureStage` without
  `pose.hands` (22.1 m).

### Present tests that change

Three in `movements/wuji-qishi.test.ts`, and the draw counts of one end-to-end file:

| Test | Change |
|---|---|
| `FIGURE-8.1: at 14 s the hands are in front of the abdomen, palms down` | The height 0.9 to 1.05 is that of `<side>Wrist` instead of `<side>HandTip` († .995; the lifted tip is at 1.07). The other lines stay as they are |
| `FIGURE-8.1: at 10 s the hands are in front at shoulder height, palms down` and `FIGURE-8.1: the hands rise by 10 s and fall by 14 s, and the knees do not bend in the rise` | The heights are those of `<side>Wrist` instead of `<side>HandTip`, because the raised hands hang a little and the lowered ones point up. The limits stay |
| `e2e/viewpoint.spec.ts`, the winding-order probe | It counts one draw per mesh. The figure had 38 meshes, 4 of them hands; a hand now has 30, so 94. With the ground and the grid a frame is 96 draws instead of 40. Found by T7: this design first missed it |

All others pass unchanged. Those that come closest to this change:

- `part-mane.test.ts` 21.1 a (the first pose is the last of Commencing form), 21.1 b,
  21.2, 21.3 (e: † the hand is .205 level from the hip), 21.4 c (limits) and g (2 mm in 1 ms);
- `flow.test.ts`, `flow-steps.test.ts` and the joins of LESSON-15.1: † both sides of the
  join have the same wrist, at rest;
- `unchanged.test.ts`, the recorded poses: the test movements name no hand;
- `view.test.ts`: the rays of FIGURE-2.2 d and e meet the palm block; the counts of
  FIGURE-1.1 are minimums; 15.3 b counts every geometry; 17.x reads `leftPalm`;
- end to end: no test holds a recorded picture or a wrist angle. `stickplus`, `camera`,
  `viewpoint`, `density` and `lesson-2` compare pictures or the figure's bounds.

A present test that fails otherwise is a fault in the code or in this design: report it,
do not change the test.

## Cases

### FIGURE-8.3: The palms of Commencing form

Implemented by: T5. Tests: `movements/wuji-qishi.test.ts`, on the evaluated pose.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 0, 1, 3, 5.5, 6, 8 and 10 s | Both hands relaxed 1; `seat` at most .05 in size up to 6 s, then from -.26 to .05; at 10 s † -.256 (`sin -15 · cos 8`), within .005 |
| b | normal | 14, 15 and 16 s | Both hands settled 1; `seat` at least .5 |
| c | normal | 11, 12 and 13 s | Settled † .15625, .5, .84375, the rest relaxed; both hands equal |
| d | edge | Every ms from 10 to 14 s | `seat` and the settled weight never fall; a weight moves at most .001 in 1 ms, a wrist angle at most .045° |
| e | edge | The keyframes | Each that keys an arm names both hands |
| f | edge | Every .1 s, every corner of the drawn hands; in `render/hands.test.ts` | At least 20 mm from the surface of each leg, the trunk and the other arm († 30 mm, the left ring finger and thigh at 4.9 s) |

### FIGURE-21.5: The palms of Part the Wild Horse's Mane

Implemented by: T5. Tests: `movements/part-mane.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The ball: 4, 12 and 20 s | Both hands relaxed 1 |
| b | normal | The bow step: 9, 17 and 25 s | The hand beside the hip (right, left, right) settled 1, `seat` at least .7; the front hand relaxed 1 |
| c | edge | 0 and 1 s | Both settled 1. `maxHandDifference` with Commencing form at 16 s is 0 |
| d | edge | Each bow step's `t + 6`, `+ 7` and `+ 8` (`t` = 1, 9, 17) | The hand beside the hip: settled 0, .5, 1 |
| e | edge | Every ms of the movement | Weights within 0 to 1, sum 1; a weight moves at most .001 in 1 ms, a wrist angle at most .045° |
| f | edge | The keyframes of `hands`, per hand | Two neighbours with different shapes are at least 1 s apart |
| g | edge | As FIGURE-8.3 f, through this movement | At least 20 mm († more than 35) |

### FIGURE-22.1: Four shapes

Implemented by: T4. Tests: `render/view.test.ts`, or a new `render/hands.test.ts` with a
harness of its own; `e2e/hands.spec.ts`. Each shape is set with `handOfShape` in the rest pose.

† The tips in the hand frame, metres. For a finger with cumulative bends `b1, b2, b3`:
`p = Σ length · sin b`, `d = .098 + Σ length · cos b`; the middle finger has no fan. The fan
turns a finger before it bends. For the thumb: its base `(p .006, d .04, t .026)` plus each part's length times
`(sin down · sin across, cos down, sin down · cos across)`.

| Shape | Middle finger `p`, `d` | Index to little, distance in `t` | Thumb `p`, `d`, `t` | Palm thickness |
|---|---|---|---|---|
| relaxed | .0441, .1727 | .0685 | .0241, .1173, .0478 | .034 |
| settled | .0190, .1836 | .0713 | .0188, .1127, .0633 | .0408 |
| fist | .0148, .0667 | .0597 | .0553, .0715, -.0018 | .0374 |
| hook | .0715, .1471 | .0384 | .0388, .1153, .0142 | .034 |

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Each shape, left hand | The row above. The thickness is the size of `leftPalm` and `leftHandBack` together along `p` |
| b | normal | Each shape, right hand | The same `p`, `d` and `t` as the left, within `1e-9` |
| c | normal | Relaxed and settled | The last part of the index, middle, ring and little finger is bent by 38, 43, 51 and 60° relaxed († the three bends added), and 17, 19, 24 and 30° settled, within 1°, in the plane of `p` and `d`. The settled palm is thicker, its fingers and thumb further apart |
| d | normal | Fist | The fingertips are above the knuckles († `d` .066, .067, .065, .064 under .095, .098, .094, .087). The thumb's second part runs across from `t` † .0306 to -.0018 and lies further out (`p`) than the tips of the index and middle fingers |
| e | normal | Hook | The fingertips are closer together than in any other shape. The distance from the thumb's tip to the centre line of the index and of the middle finger is at most .025, half of both thicknesses; relaxed it is more († about .03) |
| f | edge | Relaxed .5 / hook .5 | Middle fingertip † `p` .0592, `d` .1614: bends 32.5, 15, 8, the means. Not the mean of the two tips (`p` .0578, `d` .1599) |
| g | edge | `setPose(t, fist)`, then `setPose(t)` | The relaxed row again |
| h | edge | Left fist, right hook | Each hand has its own row |
| i | edge | Frozen `hands`, used twice | No error, the parts at the same places both times |
| j | edge | `dispose` | Every geometry is released; the present case 15.3 b passes |
| r | normal | Relaxed, both hands | The middle finger is † .088 long, the index and ring finger at least .005 shorter, the little one less than .75 of it. The middle knuckle is the furthest from the wrist, the little one nearer than the ring finger's |
| s | normal | Relaxed and settled | The first parts of the fingers are 2.5° and 3.2° apart, within `1e-6`, and the middle fingertip is at `t` 0 |

**End to end**, `e2e/hands.spec.ts` (T7). Add `hands` to the pattern `APP_SHELL` in
`playwright.config.ts`, so Chromium and WebKit both run it.

| Case | Kind | Given | Expected |
|---|---|---|---|
| k | normal | `/#/hands` | Heading `Hands`, the canvas label above, `relaxed`, `raised` and `front` pressed, no console error |
| l | normal | Each shape button, light and dark | Only that one of the four is pressed; the picture has the minimum pixels of the segment and the joint class |
| m | normal | Each two shapes of one theme, with the arms hanging, from the side. That pose is the same for every shape, so only the hands can differ | They differ (`imageDiffOf`, tolerance 24) by at least 100 pixels. The smallest pair measured is fist and hook, 172 in Chromium and 167 in WebKit |
| n | normal | `side` and `rear`, `hanging` | Each changes the picture and keeps the shape pressed |
| o | edge | The theme changes with `fist` shown | `fist` stays pressed; the picture has the other theme's classes |
| p | edge | 390 x 844 | No sideways scrolling; every button is inside the page and can be pressed |
| q | normal | `SHIFU_EVIDENCE=1` | Pictures of each shape from the front, side and rear, light and dark, at 390 x 844 and 1440 x 900 |

The built app has no `#/hands`. Build checks after `npm run build` that no file in
`app/dist/assets` contains `hand shapes`.

### FIGURE-22.2: The thumb's side

Implemented by: T4. Tests: the same file as 22.1.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Commencing form at 0 s, its pose and its `hands`; both hands | The thumb's tip is † .0636 (within .002) in front of the wrist (world `+z`), further than the index fingertip († .0466) |
| b | normal | The same | From the thumb's base to its tip, the part along `+z` is greater than the part along `x`, in size |
| c | edge | The thumb in each shape, rest pose | Its base is at `t` .026 in both hands: never on the little finger's side |

### FIGURE-22.3: Palm and back in every shape

Implemented by: T4. Tests: the same file as 22.1, and case l above.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Each shape, both hands, `LIGHT` and `DARK` | Every mesh `...Palm` of a hand has the joint colour, every `...Back` the segment colour: 15 of each per hand (the palm, 12 finger parts, 2 thumb parts) |
| b | normal | The same | In its group, a `...Palm` mesh lies on the palm's side and a `...Back` mesh on the other |
| c | normal | A ray at the middle of the palm block (`d` .059, `t` 0), from .3 m on the back's side, in every shape; only the meshes of that hand count, as the body may be in the way | The first hit is `<side>HandBack`, in the segment colour |
| d | normal | The same from the palm's side; relaxed, settled, hook | `<side>Palm`, in the joint colour |
| e | edge | From the palm's side at the ring finger (`d` .084, `t` -.0203); fist | `<side>Ring2Back`, in the segment colour: curled fingers show their backs, as in a real fist **(settled here)**. † That part lies from `d` .097 to .071, and the thumb ends at `t` -.0018 |
| f | edge | `setColors` from light to dark with a fist shown | The dark theme's colours; the parts do not move |

### FIGURE-22.4: A shape for each hand

Implemented by: T3. Tests: `animation/evaluate.test.ts`, and `skeleton/hands.test.ts` (new)
for the helpers.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | H at 2 s | Left settled 1. Right † fist .5 / hook .5: the keyframe of the left does not touch it |
| b | normal | H at 0 and 4 s | Left relaxed 1, right fist 1; then both hook 1 |
| c | normal | K at 0, 2 and 4 s | Left fist 1, right relaxed 1, each time |
| d | edge | H at -1 and 5 s | As at 0 and at 4 s |
| e | edge | A movement without `hands` | The pose has no key `hands` (`'hands' in pose` is false). `unchanged.test.ts` passes unchanged |
| f | edge | `handsOf` of a pose without `hands`; `handOfShape` of each shape | `RELAXED_HANDS`, both relaxed 1; 1 for the shape and 0 for the other three |

### FIGURE-22.5: A gradual change

Implemented by: T3, and T4 for the picture (22.1 f). Tests: a to c in
`animation/evaluate.test.ts`, d and e in `blend.test.ts`, f and g in `transition.test.ts`,
h in `skeleton/limits.test.ts` and `ik.test.ts`, i to n in `lessons/session.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | H, left at 1 and 3 s; right at 1 s | Relaxed .5 / settled .5; settled .5 / hook .5; fist † .84375 / hook .15625 |
| b | edge | H, every ms | Every weight within 0 to 1, each hand's sum 1; a weight moves at most .00076 in 1 ms († 1.5 / 2 s = .00075) |
| c | edge | H around 2 s, left | The settled weight comes to rest: within `1e-5` of 1 at 1.999 and 2.001 s |
| d | normal | `posesDiffer`: equal angles; a weight `.9e-6` and `1.1e-6` apart; no `hands` against `RELAXED_HANDS`; no `hands` against fist | False, true; false; true |
| e | normal | `blendPoses` from left fist, right relaxed to left hook, right settled; `u` 0, .25, .5, 1 | `from` itself; left fist .84375 / hook .15625, right relaxed .84375 / settled .15625; .5 / .5 in both; `to` itself. From a pose without `hands`, both start relaxed; two poses without `hands` give none |
| f | normal | `planTransition` without steps, equal angles, left fist to relaxed | Duration 1 s; at .5 s .5 / .5. With equal `hands` too: 0 s |
| g | normal | `planTransition` with one step (2.2 s), fist to relaxed, sampled each ms | At 1.1 s .5 / .5; the fist's weight never rises, is 1 at 0 and 0 at 2.2 s; the sum is 1; at most .0007 in 1 ms († 1.5 / 2.2 = .68 per s) |
| h | normal | `clampToLimits` with an angle out of range and one without; `solveTwoBoneIk` of a leg; left fist, right hook | The result's `hands` equals the given one. Without `hands`, no key |
| i | normal | A session with H: hold at 0 for 2 s, hold at 4 for 3 s, hold at 2 for 2 s. At 2.5 s | Half way through a blend: left relaxed .5 / hook .5, right fist .5 / hook .5. At 3 s both hook 1 |
| j | normal | Pause at 2.5 s, then 5 s pass | The same pose as at the pause, `hands` included. After Play, .5 s later, both hook 1 |
| k | normal | Next at 2.5 s | No change at the press. .5 s later left † relaxed .25 / hook .25 / settled .5, right fist .5 / hook .5. After 1 s left settled 1 |
| l | normal | Back at 2.5 s | To the first segment: no change at the press; .5 s later left relaxed .75 / hook .25, right fist .75 / hook .25; after 1 s relaxed 1 and fist 1 |
| m | edge | Back at 5.5 s, 2.5 s into the second hold | It starts again without a blend: both hook 1 |
| n | edge | i, k and l in steps of 1 ms | No weight moves more than .0016 in a step († 1.5 / 1 s), also at the press |

### FIGURE-22.6: Linked and mirrored movements

Implemented by: T3. Tests: a to f in `animation/link.test.ts`, g to i in
`animation/mirror.test.ts`, j and k in `lessons/flow.test.ts`.

Parts for a to f: A, 2 s, ends with left settled and right relaxed; B, 2 s, starts with
them and ends with left fist, right hook. Both name both hands at 0 and 2 s, and their
other channels fit.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | A then B, sampled each .1 s | The hands of A up to 2 s and of B from 2 s, 2 s later, within `1e-9`. One keyframe at 2 s, naming both |
| b | failure | B starts with left fist | `RangeError`, message `/^<name> part 1: .*hands\.left/` |
| c | failure | B names the left hand at 1 s but not at 0 | The same, `hands.left`, part 1 |
| d | edge | A names both, B none; A ends with both relaxed | Links; both are relaxed throughout B |
| e | failure | As d, but A ends with the right hand hook | `RangeError` naming `hands.right` |
| f | edge | A and B without `hands` | No keyframe of the result has a key `hands` |
| g | normal | H mirrored | 0 s left fist, right relaxed; 2 s right settled and no key `left`; 4 s both hook. At 1 s the left has the right's weights of H, and the other way round |
| h | edge | H mirrored twice | Deep-equals H, without added keys |
| i | edge | A movement without `hands`, mirrored | No key `hands` |
| j | normal | The Flow of each lesson, a normal round, sampled each .1 s | Each hand has the weights of the lesson's movement at the same moment, within `1e-9` |
| k | normal | The same, a mirrored round | The left has the right's weights and the other way round. In lesson 2 at the first bow step's end the **left** hand is beside the hip, settled 1 with `seat` at least .7, the right relaxed 1 |
