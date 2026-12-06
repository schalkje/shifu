// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { add, cross, distance, dot, length, normalize, scale, subtract, vec3 } from './vec3';

const A = vec3(1, 2, 3);
const B = vec3(-2, 0.5, 4);

function expectVec(actual: { x: number; y: number; z: number }, x: number, y: number, z: number) {
  expect(actual.x).toBeCloseTo(x, 12);
  expect(actual.y).toBeCloseTo(y, 12);
  expect(actual.z).toBeCloseTo(z, 12);
}

describe('vec3', () => {
  it('math: add, subtract, scale, dot, length and normalise match the closed forms', () => {
    expectVec(add(A, B), -1, 2.5, 7);
    expectVec(subtract(A, B), 3, 1.5, -1);
    expectVec(scale(A, -2), -2, -4, -6);
    expect(dot(A, B)).toBeCloseTo(-2 + 1 + 12, 12);
    expect(length(A)).toBeCloseTo(Math.sqrt(14), 12);
    expect(length(B)).toBeCloseTo(Math.sqrt(4 + 0.25 + 16), 12);
    expect(distance(A, B)).toBeCloseTo(Math.hypot(3, 1.5, 1), 12);
    const n = normalize(A);
    expectVec(n, 1 / Math.sqrt(14), 2 / Math.sqrt(14), 3 / Math.sqrt(14));
    expect(length(n)).toBeCloseTo(1, 12);
  });

  it('math: cross product is right-handed and matches the closed form', () => {
    expectVec(cross(vec3(1, 0, 0), vec3(0, 1, 0)), 0, 0, 1);
    expectVec(cross(vec3(0, 1, 0), vec3(0, 0, 1)), 1, 0, 0);
    expectVec(cross(vec3(0, 0, 1), vec3(1, 0, 0)), 0, 1, 0);
    // (1,2,3) x (-2,0.5,4) = (2*4 - 3*0.5, 3*(-2) - 1*4, 1*0.5 - 2*(-2))
    expectVec(cross(A, B), 6.5, -10, 4.5);
    expectVec(cross(B, A), -6.5, 10, -4.5);
  });

  it('math: operations do not mutate their arguments', () => {
    const a = Object.freeze({ x: 1, y: 2, z: 3 });
    const b = Object.freeze({ x: 4, y: 5, z: 6 });
    expect(() => {
      add(a, b);
      subtract(a, b);
      scale(a, 2);
      cross(a, b);
      normalize(a);
    }).not.toThrow();
    expect(a).toEqual({ x: 1, y: 2, z: 3 });
  });

  it('math: normalising the zero vector gives the zero vector, not NaN', () => {
    const n = normalize(vec3(0, 0, 0));
    expect(n.x).toBe(0);
    expect(n.y).toBe(0);
    expect(n.z).toBe(0);
  });
});
