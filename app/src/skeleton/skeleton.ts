/**
 * Forward kinematics, bones and direction vectors of a skeleton (decision 1
 * of `docs/changes/5-stick-plus-figure/design.md`; FIGURE-2, 3 and 4).
 *
 * Units and axes follow `types.ts`: metres, degrees, y up, the figure facing
 * +z. The functions work for any skeleton and ignore joint limits: only
 * `clampToLimits` in `limits.ts` applies them.
 */

import { QUAT_IDENTITY, quatFromEulerDeg, quatMultiply, quatRotate } from '../math/quat';
import { add, length, normalize } from '../math/vec3';
import type {
  Bone,
  BonesFn,
  DirectionVectorsFn,
  ForwardKinematicsFn,
  Pose,
  Skeleton,
  Vec3,
  WorldTransform,
  WorldTransforms,
} from './types';

/**
 * The world transform of every joint for a pose. Joints are visited in the
 * skeleton's order (parents first). A joint's world orientation is its
 * parent's world orientation times its own local rotation (from its Euler
 * angles, identity when absent from the pose); its world position is its
 * parent's world position plus its rest offset rotated by the parent's world
 * orientation. The root's position is its rest offset plus `pose.root`.
 *
 * Bone lengths are therefore the rest offsets' lengths in every pose, and a
 * joint's rotation moves only its descendants. The pose is not mutated.
 */
export const forwardKinematics: ForwardKinematicsFn = <J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
): WorldTransforms<J> => {
  const world = {} as Record<J, WorldTransform>;
  for (const joint of skeleton.joints) {
    const euler = pose.rotations[joint.name];
    const local = euler === undefined ? QUAT_IDENTITY : quatFromEulerDeg(euler);
    if (joint.parent === null) {
      world[joint.name] = { position: add(joint.offset, pose.root), rotation: local };
      continue;
    }
    const parent: WorldTransform | undefined = world[joint.parent];
    if (parent === undefined) {
      throw new Error(`Joint ${joint.name} comes before its parent ${joint.parent}`);
    }
    world[joint.name] = {
      position: add(parent.position, quatRotate(parent.rotation, joint.offset)),
      rotation: quatMultiply(parent.rotation, local),
    };
  }
  return world;
};

/**
 * Every bone of a skeleton, in joint order: one per non-root joint, from its
 * parent to it, with the rest length in metres.
 */
export const bones: BonesFn = <J extends string>(skeleton: Skeleton<J>): readonly Bone<J>[] => {
  const result: Bone<J>[] = [];
  for (const joint of skeleton.joints) {
    if (joint.parent !== null) {
      result.push({ parent: joint.parent, child: joint.name, length: length(joint.offset) });
    }
  }
  return result;
};

/**
 * The world direction vectors of a skeleton's directions, unit length: each
 * direction's local axis rotated by its joint's world orientation.
 */
export const directionVectors: DirectionVectorsFn = <J extends string, D extends string>(
  skeleton: Skeleton<J, D>,
  transforms: WorldTransforms<J>,
): Readonly<Record<D, Vec3>> => {
  const result = {} as Record<D, Vec3>;
  for (const name of Object.keys(skeleton.directions) as D[]) {
    const direction = skeleton.directions[name];
    const transform = transforms[direction.joint];
    result[name] = normalize(quatRotate(transform.rotation, direction.axis));
  }
  return result;
};
