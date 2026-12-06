/**
 * 3D vector helpers for the math layer.
 *
 * Pure functions on plain `{ x, y, z }` objects: they never mutate their
 * arguments and always return a new object. Units are whatever the caller's
 * are (metres for positions in Shifu); the helpers do not care.
 *
 * The math layer depends on nothing, so `Vec3` is declared here. It is
 * structurally identical to the skeleton layer's `Vec3`, so TypeScript treats
 * the two as the same type.
 */

/** A 3D vector: a position or a direction, by context. */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The zero vector. */
export const ZERO_VEC3: Vec3 = { x: 0, y: 0, z: 0 };

/** Builds a vector from its components. */
export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

/** `a + b`. */
export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

/** `a - b`. */
export function subtract(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

/** `v * s` for a scalar `s`. */
export function scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

/** The dot product `a . b`. */
export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** The right-handed cross product `a x b`: `cross(x, y)` is `z`. */
export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/** The Euclidean length `|v|`. */
export function length(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

/** The distance `|a - b|`. */
export function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * `v` scaled to length 1. The zero vector (length 0) is returned as the zero
 * vector, never as NaN.
 */
export function normalize(v: Vec3): Vec3 {
  const len = length(v);
  if (len === 0) {
    return ZERO_VEC3;
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}
