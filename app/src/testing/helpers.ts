/**
 * Test helpers for the pure layers (math, skeleton, animation, movements).
 *
 * Pure: no DOM, no Three.js. The helpers use their own oracles (written out
 * rotation formulas, summed rest offsets), never the layer under test's
 * quaternion code, so a test that uses them can still catch a wrong layer.
 * See docs/changes/5-stick-plus-figure/test-design.md ("Sampling helper").
 */

import { evaluate } from '../animation/evaluate';
import type { Movement } from '../animation/types';
import { handsOf } from '../skeleton/hands';
import { forwardKinematics } from '../skeleton/skeleton';
import {
  HAND_SHAPES,
  type HandWeights,
  type Pose,
  type PoseHands,
  type Skeleton,
  type StickPlusJointName,
  type Vec3,
  type WorldTransforms,
} from '../skeleton/types';

/** One sample of a movement: the time, the pose, and the world transforms. */
export interface MovementSample<J extends string> {
  readonly t: number;
  readonly pose: Pose<J>;
  readonly world: WorldTransforms<J>;
}

const TIME_EPSILON = 1e-9;
const MERGE_EPSILON = 1e-12;

/**
 * The sample times of a movement of `duration` seconds every `stepS`: `i *
 * stepS` for `i = 0..floor(duration / stepS)` (computed, not accumulated), then
 * `duration` itself as the last time. `extra` times inside `[0, duration]` are
 * merged, sorted and de-duplicated within 1e-12.
 */
export function sampleTimes(
  duration: number,
  stepS: number,
  extra: readonly number[] = [],
): number[] {
  const n = Math.floor(duration / stepS + TIME_EPSILON);
  const times: number[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i * stepS;
    // A time within the epsilon of the end is the end, so the last time is exact.
    times.push(Math.abs(t - duration) <= TIME_EPSILON ? duration : t);
  }
  if (times[times.length - 1] < duration - TIME_EPSILON) {
    times.push(duration);
  }
  for (const t of extra) {
    if (t >= 0 && t <= duration) {
      times.push(t);
    }
  }
  times.sort((a, b) => a - b);
  const merged: number[] = [];
  for (const t of times) {
    if (merged.length === 0 || t - merged[merged.length - 1] > MERGE_EPSILON) {
      merged.push(t);
    }
  }
  return merged;
}

/** Evaluates a movement at every sample time and runs forward kinematics on each pose. */
export function sampleMovement<J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  stepS: number,
  extra: readonly number[] = [],
): MovementSample<J>[] {
  return sampleTimes(movement.duration, stepS, extra).map((t) => {
    const pose = evaluate(movement, skeleton, t);
    return { t, pose, world: forwardKinematics(skeleton, pose) };
  });
}

/** The distance between two points. */
export function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * The knee bend in degrees, from world positions: `180 - angle(hip - knee,
 * ankle - knee)`. 0 is a straight leg.
 */
export function kneeFlexionDeg(
  world: WorldTransforms<
    'leftHip' | 'leftKnee' | 'leftAnkle' | 'rightHip' | 'rightKnee' | 'rightAnkle'
  >,
  side: 'left' | 'right',
): number {
  const hip = world[`${side}Hip`].position;
  const knee = world[`${side}Knee`].position;
  const ankle = world[`${side}Ankle`].position;
  const a = { x: hip.x - knee.x, y: hip.y - knee.y, z: hip.z - knee.z };
  const b = { x: ankle.x - knee.x, y: ankle.y - knee.y, z: ankle.z - knee.z };
  const cos =
    (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z));
  const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  return 180 - angle;
}

/**
 * The largest `|P(i+1) - P(i)| / (t(i+1) - t(i))` over all joints and all
 * consecutive pairs of samples, in m/s.
 */
export function peakJointSpeed<J extends string>(samples: readonly MovementSample<J>[]): number {
  let peak = 0;
  for (let i = 0; i + 1 < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[i + 1];
    const dt = b.t - a.t;
    for (const joint of Object.keys(a.world) as J[]) {
      peak = Math.max(peak, distance(a.world[joint].position, b.world[joint].position) / dt);
    }
  }
  return peak;
}

/**
 * The largest absolute difference over the root components and every Euler
 * angle of every joint of two poses. A joint missing from a pose counts as 0.
 */
export function maxPoseDifference<J extends string>(a: Pose<J>, b: Pose<J>): number {
  let max = 0;
  for (const axis of ['x', 'y', 'z'] as const) {
    max = Math.max(max, Math.abs(a.root[axis] - b.root[axis]));
  }
  const joints = new Set([...Object.keys(a.rotations), ...Object.keys(b.rotations)]) as Set<J>;
  for (const joint of joints) {
    const ea = a.rotations[joint];
    const eb = b.rotations[joint];
    for (const axis of ['x', 'y', 'z'] as const) {
      max = Math.max(max, Math.abs((ea?.[axis] ?? 0) - (eb?.[axis] ?? 0)));
    }
  }
  return max;
}

/** Seeded random numbers in `[0, 1)` (mulberry32). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Freezes an object and everything it holds, and returns it. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) {
      deepFreeze(inner);
    }
  }
  return value;
}

/**
 * `v` rotated by `deg` degrees about the world axis `axis`, right-handed, by
 * the written-out formulas:
 * `rotX = (x, y cos - z sin, y sin + z cos)`,
 * `rotY = (x cos + z sin, y, -x sin + z cos)`,
 * `rotZ = (x cos - y sin, x sin + y cos, z)`.
 */
export function rotateAboutAxis(v: Vec3, axis: 'x' | 'y' | 'z', deg: number): Vec3 {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  switch (axis) {
    case 'x':
      return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
    case 'y':
      return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
    case 'z':
      return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z };
  }
}

/**
 * The rest positions of a skeleton: the sum of the rest offsets along each
 * joint's chain of parents, computed without forward kinematics.
 */
export function restPositions<J extends string>(skeleton: Skeleton<J>): Record<J, Vec3> {
  const result = {} as Record<J, Vec3>;
  for (const joint of skeleton.joints) {
    const base: Vec3 = joint.parent === null ? { x: 0, y: 0, z: 0 } : result[joint.parent];
    result[joint.name] = {
      x: base.x + joint.offset.x,
      y: base.y + joint.offset.y,
      z: base.z + joint.offset.z,
    };
  }
  return result;
}

/** Every strict descendant of `joint`, from the skeleton's parent links. */
export function descendantsOf<J extends string>(skeleton: Skeleton<J>, joint: J): J[] {
  const result: J[] = [];
  for (const candidate of skeleton.joints) {
    let parent = candidate.parent;
    while (parent !== null) {
      if (parent === joint) {
        result.push(candidate.name);
        break;
      }
      parent = skeleton.joints.find((j) => j.name === parent)?.parent ?? null;
    }
  }
  return result;
}

/** The weights of a hand as the test design writes them: the shapes left out are 0. */
export function weightsOf(part: Partial<HandWeights>): HandWeights {
  return { relaxed: 0, settled: 0, fist: 0, hook: 0, ...part };
}

/** The greatest difference of a weight of the hands of two poses (`handsOf`). */
export function maxHandDifference(
  a: { readonly hands?: PoseHands },
  b: { readonly hands?: PoseHands },
): number {
  let max = 0;
  for (const hand of ['left', 'right'] as const) {
    for (const shape of HAND_SHAPES) {
      max = Math.max(max, Math.abs(handsOf(a)[hand][shape] - handsOf(b)[hand][shape]));
    }
  }
  return max;
}

/** Movement H of the test design of #98: hand shapes alone, no angles and no steps. */
export const HANDS_H: Movement<StickPlusJointName> = deepFreeze({
  name: 'H',
  duration: 4,
  keyframes: [
    { time: 0, hands: { left: 'relaxed', right: 'fist' } },
    { time: 2, hands: { left: 'settled' } },
    { time: 4, hands: { left: 'hook', right: 'hook' } },
  ],
});

/**
 * The palm normal along the direction from the elbow to the wrist: 0 for a straight
 * wrist, above 0 for a seated one (the `seat` of the test design of #98).
 */
export function seatOf(palm: Vec3, elbow: Vec3, wrist: Vec3): number {
  return (
    (palm.x * (wrist.x - elbow.x) + palm.y * (wrist.y - elbow.y) + palm.z * (wrist.z - elbow.z)) /
    distance(wrist, elbow)
  );
}
