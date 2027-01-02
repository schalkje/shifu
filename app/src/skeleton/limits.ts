/**
 * Clamping a pose to the joint limits (decision 3 of
 * `docs/changes/5-stick-plus-figure/design.md`; FIGURE-5).
 *
 * Angles are in degrees, per local Euler axis. Forward kinematics and the
 * two-bone solver do not clamp; the animation layer calls this after
 * interpolation.
 */

import type { AngleRange, ClampToLimitsFn, EulerDeg, JointLimits, Pose, Skeleton } from './types';

/** `value` limited to `[range.min, range.max]`; a value within is returned as is. */
function clampAngle(value: number, range: AngleRange): number {
  if (value < range.min) {
    return range.min;
  }
  if (value > range.max) {
    return range.max;
  }
  return value;
}

function clampEuler(euler: EulerDeg, limits: JointLimits): EulerDeg {
  return {
    x: clampAngle(euler.x, limits.x),
    y: clampAngle(euler.y, limits.y),
    z: clampAngle(euler.z, limits.z),
  };
}

/**
 * A copy of the pose with every Euler angle clamped to its joint's limit on
 * that axis. An angle within its limits is returned exactly; an angle beyond
 * takes the limit. Joints absent from the pose stay absent, joints the
 * skeleton does not know are copied unchanged, and the root translation and the
 * hands are returned unchanged. The pose is not mutated.
 */
export const clampToLimits: ClampToLimitsFn = <J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
): Pose<J> => {
  const limits = new Map<string, JointLimits>();
  for (const joint of skeleton.joints) {
    limits.set(joint.name, joint.limits);
  }
  const rotations: Partial<Record<J, EulerDeg>> = {};
  for (const name of Object.keys(pose.rotations) as J[]) {
    const euler = pose.rotations[name];
    const jointLimits = limits.get(name);
    rotations[name] =
      euler === undefined || jointLimits === undefined ? euler : clampEuler(euler, jointLimits);
  }
  return { root: pose.root, rotations, ...(pose.hands && { hands: pose.hands }) };
};
