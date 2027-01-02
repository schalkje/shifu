// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { interpolateChannel } from '../animation/interpolate';
import type { ChannelKey } from '../animation/types';
import { quatRotate } from '../math/quat';
import { handsOf } from '../skeleton/hands';
import { directionVectors, forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import { STICK_PLUS_JOINTS, type StickPlusJointName, type Vec3 } from '../skeleton/types';
import {
  distance,
  kneeFlexionDeg,
  type MovementSample,
  maxHandDifference,
  maxPoseDifference,
  peakJointSpeed,
  sampleMovement,
  seatOf,
  weightsOf,
} from '../testing/helpers';
import { WUJI_QISHI, WUJI_QISHI_PHASES } from './wuji-qishi';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const PHASES = WUJI_QISHI_PHASES;
const KEYFRAME_TIMES = WUJI_QISHI.keyframes.map((k) => k.time);

const SAMPLES = sampleMovement(WUJI_QISHI, SKELETON, 0.01, KEYFRAME_TIMES);
const FINE = sampleMovement(WUJI_QISHI, SKELETON, 0.001, KEYFRAME_TIMES);

const poseAt = (t: number) => evaluate(WUJI_QISHI, SKELETON, t);
const worldAt = (t: number) => forwardKinematics(SKELETON, poseAt(t));
const posAt = (t: number, joint: J): Vec3 => worldAt(t)[joint].position;
const SIDES = ['left', 'right'] as const;
const FEET = ['leftAnkle', 'rightAnkle', 'leftToe', 'rightToe'] as const;

type World = MovementSample<J>['world'];

const heelOf = (world: World, side: 'left' | 'right'): Vec3 => {
  const { position, rotation } = world[`${side}Ankle`];
  const offset = quatRotate(rotation, STICK_PLUS_SOLE.heel);
  return { x: position.x + offset.x, y: position.y + offset.y, z: position.z + offset.z };
};

/** A foot is lifted when the lower of its heel and toe is above the ground. */
const lifted = (world: World, side: 'left' | 'right'): boolean =>
  Math.min(heelOf(world, side).y, world[`${side}Toe`].position.y) > 1e-6;

const limitsOf = (name: J) => {
  const joint = SKELETON.joints.find((j) => j.name === name);
  if (joint === undefined) {
    throw new Error(`no joint ${name}`);
  }
  return joint;
};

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
  const joints = new Set(keyframes.flatMap((k) => Object.keys(k.rotations ?? {})));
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
  violations: string[];
} {
  const violations: string[] = [];
  const all = channelsOf(keyframes);
  for (const { name, keys } of all) {
    for (let i = 0; i + 1 < keys.length; i += 1) {
      const k0 = keys[i];
      const k1 = keys[i + 1];
      const n = Math.round((k1.time - k0.time) / 0.001);
      const lo = Math.min(k0.value, k1.value) - 1e-9;
      const hi = Math.max(k0.value, k1.value) + 1e-9;
      for (let j = 0; j <= n; j += 1) {
        const t = j === n ? k1.time : k0.time + j * 0.001;
        const f = interpolateChannel(keys, t);
        const equalBroken = k0.value === k1.value && !(Math.abs(f - k0.value) <= 1e-9);
        if (!(f >= lo && f <= hi) || equalBroken) {
          violations.push(`${name} ${k0.time}-${k1.time} at ${t}: ${f}`);
        }
      }
    }
  }
  return { channels: all.length, violations };
}

/** The 1 ms samples from `from` to `to` seconds, both included. */
const between = (from: number, to: number) =>
  FINE.filter((s) => s.t >= from - 1e-9 && s.t <= to + 1e-9);

/** The samples from `from` to `to` whose value is not within `[min, max]` (1e-9). */
function outside(
  from: number,
  to: number,
  value: (s: MovementSample<J>) => number,
  min: number,
  max = min,
): string[] {
  const samples = between(from, to);
  const bad = samples.filter((s) => !(value(s) >= min - 1e-9 && value(s) <= max + 1e-9));
  if (samples.length !== Math.round((to - from) * 1000) + 1) {
    return [`${samples.length} samples from ${from} to ${to}`];
  }
  return bad.slice(0, 5).map((s) => `at ${s.t}: ${value(s)}`);
}

describe('Wuji to Qi Shi: lengths and limits', () => {
  it('FIGURE-4.1: every bone keeps its rest length in all 1601 samples', () => {
    expect(SAMPLES.length).toBe(1601);
    let bones = 0;
    const violations: string[] = [];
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
        if (!(Math.abs(length - rest) <= 1e-6)) {
          violations.push(`${joint.name} at ${sample.t}: ${length}, rest ${rest}`);
        }
        bones += 1;
      }
    }
    expect(bones).toBe(33621);
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-5.3: the solved hip, knee and ankle angles of both legs are within the limits', () => {
    let checked = 0;
    const violations: string[] = [];
    for (const sample of SAMPLES) {
      for (const side of SIDES) {
        for (const part of ['Hip', 'Knee', 'Ankle'] as const) {
          const name = `${side}${part}` as J;
          const { limits } = limitsOf(name);
          for (const axis of ['x', 'y', 'z'] as const) {
            const angle = sample.pose.rotations[name]?.[axis] ?? Number.NaN;
            if (!(angle >= limits[axis].min - 1e-9 && angle <= limits[axis].max + 1e-9)) {
              violations.push(`${name}.${axis} at ${sample.t}: ${angle}`);
            }
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBe(28818);
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-5.3: both knees bend at least 5 degrees in every sample and never beyond the limit', () => {
    const knee = limitsOf('leftKnee');
    const limit = knee.limits[knee.hinge?.axis ?? 'x'].max;
    expect(SAMPLES.length).toBe(1601);
    const violations: string[] = [];
    for (const sample of SAMPLES) {
      for (const side of SIDES) {
        const flexion = kneeFlexionDeg(sample.world, side);
        if (!(flexion >= 5 && flexion <= limit)) {
          violations.push(`${side} at ${sample.t}: ${flexion}`);
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-5.3: the keyed channels of the other joints stay within the limits without clamping', () => {
    let channels = 0;
    const violations: string[] = [];
    for (const joint of SKELETON.joints) {
      if (/(Hip|Knee|Ankle)$/.test(joint.name)) {
        continue;
      }
      for (const axis of ['x', 'y', 'z'] as const) {
        const keys: ChannelKey[] = [];
        for (const k of WUJI_QISHI.keyframes) {
          const value = k.rotations?.[joint.name]?.[axis];
          if (value !== undefined) {
            keys.push({ time: k.time, value });
          }
        }
        if (keys.length === 0) {
          continue;
        }
        channels += 1;
        const range = joint.limits[axis];
        for (const { t } of SAMPLES) {
          const v = interpolateChannel(keys, t);
          if (!(v >= range.min && v <= range.max)) {
            violations.push(`${joint.name}.${axis} at ${t}: ${v}`);
          }
        }
      }
    }
    expect(channels).toBeGreaterThanOrEqual(10);
    expect(violations.slice(0, 5)).toEqual([]);
  });
});

describe('Wuji to Qi Shi: smoothness', () => {
  it('FIGURE-6.1: position and velocity are continuous at every inner keyframe', () => {
    const delta = 1e-6;
    const peak = peakJointSpeed(SAMPLES);
    expect(peak).toBeGreaterThan(0.05);
    const inner = KEYFRAME_TIMES.filter((t) => t > 0 && t < WUJI_QISHI.duration);
    expect(inner).toEqual([2, 3.5, 5, 6, 10, 14]);
    const v = (a: Vec3, b: Vec3): Vec3 => ({
      x: (a.x - b.x) / delta,
      y: (a.y - b.y) / delta,
      z: (a.z - b.z) / delta,
    });
    const violations: string[] = [];
    for (const tk of inner) {
      const before2 = worldAt(tk - 2 * delta);
      const before = worldAt(tk - delta);
      const after = worldAt(tk + delta);
      const after2 = worldAt(tk + 2 * delta);
      for (const joint of STICK_PLUS_JOINTS) {
        const jump = distance(after[joint].position, before[joint].position);
        if (!(jump < 1e-5)) {
          violations.push(`${joint} at ${tk} jumps ${jump} m`);
        }
        const change = distance(
          v(after2[joint].position, after[joint].position),
          v(before[joint].position, before2[joint].position),
        );
        if (!(change < 0.01 * peak)) {
          violations.push(`${joint} at ${tk} changes velocity by ${change}, peak ${peak} m/s`);
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-6.2: no joint moves more than 2 mm between 1 ms samples', () => {
    expect(FINE.length).toBe(16001);
    let worst = { move: 0, joint: '', t: 0 };
    for (let i = 0; i + 1 < FINE.length; i += 1) {
      for (const joint of STICK_PLUS_JOINTS) {
        const move = distance(FINE[i].world[joint].position, FINE[i + 1].world[joint].position);
        if (!(move <= worst.move)) {
          worst = { move, joint, t: FINE[i].t };
        }
      }
    }
    expect(worst.move, `by ${worst.joint} at ${worst.t} s`).toBeLessThanOrEqual(0.002);
  });

  it('FIGURE-6.2: the knees never straighten at any 1 ms sample', () => {
    expect(FINE.length).toBe(16001);
    const violations: string[] = [];
    for (const sample of FINE) {
      for (const side of SIDES) {
        const flexion = kneeFlexionDeg(sample.world, side);
        if (!(flexion >= 5)) {
          violations.push(`${side} at ${sample.t}: ${flexion}`);
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });
});

describe('Wuji to Qi Shi: no overshoot', () => {
  const rootX = (s: MovementSample<J>) => s.pose.root.x;
  const rootY = (s: MovementSample<J>) => s.pose.root.y;
  const shoulderX = (s: MovementSample<J>) => s.pose.rotations.leftShoulder?.x ?? Number.NaN;

  it('FIGURE-6.3: no channel leaves the range of its two keys at any 1 ms sample', () => {
    const result = boundViolations(WUJI_QISHI.keyframes as readonly Keyed[]);
    expect(result.channels).toBeGreaterThanOrEqual(14);
    expect(result.violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-6.3: the pelvis height holds where its keys hold and stays between them', () => {
    expect(outside(0, 2, rootY, -0.02)).toEqual([]);
    expect(outside(6, 10, rootY, -0.02)).toEqual([]);
    expect(outside(0, 6, rootY, -0.035, -0.02)).toEqual([]);
    expect(outside(14, 16, rootY, -0.07)).toEqual([]);
  });

  it('FIGURE-6.3: the pelvis moves sideways only within its keys', () => {
    expect(outside(0, 2, rootX, -0.15)).toEqual([]);
    expect(outside(0, 16, rootX, -0.2, 0)).toEqual([]);
    expect(outside(6, 16, rootX, 0)).toEqual([]);
  });

  it('FIGURE-6.3: the left shoulder holds still, then never passes its highest raise', () => {
    const at = (t: number) => poseAt(t).rotations.leftShoulder?.x ?? Number.NaN;
    expect(outside(0, 6, shoulderX, at(0))).toEqual([]);
    expect(outside(0, 16, shoulderX, at(10), Number.POSITIVE_INFINITY)).toEqual([]);
    expect(outside(14, 16, shoulderX, at(14))).toEqual([]);
  });
});

describe('Wuji to Qi Shi: the ground and the body', () => {
  it('FIGURE-7.2: no joint and no heel goes below the ground', () => {
    expect(SAMPLES.length).toBe(1601);
    let lowest = { y: Number.POSITIVE_INFINITY, name: '', t: 0 };
    for (const { t, world } of SAMPLES) {
      const points: [string, Vec3][] = STICK_PLUS_JOINTS.map((j) => [j, world[j].position]);
      for (const side of SIDES) {
        points.push([`${side} heel`, heelOf(world, side)]);
      }
      for (const [name, { y }] of points) {
        if (!(y >= lowest.y)) {
          lowest = { y, name, t };
        }
      }
    }
    expect(lowest.y, `${lowest.name} at ${lowest.t} s`).toBeGreaterThanOrEqual(-1e-6);
  });

  it('FIGURE-7.2: a foot that stands has its heel and toe on the ground', () => {
    expect(SAMPLES.length).toBe(1601);
    let checked = 0;
    const violations: string[] = [];
    for (const { t, world } of SAMPLES) {
      const standing =
        t <= 3.5 + 1e-9 || t >= 5 - 1e-9 ? (['left', 'right'] as const) : (['right'] as const);
      for (const side of standing) {
        for (const y of [world[`${side}Toe`].position.y, heelOf(world, side).y]) {
          if (!(Math.abs(y) <= 1e-6)) {
            violations.push(`${side} at ${t}: ${y}`);
          }
          checked += 1;
        }
      }
    }
    // The right foot in 1601 samples; the left one in all but the 149 of its step.
    expect(checked).toBe(2 * (1601 + 1452));
    expect(violations.slice(0, 5)).toEqual([]);
  });

  const pelvisY = (t: number) => posAt(t, 'pelvis').y;
  const flexion = (t: number, side: 'left' | 'right') => kneeFlexionDeg(worldAt(t), side);

  it('FIGURE-7.3: the pelvis is lower and the knees are more bent at the end of the lowering', () => {
    const drop = pelvisY(0) - pelvisY(14);
    expect(drop).toBeGreaterThanOrEqual(0.03);
    expect(drop).toBeLessThanOrEqual(0.3);
    for (const side of SIDES) {
      expect(flexion(14, side) - flexion(0, side), side).toBeGreaterThan(1);
    }
  });

  it('FIGURE-7.3: the body sinks in the lowering, not in the rise', () => {
    expect(pelvisY(10) - pelvisY(14)).toBeGreaterThanOrEqual(0.01);
  });

  it('FIGURE-7.3: the feet stay while the pelvis sinks', () => {
    for (const joint of ['leftAnkle', 'rightAnkle'] as const) {
      expect(distance(posAt(14, joint), posAt(6, joint)), joint).toBeLessThanOrEqual(0.001);
    }
  });
});

describe('Wuji to Qi Shi: the phases', () => {
  const flexion = (t: number, side: 'left' | 'right') => kneeFlexionDeg(worldAt(t), side);
  const palmY = (t: number, side: 'left' | 'right') =>
    directionVectors(SKELETON, worldAt(t))[`${side}Palm`].y;

  it('FIGURE-8.1: the phase times, the duration, the name and the pelvis keys', () => {
    expect(PHASES).toEqual({ start: 0, step: 2, stepped: 6, peak: 10, lowered: 14, end: 16 });
    expect(WUJI_QISHI.duration).toBe(16);
    expect(WUJI_QISHI.name).toBe('Wuji to Qi Shi');
    expect(KEYFRAME_TIMES).toEqual([0, 2, 3.5, 5, 6, 10, 14, 16]);
    const roots = [
      [-0.15, -0.02],
      [-0.15, -0.02],
      [-0.2, -0.035],
      [-0.18, -0.035],
      [0, -0.02],
      [0, -0.02],
      [0, -0.07],
      [0, -0.07],
    ];
    WUJI_QISHI.keyframes.forEach((k, i) => {
      expect(k.root?.x, `x at ${k.time}`).toBeCloseTo(roots[i][0], 9);
      expect(k.root?.y, `y at ${k.time}`).toBeCloseTo(roots[i][1], 9);
      expect(k.root?.z ?? 0, `z at ${k.time}`).toBeCloseTo(0, 9);
    });
  });

  it('FIGURE-8.1: at 0 and 6 s the hands hang beside the body, below the hips', () => {
    for (const t of [0, 6]) {
      const world = worldAt(t);
      for (const side of SIDES) {
        const label = `${side} at ${t}`;
        const hand = world[`${side}HandTip`].position;
        const dx = (hand.x - world.pelvis.position.x) * (side === 'left' ? 1 : -1);
        expect(world[`${side}Hip`].position.y - hand.y, label).toBeGreaterThanOrEqual(0.05);
        expect(dx, label).toBeGreaterThanOrEqual(0.1);
        expect(dx, label).toBeLessThanOrEqual(0.4);
        expect(Math.abs(hand.z - world.pelvis.position.z), label).toBeLessThanOrEqual(0.12);
      }
    }
  });

  it('FIGURE-8.1: at 10 s the hands are in front at shoulder height, palms down', () => {
    const world = worldAt(10);
    for (const side of SIDES) {
      const hand = world[`${side}HandTip`].position;
      const wrist = world[`${side}Wrist`].position;
      const shoulder = world[`${side}Shoulder`].position;
      expect(hand.z - world.chest.position.z, side).toBeGreaterThanOrEqual(0.2);
      expect(Math.abs(wrist.y - shoulder.y), side).toBeLessThanOrEqual(0.05);
      expect(Math.abs(hand.x - shoulder.x), side).toBeLessThanOrEqual(0.15);
      expect(palmY(10, side), side).toBeLessThanOrEqual(-0.9);
    }
  });

  it('FIGURE-8.1: at 14 s the hands are in front of the abdomen, palms down', () => {
    const world = worldAt(14);
    for (const side of SIDES) {
      const hand = world[`${side}HandTip`].position;
      const wrist = world[`${side}Wrist`].position;
      const shoulder = world[`${side}Shoulder`].position;
      expect(wrist.y, side).toBeGreaterThanOrEqual(0.9);
      expect(wrist.y, side).toBeLessThanOrEqual(1.05);
      expect(hand.z - world.pelvis.position.z, side).toBeGreaterThanOrEqual(0.15);
      expect(Math.abs(hand.x - shoulder.x), side).toBeLessThanOrEqual(0.15);
      expect(palmY(14, side), side).toBeLessThanOrEqual(-0.9);
    }
  });

  it('FIGURE-8.1: the knees are bent 10 degrees more at 14 s than at 10 s', () => {
    for (const side of SIDES) {
      expect(flexion(14, side) - flexion(10, side), side).toBeGreaterThanOrEqual(10);
    }
  });

  it('FIGURE-8.1: the hands rise by 10 s and fall by 14 s, and the knees do not bend in the rise', () => {
    for (const side of SIDES) {
      const y = (t: number) => posAt(t, `${side}Wrist`).y;
      expect(y(10) - y(0), side).toBeGreaterThanOrEqual(0.3);
      expect(y(10) - y(14), side).toBeGreaterThanOrEqual(0.25);
      expect(flexion(10, side) - flexion(0, side), side).toBeLessThanOrEqual(5);
    }
  });

  it('FIGURE-8.1: the lowered pose is held still from 14 to 16 s', () => {
    const lowered = poseAt(14);
    const held = between(14, 16);
    expect(held.length).toBe(2001);
    let worst = 0;
    for (const { pose } of held) {
      worst = Math.max(worst, maxPoseDifference(pose, lowered));
    }
    expect(worst).toBeLessThanOrEqual(1e-9);
    const end = worldAt(16);
    const before = worldAt(16 - 1e-4);
    let joints = 0;
    for (const joint of STICK_PLUS_JOINTS) {
      const speed = distance(end[joint].position, before[joint].position) / 1e-4;
      expect(speed, joint).toBeLessThanOrEqual(0.001);
      joints += 1;
    }
    expect(joints).toBe(22);
  });

  it('FIGURE-8.1: the movement holds its first pose before the start and its last after the end', () => {
    expect(poseAt(-1)).toEqual(poseAt(0));
    expect(poseAt(17)).toEqual(poseAt(16));
  });
});

describe('Wuji to Qi Shi: the step to shoulder width', () => {
  const near = (actual: Vec3, expected: Vec3) => distance(actual, expected);

  it('FIGURE-8.2: at 0 s the feet are together and flat on the ground', () => {
    const world = worldAt(0);
    expect(near(world.leftAnkle.position, { x: -0.1, y: 0.07, z: 0 })).toBeLessThanOrEqual(1e-6);
    expect(near(world.rightAnkle.position, { x: -0.2, y: 0.07, z: 0 })).toBeLessThanOrEqual(1e-6);
    expect(distance(world.leftAnkle.position, world.rightAnkle.position)).toBeCloseTo(0.1, 6);
    for (const side of SIDES) {
      expect(Math.abs(heelOf(world, side).y), side).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(world[`${side}Toe`].position.y), side).toBeLessThanOrEqual(1e-6);
    }
  });

  it('FIGURE-8.2: the left foot is lifted once, from 3.5 to 5 s', () => {
    expect(FINE.length).toBe(16001);
    const runs: [number, number][] = [];
    let inRun = false;
    for (const { t, world } of FINE) {
      const up = lifted(world, 'left');
      if (up && !inRun) {
        runs.push([t, t]);
      } else if (up) {
        runs[runs.length - 1][1] = t;
      }
      inRun = up;
    }
    expect(runs.length).toBe(1);
    const [first, last] = runs[0];
    expect(first).toBeGreaterThan(3.5);
    expect(first).toBeLessThanOrEqual(3.51 + 1e-9);
    expect(last).toBeGreaterThanOrEqual(4.99 - 1e-9);
    expect(last).toBeLessThan(5);
    expect(Math.abs(posAt(4.25, 'leftAnkle').y - 0.12)).toBeLessThanOrEqual(1e-6);
  });

  it('FIGURE-8.2: the left foot lands shoulder width from the right one', () => {
    expect(near(posAt(5, 'leftAnkle'), { x: 0.2, y: 0.07, z: 0 })).toBeLessThanOrEqual(1e-6);
    const samples = between(5, 16);
    expect(samples.length).toBe(11001);
    let worst = { off: 0, t: 0 };
    for (const { t, world } of samples) {
      const off = Math.abs(
        distance(world.leftAnkle.position, world.rightAnkle.position) -
          distance(world.leftShoulder.position, world.rightShoulder.position),
      );
      if (!(off <= worst.off)) {
        worst = { off, t };
      }
    }
    expect(worst.off, `at ${worst.t} s`).toBeLessThanOrEqual(0.01);
  });

  /** The largest move of a foot's ankle or toe from its place at `from`, over the samples. */
  function slide(side: 'left' | 'right', from: number): number {
    const start = worldAt(from);
    const joints = FEET.filter((joint) => joint.startsWith(side));
    let worst = 0;
    for (const { world } of between(from, 16)) {
      for (const joint of joints) {
        worst = Math.max(worst, distance(world[joint].position, start[joint].position));
      }
    }
    return worst;
  }

  it('FIGURE-8.2: the right foot never moves and is never lifted', () => {
    expect(FINE.length).toBe(16001);
    expect(slide('right', 0)).toBeLessThanOrEqual(0.001);
    expect(FINE.filter((s) => lifted(s.world, 'right')).map((s) => s.t)).toEqual([]);
  });

  it('FIGURE-8.2: the left foot does not slide once it has landed', () => {
    expect(between(5, 16).length).toBe(11001);
    expect(slide('left', 5)).toBeLessThanOrEqual(0.001);
  });

  it('FIGURE-8.2: both feet stay flat, toes to +z, in every sample', () => {
    expect(SAMPLES.length).toBe(1601);
    let worst = { off: 0, joint: '', t: 0 };
    for (const { t, world } of SAMPLES) {
      for (const joint of ['leftAnkle', 'rightAnkle'] as const) {
        for (const axis of [
          { x: 1, y: 0, z: 0 },
          { x: 0, y: 1, z: 0 },
          { x: 0, y: 0, z: 1 },
        ]) {
          const off = distance(quatRotate(world[joint].rotation, axis), axis);
          if (!(off <= worst.off)) {
            worst = { off, joint, t };
          }
        }
      }
    }
    expect(worst.off, `${worst.joint} at ${worst.t} s`).toBeLessThanOrEqual(1e-9);
  });
});

describe('Wuji to Qi Shi: the palms', () => {
  const seat = (world: World, side: 'left' | 'right'): number =>
    seatOf(
      directionVectors(SKELETON, world)[`${side}Palm`],
      world[`${side}Elbow`].position,
      world[`${side}Wrist`].position,
    );

  const both = (part: Parameters<typeof weightsOf>[0]) => ({
    hands: { left: weightsOf(part), right: weightsOf(part) },
  });

  it('FIGURE-8.3 a: the palms are relaxed while the arms hang and rise, and the hands then hang a little', () => {
    for (const t of [0, 1, 3, 5.5, 6, 8, 10]) {
      expect(maxHandDifference(poseAt(t), both({ relaxed: 1 })), `at ${t}`).toBeLessThanOrEqual(
        1e-9,
      );
      for (const side of SIDES) {
        const bend = seat(worldAt(t), side);
        expect(bend, `${side} at ${t}`).toBeLessThanOrEqual(0.05);
        expect(bend, `${side} at ${t}`).toBeGreaterThanOrEqual(t <= 6 ? -0.05 : -0.26);
      }
    }
    for (const side of SIDES) {
      // sin(-15) cos(8): the fingers hang 15 degrees from the line of the forearm.
      expect(Math.abs(seat(worldAt(10), side) + 0.256), side).toBeLessThanOrEqual(0.005);
    }
  });

  it('FIGURE-8.3 b: the palms are settled, with the wrists bent, once the arms have pressed down', () => {
    for (const t of [14, 15, 16]) {
      expect(maxHandDifference(poseAt(t), both({ settled: 1 })), `at ${t}`).toBeLessThanOrEqual(
        1e-9,
      );
      for (const side of SIDES) {
        expect(seat(worldAt(t), side), `${side} at ${t}`).toBeGreaterThanOrEqual(0.5);
      }
    }
  });

  it('FIGURE-8.3 c: the palms settle gradually while the arms lower', () => {
    for (const [t, settled] of [
      [11, 0.15625],
      [12, 0.5],
      [13, 0.84375],
    ]) {
      const expected = both({ settled, relaxed: 1 - settled });
      expect(maxHandDifference(poseAt(t), expected), `at ${t}`).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-8.3 d: from 10 to 14 s the wrists only seat, the palms only settle, without a jump', () => {
    const samples = between(10, 14);
    expect(samples.length).toBe(4001);
    let fall = 0;
    let weight = 0;
    let angle = 0;
    for (let i = 1; i < samples.length; i += 1) {
      const a = samples[i - 1];
      const b = samples[i];
      weight = Math.max(weight, maxHandDifference(a.pose, b.pose));
      for (const side of SIDES) {
        fall = Math.max(
          fall,
          seat(a.world, side) - seat(b.world, side),
          handsOf(a.pose)[side].settled - handsOf(b.pose)[side].settled,
        );
        for (const axis of ['x', 'y', 'z'] as const) {
          const turned =
            (b.pose.rotations[`${side}Wrist`]?.[axis] ?? Number.NaN) -
            (a.pose.rotations[`${side}Wrist`]?.[axis] ?? Number.NaN);
          angle = Math.max(angle, Math.abs(turned));
        }
      }
    }
    expect(fall).toBeLessThanOrEqual(1e-12);
    expect(weight).toBeLessThanOrEqual(0.001);
    expect(angle).toBeLessThanOrEqual(0.045);
  });

  it('FIGURE-8.3 e: every keyframe that keys an arm names the shape of both hands', () => {
    const arms = WUJI_QISHI.keyframes.filter((k) =>
      Object.keys(k.rotations ?? {}).some((joint) => /Shoulder|Elbow|Wrist/.test(joint)),
    );
    expect(arms.length).toBeGreaterThan(0);
    for (const { time, hands } of arms) {
      expect(hands?.left, `left at ${time}`).toBeDefined();
      expect(hands?.right, `right at ${time}`).toBeDefined();
    }
  });
});
