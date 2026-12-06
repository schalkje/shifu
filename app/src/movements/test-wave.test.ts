// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { interpolateChannel } from '../animation/interpolate';
import type { ChannelKey } from '../animation/types';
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

type Keyed = {
  readonly time: number;
  readonly rotations?: Record<string, Partial<Record<'x' | 'y' | 'z', number>>>;
  readonly root?: Partial<Record<'x' | 'y' | 'z', number>>;
};

/** Every channel (root x, y, z and each joint's Euler angles) with the keys that name it. */
function channelsOf(keyframes: readonly Keyed[]): { name: string; keys: ChannelKey[] }[] {
  const out: { name: string; keys: ChannelKey[] }[] = [];
  const add = (name: string, pick: (k: Keyed) => number | undefined) => {
    const keys: ChannelKey[] = [];
    for (const k of keyframes) {
      const value = pick(k);
      if (value !== undefined) {
        keys.push({ time: k.time, value });
      }
    }
    if (keys.length > 0) {
      out.push({ name, keys });
    }
  };
  for (const axis of ['x', 'y', 'z'] as const) {
    add(`root.${axis}`, (k) => k.root?.[axis]);
  }
  const joints = new Set<string>();
  for (const k of keyframes) {
    for (const j of Object.keys(k.rotations ?? {})) {
      joints.add(j);
    }
  }
  for (const joint of joints) {
    for (const axis of ['x', 'y', 'z'] as const) {
      add(`${joint}.${axis}`, (k) => k.rotations?.[joint]?.[axis]);
    }
  }
  return out;
}

/** Checks the range bound and the equal-keys rule at every 1 ms of every segment. */
function boundViolations(keyframes: readonly Keyed[]): {
  channels: number;
  segments: number;
  violations: string[];
} {
  const violations: string[] = [];
  let segments = 0;
  const all = channelsOf(keyframes);
  for (const { name, keys } of all) {
    for (let i = 0; i + 1 < keys.length; i += 1) {
      const k0 = keys[i];
      const k1 = keys[i + 1];
      segments += 1;
      const n = Math.round((k1.time - k0.time) / 0.001);
      const lo = Math.min(k0.value, k1.value) - 1e-9;
      const hi = Math.max(k0.value, k1.value) + 1e-9;
      for (let j = 0; j <= n; j += 1) {
        const t = j === n ? k1.time : k0.time + j * 0.001;
        const f = interpolateChannel(keys, t);
        const equalBroken = k0.value === k1.value && Math.abs(f - k0.value) > 1e-9;
        if (!(f >= lo && f <= hi) || equalBroken) {
          violations.push(`${name} ${k0.time}-${k1.time} at ${t}: ${f}`);
        }
      }
    }
  }
  return { channels: all.length, segments, violations };
}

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
      [0.5, -45],
      [1, -90],
      [1.25, -75],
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

describe('the test wave: no overshoot', () => {
  it('FIGURE-6.3: no channel of the test wave leaves the range of its two keys at any 1 ms sample', () => {
    const result = boundViolations(TEST_WAVE.keyframes as readonly Keyed[]);
    expect(result.channels).toBe(3);
    expect(result.segments).toBe(10);
    expect(result.violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-6.3: every inner key of the shoulder is a local extreme, so each segment is a smoothstep', () => {
    for (const [t, z] of [
      [0.5, -45],
      [1.25, -75],
      [2.25, -75],
      [2.75, -75],
      [3.5, -45],
    ] as const) {
      near(zAt(t), z, 1e-9);
    }
    for (let i = 0; i <= 4000; i += 1) {
      const z = zAt(i * 0.001);
      expect(z, `at ${i * 0.001}`).toBeGreaterThanOrEqual(-90 - 1e-9);
      expect(z, `at ${i * 0.001}`).toBeLessThanOrEqual(1e-9);
    }
    near(rootAt(1).x, 0.015, 1e-9);
    near(rootAt(1).y, -0.04, 1e-9);
  });

  it('FIGURE-6.3: each channel uses its own keys: the root has 3 keys, the shoulder 7', () => {
    const channels = Object.fromEntries(
      (() => {
        const out: [string, number][] = [];
        for (const c of channelsOfWave()) {
          out.push([c.name, c.keys.length]);
        }
        return out;
      })(),
    );
    expect(channels).toEqual({ 'root.x': 3, 'root.y': 3, 'rightShoulder.z': 7 });
  });
});

function channelsOfWave() {
  return channelsOf(TEST_WAVE.keyframes as readonly Keyed[]);
}
