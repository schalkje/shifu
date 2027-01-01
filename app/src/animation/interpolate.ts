/**
 * Per-channel interpolation (FIGURE-6; ADR 0009,
 * `docs/adr/0009-monotone-keyframe-interpolation.md`).
 *
 * A channel is one Euler angle of one joint (degrees), one component of the
 * root translation (metres) or the weight of one hand shape (0 to 1); time is in
 * seconds. Each channel is a cubic Hermite curve through its own keys, with monotone tangents so that between
 * two keys the channel never leaves the range of their two values.
 *
 * Tangents (units per second), with `h0 = t[i] - t[i-1]`, `h1 = t[i+1] - t[i]`,
 * `d0 = (v[i] - v[i-1]) / h0` and `d1 = (v[i+1] - v[i]) / h1`:
 * - at an inner key `i`, zero when `d0` and `d1` are not both non-zero with the
 *   same sign (a local extreme, or a neighbouring key with an equal value);
 *   otherwise the weighted harmonic mean
 *   `(w0 + w1) / (w0 / d0 + w1 / d1)` with `w0 = 2 * h1 + h0` and
 *   `w1 = h1 + 2 * h0` (Fritsch-Butland, as in PCHIP). It handles uneven key
 *   spacing and is at most three times the smaller neighbouring slope;
 * - at the first and the last key, zero, so the channel starts and ends at
 *   rest.
 *
 * Both segments that meet at a key use the same value and the same tangent
 * there, so position and velocity are continuous through every key.
 */

import type { ChannelKey, InterpolateChannelFn } from './types';

/** The tangent at key `i` in units per second: monotone inside, zero at the ends. */
function tangent(keys: readonly ChannelKey[], i: number): number {
  if (i <= 0 || i >= keys.length - 1) {
    return 0;
  }
  const before = keys[i - 1];
  const here = keys[i];
  const after = keys[i + 1];
  const h0 = here.time - before.time;
  const h1 = after.time - here.time;
  const d0 = (here.value - before.value) / h0;
  const d1 = (after.value - here.value) / h1;
  // Exact test, no tolerance: equal keys must give exactly zero slopes.
  if (!(d0 * d1 > 0)) {
    return 0;
  }
  const w0 = 2 * h1 + h0;
  const w1 = h1 + 2 * h0;
  return (w0 + w1) / (w0 / d0 + w1 / d1);
}

/**
 * The value of a channel at `t` seconds (see `InterpolateChannelFn` in
 * `types.ts`). `keys` must be sorted by strictly increasing time. No keys
 * gives 0, one key a constant; before the first key the first value, from the
 * last key on the last value. At a key's time the key's value is returned
 * exactly. A `t` that is `NaN` counts as before the first key.
 */
export const interpolateChannel: InterpolateChannelFn = (
  keys: readonly ChannelKey[],
  t: number,
): number => {
  const n = keys.length;
  if (n === 0) {
    return 0;
  }
  const first = keys[0];
  const last = keys[n - 1];
  if (n === 1 || !(t > first.time)) {
    return first.value;
  }
  if (t >= last.time) {
    return last.value;
  }

  // The segment [keys[lo], keys[hi]] with keys[lo].time <= t < keys[hi].time.
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].time <= t) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const k0 = keys[lo];
  const k1 = keys[hi];
  const h = k1.time - k0.time;
  const s = (t - k0.time) / h;
  const s2 = s * s;
  const s3 = s2 * s;

  // Cubic Hermite basis on s in [0, 1]; tangents scaled by the segment length.
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  return (
    h00 * k0.value + h10 * h * tangent(keys, lo) + h01 * k1.value + h11 * h * tangent(keys, hi)
  );
};
