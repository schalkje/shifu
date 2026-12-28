// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_PLANTED } from '../movements/test-planted';
import { TEST_WAVE } from '../movements/test-wave';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName } from '../skeleton/types';
import { deepFreeze } from '../testing/helpers';
import recordedJson from '../testing/recorded-poses.json';
import { blendPoses } from './blend';
import { evaluate } from './evaluate';

// The recorded poses come from the engine as it was before stepping existed.
// They are never written again: a difference is a change in behaviour.

const SKELETON = STICK_PLUS_SKELETON;
const MOVEMENTS = { WUJI_QISHI: TEST_PLANTED, TEST_WAVE };

type MovementName = keyof typeof MOVEMENTS;
/** Triples are `[x, y, z]`; a joint whose three angles are 0 is left out. */
interface RecordedPose {
  root: number[];
  rotations: Partial<Record<string, number[]>>;
}
interface Recorded {
  poses: { movement: MovementName; time: number; pose: RecordedPose }[];
  blends: { movement: MovementName; from: number; to: number; u: number; pose: RecordedPose }[];
}

const RECORDED: Recorded = deepFreeze(recordedJson as unknown as Recorded);
const AXES = ['x', 'y', 'z'] as const;

const at = (movement: MovementName, time: number): Pose<StickPlusJointName> =>
  deepFreeze(evaluate(MOVEMENTS[movement], SKELETON, time));

/** Every root component and angle of `actual` that is not within 1e-9 of the recording. */
function differences(actual: Pose<StickPlusJointName>, recorded: RecordedPose): string[] {
  const found: string[] = [];
  const compare = (what: string, value: number, expected: number | undefined) => {
    if (!(Math.abs(value - (expected ?? Number.NaN)) <= 1e-9)) {
      found.push(`${what} is ${value}, recorded ${expected}`);
    }
  };
  AXES.forEach((axis, i) => {
    compare(`root.${axis}`, actual.root[axis], recorded.root[i]);
  });
  for (const { name } of SKELETON.joints) {
    const angles = recorded.rotations[name] ?? [0, 0, 0];
    AXES.forEach((axis, i) => {
      compare(`${name}.${axis}`, actual.rotations[name]?.[axis] ?? 0, angles[i]);
    });
  }
  const joints: readonly string[] = SKELETON.joints.map((joint) => joint.name);
  for (const name of Object.keys(recorded.rotations)) {
    if (!joints.includes(name)) {
      found.push(`recorded joint ${name} is not in the skeleton`);
    }
  }
  return found;
}

describe('movements without steps are unchanged', () => {
  it('FIGURE-18.7: the recorded poses of the planted test movement and the test wave are the same within 1e-9', () => {
    const times: Record<MovementName, number[]> = {
      WUJI_QISHI: [0, 1, 2, 3.3, 4, 5, 6, 7.7, 8, 9, 10, 11, 12],
      TEST_WAVE: [0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.7, 4],
    };
    expect(RECORDED.poses.map(({ movement, time }) => `${movement} ${time}`)).toEqual(
      Object.entries(times).flatMap(([movement, ts]) => ts.map((time) => `${movement} ${time}`)),
    );
    expect(SKELETON.joints.length).toBe(22);

    const violations: string[] = [];
    let compared = 0;
    for (const { movement, time, pose } of RECORDED.poses) {
      for (const difference of differences(at(movement, time), pose)) {
        violations.push(`${movement} at ${time}: ${difference}`);
      }
      compared += 1;
    }
    expect(violations.slice(0, 5)).toEqual([]);
    expect(compared).toBe(23);
  });

  it('FIGURE-18.7: the recorded blends between their poses are the same within 1e-9', () => {
    const pairs: [MovementName, number, number][] = [
      ['WUJI_QISHI', 0, 2],
      ['WUJI_QISHI', 6, 2],
      ['WUJI_QISHI', 6, 0],
      ['WUJI_QISHI', 12, 0],
      ['WUJI_QISHI', 4, 10],
      ['TEST_WAVE', 0, 1],
      ['TEST_WAVE', 1.5, 3],
      ['TEST_WAVE', 2, 0],
    ];
    expect(
      RECORDED.blends.map(({ movement, from, to, u }) => `${movement} ${from} ${to} ${u}`),
    ).toEqual(
      pairs.flatMap(([movement, from, to]) =>
        [0.1, 0.25, 0.5, 0.9].map((u) => `${movement} ${from} ${to} ${u}`),
      ),
    );

    const violations: string[] = [];
    let compared = 0;
    for (const { movement, from, to, u, pose } of RECORDED.blends) {
      const blend = blendPoses(
        MOVEMENTS[movement],
        SKELETON,
        at(movement, from),
        at(movement, to),
        u,
      );
      for (const difference of differences(blend, pose)) {
        violations.push(`${movement} ${from} to ${to} at u ${u}: ${difference}`);
      }
      compared += 1;
    }
    expect(violations.slice(0, 5)).toEqual([]);
    expect(compared).toBe(32);
  });

  it('FIGURE-18.7: a recorded angle that is off by 1e-6 is reported', () => {
    const entry = RECORDED.poses.find(({ pose }) => Object.keys(pose.rotations).length > 0);
    if (entry === undefined) {
      throw new Error('no recorded pose has an angle');
    }
    const changed = structuredClone(entry.pose);
    const [joint, angles] = Object.entries(changed.rotations)[0] as [string, number[]];
    angles[0] = (angles[0] as number) + 1e-6;

    const found = differences(at(entry.movement, entry.time), changed);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(`${joint}.x is `);
  });
});
