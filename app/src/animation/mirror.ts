/**
 * The mirror image of a movement, with left and right swapped (decision 4 of
 * `docs/changes/94-learn-and-flow/design.md`; LESSON-15.2).
 *
 * The plane is x = p, halfway between the feet at the start, so the mirror image
 * starts on the same spot as the movement. In it every x becomes 2p - x, y and z
 * stay, and an angle about the x axis stays while one about y or z changes sign.
 * The hands swap their shapes (FIGURE-22.6).
 *
 * Units follow `skeleton/types.ts`: metres and degrees, y up; time in seconds. It
 * works for any movement and names no movement. A joint has a side when its name
 * starts with `left` or `right`; the skeleton has to be its own mirror image.
 */

import type { EulerDeg, TwoBoneChain, Vec3 } from '../skeleton/types';
import type { FootKey, FootSteps, Keyframe, Movement } from './types';

/** The joint on the other side; a joint without a side is its own. */
function otherSide<J extends string>(joint: J): J {
  if (joint.startsWith('left')) {
    return joint.replace('left', 'right') as J;
  }
  if (joint.startsWith('right')) {
    return joint.replace('right', 'left') as J;
  }
  return joint;
}

/** `value` with the other sign. Not `-value`, which makes -0 of 0. */
function negate(value: number): number {
  return 0 - value;
}

function mirrorAngles(angles: Partial<EulerDeg>): Partial<EulerDeg> {
  const { y, z } = angles;
  return {
    ...angles,
    ...(y !== undefined && { y: negate(y) }),
    ...(z !== undefined && { z: negate(z) }),
  };
}

/** The shapes of the hands with left and right swapped. A hand without one gets no key. */
function mirrorHands({ left, right }: NonNullable<Keyframe['hands']>): Keyframe['hands'] {
  return { ...(right && { left: right }), ...(left && { right: left }) };
}

/**
 * The keyframe's mirror image in the plane x = `plane`. It keys the same channels, those
 * of a side on the other side.
 */
function mirrorKeyframe<J extends string>(keyframe: Keyframe<J>, plane: number): Keyframe<J> {
  const { root, rotations, hands } = keyframe;
  const mirrored: Partial<Record<J, Partial<EulerDeg>>> = {};
  for (const joint of Object.keys(rotations ?? {}) as J[]) {
    const angles = rotations?.[joint];
    if (angles !== undefined) {
      mirrored[otherSide(joint)] = mirrorAngles(angles);
    }
  }
  return {
    ...keyframe,
    ...(root && { root: { ...root, ...(root.x !== undefined && { x: 2 * plane - root.x }) } }),
    ...(rotations && { rotations: mirrored }),
    ...(hands && { hands: mirrorHands(hands) }),
  };
}

function mirrorFootKey(key: FootKey, plane: number): FootKey {
  if (key.contact === 'flat') {
    return key;
  }
  const heading = key.heading !== undefined && { heading: negate(key.heading) };
  return key.contact === 'air'
    ? { ...key, ...heading, to: { ...key.to, x: 2 * plane - key.to.x } }
    : { ...key, ...heading };
}

function mirrorChain<J extends string>({ start, mid, end }: TwoBoneChain<J>): TwoBoneChain<J> {
  return { start: otherSide(start), mid: otherSide(mid), end: otherSide(end) };
}

/** A point in the ankle's frame, which has no place of its own in the plane. */
function mirrorPoint(point: Vec3): Vec3 {
  return { ...point, x: negate(point.x) };
}

function mirrorFoot<J extends string>(
  { chain, sole, start, keys }: FootSteps<J>,
  plane: number,
): FootSteps<J> {
  return {
    chain: mirrorChain(chain),
    sole: { heel: mirrorPoint(sole.heel), ball: mirrorPoint(sole.ball) },
    start: { x: 2 * plane - start.x, z: start.z, heading: negate(start.heading) },
    keys: keys.map((key) => mirrorFootKey(key, plane)),
  };
}

/**
 * The mirror image of `movement`. The plane goes through the mean of the feet's
 * `start.x`, or through x = 0 without `steps`. Name, duration and times stay.
 *
 * Throws a `RangeError` for a movement with constraints: a foot that steps or stands
 * still is in `steps` instead. The argument is not mutated.
 */
export function mirrorMovement<J extends string>(movement: Movement<J>): Movement<J> {
  const { name, keyframes, constraints = [], steps } = movement;
  if (constraints.length > 0) {
    throw new RangeError(`${name}: a movement with constraints cannot be mirrored`);
  }
  const feet = steps ?? [];
  const plane = feet.reduce((sum, { start }) => sum + start.x, 0) / Math.max(1, feet.length);
  const mirrored = keyframes.map((keyframe) => mirrorKeyframe(keyframe, plane));
  // A root x that no keyframe keys is 0, and its mirror image is not when the plane is not.
  if (plane !== 0 && keyframes.every(({ root }) => root?.x === undefined)) {
    const first = mirrored[0] ?? { time: 0 };
    mirrored[0] = { ...first, root: { ...first.root, x: 2 * plane } };
  }
  return {
    ...movement,
    keyframes: mirrored,
    ...(steps && { steps: steps.map((foot) => mirrorFoot(foot, plane)) }),
  };
}
