/**
 * Linking: parts of movements, one after the other, as one movement without a
 * stop (decision 3 of `docs/changes/94-learn-and-flow/design.md`; LESSON-15.1).
 *
 * Each part is shifted in time and moved over the ground to where the one before
 * it ended, and the two keyframes at a join become one, so that every channel
 * runs on through it. That works only when both parts have the same pose there;
 * `linkMovements` refuses other parts.
 *
 * Units follow `skeleton/types.ts`: metres and degrees, y up; time in seconds.
 * Like `evaluate.ts`, it works for any movement and names no joint and no
 * movement.
 */

import type { EulerDeg, HandShape } from '../skeleton/types';
import { footAt, resolveSteps } from './steps';
import type { Foot, FootKey, FootSteps, Keyframe, Movement } from './types';

/** The part of a movement that a linked movement uses. */
export interface MovementPart<J extends string = string> {
  readonly movement: Movement<J>;
  /** Times of two keyframes of `movement`, seconds, `from < to`. */
  readonly from: number;
  readonly to: number;
}

/** How far two poses may differ at a join: the tolerances of `posesDiffer` (`blend.ts`). */
const MAX_DISTANCE = 1e-6;
const MAX_ANGLE = 1e-4;

/** A place or a distance over the ground, metres. */
interface Ground {
  readonly x: number;
  readonly z: number;
}

/** Makes the error for a part that cannot be used, from what is wrong with it. */
type Refuse = (problem: string) => RangeError;

/**
 * The channels `keyframe` keys, by name: `root.y`, the joint and the axis, or
 * `hands.left` and `hands.right`, whose value is the name of a shape.
 */
function channelsOf<J extends string>(
  keyframe: Keyframe<J>,
): ReadonlyMap<string, number | HandShape> {
  const channels = new Map<string, number | HandShape>();
  const parts: Readonly<Record<string, object | undefined>> = {
    ...keyframe.rotations,
    root: keyframe.root,
    hands: keyframe.hands,
  };
  for (const [part, axes] of Object.entries(parts)) {
    for (const [axis, value] of Object.entries(axes ?? {})) {
      if (value !== undefined) {
        channels.set(`${part}.${axis}`, value);
      }
    }
  }
  return channels;
}

/**
 * The keyframes at the ends of `part`. Throws if the part cannot be cut there: its
 * ends are not keyframes that key every channel of the movement, the movement has
 * constraints, which hold a place on the ground for all of it, or a foot is not
 * flat and at rest.
 */
function checkEnds<J extends string>(
  { movement, from, to }: MovementPart<J>,
  refuse: Refuse,
): readonly [Keyframe<J>, Keyframe<J>] {
  const { keyframes, duration, constraints = [], steps = [] } = movement;
  const first = keyframes.find(({ time }) => time === from);
  const last = keyframes.find(({ time }) => time === to);
  if (first === undefined || last === undefined || !(to > from)) {
    throw refuse(`must run from one keyframe to a later one, got ${from} to ${to}`);
  }
  if (constraints.length > 0) {
    throw refuse('a movement with constraints cannot be linked');
  }
  const channels = new Set(keyframes.flatMap((keyframe) => [...channelsOf(keyframe).keys()]));
  for (const end of [first, last]) {
    const keyed = channelsOf(end);
    for (const channel of channels) {
      if (!keyed.has(channel)) {
        throw refuse(`${channel} is not keyed at ${end.time}`);
      }
    }
  }
  for (const foot of steps) {
    const spans = resolveSteps(foot, duration);
    for (const time of [from, to]) {
      const moving = spans.some((s) => s.contact !== 'flat' && s.start < time && time < s.end);
      if (moving || footAt(foot, duration, time).pitch !== 0) {
        throw refuse(`${foot.chain.end} is not flat and at rest at ${time}`);
      }
    }
  }
  return [first, last];
}

/** Throws if the poses at a join differ, apart from the place of the root on the ground. */
function checkPose<J extends string>(
  before: Keyframe<J>,
  after: Keyframe<J>,
  refuse: Refuse,
): void {
  const a = channelsOf(before);
  const b = channelsOf(after);
  for (const channel of new Set([...a.keys(), ...b.keys()])) {
    if (channel === 'root.x' || channel === 'root.z') {
      continue;
    }
    // A channel that no keyframe of a movement keys is at its rest value.
    const rest = channel.startsWith('hands.') ? 'relaxed' : 0;
    const from = a.get(channel) ?? rest;
    const to = b.get(channel) ?? rest;
    // Written so that NaN fails too.
    const same =
      typeof from === 'number' && typeof to === 'number'
        ? Math.abs(to - from) <= (channel === 'root.y' ? MAX_DISTANCE : MAX_ANGLE)
        : from === to;
    if (!same) {
      throw refuse(`${channel} is ${to}, and ${from} at the end of the part before`);
    }
  }
}

/** Whether two entries of `steps` are about the same foot. */
function isSameFoot<J extends string>(a: FootSteps<J>, b: FootSteps<J>): boolean {
  const samePoint = (point: 'heel' | 'ball') =>
    (['x', 'y', 'z'] as const).every((axis) => a.sole[point][axis] === b.sole[point][axis]);
  return (
    (['start', 'mid', 'end'] as const).every((joint) => a.chain[joint] === b.chain[joint]) &&
    samePoint('heel') &&
    samePoint('ball')
  );
}

/**
 * The entry of `steps`, of the next part, for each of the linked `feet`, in their
 * order. Throws if that part has other feet.
 */
function matchFeet<J extends string>(
  feet: readonly FootSteps<J>[],
  steps: readonly FootSteps<J>[],
  refuse: Refuse,
): readonly FootSteps<J>[] {
  const matched = feet.flatMap((foot) => steps.find((other) => isSameFoot(foot, other)) ?? []);
  if (matched.length !== feet.length || steps.length !== feet.length) {
    throw refuse('the feet in its steps are not those of part 0');
  }
  return matched;
}

/** Throws if a foot of the next part is not where the part before left it, in `before`. */
function checkFoot(ankle: string, before: Foot, after: Foot, offset: Ground, refuse: Refuse): void {
  const distance = Math.hypot(
    after.ankle.x + offset.x - before.ankle.x,
    after.ankle.z + offset.z - before.ankle.z,
  );
  const turn = Math.abs(after.heading - before.heading);
  if (!(distance <= MAX_DISTANCE && turn <= MAX_ANGLE)) {
    throw refuse(
      `${ankle} is ${distance} m and ${turn} degrees from where the part before left it`,
    );
  }
}

function rootOnGround<J extends string>({ root }: Keyframe<J>): Ground {
  return { x: root?.x ?? 0, z: root?.z ?? 0 };
}

/** `keyframe` at `time`, its root moved by `offset`. A channel it does not key stays unkeyed. */
function moveKeyframe<J extends string>(
  keyframe: Keyframe<J>,
  time: number,
  offset: Ground,
): Keyframe<J> {
  const { root } = keyframe;
  return {
    ...keyframe,
    time,
    ...(root && {
      root: {
        ...root,
        ...(root.x !== undefined && { x: root.x + offset.x }),
        ...(root.z !== undefined && { z: root.z + offset.z }),
      },
    }),
  };
}

/**
 * One keyframe for both parts at a join, with the channels of both. Where both key a
 * channel the values are the same, but for the tolerance.
 */
function joinKeyframes<J extends string>(before: Keyframe<J>, after: Keyframe<J>): Keyframe<J> {
  const rotations: Partial<Record<J, Partial<EulerDeg>>> = {};
  for (const joint of Object.keys({ ...after.rotations, ...before.rotations }) as J[]) {
    rotations[joint] = { ...after.rotations?.[joint], ...before.rotations?.[joint] };
  }
  return {
    time: before.time,
    root: { ...after.root, ...before.root },
    rotations,
    ...((before.hands || after.hands) && { hands: { ...after.hands, ...before.hands } }),
  };
}

/**
 * What a foot does within the part, at the times `at` gives and moved by `offset`.
 *
 * The last key is always at the end of the part. A key runs from the key before it,
 * so without one there, the first step or turn of the next part would begin in this
 * one.
 */
function cutFootKeys<J extends string>(
  { keys }: FootSteps<J>,
  { from, to }: MovementPart<J>,
  at: (time: number) => number,
  offset: Ground,
): readonly FootKey[] {
  const cut = keys
    .filter(({ time }) => time > from && time <= to)
    .map((key): FootKey => {
      const time = at(key.time);
      return key.contact === 'air'
        ? { ...key, time, to: { x: key.to.x + offset.x, z: key.to.z + offset.z } }
        : { ...key, time };
    });
  const end = at(to);
  return cut[cut.length - 1]?.time === end ? cut : [...cut, { time: end, contact: 'flat' }];
}

/**
 * The `parts` one after the other, as one movement called `name`. It starts at the
 * first part's place on the ground. Within a part every foot does exactly what it
 * does in the part's own movement; near a join the curves of the other channels
 * differ a little from it, because they do not stop there.
 *
 * Throws a `RangeError` without parts, and for the first part that cannot be cut at
 * its ends or whose first pose is not the last pose of the part before. Its message
 * starts with `<name> part <index>:`. The arguments are not mutated.
 */
export function linkMovements<J extends string>(
  name: string,
  parts: readonly MovementPart<J>[],
): Movement<J> {
  if (parts.length === 0) {
    throw new RangeError(`${name}: needs at least one part`);
  }
  let duration = 0;
  let keyframes: readonly Keyframe<J>[] = [];
  let feet: readonly FootSteps<J>[] = [];
  /** The last keyframe of the part before, as its own movement has it. */
  let previous: Keyframe<J> | undefined;
  /**
   * Where the root is at the end of the part before. Kept apart from the keyframes,
   * which miss a channel that part does not key.
   */
  let reached: Ground = { x: 0, z: 0 };

  for (const [index, part] of parts.entries()) {
    const refuse: Refuse = (problem) => new RangeError(`${name} part ${index}: ${problem}`);
    const { movement, from, to } = part;
    const [first, last] = checkEnds(part, refuse);
    const start = duration;
    const at = (time: number): number => start + (time - from);
    const origin = rootOnGround(first);
    const offset: Ground =
      previous === undefined
        ? { x: 0, z: 0 }
        : { x: reached.x - origin.x, z: reached.z - origin.z };
    const moved = movement.keyframes
      .filter(({ time }) => time >= from && time <= to)
      .map((keyframe) => moveKeyframe(keyframe, at(keyframe.time), offset));

    if (previous === undefined) {
      keyframes = moved;
      feet = (movement.steps ?? []).map((foot) => {
        const { ankle, heading } = footAt(foot, movement.duration, from);
        return {
          ...foot,
          start: { x: ankle.x, z: ankle.z, heading },
          keys: cutFootKeys(foot, part, at, offset),
        };
      });
    } else {
      const matched = matchFeet(feet, movement.steps ?? [], refuse);
      checkPose(previous, first, refuse);
      for (const [i, foot] of matched.entries()) {
        const before = footAt(feet[i], start, start);
        const after = footAt(foot, movement.duration, from);
        checkFoot(foot.chain.end, before, after, offset, refuse);
      }
      const join = joinKeyframes(keyframes[keyframes.length - 1], moved[0]);
      keyframes = [...keyframes.slice(0, -1), join, ...moved.slice(1)];
      feet = feet.map((foot, i) => ({
        ...foot,
        keys: [...foot.keys, ...cutFootKeys(matched[i], part, at, offset)],
      }));
    }

    const end = rootOnGround(last);
    reached = { x: end.x + offset.x, z: end.z + offset.z };
    previous = last;
    duration = at(to);
  }
  return { name, duration, keyframes, ...(feet.length > 0 && { steps: feet }) };
}
