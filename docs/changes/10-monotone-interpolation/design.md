# Design: Interpolate movements without overshooting their keyframes

Part of the [change folders](../README.md).

- **Issue:** #10, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #10, with the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [figure-animation](specs/figure-animation/delta.md).

## Approach

Every channel of a movement is a cubic Hermite curve through its own keys
([`interpolate.ts`](../../../app/src/animation/interpolate.ts)). Only the
tangent at an inner key changes: the non-uniform Catmull-Rom tangent of
[change 5, decision 3](../5-stick-plus-figure/design.md#decisions) becomes a
monotone (Fritsch–Butland) tangent, so a channel never goes beyond the two
keys around it. The basis functions, the segment search, the zero tangents at
the first and last key, and the `InterpolateChannelFn` signature stay as they
are, so `evaluate.ts`, the movements and the view do not change.

The spec gets a new scenario FIGURE-6.3 for the bound, and the FIGURE-6
requirement says it. The tests that pinned Catmull-Rom values are updated,
and the FIGURE-5.1 test that relied on an overshoot is removed. ADR 0009
records the choice, because change 5's folder stays as it is as the record of
that change.

## Decisions

1. **Monotone tangents by the weighted harmonic mean.** At an inner key `i`,
   with `h0 = t[i] - t[i-1]`, `h1 = t[i+1] - t[i]`, `d0 = (v[i] - v[i-1]) / h0`
   and `d1 = (v[i+1] - v[i]) / h1`: the tangent is 0 when `d0` and `d1` are
   not both non-zero with the same sign; otherwise it is
   `(w0 + w1) / (w0 / d0 + w1 / d1)` with `w0 = 2 * h1 + h0` and
   `w1 = h1 + 2 * h0`. This is the Fritsch–Butland form of Fritsch–Carlson
   used by PCHIP (MATLAB `pchip`, SciPy `PchipInterpolator`). It needs one
   pass and no clamping step, handles uneven key spacing, and its tangent is
   at most three times the smaller neighbouring slope, which keeps every
   segment monotone. It gives a zero tangent at a local extreme and next to
   an equal key, as the issue requires. Recorded in ADR 0009.
2. **The ends stay at zero.** The first and last key keep a zero tangent, not
   PCHIP's three-point end formula, so a movement still starts and ends at
   rest (FIGURE-8.1).
3. **The bound is a new scenario, FIGURE-6.3.** It sits under FIGURE-6
   (smooth interpolation) rather than FIGURE-5 (joint limits), because it
   applies to every channel, the root translation included. FIGURE-6.1 and
   FIGURE-6.2 keep their wording.
4. **The FIGURE-5.1 overshoot test goes.** `evaluate.test.ts` "an overshoot
   between two keys at the limit is clamped" cannot fail any more: the raw
   curve stays at the limit. FIGURE-5.1 stays verified by "a key 40 degrees
   past the limit evaluates to the limit" and by `limits.test.ts`. Its keys
   (two equal keys at the shoulder limit) become a FIGURE-6.3 case.
5. **Settling becomes a still hold.** The Wuji to Qi Shi keys at 10 s and
   12 s are equal, so the figure holds the lowered pose for 2 s. The keys and
   timing do not change; the movement's description does.

## Where it lands

This section is the plan's Documentation entry.

- `docs/specs/figure-animation/spec.md`: FIGURE-6's requirement text, and the
  new scenario FIGURE-6.3 with its **Verified by** line (T1).
- `docs/adr/0009-monotone-keyframe-interpolation.md` (new): the tangent rule,
  with Catmull-Rom and zero-at-extremes-only as the considered options (T5).
- `docs/adr/README.md`: the index row for ADR 0009 (T5).
- `docs/changes/README.md`: the index row for this folder (Plan).
- `app/src/animation/interpolate.ts`: the tangent rule and its doc comment (T3).
- `app/src/animation/types.ts`: the doc comment of `InterpolateChannelFn` (T3).
- `app/src/movements/wuji-qishi.ts`: the header comment, with Settling as a
  still hold, the overshoot paragraph removed, and the link to ADR 0009
  instead of change 5's decision 4 (T3).
- `app/README.md`: no change; it names `src/animation/` without the tangent
  rule.
- `docs/changes/5-stick-plus-figure/`: no change; it is the record of change 5.

## Risks

- **A test pinned a Catmull-Rom value.** `interpolate.test.ts` (the inner
  tangent) and `test-wave.test.ts` (the shoulder at 0.5 s and 1.25 s) do; T2
  lists the new expected values and T4 changes them. Any other failing test
  is a deviation to report, not a value to update silently.
- **Sharper motion through an inner key.** The curve loses Catmull-Rom's
  smoothness through a key where the slope changes a lot. FIGURE-6.1 and
  FIGURE-6.2 still bound velocity jumps and per-sample motion, and the frame
  strip in T6 shows the result.
- **Floating-point equality.** Equal keys must give exactly zero slopes, so
  the sign test uses `d0 * d1 > 0`, not a tolerance; T2 includes equal-pair
  and near-equal cases.
