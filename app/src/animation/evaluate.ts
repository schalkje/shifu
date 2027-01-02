/**
 * Evaluating a movement into a pose (decisions 3 and 4 of
 * `docs/changes/5-stick-plus-figure/design.md`; FIGURE-6, 7, 11 and 13).
 * `blend.ts` uses the constraint step too (decision 4 of
 * `docs/changes/20-guided-session/design.md`). The movement's steps are solved
 * in `steps.ts`.
 *
 * Units follow `skeleton/types.ts`: metres and degrees, y up, the figure
 * facing +z; time in seconds. The engine works for any skeleton and any
 * movement: it reads channels, constraints and steps from the data and names no
 * joint and no movement.
 */

import { quatFromEulerDeg } from '../math/quat';
import { ZERO_VEC3 } from '../math/vec3';
import { handWeights, RELAXED_HANDS } from '../skeleton/hands';
import { solveTwoBoneIk } from '../skeleton/ik';
import { clampToLimits } from '../skeleton/limits';
import { forwardKinematics } from '../skeleton/skeleton';
import type {
  Axis,
  EulerDeg,
  HandWeights,
  Pose,
  PoseHands,
  Quat,
  Skeleton,
  Vec3,
  WorldTransforms,
} from '../skeleton/types';
import { interpolateChannel } from './interpolate';
import { solveSteps } from './steps';
import type {
  ChannelKey,
  EvaluateFn,
  Keyframe,
  Movement,
  PlantConstraint,
  SolveConstraintsFn,
} from './types';

/** The keys of one channel: the keyframes that key it, in keyframe order. */
function channelKeys<J extends string>(
  keyframes: readonly Keyframe<J>[],
  read: (keyframe: Keyframe<J>) => number | undefined,
): ChannelKey[] {
  const keys: ChannelKey[] = [];
  for (const keyframe of keyframes) {
    const value = read(keyframe);
    if (value !== undefined) {
      keys.push({ time: keyframe.time, value });
    }
  }
  return keys;
}

/** The rotations of the rest pose: no joint rotated. */
const REST_ROTATIONS: Readonly<Partial<Record<string, EulerDeg>>> = Object.freeze({});

/** `t` limited to `[0, duration]`; `NaN` counts as 0. */
function clampTime(t: number, duration: number): number {
  if (!(t > 0)) {
    return 0;
  }
  return Math.min(t, duration);
}

/**
 * The shapes of one hand at `t`, undefined if no keyframe names one. Each shape's
 * weight is a channel, 1 in a keyframe that names the shape and 0 in one that names
 * another. With only those values every tangent is 0 (ADR 0009), so the weights
 * stay within 0 to 1 and add up to 1.
 */
function interpolateHand<J extends string>(
  keyframes: readonly Keyframe<J>[],
  hand: keyof PoseHands,
  t: number,
): HandWeights | undefined {
  if (!keyframes.some((k) => k.hands?.[hand] !== undefined)) {
    return undefined;
  }
  return handWeights((shape) =>
    interpolateChannel(
      channelKeys(keyframes, (k) => {
        const named = k.hands?.[hand];
        return named && (named === shape ? 1 : 0);
      }),
      t,
    ),
  );
}

/**
 * The interpolated, unclamped pose at `t`: every channel on its own, with
 * every joint of the skeleton present (unkeyed angles 0, their rest value), and
 * with `hands` only if some keyframe names the shape of a hand.
 */
function interpolatePose<J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  t: number,
): Pose<J> {
  const { keyframes } = movement;
  const rootAt = (axis: Axis): number =>
    interpolateChannel(
      channelKeys(keyframes, (k) => k.root?.[axis]),
      t,
    );
  const root: Vec3 = { x: rootAt('x'), y: rootAt('y'), z: rootAt('z') };

  const rotations: Partial<Record<J, EulerDeg>> = {};
  for (const joint of skeleton.joints) {
    const angleAt = (axis: Axis): number =>
      interpolateChannel(
        channelKeys(keyframes, (k) => k.rotations?.[joint.name]?.[axis]),
        t,
      );
    rotations[joint.name] = { x: angleAt('x'), y: angleAt('y'), z: angleAt('z') };
  }

  const left = interpolateHand(keyframes, 'left', t);
  const right = interpolateHand(keyframes, 'right', t);
  if (left === undefined && right === undefined) {
    return { root, rotations };
  }
  const hands = { left: left ?? RELAXED_HANDS.left, right: right ?? RELAXED_HANDS.right };
  return { root, rotations, hands };
}

/**
 * Solves one `plant` constraint on `pose`. The target `'rest'` is the end
 * joint's world position in the rest pose (`restWorld`). The orientation is
 * the constraint's Euler angles taken as a world orientation, or, when
 * omitted, the end joint's rest world orientation (the identity: the foot
 * flat, the toe towards +z). The pole is the constraint's world direction.
 */
function applyPlant<J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
  constraint: PlantConstraint<J>,
  restWorld: () => WorldTransforms<J>,
): Pose<J> {
  const { chain } = constraint;
  const target: Vec3 =
    constraint.target === 'rest' ? restWorld()[chain.end].position : constraint.target;
  const endRotation: Quat =
    constraint.orientation === undefined
      ? restWorld()[chain.end].rotation
      : quatFromEulerDeg(constraint.orientation);
  return solveTwoBoneIk(skeleton, pose, { chain, target, pole: constraint.pole, endRotation });
}

/**
 * Solves each of the movement's `plant` constraints on `pose`, in order (see
 * `SolveConstraintsFn` in `types.ts`).
 */
export const solveConstraints: SolveConstraintsFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  pose: Pose<J>,
): Pose<J> => {
  // The rest pose's world transforms, computed once and only if a constraint needs them.
  let rest: WorldTransforms<J> | undefined;
  const restWorld = (): WorldTransforms<J> => {
    rest ??= forwardKinematics(skeleton, { root: ZERO_VEC3, rotations: REST_ROTATIONS });
    return rest;
  };
  let solved = pose;
  for (const constraint of movement.constraints ?? []) {
    if (constraint.type === 'plant') {
      solved = applyPlant(skeleton, solved, constraint, restWorld);
    }
  }
  return solved;
};

/**
 * The pose of `movement` at `t` seconds on `skeleton` (see `EvaluateFn` in
 * `types.ts`). `t` is clamped to `[0, duration]` (`NaN` counts as 0). Each
 * channel is interpolated (`interpolateChannel`), the angles are clamped to
 * the joint limits (`clampToLimits`), then each `plant` constraint is solved
 * in order (`solveConstraints`), and then the movement's steps (`solveSteps`);
 * the solved angles are not clamped again. Throws a `RangeError` if a step key
 * is wrong, whatever `t` is (FIGURE-18.6).
 *
 * Every joint of the skeleton is present in the result. Channels that name a
 * joint the skeleton lacks are ignored. The result depends only on the
 * arguments, which are not mutated (FIGURE-11).
 */
export const evaluate: EvaluateFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  t: number,
): Pose<J> => {
  const time = clampTime(t, movement.duration);
  const pose = clampToLimits(skeleton, interpolatePose(movement, skeleton, time));
  return solveSteps(movement, skeleton, solveConstraints(movement, skeleton, pose), time);
};
