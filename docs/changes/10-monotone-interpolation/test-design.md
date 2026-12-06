# Test design: Interpolate movements without overshooting their keyframes

Part of the [change folder for #10](design.md).

The cases the tests of this change must cover, written before the tests so that
whoever writes them, and whoever writes the code, work from the same list.
Two scenarios of the [figure-animation spec](../../specs/figure-animation/spec.md)
have a section: FIGURE-6.3, which the change adds, and FIGURE-6.1, whose inner
tangent changes value. FIGURE-6.2 and FIGURE-5.1 keep their wording; the
section "Changes to existing tests" says what happens to the tests that
verify them. The tests are written by T4 (Vitest, `node`), the code by T3.
The expected values come from [`design.md`](design.md) decision 1; they were
computed by hand and are shown with their arithmetic, so a test author can
check them without running the code.

## Shared fixtures and conventions

### The rule the values follow

At an inner key, with `h0`, `h1` the time gaps and `d0`, `d1` the slopes of
the two segments around it: tangent 0 when `d0 * d1 > 0` is false, else
`(w0 + w1) / (w0 / d0 + w1 / d1)` with `w0 = 2 * h1 + h0` and
`w1 = h1 + 2 * h0`. The first and last key have tangent 0. Each segment is the
cubic Hermite curve on `s = (t - t0) / h` with the basis `h00 = 2s^3 - 3s^2 + 1`,
`h10 = s^3 - 2s^2 + s`, `h01 = -2s^3 + 3s^2`, `h11 = s^3 - s^2`, and
`f = h00 v0 + h10 h m0 + h01 v1 + h11 h m1`. Where both tangents of a segment
are 0, the segment is the smoothstep `v0 + (v1 - v0)(3s^2 - 2s^3)`; at the
middle (`s = 0.5`) its value is the mean of the two keys.

### Files, names and environment

- T4 writes `app/src/animation/interpolate.test.ts`,
  `app/src/animation/evaluate.test.ts`, `app/src/movements/wuji-qishi.test.ts`
  and `app/src/movements/test-wave.test.ts`, each keeping its
  `// @vitest-environment node` first line. No other file changes, so
  `app/src/testing/helpers.ts` (not owned by T4) gets no new helper: the small
  helpers below are written in each test file that needs them.
- Every test name starts with its scenario ID and a colon, as `trace.sh`
  checks: `it('FIGURE-6.3: ...')`. The names suggested below are the
  contract for `trace.sh`; the words after the ID are free.
- Tests call `interpolateChannel(keys, t)` for the curve of a channel, and
  `evaluate(movement, skeleton, t)` for the pose. `tangent()` is private to
  `interpolate.ts` and is not exported or called by a test; tangents are
  tested through values of the curve.

### Tolerances

- A range bound is `min(v0, v1) - 1e-9 <= f <= max(v0, v1) + 1e-9`, the
  tolerance of FIGURE-6.3. A channel between two equal keys is
  `|f - v0| <= 1e-9`. The code is free in floating-point rounding; the
  tests must not ask for exact equality between interpolated values (the
  Hermite basis gives `h00 + h01 = 1` only up to rounding), except at a key's
  own time, where `interpolateChannel` returns the key's value exactly.
- A value pinned below is written as a fraction or to 9 decimals. Compare
  with `|f - expected| <= 1e-8` for a value quoted to 9 decimals, and
  `1e-9` for an exact one (a multiple of 1/8 times a multiple of 0.5, such as
  `5`, `9.5`, `9.896`).
- A slope by a central difference with `h = 1e-6` is tested with tolerance
  `1e-4`, not `1e-5`. The difference straddles a key where the second
  derivative jumps, which costs about `jump * h / 4`; for keys
  `(0,0) (1,10) (3,50)` the jump is 42.857 and the cost is 1.07e-5, over the
  tolerance the Catmull-Rom test used. The existing line case (0,0)(1,10)(2,20)
  already passes by 1e-11 only (cost `10h - 10h^2`); it gets the same `1e-4`.
  Where a value pin can say the same, prefer the value pin.

### Sampling every channel every 1 ms

- A **channel** of a movement is one of its root components (`x`, `y`, `z`) or
  one Euler angle (`x`, `y`, `z`) of one joint, with the keys of the
  keyframes that name it (`{ time, value }` in keyframe order), as the
  existing "keyed arm and trunk channels" test in `wuji-qishi.test.ts` builds
  them. A channel no keyframe names has no keys and is skipped.
- A **segment** is two consecutive keys `k0`, `k1` of a channel. Its samples
  are `t = k0.time + i * 0.001` for `i = 0 .. N`, `N = Math.round((k1.time - k0.time) / 0.001)`,
  with the last `t` replaced by `k1.time`. Every key time of both movements
  is a whole number of milliseconds, so this is the 1 ms grid of the
  movement, and each segment gets its own two end samples.
- The bound is checked on the channel's `interpolateChannel` values, not on
  the output of `evaluate`: `evaluate` clamps to the joint limits and solves
  the planted legs by IK, which hide an overshoot (that is why the old
  FIGURE-5.1 test could not show the curve).
- A test that loops must also assert how much it looped, so it cannot pass
  with no channels: Wuji to Qi Shi has 15 channels and 60 segments
  (root `y`; left and right shoulder `x`, `y`, `z`; elbow `x`, `y`; wrist `x`,
  `z`; each with the 4 segments 0-2, 2-6, 6-10, 10-12 s). The test wave has
  3 channels and 10 segments (root `x` and `y` with 2 segments each,
  0-2 and 2-4 s; right shoulder `z` with 6 segments).
- Right-side keys are written as `-shoulder.y`, so a left `0` becomes a
  right `-0`. `-0` is equal to `0` for every check here; the code must give
  tangent 0 (not `NaN`) for it because `d0 * d1 > 0` is false.

### Where the code is free

- How the tangent is computed (inline, cached per call, algebraically
  rearranged) and whether it is a function of the array and index, as now.
  The tests see only `interpolateChannel`.
- Whether an equal pair gives `-0` or `0` for a slope. Tests never compare
  with `toBe` on a computed curve value, only within the tolerances above.
- Behaviour for unsorted keys or equal times (a precondition in `types.ts`),
  `NaN` values, and keys that overflow: not tested.

### Trial break

The trial break is putting the Catmull-Rom tangent
`(v[i+1] - v[i-1]) / (t[i+1] - t[i-1])` back in `tangent()` for inner keys.
T4 runs it once, with the new tests in place, and reverts it. These must fail:

- FIGURE-6.3 in `interpolate.test.ts`: the local extreme (`f(1.2)` is 10.472,
  not 9.896), the equal pair (`f(1.5)` is 11.25, not 10), the uneven monotone
  run (11.43 at `t = 1.9`, over 11), the near-equal pair (10.6255, not
  10.000749975), and the shoulder-limit keys (187.5 at 0.55 s, not 180).
- FIGURE-6.3 in `wuji-qishi.test.ts`: the all-channels bound; `leftShoulder.x`
  is above 0 inside 0-2 s (+1.33 at 1 s); it is not at its minimum at 6 s;
  it moves after 10 s; the root `y` rises about 4 mm above -0.02 between
  2 and 6 s.
- FIGURE-6.3 in `test-wave.test.ts`: the all-channels bound (the shoulder
  goes below -90 after 1 s), and the pinned values -45 and -75.
- FIGURE-6.1 in `interpolate.test.ts`: the pinned values of the inner tangent.

The commit message of T4 says the break failed as expected and names one
failing test. All of them pass again with the break reverted.

## Cases

### FIGURE-6.1: Continuous at keyframes

Implemented by: T4.

The scenario's wording is unchanged. Position and velocity are continuous
because both segments at a key share its value and its tangent; only the
tangent value changes. Keys used: `K = (0,0) (1,10) (3,50)`.

At `t = 1` of `K`: `h0 = 1`, `h1 = 2`, `d0 = 10`, `d1 = 20`, `w0 = 2*2 + 1 = 5`,
`w1 = 2 + 2*1 = 4`, `m = 9 / (5/10 + 4/20) = 9 / 0.7 = 90/7 = 12.857142857`
(was `50/3 = 16.667`).

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `K`; test `FIGURE-6.1: the curve passes through every key` (kept) | `\|f(0) - 0\|, \|f(1) - 10\|, \|f(3) - 50\| <= 1e-12`, as now |
| b | normal | `K`; test `FIGURE-6.1: the tangent at an inner key is the monotone one, and zero at the ends` (replaces the Catmull-Rom test) | The central-difference slope at `t = 1` (`h = 1e-6`) is `12.857142857` within `1e-4` (not `50/3`: the difference to the old value is 3.8, so the pin separates the two rules). Values pin the same tangent: segment 0-1 has `m0 = 0`, `m1 = 90/7`, so `f(0.5) = 5 - 0.125 * 90/7 = 95/28 = 3.392857143`; segment 1-3 (`h = 2`, `s = 0.25`, `h00 = 0.84375`, `h10 = 0.140625`, `h01 = 0.15625`, `h11 = -0.046875`) has `m0 = 90/7`, `m1 = 0`, so `f(1.5) = 8.4375 + 0.28125 * 90/7 + 7.8125 = 139.0625/7 = 19.866071429` (Catmull-Rom gives `2.916667` and `20.9375`). Velocity before and after the key: `\|after - before\| < 1e-3` with the existing one-sided differences (`1e-6` steps), as now. The first and the last key are at rest: one-sided slope over `h = 1e-7` from `t = 0` and into `t = 3` is below `1e-5` (3e-6), as now |
| c | edge | Keys `(0,0) (1,10) (2,9)`: a local maximum at `t = 1`; test `FIGURE-6.1: the velocity is continuous through a key with a zero tangent` | The central-difference slope at `t = 1` is `0` within `1e-4` (cost 1.35e-5); one-sided velocities just before and after differ by `< 1e-3`. The tangent being 0 rather than `4.5` is pinned by `f(1.2) = 9.896` in FIGURE-6.3 case a |
| d | edge | `(0,0) (1,10) (2,20)`: equally spaced keys on a line; test `FIGURE-6.1: equally spaced keys on a line have the line slope at the middle key` (kept) | `w0 = w1 = 3`, `m = 6 / (3/10 + 3/10) = 10`; slope at `t = 1` is `10` within `1e-4` (the tolerance changes from `1e-5`, see Tolerances). The rule gives the line slope here, as Catmull-Rom did |
| e | edge | `K`; test `FIGURE-6.1: the curve is not the straight line between two keys` (kept) | `f(0.25) = 1.5625 - 0.046875 * 90/7 = 0.959821429`: below `2.0` and above `0`, so the assertions `< 2.0` and `> 0` hold unchanged |
| f | edge | Two keys `(0,0) (1,1)`; before the first key, after the last, one key, no key (the two existing tests, kept) | `f(0.25) = 0.15625`, `f(0.5) = 0.5`, `f(0.75) = 0.84375` (within `1e-12`); `5` before the first key, `9` from the last key on; one key is a constant; no keys give `0`. Unchanged, since no inner key exists |
| g | normal | `TEST_WAVE` and `WUJI_QISHI`; tests `FIGURE-6.1: position and velocity are continuous ...` in `test-wave.test.ts` and `wuji-qishi.test.ts` (kept, not edited) | They pass without change: the inner tangents of every channel are the same on both sides of every key. In the wave every inner key of the shoulder is a local extreme (tangent 0), so velocity through them is 0 |
| h | failure | A rule that gives different tangents to the two segments at a key (for instance clamping one segment's end tangent but not the other's) | No new test; the existing movement-level continuity tests (case g) fail on it. No input is rejected by `interpolateChannel`, so there is no refusal case |

### FIGURE-6.3: No overshoot between keys

Implemented by: T4.

Covers issue #10 AC1 (every channel of both movements), AC2 (the four Wuji to
Qi Shi checks) and AC4 (`interpolateChannel` on a local extreme, an equal
pair and uneven spacing). Cases a to l are in `interpolate.test.ts`, cases m
to p in `wuji-qishi.test.ts`, cases q to s in `test-wave.test.ts`.

Each `interpolate.test.ts` case samples every segment as defined in
"Sampling every channel every 1 ms" and checks the range bound there, besides
the pinned values, so a failure names the key pair and the time.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | A local extreme: `(0,0) (1,10) (2,9)`; test `FIGURE-6.3: at a local extreme the tangent is zero and the curve stays within its two keys` | At `t = 1`: `d0 = 10`, `d1 = -1`, `d0 * d1 < 0`, tangent 0. Segment 1-2 has `m0 = m1 = 0`: `f(1.2) = 0.896 * 10 + 0.104 * 9 = 9.896`, `f(1.5) = 9.5`; segment 0-1: `f(0.5) = 5`. Every sample of 0-1 is in `[0, 10]` and of 1-2 in `[9, 10]` (within 1e-9). The maximum over 0-2 is `10` at `t = 1`. (Catmull-Rom: tangent `4.5`, `f(1.2) = 10.472`.) |
| b | normal | An equal pair: `(0,0) (1,10) (2,10) (3,0)`; test `FIGURE-6.3: two equal keys keep their value between them` | Tangents at 1 and 2 are 0 (`d1 = 0`, `d0 = 0`). Every sample `t` in `[1, 2]` has `\|f - 10\| <= 1e-9`, 1001 samples, including `f(1.5)`. `f(0.5) = 5` and `f(2.5) = 5`; all samples of 0-1 and 2-3 within `[0, 10]`. (Catmull-Rom: tangent `5`, `f(1.5) = 11.25`.) |
| c | edge | An equal pair at the start and at the end: `(0,5) (1,5) (2,9)` and `(0,0) (1,9) (2,9)` | First: `d0 = 0`, tangent 0 at `t = 1`; every sample of 0-1 is `5` within 1e-9; `f(1.5) = 7`. Second: `d1 = 0`, tangent 0 at `t = 1`; every sample of 1-2 is `9` within 1e-9; `f(0.5) = 4.5` |
| d | normal | A monotone run with uneven spacing, short gap first: `(0,0) (1,10) (3,50)` (`K`) | Tangent at 1 is `90/7`: `f(0.5) = 95/28 = 3.392857143`, `f(1.5) = 19.866071429` (same values as FIGURE-6.1 case b). Every sample of 0-1 is in `[0, 10]` and of 1-3 in `[10, 50]` |
| e | edge | The long gap first: `(0,0) (2,10) (3,50)` | `h0 = 2`, `h1 = 1`, `d0 = 5`, `d1 = 40`, `w0 = 2*1 + 2 = 4`, `w1 = 1 + 2*2 = 5`, `m = 9 / (4/5 + 5/40) = 9 / 0.925 = 360/37 = 9.729729730`. Segment 0-2 (`h = 2`, `s = 0.5`): `f(1) = 5 - 0.125 * 2 * 360/37 = 95/37 = 2.567567568`; segment 2-3 (`h = 1`): `f(2.5) = 30 + 0.125 * 360/37 = 31.216216216`. Samples in `[0, 10]` and `[10, 50]`. Swapping `w0` and `w1` in the code gives `m = 8.18` and `f(2.5) = 31.02`, and in case d `13.846`, so d and e together pin the weights |
| f | edge | A decreasing run: `(0,0) (1,-10) (3,-50)` | Tangent `-90/7`: `f(0.5) = -3.392857143`, `f(1.5) = -19.866071429` (the negation of case d); samples in `[-10, 0]` and `[-50, -10]`. `d0 * d1 > 0` holds for two negative slopes |
| g | normal | Uneven spacing where Catmull-Rom overshoots: `(0,0) (1,10) (4,11)` | `h0 = 1`, `h1 = 3`, `d0 = 10`, `d1 = 1/3`, `w0 = 7`, `w1 = 5`, `m = 12 / (7/10 + 15) = 120/157 = 0.764331210`. Segment 1-4 (`h = 3`, `s = 0.3`, `h00 = 0.784`, `h01 = 0.216`, `h10 = 0.147`): `f(1.9) = 7.84 + 2.376 + 0.441 * 120/157 = 10.553070064`; segment 0-1: `f(0.5) = 5 - 0.125 * 120/157 = 4.904458599`. Every sample of 1-4 is in `[10, 11]`. (Catmull-Rom: tangent `2.75`, `f(1.9) = 11.43`.) |
| h | edge | A near-equal pair: `(0,0) (1,10) (2,10.001)` | `d0 = 10`, `d1 = 0.001`, `m = 6 / (3/10 + 3/0.001) = 6/3000.3 = 0.001999800`: `f(1.5) = 10.0005 + 0.125 * 0.0019998 = 10.000749975`; `f(0.5) = 5 - 0.125 * 0.0019998 = 4.999750025`. Every sample of 1-2 is in `[10, 10.001]` within 1e-9 (the tangent is at most `3 * d1 = 0.003`). (Catmull-Rom: `f(1.5) = 10.6255`.) The sign test is `d0 * d1 > 0`, not a tolerance on the slope |
| i | failure | A pair so near equal that a division could blow up: `(0,0) (1,10) (2,10 + 1e-12)`, and its mirror `(0,0) (1,10) (2,10 - 1e-12)` | Every sample is finite (`Number.isFinite`) and within `[10 - 1e-9, 10 + 1e-12 + 1e-9]` for samples of 1-2. For the first, `d1 = 1e-12 > 0`, `m = 6 / (0.3 + 3e12) = 2e-12`; for the second `d1 < 0`, tangent 0. Neither gives `NaN` or `Infinity` |
| j | failure | A zero slope next to a negative zero: `(0,0) (1,-0) (2,5)` (as a mirrored right-side key is written) | `d0 = -0`; `d0 * d1 = -0`, not `> 0`; tangent 0, no `NaN`. Every sample of 0-1 is within `1e-9` of 0; every sample of 1-2 is in `[0, 5]`; `f(1.5) = 2.5` |
| k | edge | Two equal keys at the shoulder limit, the keys of the removed FIGURE-5.1 test: `(0,0) (0.5,180) (0.6,180) (1.1,0)` (the leftShoulder.z maximum is 180 in `stickplus.ts`; the test uses the literal with a comment); test `FIGURE-6.3: two equal keys at a joint limit stay exactly at the limit between them` | Tangents at 0.5 and 0.6 are 0. `\|f(t) - 180\| <= 1e-9` for the 101 samples of 0.5-0.6, in particular `f(0.55) = 180`; `f(0.25) = 90` and `f(0.85) = 90`; no sample of the whole curve is above `180 + 1e-9` or below `-1e-9` (so the raw curve never needs clamping). The 1 ms samples of the three segments are 501, 101 and 501. (Catmull-Rom: tangent `300` at 0.5, `f(0.55) = 187.5`.) |
| l | normal | A seeded random property: 100 channels from `mulberry32(12345)`, each with 3 to 8 keys; gaps `0.05` to `2` s, rounded to whole milliseconds; about a quarter of the values copied exactly from the previous key, the rest in `[-100, 100]`; test `FIGURE-6.3: random channels stay within their two keys at every 1 ms` | Every sample of every segment satisfies the range bound; every segment between two equal keys satisfies `\|f - v\| <= 1e-9`. The test asserts the number of channels (100) and that it checked more than 400 segments. The seed is fixed, so a failure repeats and its channel can be printed |
| m | normal | Wuji to Qi Shi, all channels: the 15 channels of `WUJI_QISHI.keyframes` as defined above, each segment sampled every 1 ms; test `FIGURE-6.3: no channel of Wuji to Qi Shi leaves the range of its two keys at any 1 ms sample` | Zero violations of the range bound; zero violations of the equal-keys rule on the segments with equal keys. The failure message names the channel, the segment and the time. Asserted counts: 15 channels, 60 segments |
| n | normal | Wuji to Qi Shi, AC2 first check: `leftShoulder.x` from `FINE[i].pose.rotations.leftShoulder.x` (the existing 1 ms `FINE` samples) for `t` in `[0, 2]`; test `FIGURE-6.3: Wuji to Qi Shi: the left shoulder stays at or below 0 from 0 to 2 s` | Keys `0` and `-4`, tangent 0 at 0, `m = 342/103 = -3.320388350` at 2 s (`h0 = 2`, `h1 = 4`, `d0 = -2`, `d1 = -19`, `w0 = 10`, `w1 = 8`, `m = 18 / (-5 - 8/19) = -342/103`). Every one of the 2001 samples is `<= 0`, with no tolerance: the value at 0 is the key `0`, and elsewhere it is `-5.36 s^2 + 1.36 s^3` with `s = t/2`, below `-1e-6`. (Catmull-Rom: `+1.33` at 1 s.) |
| o | normal | Wuji to Qi Shi, AC2 second check: the same channel over `[0, 12]`; test `FIGURE-6.3: Wuji to Qi Shi: the left shoulder is most negative at 6 s` | The value at 6 s is `-80` within `1e-9` (the key). No sample over the 12001 is below `-80 - 1e-9`. The neighbours are higher: `f(5.999) > -80 + 1e-6` (it is about `-80 + 1.3e-5`) and `f(6.001) > -80 + 1e-6` (about `-80 + 7.5e-6`), so 6 s is the minimum, not a tie. Tangent at 6 s is 0 since `d0 = -19`, `d1 = +10` |
| p | normal | Wuji to Qi Shi, AC2 third and fourth checks; tests `FIGURE-6.3: Wuji to Qi Shi: the left shoulder holds still from 10 to 12 s` and `FIGURE-6.3: Wuji to Qi Shi: the pelvis does not rise above -0.02 m from 2 to 6 s` | Third: for the 2001 samples with `t` in `[10, 12]`, `\|x(t) - x(10)\| <= 1e-9`, and `x(10) = -40`. Fourth: for the 4001 samples with `t` in `[2, 6]`, `pose.root.y <= -0.02 + 1e-9` and `>= -0.02 - 1e-9` (the keys at 2 s and 6 s are both `-0.02`, so the root holds still). (Catmull-Rom: the root `y` rises to about `-0.016`, 4 mm.) Rest of the root: `-0.07` within 1e-9 from 10 to 12 s (equal keys, decision 5), `-0.02` from 0 to 2 s |
| q | normal | Test wave, all channels: root `x`, root `y`, `rightShoulder.z`, every segment sampled every 1 ms; test `FIGURE-6.3: no channel of the test wave leaves the range of its two keys at any 1 ms sample` | Zero violations; asserted counts: 3 channels, 10 segments |
| r | edge | Test wave, every inner key is a local extreme: `rightShoulder.z` keys `0, -90, -60, -90, -60, -90, 0` at `0, 1, 1.5, 2, 2.5, 3, 4` s (`d0 * d1 < 0` at each of the five inner keys, tangent 0) | The curve is a smoothstep per segment: `z(0.5) = -45`, `z(1.25) = -75`, `z(2.25) = -75`, `z(2.75) = -75`, `z(3.5) = -45`. No sample of 0-4 s is below `-90 - 1e-9` or above `0 + 1e-9`: the extremes of the movement are the keyed `-90` and `0` (Catmull-Rom dips below `-90` after 1 s). Root: the key at 2 s is a local extreme for `x` (peak `0.03`) and for `y` (trough `-0.05`), tangent 0, so `x(1) = 0.015` and `y(1) = -0.04`, as now |
| s | edge | Test wave root keyed at 0, 2, 4 s only (a keyframe keys only the channels it names); the shoulder keyed at all seven | The root channels have 3 keys and 2 segments, the shoulder 7 keys and 6; the check in case q uses each channel's own keys, never the shoulder's times for the root |

## Changes to existing tests

The rule changes these tests; T4 makes exactly these changes. Any other test
that fails is a deviation to report to Build, not a value to update.

| File | Test | Change |
|---|---|---|
| `interpolate.test.ts` | `FIGURE-6.1: the tangent at an inner key is the Catmull-Rom one, and zero at the ends` | Replace with `FIGURE-6.1: the tangent at an inner key is the monotone one, and zero at the ends` (FIGURE-6.1 case b): slope `90/7` instead of `50/3`, tolerance `1e-4`, plus `f(0.5)` and `f(1.5)`. The one-sided continuity and end-slope checks stay |
| `interpolate.test.ts` | `FIGURE-6.1: equally spaced keys on a line ...` | Slope tolerance `1e-5` becomes `1e-4`; the expected slope `10` is unchanged. `FIGURE-6.1: the curve is not the straight line ...` and the other FIGURE-6.1 tests stay as they are |
| `interpolate.test.ts` | new | The FIGURE-6.1 case c and the FIGURE-6.3 cases a to l |
| `test-wave.test.ts` | `FIGURE-13.1: the right shoulder and the root follow the keyed curves` | In the table `[t, z]`: `[0.5, -40]` becomes `[0.5, -45]` and `[1.25, -77.5]` becomes `[1.25, -75]`. The other pairs (`[0,0] [1,-90] [1.5,-60] [2,-90] [4,0]`) and the five root rows stay. Check: the segment 0-1 has tangent 0 at both ends (`-90 * 0.5`), segment 1-1.5 has tangent 0 at both ends (`-90 + 30 * 0.5`) |
| `test-wave.test.ts` | new | FIGURE-6.3 cases q, r and s |
| `wuji-qishi.test.ts` | new | FIGURE-6.3 cases m to p. They use the existing `FINE` samples (1 ms, 12001 times), which already carry the pose |
| `evaluate.test.ts` | `FIGURE-5.1: an overshoot between two keys at the limit is clamped at every 10 ms sample` | Remove it. Its raw-curve assertion (`raw > max + 0.01 * max`) cannot hold any more. FIGURE-5.1 stays verified by `FIGURE-5.1: a key 40 degrees past the limit evaluates to the limit` (kept) and by `limits.test.ts`. Its keys become FIGURE-6.3 case k |
| `evaluate.test.ts` | imports | After the removal `interpolateChannel` and `sampleTimes` are unused in this file; remove both imports so lint and `tsc` stay clean. `shoulderMovement`, `SHOULDER_Z`, `deepFreeze`, `distance`, `kneeFlexionDeg` and `restPositions` are still used |

Tests I expect to pass without any change, from the keys and the rule (T4
runs them and reports any that fail):

- `wuji-qishi.test.ts`: the FIGURE-8.1 pose tests at 0, 6, 10 and 12 s (the
  keys are unchanged, so every value at a key time is), "every joint is at
  rest at the end", FIGURE-7.1 and FIGURE-7.2 (the root now stays in
  `[-0.07, -0.02]`, where it used to go 4 mm above and 3 mm below), FIGURE-7.3,
  FIGURE-5.3 (the knee flexion at its smallest, at `y = -0.02`, is as at 0 s;
  the keyed channels now stay between their keys), FIGURE-6.1 (the tangents at
  every inner key are shared by both segments) and FIGURE-6.2 (no larger
  steps: the largest slope of the movement does not grow). FIGURE-6.2 is the
  one I could not prove by hand; it needs the run.
- `test-wave.test.ts`: the root rows and `at 1 s the right arm is out to the
  side` (key time), FIGURE-5.3 (the root keys, hence the planted leg, are
  unchanged: tangents at 2 s were already 0), FIGURE-7.1, FIGURE-4.1, FIGURE-6.1.
- `view.test.ts`, `playback.test.ts`, `layers.test.ts` and the e2e specs:
  none pins an interpolated value, only key times (`WUJI_QISHI_PHASES`).

## Notes for the code (T3)

- Three code files contain the words Catmull-Rom or overshoot
  (`interpolate.ts`, `types.ts`, `wuji-qishi.ts`); T3 removes them, and T6
  greps for it. The tests above do not read those comments.
- The tangent is private; the one exported function stays
  `interpolateChannel` with its signature, so `evaluate.ts` needs no change.
