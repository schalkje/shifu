// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { deepFreeze } from '../testing/helpers';
import { handOfShape } from './hands';
import { clampToLimits } from './limits';
import { STICK_PLUS_SKELETON } from './stickplus';
import type { Axis, EulerDeg, Pose, StickPlusJointName } from './types';

const SKELETON = STICK_PLUS_SKELETON;
const AXES: readonly Axis[] = ['x', 'y', 'z'];
const ROOT = { x: 0, y: 0, z: 0 };

/** A pose with one joint set to the Euler angles `{ x: 0, y: 0, z: 0, [axis]: angle }`. */
function poseWith(joint: StickPlusJointName, axis: Axis, angle: number): Pose<StickPlusJointName> {
  const euler: EulerDeg = { x: 0, y: 0, z: 0, [axis]: angle };
  return { root: ROOT, rotations: { [joint]: euler } };
}

function clamped(joint: StickPlusJointName, axis: Axis, angle: number): number {
  return clampToLimits(SKELETON, poseWith(joint, axis, angle)).rotations[joint]?.[axis] ?? NaN;
}

describe('clampToLimits', () => {
  it('FIGURE-5.1: an angle 25 degrees past either limit is clamped exactly, on every joint and axis', () => {
    expect(SKELETON.joints.length).toBe(22);
    for (const joint of SKELETON.joints) {
      for (const axis of AXES) {
        const { min, max } = joint.limits[axis];
        expect(clamped(joint.name, axis, max + 25)).toBe(max);
        expect(clamped(joint.name, axis, min - 25)).toBe(min);
      }
    }
  });

  it('FIGURE-5.1: an angle exactly at a limit is returned exactly', () => {
    for (const joint of SKELETON.joints) {
      for (const axis of AXES) {
        const { min, max } = joint.limits[axis];
        expect(clamped(joint.name, axis, max)).toBe(max);
        expect(clamped(joint.name, axis, min)).toBe(min);
      }
    }
  });

  it('FIGURE-5.1: a locked axis stays 0 for 12 and -12 degrees', () => {
    let locked = 0;
    for (const joint of SKELETON.joints) {
      for (const axis of AXES) {
        if (joint.limits[axis].min === 0 && joint.limits[axis].max === 0) {
          expect(clamped(joint.name, axis, 12)).toBe(0);
          expect(clamped(joint.name, axis, -12)).toBe(0);
          locked += 1;
        }
      }
    }
    // The knees have two locked axes each, among others.
    expect(locked).toBeGreaterThanOrEqual(4);
  });

  it('FIGURE-5.1: the root is unchanged and a joint absent from the pose stays absent', () => {
    const pose: Pose<StickPlusJointName> = {
      root: { x: 0.1, y: -0.2, z: 0.3 },
      rotations: { leftKnee: { x: 200, y: 0, z: 0 } },
    };
    const result = clampToLimits(SKELETON, pose);
    expect(result.root).toEqual({ x: 0.1, y: -0.2, z: 0.3 });
    expect(Object.keys(result.rotations)).toEqual(['leftKnee']);
    expect('rightKnee' in result.rotations).toBe(false);
    expect(result.rotations.leftKnee?.x).toBe(
      SKELETON.joints.find((j) => j.name === 'leftKnee')?.limits.x.max,
    );
  });

  it('FIGURE-5.2: an angle of 0.37 of a limit is returned exactly, on every joint and axis', () => {
    for (const joint of SKELETON.joints) {
      for (const axis of AXES) {
        const { min, max } = joint.limits[axis];
        expect(clamped(joint.name, axis, 0.37 * max)).toBe(0.37 * max);
        expect(clamped(joint.name, axis, 0.37 * min)).toBe(0.37 * min);
      }
    }
  });

  it('FIGURE-5.2: 0 and 12.345678 are returned exactly where the limits allow them', () => {
    let checked = 0;
    for (const joint of SKELETON.joints) {
      for (const axis of AXES) {
        const { min, max } = joint.limits[axis];
        expect(clamped(joint.name, axis, 0)).toBe(0);
        if (min <= 12.345678 && 12.345678 <= max) {
          expect(clamped(joint.name, axis, 12.345678)).toBe(12.345678);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('FIGURE-5.2: a frozen pose is accepted and not changed', () => {
    const pose = deepFreeze<Pose<StickPlusJointName>>({
      root: { x: 0.1, y: 0.2, z: 0.3 },
      rotations: { leftShoulder: { x: 400, y: -5, z: 12 }, neck: { x: 1, y: 2, z: 3 } },
    });
    const copy = structuredClone(pose);
    expect(() => clampToLimits(SKELETON, pose)).not.toThrow();
    expect(pose).toEqual(copy);
  });

  it('FIGURE-5.3: every limit range contains 0 and the arms and knees have the reach the movements need', () => {
    for (const joint of SKELETON.joints) {
      for (const axis of AXES) {
        expect(joint.limits[axis].min).toBeLessThanOrEqual(0);
        expect(joint.limits[axis].max).toBeGreaterThanOrEqual(0);
      }
    }
    const limits = (name: StickPlusJointName) =>
      SKELETON.joints.find((j) => j.name === name)?.limits;
    expect(limits('leftShoulder')?.z.max).toBeGreaterThanOrEqual(120);
    expect(limits('rightShoulder')?.z.min).toBeLessThanOrEqual(-120);
    for (const knee of ['leftKnee', 'rightKnee'] as const) {
      const def = SKELETON.joints.find((j) => j.name === knee);
      expect(def?.hinge).toBeDefined();
      const range = def?.limits[def.hinge?.axis ?? 'x'];
      expect(range?.max).toBeGreaterThanOrEqual(120);
    }
  });
});

describe('clampToLimits: the hands', () => {
  it('FIGURE-22.5 h: the hands are returned as given, with and without an angle to clamp', () => {
    const hands = { left: handOfShape('fist'), right: handOfShape('hook') };
    for (const angle of [10, 200]) {
      const bare = poseWith('leftKnee', 'x', angle);
      const result = clampToLimits(SKELETON, deepFreeze({ ...bare, hands }));
      expect(result.hands, `${angle}`).toEqual(hands);
      expect('hands' in clampToLimits(SKELETON, bare), `${angle}`).toBe(false);
    }
  });
});
