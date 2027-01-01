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
4. **The drawing turns weights into bend angles.** A hand is a palm, a thumb and one
   group of fingers with shallow grooves, each with a light palm side and a dark
   back, in the two present materials. Each shape is one table row of angles, and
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
  of the Flows run on the new angles. Tests that compare with the old wrist angles
  change only in those angles, and the test design lists them.
