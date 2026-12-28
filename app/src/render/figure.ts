/**
 * The Stick+ figure as solid meshes (decision 6 of
 * `docs/changes/5-stick-plus-figure/design.md`; FIGURE-1.1, FIGURE-2.2,
 * FIGURE-12.1).
 *
 * Every mesh hangs in the frame of one joint: a `Group` per joint takes the
 * joint's world position and orientation, and the meshes sit at fixed places
 * inside it. A bone is rigid in its parent's frame, so a segment from a joint
 * to its child, or between two children of one joint (the shoulder and pelvis
 * bars), is a fixed capsule in that frame.
 *
 * - Segments: capsules of one radius in metres, so their width on screen
 *   scales with the figure and not with the device pixel ratio.
 * - Joints: spheres slightly wider than the segments, in the joint colour.
 * - Head: an ellipsoid reaching the skeleton's height, with a face marker in
 *   the joint colour on the side the face points to (+z of the head).
 * - Hands: flat blocks from the wrist to the hand tip, in the joint colour on
 *   the palm side and the segment colour on the back, so the palm direction
 *   shows from every side.
 * - Feet: shoe-like wedges, tall at the heel and low at the toe, pointing at
 *   the toe joint.
 *
 * The figure has two materials, one per colour: segment and joint. Recolouring
 * changes their colours and replaces neither.
 *
 * Lengths are in metres, in the joint's local frame (world axes at rest).
 */

import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  Shape,
  SphereGeometry,
  Vector3,
} from 'three';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type {
  StickPlusJointName,
  StickPlusSkeleton,
  Vec3,
  WorldTransforms,
} from '../skeleton/types';
import { DEFAULT_VIEW_COLORS } from './colors';
import type { ViewColors } from './types';

/** The radius of every segment capsule, in metres. */
export const SEGMENT_RADIUS = 0.035;

/** The radius of the joint spheres, in metres. */
export const JOINT_RADIUS = 0.045;

/** The head ellipsoid's semi-axes; its top is at the skeleton's height. */
const HEAD_RADII: Vec3 = { x: 0.08, y: 0.115, z: 0.095 };

/** The face marker's semi-axes, and how far its centre lies behind the nose joint. */
const FACE_RADII: Vec3 = { x: 0.04, y: 0.03, z: 0.035 };
const FACE_INSET = 0.02;

/** Hands: the gap below the wrist, the width across the palm and the thickness. */
const HAND_GAP = 0.02;
const HAND_WIDTH = 0.08;
const HAND_THICKNESS = 0.04;

/**
 * Feet, in the ankle's frame: the sole sits `SOLE_LIFT` above the toe joint
 * (which is on the ground at rest), so it never flickers against the grid;
 * the shoe reaches `TOE_EXTRA` past the toe joint and `HEEL_LENGTH` behind
 * the ankle, at the sole's heel point; its top is `FOOT_TOP` above the ankle at
 * the heel and slopes down from `INSTEP` to the toe, where it is `TOE_HEIGHT`
 * tall.
 */
const FOOT_WIDTH = 0.09;
const SOLE_LIFT = 0.005;
const TOE_EXTRA = 0.02;
const HEEL_LENGTH = -STICK_PLUS_SOLE.heel.z;
const FOOT_TOP = 0.01;
const INSTEP = 0.02;
const TOE_HEIGHT = 0.03;
const FOOT_BEVEL = 0.01;

/** Tessellation: smooth enough at any size the view draws. */
const CAPSULE_CAP_SEGMENTS = 8;
const CAPSULE_RADIAL_SEGMENTS = 20;
const SPHERE_WIDTH_SEGMENTS = 24;
const SPHERE_HEIGHT_SEGMENTS = 16;

const SIDES = ['left', 'right'] as const;

const Y_AXIS = new Vector3(0, 1, 0);

/** The figure's two colours. */
export type FigureColorSet = Pick<ViewColors, 'segment' | 'joint'>;

/** The meshes of one figure, and how to pose, recolour and release them. */
export interface FigureMeshes {
  /** Holds every mesh; add it to the scene. */
  readonly root: Group;
  /**
   * Moves the meshes to these world transforms. Reads them, never keeps or
   * changes them.
   */
  update(transforms: WorldTransforms<StickPlusJointName>): void;
  /** Recolours the figure's materials. */
  setColors(colors: FigureColorSet): void;
  /** Disposes every geometry and material of the figure. */
  dispose(): void;
}

function toVector(v: Vec3): Vector3 {
  return new Vector3(v.x, v.y, v.z);
}

/**
 * Creates the Stick+ figure's meshes, at the rest pose, in the given colours
 * (by default `DEFAULT_VIEW_COLORS`). The shapes assume the
 * Stick+ layout: hands hang along the wrist's local -y with the palm normal
 * along local x, and the toes point along the ankle's local +z.
 */
export function createFigure(
  skeleton: StickPlusSkeleton = STICK_PLUS_SKELETON,
  colors: FigureColorSet = DEFAULT_VIEW_COLORS,
): FigureMeshes {
  const root = new Group();
  root.name = 'figure';

  const segmentMaterial = new MeshLambertMaterial({ color: colors.segment });
  const jointMaterial = new MeshLambertMaterial({ color: colors.joint });
  const geometries = new Set<BufferGeometry>();
  const frames = new Map<StickPlusJointName, Group>();

  const offsets = new Map(skeleton.joints.map((j) => [j.name, j.offset]));
  /** A joint's rest offset in its parent's frame. */
  const offset = (name: StickPlusJointName): Vector3 => {
    const value = offsets.get(name);
    if (value === undefined) throw new Error(`Stick+ has no joint ${name}.`);
    return toVector(value);
  };

  const frame = (name: StickPlusJointName): Group => {
    let group = frames.get(name);
    if (group === undefined) {
      group = new Group();
      group.name = name;
      frames.set(name, group);
      root.add(group);
    }
    return group;
  };

  const own = <G extends BufferGeometry>(geometry: G): G => {
    geometries.add(geometry);
    return geometry;
  };

  const addMesh = (
    joint: StickPlusJointName,
    name: string,
    geometry: BufferGeometry,
    material: MeshLambertMaterial,
  ): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    frame(joint).add(mesh);
    return mesh;
  };

  // Segments: a capsule from `a` to `b` in the frame of `joint`.
  const addSegment = (joint: StickPlusJointName, name: string, a: Vector3, b: Vector3): void => {
    const along = b.clone().sub(a);
    const geometry = own(
      new CapsuleGeometry(
        SEGMENT_RADIUS,
        along.length(),
        CAPSULE_CAP_SEGMENTS,
        CAPSULE_RADIAL_SEGMENTS,
      ),
    );
    const mesh = addMesh(joint, name, geometry, segmentMaterial);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(Y_AXIS, along.normalize());
  };

  const origin = new Vector3();
  const hipsCentre = offset('leftHip').add(offset('rightHip')).multiplyScalar(0.5);
  addSegment('pelvis', 'pelvisBar', offset('leftHip'), offset('rightHip'));
  addSegment('pelvis', 'lowerBack', hipsCentre, offset('lowerSpine'));
  addSegment('lowerSpine', 'upperBack', origin, offset('chest'));
  addSegment('chest', 'shoulderBar', offset('leftShoulder'), offset('rightShoulder'));
  addSegment('chest', 'upperChest', origin, offset('neck'));
  addSegment('neck', 'neckSegment', origin, offset('head'));
  for (const side of SIDES) {
    addSegment(`${side}Shoulder`, `${side}UpperArm`, origin, offset(`${side}Elbow`));
    addSegment(`${side}Elbow`, `${side}Forearm`, origin, offset(`${side}Wrist`));
    addSegment(`${side}Hip`, `${side}Thigh`, origin, offset(`${side}Knee`));
    addSegment(`${side}Knee`, `${side}Shank`, origin, offset(`${side}Ankle`));
  }

  // Joints: one sphere geometry for all of them.
  const jointGeometry = own(
    new SphereGeometry(JOINT_RADIUS, SPHERE_WIDTH_SEGMENTS, SPHERE_HEIGHT_SEGMENTS),
  );
  const jointNames: StickPlusJointName[] = ['pelvis', 'lowerSpine', 'chest', 'neck'];
  for (const side of SIDES) {
    jointNames.push(
      `${side}Shoulder`,
      `${side}Elbow`,
      `${side}Wrist`,
      `${side}Hip`,
      `${side}Knee`,
      `${side}Ankle`,
    );
  }
  for (const name of jointNames) addMesh(name, `${name}Joint`, jointGeometry, jointMaterial);

  // Head and face marker: scaled unit spheres. The head's top is at the
  // skeleton's height when standing at rest.
  const unitSphere = own(new SphereGeometry(1, 32, 24));
  const rest = forwardKinematics(skeleton, { root: { x: 0, y: 0, z: 0 }, rotations: {} });
  const headTop = skeleton.height - rest.head.position.y;
  const head = addMesh('head', 'head', unitSphere, segmentMaterial);
  head.position.set(0, headTop - HEAD_RADII.y, 0);
  head.scale.set(HEAD_RADII.x, HEAD_RADII.y, HEAD_RADII.z);
  const nose = offset('nose');
  const face = addMesh('head', 'face', unitSphere, jointMaterial);
  face.position.copy(nose).addScaledVector(nose.clone().normalize(), -FACE_INSET);
  face.scale.set(FACE_RADII.x, FACE_RADII.y, FACE_RADII.z);

  // Hands: two half-thickness blocks, the palm half towards the palm normal.
  for (const side of SIDES) {
    const wrist: StickPlusJointName = `${side}Wrist`;
    const length = offset(`${side}HandTip`).length() - HAND_GAP;
    const half = own(new BoxGeometry(HAND_THICKNESS / 2, length, HAND_WIDTH));
    const palmNormal = toVector(skeleton.directions[`${side}Palm` as const].axis);
    const centre = new Vector3(0, -(HAND_GAP + length / 2), 0);
    const palm = addMesh(wrist, `${side}Palm`, half, jointMaterial);
    palm.position.copy(centre).addScaledVector(palmNormal, HAND_THICKNESS / 4);
    const back = addMesh(wrist, `${side}HandBack`, half, segmentMaterial);
    back.position.copy(centre).addScaledVector(palmNormal, -HAND_THICKNESS / 4);
  }

  // Feet: a side profile in the ankle's y-z plane, extruded across x.
  for (const side of SIDES) {
    const toe = offset(`${side}Toe`);
    addMesh(`${side}Ankle`, `${side}Foot`, own(footGeometry(toe)), segmentMaterial);
  }

  const update = (transforms: WorldTransforms<StickPlusJointName>): void => {
    for (const [name, group] of frames) {
      const { position, rotation } = transforms[name];
      group.position.set(position.x, position.y, position.z);
      group.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    }
  };
  update(rest);

  return {
    root,
    update,
    setColors: ({ segment, joint }) => {
      segmentMaterial.color.setHex(segment);
      jointMaterial.color.setHex(joint);
    },
    dispose: () => {
      for (const geometry of geometries) geometry.dispose();
      geometries.clear();
      segmentMaterial.dispose();
      jointMaterial.dispose();
    },
  };
}

/**
 * A shoe-like wedge in the ankle's frame, for a toe joint at `toe` (forward
 * along +z, down to the ground): flat sole, rounded toe, top sloping up from
 * the toe to the instep, short heel behind the ankle. Centred across x.
 */
function footGeometry(toe: Vector3): ExtrudeGeometry {
  const sole = toe.y + SOLE_LIFT;
  const front = toe.z + TOE_EXTRA;
  // The profile in (u, v) = (local z, local y), counter-clockwise. The bevel
  // rounds the edges inwards (bevelOffset = -bevelSize), so the shoe stays
  // within this outline and within FOOT_WIDTH.
  const profile = new Shape();
  profile.moveTo(-HEEL_LENGTH, sole);
  profile.lineTo(front - TOE_HEIGHT, sole);
  profile.quadraticCurveTo(front, sole, front, sole + TOE_HEIGHT * 0.6);
  profile.lineTo(front - TOE_HEIGHT * 0.6, sole + TOE_HEIGHT);
  profile.lineTo(INSTEP, FOOT_TOP);
  profile.lineTo(-HEEL_LENGTH, FOOT_TOP);
  profile.closePath();

  const depth = FOOT_WIDTH - 2 * FOOT_BEVEL;
  const geometry = new ExtrudeGeometry(profile, {
    depth,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: FOOT_BEVEL,
    bevelSize: FOOT_BEVEL,
    bevelOffset: -FOOT_BEVEL,
    bevelSegments: 3,
  });
  // Shape x -> local z, shape y -> local y, extrusion z -> local x; centred.
  geometry.translate(0, 0, -depth / 2);
  geometry.rotateY(-Math.PI / 2);
  return geometry;
}
