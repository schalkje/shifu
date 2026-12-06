/**
 * Quaternion and Euler angle helpers for the math layer.
 *
 * Conventions:
 * - A `Quat` is a unit quaternion, Hamilton convention, `w` the scalar part.
 *   As an orientation it rotates vectors from a local frame into the parent
 *   (or world) frame: `v' = q * v * conj(q)`.
 * - Rotations are right-handed: a positive angle about an axis turns
 *   counter-clockwise when looking from the axis's positive end towards the
 *   origin.
 * - Euler angles are in degrees, XYZ order, intrinsic:
 *   `q = qx(x) * qy(y) * qz(z)`, the renderer's Euler order `'XYZ'`.
 * - Axis-angle angles are in radians.
 * - A rotation matrix is a row-major 3 by 3 array `[m11, m12, m13, m21, ...]`
 *   that maps column vectors: `v' = M v`.
 *
 * The math layer depends on nothing, so `Vec3`, `Quat` and `EulerDeg` are
 * declared here (or in `vec3.ts`), structurally identical to the skeleton
 * layer's types.
 */

import { add, cross, scale, type Vec3 } from './vec3';

/** A unit quaternion (Hamilton, `w` scalar). */
export interface Quat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

/** Euler angles in degrees, XYZ order (`q = qx * qy * qz`). */
export interface EulerDeg {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A row-major 3 by 3 rotation matrix. */
export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** The identity rotation. */
export const QUAT_IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };

/** Degrees to radians. */
export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Radians to degrees. */
export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** The Hamilton product `a * b`: rotate by `b` first, then by `a`. */
export function quatMultiply(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/** The conjugate, which for a unit quaternion is its inverse. */
export function quatConjugate(q: Quat): Quat {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

/** The quaternion's length (1 for a unit quaternion). */
export function quatLength(q: Quat): number {
  return Math.hypot(q.x, q.y, q.z, q.w);
}

/** `q` scaled to length 1; the zero quaternion becomes the identity. */
export function quatNormalize(q: Quat): Quat {
  const len = quatLength(q);
  if (len === 0) {
    return QUAT_IDENTITY;
  }
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

/** Rotates `v` by the unit quaternion `q`: `q * v * conj(q)`. */
export function quatRotate(q: Quat, v: Vec3): Vec3 {
  const u: Vec3 = { x: q.x, y: q.y, z: q.z };
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q.w)), cross(u, t));
}

/**
 * The rotation by `radians` about `axis`, right-handed. `axis` must be unit
 * length.
 */
export function quatFromAxisAngle(axis: Vec3, radians: number): Quat {
  const half = radians / 2;
  const s = Math.sin(half);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(half) };
}

/**
 * The rotation of Euler angles in degrees, XYZ order:
 * `qx(e.x) * qy(e.y) * qz(e.z)`. All zeros gives exactly the identity.
 */
export function quatFromEulerDeg(e: EulerDeg): Quat {
  const hx = degToRad(e.x) / 2;
  const hy = degToRad(e.y) / 2;
  const hz = degToRad(e.z) / 2;
  const c1 = Math.cos(hx);
  const s1 = Math.sin(hx);
  const c2 = Math.cos(hy);
  const s2 = Math.sin(hy);
  const c3 = Math.cos(hz);
  const s3 = Math.sin(hz);
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}

/** The rotation matrix of a unit quaternion. */
export function quatToRotationMatrix(q: Quat): Mat3 {
  const { x, y, z, w } = q;
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - z * w),
    2 * (x * z + y * w),
    2 * (x * y + z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z - x * w),
    2 * (x * z - y * w),
    2 * (y * z + x * w),
    1 - 2 * (x * x + y * y),
  ];
}

/**
 * The unit quaternion of a rotation matrix (orthonormal, determinant 1),
 * by Shepperd's method, which is accurate for every rotation.
 */
export function quatFromRotationMatrix(m: Mat3): Quat {
  const [m11, m12, m13, m21, m22, m23, m31, m32, m33] = m;
  const trace = m11 + m22 + m33;
  let q: Quat;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    q = { x: (m32 - m23) * s, y: (m13 - m31) * s, z: (m21 - m12) * s, w: 0.25 / s };
  } else if (m11 > m22 && m11 > m33) {
    const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
    q = { x: 0.25 * s, y: (m12 + m21) / s, z: (m13 + m31) / s, w: (m32 - m23) / s };
  } else if (m22 > m33) {
    const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
    q = { x: (m12 + m21) / s, y: 0.25 * s, z: (m23 + m32) / s, w: (m13 - m31) / s };
  } else {
    const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
    q = { x: (m13 + m31) / s, y: (m23 + m32) / s, z: 0.25 * s, w: (m21 - m12) / s };
  }
  return quatNormalize(q);
}

/**
 * The rotation that takes the orthonormal right-handed frame `from` to the
 * frame `to`: it maps `from[i]` onto `to[i]` for each `i`.
 */
export function quatFromFrames(
  from: readonly [Vec3, Vec3, Vec3],
  to: readonly [Vec3, Vec3, Vec3],
): Quat {
  const [a1, a2, a3] = from;
  const [b1, b2, b3] = to;
  const entry = (r: 'x' | 'y' | 'z', c: 'x' | 'y' | 'z'): number =>
    b1[r] * a1[c] + b2[r] * a2[c] + b3[r] * a3[c];
  return quatFromRotationMatrix([
    entry('x', 'x'),
    entry('x', 'y'),
    entry('x', 'z'),
    entry('y', 'x'),
    entry('y', 'y'),
    entry('y', 'z'),
    entry('z', 'x'),
    entry('z', 'y'),
    entry('z', 'z'),
  ]);
}

/**
 * Below this cosine of the middle (y) angle, the x and z axes are treated as
 * aligned (gimbal lock): x takes the whole turn about them and z is 0.
 */
const GIMBAL_COS = 1e-12;

/**
 * The Euler angles in degrees, XYZ order, of a rotation: the standard
 * decomposition, with `x` and `z` in `[-180, 180]` and the middle angle `y` in
 * `[-90, 90]`. `quatFromEulerDeg` of the result is the same rotation as `q`
 * (possibly as `-q`, which is the same rotation). At gimbal lock (`y` at
 * plus or minus 90) the split between `x` and `z` is not unique; `z` is then
 * 0.
 */
export function quatToEulerDeg(q: Quat): EulerDeg {
  const unit = quatNormalize(q);
  const [, , m13, , m22, m23, , m32, m33] = quatToRotationMatrix(unit);
  const cosY = Math.hypot(m23, m33);
  const y = Math.atan2(m13, cosY);
  const x = cosY > GIMBAL_COS ? Math.atan2(-m23, m33) : Math.atan2(m32, m22);
  // z from the rest of the rotation once x and y are taken out, so that the
  // angles rebuild `q` even close to gimbal lock.
  const xy = quatMultiply(
    quatFromAxisAngle({ x: 1, y: 0, z: 0 }, x),
    quatFromAxisAngle({ x: 0, y: 1, z: 0 }, y),
  );
  const rest = quatMultiply(quatConjugate(xy), unit);
  const sign = rest.w < 0 ? -1 : 1;
  const z = 2 * Math.atan2(sign * rest.z, sign * rest.w);
  return { x: radToDeg(x), y: radToDeg(y), z: radToDeg(z) };
}
