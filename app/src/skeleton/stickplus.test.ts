// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { distance, restPositions } from '../testing/helpers';
import { bones } from './skeleton';
import { STICK_PLUS_SKELETON } from './stickplus';
import { STICK_PLUS_JOINTS, type StickPlusJointName } from './types';

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const H = SKELETON.height;

/** A segment of the Drillis and Contini table: its ratio of the height and how it is measured. */
interface Row {
  readonly segment: string;
  readonly ratio: number;
  readonly lengths: readonly number[];
}

const pair = (a: StickPlusJointName, b: StickPlusJointName) => distance(REST[a], REST[b]);

const ROWS: readonly Row[] = [
  {
    segment: 'head and neck',
    ratio: 0.182,
    lengths: [H - REST.neck.y],
  },
  {
    segment: 'upper arm',
    ratio: 0.186,
    lengths: [pair('leftShoulder', 'leftElbow'), pair('rightShoulder', 'rightElbow')],
  },
  {
    segment: 'forearm',
    ratio: 0.146,
    lengths: [pair('leftElbow', 'leftWrist'), pair('rightElbow', 'rightWrist')],
  },
  {
    segment: 'hand',
    ratio: 0.108,
    lengths: [pair('leftWrist', 'leftHandTip'), pair('rightWrist', 'rightHandTip')],
  },
  {
    segment: 'thigh',
    ratio: 0.245,
    lengths: [pair('leftHip', 'leftKnee'), pair('rightHip', 'rightKnee')],
  },
  {
    segment: 'shank',
    ratio: 0.246,
    lengths: [pair('leftKnee', 'leftAnkle'), pair('rightKnee', 'rightAnkle')],
  },
  {
    segment: 'foot',
    ratio: 0.152,
    lengths: [pair('leftAnkle', 'leftToe'), pair('rightAnkle', 'rightToe')],
  },
  {
    segment: 'shoulder bar',
    ratio: 0.259,
    lengths: [pair('leftShoulder', 'rightShoulder')],
  },
  {
    segment: 'pelvis bar',
    ratio: 0.191,
    lengths: [pair('leftHip', 'rightHip')],
  },
];

describe('Stick+ skeleton', () => {
  it('FIGURE-1.2: the height is 1.70 m', () => {
    expect(Math.abs(H - 1.7)).toBeLessThanOrEqual(1e-9);
  });

  it.each(ROWS)(
    'FIGURE-1.2: the $segment is within 15 % of the Drillis and Contini ratio',
    (row) => {
      expect(row.lengths.length).toBeGreaterThanOrEqual(1);
      for (const length of row.lengths) {
        expect(length).toBeGreaterThan(0);
        expect(Math.abs(length / H / row.ratio - 1)).toBeLessThanOrEqual(0.15);
      }
    },
  );

  it('FIGURE-1.2: the thigh is 0.3540 to 0.4790 m on both sides', () => {
    // The pass range of the test design, as absolute lengths for a 1.70 m figure.
    for (const length of ROWS[4].lengths) {
      expect(length).toBeGreaterThanOrEqual(0.354);
      expect(length).toBeLessThanOrEqual(0.479);
    }
  });

  it('FIGURE-1.2: 22 joints in the order of STICK_PLUS_JOINTS, one root, parents first', () => {
    expect(SKELETON.joints.length).toBe(22);
    expect(SKELETON.joints.map((j) => j.name)).toEqual([...STICK_PLUS_JOINTS]);
    const roots = SKELETON.joints.filter((j) => j.parent === null);
    expect(roots.map((j) => j.name)).toEqual(['pelvis']);
    const seen = new Set<string>();
    for (const joint of SKELETON.joints) {
      if (joint.parent !== null) {
        expect(seen.has(joint.parent)).toBe(true);
      }
      seen.add(joint.name);
    }
  });

  it('FIGURE-1.2: 21 bones, each as long as the child offset and longer than 0', () => {
    const all = bones(SKELETON);
    expect(all.length).toBe(21);
    for (const bone of all) {
      const child = SKELETON.joints.find((j) => j.name === bone.child);
      expect(child).toBeDefined();
      const o = child?.offset ?? { x: 0, y: 0, z: 0 };
      expect(Math.abs(bone.length - Math.hypot(o.x, o.y, o.z))).toBeLessThanOrEqual(1e-12);
      expect(bone.length).toBeGreaterThan(0);
    }
  });

  it('FIGURE-1.2: every right offset is the left offset with x negated', () => {
    let paired = 0;
    for (const joint of SKELETON.joints) {
      if (!joint.name.startsWith('left')) {
        continue;
      }
      const rightName = `right${joint.name.slice('left'.length)}`;
      const right = SKELETON.joints.find((j) => j.name === rightName);
      expect(right).toBeDefined();
      expect(Math.abs((right?.offset.x ?? NaN) + joint.offset.x)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs((right?.offset.y ?? NaN) - joint.offset.y)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs((right?.offset.z ?? NaN) - joint.offset.z)).toBeLessThanOrEqual(1e-12);
      paired += 1;
    }
    expect(paired).toBe(8);
  });

  it('FIGURE-1.2: the feet are flat on the ground at rest and no joint is below it', () => {
    expect(Math.abs(REST.leftToe.y)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(REST.rightToe.y)).toBeLessThanOrEqual(1e-9);
    for (const ankle of [REST.leftAnkle, REST.rightAnkle]) {
      expect(ankle.y).toBeGreaterThan(0.03);
      expect(ankle.y).toBeLessThan(0.1);
    }
    const ys = Object.values(REST).map((p) => p.y);
    expect(ys.length).toBe(22);
    expect(Math.abs(Math.min(...ys))).toBeLessThanOrEqual(1e-9);
    expect(REST.nose.y).toBeLessThan(H);
  });
});
