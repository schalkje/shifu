# Design: Hand shapes

Part of the [change folders](../README.md).

- **Issue:** [#98](https://github.com/schalkje/shifu/issues/98), the proposal: goal, scope, the tables of shapes and palms, and acceptance criteria.
- **Plan:** the `## Plan` comment on #98, with the trial, the Tests table and the risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [figure-animation](specs/figure-animation/delta.md).

## Approach

Today `app/src/render/figure.ts` draws each hand as two fixed half-blocks on the
wrist, and a pose holds only the root and the joint angles. Three things are new:

1. A keyframe may name the shape of the left and the right hand.
2. A pose carries how much of each shape a hand has, next to its joint angles, so
   playback, blends and steps back change a hand gradually.
3. The figure draws a hand from a few parts that bend, and a shape is the set of
   their angles. The skeleton does not change.

### Settled in the trials

The first trial, on 2027-01-01, settled four separate fingers and the size. On 2027-01-02 the
owner judged the finished pictures, found both open palms mechanical and too much alike, and
gave an analysis with starting values. The owner then approved a second trial of the hand
below. Lengths are metres in the wrist's frame, angles degrees.

| Part | Size |
|---|---|
| Gap below the wrist | 0.02 |
| Palm: length, width, thickness | 0.078, 0.08, 0.034; its width 28% less at the wrist, its middle 0.0085 to the little finger's side |
| Middle finger, parts from the knuckle: length | 0.038, 0.028, 0.022; each part a little thinner |
| Index, ring and little finger: length, as a part of the middle one's | 0.92, 0.93, 0.74 |
| Their knuckles: nearer to the wrist than the middle one's | 0.003, 0.004, 0.011 |
| Index, middle, ring, little: place towards the thumb's side | 0.0205, 0, -0.0203, -0.0392 |
| Thumb parts: length | 0.048, 0.035 |
| Thumb's base: towards the palm side, below the wrist, towards the thumb's side | 0.006, 0.04, 0.026 |

| Shape | Knuckle bend: index, middle, ring, little | Second bend | Last bend | Between two fingers | First thumb part: down, across | Second: down, across | Palm thickness |
|---|---|---|---|---|---|---|---|
| relaxed | 15, 20, 25, 30 | 15, 15, 17, 20 | 8, 8, 9, 10 | 2.5 | 25, 30 | 15, 62 | 1 |
| settled | 5, 7, 10, 15 | 8, 8, 9, 10 | 4, 4, 5, 5 | 3.2 | 32, 14 | 24, 28 | 1.2 |
| fist | 86 | 98 | 70 | 0 | 66, 84 | 70, 170 | 1.1 |
| hook | 45 | 15 | 8 | -6 | 24, 108 | 26, 112 | 1 |

A finger bends towards the palm side, each part from the one before. The middle finger is in
line with the forearm, and the others turn away from it, or towards it when the angle is
negative. A thumb part's direction is the hand's own: down 0 is towards the fingertips and 90
square to them; across 0 is to the thumb's side, 90 to where the palm faces, 180 to the little
finger. The palm thickness is a factor.

Three points differ from the owner's analysis, each with the owner's agreement:

- The fingers are 2.5 and 3.2 degrees apart, not 3 to 5 and 4 to 6. The analysis also asks for
  fingers closer together, and its values are wider than what was there.
- The palm is flat, as the issue and Y have it, not slightly hollow.
- In the last pose of Commencing form the wrist bends up by 35 and not by 45.

**In the movements,** the owner judged pictures of both lessons on 2027-01-02. At the end of
Commencing form the wrist bends up by 35, the owner's choice from 50, 35 and 20: at 50 the
palms seemed to push forward instead of down. Beside the hip it bends by 60, which the owner
kept. Raised in front, the hands hang 15 from the forearm, from the owner's analysis. Before the rise
the arms hang 11 from the trunk and not 8: the curved fingers of the relaxed hand went up to
6.6 mm into the left thigh while that foot stepped out, which the review of the pull request
found. They are now 30 mm clear of it.

**The blocks have one step in their rounded edges,** not two. The hands draw 60 blocks, and
with two steps these had 18,000 triangles, beside 24,000 for the whole figure before. Without
a graphics card, as in CI, a frame then took 35 ms instead of 21, and a test ran out of its
time. With one step it takes 27 ms, and the hands look the same.

**The hook differs from the issue in one point.** The issue has the tips of the thumb, the
index and the middle finger touching. In the accepted drawing the thumb's tip lies against
the first parts of the index and middle fingers: with fingers that hang this straight the
thumb is too short to reach their tips. The owner accepted that on 2027-01-02.

## Decisions

1. **A shape is data beside the joints, not new joints.** Finger joints would
   change the skeleton's 22 joints, its proportions and every recorded pose, for
   fingers the issue leaves out.
   [ADR 0016](../../adr/0016-hand-shapes-in-poses.md) records decisions 1 to 3,
   because every later movement uses them.
2. **Keyframes name a shape; poses hold weights.** `Keyframe.hands` is
   `{ left?, right? }`, each `'relaxed'`, `'settled'`, `'fist'` or `'hook'`.
   `Pose.hands` holds for each hand the weight of each shape, from 0 to 1, together
   1. A weight is a channel like an angle, interpolated as ADR 0009 says.
3. **A hand that nothing sets is relaxed.** A pose without `hands` means both are
   relaxed, and `evaluate` adds `hands` only for a movement that keys one, so
   movements without shapes give exactly the poses they give now.
4. **The drawing turns weights into bend angles.** A hand is a palm, a thumb and
   four fingers, each with its own curve, a light palm side and a dark back, in the
   two present materials. The issue recommended one group with grooves, since a finger
   is only a few pixels wide; in the trial the owner could read four fingers. Each shape is one table row of angles, and
   a mixture is their weighted mean. So fingers curl; they do not shrink.
5. **Every function that makes a pose or a keyframe passes the shapes on.** Today
   these would drop them or leave them on the wrong side: `clampToLimits`,
   `solveTwoBoneIk`, `blendPoses`, `planTransition`, `joinKeyframes` and
   `mirrorMovement`. `posesDiffer` and the check at a join compare them too.
6. **The view gets the shapes beside the transforms:** `setPose(transforms, hands?)`.
   The follow-me mirror reflects the whole figure, thumbs included, and needs nothing.
7. **The wrist belongs to the movement.** The settled palm's bent wrist is set as
   wrist angles in `wuji-qishi.ts` and `part-mane.ts`, within the present limits. The
   last pose of Commencing form is also the first of Part the wild horse's mane, so
   both change together; a Flow refuses to link poses that differ.
8. **All shapes are shown on a page that only the development server has**,
   `#/hands`, as `#/session` is. The fist and the hook appear in no lesson yet. The
   trial and the pictures use this page.

## Where it lands

- `app/src/skeleton/`: the types of a shape and of a pose's hands; clamping and the
  solver pass them on.
- `app/src/animation/`: the keyframe's `hands`, evaluation, blends, transitions,
  linking and mirroring.
- `app/src/render/`: the hand's parts, the table of angles, and `setPose`.
- `app/src/ui/`: `FigureStage` passes the shapes on; the development page `#/hands`.
- `app/src/movements/wuji-qishi.ts` and `part-mane.ts`: the shapes and wrist angles.
- `app/src/lessons/lesson-1.md` and `lesson-2.md`: which reference each palm follows,
  or that it is Shifu's own choice.
- `docs/specs/figure-animation/spec.md`: the delta.
- `docs/adr/0016-hand-shapes-in-poses.md` (new), and its row in `docs/adr/README.md`.
- `docs/architecture/README.md`: what a pose holds, and how a hand is drawn.
- `app/README.md`: the development page, where it describes the others.
- `docs/changes/README.md`: this folder's row.

## Risks

- **Too small to read on a phone.** The trial shows the real size before anything
  else is built. Slightly larger hands are the way out; the skeleton's hand length
  (FIGURE-1.2) stays.
- **A shape is lost on the way**, and the hand falls open for a moment. Decision 5
  names each place, and the test design gives each a case.
- **The wrong hand after mirroring.** A case with a different shape in each hand.
- **The new wrist angles break something that holds today:** the join of a Flow, the
  joint limits, or a hand through the body. The present tests of both movements and
  of the Flows run on the new angles, and FIGURE-8.3 f and FIGURE-21.5 g measure the drawn
  hands against the body. Tests that compare with the old wrist angles
  change only in those angles, and the test design lists them.
