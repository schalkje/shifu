# Tasks: Interpolate movements without overshooting their keyframes

Part of the [change folder for #10](design.md).

Build takes the next `todo` task whose dependencies are all `done`, and sets
its status in the commit that completes it. The format is in
[`docs/changes/README.md`](../README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T2, T3, T4 | The test design, the tangent rule and its doc comments, and the tests. |
| B | T1, T5, T6 | The spec, ADR 0009, and the final check with evidence. |

### T1: Apply the figure-animation delta

- **Stream:** B
- **Depends on:** none
- **Kind:** spec
- **Complexity:** low
- **Owns:** `docs/specs/figure-animation/spec.md`
- **Covers:** FIGURE-6.3
- **Status:** done

Apply [`specs/figure-animation/delta.md`](specs/figure-animation/delta.md):
reword the FIGURE-6 requirement and add FIGURE-6.3 after FIGURE-6.2, with a
**Verified by** line linking `interpolate.test.ts`, `wuji-qishi.test.ts` and
`test-wave.test.ts`.

### T2: Write the test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/10-monotone-interpolation/test-design.md`
- **Covers:** FIGURE-6.1, FIGURE-6.3
- **Status:** done

Write `test-design.md` from the template, with exact expected values from
`design.md` decision 1. For FIGURE-6.3 it covers issue #10's AC1, AC2 and
AC4: every channel of both movements every 1 ms; the four Wuji to Qi Shi
checks of AC2; a local extreme, an equal pair, a monotone run with uneven
spacing, a near-equal pair, and two equal keys at the shoulder limit (the
keys of the removed FIGURE-5.1 test). For FIGURE-6.1 it gives the new inner
tangent for keys `(0,0) (1,10) (3,50)` (9 / 0.7) and keeps the continuity
checks. It lists the test changes that follow from the rule: in
`test-wave.test.ts` the right shoulder at 0.5 s is -45 and at 1.25 s is -75;
the FIGURE-5.1 overshoot test in `evaluate.test.ts` is removed. Name a trial
break: putting the Catmull-Rom tangent back makes the FIGURE-6.3 cases fail.

### T3: Use monotone tangents

- **Stream:** A
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/animation/interpolate.ts`, `app/src/animation/types.ts`, `app/src/movements/wuji-qishi.ts`
- **Covers:** FIGURE-6.1, FIGURE-6.3
- **Status:** todo

Replace `tangent()` in `interpolate.ts` with the rule of `design.md`
decision 1, keeping zero at the first and last key. Rewrite the doc comments
of `interpolate.ts` and of `InterpolateChannelFn` in `types.ts` to describe
it and cite ADR 0009. In the header of `wuji-qishi.ts`, describe Settling as
a still hold of the lowered pose, remove the paragraph on easing past the
keys, and cite ADR 0009 instead of change 5's decision 4. No key value
changes. Afterwards none of the three files mentions Catmull-Rom or an
overshoot.

### T4: Update the unit tests

- **Stream:** A
- **Depends on:** T2, T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/animation/interpolate.test.ts`, `app/src/animation/evaluate.test.ts`, `app/src/movements/wuji-qishi.test.ts`, `app/src/movements/test-wave.test.ts`
- **Covers:** FIGURE-5.1, FIGURE-6.1, FIGURE-6.3, FIGURE-13.1
- **Status:** todo

Write the cases of `test-design.md`. Replace the Catmull-Rom tangent test in
`interpolate.test.ts`, add the FIGURE-6.3 cases there and in both movement
test files, change the two test-wave values, and remove the FIGURE-5.1
overshoot test from `evaluate.test.ts`. Run the trial break and say in the
commit message that it failed as expected. `npm test` passes.

### T5: Write ADR 0009

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/adr/0009-monotone-keyframe-interpolation.md`, `docs/adr/README.md`
- **Covers:** none
- **Status:** todo

Write the ADR from `docs/adr/template.md`, status `Accepted`, from
`design.md` decisions 1 and 2. Context: the overshoot found in the AI review
of PR #7, and change 5's decision 3. Considered options: non-uniform
Catmull-Rom (kept smoothness, overshoots), Catmull-Rom with a zero tangent at
extremes and equal neighbours (still overshoots on uneven monotone runs),
Fritsch–Carlson with the weighted harmonic mean (chosen). Consequences:
authors key the extremes they want, since the curve never passes them. Add
the index row.

### T6: Check the whole change and gather evidence

- **Stream:** B
- **Depends on:** T1, T3, T4, T5
- **Kind:** review
- **Complexity:** medium
- **Owns:** `docs/changes/10-monotone-interpolation/evidence/`
- **Covers:** none
- **Status:** todo

From a clean `npm ci` in `app/`, run `npm run build`, `npm run lint`,
`npm test`, `npm run test:e2e` and `scripts/trace.sh`, and save the output to
`evidence/`. Add a side-view frame strip of Wuji to Qi Shi at 0, 2, 6, 10 and
12 s, as change 5's T14 made its strip. Check that `interpolate.ts`,
`types.ts` and `wuji-qishi.ts` no longer mention Catmull-Rom or an overshoot,
check the diff against the spec and `design.md`, and report gaps as
deviations.
