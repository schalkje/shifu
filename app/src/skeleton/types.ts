/**
 * Types of the skeleton layer: the skeleton definition format, poses, world
 * transforms, joint limits, two-bone inverse kinematics, and the names of the
 * Stick+ skeleton. Decisions 1, 2 and 4 of the change folder for #5
 * (`docs/changes/5-stick-plus-figure/design.md`).
 *
 * This layer is pure (FIGURE-14): it imports no rendering library and no
 * browser API, so its tests run in Vitest's node environment.
 *
 * Conventions used by every type below:
 * - Lengths and positions are in metres.
 * - Angles are in degrees.
 * - World axes: y up; the figure faces +z; the figure's own left is +x. The
 *   ground plane is y = 0.
 * - At rest, every joint's local frame is aligned with the world axes, so a
 *   rest offset reads in world axes too.
 * - Rotations are right-handed: a positive angle about an axis turns
 *   counter-clockwise when looking from the axis's positive end towards the
 *   origin.
 *
 * Implementations live in `skeleton.ts` (forward kinematics, bones, direction
 * vectors), `limits.ts` (clamping), `ik.ts` (the two-bone solver) and
 * `stickplus.ts` (the Stick+ skeleton). Each exports a function whose type is
 * one of the `...Fn` types here, for example
 * `export const forwardKinematics: ForwardKinematicsFn = ...`.
 */

// ---------------------------------------------------------------------------
// Plain vector types
// ---------------------------------------------------------------------------

/**
 * A 3D vector: a position in metres or a direction, by context.
 *
 * Declared here as a plain structural type. `math/` must not import this file
 * (math depends on nothing); it declares structurally identical `Vec3` and
 * `Quat` types, which TypeScript treats as the same type.
 */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * A unit quaternion (Hamilton convention, `w` the scalar part). As an
 * orientation it rotates vectors from a joint's local frame into world axes:
 * `v_world = q * v_local * conj(q)`. Field order and convention match the
 * renderer's quaternion, so the view can copy one in without conversion.
 */
export interface Quat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

/** A coordinate axis. */
export type Axis = 'x' | 'y' | 'z';

/**
 * A joint's Euler angles in degrees, about its local axes, in XYZ order:
 * the orientation is `q = qx(x) * qy(y) * qz(z)`, that is a rotation about
 * x, then about the new y, then about the newest z (intrinsic). This is the
 * renderer's Euler order `'XYZ'`.
 *
 * All zeros is the rest orientation.
 */
export interface EulerDeg {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

// ---------------------------------------------------------------------------
// Skeleton definition (decision 1)
// ---------------------------------------------------------------------------

/** An inclusive range of angles in degrees, `min <= 0 <= max`. */
export interface AngleRange {
  readonly min: number;
  readonly max: number;
}

/**
 * Per-axis rotation limits of a joint, in degrees, applied to its local Euler
 * angles one axis at a time (FIGURE-5). Every range contains 0, so the rest
 * pose is always within the limits. A joint that does not rotate about an
 * axis, such as a direction joint or the knee outside its hinge axis, has the
 * range `{ min: 0, max: 0 }` on that axis.
 */
export interface JointLimits {
  readonly x: AngleRange;
  readonly y: AngleRange;
  readonly z: AngleRange;
}

/**
 * How a hinge joint (a knee, an elbow) bends: about one local axis, with
 * `flexion` the sign of the angle that bends it. The two-bone solver reads it
 * from the middle joint of its chain and sets only that axis there.
 */
export interface HingeDef {
  readonly axis: Axis;
  readonly flexion: 1 | -1;
}

/**
 * One joint of a skeleton.
 *
 * A joint's rotation turns the bones to its children: a child's world
 * position is its parent's world position plus the child's `offset` rotated
 * by the parent's world orientation. So rotating the shoulder moves the
 * elbow, and a leaf joint's own rotation moves nothing.
 */
export interface JointDef<J extends string = string> {
  readonly name: J;
  /** The parent joint, or `null` for the root (the pelvis in Stick+). */
  readonly parent: J | null;
  /**
   * The rest offset from the parent joint in metres, in the parent's local
   * frame (world axes at rest). Its length is the bone's length, which forward
   * kinematics keeps exactly (FIGURE-4). For the root it is the root's world
   * position at rest.
   */
  readonly offset: Vec3;
  readonly limits: JointLimits;
  /** Set only for hinge joints that are the middle joint of an IK chain. */
  readonly hinge?: HingeDef;
}

/**
 * A direction vector attached to a joint's frame (FIGURE-2): the face, a palm
 * or a foot. `axis` is a unit vector in the joint's local frame, so in world
 * axes the direction is `axis` rotated by the joint's world orientation, and
 * it follows the joint's rotations exactly.
 *
 * Where a direction joint exists (nose, hand tip, toe), `axis` is the
 * normalised rest offset of that direction joint, so the vector always points
 * from `joint` to the direction joint. The palm normal has no direction joint;
 * its axis is declared directly (see `StickPlusDirectionName`).
 */
export interface DirectionDef<J extends string = string> {
  readonly joint: J;
  readonly axis: Vec3;
}

/**
 * A skeleton: a list of joints and the direction vectors attached to them.
 *
 * `J` is the union of joint names and `D` the union of direction names. The
 * layer's functions are generic over them, so the solver and the engine work
 * for any skeleton; Stick+ narrows them to its own names.
 */
export interface Skeleton<J extends string = string, D extends string = string> {
  /**
   * Every joint once, each parent before its children; the first joint is the
   * root, the only joint whose parent is `null`.
   */
  readonly joints: readonly JointDef<J>[];
  readonly directions: Readonly<Record<D, DirectionDef<J>>>;
  /**
   * Standing height at rest in metres, from the ground to the top of the
   * head. The top of the head is not a joint; this is the height the segment
   * proportions are measured against (FIGURE-1.2) and the head mesh is sized
   * from.
   */
  readonly height: number;
}

/** A bone: the segment from a parent joint to a child joint. */
export interface Bone<J extends string = string> {
  readonly parent: J;
  readonly child: J;
  /** The rest length in metres: the length of the child's rest offset. */
  readonly length: number;
}

// ---------------------------------------------------------------------------
// Hand shapes (decisions 1 to 3 of #98, `docs/changes/98-hand-shapes/design.md`)
// ---------------------------------------------------------------------------

/**
 * The shapes a hand can have (FIGURE-22): a relaxed open palm, a settled open
 * palm, a fist and a hook.
 */
export const HAND_SHAPES = ['relaxed', 'settled', 'fist', 'hook'] as const;

/** The name of a hand shape. */
export type HandShape = (typeof HAND_SHAPES)[number];

/**
 * How much of each shape a hand has: each 0 to 1, together 1. Weights and not one
 * name, so that a hand can be between two shapes while it changes.
 */
export type HandWeights = Readonly<Record<HandShape, number>>;

/** The shapes of both hands in a pose, on the figure's own sides. */
export interface PoseHands {
  readonly left: HandWeights;
  readonly right: HandWeights;
}

// ---------------------------------------------------------------------------
// Pose and world transforms (decision 3)
// ---------------------------------------------------------------------------

/**
 * A pose: what a skeleton does at one instant.
 *
 * - `root`: the root joint's translation from its rest position, in metres,
 *   world axes. This is how the body lowers when the knees bend. Zero is rest.
 * - `rotations`: per joint, its local Euler angles. A joint that is absent has
 *   all angles 0, its rest orientation. The root's angles are relative to the
 *   world axes.
 * - `hands`: the shapes of the hands. They move no joint. A pose without shapes
 *   leaves the key out, and both its hands are relaxed (`handsOf` in `hands.ts`).
 *
 * `{ root: { x: 0, y: 0, z: 0 }, rotations: {} }` is the rest pose. Functions
 * that take a pose never mutate it; functions that return one return a new
 * object.
 */
export interface Pose<J extends string = string> {
  readonly root: Vec3;
  readonly rotations: Readonly<Partial<Record<J, EulerDeg>>>;
  readonly hands?: PoseHands;
}

/** A joint's place in the world. */
export interface WorldTransform {
  /** The joint's world position in metres. */
  readonly position: Vec3;
  /**
   * The joint's world orientation: it rotates the joint's local frame into
   * world axes. It is the product of the local rotations from the root down
   * to and including this joint.
   */
  readonly rotation: Quat;
}

/** The world transform of every joint of a skeleton, by joint name. */
export type WorldTransforms<J extends string = string> = Readonly<Record<J, WorldTransform>>;

// ---------------------------------------------------------------------------
// Two-bone inverse kinematics (decision 4)
// ---------------------------------------------------------------------------

/**
 * A line of joints from parent to child, such as hip, knee and ankle:
 * `mid`'s parent is `start` and `end`'s parent is `mid`. `mid` must have a
 * `hinge`.
 */
export interface TwoBoneChain<J extends string = string> {
  readonly start: J;
  readonly mid: J;
  readonly end: J;
}

/**
 * What the two-bone solver must reach, all in world axes.
 */
export interface TwoBoneIkGoal<J extends string = string> {
  readonly chain: TwoBoneChain<J>;
  /** The world position, in metres, that the `end` joint must reach. */
  readonly target: Vec3;
  /**
   * The world direction the middle joint bends towards: the knee lies in the
   * plane through `start`, `target` and `start + pole`, on the `pole` side.
   * It need not be unit length, but must not be parallel to the line from
   * `start` to `target`.
   */
  readonly pole: Vec3;
  /**
   * The world orientation the `end` joint keeps, so a planted foot stays flat
   * and keeps pointing the same way. The identity quaternion is the rest
   * orientation.
   */
  readonly endRotation: Quat;
}

// ---------------------------------------------------------------------------
// Function signatures implemented by the skeleton layer
// ---------------------------------------------------------------------------

/**
 * Forward kinematics (`skeleton.ts`): composes local quaternions from the
 * root down, so every bone keeps its rest length (FIGURE-4) and a rotation
 * moves only the rotated joint's descendants (FIGURE-3). The root's world
 * position is its rest offset plus `pose.root`. Returns every joint of the
 * skeleton.
 */
export type ForwardKinematicsFn = <J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
) => WorldTransforms<J>;

/** Every bone of a skeleton, in joint order (`skeleton.ts`). */
export type BonesFn = <J extends string>(skeleton: Skeleton<J>) => readonly Bone<J>[];

/**
 * The world direction vectors of a skeleton's directions, unit length, from
 * the world transforms (`skeleton.ts`).
 */
export type DirectionVectorsFn = <J extends string, D extends string>(
  skeleton: Skeleton<J, D>,
  transforms: WorldTransforms<J>,
) => Readonly<Record<D, Vec3>>;

/**
 * Clamps each Euler angle of the pose to its joint's limit on that axis
 * (`limits.ts`, FIGURE-5). An angle within its limits is returned exactly,
 * not recomputed. The root translation and the hands are returned unchanged.
 */
export type ClampToLimitsFn = <J extends string>(skeleton: Skeleton<J>, pose: Pose<J>) => Pose<J>;

/**
 * The analytic two-bone solver (`ik.ts`). Returns a copy of `pose` in which:
 * - `start` is rotated so that the chain bends towards the pole and `end`
 *   reaches `target`;
 * - `mid` bends about its hinge axis only;
 * - `end` is rotated so that its world orientation is `endRotation`.
 *
 * All other joints, the root translation and the hands are unchanged. If the
 * target is out of reach, the chain straightens and points at it, and `end` stops
 * short. The solver knows nothing about any particular skeleton or movement.
 *
 * The angles it sets are not clamped to the joint limits, since clamping
 * would move the end off its target. A movement that plants a foot keeps the
 * solution within the limits, and away from a straight leg (decision 4).
 */
export type SolveTwoBoneIkFn = <J extends string>(
  skeleton: Skeleton<J>,
  pose: Pose<J>,
  goal: TwoBoneIkGoal<J>,
) => Pose<J>;

// ---------------------------------------------------------------------------
// Stick+ names (decision 2)
// ---------------------------------------------------------------------------

/**
 * The joints of Stick+, each parent before its children. Names are
 * camelCase, and left and right are the figure's own sides (left is +x).
 *
 * Hierarchy:
 * - `pelvis` (root) > `lowerSpine` > `chest` > `neck` > `head` > `nose`;
 * - `chest` > `leftShoulder` > `leftElbow` > `leftWrist` > `leftHandTip`,
 *   and the same on the right;
 * - `pelvis` > `leftHip` > `leftKnee` > `leftAnkle` > `leftToe`, and the
 *   same on the right.
 *
 * `nose`, `leftHandTip`, `rightHandTip`, `leftToe` and `rightToe` are the
 * direction joints: leaves that mark which way the face, hands and feet
 * point. The bones from chest to shoulders and from pelvis to hips are the
 * shoulder and pelvis bars.
 */
export const STICK_PLUS_JOINTS = [
  'pelvis',
  'lowerSpine',
  'chest',
  'neck',
  'head',
  'nose',
  'leftShoulder',
  'leftElbow',
  'leftWrist',
  'leftHandTip',
  'rightShoulder',
  'rightElbow',
  'rightWrist',
  'rightHandTip',
  'leftHip',
  'leftKnee',
  'leftAnkle',
  'leftToe',
  'rightHip',
  'rightKnee',
  'rightAnkle',
  'rightToe',
] as const;

/** A Stick+ joint name. */
export type StickPlusJointName = (typeof STICK_PLUS_JOINTS)[number];

/**
 * The direction vectors of Stick+ (FIGURE-2):
 * - `face`: attached to `head`, along the nose's rest offset: forward, +z at
 *   rest.
 * - `leftPalm`, `rightPalm`: the palm normal, attached to the wrist. At rest
 *   the arms hang with the palms facing the thighs, so the left palm normal
 *   is the left wrist's local -x and the right palm normal the right wrist's
 *   local +x. It is perpendicular to the hand's length (wrist to hand tip),
 *   and twisting the forearm about its own axis turns it.
 * - `leftFoot`, `rightFoot`: the toe direction, attached to the ankle, along
 *   the toe's rest offset: forward and down to the ground.
 */
export const STICK_PLUS_DIRECTIONS = [
  'face',
  'leftPalm',
  'rightPalm',
  'leftFoot',
  'rightFoot',
] as const;

/** A Stick+ direction name. */
export type StickPlusDirectionName = (typeof STICK_PLUS_DIRECTIONS)[number];

/** The Stick+ skeleton's type, which `stickplus.ts` exports a value of. */
export type StickPlusSkeleton = Skeleton<StickPlusJointName, StickPlusDirectionName>;
