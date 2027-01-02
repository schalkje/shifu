# 0016. A hand's shape is data beside the joints

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2027-01-01
- **Issue:** [#98](https://github.com/schalkje/shifu/issues/98)

## Context

Tai Chi names what the hands do, and the figure has to show it: a relaxed open
palm, a settled open palm, a fist and a hook
([FIGURE-22](../specs/figure-animation/spec.md#requirement-figure-22-hand-shapes)).
A hand changes shape during a movement, and every later movement uses these
shapes. A pose holds the root and the angles of the skeleton's 22 joints, and
the skeleton has no fingers. [Change 98](../changes/98-hand-shapes/design.md)
designs this, with the drawing of the hand.

## Decision

- **A shape is data beside the joints, not new joints.** The skeleton does not
  change. Only the view draws a hand from parts that bend.
- **Keyframes name a shape; poses hold weights.** A keyframe may name the shape
  of the left and of the right hand: `relaxed`, `settled`, `fist` or `hook`. A
  pose holds, for each hand, the weight of each shape, from 0 to 1, which add up
  to 1. A weight is a channel like a joint angle, interpolated as
  [ADR 0009](0009-monotone-keyframe-interpolation.md) says, so a hand changes
  gradually.
- **A hand that nothing sets is relaxed.** A pose without hand shapes means both
  hands are relaxed. Evaluating a movement adds them to a pose only when a
  keyframe of the movement names a hand, so a movement without shapes gives
  exactly the poses it gave before.

## Considered options

For where a shape lives:

- **Finger joints in the skeleton.** It would change the skeleton's 22 joints,
  its proportions and every recorded pose, for fingers that the issue leaves
  out. Rejected.
- **The shape only in the view.** The view sees one pose at a time and knows no
  movement. The shape would not follow playback, blends, linking and mirroring.
  Rejected.
- **Data in the keyframe and the pose, beside the joints.** Chosen.

## Consequences

- Every function that makes a pose or a keyframe has to pass the shapes on:
  clamping, the two-bone solver, blends, transitions, linking and mirroring. One
  that forgets drops a shape, and the hand falls open, or leaves it on the wrong
  side. Comparing poses and checking a join have to compare the shapes too.
- Both ends of a linked part must name the hands: when a movement names a hand
  anywhere, the part's first and last keyframe must name it. At a join the
  shapes must be the same
  ([ADR 0015](0015-flow-built-from-lessons.md)).
- Fingers cannot be posed one by one. A new shape is a new name, and its angles
  in the view.
