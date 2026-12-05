// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { interpolateChannel } from '../animation/interpolate';
import { evaluate } from '../animation/evaluate';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { STICK_PLUS_JOINTS, type StickPlusJointName, type Vec3 } from '../skeleton/types';
import {
  distance,
  kneeFlexionDeg,
  peakJointSpeed,
  restPositions,
  rotateAboutAxis,
  sampleMovement,
  sampleTimes,
} from '../testing/helpers';
import { TEST_WAVE } from './test-wave';

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const near = (actual: number, expected: number, tolerance: number) =>
  expect(Math.abs(actual - expected), `${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance);

const SAMPLES = sampleMovement(TEST_WAVE, SKELETON, 0.01);
const rootAt = (t: number) => evaluate(TEST_WAVE, SKELETON, t).root;
const zAt = (t: number) => evaluate(TEST_WAVE, SKELETON, t).rotations.rightShoulder?.z ?? NaN;

describe('the test wave', () => {
  it('FIGURE-13.1: the fixture has the agreed shape', () => {
    expect(TEST_WAVE.name).toBe('Test wave');
    expect(TEST_WAVE.duration).toBe(4);
    expect(TEST_WAVE.keyframes.map((k) => k.time)).toEqual([0, 1, 1.5, 2, 2.5, 3, 4]);
    expect(TEST_WAVE.constraints?.length).toBe(1);
    const plant = TEST_WAVE.constraints?.[0];
    expect(plant).toEqual({
      type: 'plant',
      chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
      target: 'rest',
      pole: { x: 0, y: 0, z: 1 },
    });
  });

  it('FIGURE-13.1: the right shoulder and the root follow the keyed curves', () => {
    const cases: [number, number][] = [
      [0, 0],
      [0.5, -40],
      [1, -90],
      [1.25, -77.5],
      [1.5, -60],
      [2, -90],
      [4, 0],
    ];
    for (const [t, z] of cases) {
      near(zAt(t), z, 1e-9);
    }
    const roots: [number, Vec3][] = [
      [0, { x: 0, y: -0.03, z: 0 }],
      [1, { x: 0.015, y: -0.04, z: 0 }],
      [2, { x: 0.03, y: -0.05, z: 0 }],
      [3, { x: 0.015, y: -0.04, z: 0 }],
      [4, { x: 0, y: -0.03, z: 0 }],
    ];
    for (const [t, root] of roots) {
      near(rootAt(t).x, root.x, 1e-9);
      near(rootAt(t).y, root.y, 1e-9);
      near(rootAt(t).z, root.z, 1e-9);
    }
  });

  it('FIGURE-13.1: all 22 joints are present and every unkeyed angle is 0', () => {
    for (const t of [0, 0.5, 1, 1.25, 1.5, 2, 4]) {
      const { rotations } = evaluate(TEST_WAVE, SKELETON, t);
      expect(Object.keys(rotations).length).toBe(22);
      for (const name of STICK_PLUS_JOINTS) {
        const e = rotations[name];
        expect(e, name).toBeDefined();
        // The planted left leg is solved by IK; the right shoulder is keyed on z only.
        if (['leftHip', 'leftKnee', 'leftAnkle'].includes(name)) {
          continue;
        }
        near(e?.x ?? NaN, 0, 1e-12);
        near(e?.y ?? NaN, 0, 1e-12);
        if (name !== 'rightShoulder') {
          near(e?.z ?? NaN, 0, 1e-12);
        }
      }
    }
  });

  it('FIGURE-13.1: at 1 s the right arm is out to the side', () => {
    const world = forwardKinematics(SKELETON, evaluate(TEST_WAVE, SKELETON, 1));
    const arm = {
      x: REST.rightHandTip.x - REST.rightShoulder.x,
      y: REST.rightHandTip.y - REST.rightShoulder.y,
      z: REST.rightHandTip.z - REST.rightShoulder.z,
    };
    const turned = rotateAboutAxis(arm, 'z', -90);
    const root = { x: 0.015, y: -0.04, z: 0 };
    const expected = {
      x: REST.rightShoulder.x + root.x + turned.x,
      y: REST.rightShoulder.y + root.y + turned.y,
      z: REST.rightShoulder.z + root.z + turned.z,
    };
    expect(distance(world.rightHandTip.position, expected)).toBeLessThanOrEqual(1e-9);
    // Outward is -x for the right arm: the hand is further out than the shoulder.
    expect(world.rightHandTip.position.x).toBeLessThan(world.rightShoulder.position.x - 0.5);
  });

  it('FIGURE-4.1: every bone keeps its rest length through the wave', () => {
    expect(SAMPLES.length).toBe(401);
    for (const sample of SAMPLES) {
      for (const joint of SKELETON.joints) {
        if (joint.parent === null) {
          continue;
        }
        const length = distance(
          sample.world[joint.parent].position,
          sample.world[joint.name].position,
        );
        const rest = Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z);
        expect(Math.abs(length - rest)).toBeLessThanOrEqual(1e-6);
      }
    }
  });

  it('FIGURE-5.3: the planted leg stays within the limits and the free leg is not constrained', () => {
    expect(SAMPLES.length).toBe(401);
    for (const sample of SAMPLES) {
      for (const name of ['leftHip', 'leftKnee', 'leftAnkle'] as const) {
        const limits = SKELETON.joints.find((j) => j.name === name)?.limits;
        for (const axis of ['x', 'y', 'z'] as const) {
          const angle = sample.pose.rotations[name]?.[axis] ?? NaN;
          expect(angle).toBeGreaterThanOrEqual((limits?.[axis].min ?? NaN) - 1e-9);
          expect(angle).toBeLessThanOrEqual((limits?.[axis].max ?? NaN) + 1e-9);
        }
      }
      for (const name of ['rightHip', 'rightKnee', 'rightAnkle'] as const) {
        for (const axis of ['x', 'y', 'z'] as const) {
          near(sample.pose.rotations[name]?.[axis] ?? NaN, 0, 1e-12);
        }
      }
    }
    // The left knee is bent about 30 to 40 degrees, away from the straight-leg singularity.
    for (const sample of SAMPLES) {
      const flexion = kneeFlexionDeg(sample.world, 'left');
      expect(flexion).toBeGreaterThan(20);
      expect(flexion).toBeLessThan(50);
    }
  });

  it('FIGURE-5.3: the keyed curves stay inside the limits, so clamping never alters the wave', () => {
    const limits = SKELETON.joints.find((j) => j.name === 'rightShoulder')?.limits.z;
    const keys = TEST_WAVE.keyframes.map((k) => ({
      time: k.time,
      value: k.rotations?.rightShoulder?.z ?? NaN,
    }));
    for (const t of sampleTimes(4, 0.01)) {
      const v = interpolateChannel(keys, t);
      expect(v).toBeGreaterThanOrEqual(limits?.min ?? NaN);
      expect(v).toBeLessThanOrEqual(limits?.max ?? NaN);
    }
  });

  it('FIGURE-6.1: position and velocity are continuous at the five inner keyframes', () => {
    const delta = 1e-6;
    const peak = peakJointSpeed(SAMPLES);
    expect(peak).toBeGreaterThan(0.5);
    const inner = TEST_WAVE.keyframes.map((k) => k.time).filter((t) => t > 0 && t < 4);
    expect(inner).toEqual([1, 1.5, 2, 2.5, 3]);
    const at = (t: number, joint: StickPlusJointName) =>
      forwardKinematics(SKELETON, evaluate(TEST_WAVE, SKELETON, t))[joint].position;
    for (const tk of inner) {
      for (const joint of STICK_PLUS_JOINTS) {
        const before = at(tk - delta, joint);
        const after = at(tk + delta, joint);
        expect(distance(after, before), `${joint} at ${tk}`).toBeLessThan(1e-5);
        const v = (a: Vec3, b: Vec3): Vec3 => ({
          x: (a.x - b.x) / delta,
          y: (a.y - b.y) / delta,
          z: (a.z - b.z) / delta,
        });
        const vBefore = v(at(tk - delta, joint), at(tk - 2 * delta, joint));
        const vAfter = v(at(tk + 2 * delta, joint), at(tk + delta, joint));
        expect(distance(vAfter, vBefore), `${joint} velocity at ${tk}`).toBeLessThan(0.01 * peak);
      }
    }
  });

  it('FIGURE-7.1: the left foot stays on the rest position while the right foot follows the pelvis', () => {
    expect(SAMPLES.length).toBe(401);
    for (const sample of SAMPLES) {
      expect(
        distance(sample.world.leftAnkle.position, REST.leftAnkle),
        `ankle ${sample.t}`,
      ).toBeLessThanOrEqual(1e-6);
      expect(
        distance(sample.world.leftToe.position, REST.leftToe),
        `toe ${sample.t}`,
      ).toBeLessThanOrEqual(1e-6);
      const root = sample.pose.root;
      const expected = {
        x: REST.rightAnkle.x + root.x,
        y: REST.rightAnkle.y + root.y,
        z: REST.rightAnkle.z + root.z,
      };
      expect(
        distance(sample.world.rightAnkle.position, expected),
        `right ankle ${sample.t}`,
      ).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-13.1: the left ankle and toe are at their rest positions at 401 samples', () => {
    expect(SAMPLES.length).toBe(401);
    for (const sample of SAMPLES) {
      expect(distance(sample.world.leftAnkle.position, REST.leftAnkle)).toBeLessThanOrEqual(1e-6);
      expect(distance(sample.world.leftToe.position, REST.leftToe)).toBeLessThanOrEqual(1e-6);
    }
  });
});
