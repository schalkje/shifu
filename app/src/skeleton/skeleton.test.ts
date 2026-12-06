// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  deepFreeze,
  descendantsOf,
  distance,
  mulberry32,
  restPositions,
  rotateAboutAxis,
} from '../testing/helpers';
import { bones, directionVectors, forwardKinematics } from './skeleton';
import { STICK_PLUS_SKELETON } from './stickplus';
import {
  type Axis,
  type EulerDeg,
  type Pose,
  STICK_PLUS_DIRECTIONS,
  STICK_PLUS_JOINTS,
  type StickPlusJointName,
  type Vec3,
} from './types';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const ZERO: Vec3 = { x: 0, y: 0, z: 0 };
const AXES: readonly Axis[] = ['x', 'y', 'z'];
const UNIT: Record<Axis, Vec3> = {
  x: { x: 1, y: 0, z: 0 },
  y: { x: 0, y: 1, z: 0 },
  z: { x: 0, y: 0, z: 1 },
};

const pose = (rotations: Partial<Record<J, Partial<EulerDeg>>>, root: Vec3 = ZERO): Pose<J> => {
  const full: Partial<Record<J, EulerDeg>> = {};
  for (const [name, e] of Object.entries(rotations) as [J, Partial<EulerDeg>][]) {
    full[name] = { x: 0, y: 0, z: 0, ...e };
  }
  return { root, rotations: full };
};

const positions = (p: Pose<J>) => {
  const world = forwardKinematics(SKELETON, p);
  const out = {} as Record<J, Vec3>;
  for (const name of STICK_PLUS_JOINTS) {
    out[name] = world[name].position;
  }
  return out;
};

const rest = positions({ root: ZERO, rotations: {} });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

function expectNear(actual: Vec3, expected: Vec3, tolerance: number, label = '') {
  expect(Math.abs(actual.x - expected.x), `${label} x`).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.y - expected.y), `${label} y`).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.z - expected.z), `${label} z`).toBeLessThanOrEqual(tolerance);
}

function directionsOf(p: Pose<J>) {
  return directionVectors(SKELETON, forwardKinematics(SKELETON, p));
}

const REST_DIRECTIONS = directionsOf({ root: ZERO, rotations: {} });

/** Joints whose positions moved against rest by more than `tolerance`. */
function movedJoints(p: Pose<J>, tolerance: number): J[] {
  const now = positions(p);
  return STICK_PLUS_JOINTS.filter((name) => distance(now[name], REST[name]) > tolerance);
}

describe('FIGURE-2.1 directions follow joint rotations', () => {
  it('FIGURE-2.1: the rest positions of forward kinematics are the summed rest offsets', () => {
    for (const name of STICK_PLUS_JOINTS) {
      expectNear(rest[name], REST[name], 1e-12, name);
    }
  });

  it('FIGURE-2.1: a neck turn of 90 degrees turns the face to +x', () => {
    const face = directionsOf(pose({ neck: { y: 90 } })).face;
    expectNear(face, rotateAboutAxis({ x: 0, y: 0, z: 1 }, 'y', 90), 1e-6);
    expectNear(face, { x: 1, y: 0, z: 0 }, 1e-6);
  });

  it('FIGURE-2.1: a forearm twist of 90 degrees turns each palm', () => {
    const left = directionsOf(pose({ leftElbow: { y: 90 } })).leftPalm;
    expectNear(left, rotateAboutAxis({ x: -1, y: 0, z: 0 }, 'y', 90), 1e-6);
    expectNear(left, { x: 0, y: 0, z: 1 }, 1e-6);
    const right = directionsOf(pose({ rightElbow: { y: 90 } })).rightPalm;
    expectNear(right, rotateAboutAxis({ x: 1, y: 0, z: 0 }, 'y', 90), 1e-6);
    expectNear(right, { x: 0, y: 0, z: -1 }, 1e-6);
  });

  it('FIGURE-2.1: an ankle rotation of 30 degrees about x turns each foot', () => {
    const left = directionsOf(pose({ leftAnkle: { x: 30 } })).leftFoot;
    expectNear(left, rotateAboutAxis(REST_DIRECTIONS.leftFoot, 'x', 30), 1e-6);
    const right = directionsOf(pose({ rightAnkle: { x: 30 } })).rightFoot;
    expectNear(right, rotateAboutAxis(REST_DIRECTIONS.rightFoot, 'x', 30), 1e-6);
  });

  it('FIGURE-2.1: at rest the directions are the face, palm and foot conventions', () => {
    expectNear(REST_DIRECTIONS.face, { x: 0, y: 0, z: 1 }, 1e-9);
    expectNear(REST_DIRECTIONS.leftPalm, { x: -1, y: 0, z: 0 }, 1e-9);
    expectNear(REST_DIRECTIONS.rightPalm, { x: 1, y: 0, z: 0 }, 1e-9);
    for (const foot of [REST_DIRECTIONS.leftFoot, REST_DIRECTIONS.rightFoot]) {
      expect(Math.abs(foot.x)).toBeLessThanOrEqual(1e-9);
      expect(foot.y).toBeLessThan(0);
      expect(foot.z).toBeGreaterThan(0);
    }
    expect(STICK_PLUS_DIRECTIONS.length).toBe(5);
    for (const name of STICK_PLUS_DIRECTIONS) {
      const v = REST_DIRECTIONS[name];
      expect(Math.abs(Math.hypot(v.x, v.y, v.z) - 1)).toBeLessThanOrEqual(1e-9);
    }
    for (const side of ['left', 'right'] as const) {
      const hand = sub(REST[`${side}HandTip`], REST[`${side}Wrist`]);
      const len = Math.hypot(hand.x, hand.y, hand.z);
      const palm = REST_DIRECTIONS[`${side}Palm`];
      const d = (palm.x * hand.x + palm.y * hand.y + palm.z * hand.z) / len;
      expect(Math.abs(d)).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-2.1: any rotation of a direction joint or its ancestors turns the direction about that axis', () => {
    let checked = 0;
    for (const name of STICK_PLUS_DIRECTIONS) {
      const def = SKELETON.directions[name];
      const chain: J[] = [def.joint];
      for (let p = SKELETON.joints.find((j) => j.name === def.joint)?.parent; p; ) {
        chain.push(p);
        p = SKELETON.joints.find((j) => j.name === p)?.parent;
      }
      for (const joint of chain) {
        for (const axis of AXES) {
          for (const angle of [30, -75]) {
            const got = directionsOf(pose({ [joint]: { [axis]: angle } }))[name];
            const want = rotateAboutAxis(REST_DIRECTIONS[name], axis, angle);
            expectNear(got, want, 1e-6, `${name} via ${joint} ${axis} ${angle}`);
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('FIGURE-2.1: a head turn does not turn the hands or the feet', () => {
    const turned = directionsOf(pose({ neck: { y: 90 } }));
    for (const name of ['leftPalm', 'rightPalm', 'leftFoot', 'rightFoot'] as const) {
      expectNear(turned[name], REST_DIRECTIONS[name], 1e-12, name);
    }
  });
});

describe('FIGURE-3.1 a rotation moves only descendants', () => {
  it('FIGURE-3.1: rotating any joint 30 degrees about any axis moves exactly its descendants', () => {
    let rotatedOffAxis = 0;
    for (const joint of STICK_PLUS_JOINTS) {
      const descendants = new Set<J>(descendantsOf(SKELETON, joint));
      for (const axis of AXES) {
        const now = positions(pose({ [joint]: { [axis]: 30 } }));
        for (const other of STICK_PLUS_JOINTS) {
          if (!descendants.has(other)) {
            expect(
              distance(now[other], REST[other]),
              `${other} vs ${joint}.${axis}`,
            ).toBeLessThanOrEqual(1e-12);
            continue;
          }
          const r = sub(REST[other], REST[joint]);
          const along = r.x * UNIT[axis].x + r.y * UNIT[axis].y + r.z * UNIT[axis].z;
          const offAxis = Math.hypot(
            r.x - along * UNIT[axis].x,
            r.y - along * UNIT[axis].y,
            r.z - along * UNIT[axis].z,
          );
          const moved = distance(now[other], REST[other]);
          if (offAxis > 1e-9) {
            expect(moved, `${other} under ${joint}.${axis}`).toBeGreaterThan(1e-6);
            rotatedOffAxis += 1;
          } else {
            expect(moved, `${other} on the axis of ${joint}.${axis}`).toBeLessThanOrEqual(1e-9);
          }
        }
      }
    }
    expect(rotatedOffAxis).toBeGreaterThan(100);
  });

  it('FIGURE-3.1: a shoulder turned 90 degrees about z swings the arm about the shoulder', () => {
    const now = positions(pose({ leftShoulder: { z: 90 } }));
    for (const name of ['leftElbow', 'leftWrist', 'leftHandTip'] as const) {
      const want = add(
        REST.leftShoulder,
        rotateAboutAxis(sub(REST[name], REST.leftShoulder), 'z', 90),
      );
      expectNear(now[name], want, 1e-9, name);
    }
  });

  it('FIGURE-3.1: zero rotations and the empty pose are the rest pose', () => {
    const zeros: Partial<Record<J, EulerDeg>> = {};
    for (const name of STICK_PLUS_JOINTS) {
      zeros[name] = { x: 0, y: 0, z: 0 };
    }
    for (const p of [
      { root: ZERO, rotations: zeros },
      { root: ZERO, rotations: {} },
    ]) {
      const now = positions(p);
      for (const name of STICK_PLUS_JOINTS) {
        expectNear(now[name], REST[name], 1e-12, name);
      }
    }
  });

  it('FIGURE-3.1: a left shoulder and a right hip together move only the arm and the leg below them', () => {
    const p = pose({ leftShoulder: { z: 40 }, rightHip: { x: 50 } });
    const moved = new Set(movedJoints(p, 1e-6));
    const expected = new Set<J>([
      'leftElbow',
      'leftWrist',
      'leftHandTip',
      'rightKnee',
      'rightAnkle',
      'rightToe',
    ]);
    expect(moved).toEqual(expected);
    expect(movedJoints(p, 1e-12).length).toBe(6);
  });

  it('FIGURE-3.1: the root translation moves every joint by that vector', () => {
    const root = { x: 0.1, y: -0.2, z: 0.3 };
    const now = positions({ root, rotations: {} });
    for (const name of STICK_PLUS_JOINTS) {
      expectNear(now[name], add(REST[name], root), 1e-12, name);
    }
  });

  it('FIGURE-3.1: a frozen pose is accepted and not changed', () => {
    const p = deepFreeze(
      pose({ leftShoulder: { x: 10, y: 20, z: 30 }, neck: { y: 5 } }, { x: 0.1, y: 0, z: 0 }),
    );
    const copy = structuredClone(p);
    expect(() => forwardKinematics(SKELETON, p)).not.toThrow();
    expect(p).toEqual(copy);
  });
});

describe('FIGURE-3.2 left and right are independent', () => {
  const LEFT_ARM: J[] = ['leftElbow', 'leftWrist', 'leftHandTip'];
  const RIGHT_ARM: J[] = ['rightElbow', 'rightWrist', 'rightHandTip'];
  const SHOULDER_L = { x: 45, y: -60, z: 90 };
  const SHOULDER_R = { x: 45, y: 60, z: -90 };

  it('FIGURE-3.2: the left shoulder moves no right-arm joint and nothing but the left arm', () => {
    const p = pose({ leftShoulder: SHOULDER_L });
    const now = positions(p);
    for (const name of ['rightShoulder', ...RIGHT_ARM] as J[]) {
      expect(distance(now[name], REST[name]), name).toBeLessThanOrEqual(1e-12);
    }
    const moved = new Set(movedJoints(p, 1e-12));
    expect(moved).toEqual(new Set(LEFT_ARM));
  });

  it('FIGURE-3.2: the left hip moves no right-leg joint', () => {
    const now = positions(pose({ leftHip: { x: 60, z: 20 } }));
    for (const name of ['rightHip', 'rightKnee', 'rightAnkle', 'rightToe'] as J[]) {
      expect(distance(now[name], REST[name]), name).toBeLessThanOrEqual(1e-12);
    }
  });

  it('FIGURE-3.2: mirrored shoulder angles give mirrored arms', () => {
    const left = positions(pose({ leftShoulder: SHOULDER_L }));
    const both = positions(pose({ leftShoulder: SHOULDER_L, rightShoulder: SHOULDER_R }));
    for (const name of LEFT_ARM) {
      expectNear(both[name], left[name], 1e-12, name);
    }
    for (const name of LEFT_ARM) {
      const right = both[`right${name.slice('left'.length)}` as J];
      expectNear(right, { x: -both[name].x, y: both[name].y, z: both[name].z }, 1e-9, name);
    }
  });

  it('FIGURE-3.2: the right shoulder alone moves no left-arm joint', () => {
    const now = positions(pose({ rightShoulder: SHOULDER_R }));
    for (const name of ['leftShoulder', ...LEFT_ARM] as J[]) {
      expect(distance(now[name], REST[name]), name).toBeLessThanOrEqual(1e-12);
    }
    expect(movedJoints(pose({ rightShoulder: SHOULDER_R }), 1e-6).length).toBe(3);
  });
});

describe('FIGURE-4.1 lengths hold', () => {
  const RANDOM_POSES = 200;

  it('FIGURE-4.1: bones() lists each non-root joint once, with its skeleton parent', () => {
    const all = bones(SKELETON);
    expect(all.length).toBe(21);
    const children = all.map((b) => b.child);
    expect(new Set(children).size).toBe(21);
    expect(children).not.toContain('pelvis');
    for (const bone of all) {
      expect(bone.parent).toBe(SKELETON.joints.find((j) => j.name === bone.child)?.parent);
    }
  });

  it('FIGURE-4.1: 200 random poses keep every bone at its rest length', () => {
    const random = mulberry32(1);
    const all = bones(SKELETON);
    for (let i = 0; i < RANDOM_POSES; i += 1) {
      const rotations: Partial<Record<J, EulerDeg>> = {};
      for (const name of STICK_PLUS_JOINTS) {
        rotations[name] = {
          x: random() * 360 - 180,
          y: random() * 360 - 180,
          z: random() * 360 - 180,
        };
      }
      const root = { x: random() * 2 - 1, y: random() * 2 - 1, z: random() * 2 - 1 };
      const now = positions({ root, rotations });
      for (const bone of all) {
        expect(
          Math.abs(distance(now[bone.parent], now[bone.child]) - bone.length),
        ).toBeLessThanOrEqual(1e-9);
      }
    }
  });
});
