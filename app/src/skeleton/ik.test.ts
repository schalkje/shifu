// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { QUAT_IDENTITY, type Quat, quatFromEulerDeg, quatRotate } from '../math/quat';
import {
  deepFreeze,
  distance,
  kneeFlexionDeg,
  maxPoseDifference,
  mulberry32,
  restPositions,
  rotateAboutAxis,
} from '../testing/helpers';
import { handOfShape } from './hands';
import { solveTwoBoneIk } from './ik';
import { bones, forwardKinematics } from './skeleton';
import { STICK_PLUS_SKELETON } from './stickplus';
import type { EulerDeg, Pose, StickPlusJointName, Vec3 } from './types';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const LEFT_LEG = { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' } as const;
const POLE: Vec3 = { x: 0, y: 0, z: 1 };
const REST_POSE: Pose<J> = { root: { x: 0, y: 0, z: 0 }, rotations: {} };
const offsetOf = (name: J): Vec3 => SKELETON.joints.find((j) => j.name === name)?.offset as Vec3;
const L1 = Math.hypot(offsetOf('leftKnee').x, offsetOf('leftKnee').y, offsetOf('leftKnee').z);
const L2 = Math.hypot(offsetOf('leftAnkle').x, offsetOf('leftAnkle').y, offsetOf('leftAnkle').z);
const REACH = L1 + L2;
const KNEE_HINGE = SKELETON.joints.find((j) => j.name === 'leftKnee')?.hinge;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => scale(a, 1 / len(a));

function solve(
  pose: Pose<J>,
  target: Vec3,
  pole: Vec3 = POLE,
  endRotation: Quat = QUAT_IDENTITY,
): Pose<J> {
  return solveTwoBoneIk(SKELETON, pose, { chain: LEFT_LEG, target, pole, endRotation });
}

function worldOf(pose: Pose<J>) {
  return forwardKinematics(SKELETON, pose);
}

function expectNear(actual: Vec3, expected: Vec3, tolerance: number, label = '') {
  expect(distance(actual, expected), label).toBeLessThanOrEqual(tolerance);
}

/** The orientation `q` maps the unit axes where the rotation `expected` maps them. */
function expectOrientation(q: Quat, expected: (v: Vec3) => Vec3, tolerance: number) {
  for (const axis of [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 1 },
  ]) {
    expectNear(quatRotate(q, axis), expected(axis), tolerance, 'orientation');
  }
}

function allFinite(pose: Pose<J>): boolean {
  return Object.values(pose.rotations).every((e) => {
    const euler = e as EulerDeg;
    return Number.isFinite(euler.x) && Number.isFinite(euler.y) && Number.isFinite(euler.z);
  });
}

/** The part of `knee - hip` perpendicular to `target - hip`. */
function kneePerp(world: ReturnType<typeof worldOf>, target: Vec3): Vec3 {
  const hip = world.leftHip.position;
  const axis = unit(sub(target, hip));
  const k = sub(world.leftKnee.position, hip);
  return sub(k, scale(axis, dot(k, axis)));
}

/** A bent-leg setting: the pelvis lowered 0.10 m, the target the rest left ankle. */
const LOWERED: Pose<J> = { root: { x: 0.05, y: -0.1, z: 0.02 }, rotations: {} };

describe('two-bone IK', () => {
  it('FIGURE-7.1: the solved ankle is on the target, flat, with the knee on the pole side', () => {
    const input = deepFreeze(structuredClone(LOWERED));
    const copy = structuredClone(LOWERED);
    const result = solve(input, REST.leftAnkle);
    const world = worldOf(result);
    expectNear(world.leftAnkle.position, REST.leftAnkle, 1e-9, 'ankle');
    expectOrientation(world.leftAnkle.rotation, (v) => v, 1e-9);
    expect(dot(kneePerp(world, REST.leftAnkle), POLE)).toBeGreaterThan(0.01);

    // The knee turns about its hinge axis only.
    const knee = result.rotations.leftKnee as EulerDeg;
    const hingeAxis = KNEE_HINGE?.axis ?? 'x';
    for (const axis of ['x', 'y', 'z'] as const) {
      if (axis !== hingeAxis) {
        expect(Math.abs(knee[axis])).toBeLessThanOrEqual(1e-9);
      }
    }
    // Nothing else changes, and the input is untouched.
    const { leftHip, leftKnee, leftAnkle, ...others } = result.rotations;
    expect(leftHip && leftKnee && leftAnkle).toBeTruthy();
    expect(others).toEqual({});
    expect(result.root).toEqual(LOWERED.root);
    expect(input).toEqual(copy);
  });

  it('FIGURE-7.1: every other joint rotation of the input is returned exactly', () => {
    const input: Pose<J> = {
      root: LOWERED.root,
      rotations: { neck: { x: 5, y: 6, z: 7 }, rightHip: { x: -10, y: 0, z: 3 } },
    };
    const result = solve(input, REST.leftAnkle);
    expect(result.rotations.neck).toEqual({ x: 5, y: 6, z: 7 });
    expect(result.rotations.rightHip).toEqual({ x: -10, y: 0, z: 3 });
    expect(result.root).toEqual(LOWERED.root);
  });

  it('FIGURE-7.1: a target at full reach is reached with a straight knee', () => {
    const hip = REST.leftHip;
    const target = add(hip, { x: 0, y: -REACH, z: 0 });
    const result = solve(REST_POSE, target);
    const world = worldOf(result);
    expectNear(world.leftAnkle.position, target, 1e-9);
    expect(Math.abs(kneeFlexionDeg(world, 'left'))).toBeLessThanOrEqual(1e-6);
    expect(allFinite(result)).toBe(true);
  });

  it('FIGURE-7.1: a target 0.3 m beyond full reach gives a straight leg pointing at it', () => {
    const hip = REST.leftHip;
    const dir = unit({ x: 0.2, y: -1, z: 0.3 });
    const target = add(hip, scale(dir, REACH + 0.3));
    const result = solve(REST_POSE, target);
    const world = worldOf(result);
    expect(allFinite(result)).toBe(true);
    expect(Math.abs(kneeFlexionDeg(world, 'left'))).toBeLessThanOrEqual(1e-6);
    expectNear(world.leftAnkle.position, add(hip, scale(dir, REACH)), 1e-9);
  });

  it('FIGURE-7.1: a pole behind the leg puts the knee behind; the pole length is irrelevant', () => {
    const back = worldOf(solve(LOWERED, REST.leftAnkle, { x: 0, y: 0, z: -1 }));
    expect(dot(kneePerp(back, REST.leftAnkle), { x: 0, y: 0, z: -1 })).toBeGreaterThan(0.01);
    expect(back.leftKnee.position.z).toBeLessThan(back.leftHip.position.z);
    const one = solve(LOWERED, REST.leftAnkle, { x: 0, y: 0, z: 1 });
    const five = solve(LOWERED, REST.leftAnkle, { x: 0, y: 0, z: 5 });
    expect(maxPoseDifference(one, five)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-7.1: a 90 degree end rotation turns the foot and the toe follows', () => {
    const start: Pose<J> = {
      root: { x: 0, y: -0.05, z: 0 },
      rotations: { pelvis: { x: 0, y: 20, z: 0 } },
    };
    const endRotation = quatFromEulerDeg({ x: 0, y: 90, z: 0 });
    const result = solve(start, REST.leftAnkle, POLE, endRotation);
    const world = worldOf(result);
    expectNear(world.leftAnkle.position, REST.leftAnkle, 1e-9, 'ankle');
    expectOrientation(world.leftAnkle.rotation, (v) => rotateAboutAxis(v, 'y', 90), 1e-9);
    const toe = add(world.leftAnkle.position, rotateAboutAxis(offsetOf('leftToe'), 'y', 90));
    expectNear(world.leftToe.position, toe, 1e-9, 'toe');
  });

  it('FIGURE-7.1: 500 random reachable targets are reached', () => {
    const random = mulberry32(7);
    const hip = REST.leftHip;
    let reached = 0;
    while (reached < 500) {
      const dir = unit({ x: random() * 2 - 1, y: -(0.1 + random()), z: random() * 2 - 1 });
      const frac = 0.15 + random() * (0.99 - 0.15);
      const target = add(hip, scale(dir, frac * REACH));
      const pole = unit({ x: random() * 2 - 1, y: random() * 2 - 1, z: random() * 2 - 1 });
      // Skip poles closer than 20 degrees to the hip-to-target line (outside the contract).
      if (Math.abs(dot(pole, dir)) > Math.cos((20 * Math.PI) / 180)) {
        continue;
      }
      const world = worldOf(solve(REST_POSE, target, pole));
      expectNear(world.leftAnkle.position, target, 1e-9, `target ${reached}`);
      reached += 1;
    }
    expect(reached).toBe(500);
  });

  it('FIGURE-4.1: the bones keep their rest lengths after a reachable and an out-of-reach solve', () => {
    const hip = REST.leftHip;
    const targets = [REST.leftAnkle, add(hip, scale(unit({ x: 0.1, y: -1, z: 0.4 }), REACH + 0.3))];
    const all = bones(SKELETON);
    expect(all.length).toBe(21);
    for (const target of targets) {
      const world = worldOf(solve(REST_POSE, target));
      for (const bone of all) {
        const d = distance(world[bone.parent].position, world[bone.child].position);
        expect(Math.abs(d - bone.length)).toBeLessThanOrEqual(1e-9);
      }
    }
  });

  it('FIGURE-6.2: the knee straightens smoothly as the target goes from 0.90 of the reach to beyond it', () => {
    const hip = REST.leftHip;
    const dir = unit({ x: 0, y: -1, z: 0 });
    let previous = Number.POSITIVE_INFINITY;
    let samples = 0;
    let first = Number.NaN;
    let last = Number.NaN;
    for (let i = 900; i <= 1100; i += 1) {
      const fraction = i / 1000;
      const target = add(hip, scale(dir, fraction * REACH));
      const result = solve(REST_POSE, target);
      expect(allFinite(result), `finite at ${fraction}`).toBe(true);
      const world = worldOf(result);
      const flexion = kneeFlexionDeg(world, 'left');
      expect(flexion, `monotonic at ${fraction}`).toBeLessThanOrEqual(previous + 1e-6);
      previous = flexion;
      if (fraction < 1) {
        expectNear(world.leftAnkle.position, target, 1e-9, `reach at ${fraction}`);
      } else {
        expect(Math.abs(flexion), `straight at ${fraction}`).toBeLessThanOrEqual(1e-6);
      }
      if (samples === 0) {
        first = flexion;
      }
      last = flexion;
      samples += 1;
    }
    expect(samples).toBe(201);
    expect(first).toBeGreaterThan(10);
    expect(Math.abs(last)).toBeLessThanOrEqual(1e-6);
  });
});

describe('two-bone IK: the hands', () => {
  it('FIGURE-22.5 h: solving a leg returns the hands as given', () => {
    const hands = { left: handOfShape('fist'), right: handOfShape('hook') };
    const result = solve(deepFreeze({ ...structuredClone(LOWERED), hands }), REST.leftAnkle);
    expect(result.hands).toEqual(hands);
    expect('hands' in solve(LOWERED, REST.leftAnkle)).toBe(false);
  });
});
