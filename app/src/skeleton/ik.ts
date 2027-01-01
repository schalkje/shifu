/**
 * The analytic two-bone inverse kinematics solver (decision 4 of
 * `docs/changes/5-stick-plus-figure/design.md`; FIGURE-7).
 *
 * Given a chain start > mid > end, where mid is a hinge, it sets:
 * 1. the hinge angle of mid, so the distance from start to end equals the
 *    distance from start to the target (law of cosines);
 * 2. the rotation of start, so the chain points at the target and bends
 *    towards the pole;
 * 3. the rotation of end, so its world orientation is the goal's.
 *
 * Units follow `types.ts`: metres and degrees. The solver works for any
 * skeleton; it knows nothing of legs, feet or movements. It does not clamp to
 * the joint limits.
 */

import {
  QUAT_IDENTITY,
  quatConjugate,
  quatFromEulerDeg,
  quatFromFrames,
  quatMultiply,
  quatNormalize,
  quatRotate,
  quatToEulerDeg,
  radToDeg,
} from '../math/quat';
import { add, cross, dot, length, normalize, scale, subtract, type Vec3 } from '../math/vec3';
import { forwardKinematics } from './skeleton';
import type {
  Axis,
  EulerDeg,
  HingeDef,
  JointDef,
  Pose,
  Skeleton,
  SolveTwoBoneIkFn,
  TwoBoneIkGoal,
} from './types';

/**
 * A target closer than this fraction of the full reach to it counts as at
 * full reach, so the chain is exactly straight there (the knee angle would
 * otherwise come out as the square root of rounding error).
 */
const FULL_REACH_TOLERANCE = 1e-12;

const UNIT_AXES: Readonly<Record<Axis, Vec3>> = {
  x: { x: 1, y: 0, z: 0 },
  y: { x: 0, y: 1, z: 0 },
  z: { x: 0, y: 0, z: 1 },
};

/** Euler angles with only `axis` set, to `deg` degrees. */
function hingeEuler(axis: Axis, deg: number): EulerDeg {
  return { x: 0, y: 0, z: 0, [axis]: deg };
}

/** Any unit vector perpendicular to the unit vector `v`. */
function perpendicular(v: Vec3): Vec3 {
  const helper: Vec3 = Math.abs(v.x) < 0.9 ? UNIT_AXES.x : UNIT_AXES.y;
  return normalize(cross(v, helper));
}

function findJoint<J extends string>(skeleton: Skeleton<J>, name: J): JointDef<J> {
  const joint = skeleton.joints.find((j) => j.name === name);
  if (joint === undefined) {
    throw new Error(`Unknown joint ${name}`);
  }
  return joint;
}

/**
 * The chain's geometry in start's local frame, which does not depend on the
 * target. With `u` and `v` the parts of the two rest offsets perpendicular to
 * the hinge axis `h`, the squared distance from start to end at hinge angle
 * `t` is `base + 2 * c * cos(t - t0)`.
 */
interface ChainGeometry {
  readonly upper: Vec3;
  readonly lower: Vec3;
  readonly hinge: HingeDef;
  readonly h: Vec3;
  readonly base: number;
  readonly c: number;
  readonly t0: number;
  /** `+1` or `-1`: which side of the line start to end the mid joint lies on when bent. */
  readonly side: number;
}

function chainGeometry(upper: Vec3, lower: Vec3, hinge: HingeDef): ChainGeometry {
  const h = UNIT_AXES[hinge.axis];
  const upperAlong = dot(upper, h);
  const lowerAlong = dot(lower, h);
  const u = subtract(upper, scale(h, upperAlong));
  const v = subtract(lower, scale(h, lowerAlong));
  const a = dot(u, v);
  const b = dot(u, cross(h, v));
  const c = Math.hypot(a, b);
  const t0 = Math.atan2(b, a);
  const base = dot(upper, upper) + dot(lower, lower) + 2 * upperAlong * lowerAlong;

  // The side the mid joint bends to, from the chain bent by a quarter turn:
  // it is the same for every bend between straight and fully folded.
  const bent = endInStartFrame(upper, lower, hinge, t0 + (hinge.flexion * Math.PI) / 2);
  const bentDir = normalize(bent);
  const midOff = subtract(upper, scale(bentDir, dot(upper, bentDir)));
  const side = dot(midOff, cross(h, bentDir)) < 0 ? -1 : 1;
  return { upper, lower, hinge, h, base, c, t0, side };
}

/** The end joint's position in start's local frame at hinge angle `t` (radians). */
function endInStartFrame(upper: Vec3, lower: Vec3, hinge: HingeDef, t: number): Vec3 {
  const midLocal = quatFromEulerDeg(hingeEuler(hinge.axis, radToDeg(t)));
  return add(upper, quatRotate(midLocal, lower));
}

/**
 * The bend from straight, in radians in `[0, pi]`, that puts the end at
 * `distance` from start; 0 at or beyond full reach, pi at or below the
 * shortest reach.
 */
function bendFor(geometry: ChainGeometry, distance: number): number {
  const { base, c } = geometry;
  if (c === 0) {
    return 0;
  }
  const reachMax = Math.sqrt(base + 2 * c);
  const reachMin = Math.sqrt(Math.max(0, base - 2 * c));
  if (distance >= reachMax * (1 - FULL_REACH_TOLERANCE)) {
    return 0;
  }
  if (distance <= reachMin) {
    return Math.PI;
  }
  // (1 - cos bend) / 2, written as a product so it stays accurate when the
  // chain is nearly straight.
  const s = Math.min(1, Math.max(0, ((reachMax - distance) * (reachMax + distance)) / (4 * c)));
  return 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

/**
 * Solves the two-bone chain of `goal` (see `SolveTwoBoneIkFn` in `types.ts`).
 * The returned pose is a copy of `pose` with only the start, mid and end
 * rotations replaced; the angles are standard XYZ Euler angles (middle angle
 * in `[-90, 90]`), finite for every target, and not clamped to the limits.
 */
export const solveTwoBoneIk: SolveTwoBoneIkFn = <J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
  goal: TwoBoneIkGoal<J>,
): Pose<J> => {
  const { start, mid, end } = goal.chain;
  const startDef = findJoint(skeleton, start);
  const midDef = findJoint(skeleton, mid);
  const endDef = findJoint(skeleton, end);
  if (midDef.parent !== start || endDef.parent !== mid) {
    throw new Error(`${start} > ${mid} > ${end} is not a chain of parent and child`);
  }
  if (midDef.hinge === undefined) {
    throw new Error(`${mid} has no hinge`);
  }
  const geometry = chainGeometry(midDef.offset, endDef.offset, midDef.hinge);

  const world = forwardKinematics(skeleton, pose);
  const startPos = world[start].position;
  const parentRot = startDef.parent === null ? QUAT_IDENTITY : world[startDef.parent].rotation;

  // 1. The hinge angle.
  const toTarget = subtract(goal.target, startPos);
  const distance = length(toTarget);
  const t = geometry.t0 + geometry.hinge.flexion * bendFor(geometry, distance);
  const midEuler = hingeEuler(geometry.hinge.axis, radToDeg(t));

  // 2. The start rotation: map the local frame (start to end, hinge axis) onto
  // the world frame (start to target, pole side).
  const endLocal = endInStartFrame(geometry.upper, geometry.lower, geometry.hinge, t);
  const a1 = normalize(endLocal);
  let a2 = normalize(subtract(geometry.h, scale(a1, dot(geometry.h, a1))));
  if (length(a2) === 0) {
    a2 = perpendicular(a1);
  }
  const a3 = cross(a1, a2);

  let b1 =
    distance > 0 ? scale(toTarget, 1 / distance) : normalize(quatRotate(world[start].rotation, a1));
  if (length(b1) === 0) {
    b1 = perpendicular(a1);
  }
  let poleSide = normalize(subtract(goal.pole, scale(b1, dot(goal.pole, b1))));
  if (length(poleSide) === 0) {
    poleSide = perpendicular(b1);
  }
  // In the local frame the mid joint lies towards `-side * a3`; it must lie
  // towards the pole in the world.
  const b3 = scale(poleSide, -geometry.side);
  const b2 = cross(b3, b1);
  const startWorld = quatFromFrames([a1, a2, a3], [b1, b2, b3]);
  const startEuler = quatToEulerDeg(quatMultiply(quatConjugate(parentRot), startWorld));

  // 3. The end rotation, from the orientations forward kinematics will build.
  const midWorld = quatMultiply(
    quatMultiply(parentRot, quatFromEulerDeg(startEuler)),
    quatFromEulerDeg(midEuler),
  );
  const endEuler = quatToEulerDeg(
    quatMultiply(quatConjugate(midWorld), quatNormalize(goal.endRotation)),
  );

  const rotations: Partial<Record<J, EulerDeg>> = { ...pose.rotations };
  rotations[start] = startEuler;
  rotations[mid] = midEuler;
  rotations[end] = endEuler;
  return { root: pose.root, rotations, ...(pose.hands && { hands: pose.hands }) };
};
