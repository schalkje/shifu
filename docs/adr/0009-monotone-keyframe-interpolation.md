# 0009. Keyframe interpolation: monotone cubic (Fritsch–Butland) tangents

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-06
- **Issue:** [#10](https://github.com/schalkje/shifu/issues/10)

## Context

The AI review of [pull request #7](https://github.com/schalkje/shifu/pull/7#issuecomment-7452943305)
found that the figure overshoots its keys (findings 2 and 5 to 7). In
Wuji to Qi Shi the arms swung about 1.3° backward during Wuji (0 to 2 s) and kept
rising for a moment after the peak at 6 s. The pelvis lifted about 4 mm during
Rising (2 to 6 s). During Settling (10 to 12 s) the arms and pelvis overshot the
lowered pose by about 2° and 2.5 mm. A movement should not move past the poses
its author keyed.

The cause is [change 5's](../changes/5-stick-plus-figure/design.md) decision 3
("Pose and interpolation"): cubic Hermite curves with non-uniform Catmull-Rom
tangents. Those tangents are zero only at the first and last key. Next to an
equal pair of keys, the curve overshoots. [Change 10](../changes/10-monotone-interpolation/design.md)
replaces the tangents, and this ADR records the choice. The rule that no channel
goes beyond its neighbouring keys is in
[FIGURE-6.3](../specs/figure-animation/spec.md).

## Decision

Keyframe interpolation uses monotone cubic Hermite tangents in the Fritsch–Butland
form of Fritsch–Carlson, with the weighted harmonic mean. At an inner key the
tangent is zero unless the slopes on both sides are non-zero and have the same
sign. Otherwise it is the weighted harmonic mean of the two slopes. The first
and last key keep a zero tangent, so every movement starts and ends at rest.
The details are in `tangent()` in
[`interpolate.ts`](../../app/src/animation/interpolate.ts), described in
`InterpolateChannelFn` in [`types.ts`](../../app/src/animation/types.ts).

## Considered options

- **Non-uniform Catmull-Rom.** The current tangents. Smooth through inner keys,
  but it overshoots next to an equal pair of keys, which is the bug. Rejected.
- **Catmull-Rom with a zero tangent at the extremes and next to equal
  neighbours.** Removes the overshoot at equal keys, but still overshoots on
  unevenly spaced monotone runs, for example keys (0,0), (1,10), (4,11). Rejected.
- **Fritsch–Carlson with the weighted harmonic mean.** One pass and no clamping
  step. It handles uneven key spacing. Its tangent is at most three times the
  smaller neighbouring slope, which keeps every segment monotone. It is the
  form used by MATLAB `pchip` and SciPy `PchipInterpolator`. Chosen.

## Consequences

- No channel goes beyond the two keys around it ([FIGURE-6.3](../specs/figure-animation/spec.md)).
- Position and velocity stay continuous (C1). The curve is less smooth through
  an inner key where the slope changes a lot, because the tangent is pulled
  toward the smaller slope.
- Authors key the extremes they want. The curve never passes a key's value on
  the far side of a neighbour, so an overshoot must be keyed explicitly.
- Settling in Wuji to Qi Shi is now a still hold, not a movement past the
  lowered pose.
- Later changes to the interpolation must keep FIGURE-6.3 and the
  start-and-end-at-rest rule ([FIGURE-8.1](../specs/figure-animation/spec.md)).
- [Change 5's folder](../changes/5-stick-plus-figure/design.md) is not edited.
  It stays as the record of the tangents it chose. This ADR replaces that
  tangent choice for the code and the spec; it does not supersede an ADR.
