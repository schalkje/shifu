// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_WAVE } from '../movements/test-wave';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import {
  HAND_SHAPES,
  type HandWeights,
  type Skeleton,
  type StickPlusJointName,
} from '../skeleton/types';
import {
  deepFreeze,
  distance,
  HANDS_H,
  kneeFlexionDeg,
  maxHandDifference,
  restPositions,
  sampleTimes,
  weightsOf,
} from '../testing/helpers';
import { evaluate } from './evaluate';
import { createPlayback } from './playback';
import type { Movement } from './types';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const limitsOf = (name: J) => SKELETON.joints.find((j) => j.name === name)?.limits;
const SHOULDER_Z = limitsOf('leftShoulder')?.z as { min: number; max: number };

const shoulderMovement = (duration: number, keys: readonly [number, number][]): Movement<J> => ({
  name: 'Shoulder test',
  duration,
  keyframes: keys.map(([time, z]) => ({ time, rotations: { leftShoulder: { z } } })),
});

describe('evaluate: clamping', () => {
  it('FIGURE-5.1: a key 40 degrees past the limit evaluates to the limit', () => {
    const movement = shoulderMovement(2, [
      [0, 0],
      [1, SHOULDER_Z.max + 40],
    ]);
    const z = evaluate(movement, SKELETON, 1).rotations.leftShoulder?.z ?? NaN;
    expect(Math.abs(z - SHOULDER_Z.max)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(z - (SHOULDER_Z.max + 40))).toBeGreaterThan(1);
  });

  it('FIGURE-5.2: a key within the limit evaluates to that angle', () => {
    const movement = shoulderMovement(2, [[1, 0.5 * SHOULDER_Z.max]]);
    const z = evaluate(movement, SKELETON, 1).rotations.leftShoulder?.z ?? NaN;
    expect(Math.abs(z - 0.5 * SHOULDER_Z.max)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-5.2: a frozen movement and skeleton are accepted', () => {
    const movement = deepFreeze(shoulderMovement(2, [[1, 30]]));
    const skeleton = deepFreeze(structuredClone(SKELETON));
    expect(() => evaluate(movement, skeleton, 1)).not.toThrow();
    expect(evaluate(movement, skeleton, 1).rotations.leftShoulder?.z).toBe(30);
  });
});

describe('evaluate: planted legs', () => {
  it('FIGURE-5.3: a deep squat is not clamped: the knee exceeds its limit and the foot stays planted', () => {
    const knee = SKELETON.joints.find((j) => j.name === 'leftKnee');
    const flexionLimit = knee?.limits[knee.hinge?.axis ?? 'x'].max as number;
    const squat: Movement<J> = {
      name: 'Squat',
      duration: 1,
      keyframes: [{ time: 0, root: { y: -0.75 } }],
      constraints: [
        {
          type: 'plant',
          chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
          target: 'rest',
          pole: { x: 0, y: 0, z: 1 },
        },
        {
          type: 'plant',
          chain: { start: 'rightHip', mid: 'rightKnee', end: 'rightAnkle' },
          target: 'rest',
          pole: { x: 0, y: 0, z: 1 },
        },
      ],
    };
    const world = forwardKinematics(SKELETON, evaluate(squat, SKELETON, 0));
    // The squat must be deep enough for the test to mean something.
    expect(kneeFlexionDeg(world, 'left')).toBeGreaterThan(flexionLimit);
    expect(distance(world.leftAnkle.position, REST.leftAnkle)).toBeLessThanOrEqual(1e-6);
    expect(distance(world.rightAnkle.position, REST.rightAnkle)).toBeLessThanOrEqual(1e-6);
  });
});

describe('evaluate: a pure function of the time', () => {
  it('FIGURE-11.1: evaluating other times in between does not change the result at a time', () => {
    const movement = deepFreeze(structuredClone(TEST_WAVE));
    const skeleton = deepFreeze(structuredClone(SKELETON));
    const first = evaluate(movement, skeleton, 1.3);
    evaluate(movement, skeleton, 3.1);
    const third = evaluate(movement, skeleton, 1.3);
    expect(third).toEqual(first);
  });

  it('FIGURE-13.1: the first and the last pose hold outside the movement', () => {
    expect(evaluate(TEST_WAVE, SKELETON, 9)).toEqual(evaluate(TEST_WAVE, SKELETON, 4));
    expect(evaluate(TEST_WAVE, SKELETON, -2)).toEqual(evaluate(TEST_WAVE, SKELETON, 0));
  });
});

describe('evaluate: another skeleton', () => {
  const LIMITS = {
    x: { min: -180, max: 180 },
    y: { min: -180, max: 180 },
    z: { min: -180, max: 180 },
  };
  const OTHER: Skeleton<'base' | 'arm' | 'tip'> = {
    height: 2,
    directions: {},
    joints: [
      { name: 'base', parent: null, offset: { x: 0, y: 1, z: 0 }, limits: LIMITS },
      {
        name: 'arm',
        parent: 'base',
        offset: { x: 0, y: 0.5, z: 0 },
        limits: { ...LIMITS, z: { min: -90, max: 90 } },
      },
      { name: 'tip', parent: 'arm', offset: { x: 0, y: 0.5, z: 0 }, limits: LIMITS },
    ],
  };
  const MOVEMENT: Movement<'base' | 'arm' | 'tip'> = {
    name: 'Other',
    duration: 3,
    keyframes: [
      { time: 0, rotations: { arm: { z: 0 } } },
      { time: 1, rotations: { arm: { z: 60 } } },
      { time: 2, rotations: { arm: { z: 0 } } },
      { time: 3, rotations: { arm: { z: 120 } } },
    ],
  };

  it('FIGURE-13.1: a movement on a different skeleton evaluates and plays with no engine change', () => {
    const pose = evaluate(MOVEMENT, OTHER, 1);
    expect(Math.abs((pose.rotations.arm?.z ?? NaN) - 60)).toBeLessThanOrEqual(1e-9);
    const tip = forwardKinematics(OTHER, pose).tip.position;
    expect(Math.abs(tip.x - -0.4330127019)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(tip.y - 1.75)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(tip.z)).toBeLessThanOrEqual(1e-9);
    // 120 degrees is past the arm's limit of 90.
    expect(evaluate(MOVEMENT, OTHER, 3).rotations.arm?.z).toBe(90);

    const playback = createPlayback(MOVEMENT);
    playback.play();
    playback.advance(1000);
    expect(playback.time).toBe(1);
    const played = evaluate(playback.movement, OTHER, playback.time);
    expect(played).toEqual(pose);
    playback.advance(10000);
    expect(playback.time).toBe(3);
    expect(playback.playing).toBe(false);
  });
});

/** Expects the hands of `movement` at `t` to have these weights, within 1e-9. */
function expectHands(
  movement: Movement<J>,
  t: number,
  left: Partial<HandWeights>,
  right: Partial<HandWeights>,
): void {
  const pose = evaluate(movement, SKELETON, t);
  const expected = { hands: { left: weightsOf(left), right: weightsOf(right) } };
  expect(pose.hands, `hands at ${t}`).toBeDefined();
  expect(maxHandDifference(pose, expected), `at ${t}`).toBeLessThanOrEqual(1e-9);
}

/** Movement K of the test design of #98. */
const HANDS_K: Movement<J> = deepFreeze({
  name: 'K',
  duration: 4,
  keyframes: [
    { time: 0, root: { y: 1 } },
    { time: 2, hands: { left: 'fist' } },
  ],
});

describe('evaluate: a shape for each hand', () => {
  it('FIGURE-22.4 a: a keyframe for one hand does not touch the other', () => {
    expectHands(HANDS_H, 2, { settled: 1 }, { fist: 0.5, hook: 0.5 });
  });

  it('FIGURE-22.4 b: each hand has the shape of a key at its time', () => {
    expectHands(HANDS_H, 0, { relaxed: 1 }, { fist: 1 });
    expectHands(HANDS_H, 4, { hook: 1 }, { hook: 1 });
  });

  it('FIGURE-22.4 c: a hand that nothing sets is relaxed throughout', () => {
    for (const t of [0, 2, 4]) {
      expectHands(HANDS_K, t, { fist: 1 }, { relaxed: 1 });
    }
  });

  it('FIGURE-22.4 d: the first and the last shape hold outside the movement', () => {
    expectHands(HANDS_H, -1, { relaxed: 1 }, { fist: 1 });
    expectHands(HANDS_H, 5, { hook: 1 }, { hook: 1 });
  });

  it('FIGURE-22.4 e: a movement without shapes gives a pose without the key hands', () => {
    for (const t of [0, 1.3, 4]) {
      expect('hands' in evaluate(TEST_WAVE, SKELETON, t), `at ${t}`).toBe(false);
    }
  });
});

describe('evaluate: a gradual change of shape', () => {
  it('FIGURE-22.5 a: between two keys a hand passes through the shapes between them', () => {
    expectHands(HANDS_H, 1, { relaxed: 0.5, settled: 0.5 }, { fist: 0.84375, hook: 0.15625 });
    const left = evaluate(HANDS_H, SKELETON, 3).hands?.left;
    const expected = weightsOf({ settled: 0.5, hook: 0.5 });
    for (const shape of HAND_SHAPES) {
      const off = Math.abs((left?.[shape] ?? Number.NaN) - expected[shape]);
      expect(off, shape).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-22.5 b: in every ms the weights are a mixture, and none jumps', () => {
    const times = sampleTimes(4, 0.001);
    expect(times.length).toBe(4001);
    let outside = 0;
    let sumOff = 0;
    let largest = 0;
    let previous = evaluate(HANDS_H, SKELETON, 0);
    for (const t of times) {
      const pose = evaluate(HANDS_H, SKELETON, t);
      for (const hand of ['left', 'right'] as const) {
        let sum = 0;
        for (const shape of HAND_SHAPES) {
          const weight = pose.hands?.[hand][shape] ?? Number.NaN;
          sum += weight;
          outside = Math.max(outside, -weight, weight - 1);
        }
        sumOff = Math.max(sumOff, Math.abs(sum - 1));
      }
      largest = Math.max(largest, maxHandDifference(previous, pose));
      previous = pose;
    }
    expect(outside).toBeLessThanOrEqual(1e-12);
    expect(sumOff).toBeLessThanOrEqual(1e-12);
    expect(largest).toBeLessThanOrEqual(0.00076);
    // The hands do change.
    expect(largest).toBeGreaterThan(0.0005);
  });

  it('FIGURE-22.5 c: a hand comes to rest in the shape of a key', () => {
    for (const t of [1.999, 2.001]) {
      const settled = evaluate(HANDS_H, SKELETON, t).hands?.left.settled ?? Number.NaN;
      expect(Math.abs(settled - 1), `at ${t}`).toBeLessThanOrEqual(1e-5);
    }
  });
});
