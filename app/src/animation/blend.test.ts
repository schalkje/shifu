// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_WAVE } from '../movements/test-wave';
import { TEST_PLANTED } from '../movements/test-planted';
import { handOfShape, RELAXED_HANDS } from '../skeleton/hands';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { EulerDeg, HandWeights, Pose, PoseHands, StickPlusJointName } from '../skeleton/types';
import {
  deepFreeze,
  distance,
  HANDS_H,
  maxHandDifference,
  restPositions,
  weightsOf,
} from '../testing/helpers';
import { blendPoses, posesDiffer } from './blend';
import { evaluate } from './evaluate';
import type { Movement } from './types';

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);

type StickPose = Pose<StickPlusJointName>;
type StickMovement = Movement<StickPlusJointName>;

/** `W(t)` and `Q(t)` of the test design, frozen. */
const W = (t: number): StickPose => deepFreeze(evaluate(TEST_WAVE, SKELETON, t));
const Q = (t: number): StickPose => deepFreeze(evaluate(TEST_PLANTED, SKELETON, t));

const near = (actual: number | undefined, expected: number) =>
  expect(
    Math.abs((actual ?? Number.NaN) - expected),
    `${actual} vs ${expected}`,
  ).toBeLessThanOrEqual(1e-9);

describe('a blend starts and ends exactly', () => {
  it('FIGURE-16.1: at u 0 and 1 it gives the first and the second pose themselves', () => {
    const pairs: [StickMovement, StickPose, StickPose][] = [
      [TEST_PLANTED, Q(6), Q(0)],
      [TEST_WAVE, W(0), W(1)],
    ];
    for (const [movement, from, to] of pairs) {
      expect(blendPoses(movement, SKELETON, from, to, 0)).toBe(from);
      expect(blendPoses(movement, SKELETON, from, to, 1)).toBe(to);
    }
  });

  it('FIGURE-16.1: in between, the root and the angles are eased with 3u^2 - 2u^3', () => {
    const from = W(0);
    const to = W(1);
    const cases = [
      { u: 0.25, z: -14.0625, x: 0.00234375, y: -0.0315625 },
      { u: 0.5, z: -45, x: 0.0075, y: -0.035 },
    ];
    for (const { u, z, x, y } of cases) {
      const pose = blendPoses(TEST_WAVE, SKELETON, from, to, u);
      near(pose.rotations.rightShoulder?.z, z);
      near(pose.root.x, x);
      near(pose.root.y, y);
      expect(Object.keys(pose.rotations).length).toBe(SKELETON.joints.length);
    }
  });

  it('FIGURE-16.1: u below 0, NaN and above 1 give an end pose itself', () => {
    const from = W(0);
    const to = W(1);
    expect(blendPoses(TEST_WAVE, SKELETON, from, to, -0.5)).toBe(from);
    expect(blendPoses(TEST_WAVE, SKELETON, from, to, Number.NaN)).toBe(from);
    expect(blendPoses(TEST_WAVE, SKELETON, from, to, 1.5)).toBe(to);
  });

  it('FIGURE-16.1: poses differ only beyond 1e-6 m of root or 1e-4 degrees of angle', () => {
    const pose = W(0);
    const movedRoot = (dy: number): StickPose => ({
      root: { ...pose.root, y: pose.root.y + dy },
      rotations: pose.rotations,
    });
    const turned = (deg: number): StickPose => {
      const shoulder = pose.rotations.rightShoulder ?? { x: 0, y: 0, z: 0 };
      return {
        root: pose.root,
        rotations: { ...pose.rotations, rightShoulder: { ...shoulder, z: shoulder.z + deg } },
      };
    };
    expect(posesDiffer(pose, pose)).toBe(false);
    expect(posesDiffer(pose, movedRoot(0.9e-6))).toBe(false);
    expect(posesDiffer(pose, movedRoot(1.1e-6))).toBe(true);
    expect(posesDiffer(pose, turned(0.9e-4))).toBe(false);
    expect(posesDiffer(pose, turned(1.1e-4))).toBe(true);

    const bare: StickPose = { root: { x: 0, y: 0, z: 0 }, rotations: {} };
    const zeros: Partial<Record<StickPlusJointName, EulerDeg>> = {};
    for (const { name } of SKELETON.joints) {
      zeros[name] = { x: 0, y: 0, z: 0 };
    }
    expect(posesDiffer(bare, { root: bare.root, rotations: zeros })).toBe(false);
  });
});

/**
 * Samples a blend at 1001 even steps and returns what breaks the figure's
 * guarantees: bone lengths, the `planted` ankles and the joint limits.
 */
function blendViolations(
  movement: StickMovement,
  from: StickPose,
  to: StickPose,
  planted: readonly ('leftAnkle' | 'rightAnkle')[],
): { samples: number; violations: string[] } {
  const violations: string[] = [];
  let samples = 0;
  for (let i = 0; i <= 1000; i += 1) {
    const u = i / 1000;
    const pose = blendPoses(movement, SKELETON, from, to, u);
    const world = forwardKinematics(SKELETON, pose);
    samples += 1;
    for (const joint of SKELETON.joints) {
      if (joint.parent !== null) {
        const length = distance(world[joint.parent].position, world[joint.name].position);
        const rest = Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z);
        if (!(Math.abs(length - rest) <= 1e-6)) {
          violations.push(`u ${u}: bone to ${joint.name} is ${length}, not ${rest}`);
        }
      }
      for (const axis of ['x', 'y', 'z'] as const) {
        const angle = pose.rotations[joint.name]?.[axis] ?? 0;
        const { min, max } = joint.limits[axis];
        if (!(angle >= min - 1e-9 && angle <= max + 1e-9)) {
          violations.push(`u ${u}: ${joint.name}.${axis} is ${angle}, outside ${min} to ${max}`);
        }
      }
    }
    for (const ankle of planted) {
      // Both movements plant their ankles at the rest position.
      const off = distance(world[ankle].position, REST[ankle]);
      if (!(off <= 1e-6)) {
        violations.push(`u ${u}: ${ankle} is ${off} m from its target`);
      }
    }
  }
  return { samples, violations };
}

describe("a blend keeps the figure's guarantees", () => {
  it.each([
    [0, 2],
    [6, 2],
    [6, 0],
    [12, 0],
    [4, 10],
  ])('FIGURE-16.2: the planted test movement from %s s to %s s, both feet planted', (a, b) => {
    const from = Q(a);
    const to = Q(b);
    expect(posesDiffer(from, to)).toBe(true);
    const result = blendViolations(TEST_PLANTED, from, to, ['leftAnkle', 'rightAnkle']);
    expect(result.samples).toBe(1001);
    expect(result.violations.slice(0, 5)).toEqual([]);
  });

  it.each([
    [0, 1],
    [1.5, 3],
    [2, 0],
  ])('FIGURE-16.2: the test wave from %s s to %s s, the left foot planted', (a, b) => {
    const from = W(a);
    const to = W(b);
    expect(posesDiffer(from, to)).toBe(true);
    const result = blendViolations(TEST_WAVE, from, to, ['leftAnkle']);
    expect(result.samples).toBe(1001);
    expect(result.violations.slice(0, 5)).toEqual([]);
  });
});

/** The rest pose with these hands, or without the key. */
const holding = (hands?: PoseHands): StickPose =>
  deepFreeze({ root: { x: 0, y: 0, z: 0 }, rotations: {}, ...(hands && { hands }) });

const handsWith = (left: Partial<HandWeights>, right: Partial<HandWeights>): PoseHands => ({
  left: weightsOf(left),
  right: weightsOf(right),
});

describe('a blend of the shapes of the hands', () => {
  it('FIGURE-22.5 d: poses differ when a weight differs by more than 1e-6', () => {
    const apart = (hand: 'left' | 'right', by: number): StickPose =>
      holding({ ...RELAXED_HANDS, [hand]: weightsOf({ relaxed: 1 - by, settled: by }) });
    for (const hand of ['left', 'right'] as const) {
      expect(posesDiffer(holding(RELAXED_HANDS), apart(hand, 0.9e-6)), hand).toBe(false);
      expect(posesDiffer(holding(RELAXED_HANDS), apart(hand, 1.1e-6)), hand).toBe(true);
    }
    const fist = holding({ left: handOfShape('fist'), right: handOfShape('relaxed') });
    expect(posesDiffer(holding(), holding(RELAXED_HANDS))).toBe(false);
    expect(posesDiffer(holding(), fist)).toBe(true);
    expect(posesDiffer(fist, holding())).toBe(true);
  });

  it('FIGURE-22.5 e: the weights of a blend are eased like the angles', () => {
    const blend = (from: StickPose, to: StickPose, u: number) =>
      blendPoses(HANDS_H, SKELETON, from, to, u);
    const expectHands = (pose: StickPose, expected: PoseHands, label: string) => {
      expect(pose.hands, label).toBeDefined();
      expect(maxHandDifference(pose, { hands: expected }), label).toBeLessThanOrEqual(1e-9);
    };
    const from = holding(handsWith({ fist: 1 }, { relaxed: 1 }));
    const to = holding(handsWith({ hook: 1 }, { settled: 1 }));

    expect(blend(from, to, 0)).toBe(from);
    expect(blend(from, to, 1)).toBe(to);
    expectHands(
      blend(from, to, 0.25),
      handsWith({ fist: 0.84375, hook: 0.15625 }, { relaxed: 0.84375, settled: 0.15625 }),
      'u .25',
    );
    expectHands(
      blend(from, to, 0.5),
      handsWith({ fist: 0.5, hook: 0.5 }, { relaxed: 0.5, settled: 0.5 }),
      'u .5',
    );
    expectHands(
      blend(holding(), to, 0.25),
      handsWith({ relaxed: 0.84375, hook: 0.15625 }, { relaxed: 0.84375, settled: 0.15625 }),
      'from a pose without hands',
    );
    expect('hands' in blend(holding(), holding(), 0.25)).toBe(false);
  });
});
