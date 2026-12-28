/**
 * Steps: where a foot is at any time of a movement, and the leg that follows it
 * (decisions 1, 2, 3 and 5 of `docs/changes/19-stepping/design.md`; FIGURE-18).
 *
 * The keys of a foot are resolved into spans, one after the other. In a span
 * the foot stands still, turns about its heel or its ball, or moves through the
 * air, and it is at rest at both ends. The span says where the ankle is, and the
 * two-bone solver sets the leg.
 *
 * Units follow `skeleton/types.ts`: metres and degrees, y up, the ground at
 * y = 0; time in seconds. Like `evaluate.ts`, it works for any skeleton and any
 * movement and names no joint and no movement.
 */

import { degToRad, quatFromAxisAngle, quatMultiply, quatRotate } from '../math/quat';
import { add, subtract } from '../math/vec3';
import { solveTwoBoneIk } from '../skeleton/ik';
import type { Pose, Quat, Skeleton, TwoBoneChain, Vec3 } from '../skeleton/types';
import type {
  Foot,
  FootKey,
  FootPlace,
  FootSpan,
  FootState,
  FootSteps,
  Movement,
  Sole,
} from './types';

/** How far the ankle rises in a step that gives no `lift`, in metres. */
const DEFAULT_LIFT = 0.08;

const X_AXIS: Vec3 = { x: 1, y: 0, z: 0 };
const Y_AXIS: Vec3 = { x: 0, y: 1, z: 0 };

/** The eased fraction `3u^2 - 2u^3`: its speed is 0 at 0 and at 1. */
function ease(u: number): number {
  return u * u * (3 - 2 * u);
}

function mix(a: number, b: number, w: number): number {
  return a + (b - a) * w;
}

/**
 * The foot's world orientation, `Ry(heading) * Rx(-pitch)`: a positive heading
 * turns the toes to +x, a positive pitch lifts them. The identity is the foot
 * flat, the toes towards +z.
 */
export function footRotation(foot: Pick<Foot, 'heading' | 'pitch'>): Quat {
  return quatMultiply(
    quatFromAxisAngle(Y_AXIS, degToRad(foot.heading)),
    quatFromAxisAngle(X_AXIS, degToRad(-foot.pitch)),
  );
}

/** The foot standing flat on the ground at `place`. */
export function flatFoot(place: FootPlace, sole: Sole): Foot {
  return {
    ankle: { x: place.x, y: -sole.ball.y, z: place.z },
    heading: place.heading,
    pitch: 0,
  };
}

/** The world position of `point`, given in the ankle's frame. */
function pointOf(foot: Foot, point: Vec3): Vec3 {
  return add(foot.ankle, quatRotate(footRotation(foot), point));
}

/**
 * Turns the foot to `heading` and `pitch` about a sole point, given in the
 * ankle's frame, that stays where it is in the world.
 */
export function rollFoot(foot: Foot, point: Vec3, heading: number, pitch: number): Foot {
  const turned = quatRotate(footRotation({ heading, pitch }), point);
  return { ankle: subtract(pointOf(foot, point), turned), heading, pitch };
}

/**
 * The foot a fraction `u` of the way through the air: everything eases from
 * `from` to `to`, and the ankle rises `lift` metres above that, most at the
 * middle. At `u <= 0` or `NaN` it is `from` itself, at `u >= 1` `to` itself, and
 * at both ends it is at rest.
 */
export function swingFoot(from: Foot, to: Foot, u: number, lift: number): Foot {
  if (!(u > 0)) {
    return from;
  }
  if (u >= 1) {
    return to;
  }
  const w = ease(u);
  const rise = 16 * u * u * (1 - u) * (1 - u) * lift;
  return {
    ankle: {
      x: mix(from.ankle.x, to.ankle.x, w),
      y: mix(from.ankle.y, to.ankle.y, w) + rise,
      z: mix(from.ankle.z, to.ankle.z, w),
    },
    heading: mix(from.heading, to.heading, w),
    pitch: mix(from.pitch, to.pitch, w),
  };
}

/** The world positions of the heel and the ball. */
export function solePoints(foot: Foot, sole: Sole): { readonly heel: Vec3; readonly ball: Vec3 } {
  return { heel: pointOf(foot, sole.heel), ball: pointOf(foot, sole.ball) };
}

/** What a foot on the ground with this pitch stands on. */
function standingContact(pitch: number): 'flat' | 'heel' | 'ball' {
  if (pitch === 0) {
    return 'flat';
  }
  return pitch > 0 ? 'heel' : 'ball';
}

/**
 * Throws a `RangeError` for the first problem of `key`, whose message starts
 * with `path` and the field. `previousTime` and `foot` are the time and the foot
 * at the end of the key before.
 */
function checkKey(
  key: FootKey,
  path: string,
  previousTime: number,
  foot: Foot,
  duration: number,
): void {
  // Written so that NaN fails too.
  if (!(key.time > previousTime)) {
    throw new RangeError(`${path}.time: must be greater than ${previousTime}, got ${key.time}`);
  }
  if (key.time > duration) {
    throw new RangeError(`${path}.time: must be at most ${duration}, got ${key.time}`);
  }
  if (key.contact === 'air') {
    return;
  }
  if (key.contact === 'flat') {
    if (foot.pitch !== 0) {
      throw new RangeError(`${path}.contact: a flat foot has pitch 0, this one ${foot.pitch}`);
    }
    return;
  }
  const wrongSide = (pitch: number): boolean => (key.contact === 'heel' ? pitch < 0 : pitch > 0);
  const allowed = `a foot on its ${key.contact} has a pitch of ${key.contact === 'heel' ? 'at least' : 'at most'} 0`;
  if (wrongSide(foot.pitch)) {
    throw new RangeError(`${path}.contact: ${allowed}, this one ${foot.pitch}`);
  }
  if (key.pitch !== undefined && wrongSide(key.pitch)) {
    throw new RangeError(`${path}.pitch: ${allowed}, got ${key.pitch}`);
  }
}

/** The foot at the end of `key`, which it starts as `foot`. */
function footAfter(key: FootKey, foot: Foot, sole: Sole): Foot {
  if (key.contact === 'flat') {
    return foot;
  }
  const { heading = foot.heading, pitch = 0 } = key;
  if (key.contact !== 'air') {
    return rollFoot(foot, sole[key.contact], heading, pitch);
  }
  const landed = flatFoot({ x: key.to.x, z: key.to.z, heading }, sole);
  const contact = standingContact(pitch);
  return contact === 'flat' ? landed : rollFoot(landed, sole[contact], heading, pitch);
}

/**
 * Validates the keys of a foot and resolves them into spans, in order of time
 * and without gaps, from 0 to `duration`. After the last key a last span keeps
 * the foot as it is, unless that key is at `duration`. With no keys and a
 * duration of 0 there is no span.
 *
 * Throws a `RangeError` for the first wrong key (FIGURE-18.6): a time that is
 * not greater than the one before or is outside the movement, a flat foot with a
 * pitch, a heel contact with the toes down, or a ball contact with the toes up.
 * The message starts with the ankle's name, the key and the field, for example
 * `leftAnkle keys[1].time:`.
 */
export function resolveSteps<J extends string>(
  steps: FootSteps<J>,
  duration: number,
): readonly FootSpan[] {
  const { chain, sole, start, keys } = steps;
  const spans: FootSpan[] = [];
  let time = 0;
  let foot = flatFoot(start, sole);
  for (const [j, key] of keys.entries()) {
    checkKey(key, `${chain.end} keys[${j}]`, time, foot, duration);
    const to = footAfter(key, foot, sole);
    const lift = key.contact === 'air' ? (key.lift ?? DEFAULT_LIFT) : 0;
    spans.push({ start: time, end: key.time, contact: key.contact, from: foot, to, lift });
    time = key.time;
    foot = to;
  }
  if (duration > time) {
    const contact = standingContact(foot.pitch);
    spans.push({ start: time, end: duration, contact, from: foot, to: foot, lift: 0 });
  }
  return spans;
}

/** The foot at `time`, which lies in `span`. */
function footInSpan(span: FootSpan, sole: Sole, time: number): Foot {
  const { from, to, contact } = span;
  const u = (time - span.start) / (span.end - span.start);
  if (contact === 'air') {
    return swingFoot(from, to, u, span.lift);
  }
  // The ends as they were resolved, free of the rounding of the easing.
  if (contact === 'flat' || u <= 0) {
    return from;
  }
  if (u >= 1) {
    return to;
  }
  const w = ease(u);
  const heading = mix(from.heading, to.heading, w);
  return rollFoot(from, sole[contact], heading, mix(from.pitch, to.pitch, w));
}

/**
 * The foot at `t` seconds of a movement of `duration` seconds, and its contact.
 * `t` is clamped to `[0, duration]` (`NaN` counts as 0). At a key's time the
 * contact is that key's; the next one starts just after. Throws as
 * `resolveSteps` does.
 */
export function footAt<J extends string>(
  steps: FootSteps<J>,
  duration: number,
  t: number,
): FootState {
  const time = t > 0 ? Math.min(t, duration) : 0;
  const span = resolveSteps(steps, duration).find((s) => time <= s.end);
  if (span === undefined) {
    // Only a movement without duration has no span.
    return { ...flatFoot(steps.start, steps.sole), contact: 'flat' };
  }
  return { ...footInSpan(span, steps.sole, time), contact: span.contact };
}

/**
 * Sets the leg `chain` with the two-bone solver, so that its ankle stands as
 * `foot` says and the knee bends towards the foot's heading. The angles are not
 * clamped to the joint limits, which would pull the foot off its place. `pose`
 * is not mutated.
 */
export function solveFoot<J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
  chain: TwoBoneChain<J>,
  foot: Foot,
): Pose<J> {
  const heading = degToRad(foot.heading);
  return solveTwoBoneIk(skeleton, pose, {
    chain,
    target: foot.ankle,
    pole: { x: Math.sin(heading), y: 0, z: Math.cos(heading) },
    endRotation: footRotation(foot),
  });
}

/**
 * Sets the legs of the movement's `steps` at `t` seconds, in order. Without
 * `steps` it returns `pose` itself; `pose` is not mutated. Throws as
 * `resolveSteps` does.
 */
export function solveSteps<J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  pose: Pose<J>,
  t: number,
): Pose<J> {
  let solved = pose;
  for (const steps of movement.steps ?? []) {
    solved = solveFoot(skeleton, solved, steps.chain, footAt(steps, movement.duration, t));
  }
  return solved;
}
