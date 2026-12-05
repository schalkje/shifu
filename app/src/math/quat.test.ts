// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  QUAT_IDENTITY,
  type Quat,
  quatConjugate,
  quatFromEulerDeg,
  quatLength,
  quatMultiply,
  quatRotate,
  quatToEulerDeg,
} from './quat';
import { type Vec3, vec3 } from './vec3';

function expectVec(actual: Vec3, expected: Vec3, digits = 12) {
  expect(actual.x).toBeCloseTo(expected.x, digits);
  expect(actual.y).toBeCloseTo(expected.y, digits);
  expect(actual.z).toBeCloseTo(expected.z, digits);
}

/** Two quaternions are the same rotation when they are equal or opposite. */
function expectSameRotation(a: Quat, b: Quat, tolerance: number) {
  const sign = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1;
  expect(Math.abs(a.x - sign * b.x)).toBeLessThan(tolerance);
  expect(Math.abs(a.y - sign * b.y)).toBeLessThan(tolerance);
  expect(Math.abs(a.z - sign * b.z)).toBeLessThan(tolerance);
  expect(Math.abs(a.w - sign * b.w)).toBeLessThan(tolerance);
}

describe('quat', () => {
  it('math: a quarter turn about each axis moves the unit vectors right-handed', () => {
    expectVec(quatRotate(quatFromEulerDeg({ x: 90, y: 0, z: 0 }), vec3(0, 1, 0)), vec3(0, 0, 1));
    expectVec(quatRotate(quatFromEulerDeg({ x: 0, y: 90, z: 0 }), vec3(0, 0, 1)), vec3(1, 0, 0));
    expectVec(quatRotate(quatFromEulerDeg({ x: 0, y: 0, z: 90 }), vec3(1, 0, 0)), vec3(0, 1, 0));
  });

  it('math: Euler XYZ order applies the z turn first and the x turn last', () => {
    // (90, 90, 0): the y turn takes (0,1,0) to itself, then the x turn takes it to (0,0,1).
    // A Z, Y, X composition would give (1, 0, 0).
    const q = quatFromEulerDeg({ x: 90, y: 90, z: 0 });
    expectVec(quatRotate(q, vec3(0, 1, 0)), vec3(0, 0, 1));
  });

  it('math: all-zero Euler angles give exactly the identity', () => {
    expect(quatFromEulerDeg({ x: 0, y: 0, z: 0 })).toEqual(QUAT_IDENTITY);
  });

  it('math: a quaternion times its conjugate is the identity and products stay unit length', () => {
    const q = quatFromEulerDeg({ x: 30, y: -45, z: 60 });
    const r = quatFromEulerDeg({ x: -70, y: 20, z: 110 });
    const id = quatMultiply(q, quatConjugate(q));
    expect(id.x).toBeCloseTo(0, 12);
    expect(id.y).toBeCloseTo(0, 12);
    expect(id.z).toBeCloseTo(0, 12);
    expect(id.w).toBeCloseTo(1, 12);
    expect(quatLength(q)).toBeCloseTo(1, 12);
    expect(quatLength(quatMultiply(q, r))).toBeCloseTo(1, 12);
  });

  it('math: Euler angles survive a round trip through a quaternion', () => {
    const e = quatToEulerDeg(quatFromEulerDeg({ x: 30, y: -45, z: 60 }));
    expect(e.x).toBeCloseTo(30, 9);
    expect(e.y).toBeCloseTo(-45, 9);
    expect(e.z).toBeCloseTo(60, 9);
  });

  it('math: at gimbal lock the angles may differ but rebuild the same rotation', () => {
    for (const original of [
      { x: 30, y: 90, z: 60 },
      { x: -20, y: -90, z: 15 },
    ]) {
      const q = quatFromEulerDeg(original);
      const back = quatToEulerDeg(q);
      expect(Number.isFinite(back.x + back.y + back.z)).toBe(true);
      expectSameRotation(quatFromEulerDeg(back), q, 1e-9);
    }
  });
});
