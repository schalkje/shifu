# 0011. Lessons as data, played by a session with its own clock

Part of the [architecture decision records](README.md).

- **Status:** Accepted; the fixed 1 s blend superseded by [0013](0013-steps-as-foot-keys.md) where the feet stand elsewhere
- **Date:** 2026-12-26
- **Issue:** [#20](https://github.com/schalkje/shifu/issues/20)

## Context

Shifu has to guide practice hands-free: explain, show part of a movement, hold
a position and let the student move along, with timed cues
([lessons spec](../specs/lessons/spec.md)). The movement engine plays one
movement from its start to its end. A lesson covers ranges of it, repeats them
and stands still, and the figure must not jump from one such stretch to the
next. [Change 20](../changes/20-guided-session/design.md) designs this.

## Decision

Lessons are data in a new pure layer,
[`lessons/`](../../app/src/lessons/), and a session in that layer plays them.

- **Format.** A lesson has `id`, `title`, `movement` (the `Movement` object, as
  there is no registry of movements) and `segments`. The segment kinds are
  those of [LESSON-1](../specs/lessons/spec.md):
  - `explain` and `hold`: `time` (movement time, seconds), `duration`
    (seconds), `cues`;
  - `demonstrate`: `from`, `to` (movement time), `speed`, `repeat`, `cues`;
  - `practise`: `repeat`, `cues`.

  A cue has `at`, `text`, `breath` (`'in'`, `'out'` or `'none'`) and `speak`.
  `at` is movement time in `demonstrate` and `practise`, and seconds since the
  segment began in `explain` and `hold`.
- **Clock.** The session keeps its own clock and calls `evaluate` for the pose.
  Time left over from one span carries into the next. The speeds are the
  playback speeds (`PLAYBACK_SPEEDS`).
- **Blends.** Where two poses differ, the session blends between them
  ([LESSON-4](../specs/lessons/spec.md)). A blend interpolates the root and
  every Euler angle per axis, with easing, then solves the plant constraints
  ([`blend.ts`](../../app/src/animation/blend.ts), described in `BlendPosesFn`
  in [`types.ts`](../../app/src/animation/types.ts)).

## Considered options

- **One `Playback` per segment.** Reuses the playback state machine, but a
  `Playback` always starts at 0 and stops at the movement's end, while a segment
  covers a range, repeats or stands still, and the leftover time of a step must
  carry into the next span. Rejected.
- **A session with its own clock that calls `evaluate`.** Chosen.
- **Quaternion slerp for blends.** The issue suggested it. Measured on
  2026-12-26 over five pose pairs of Wuji to Qi Shi, it took joints up to
  2.6 degrees past their limits
  ([FIGURE-5](../specs/figure-animation/spec.md)). Rejected.
- **Per-axis interpolation of Euler angles for blends.** It cannot leave the
  limits of the two poses, and it is how `evaluate` already works. In the same
  measurement the angles stayed within the limits; both this and slerp kept
  bone lengths and planted ankles within 1e-15 m. Chosen.

## Consequences

- Later lessons ([#22](https://github.com/schalkje/shifu/issues/22),
  [#24](https://github.com/schalkje/shifu/issues/24)) are data in this format,
  checked by `validateLesson`.
- Voice ([#21](https://github.com/schalkje/shifu/issues/21)) relies on each
  cue's `speak` flag, and on its `activation` number to tell a repeated cue from
  one still showing.
- Progress ([#23](https://github.com/schalkje/shifu/issues/23)) relies on the
  `completed` and `exited` events and the list of skipped segments.
- The session does not use the playback state machine, so the two are separate
  clocks to keep in step where they share behaviour, such as the speeds.
- A blend always takes 1 s, however different the two poses are. The limit of
  2 mm per ms ([LESSON-4.2](../specs/lessons/spec.md)) is tested on the sample
  lesson, not enforced: a movement with larger pose differences could exceed
  it. The fastest pair measured in Wuji to Qi Shi, from raised arms to time 0,
  moves a hand tip 1.60 mm per ms; the test movement reaches 1.72 mm per ms.
