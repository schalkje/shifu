// @vitest-environment node
/**
 * The hands of the figure (FIGURE-22.1 to 22.3), on the cases of
 * `docs/changes/98-hand-shapes/test-design.md`. The figure is posed through the
 * view, with stubs for the canvas and the renderer, and measured in each hand's
 * own frame: `p` towards where the palm faces, `d` below the wrist, `t` towards
 * the thumb, in metres. Each test name starts with its scenario ID.
 */

import {
  type BufferGeometry,
  type Material,
  type Mesh,
  type MeshLambertMaterial,
  type Object3D,
  Quaternion,
  Raycaster,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { handOfShape } from '../skeleton/hands';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { HAND_SHAPES, type HandShape, type PoseHands } from '../skeleton/types';
import { deepFreeze, weightsOf } from '../testing/helpers';
import type { ControlsLike, RendererLike, View, ViewColors } from './types';
import { createView } from './view';

const LIGHT: ViewColors = {
  background: 0xf6f2e9,
  grid: 0xd5cfc2,
  segment: 0x24474a,
  joint: 0x5f9088,
};
const DARK: ViewColors = {
  background: 0x14181f,
  grid: 0x343b46,
  segment: 0x1a8c8a,
  joint: 0xa3d9cf,
};

type Side = 'left' | 'right';
const SIDES: readonly Side[] = ['left', 'right'];
const FINGERS = ['Index', 'Middle', 'Ring', 'Little'] as const;
type Finger = (typeof FINGERS)[number];

/** The length of the last part of a finger and of the thumb, metres. */
const FINGER_3 = 0.022;
const THUMB_2 = 0.034;
/** The tolerance of a length in the hand frame. */
const MM = 0.001;

// ---------------------------------------------------------------------------
// The harness
// ---------------------------------------------------------------------------

const REST = forwardKinematics(STICK_PLUS_SKELETON, {
  root: { x: 0, y: 0, z: 0 },
  rotations: {},
});

/** A view that draws nothing: its scene is what the tests look at. */
function createStubView(colors: ViewColors): View {
  const canvas = {
    addEventListener() {},
    removeEventListener() {},
  } as unknown as HTMLCanvasElement;
  const renderer: RendererLike = {
    domElement: canvas,
    setPixelRatio() {},
    setSize() {},
    setClearColor() {},
    render() {},
    dispose() {},
    forceContextLoss() {},
  };
  const controls: ControlsLike = {
    target: new Vector3(),
    minPolarAngle: 0,
    maxPolarAngle: Math.PI,
    enablePan: true,
    enableZoom: true,
    getAzimuthalAngle: () => 0,
    update: () => true,
    addEventListener() {},
    removeEventListener() {},
    dispose() {},
  };
  return createView(canvas, {
    colors,
    createRenderer: () => renderer,
    createControls: () => controls,
    scheduler: { request: () => 1, cancel() {} },
    environment: {
      devicePixelRatio: () => 1,
      measure: () => ({ width: 800, height: 600 }),
      matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }),
      createResizeObserver: () => ({ observe() {}, disconnect() {} }),
    },
  });
}

const both = (shape: HandShape): PoseHands => ({
  left: handOfShape(shape),
  right: handOfShape(shape),
});

/** A view with the rest pose and these hands. */
function shown(hands: PoseHands, colors: ViewColors = DARK): View {
  const view = createStubView(colors);
  view.setPose(REST, hands);
  view.scene.updateMatrixWorld(true);
  return view;
}

function named(view: View, name: string): Object3D {
  const object = view.scene.getObjectByName(name);
  if (object === undefined) throw new Error(`the scene has no ${name}`);
  return object;
}

/** The wrist of a side in given transforms, which is where its hand frame lies. */
function frameOf(side: Side, transforms = REST) {
  const { position, rotation } = transforms[`${side}Wrist`];
  return {
    origin: new Vector3(position.x, position.y, position.z),
    turn: new Quaternion(rotation.x, rotation.y, rotation.z, rotation.w),
    /** Where the palm faces along the wrist's local x. */
    palm: side === 'left' ? -1 : 1,
  };
}

interface HandPoint {
  readonly p: number;
  readonly d: number;
  readonly t: number;
}

function inHand(side: Side, world: Vector3): HandPoint {
  const { origin, turn, palm } = frameOf(side);
  const local = world.clone().sub(origin).applyQuaternion(turn.invert());
  return { p: palm * local.x, d: -local.y, t: local.z };
}

/** The point `below` under the base of a part, in the world. */
const worldPoint = (view: View, name: string, below = 0): Vector3 =>
  named(view, name).localToWorld(new Vector3(0, -below, 0));

/** Where a part starts. */
const baseOf = (view: View, side: Side, part: string): HandPoint =>
  inHand(side, worldPoint(view, `${side}${part}`));

const tipOf = (view: View, side: Side, finger: Finger): HandPoint =>
  inHand(side, worldPoint(view, `${side}${finger}3`, FINGER_3));

const thumbTip = (view: View, side: Side): HandPoint =>
  inHand(side, worldPoint(view, `${side}Thumb2`, THUMB_2));

/** How far apart the tips of the index and the little finger are across the hand. */
const spread = (view: View, side: Side): number =>
  Math.abs(tipOf(view, side, 'Index').t - tipOf(view, side, 'Little').t);

/** The size of the palm block from palm to back, both its meshes together. */
function palmThickness(view: View, side: Side): number {
  const ps: number[] = [];
  for (const name of [`${side}Palm`, `${side}HandBack`]) {
    const mesh = named(view, name) as Mesh;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (box === null) throw new Error(`${name} has no bounds`);
    for (const x of [box.min.x, box.max.x]) {
      ps.push(inHand(side, mesh.localToWorld(new Vector3(x, 0, 0))).p);
    }
  }
  return Math.max(...ps) - Math.min(...ps);
}

/** The meshes of one hand: every `<side>...Palm` and `<side>...Back`. */
function handMeshes(view: View, side: Side): Mesh[] {
  const meshes: Mesh[] = [];
  view.scene.traverse((object) => {
    if ((object as Mesh).isMesh && new RegExp(`^${side}.*(Palm|Back)$`).test(object.name)) {
      meshes.push(object as Mesh);
    }
  });
  return meshes;
}

/** Where every mesh of both hands is, to see whether anything moved. */
function partPlaces(view: View): number[] {
  view.scene.updateMatrixWorld(true);
  return SIDES.flatMap((side) => handMeshes(view, side)).flatMap((mesh) =>
    mesh.matrixWorld.toArray(),
  );
}

function expectNear(actual: number, expected: number, label: string, tolerance = MM): void {
  expect(Math.abs(actual - expected), `${label}: ${actual}, not ${expected}`).toBeLessThanOrEqual(
    tolerance,
  );
}

/** The table of the test design: metres in the hand frame. */
const ROWS: Readonly<
  Record<
    HandShape,
    { middle: readonly [number, number]; spread: number; thumb: HandPoint; thickness: number }
  >
> = {
  relaxed: {
    middle: [0.0301, 0.1783],
    spread: 0.0733,
    thumb: { p: 0.0199, d: 0.1123, t: 0.0746 },
    thickness: 0.034,
  },
  settled: {
    middle: [0.0144, 0.1832],
    spread: 0.0854,
    thumb: { p: 0.0124, d: 0.095, t: 0.0945 },
    thickness: 0.0459,
  },
  fist: {
    middle: [0.0138, 0.0666],
    spread: 0.0645,
    thumb: { p: 0.0521, d: 0.0718, t: 0.0078 },
    thickness: 0.0374,
  },
  hook: {
    middle: [0.0708, 0.1464],
    spread: 0.0381,
    thumb: { p: 0.0361, d: 0.1189, t: 0.0241 },
    thickness: 0.034,
  },
};

function expectRow(view: View, side: Side, shape: HandShape): void {
  const row = ROWS[shape];
  const label = `${side} ${shape}`;
  const middle = tipOf(view, side, 'Middle');
  expectNear(middle.p, row.middle[0], `${label} middle p`);
  expectNear(middle.d, row.middle[1], `${label} middle d`);
  expectNear(spread(view, side), row.spread, `${label} index to little`);
  const thumb = thumbTip(view, side);
  expectNear(thumb.p, row.thumb.p, `${label} thumb p`);
  expectNear(thumb.d, row.thumb.d, `${label} thumb d`);
  expectNear(thumb.t, row.thumb.t, `${label} thumb t`);
  expectNear(palmThickness(view, side), row.thickness, `${label} palm thickness`);
}

// ---------------------------------------------------------------------------
// FIGURE-22.1
// ---------------------------------------------------------------------------

/** The distance from `point` to the line through the middle of a finger's parts. */
function distanceToFinger(view: View, side: Side, finger: Finger, point: Vector3): number {
  const points = [1, 2, 3].map((n) => worldPoint(view, `${side}${finger}${n}`));
  points.push(worldPoint(view, `${side}${finger}3`, FINGER_3));
  return Math.min(
    ...points.slice(1).map((end, i) => {
      const start = points[i];
      const along = end.clone().sub(start);
      const u = point.clone().sub(start).dot(along) / along.lengthSq();
      return point.distanceTo(start.clone().addScaledVector(along, Math.max(0, Math.min(1, u))));
    }),
  );
}

describe('FIGURE-22.1: four shapes', () => {
  it.each(HAND_SHAPES)('FIGURE-22.1 a: the left hand as %s', (shape) => {
    expectRow(shown(both(shape)), 'left', shape);
  });

  it.each(HAND_SHAPES)('FIGURE-22.1 b: the right hand as %s is shaped as the left', (shape) => {
    const view = shown(both(shape));
    const points = (side: Side): HandPoint[] => [
      ...FINGERS.map((finger) => tipOf(view, side, finger)),
      thumbTip(view, side),
    ];
    const right = points('right');
    for (const [i, left] of points('left').entries()) {
      expectNear(right[i].p, left.p, `point ${i} p`, 1e-9);
      expectNear(right[i].d, left.d, `point ${i} d`, 1e-9);
      expectNear(right[i].t, left.t, `point ${i} t`, 1e-9);
    }
  });

  it('FIGURE-22.1 c: the relaxed fingers bend slightly, and the settled palm is fuller', () => {
    const relaxed = shown(both('relaxed'));
    const settled = shown(both('settled'));
    /** The direction of the last part of a finger in the plane of p and d, degrees. */
    const bend = (view: View, side: Side, finger: Finger): number => {
      const base = baseOf(view, side, `${finger}3`);
      const tip = tipOf(view, side, finger);
      return (Math.atan2(tip.p - base.p, tip.d - base.d) * 180) / Math.PI;
    };
    for (const side of SIDES) {
      for (const finger of FINGERS) {
        expectNear(bend(relaxed, side, finger), 34, `${side} ${finger} relaxed`, 1);
        expectNear(bend(settled, side, finger), 19, `${side} ${finger} settled`, 1);
      }
      expect(palmThickness(settled, side)).toBeGreaterThan(palmThickness(relaxed, side) + MM);
      expect(spread(settled, side)).toBeGreaterThan(spread(relaxed, side) + MM);
      expect(thumbTip(settled, side).t).toBeGreaterThan(thumbTip(relaxed, side).t + MM);
    }
  });

  it('FIGURE-22.1 d: in the fist the fingers curl into the palm with the thumb across them', () => {
    const view = shown(both('fist'));
    for (const side of SIDES) {
      for (const finger of FINGERS) {
        expectNear(baseOf(view, side, `${finger}1`).d, 0.098, `${side} ${finger} knuckle`);
        expectNear(tipOf(view, side, finger).d, 0.067, `${side} ${finger} tip`);
      }
      const start = baseOf(view, side, 'Thumb2');
      const end = thumbTip(view, side);
      expectNear(start.t, 0.039, `${side} thumb from`);
      expectNear(end.t, 0.008, `${side} thumb to`);
      for (const finger of ['Index', 'Middle'] as const) {
        const { p } = tipOf(view, side, finger);
        expect(start.p, `${side} ${finger}`).toBeGreaterThan(p);
        expect(end.p, `${side} ${finger}`).toBeGreaterThan(p);
      }
    }
  });

  it('FIGURE-22.1 e: in the hook the fingers hang together and the thumb touches them', () => {
    const toThumb = (view: View, side: Side, finger: Finger): number =>
      distanceToFinger(view, side, finger, worldPoint(view, `${side}Thumb2`, THUMB_2));
    const hook = shown(both('hook'));
    const relaxed = shown(both('relaxed'));
    for (const side of SIDES) {
      for (const shape of ['relaxed', 'settled', 'fist'] as const) {
        expect(spread(hook, side), shape).toBeLessThan(spread(shown(both(shape)), side));
      }
      for (const finger of ['Index', 'Middle'] as const) {
        expect(toThumb(hook, side, finger), `${side} ${finger}`).toBeLessThanOrEqual(0.025);
      }
      expect(toThumb(relaxed, side, 'Index'), side).toBeGreaterThan(0.025);
    }
  });

  it('FIGURE-22.1 f: a hand between two shapes has the mean of their angles', () => {
    const half = weightsOf({ relaxed: 0.5, hook: 0.5 });
    const view = shown({ left: half, right: half });
    for (const side of SIDES) {
      const tip = tipOf(view, side, 'Middle');
      // Bends of 27.5, 14.5 and 9. The mean of the two tips would be .0505, .1624.
      expectNear(tip.p, 0.0529, `${side} p`);
      expectNear(tip.d, 0.1655, `${side} d`);
    }
  });

  it('FIGURE-22.1 g: a pose without hands gives relaxed hands again', () => {
    const view = shown(both('fist'));
    view.setPose(REST);
    view.scene.updateMatrixWorld(true);
    for (const side of SIDES) {
      expectRow(view, side, 'relaxed');
    }
  });

  it('FIGURE-22.1 h: each hand has its own shape', () => {
    const view = shown({ left: handOfShape('fist'), right: handOfShape('hook') });
    expectRow(view, 'left', 'fist');
    expectRow(view, 'right', 'hook');
  });

  it('FIGURE-22.1 i: frozen hands are taken, and give the same places each time', () => {
    const hands = deepFreeze({ left: handOfShape('settled'), right: handOfShape('hook') });
    const view = shown(hands);
    const first = partPlaces(view);
    expect(() => view.setPose(REST, hands)).not.toThrow();
    expect(partPlaces(view)).toEqual(first);
  });

  it('FIGURE-22.1 j: dispose releases every geometry of the hands', () => {
    const view = shown(both('fist'));
    const geometries = new Set<BufferGeometry>(
      SIDES.flatMap((side) => handMeshes(view, side)).map((mesh) => mesh.geometry),
    );
    expect(geometries.size).toBeGreaterThan(0);
    const released = new Set<BufferGeometry>();
    for (const geometry of geometries) {
      geometry.addEventListener('dispose', () => released.add(geometry));
    }
    view.dispose();
    expect(released.size).toBe(geometries.size);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-22.2
// ---------------------------------------------------------------------------

describe("FIGURE-22.2: the thumb's side", () => {
  /** Commencing form at 0 s: the arms hang with the palms facing the thighs. */
  function hanging() {
    const pose = evaluate(WUJI_QISHI, STICK_PLUS_SKELETON, 0);
    const transforms = forwardKinematics(STICK_PLUS_SKELETON, pose);
    const view = createStubView(DARK);
    view.setPose(transforms, pose.hands);
    view.scene.updateMatrixWorld(true);
    return { view, transforms };
  }

  it('FIGURE-22.2 a: both thumbs are in front of the wrists, further than the index fingers', () => {
    const { view, transforms } = hanging();
    for (const side of SIDES) {
      const wrist = transforms[`${side}Wrist`].position;
      const thumb = worldPoint(view, `${side}Thumb2`, THUMB_2).z - wrist.z;
      const index = worldPoint(view, `${side}Index3`, FINGER_3).z - wrist.z;
      expectNear(thumb, 0.0895, `${side} thumb`, 0.002);
      expectNear(index, 0.061, `${side} index`, 0.002);
      expect(thumb, side).toBeGreaterThan(index);
    }
  });

  it('FIGURE-22.2 b: each thumb points forward more than sideways', () => {
    const { view } = hanging();
    for (const side of SIDES) {
      const along = worldPoint(view, `${side}Thumb2`, THUMB_2).sub(
        worldPoint(view, `${side}Thumb1`),
      );
      expect(along.z, side).toBeGreaterThan(Math.abs(along.x));
    }
  });

  it.each(HAND_SHAPES)('FIGURE-22.2 c: as %s the thumb starts on its own side', (shape) => {
    const view = shown(both(shape));
    for (const side of SIDES) {
      expectNear(baseOf(view, side, 'Thumb1').t, 0.035, `${side} thumb base`);
    }
  });
});

// ---------------------------------------------------------------------------
// FIGURE-22.3
// ---------------------------------------------------------------------------

const hexOf = (material: Material | Material[]): number =>
  ([material].flat()[0] as MeshLambertMaterial).color.getHex();

/**
 * The first mesh of the hand that a ray along `p` meets at `d` and `t`, from .3 m on
 * the side `from`: 1 the palm's, -1 the back's. The body may be in the way, so only
 * the hand counts.
 */
function hitFrom(view: View, side: Side, from: 1 | -1, d: number, t: number) {
  const { origin, turn, palm } = frameOf(side);
  const start = new Vector3(palm * from * 0.3, -d, t).applyQuaternion(turn).add(origin);
  const direction = new Vector3(-palm * from, 0, 0).applyQuaternion(turn);
  const hit = new Raycaster(start, direction).intersectObjects(handMeshes(view, side), false)[0];
  if (hit === undefined) return undefined;
  const mesh = hit.object as Mesh;
  return { name: mesh.name, hex: hexOf(mesh.material) };
}

const THEMES = [
  ['light', LIGHT],
  ['dark', DARK],
] as const;

describe.each(THEMES)('FIGURE-22.3: palm and back in the %s theme', (_, colors) => {
  it.each(HAND_SHAPES)('FIGURE-22.3 a: as %s every part has both colours', (shape) => {
    const view = shown(both(shape), colors);
    for (const side of SIDES) {
      const meshes = handMeshes(view, side);
      const palms = meshes.filter((mesh) => mesh.name.endsWith('Palm'));
      const backs = meshes.filter((mesh) => mesh.name.endsWith('Back'));
      expect([palms.length, backs.length], side).toEqual([15, 15]);
      expect(new Set(palms.map((mesh) => hexOf(mesh.material)))).toEqual(new Set([colors.joint]));
      expect(new Set(backs.map((mesh) => hexOf(mesh.material)))).toEqual(new Set([colors.segment]));
    }
  });

  it.each(HAND_SHAPES)('FIGURE-22.3 b: as %s the palm meshes are on the palm side', (shape) => {
    const view = shown(both(shape), colors);
    for (const side of SIDES) {
      const { palm } = frameOf(side);
      for (const mesh of handMeshes(view, side)) {
        const towardsPalm = palm * mesh.position.x;
        if (mesh.name.endsWith('Palm')) {
          expect(towardsPalm, mesh.name).toBeGreaterThan(0);
        } else {
          expect(towardsPalm, mesh.name).toBeLessThan(0);
        }
      }
    }
  });

  it.each(HAND_SHAPES)('FIGURE-22.3 c: as %s the back of the hand shows its back', (shape) => {
    const view = shown(both(shape), colors);
    for (const side of SIDES) {
      expect(hitFrom(view, side, -1, 0.059, 0)).toEqual({
        name: `${side}HandBack`,
        hex: colors.segment,
      });
    }
  });

  it.each(['relaxed', 'settled', 'hook'] as const)(
    'FIGURE-22.3 d: as %s the palm of the hand shows its palm',
    (shape) => {
      const view = shown(both(shape), colors);
      for (const side of SIDES) {
        expect(hitFrom(view, side, 1, 0.059, 0)).toEqual({
          name: `${side}Palm`,
          hex: colors.joint,
        });
      }
    },
  );

  it('FIGURE-22.3 e: the curled fingers of a fist show their backs from the palm side', () => {
    const view = shown(both('fist'), colors);
    for (const side of SIDES) {
      expect(hitFrom(view, side, 1, 0.087, -0.011)).toEqual({
        name: `${side}Ring2Back`,
        hex: colors.segment,
      });
    }
  });
});

describe('FIGURE-22.3: a change of theme', () => {
  it('FIGURE-22.3 f: recolours the hands and moves no part', () => {
    const view = shown(both('fist'), LIGHT);
    const before = partPlaces(view);
    view.setColors(DARK);
    for (const side of SIDES) {
      for (const mesh of handMeshes(view, side)) {
        const colour = mesh.name.endsWith('Palm') ? DARK.joint : DARK.segment;
        expect(hexOf(mesh.material), mesh.name).toBe(colour);
      }
    }
    expect(partPlaces(view)).toEqual(before);
  });
});
