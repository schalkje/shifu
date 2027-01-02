// @vitest-environment node
/**
 * The mirror image of a movement (LESSON-15.2 a to d of
 * `docs/changes/94-learn-and-flow/test-design.md`). Case e, on the Flows, is in
 * `lessons/flow.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { PART_MANE } from '../movements/part-mane';
import { TEST_PLANTED } from '../movements/test-planted';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { handsOf } from '../skeleton/hands';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import {
  deepFreeze,
  distance,
  HANDS_H,
  maxHandDifference,
  sampleMovement,
  sampleTimes,
} from '../testing/helpers';
import { evaluate } from './evaluate';
import { interpolateChannel } from './interpolate';
import { mirrorMovement } from './mirror';
import type { FootSteps, Movement } from './types';

const LESSON_MOVEMENTS = [
  ['movement 1', WUJI_QISHI, -0.15],
  ['movement 2', PART_MANE, 0],
] as const;

const otherSide = (name: string): StickPlusJointName =>
  name.replace(/^(left|right)/, (side) =>
    side === 'left' ? 'right' : 'left',
  ) as StickPlusJointName;

const leg = (side: 'left' | 'right') => ({
  start: `${side}Hip`,
  mid: `${side}Knee`,
  end: `${side}Ankle`,
});

/** The movement of case b. */
const B: Movement = deepFreeze({
  name: 'b',
  duration: 4,
  keyframes: [
    {
      time: 0,
      root: { x: 0.3 },
      rotations: { leftShoulder: { x: 10, y: 20, z: 30 }, chest: { y: 5 } },
    },
    { time: 4, root: { x: 0.3 }, rotations: { chest: { y: 5 } } },
  ],
  steps: [
    {
      chain: leg('left'),
      sole: STICK_PLUS_SOLE,
      start: { x: 0.2, z: 0, heading: 10 },
      keys: [
        { time: 1, contact: 'flat' },
        { time: 2, contact: 'heel', heading: 20, pitch: 14 },
        { time: 3, contact: 'air', to: { x: 0.4, z: 0.5 }, heading: 15, pitch: 18, lift: 0.05 },
      ],
    },
    {
      chain: leg('right'),
      sole: STICK_PLUS_SOLE,
      start: { x: 0, z: 0.1, heading: 0 },
      keys: [],
    },
  ],
});

const B_WITHOUT_ROOT_X: Movement = deepFreeze({
  ...B,
  keyframes: B.keyframes.map(({ root: _, ...keyframe }) => keyframe),
});

const rootX = (movement: Movement, t: number): number =>
  interpolateChannel(
    movement.keyframes.flatMap(({ time, root }) =>
      root?.x === undefined ? [] : [{ time, value: root.x }],
    ),
    t,
  );

function footOf(movement: Movement, ankle: string): FootSteps {
  const foot = movement.steps?.find(({ chain }) => chain.end === ankle);
  if (foot === undefined) {
    throw new Error(`no foot ${ankle}`);
  }
  return foot;
}

/** Whether any number within `value` is -0. */
function holdsMinusZero(value: unknown): boolean {
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).some(holdsMinusZero);
  }
  return Object.is(value, -0);
}

/** Expects the same structure, with numbers within `tolerance`. */
function expectClose(actual: unknown, expected: unknown, tolerance: number, path: string): void {
  if (typeof expected === 'number') {
    expect(Math.abs((actual as number) - expected), `${path}: ${actual}`).toBeLessThanOrEqual(
      tolerance,
    );
  } else if (typeof expected === 'object' && expected !== null) {
    const record = actual as Record<string, unknown>;
    expect(Object.keys(record).sort(), path).toEqual(Object.keys(expected).sort());
    for (const [key, value] of Object.entries(expected)) {
      expectClose(record[key], value, tolerance, `${path}.${key}`);
    }
  } else {
    expect(actual, path).toBe(expected);
  }
}

describe('LESSON-15.2: the exact mirror image', () => {
  it.each(LESSON_MOVEMENTS)(
    'LESSON-15.2 a: every joint of %s is on the other side of the mirror image',
    (_, movement, p) => {
      const original = sampleMovement(movement, STICK_PLUS_SKELETON, 0.05);
      const mirrored = sampleMovement(mirrorMovement(movement), STICK_PLUS_SKELETON, 0.05);
      expect(mirrored).toHaveLength(original.length);
      expect(STICK_PLUS_SKELETON.joints).toHaveLength(22);

      let furthest = 0;
      for (const [i, { world }] of original.entries()) {
        for (const { name } of STICK_PLUS_SKELETON.joints) {
          const { position } = world[name];
          const off = distance(
            { ...position, x: 2 * p - position.x },
            mirrored[i].world[otherSide(name)].position,
          );
          // Written so that NaN stays and fails.
          if (!(off <= furthest)) {
            furthest = off;
          }
        }
      }
      expect(furthest).toBeLessThanOrEqual(1e-6);
    },
  );

  it('LESSON-15.2 b: swaps the sides in the plane halfway between the feet', () => {
    const mirrored = mirrorMovement(B);

    const right = footOf(mirrored, 'rightAnkle');
    expectClose(right.start, { x: 0, z: 0, heading: -10 }, 1e-9, 'right start');
    expectClose(
      right.keys,
      [
        { time: 1, contact: 'flat' },
        { time: 2, contact: 'heel', heading: -20, pitch: 14 },
        { time: 3, contact: 'air', to: { x: -0.2, z: 0.5 }, heading: -15, pitch: 18, lift: 0.05 },
      ],
      1e-9,
      'right keys',
    );
    expectClose(
      footOf(mirrored, 'leftAnkle').start,
      { x: 0.2, z: 0.1, heading: 0 },
      1e-9,
      'left start',
    );
    expect(Math.abs(rootX(mirrored, 0) - -0.1)).toBeLessThanOrEqual(1e-9);
    const { rotations } = mirrored.keyframes[0];
    expect(rotations?.rightShoulder).toEqual({ x: 10, y: -20, z: -30 });
    expect(rotations?.leftShoulder).toBeUndefined();
    expect(rotations?.chest).toEqual({ y: -5 });
    expect(holdsMinusZero(mirrored)).toBe(false);
    for (const [, movement] of LESSON_MOVEMENTS) {
      expect(holdsMinusZero(mirrorMovement(movement))).toBe(false);
    }
  });

  it('LESSON-15.2 c: a root x that no keyframe keys is mirrored too', () => {
    const mirrored = mirrorMovement(B_WITHOUT_ROOT_X);
    for (const t of sampleTimes(4, 0.1)) {
      expect(Math.abs(rootX(mirrored, t) - 0.2), `at ${t}`).toBeLessThanOrEqual(1e-9);
    }

    const { steps: _, ...withoutSteps } = B;
    const still = mirrorMovement(withoutSteps);
    expect(rootX(still, 0)).toBe(-0.3);
    expect(rootX(still, 4)).toBe(-0.3);
  });

  it('LESSON-15.2 d: twice mirrored is the movement itself, and constraints are refused', () => {
    for (const [name, movement] of LESSON_MOVEMENTS) {
      expectClose(mirrorMovement(mirrorMovement(movement)), movement, 1e-12, name);
    }
    expect(() => mirrorMovement(TEST_PLANTED)).toThrow(RangeError);
  });
});

describe('the mirror image: the hands', () => {
  it('FIGURE-22.6 g: the left hand has the shapes of the right hand and the other way round', () => {
    const mirrored = mirrorMovement(HANDS_H);
    expect(mirrored.keyframes.map((k) => k.time)).toEqual([0, 2, 4]);
    const [first, second, third] = mirrored.keyframes.map((k) => k.hands);
    expect(first).toEqual({ left: 'fist', right: 'relaxed' });
    expect(second).toStrictEqual({ right: 'settled' });
    expect(third).toEqual({ left: 'hook', right: 'hook' });

    const original = handsOf(evaluate(HANDS_H, STICK_PLUS_SKELETON, 1));
    const image = evaluate(mirrored, STICK_PLUS_SKELETON, 1);
    const swapped = { hands: { left: original.right, right: original.left } };
    expect(maxHandDifference(image, swapped)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-22.6 h: twice mirrored is the movement itself, without added keys', () => {
    expect(mirrorMovement(mirrorMovement(HANDS_H))).toStrictEqual(HANDS_H);
  });

  it('FIGURE-22.6 i: a movement without hands is mirrored without them', () => {
    expect(mirrorMovement(B).keyframes.filter((k) => 'hands' in k)).toEqual([]);
  });
});
