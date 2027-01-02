/**
 * Blending between two poses of a movement (decisions 4 and 6 of
 * `docs/changes/20-guided-session/design.md`; FIGURE-16).
 *
 * Units follow `skeleton/types.ts`: metres and degrees. Like `evaluate.ts`,
 * it works for any skeleton and any movement and names no joint and no
 * movement.
 */

import { handsOf, handWeights } from '../skeleton/hands';
import {
  type EulerDeg,
  HAND_SHAPES,
  type HandWeights,
  type Pose,
  type Skeleton,
  type Vec3,
} from '../skeleton/types';
import { solveConstraints } from './evaluate';
import type { BlendPosesFn, Movement, PosesDifferFn } from './types';

/** Root components closer than this, in metres, are the same. */
const ROOT_TOLERANCE_M = 1e-6;

/** Angles closer than this, in degrees, are the same. */
const ANGLE_TOLERANCE_DEG = 1e-4;

/** Weights of a hand shape closer than this are the same. */
const WEIGHT_TOLERANCE = 1e-6;

/** The angles of a joint that a pose leaves out: its rest orientation. */
const REST_ANGLES: EulerDeg = Object.freeze({ x: 0, y: 0, z: 0 });

/** The per-component `a + (b - a) * w` of two triples. */
function mix(a: Vec3, b: Vec3, w: number): Vec3 {
  return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w };
}

/** The same of the weights of two hands. */
function mixHand(a: HandWeights, b: HandWeights, w: number): HandWeights {
  return handWeights((shape) => a[shape] + (b[shape] - a[shape]) * w);
}

/** Whether some component of two triples differs by more than `tolerance`. */
function exceeds(a: Vec3, b: Vec3, tolerance: number): boolean {
  return (
    Math.abs(a.x - b.x) > tolerance ||
    Math.abs(a.y - b.y) > tolerance ||
    Math.abs(a.z - b.z) > tolerance
  );
}

/** Whether the weight of some shape differs between two hands. */
function handsDiffer(a: HandWeights, b: HandWeights): boolean {
  return HAND_SHAPES.some((shape) => Math.abs(a[shape] - b[shape]) > WEIGHT_TOLERANCE);
}

/** The eased blend of two poses (see `BlendPosesFn` in `types.ts`). */
export const blendPoses: BlendPosesFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  from: Pose<J>,
  to: Pose<J>,
  u: number,
): Pose<J> => {
  if (!(u > 0)) {
    return from;
  }
  if (u >= 1) {
    return to;
  }
  const w = u * u * (3 - 2 * u);
  const rotations: Partial<Record<J, EulerDeg>> = {};
  for (const { name } of skeleton.joints) {
    rotations[name] = mix(
      from.rotations[name] ?? REST_ANGLES,
      to.rotations[name] ?? REST_ANGLES,
      w,
    );
  }
  const blended: Pose<J> = { root: mix(from.root, to.root, w), rotations };
  if (from.hands === undefined && to.hands === undefined) {
    return solveConstraints(movement, skeleton, blended);
  }
  const a = handsOf(from);
  const b = handsOf(to);
  const hands = { left: mixHand(a.left, b.left, w), right: mixHand(a.right, b.right, w) };
  return solveConstraints(movement, skeleton, { ...blended, hands });
};

/** Whether two poses differ (see `PosesDifferFn` in `types.ts`). */
export const posesDiffer: PosesDifferFn = <J extends string>(a: Pose<J>, b: Pose<J>): boolean => {
  if (exceeds(a.root, b.root, ROOT_TOLERANCE_M)) {
    return true;
  }
  const handsA = handsOf(a);
  const handsB = handsOf(b);
  if (handsDiffer(handsA.left, handsB.left) || handsDiffer(handsA.right, handsB.right)) {
    return true;
  }
  // Every joint either pose names; one that both leave out is equal.
  const joints = Object.keys({ ...a.rotations, ...b.rotations }) as J[];
  return joints.some((joint) =>
    exceeds(
      a.rotations[joint] ?? REST_ANGLES,
      b.rotations[joint] ?? REST_ANGLES,
      ANGLE_TOLERANCE_DEG,
    ),
  );
};
