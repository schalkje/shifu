# 0015. A Flow is a lesson made from lessons

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2027-01-01
- **Issue:** [#94](https://github.com/schalkje/shifu/issues/94)

## Context

Besides learning one lesson, the user wants to do the forms they know one after
the other, as taught and mirrored, without stops
([LESSON-14](../specs/lessons/spec.md#requirement-lesson-14-flow)). The session
of [ADR 0011](0011-lessons-as-data.md) plays one lesson with one movement. A
lesson's movement holds still at both ends, and it is written for one side.
[Change 94](../changes/94-learn-and-flow/design.md) designs this and holds the
measurements.

## Decision

This extends [ADR 0011](0011-lessons-as-data.md), which stays as it is.

- **A Flow is a lesson made by a function.** It is an ordinary `Lesson`, built by
  `flowLesson` ([`flow.ts`](../../app/src/lessons/flow.ts)) from the lessons it
  covers. A segment may name its own movement, since the taught and the mirrored
  form are two movements in one session
  ([LESSON-1.4](../specs/lessons/spec.md#scenario-lesson-14-a-segment-with-its-own-movement)).
- **Each lesson carries its `flow` part:** which part of its movement the form
  uses (`from` and `to`, times of keyframes), how long the figure stands still
  before the next round when a round ends with this form (`rest`), the cues, with
  a second text where a side is named, and the camera turns that show the form.
- **Linking.** `linkMovements` ([`link.ts`](../../app/src/animation/link.ts))
  puts the parts after each other. The next part is shifted in time and moved
  over the ground to where the last one ended. The two keyframes at the join
  become one, so the movement goes on without a stop, and every foot gets a key
  there. A join whose poses differ is refused with a `RangeError`.
- **Mirroring is derived.** `mirrorMovement`
  ([`mirror.ts`](../../app/src/animation/mirror.ts)) makes the mirrored form;
  it is never written by hand. The mirror plane is the upright plane halfway
  between the feet at the start, so a mirrored round starts on the same spot as
  the round as taught.

Neither function names a movement.

## Considered options

For what plays a Flow:

- **A second kind of session.** It would copy pause, Back, Next, cues and
  progress. Rejected.
- **A lesson made by a function.** The session, the voice, the progress bar, the
  controls and the recorder play it as they play a lesson. Chosen.

For going from one form to the next:

- **A segment for each lesson's movement.** No new function on movements, but the
  figure comes to rest at the end of each form. Rejected.
- **One linked movement.** Chosen. Without a key for every foot at the join, a
  foot starts the next part's turn during the part before: in the trial the right
  foot rolled on its heel all through Commencing form.

For the mirrored form:

- **A second movement written by hand.** Two copies of every form to keep alike.
  Rejected.
- **Derived from the taught one.** Chosen.

For the mirror plane:

- **The plane at x = 0.** After a round that ends elsewhere than it began, the
  figure would not start the mirrored round on the spot of the round as taught.
  Rejected.
- **Halfway between the feet at the start.** After lesson 1 the foot that stepped
  out comes back, instead of the other one following it. Chosen by the owner
  after the trial.

## Consequences

- The last pose of one movement's form must be the first pose of the next one's,
  and the feet must stand in the same places there once the next part is moved.
  A movement that does not fit is refused; a test links all shipped lessons.
- Around a join the angles differ a little from the lesson's own, since the
  movement no longer comes to rest there.
- Every later lesson brings its `flow`, with words for both sides and its own
  camera turns. There is no general camera angle in the code.
- A form that turns to face another way needs a rotation when it is linked, not
  only a move over the ground. That is later work.
- A lesson whose form starts in a stepped stance, as the one after lesson 2 will,
  has a mirrored round that starts in the mirrored stance, and its own Flow stands
  still in that stance. What its Settle and Close should be is decided with that
  lesson. The main Flow always starts with lesson 1, so it is not affected.
- A Flow changes nothing in Learn: a lesson's own segments, cues and turns are
  separate from its `flow`.
