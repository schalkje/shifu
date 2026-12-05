// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName, Vec3 } from '../skeleton/types';
import { TEST_WAVE } from '../movements/test-wave';
import {
  deepFreeze,
  distance,
  kneeFlexionDeg,
  maxPoseDifference,
  mulberry32,
  peakJointSpeed,
  restPositions,
  rotateAboutAxis,
  sampleMovement,
  sampleTimes,
} from '../testing/helpers';

const close = (a: number[], b: number[], tolerance = 1e-12) => {
  expect(a.length).toBe(b.length);
  a.forEach((v, i) => {
    expect(Math.abs(v - b[i])).toBeLessThanOrEqual(tolerance);
  });
};

describe('the sampling helper', () => {
  it('FIGURE-4.1: sampleTimes(1, 0.25) is 0, 0.25, 0.5, 0.75, 1', () => {
    close(sampleTimes(1, 0.25), [0, 0.25, 0.5, 0.75, 1]);
  });

  it('FIGURE-4.1: sampleTimes(1, 0.3) ends with the duration', () => {
    close(sampleTimes(1, 0.3), [0, 0.3, 0.6, 0.9, 1]);
  });

  it('FIGURE-4.1: sampleTimes(12, 0.01) has 1201 times, the last exactly 12', () => {
    const times = sampleTimes(12, 0.01);
    expect(times.length).toBe(1201);
    expect(times[0]).toBe(0);
    expect(times[1200]).toBe(12);
    expect(sampleTimes(12, 0.001).length).toBe(12001);
  });

  it('FIGURE-4.1: extra times inside the range are merged, sorted and de-duplicated', () => {
    close(sampleTimes(1, 0.25, [0.6, 0.5, 0.5 + 1e-13, 3, -1]), [0, 0.25, 0.5, 0.6, 0.75, 1]);
  });

  it('FIGURE-4.1: sampleMovement evaluates and runs forward kinematics at every time', () => {
    const samples = sampleMovement(TEST_WAVE, STICK_PLUS_SKELETON, 0.01);
    expect(samples.length).toBe(401);
    expect(samples[400].t).toBe(4);
    expect(Object.keys(samples[0].world).length).toBe(22);
    expect(samples[200].pose.root.x).toBeCloseTo(0.03, 12);
  });

  it('FIGURE-4.1: rotateAboutAxis rotates right-handed by the written formulas', () => {
    const near = (a: Vec3, b: Vec3) => expect(distance(a, b)).toBeLessThanOrEqual(1e-12);
    near(rotateAboutAxis({ x: 0, y: 1, z: 0 }, 'x', 90), { x: 0, y: 0, z: 1 });
    near(rotateAboutAxis({ x: 0, y: 0, z: 1 }, 'y', 90), { x: 1, y: 0, z: 0 });
    near(rotateAboutAxis({ x: 1, y: 0, z: 0 }, 'z', 90), { x: 0, y: 1, z: 0 });
    near(rotateAboutAxis({ x: 1, y: 2, z: 3 }, 'z', 180), { x: -1, y: -2, z: 3 });
  });

  it('FIGURE-4.1: kneeFlexionDeg is 0 for a straight leg and 90 for a right-angled one', () => {
    const t = (x: number, y: number, z: number) => ({
      position: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    const straight = {
      leftHip: t(0, 1, 0),
      leftKnee: t(0, 0.5, 0),
      leftAnkle: t(0, 0, 0),
      rightHip: t(0, 1, 0),
      rightKnee: t(0, 0.5, 0),
      rightAnkle: t(0.5, 0.5, 0),
    };
    expect(Math.abs(kneeFlexionDeg(straight, 'left'))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(kneeFlexionDeg(straight, 'right') - 90)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-4.1: peakJointSpeed finds the fastest joint over consecutive samples', () => {
    const rest = restPositions(STICK_PLUS_SKELETON);
    const world = (dx: number) => {
      const out = {} as Record<StickPlusJointName, { position: Vec3; rotation: never }>;
      for (const name of Object.keys(rest) as StickPlusJointName[]) {
        out[name] = {
          position: name === 'nose' ? { x: dx, y: 0, z: 0 } : rest[name],
          rotation: undefined as never,
        };
      }
      return out;
    };
    const pose: Pose<StickPlusJointName> = { root: { x: 0, y: 0, z: 0 }, rotations: {} };
    const samples = [0, 0.01, 0.02].map((t, i) => ({
      t,
      pose,
      world: world([0, 0.002, 0.003][i]),
    }));
    // 2 mm in 10 ms is 0.2 m/s, then 1 mm in 10 ms.
    expect(Math.abs(peakJointSpeed(samples) - 0.2)).toBeLessThanOrEqual(1e-12);
  });

  it('FIGURE-4.1: maxPoseDifference takes the largest root and angle difference', () => {
    const a: Pose<StickPlusJointName> = {
      root: { x: 0, y: 0, z: 0 },
      rotations: { neck: { x: 1, y: 2, z: 3 } },
    };
    const b: Pose<StickPlusJointName> = {
      root: { x: 0.5, y: 0, z: 0 },
      rotations: { neck: { x: 1, y: 2, z: 3.25 }, head: { x: -0.75, y: 0, z: 0 } },
    };
    expect(maxPoseDifference(a, b)).toBe(0.75);
    expect(maxPoseDifference(a, a)).toBe(0);
  });

  it('FIGURE-4.1: mulberry32 is seeded, in [0, 1) and not constant', () => {
    const one = mulberry32(1);
    const two = mulberry32(1);
    const values = Array.from({ length: 1000 }, () => one());
    expect(values).toEqual(Array.from({ length: 1000 }, () => two()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new Set(values).size).toBeGreaterThan(990);
    expect(values[0]).not.toBe(mulberry32(2)());
  });

  it('FIGURE-4.1: deepFreeze freezes nested objects and arrays', () => {
    const frozen = deepFreeze({ a: { b: [1, { c: 2 }] } });
    expect(Object.isFrozen(frozen.a.b[1])).toBe(true);
    expect(Object.isFrozen(frozen.a.b)).toBe(true);
    expect(() => {
      (frozen.a as { b: unknown }).b = 1;
    }).toThrow();
  });
});
