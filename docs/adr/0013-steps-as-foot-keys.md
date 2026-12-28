# 0013. Steps as foot keys, and stepping between poses

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-27
- **Issue:** [#19](https://github.com/schalkje/shifu/issues/19)

## Context

Tai Chi steps. The engine could only plant a foot in one place for a whole
movement, so a movement could not take a step
([FIGURE-18](../specs/figure-animation/spec.md#requirement-figure-18-stepping)).
Once a movement ends somewhere else than it began, a lesson also has to bring
the figure back for the next repetition. The 1 s blend of
[ADR 0011](0011-lessons-as-data.md) would slide both feet over the ground
([FIGURE-19](../specs/figure-animation/spec.md#requirement-figure-19-stepping-between-poses)).
[Change 19](../changes/19-stepping/design.md) designs this.

## Decision

A movement describes its steps as **keys per foot**, in a list of their own, and
the figure goes to a pose whose feet stand elsewhere by **walking** there.

- **Foot keys.** A movement has a list `steps` next to `constraints`, with one
  entry per foot. A key says what the foot does until its time: stand flat, turn
  or roll on the heel or the ball, or move through the air to a new place. The
  two-bone solver sets the leg. The format is `FootSteps` in
  [`types.ts`](../../app/src/animation/types.ts); the code is
  [`steps.ts`](../../app/src/animation/steps.ts).
- **At rest at every key.** Between two keys the foot eases, and at each key its
  speed is zero. So position and velocity are continuous where the contact
  changes, with no special handling there.
- **Transitions.** `planTransition`
  ([`transition.ts`](../../app/src/animation/transition.ts)) takes two poses and
  gives the duration and the pose at each moment. It reads the feet from the
  poses, so it can also start in the middle of a step. If one foot has to move, it
  takes one step. If both have to, they take turns: each step passes the other
  foot, or, going sideways, one foot goes out and the other closes up beside it.
  Before each step the pelvis moves over the standing foot. The step rules and
  their values are in decision 6 of the
  [design](../changes/19-stepping/design.md#decisions).
- **Without a step, nothing changes.** Where the feet stand in the same places, a
  transition is the 1 s blend of ADR 0011. Where they stand elsewhere, this
  decision supersedes that blend.

## Considered options

For a step in a movement:

- **Plants with a time range,** and a free foot moved by joint angles. The
  smallest change to the format, but the foot slips when the angles and the plant
  disagree, and jumps where one hands over to the other. Rejected.
- **A new kind of `constraints`.** One list for everything that holds a foot, but
  the entries become a union type, so code and tests that read a plant have to
  change. Rejected.
- **Foot keys in their own list.** The foot's place is data at every moment, on
  the ground and in the air, and plants stay as they are. Chosen.

For the way to the next part of a lesson:

- **The 1 s blend.** Nothing to build, but both feet slide. Rejected.
- **Fading or cutting to the next pose.** Short, whatever the distance, but the
  figure does not show how to get there. Rejected.
- **Stepping.** The figure moves as a person would, and it takes longer. Chosen by
  the owner on [#19](https://github.com/schalkje/shifu/issues/19).

For how it steps:

- **The foot with the longest way first, in equal steps.** This was the first
  plan. Measured going forward, an ankle came up to 40 degrees past its limit.
  Rejected.
- **Walking, where each step passes the other foot,** with side steps when going
  sideways, so that the feet never cross. Chosen.

## Consequences

- Movements without `steps` play as before
  ([FIGURE-18.7](../specs/figure-animation/spec.md#requirement-figure-18-stepping)).
- A way takes time: one side step 2.2 s, 0.8 m 5.4 s and 2.5 m 13.4 s. A lesson
  that repeats a travelling movement gets that much longer at each repetition.
  The session reports it beforehand
  ([LESSON-4.3](../specs/lessons/spec.md#requirement-lesson-4-no-jumps)).
- The author of a movement sets the weight shift with root keys. Within a movement
  the engine does not move the pelvis over the standing foot; only a transition
  does.
- The engine does not enforce the limit of 2 mm per ms or the joint limits on a
  way. The tests check both on the ways of
  [FIGURE-19.2](../specs/figure-animation/spec.md#requirement-figure-19-stepping-between-poses).
  From some poses in the middle of a step, or with the feet turned, an ankle goes
  past its limit: in 21 of 110 pairs of poses tried, and by up to about 15 degrees
  in a wider trial. So
  each lesson on a movement with steps has to be sampled
  ([#22](https://github.com/schalkje/shifu/issues/22),
  [#24](https://github.com/schalkje/shifu/issues/24)).
- The root has to be low enough for the legs to reach the ground. A foot that
  hangs above it counts as in the air, so a transition steps with it although its
  place is the same.
- A movement has at most two feet in `steps`, and a pose at most one foot in the
  air.
