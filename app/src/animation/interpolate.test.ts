// @vitest-environment node
import { describe, expect, it } from 'vitest';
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

  it('FIGURE-6.1: the tangent at an inner key is the Catmull-Rom one, and zero at the ends', () => {
    const k = keys([0, 0], [1, 10], [3, 50]);
    // (50 - 0) / (3 - 0) at the inner key; no jump in velocity across it.
    expect(Math.abs(slope(k, 1) - 50 / 3)).toBeLessThan(1e-5);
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
    expect(Math.abs(slope(k, 1) - 10)).toBeLessThan(1e-5);
  });

  it('FIGURE-6.1: the curve is not the straight line between two keys', () => {
    // A linear interpolation of (0,0) (1,10) would give 2.5 at t = 0.25; the eased curve is lower.
    const k = keys([0, 0], [1, 10], [3, 50]);
    expect(interpolateChannel(k, 0.25)).toBeLessThan(2.0);
    expect(interpolateChannel(k, 0.25)).toBeGreaterThan(0);
  });
});
