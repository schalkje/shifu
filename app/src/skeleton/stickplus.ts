/**
 * The Stick+ skeleton (decision 2 of `docs/changes/5-stick-plus-figure/design.md`;
 * FIGURE-1.2, FIGURE-2, FIGURE-5).
 *
 * Rest pose: standing 1.70 m tall, legs straight, arms hanging with the palms
 * facing the thighs, feet flat with the toes on the ground (y = 0), facing +z.
 * Left joints are at +x; every right joint is the left one mirrored (x
 * negated). Offsets are in metres, limits in degrees per local Euler axis.
 *
 * Segment lengths follow the Drillis and Contini ratios of the height H
 * (Drillis, Contini and Bluestein, 1964), all within 15 % (FIGURE-1.2):
 *
 * | Segment | Ratio | Ideal (m) | Stick+ (m) |
 * |---|---|---|---|
 * | head and neck (neck to top of head) | 0.182 | 0.309 | 0.300 |
 * | upper arm | 0.186 | 0.316 | 0.310 |
 * | forearm | 0.146 | 0.248 | 0.250 |
 * | hand | 0.108 | 0.184 | 0.180 |
 * | thigh | 0.245 | 0.417 | 0.420 |
 * | shank | 0.246 | 0.418 | 0.420 |
 * | foot (ankle to toe) | 0.152 | 0.258 | 0.240 |
 * | shoulder bar | 0.259 | 0.440 | 0.400 |
 * | pelvis bar | 0.191 | 0.325 | 0.300 |
 *
 * Sign conventions of the angles (right-handed, local axes at rest = world):
 * - x on a limb hanging down: negative swings it forward, positive backward.
 *   The knee bends positive (the shank swings back), the elbow negative (the
 *   forearm swings forward). On the trunk and head, positive x leans forward.
 * - y: a twist about the vertical (limb) axis. The elbow's y turns the
 *   forearm about its own axis, and with it the palm.
 * - z on the left side: positive moves the limb outward (abduction); on the
 *   right side negative does. The right limits mirror the left ones.
 * - Ankle x: negative lifts the toes (dorsiflexion), positive points them.
 *
 * Every middle (y) limit stays within plus or minus 90 degrees, so Euler
 * angles within the limits never meet gimbal lock.
 */

import { normalize } from '../math/vec3';
import type {
  AngleRange,
  JointDef,
  JointLimits,
  StickPlusJointName,
  StickPlusSkeleton,
  Vec3,
} from './types';

/** Standing height at rest, metres. */
const HEIGHT = 1.7;

/** The toe's rest offset from the left ankle: down to the ground and forward. */
const LEFT_TOE_OFFSET: Vec3 = { x: 0, y: -0.07, z: 0.23 };

/**
 * The sole's two contact points in the ankle's frame, metres, the same for both
 * feet. The ball is the toe joint's rest offset. The heel is a point and not a
 * joint: as low as the toe, 0.07 m behind the ankle. The figure's heel is drawn
 * from it too (decision 8 of `docs/changes/19-stepping/design.md`).
 */
export const STICK_PLUS_SOLE: { readonly heel: Vec3; readonly ball: Vec3 } = {
  heel: { x: 0, y: LEFT_TOE_OFFSET.y, z: -0.07 },
  ball: LEFT_TOE_OFFSET,
};

type Side = 'left' | 'right';

/** The side-independent part of a sided joint's name. */
type Part = 'Shoulder' | 'Elbow' | 'Wrist' | 'HandTip' | 'Hip' | 'Knee' | 'Ankle' | 'Toe';

function range(min: number, max: number): AngleRange {
  return { min, max };
}

const LOCKED: AngleRange = range(0, 0);

/** A joint that does not rotate: the direction joints. */
const LOCKED_LIMITS: JointLimits = { x: LOCKED, y: LOCKED, z: LOCKED };

/** Mirrors a left-side offset to the right side: x negated (never -0). */
function mirrorOffset(offset: Vec3): Vec3 {
  return { x: 0 - offset.x, y: offset.y, z: offset.z };
}

/**
 * Mirrors left-side limits to the right side. A mirror in x keeps rotations
 * about x and negates those about y and z.
 */
function mirrorLimits(limits: JointLimits): JointLimits {
  const flip = (r: AngleRange): AngleRange => range(0 - r.max, 0 - r.min);
  return { x: limits.x, y: flip(limits.y), z: flip(limits.z) };
}

/** A sided joint, given by its left-side offset and limits and built for `side`. */
function sided(
  side: Side,
  name: Part,
  parent: StickPlusJointName,
  leftOffset: Vec3,
  leftLimits: JointLimits,
  hinge?: JointDef['hinge'],
): JointDef<StickPlusJointName> {
  const joint = {
    name: `${side}${name}` as StickPlusJointName,
    parent,
    offset: side === 'left' ? leftOffset : mirrorOffset(leftOffset),
    limits: side === 'left' ? leftLimits : mirrorLimits(leftLimits),
  };
  return hinge === undefined ? joint : { ...joint, hinge };
}

function arm(side: Side): JointDef<StickPlusJointName>[] {
  return [
    sided(
      side,
      'Shoulder',
      'chest',
      { x: 0.2, y: 0.09, z: 0 },
      {
        x: range(-180, 60),
        y: range(-85, 85),
        z: range(-45, 180),
      },
    ),
    sided(
      side,
      'Elbow',
      `${side}Shoulder`,
      { x: 0, y: -0.31, z: 0 },
      { x: range(-150, 0), y: range(-85, 85), z: LOCKED },
      { axis: 'x', flexion: -1 },
    ),
    sided(
      side,
      'Wrist',
      `${side}Elbow`,
      { x: 0, y: -0.25, z: 0 },
      {
        x: range(-20, 30),
        y: LOCKED,
        z: range(-80, 70),
      },
    ),
    sided(side, 'HandTip', `${side}Wrist`, { x: 0, y: -0.18, z: 0 }, LOCKED_LIMITS),
  ];
}

function leg(side: Side): JointDef<StickPlusJointName>[] {
  return [
    sided(
      side,
      'Hip',
      'pelvis',
      { x: 0.15, y: -0.05, z: 0 },
      {
        x: range(-120, 30),
        y: range(-45, 45),
        z: range(-30, 45),
      },
    ),
    sided(
      side,
      'Knee',
      `${side}Hip`,
      { x: 0, y: -0.42, z: 0 },
      { x: range(0, 150), y: LOCKED, z: LOCKED },
      { axis: 'x', flexion: 1 },
    ),
    sided(
      side,
      'Ankle',
      `${side}Knee`,
      { x: 0, y: -0.42, z: 0 },
      {
        x: range(-45, 50),
        y: range(-30, 30),
        z: range(-25, 25),
      },
    ),
    sided(side, 'Toe', `${side}Ankle`, LEFT_TOE_OFFSET, LOCKED_LIMITS),
  ];
}

const JOINTS: readonly JointDef<StickPlusJointName>[] = [
  {
    name: 'pelvis',
    parent: null,
    // The root's rest position: hips at 0.91 m, ankles at 0.07 m, toes at 0.
    offset: { x: 0, y: 0.96, z: 0 },
    limits: { x: range(-30, 30), y: range(-60, 60), z: range(-30, 30) },
  },
  {
    name: 'lowerSpine',
    parent: 'pelvis',
    offset: { x: 0, y: 0.12, z: 0 },
    limits: { x: range(-20, 45), y: range(-30, 30), z: range(-25, 25) },
  },
  {
    name: 'chest',
    parent: 'lowerSpine',
    offset: { x: 0, y: 0.22, z: 0 },
    limits: { x: range(-20, 30), y: range(-30, 30), z: range(-20, 20) },
  },
  {
    name: 'neck',
    parent: 'chest',
    // The base of the neck, at 1.40 m: head and neck is 0.30 m.
    offset: { x: 0, y: 0.1, z: 0 },
    limits: { x: range(-40, 50), y: range(-80, 80), z: range(-40, 40) },
  },
  {
    name: 'head',
    parent: 'neck',
    offset: { x: 0, y: 0.15, z: 0 },
    limits: { x: range(-30, 30), y: range(-30, 30), z: range(-20, 20) },
  },
  {
    name: 'nose',
    parent: 'head',
    offset: { x: 0, y: 0, z: 0.1 },
    limits: LOCKED_LIMITS,
  },
  ...arm('left'),
  ...arm('right'),
  ...leg('left'),
  ...leg('right'),
];

/**
 * The Stick+ skeleton: the 22 joints of `STICK_PLUS_JOINTS` in that order,
 * the face, palm and foot directions, and the height of 1.70 m.
 */
export const STICK_PLUS_SKELETON: StickPlusSkeleton = {
  joints: JOINTS,
  directions: {
    face: { joint: 'head', axis: { x: 0, y: 0, z: 1 } },
    leftPalm: { joint: 'leftWrist', axis: { x: -1, y: 0, z: 0 } },
    rightPalm: { joint: 'rightWrist', axis: { x: 1, y: 0, z: 0 } },
    leftFoot: { joint: 'leftAnkle', axis: normalize(LEFT_TOE_OFFSET) },
    rightFoot: { joint: 'rightAnkle', axis: normalize(mirrorOffset(LEFT_TOE_OFFSET)) },
  },
  height: HEIGHT,
};
