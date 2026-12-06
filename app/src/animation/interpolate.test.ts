// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { interpolateChannel } from './interpolate';
import type { ChannelKey } from './types';

const keys = (...pairs: [number, number][]): ChannelKey[] =>
  pairs.map(([time, value]) => ({ time, value }));

/** The slope by a central difference with step `h`. */
const slope = (k: readonly ChannelKey[], t: number, h = 1e-6) =>
  (interpolateChannel(k, t + h) - interpolateChannel(k, t - h)) / (2 * h);

describe('interpolateChannel', () => {
  it('FIGURE-6.1: the curve passes through every key', () => {
    const k = keys([0, 0], [1, 10], [3, 50]);
    expect(Math.abs(interpolateChannel(k, 0) - 0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(interpolateChannel(k, 1) - 10)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(interpolateChannel(k, 3) - 50)).toBeLessThanOrEqual(1e-12);
  });

  it('FIGURE-6.1: the tangent at an inner key is the monotone one, and zero at the ends', () => {
    const k = keys([0, 0], [1, 10], [3, 50]);
    // The weighted harmonic mean 90/7 at the inner key (Catmull-Rom would give 50/3).
    expect(Math.abs(slope(k, 1) - 90 / 7)).toBeLessThan(1e-4);
    expect(Math.abs(interpolateChannel(k, 0.5) - 95 / 28)).toBeLessThanOrEqual(1e-8);
    expect(Math.abs(interpolateChannel(k, 1.5) - 139.0625 / 7)).toBeLessThanOrEqual(1e-8);
    const before = (interpolateChannel(k, 1 - 1e-6) - interpolateChannel(k, 1 - 2e-6)) / 1e-6;
    const after = (interpolateChannel(k, 1 + 2e-6) - interpolateChannel(k, 1 + 1e-6)) / 1e-6;
    expect(Math.abs(after - before)).toBeLessThan(1e-3);
    // Zero tangent at the first and last key, seen one step from them.
    const h = 1e-7;
    expect(Math.abs((interpolateChannel(k, h) - interpolateChannel(k, 0)) / h)).toBeLessThan(1e-5);
    expect(Math.abs((interpolateChannel(k, 3) - interpolateChannel(k, 3 - h)) / h)).toBeLessThan(
      1e-5,
    );
  });

  it('FIGURE-6.1: the velocity is continuous through a key with a zero tangent', () => {
    const k = keys([0, 0], [1, 10], [2, 9]);
    expect(Math.abs(slope(k, 1))).toBeLessThan(1e-4);
    const before = (interpolateChannel(k, 1 - 1e-6) - interpolateChannel(k, 1 - 2e-6)) / 1e-6;
    const after = (interpolateChannel(k, 1 + 2e-6) - interpolateChannel(k, 1 + 1e-6)) / 1e-6;
    expect(Math.abs(after - before)).toBeLessThan(1e-3);
  });

  it('FIGURE-6.1: two keys give the Hermite curve with zero end tangents', () => {
    const k = keys([0, 0], [1, 1]);
    expect(Math.abs(interpolateChannel(k, 0.25) - 0.15625)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(interpolateChannel(k, 0.5) - 0.5)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(interpolateChannel(k, 0.75) - 0.84375)).toBeLessThanOrEqual(1e-12);
  });

  it('FIGURE-6.1: before the first key, after the last key, one key and no key', () => {
    const k = keys([1, 5], [2, 9]);
    expect(interpolateChannel(k, -3)).toBe(5);
    expect(interpolateChannel(k, 0.5)).toBe(5);
    expect(interpolateChannel(k, 2)).toBe(9);
    expect(interpolateChannel(k, 100)).toBe(9);
    const one = keys([1.5, 7]);
    expect(interpolateChannel(one, -1)).toBe(7);
    expect(interpolateChannel(one, 1.5)).toBe(7);
    expect(interpolateChannel(one, 9)).toBe(7);
    expect(interpolateChannel([], 0.3)).toBe(0);
  });

  it('FIGURE-6.1: equally spaced keys on a line have the line slope at the middle key', () => {
    const k = keys([0, 0], [1, 10], [2, 20]);
    expect(Math.abs(slope(k, 1) - 10)).toBeLessThan(1e-4);
  });

  it('FIGURE-6.1: the curve is not the straight line between two keys', () => {
    // A linear interpolation of (0,0) (1,10) would give 2.5 at t = 0.25; the eased curve is lower.
    const k = keys([0, 0], [1, 10], [3, 50]);
    expect(interpolateChannel(k, 0.25)).toBeLessThan(2.0);
    expect(interpolateChannel(k, 0.25)).toBeGreaterThan(0);
  });

  it('FIGURE-6.1: the curve at 0.25 is below the line and above 0 with the monotone tangent', () => {
    const k = keys([0, 0], [1, 10], [3, 50]);
    expect(Math.abs(interpolateChannel(k, 0.25) - 0.959821429)).toBeLessThanOrEqual(1e-8);
  });
});

const EPS = 1e-9;

/** Samples every segment every 1 ms and checks the range bound; returns the segment count. */
function checkRange(k: readonly ChannelKey[], label = 'channel'): number {
  let segments = 0;
  for (let i = 0; i + 1 < k.length; i += 1) {
    const k0 = k[i];
    const k1 = k[i + 1];
    const n = Math.round((k1.time - k0.time) / 0.001);
    const lo = Math.min(k0.value, k1.value);
    const hi = Math.max(k0.value, k1.value);
    for (let j = 0; j <= n; j += 1) {
      const t = j === n ? k1.time : k0.time + j * 0.001;
      const f = interpolateChannel(k, t);
      const bad =
        !Number.isFinite(f) ||
        f < lo - EPS ||
        f > hi + EPS ||
        (k0.value === k1.value && Math.abs(f - k0.value) > EPS);
      if (bad) {
        expect.fail(`${label} ${k0.time}-${k1.time} at ${t}: ${f}`);
      }
    }
    segments += 1;
  }
  return segments;
}

const near = (actual: number, expected: number, tolerance = 1e-8) =>
  expect(Math.abs(actual - expected), `${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance);

describe('interpolateChannel: no overshoot', () => {
  it('FIGURE-6.3: at a local extreme the tangent is zero and the curve stays within its two keys', () => {
    const k = keys([0, 0], [1, 10], [2, 9]);
    expect(checkRange(k)).toBe(2);
    near(interpolateChannel(k, 1.2), 9.896, 1e-9);
    near(interpolateChannel(k, 1.5), 9.5, 1e-9);
    near(interpolateChannel(k, 0.5), 5, 1e-9);
    let max = Number.NEGATIVE_INFINITY;
    for (let i = 0; i <= 2000; i += 1) {
      max = Math.max(max, interpolateChannel(k, i * 0.001));
    }
    near(max, 10, 1e-9);
  });

  it('FIGURE-6.3: two equal keys keep their value between them', () => {
    const k = keys([0, 0], [1, 10], [2, 10], [3, 0]);
    expect(checkRange(k)).toBe(3);
    near(interpolateChannel(k, 1.5), 10, 1e-9);
    near(interpolateChannel(k, 0.5), 5, 1e-9);
    near(interpolateChannel(k, 2.5), 5, 1e-9);
  });

  it('FIGURE-6.3: an equal pair at the start and at the end holds its value', () => {
    const first = keys([0, 5], [1, 5], [2, 9]);
    expect(checkRange(first)).toBe(2);
    near(interpolateChannel(first, 1.5), 7, 1e-9);
    const second = keys([0, 0], [1, 9], [2, 9]);
    expect(checkRange(second)).toBe(2);
    near(interpolateChannel(second, 0.5), 4.5, 1e-9);
  });

  it('FIGURE-6.3: a monotone run with the short gap first stays within its keys', () => {
    const k = keys([0, 0], [1, 10], [3, 50]);
    expect(checkRange(k)).toBe(2);
    near(interpolateChannel(k, 0.5), 95 / 28);
    near(interpolateChannel(k, 1.5), 139.0625 / 7);
  });

  it('FIGURE-6.3: a monotone run with the long gap first stays within its keys', () => {
    const k = keys([0, 0], [2, 10], [3, 50]);
    expect(checkRange(k)).toBe(2);
    near(interpolateChannel(k, 1), 95 / 37);
    near(interpolateChannel(k, 2.5), 31.216216216);
  });

  it('FIGURE-6.3: a decreasing run is the mirror of an increasing one', () => {
    const k = keys([0, 0], [1, -10], [3, -50]);
    expect(checkRange(k)).toBe(2);
    near(interpolateChannel(k, 0.5), -95 / 28);
    near(interpolateChannel(k, 1.5), -139.0625 / 7);
  });

  it('FIGURE-6.3: uneven spacing where Catmull-Rom overshoots stays within the keys', () => {
    const k = keys([0, 0], [1, 10], [4, 11]);
    expect(checkRange(k)).toBe(2);
    near(interpolateChannel(k, 1.9), 10.553070064);
    near(interpolateChannel(k, 0.5), 4.904458599);
  });

  it('FIGURE-6.3: a near-equal pair stays within its keys', () => {
    const k = keys([0, 0], [1, 10], [2, 10.001]);
    expect(checkRange(k)).toBe(2);
    near(interpolateChannel(k, 1.5), 10.000749975);
    near(interpolateChannel(k, 0.5), 4.999750025);
  });

  it('FIGURE-6.3: a pair so near equal that a division could blow up stays finite and within', () => {
    for (const eps of [1e-12, -1e-12]) {
      const k = keys([0, 0], [1, 10], [2, 10 + eps]);
      for (let i = 0; i <= 2000; i += 1) {
        const f = interpolateChannel(k, i * 0.001);
        expect(Number.isFinite(f)).toBe(true);
        if (i >= 1000) {
          expect(f).toBeGreaterThanOrEqual(Math.min(10, 10 + eps) - EPS);
          expect(f).toBeLessThanOrEqual(Math.max(10, 10 + eps) + EPS);
        }
      }
    }
  });

  it('FIGURE-6.3: a zero slope next to a negative zero gives a zero tangent, not NaN', () => {
    const k = keys([0, 0], [1, -0], [2, 5]);
    expect(checkRange(k)).toBe(2);
    for (let i = 0; i <= 1000; i += 1) {
      near(interpolateChannel(k, i * 0.001), 0, 1e-9);
    }
    near(interpolateChannel(k, 1.5), 2.5, 1e-9);
  });

  it('FIGURE-6.3: two equal keys at a joint limit stay exactly at the limit between them', () => {
    // The leftShoulder.z maximum of the Stick+ skeleton.
    const max = STICK_PLUS_SKELETON.joints.find((j) => j.name === 'leftShoulder')?.limits.z
      .max as number;
    const k = keys([0, 0], [0.5, max], [0.6, max], [1.1, 0]);
    expect(checkRange(k)).toBe(3);
    for (let i = 0; i <= 100; i += 1) {
      near(interpolateChannel(k, 0.5 + i * 0.001), max, 1e-9);
    }
    near(interpolateChannel(k, 0.55), max, 1e-9);
    near(interpolateChannel(k, 0.25), max / 2, 1e-9);
    near(interpolateChannel(k, 0.85), max / 2, 1e-9);
  });

  it('FIGURE-6.3: random channels stay within their two keys at every 1 ms', () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let channels = 0;
    let segments = 0;
    for (let c = 0; c < 100; c += 1) {
      const n = 3 + Math.floor(rand() * 6);
      const k: ChannelKey[] = [];
      let time = 0;
      let value = 0;
      for (let i = 0; i < n; i += 1) {
        if (i > 0) {
          time += Math.round((0.05 + rand() * 1.95) * 1000) / 1000;
          value = rand() < 0.25 ? value : -100 + rand() * 200;
        } else {
          value = -100 + rand() * 200;
        }
        k.push({ time, value });
      }
      segments += checkRange(k, `random ${c}`);
      channels += 1;
    }
    expect(channels).toBe(100);
    expect(segments).toBeGreaterThan(400);
  });
});
