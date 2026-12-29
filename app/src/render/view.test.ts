// @vitest-environment node
/**
 * Unit tests of the view (`createView`) with stubs: no DOM, no WebGL, no
 * jsdom. Real Three.js objects are used as they are. The cases are in
 * docs/changes/5-stick-plus-figure/test-design.md ("View tests: the stubs").
 * Each test name starts with its scenario ID.
 */

import {
  BufferGeometry,
  CapsuleGeometry,
  Fog,
  type LineSegments,
  type Material,
  Matrix4,
  type Mesh,
  type MeshLambertMaterial,
  type Object3D,
  type PerspectiveCamera,
  Raycaster,
  type Scene,
  Vector3,
} from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { createPlayback } from '../animation/playback';
import { LESSON_1 } from '../lessons/lesson-1';
import { createSession } from '../lessons/session';
import { TEST_PLANTED } from '../movements/test-planted';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { directionVectors, forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type {
  Pose,
  StickPlusDirectionName,
  StickPlusJointName,
  Vec3,
  WorldTransforms,
} from '../skeleton/types';
import { deepFreeze } from '../testing/helpers';
import {
  BACKGROUND_COLOR,
  DEFAULT_VIEW_COLORS,
  GRID_COLOR,
  JOINT_COLOR,
  SEGMENT_COLOR,
} from './colors';
import type {
  CameraPreset,
  ControlsEventType,
  ControlsLike,
  FrameInfo,
  FrameScheduler,
  RendererLike,
  View,
  ViewColors,
} from './types';
import { createView } from './view';

type Listener = () => void;

/** The two palettes of docs/changes/17-app-shell/test-design.md ("Tokens"). */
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

// ---------------------------------------------------------------------------
// The stubs
// ---------------------------------------------------------------------------

/** A plain object standing for the canvas; it records its active listeners. */
function createFakeCanvas() {
  const active = new Map<string, Set<Listener>>();
  const raw = {
    width: 300,
    height: 150,
    style: {} as Record<string, string>,
    addEventListener(type: string, listener: Listener) {
      let set = active.get(type);
      if (set === undefined) {
        set = new Set();
        active.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: Listener) {
      active.get(type)?.delete(listener);
    },
  };
  return {
    raw,
    canvas: raw as unknown as HTMLCanvasElement,
    activeCount: () => [...active.values()].reduce((n, set) => n + set.size, 0),
    listeners: (type: string) => [...(active.get(type) ?? [])],
  };
}
type FakeCanvas = ReturnType<typeof createFakeCanvas>;

interface RendererCall {
  readonly name: string;
  readonly args: readonly unknown[];
}

/** A renderer with the real `WebGLRenderer` size semantics, recording its calls. */
function createStubRenderer(fake: FakeCanvas) {
  const calls: RendererCall[] = [];
  let ratio = 1;
  let cssWidth = fake.raw.width;
  let cssHeight = fake.raw.height;
  const applyBuffer = () => {
    fake.raw.width = Math.floor(cssWidth * ratio);
    fake.raw.height = Math.floor(cssHeight * ratio);
  };
  const renderer: RendererLike = {
    domElement: fake.canvas,
    setPixelRatio(value) {
      calls.push({ name: 'setPixelRatio', args: [value] });
      ratio = value;
      applyBuffer();
    },
    setSize(width, height, updateStyle) {
      calls.push({ name: 'setSize', args: [width, height, updateStyle] });
      cssWidth = width;
      cssHeight = height;
      if (updateStyle !== false) {
        fake.raw.style.width = `${width}px`;
        fake.raw.style.height = `${height}px`;
      }
      applyBuffer();
    },
    setClearColor(color, alpha) {
      calls.push({ name: 'setClearColor', args: [color, alpha] });
    },
    render() {
      calls.push({ name: 'render', args: [] });
    },
    dispose() {
      calls.push({ name: 'dispose', args: [] });
    },
    forceContextLoss() {
      calls.push({ name: 'forceContextLoss', args: [] });
    },
  };
  const count = (name: string) => calls.filter((c) => c.name === name).length;
  const last = (name: string) => calls.filter((c) => c.name === name).at(-1);
  return { renderer, calls, count, last, renders: () => count('render') };
}

/** A frame scheduler the test steps by hand. */
function createManualScheduler(stepMs = 1000 / 60) {
  const pending = new Map<number, (timeMs: number) => void>();
  let nextHandle = 1;
  const state = { now: 0, requestCount: 0, cancelCount: 0 };
  const scheduler: FrameScheduler = {
    request(callback) {
      state.requestCount += 1;
      const handle = nextHandle++;
      pending.set(handle, callback);
      return handle;
    },
    cancel(handle) {
      if (pending.delete(handle)) state.cancelCount += 1;
    },
  };
  return {
    scheduler,
    state,
    get pendingCount() {
      return pending.size;
    },
    get requestCount() {
      return state.requestCount;
    },
    get cancelCount() {
      return state.cancelCount;
    },
    tick(step = stepMs) {
      state.now += step;
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) callback(state.now);
    },
    runFor(ms: number, step = stepMs) {
      const n = Math.floor(ms / step + 1e-9);
      for (let i = 0; i < n; i += 1) this.tick(step);
    },
  };
}
type ManualScheduler = ReturnType<typeof createManualScheduler>;

/** Stub controls: like `OrbitControls`, `update` looks at the target and reports a change. */
function createStubControls(camera: PerspectiveCamera) {
  const listeners: Record<ControlsEventType, Set<Listener>> = {
    change: new Set(),
    start: new Set(),
    end: new Set(),
  };
  const controls = {
    target: new Vector3(),
    minPolarAngle: 0,
    maxPolarAngle: Math.PI,
    enablePan: true,
    enableZoom: true,
    updateCount: 0,
    disposeCount: 0,
    getAzimuthalAngle: () =>
      Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z),
    update() {
      controls.updateCount += 1;
      camera.lookAt(controls.target);
      controls.emit('change');
      return true;
    },
    addEventListener(type: ControlsEventType, listener: Listener) {
      listeners[type].add(listener);
    },
    removeEventListener(type: ControlsEventType, listener: Listener) {
      listeners[type].delete(listener);
    },
    emit(type: ControlsEventType) {
      for (const listener of [...listeners[type]]) listener();
    },
    activeCount: () => listeners.change.size + listeners.start.size + listeners.end.size,
    dispose() {
      controls.disposeCount += 1;
    },
  };
  return controls satisfies ControlsLike & Record<string, unknown>;
}
type StubControls = ReturnType<typeof createStubControls>;

interface StubList {
  readonly query: string;
  readonly listeners: Set<Listener>;
  addEventListener(type: 'change', listener: Listener): void;
  removeEventListener(type: 'change', listener: Listener): void;
}

/** The view's environment: a variable ratio and size, the lists and observers it made. */
function createStubEnvironment() {
  const lists: StubList[] = [];
  const observers: {
    readonly targets: unknown[];
    disconnectCount: number;
    fire(): void;
    observe(target: unknown): void;
    disconnect(): void;
  }[] = [];
  const env = {
    ratio: 1,
    size: { width: 800, height: 600 },
    lists,
    observers,
    activeLists: () => lists.filter((l) => l.listeners.size > 0),
    /** Calls every active listener of the active list(s), as the browser would. */
    fireRatioChange() {
      for (const list of env.activeLists()) for (const l of [...list.listeners]) l();
    },
    api: {
      devicePixelRatio: () => env.ratio,
      measure: () => ({ ...env.size }),
      matchMedia(query: string) {
        const list: StubList = {
          query,
          listeners: new Set(),
          addEventListener(_type, listener) {
            list.listeners.add(listener);
          },
          removeEventListener(_type, listener) {
            list.listeners.delete(listener);
          },
        };
        lists.push(list);
        return list;
      },
      createResizeObserver(callback: () => void) {
        const observer = {
          targets: [] as unknown[],
          disconnectCount: 0,
          fire: callback,
          observe(target: unknown) {
            observer.targets.push(target);
          },
          disconnect() {
            observer.disconnectCount += 1;
          },
        };
        observers.push(observer);
        return observer;
      },
    },
  };
  return env;
}
type StubEnvironment = ReturnType<typeof createStubEnvironment>;

interface Harness {
  readonly view: View;
  readonly fake: FakeCanvas;
  readonly stub: ReturnType<typeof createStubRenderer>;
  readonly sched: ManualScheduler;
  readonly controls: StubControls;
  readonly env: StubEnvironment;
  readonly frames: FrameInfo[];
  readonly azimuths: number[];
  /** Runs inside every frame, before it is recorded as drawn. */
  hooks: { onFrame?: (frame: FrameInfo) => void };
}

function createHarness(
  options: { azimuth?: number; colors?: ViewColors; mirrored?: boolean } = {},
): Harness {
  const fake = createFakeCanvas();
  const stub = createStubRenderer(fake);
  const sched = createManualScheduler();
  const env = createStubEnvironment();
  const frames: FrameInfo[] = [];
  const azimuths: number[] = [];
  const hooks: Harness['hooks'] = {};
  let controls: StubControls | undefined;
  const view = createView(fake.canvas, {
    createRenderer: () => stub.renderer,
    scheduler: sched.scheduler,
    createControls: (camera) => {
      controls = createStubControls(camera);
      return controls;
    },
    environment: env.api,
    azimuth: options.azimuth,
    colors: options.colors,
    mirrored: options.mirrored,
    onFrame: (frame) => {
      frames.push(frame);
      hooks.onFrame?.(frame);
    },
    onAzimuthChange: (a) => azimuths.push(a),
  });
  if (controls === undefined) throw new Error('the view did not create controls');
  return { view, fake, stub, sched, controls, env, frames, azimuths, hooks };
}

/** A harness whose first frame is drawn: "idle" in the test design. */
function createIdleHarness(options: { colors?: ViewColors } = {}): Harness {
  const h = createHarness(options);
  h.sched.tick();
  return h;
}

const REST_POSE: Pose<StickPlusJointName> = { root: { x: 0, y: 0, z: 0 }, rotations: {} };
const restTransforms = () => forwardKinematics(STICK_PLUS_SKELETON, REST_POSE);

function poseOf(
  rotations: Pose<StickPlusJointName>['rotations'],
): WorldTransforms<StickPlusJointName> {
  return forwardKinematics(STICK_PLUS_SKELETON, { root: { x: 0, y: 0, z: 0 }, rotations });
}

// ---------------------------------------------------------------------------
// Scene helpers
// ---------------------------------------------------------------------------

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true;
}

function allObjects(scene: Scene): Object3D[] {
  const objects: Object3D[] = [];
  scene.traverse((o) => objects.push(o));
  return objects;
}

function materialsOf(object: Object3D): Material[] {
  const material = (object as Mesh).material as Material | Material[] | undefined;
  if (material === undefined) return [];
  return Array.isArray(material) ? material : [material];
}

function hexOf(material: Material): number {
  return (material as MeshLambertMaterial).color.getHex();
}

function figureMeshes(scene: Scene): Mesh[] {
  const figure = scene.getObjectByName('figure');
  if (figure === undefined) throw new Error('the scene has no figure');
  const meshes: Mesh[] = [];
  figure.traverse((o) => {
    if (isMesh(o)) meshes.push(o);
  });
  return meshes;
}

/** Casts at the figure's meshes only (not the grid or the ground). */
function cast(scene: Scene, origin: Vec3, direction: Vec3) {
  const raycaster = new Raycaster(
    new Vector3(origin.x, origin.y, origin.z),
    new Vector3(direction.x, direction.y, direction.z).normalize(),
  );
  const hit = raycaster.intersectObjects(figureMeshes(scene), false)[0];
  if (hit === undefined) return undefined;
  const materials = materialsOf(hit.object);
  const material = materials.length > 1 ? materials[hit.face?.materialIndex ?? 0] : materials[0];
  return { distance: hit.distance, point: hit.point, hex: hexOf(material) };
}

const along = (p: Vec3, d: Vec3, s: number): Vec3 => ({
  x: p.x + d.x * s,
  y: p.y + d.y * s,
  z: p.z + d.z * s,
});
const mid = (a: Vec3, b: Vec3): Vec3 => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: (a.z + b.z) / 2,
});

function moveCameraToAzimuth(h: Harness, azimuthDeg: number): void {
  const { camera } = h.view;
  const dx = camera.position.x - h.controls.target.x;
  const dz = camera.position.z - h.controls.target.z;
  const r = Math.hypot(dx, dz);
  const a = (azimuthDeg * Math.PI) / 180;
  camera.position.x = h.controls.target.x + r * Math.sin(a);
  camera.position.z = h.controls.target.z + r * Math.cos(a);
}

/** The figure's root: its scale.x is -1 when mirrored (FIGURE-17). */
function figureRoot(scene: Scene): Object3D {
  const figure = scene.getObjectByName('figure');
  if (figure === undefined) throw new Error('the scene has no figure');
  return figure;
}

/** Screen x of a named object after the frame's matrices are current; negative on the left. */
function screenX(h: Harness, name: string): number {
  h.view.scene.updateMatrixWorld(true);
  h.view.camera.updateMatrixWorld();
  const object = h.view.scene.getObjectByName(name);
  if (object === undefined) throw new Error(`the scene has no ${name}`);
  return object.getWorldPosition(new Vector3()).project(h.view.camera).x;
}

/** The planted test movement transforms at 6 s, as the app sets them during playback. */
const pose6s = () =>
  forwardKinematics(STICK_PLUS_SKELETON, evaluate(TEST_PLANTED, STICK_PLUS_SKELETON, 6));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// FIGURE-1.1
// ---------------------------------------------------------------------------

describe('FIGURE-1.1: the figure is drawn', () => {
  it('FIGURE-1.1 e: the clear colour, the segment and joint colours and the grid are set', () => {
    const h = createHarness();
    const first = h.stub.calls.find((c) => c.name === 'setClearColor');
    expect(first?.args[0]).toBe(0x353538);
    expect(first?.args[0]).toBe(BACKGROUND_COLOR);

    const meshes = allObjects(h.view.scene).filter(isMesh);
    const countOf = (hex: number) =>
      meshes.filter((m) => materialsOf(m).some((mat) => hexOf(mat) === hex)).length;
    expect(countOf(0x1a8c8a)).toBeGreaterThanOrEqual(14);
    expect(countOf(0xa3d9cf)).toBeGreaterThanOrEqual(17);
    expect(SEGMENT_COLOR).toBe(0x1a8c8a);
    expect(JOINT_COLOR).toBe(0xa3d9cf);

    const lines = allObjects(h.view.scene).filter(
      (o) => (o as { isLineSegments?: boolean }).isLineSegments === true,
    );
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines.some((l) => materialsOf(l).some((m) => hexOf(m) === GRID_COLOR))).toBe(true);
    expect(GRID_COLOR).toBe(0x5a5a5e);
  });

  it('FIGURE-1.1 f: the segment capsules are at least 14 and have one radius', () => {
    const h = createHarness();
    const capsules = allObjects(h.view.scene)
      .filter(isMesh)
      .filter((m) => m.geometry instanceof CapsuleGeometry);
    expect(capsules.length).toBeGreaterThanOrEqual(14);
    const radii = capsules.map((m) => (m.geometry as CapsuleGeometry).parameters.radius);
    for (const radius of radii) expect(Math.abs(radius - radii[0])).toBeLessThan(1e-9);
  });
});

// ---------------------------------------------------------------------------
// SHELL-2.2
// ---------------------------------------------------------------------------

describe('SHELL-2.2: the figure follows the theme', () => {
  const meshesOf = (scene: Scene) => allObjects(scene).filter(isMesh);
  const meshesIn = (scene: Scene, hex: number) =>
    meshesOf(scene).filter((m) => materialsOf(m).some((mat) => hexOf(mat) === hex));
  const hexesOf = (scene: Scene, name: string) => {
    const object = scene.getObjectByName(name);
    if (object === undefined) throw new Error(`the scene has no ${name}`);
    return materialsOf(object).map(hexOf);
  };
  const materialsByObject = (scene: Scene) => allObjects(scene).flatMap(materialsOf);

  function expectColors(h: Harness, colors: ViewColors): void {
    const { scene } = h.view;
    expect(h.stub.last('setClearColor')?.args).toEqual([colors.background, 1]);
    expect(meshesIn(scene, colors.segment).length).toBeGreaterThanOrEqual(14);
    expect(meshesIn(scene, colors.joint).length).toBeGreaterThanOrEqual(17);
    expect(hexesOf(scene, 'grid')).toEqual([colors.grid]);
    expect(hexesOf(scene, 'ground')).toEqual([colors.background]);
  }

  it('SHELL-2.2 a: the given colours are those of the clear colour, figure, grid and ground', () => {
    const h = createHarness({ colors: LIGHT });
    const first = h.stub.calls.find((c) => c.name === 'setClearColor');
    expect(first?.args).toEqual([0xf6f2e9, 1]);
    expectColors(h, LIGHT);
  });

  it('SHELL-2.2 b: setColors recolours every material and the clear colour', () => {
    const h = createIdleHarness({ colors: LIGHT });
    const segments = meshesIn(h.view.scene, LIGHT.segment);
    const joints = meshesIn(h.view.scene, LIGHT.joint);
    expect(segments.length).toBeGreaterThanOrEqual(14);
    expect(joints.length).toBeGreaterThanOrEqual(17);

    h.view.setColors(DARK);

    expectColors(h, DARK);
    for (const mesh of segments)
      expect(materialsOf(mesh).map(hexOf), mesh.name).toEqual([0x1a8c8a]);
    for (const mesh of joints) expect(materialsOf(mesh).map(hexOf), mesh.name).toEqual([0xa3d9cf]);
    const names = joints.map((m) => m.name);
    for (const name of ['leftPalm', 'rightPalm', 'face']) expect(names).toContain(name);
    const old = new Set(Object.values(LIGHT));
    for (const material of materialsByObject(h.view.scene)) {
      expect(old.has(hexOf(material))).toBe(false);
    }
  });

  it('SHELL-2.2 c: switching back restores the colours on the same materials', () => {
    const h = createHarness({ colors: LIGHT });
    const before = materialsByObject(h.view.scene);
    h.view.setColors(DARK);
    h.view.setColors(LIGHT);
    expectColors(h, LIGHT);
    const after = materialsByObject(h.view.scene);
    expect(after.length).toBe(before.length);
    after.forEach((material, i) => {
      expect(material).toBe(before[i]);
    });
  });

  it('SHELL-2.2 d: recolouring leaves the pose and the azimuth alone', () => {
    const h = createHarness({ colors: LIGHT });
    h.view.setPose(
      forwardKinematics(STICK_PLUS_SKELETON, evaluate(TEST_PLANTED, STICK_PLUS_SKELETON, 6)),
    );
    h.view.setAzimuth(120);
    h.sched.tick();
    const matrices = () => {
      h.view.scene.updateMatrixWorld(true);
      const figure = h.view.scene.getObjectByName('figure');
      if (figure === undefined) throw new Error('the scene has no figure');
      const result: number[][] = [];
      figure.traverse((o) => result.push([...o.matrixWorld.elements]));
      return result;
    };
    const before = matrices();
    expect(before.length).toBeGreaterThan(30);

    h.view.setColors(DARK);
    h.sched.tick();

    expect(matrices()).toEqual(before);
    expect(Math.abs(h.view.getAzimuth() - 120)).toBeLessThan(1e-9);
  });

  it('SHELL-2.2 e: without colours the view has the default ones', () => {
    const h = createHarness();
    const defaults = { background: 0x353538, grid: 0x5a5a5e, segment: 0x1a8c8a, joint: 0xa3d9cf };
    expect(DEFAULT_VIEW_COLORS).toEqual(defaults);
    expectColors(h, defaults);
  });

  it('SHELL-2.2 f: setColors after dispose does nothing', () => {
    const h = createIdleHarness({ colors: LIGHT });
    h.view.dispose();
    const calls = h.stub.calls.length;
    const requests = h.sched.requestCount;
    expect(() => h.view.setColors(DARK)).not.toThrow();
    expect(h.stub.calls.length).toBe(calls);
    expect(h.sched.requestCount).toBe(requests);
    expect(h.sched.pendingCount).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-2.2
// ---------------------------------------------------------------------------

describe('FIGURE-2.2: directions are visible from the presets', () => {
  const sideRotations = {
    leftShoulder: { x: 0, y: 0, z: 80 },
    rightShoulder: { x: 0, y: 0, z: -80 },
  };

  function checkPalms(rotations: Pose<StickPlusJointName>['rotations']): void {
    const h = createHarness();
    const world = poseOf(rotations);
    h.view.setPose(world);
    h.view.scene.updateMatrixWorld(true);
    const dirs = directionVectors(STICK_PLUS_SKELETON, world);
    for (const side of ['left', 'right'] as const) {
      const n = dirs[`${side}Palm` as StickPlusDirectionName];
      const middle = mid(world[`${side}Wrist`].position, world[`${side}HandTip`].position);
      const neg = { x: -n.x, y: -n.y, z: -n.z };
      const palmHit = cast(h.view.scene, along(middle, n, 0.06), neg);
      expect(palmHit, `${side} palm ray`).toBeDefined();
      expect(palmHit?.distance).toBeGreaterThan(0.01);
      expect(palmHit?.distance).toBeLessThan(0.06);
      expect(palmHit?.hex).toBe(0xa3d9cf);
      const backHit = cast(h.view.scene, along(middle, n, -0.06), n);
      expect(backHit, `${side} back ray`).toBeDefined();
      expect(backHit?.hex).toBe(0x1a8c8a);
    }
  }

  it('FIGURE-2.2 d: the palm colour lies on the palm side of both hands', () => {
    checkPalms(sideRotations);
  });

  it('FIGURE-2.2 e: the palm colour stays on the palm side when the forearm twists', () => {
    checkPalms({
      ...sideRotations,
      leftElbow: { x: 0, y: 90, z: 0 },
      rightElbow: { x: 0, y: -90, z: 0 },
    });
  });

  it('FIGURE-2.2 f: the face marker is on the face side and the head is dark behind it', () => {
    for (const rotations of [{ neck: { x: 0, y: 60, z: 0 } }, {}]) {
      const h = createHarness();
      const world = poseOf(rotations);
      h.view.setPose(world);
      h.view.scene.updateMatrixWorld(true);
      const f = directionVectors(STICK_PLUS_SKELETON, world).face;
      const p = world.nose.position;
      const front = cast(h.view.scene, along(p, f, 0.15), { x: -f.x, y: -f.y, z: -f.z });
      expect(front).toBeDefined();
      expect(front?.hex).toBe(0xa3d9cf);
      expect(front?.distance).toBeGreaterThanOrEqual(0.05);
      expect(front?.distance).toBeLessThanOrEqual(0.16);
      const back = cast(h.view.scene, along(p, f, -0.5), f);
      expect(back).toBeDefined();
      expect(back?.hex).toBe(0x1a8c8a);
    }
  });

  it('FIGURE-2.2 g: the toe end of the foot is where the foot points', () => {
    const cases: { rotations: Pose<StickPlusJointName>['rotations']; side: 'left' | 'right' }[] = [
      { rotations: {}, side: 'left' },
      { rotations: {}, side: 'right' },
      { rotations: { leftAnkle: { x: 0, y: 40, z: 0 } }, side: 'left' },
      { rotations: { rightAnkle: { x: 0, y: -40, z: 0 } }, side: 'right' },
    ];
    for (const { rotations, side } of cases) {
      const h = createHarness();
      const world = poseOf(rotations);
      h.view.setPose(world);
      h.view.scene.updateMatrixWorld(true);
      const foot = directionVectors(STICK_PLUS_SKELETON, world)[
        `${side}Foot` as StickPlusDirectionName
      ];
      const length = Math.hypot(foot.x, foot.z);
      const hd = { x: foot.x / length, y: 0, z: foot.z / length };
      const a = world[`${side}Ankle`].position;
      const ground = (p: Vec3): Vec3 => ({ ...p, y: 0.01 });
      const forward = cast(h.view.scene, ground(along(a, hd, 0.6)), { x: -hd.x, y: 0, z: -hd.z });
      const rear = cast(h.view.scene, ground(along(a, hd, -0.6)), hd);
      expect(forward, `${side} forward ray`).toBeDefined();
      expect(rear, `${side} rear ray`).toBeDefined();
      if (forward === undefined || rear === undefined) continue;
      const dot = (p: Vec3) => (p.x - a.x) * hd.x + (p.z - a.z) * hd.z;
      const ahead = dot(forward.point);
      const behind = -dot(rear.point);
      expect(ahead).toBeGreaterThanOrEqual(0.15);
      expect(behind).toBeLessThanOrEqual(0.1);
      expect(ahead - behind).toBeGreaterThanOrEqual(0.08);
    }
  });
});

// ---------------------------------------------------------------------------
// FIGURE-10.1
// ---------------------------------------------------------------------------

describe('FIGURE-10.1: horizontal orbit', () => {
  it('FIGURE-10.1 f: azimuth 0 to 359 orbits at a fixed height, looking at the target', () => {
    const h = createHarness();
    const { camera } = h.view;
    const target = h.controls.target;
    const h0 = camera.position.y - target.y;
    const r0 = Math.hypot(camera.position.x - target.x, camera.position.z - target.z);
    expect(h0).toBeGreaterThan(-0.5);
    expect(r0).toBeGreaterThanOrEqual(2);
    expect(r0).toBeLessThanOrEqual(8);
    let steps = 0;
    for (let a = 0; a < 360; a += 1) {
      const before = h.azimuths.length;
      h.view.setAzimuth(a);
      steps += 1;
      const rad = (a * Math.PI) / 180;
      expect(camera.position.x - target.x).toBeCloseTo(r0 * Math.sin(rad), 9);
      expect(camera.position.z - target.z).toBeCloseTo(r0 * Math.cos(rad), 9);
      expect(Math.abs(camera.position.y - target.y - h0)).toBeLessThan(1e-9);
      const forward = camera.getWorldDirection(new Vector3());
      const toTarget = target.clone().sub(camera.position).normalize();
      expect(forward.distanceTo(toTarget)).toBeLessThan(1e-6);
      expect(Math.abs(h.view.getAzimuth() - a)).toBeLessThan(1e-9);
      expect(h.azimuths.length).toBe(before + 1);
    }
    expect(steps).toBe(360);
    expect(h.controls.updateCount).toBeGreaterThanOrEqual(360);
  });

  it('FIGURE-10.1 g: any real azimuth is normalised to [0, 360)', () => {
    const h = createHarness();
    const wanted: [number, number][] = [
      [-90, 270],
      [360, 0],
      [725, 5],
      [359.5, 359.5],
    ];
    for (const [input, expected] of wanted) {
      h.view.setAzimuth(input);
      expect(Math.abs(h.view.getAzimuth() - expected)).toBeLessThan(1e-9);
    }
    expect(h.azimuths.length).toBe(4);
    for (const a of h.azimuths) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(360);
    }
  });

  it('FIGURE-10.1 h: a drag reports the azimuth and requests a frame; start and end do not', () => {
    const h = createIdleHarness();
    const before = h.azimuths.length;
    h.controls.emit('start');
    h.controls.emit('end');
    expect(h.sched.pendingCount).toBe(0);
    moveCameraToAzimuth(h, 200);
    h.controls.emit('change');
    expect(h.azimuths.length).toBe(before + 1);
    expect(Math.abs((h.azimuths.at(-1) ?? Number.NaN) - 200)).toBeLessThan(1e-6);
    expect(Math.abs(h.view.getAzimuth() - 200)).toBeLessThan(1e-6);
    expect(h.sched.pendingCount).toBe(1);
  });

  it('FIGURE-10.1 i: the controls are held at a fixed polar angle, without pan or zoom', () => {
    const h = createHarness();
    const c = h.controls;
    expect(c.minPolarAngle).toBe(c.maxPolarAngle);
    expect(c.minPolarAngle).toBeGreaterThan(0);
    expect(c.minPolarAngle).toBeLessThan(Math.PI);
    expect(c.enablePan).toBe(false);
    expect(c.enableZoom).toBe(false);
    expect(Math.abs(c.target.x)).toBeLessThan(1e-9);
    expect(Math.abs(c.target.z)).toBeLessThan(1e-9);
    expect(c.target.y).toBeGreaterThan(0);
    expect(c.target.y).toBeLessThan(STICK_PLUS_SKELETON.height);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-10.2
// ---------------------------------------------------------------------------

describe('FIGURE-10.2: presets', () => {
  it('FIGURE-10.2 e: Front, Side and Rear are azimuth 0, 90 and 180', () => {
    const h = createHarness({ azimuth: 33 });
    const { camera } = h.view;
    const target = h.controls.target;
    h.view.preset('front');
    const h0 = camera.position.y - target.y;
    const r0 = Math.hypot(camera.position.x - target.x, camera.position.z - target.z);
    const wanted: [CameraPreset, number, Vec3][] = [
      ['front', 0, { x: 0, y: h0, z: r0 }],
      ['side', 90, { x: r0, y: h0, z: 0 }],
      ['rear', 180, { x: 0, y: h0, z: -r0 }],
    ];
    for (const [name, azimuth, offset] of wanted) {
      h.view.preset(name);
      expect(Math.abs(h.view.getAzimuth() - azimuth)).toBeLessThan(1e-9);
      expect(Math.abs(camera.position.x - target.x - offset.x)).toBeLessThan(1e-9);
      expect(Math.abs(camera.position.y - target.y - offset.y)).toBeLessThan(1e-9);
      expect(Math.abs(camera.position.z - target.z - offset.z)).toBeLessThan(1e-9);
    }
  });

  const presetsInOrder: [CameraPreset, number][] = [
    ['front', 0],
    ['side', 90],
    ['rear', 180],
  ];

  it('FIGURE-10.2 a: when mirrored at creation, the presets keep the mirroring', () => {
    const h = createHarness({ mirrored: true });
    for (const [name, azimuth] of presetsInOrder) {
      h.view.preset(name);
      expect(Math.abs(h.view.getAzimuth() - azimuth)).toBeLessThan(1e-9);
      expect(figureRoot(h.view.scene).scale.x).toBe(-1);
    }
  });

  it('FIGURE-10.2 b: when not mirrored, the presets keep the figure plain', () => {
    const h = createHarness({ mirrored: false });
    for (const [name, azimuth] of presetsInOrder) {
      h.view.preset(name);
      expect(Math.abs(h.view.getAzimuth() - azimuth)).toBeLessThan(1e-9);
      expect(figureRoot(h.view.scene).scale.x).toBe(1);
    }
  });
});

// ---------------------------------------------------------------------------
// FIGURE-10.3
// ---------------------------------------------------------------------------

describe('FIGURE-10.3: the camera leaves the figure alone', () => {
  function runPlayback(withCameraChanges: boolean) {
    const h = createHarness();
    const playback = createPlayback(TEST_PLANTED);
    const playingSeen: boolean[] = [];
    h.hooks.onFrame = ({ dtMs }) => {
      playback.advance(dtMs);
      playingSeen.push(playback.playing);
      h.view.setPose(
        forwardKinematics(
          STICK_PLUS_SKELETON,
          evaluate(TEST_PLANTED, STICK_PLUS_SKELETON, playback.time),
        ),
      );
    };
    playback.play();
    h.view.setAnimating(true);
    const changes: Record<number, () => void> = {
      20: () => h.view.setAzimuth(90),
      40: () => h.view.preset('rear'),
      60: () => {
        moveCameraToAzimuth(h, h.view.getAzimuth() + 30);
        h.controls.emit('change');
      },
      80: () => h.view.preset('front'),
      100: () => h.view.setAzimuth(-45),
    };
    for (let i = 0; i < 120; i += 1) {
      if (withCameraChanges) changes[i]?.();
      h.sched.tick();
    }
    h.view.scene.updateMatrixWorld(true);
    const matrices = allObjects(h.view.scene)
      .filter((o) => !(o as { isLight?: boolean }).isLight)
      .map((o) => [...o.matrixWorld.elements]);
    return {
      time: playback.time,
      pose: evaluate(TEST_PLANTED, STICK_PLUS_SKELETON, playback.time),
      matrices,
      renders: h.stub.renders(),
      playingSeen,
    };
  }

  it('FIGURE-10.3 c: camera changes leave the playback time and the pose alone', () => {
    const a = runPlayback(false);
    const b = runPlayback(true);
    expect(a.renders).toBe(120);
    expect(b.renders).toBe(120);
    expect(a.playingSeen.length).toBe(120);
    expect(a.playingSeen.every(Boolean)).toBe(true);
    expect(b.playingSeen.every(Boolean)).toBe(true);
    expect(b.time).toBe(a.time);
    expect(Math.abs(a.time - (119 * (1000 / 60)) / 1000)).toBeLessThan(1e-9);
    expect(b.pose).toEqual(a.pose);
    expect(a.matrices.length).toBeGreaterThan(30);
    expect(b.matrices).toEqual(a.matrices);
  });

  it('FIGURE-10.3 d: the view reads the transforms and never mutates them', () => {
    const h = createHarness();
    const transforms = deepFreeze(poseOf({ neck: { x: 0, y: 30, z: 0 } }));
    const clone = structuredClone(transforms);
    expect(() => {
      h.view.setPose(transforms);
      h.view.setAzimuth(120);
      h.view.preset('side');
      moveCameraToAzimuth(h, 10);
      h.controls.emit('change');
      h.sched.runFor(100);
    }).not.toThrow();
    expect(transforms).toEqual(clone);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-12.2
// ---------------------------------------------------------------------------

describe('FIGURE-10.4: a covered lower edge', () => {
  /** Where a point stands on the canvas, in CSS px from its left and top edge. */
  const placeOf = (h: Harness, point: Vector3) => {
    h.view.camera.updateMatrixWorld();
    const { x, y } = point.clone().project(h.view.camera);
    return { x: ((x + 1) / 2) * h.env.size.width, y: ((1 - y) / 2) * h.env.size.height };
  };
  const POINTS = [new Vector3(0, 1.7, 0), new Vector3(0, 0, 0), new Vector3(0.4, 0, 0.5)];

  it('FIGURE-10.4 a: the figure stands as on a canvas without the covered part', () => {
    for (const { width, height } of [
      { width: 312, height: 320 },
      { width: 844, height: 390 },
    ]) {
      const covered = createIdleHarness();
      covered.env.size = { width, height };
      covered.env.observers[0].fire();
      covered.view.setCovered(0.2);
      const smaller = createIdleHarness();
      smaller.env.size = { width, height: height * 0.8 };
      smaller.env.observers[0].fire();
      for (const point of POINTS) {
        const actual = placeOf(covered, point);
        const expected = placeOf(smaller, point);
        expect(actual.x).toBeCloseTo(expected.x, 6);
        expect(actual.y).toBeCloseTo(expected.y, 6);
      }
      // The canvas itself keeps its size, so the ground is drawn down to its lower edge.
      expect(covered.stub.last('setSize')?.args).toEqual([width, height, false]);
    }
  });

  it('FIGURE-10.4 b: a change draws one frame, the same share none', () => {
    const h = createIdleHarness();
    h.view.setCovered(0);
    expect(h.sched.pendingCount).toBe(0);
    h.view.setCovered(0.2);
    expect(h.sched.pendingCount).toBe(1);
    h.sched.tick();
    h.view.setCovered(0.2);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-10.4 c: uncovered again, also after a resize, the picture is as it was', () => {
    const h = createIdleHarness();
    const before = h.view.camera.projectionMatrix.clone();
    h.view.setCovered(0.2);
    expect(h.view.camera.projectionMatrix.equals(before)).toBe(false);
    const { size } = h.env;
    h.env.size = { width: 500, height: 300 };
    h.env.observers[0].fire();
    h.env.size = size;
    h.env.observers[0].fire();
    h.view.setCovered(0);
    expect(h.view.camera.projectionMatrix.equals(before)).toBe(true);
    expect(h.view.camera.aspect).toBe(size.width / size.height);
  });

  it('FIGURE-10.4 d: after dispose it does nothing', () => {
    const h = createIdleHarness();
    h.view.dispose();
    expect(() => h.view.setCovered(0.2)).not.toThrow();
    expect(h.sched.pendingCount).toBe(0);
  });
});

describe('FIGURE-12.2: pixel ratio change without resize', () => {
  it('FIGURE-12.2 a: at creation the buffer is the size times the ratio and one list listens', () => {
    const h = createHarness();
    expect(h.stub.last('setPixelRatio')?.args).toEqual([1]);
    expect(h.stub.last('setSize')?.args).toEqual([800, 600, false]);
    expect(h.fake.raw.width).toBe(800);
    expect(h.fake.raw.height).toBe(600);
    expect(h.env.lists.map((l) => l.query)).toEqual(['(resolution: 1dppx)']);
    expect(h.env.lists[0].listeners.size).toBe(1);
  });

  it('FIGURE-12.2 b: a ratio change resizes the buffer and draws one frame', () => {
    const h = createIdleHarness();
    const renders = h.stub.renders();
    h.env.ratio = 2;
    h.env.fireRatioChange();
    const calls = h.stub.calls.map((c) => c.name);
    const ratioAt = calls.lastIndexOf('setPixelRatio');
    expect(h.stub.calls[ratioAt].args).toEqual([2]);
    const sizeAt = calls.lastIndexOf('setSize');
    expect(sizeAt).toBeGreaterThan(ratioAt);
    expect(h.stub.calls[sizeAt].args).toEqual([800, 600, false]);
    expect(h.fake.raw.width).toBe(1600);
    expect(h.fake.raw.height).toBe(1200);
    expect(h.fake.raw.style).toEqual({});
    expect(h.sched.pendingCount).toBe(1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
  });

  it('FIGURE-12.2 c: the media query follows the ratio and the old list is released', () => {
    const h = createIdleHarness();
    const old = h.env.lists[0];
    h.env.ratio = 2;
    h.env.fireRatioChange();
    expect(h.env.lists.map((l) => l.query)).toEqual(['(resolution: 1dppx)', '(resolution: 2dppx)']);
    expect(old.listeners.size).toBe(0);
    expect(h.env.lists[1].listeners.size).toBe(1);
  });

  it('FIGURE-12.2 d: the buffer is floored and the query names the ratio', () => {
    const h = createIdleHarness();
    h.env.ratio = 1.25;
    h.env.fireRatioChange();
    expect(h.fake.raw.width).toBe(1000);
    expect(h.fake.raw.height).toBe(750);
    expect(h.env.lists.at(-1)?.query).toBe('(resolution: 1.25dppx)');
    h.env.ratio = 1.5;
    h.env.fireRatioChange();
    expect(h.env.lists.at(-1)?.query).toBe('(resolution: 1.5dppx)');
  });

  it('FIGURE-12.2 e: one list listens at a time and it matches the current ratio', () => {
    const h = createIdleHarness();
    for (const ratio of [2, 1.5]) {
      h.env.ratio = ratio;
      h.env.fireRatioChange();
      const active = h.env.activeLists();
      expect(active.length).toBe(1);
      expect(active[0].query).toBe(`(resolution: ${ratio}dppx)`);
      expect(active[0].listeners.size).toBe(1);
    }
    expect(h.env.lists.length).toBe(3);
  });

  it('FIGURE-12.2 f: a resize without a ratio change resizes the buffer and the camera', () => {
    const h = createIdleHarness();
    const renders = h.stub.renders();
    h.env.size = { width: 1024, height: 768 };
    h.env.observers[0].fire();
    expect(h.stub.last('setSize')?.args).toEqual([1024, 768, false]);
    expect(h.fake.raw.width).toBe(1024);
    expect(h.fake.raw.height).toBe(768);
    const { camera } = h.view;
    expect(Math.abs(camera.aspect - 1024 / 768)).toBeLessThan(1e-9);
    const e = camera.projectionMatrix.elements;
    expect(Math.abs(e[5] / e[0] - 1024 / 768)).toBeLessThan(1e-9);
    expect(h.sched.pendingCount).toBe(1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
  });

  it('FIGURE-12.2 g: the smallest size is accepted', () => {
    const h = createIdleHarness();
    h.env.size = { width: 1, height: 1 };
    expect(() => h.env.observers[0].fire()).not.toThrow();
    expect(h.stub.last('setSize')?.args).toEqual([1, 1, false]);
    expect(h.view.camera.aspect).toBe(1);
  });

  it('FIGURE-12.2 h: after dispose, the old listeners and the observer do nothing', () => {
    const h = createIdleHarness();
    const listeners = h.env.lists.flatMap((l) => [...l.listeners]);
    expect(listeners.length).toBe(1);
    const observer = h.env.observers[0];
    h.view.dispose();
    const calls = h.stub.calls.length;
    const requests = h.sched.requestCount;
    h.env.ratio = 3;
    h.env.size = { width: 500, height: 400 };
    for (const l of listeners) l();
    observer.fire();
    h.sched.runFor(100);
    expect(h.stub.calls.length).toBe(calls);
    expect(h.sched.requestCount).toBe(requests);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-15.1
// ---------------------------------------------------------------------------

describe('FIGURE-15.1: idle draws nothing', () => {
  it('FIGURE-15.1 a: the first frame is requested at creation and drawn on the first tick', () => {
    const h = createHarness();
    expect(h.sched.pendingCount).toBe(1);
    expect(h.stub.renders()).toBe(0);
    h.sched.tick();
    expect(h.stub.renders()).toBe(1);
    expect(h.frames.length).toBe(1);
    expect(h.frames[0].dtMs).toBe(0);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-15.1 b: nothing is drawn or requested in a second of idleness', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    h.sched.runFor(1000);
    vi.advanceTimersByTime(1000);
    expect(h.stub.renders()).toBe(1);
    expect(h.sched.requestCount).toBe(requests);
    expect(h.sched.pendingCount).toBe(0);
    expect(h.frames.length).toBe(1);
  });

  it('FIGURE-15.1 c: while animating, one frame is drawn per tick', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    for (let i = 0; i < 60; i += 1) h.sched.tick();
    expect(h.stub.renders()).toBe(61);
    expect(h.frames.length).toBe(61);
    expect(h.frames[1].dtMs).toBe(0);
    for (const frame of h.frames.slice(2)) {
      expect(Math.abs(frame.dtMs - 1000 / 60)).toBeLessThan(1e-9);
    }
  });

  it('FIGURE-15.1 g: an error in onFrame does not stop a running loop', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    h.sched.tick();
    const frames = h.frames.length;
    const original = h.hooks.onFrame;
    h.hooks.onFrame = () => {
      h.hooks.onFrame = original;
      throw new Error('bad frame');
    };
    expect(() => h.sched.tick()).toThrow('bad frame');
    expect(h.sched.pendingCount).toBe(1);
    const renders = h.stub.renders();
    h.sched.tick();
    expect(h.frames.length).toBe(frames + 2);
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(1);
  });

  it('FIGURE-15.1 h: an error in onFrame on two frames in a row stops the loop', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    h.sched.tick();
    h.hooks.onFrame = () => {
      throw new Error('always');
    };
    expect(() => h.sched.tick()).toThrow('always');
    expect(h.sched.pendingCount).toBe(1);
    expect(() => h.sched.tick()).toThrow('always');
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-15.1 d: stopping the animation lets the pending frame draw and nothing more', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    expect(h.sched.pendingCount).toBe(1);
    h.view.setAnimating(false);
    const renders = h.stub.renders();
    const requests = h.sched.requestCount;
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.requestCount).toBe(requests);
    h.sched.tick();
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-15.1 e: a drag that starts or ends requests no frame; changes are merged', () => {
    const h = createIdleHarness();
    h.controls.emit('start');
    h.controls.emit('end');
    expect(h.sched.pendingCount).toBe(0);
    const renders = h.stub.renders();
    h.controls.emit('change');
    h.controls.emit('change');
    h.controls.emit('change');
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-15.2
// ---------------------------------------------------------------------------

describe('FIGURE-15.2: changes draw one frame', () => {
  const actions: [string, (h: Harness) => void][] = [
    ['setPose', (h) => h.view.setPose(restTransforms())],
    ['setAzimuth', (h) => h.view.setAzimuth(45)],
    ['preset', (h) => h.view.preset('side')],
    ['requestFrame', (h) => h.view.requestFrame()],
    [
      'a resize',
      (h) => {
        h.env.size = { width: 700, height: 500 };
        h.env.observers[0].fire();
      },
    ],
    [
      'a ratio change',
      (h) => {
        h.env.ratio = 2;
        h.env.fireRatioChange();
      },
    ],
    ['a controls change', (h) => h.controls.emit('change')],
    ['setColors (FIGURE-15.2 j)', (h) => h.view.setColors(LIGHT)],
  ];

  it.each(actions)('FIGURE-15.2 a: %s draws exactly one frame', (_name, act) => {
    const h = createIdleHarness();
    const renders = h.stub.renders();
    const frames = h.frames.length;
    act(h);
    expect(h.sched.pendingCount).toBe(1);
    expect(h.stub.renders()).toBe(renders);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.frames.length).toBe(frames + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-15.2 b: several changes before the next tick request one frame', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setPose(restTransforms());
    h.view.setAzimuth(10);
    h.view.preset('rear');
    h.env.size = { width: 640, height: 480 };
    h.env.observers[0].fire();
    h.view.requestFrame();
    expect(h.sched.requestCount).toBe(requests + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
  });

  it('FIGURE-15.2 c: a preset to the current azimuth still requests and draws one frame', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    expect(h.view.getAzimuth()).toBe(0);
    h.view.preset('front');
    expect(h.sched.requestCount).toBe(requests + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
  });

  it('FIGURE-15.2 d: changes made inside onFrame are drawn in that frame and request no more', () => {
    const h = createIdleHarness();
    h.hooks.onFrame = () => {
      h.view.setPose(restTransforms());
      h.view.setAzimuth(30);
    };
    const renders = h.stub.renders();
    h.view.requestFrame();
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
    expect(Math.abs(h.view.getAzimuth() - 30)).toBeLessThan(1e-9);
  });

  it('FIGURE-15.2 e: the first frame after idleness has dtMs 0', () => {
    const h = createIdleHarness();
    h.sched.runFor(1000);
    h.view.setPose(restTransforms());
    h.sched.tick();
    expect(h.frames.length).toBe(2);
    expect(h.frames[1].dtMs).toBe(0);
  });

  it('FIGURE-15.2 i: a long gap between frames, as in a hidden tab, gives dtMs at most 250, and steps up to 250 pass unchanged', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    h.sched.tick();
    h.sched.tick();
    h.sched.tick(10_000);
    h.sched.tick(125);
    h.sched.tick(250);
    const steps = h.frames.slice(2).map((frame) => frame.dtMs);
    expect(Math.abs(steps[0] - 1000 / 60)).toBeLessThan(1e-9);
    expect(steps[1]).toBe(250);
    expect(steps[2]).toBe(125);
    expect(steps[3]).toBe(250);
  });

  it('FIGURE-15.2 k: colour changes merge with other changes into one frame', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setColors(DARK);
    h.view.setColors(LIGHT);
    h.view.setAzimuth(10);
    expect(h.sched.requestCount).toBe(requests + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-15.2 k: setting the colours already set still requests and draws one frame', () => {
    const h = createIdleHarness({ colors: LIGHT });
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setColors(LIGHT);
    expect(h.sched.requestCount).toBe(requests + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-15.2 l: setColors inside onFrame is drawn in that frame and requests no more', () => {
    const h = createIdleHarness({ colors: LIGHT });
    h.hooks.onFrame = () => h.view.setColors(DARK);
    const renders = h.stub.renders();
    h.view.requestFrame();
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
    expect(h.stub.calls.at(-1)?.name).toBe('render');
    expect(h.stub.last('setClearColor')?.args).toEqual([DARK.background, 1]);
  });

  it('FIGURE-15.2 m: while animating, setColors adds no frame and no request', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    h.sched.tick();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setColors(DARK);
    expect(h.sched.requestCount).toBe(requests);
    expect(h.sched.pendingCount).toBe(1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 2);
    expect(h.sched.requestCount).toBe(requests + 2);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-15.3
// ---------------------------------------------------------------------------

describe('FIGURE-15.3: dispose releases resources', () => {
  /** A busy view, with its geometries and materials listening for `dispose`. */
  function createBusyHarness() {
    const h = createHarness();
    h.view.setAnimating(true);
    h.sched.tick();
    h.sched.tick();
    expect(h.sched.pendingCount).toBe(1);
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    for (const o of allObjects(h.view.scene)) {
      const geometry = (o as Mesh).geometry as BufferGeometry | undefined;
      if (geometry) geometries.add(geometry);
      for (const m of materialsOf(o)) materials.add(m);
    }
    const disposed = new Set<unknown>();
    for (const g of geometries) g.addEventListener('dispose', () => disposed.add(g));
    for (const m of materials) m.addEventListener('dispose', () => disposed.add(m));
    return { h, geometries, materials, disposed };
  }

  const snapshot = (h: Harness) => ({
    calls: h.stub.calls.length,
    requests: h.sched.requestCount,
    cancels: h.sched.cancelCount,
    controls: h.controls.disposeCount,
    disconnects: h.env.observers.map((o) => o.disconnectCount),
  });

  it('FIGURE-15.3 a: dispose cancels the pending frame and later calls do nothing', () => {
    const { h } = createBusyHarness();
    h.view.dispose();
    expect(h.sched.pendingCount).toBe(0);
    expect(h.sched.cancelCount).toBeGreaterThanOrEqual(1);
    const renders = h.stub.renders();
    const requests = h.sched.requestCount;
    h.sched.runFor(500);
    h.view.setPose(restTransforms());
    h.view.setAzimuth(20);
    h.view.preset('rear');
    h.view.requestFrame();
    h.view.setAnimating(true);
    h.sched.runFor(500);
    expect(h.sched.requestCount).toBe(requests);
    expect(h.sched.pendingCount).toBe(0);
    expect(h.stub.renders()).toBe(renders);
  });

  it('FIGURE-15.3 b: every geometry and material receives a dispose event', () => {
    const { h, geometries, materials, disposed } = createBusyHarness();
    expect(geometries.size).toBeGreaterThanOrEqual(10);
    expect(materials.size).toBeGreaterThanOrEqual(3);
    expect(disposed.size).toBe(0);
    h.view.dispose();
    for (const g of geometries) expect(disposed.has(g)).toBe(true);
    for (const m of materials) expect(disposed.has(m)).toBe(true);
  });

  it('FIGURE-15.3 c: the controls and the renderer are disposed and the context is released', () => {
    const { h } = createBusyHarness();
    h.view.dispose();
    expect(h.controls.disposeCount).toBe(1);
    expect(h.stub.count('dispose')).toBe(1);
    expect(h.stub.count('forceContextLoss')).toBe(1);
  });

  it('FIGURE-15.3 d: every listener is removed and the observer is disconnected', () => {
    const { h } = createBusyHarness();
    expect(h.fake.activeCount()).toBeGreaterThan(0);
    expect(h.controls.activeCount()).toBeGreaterThan(0);
    expect(h.env.activeLists().length).toBe(1);
    h.view.dispose();
    expect(h.fake.activeCount()).toBe(0);
    expect(h.controls.activeCount()).toBe(0);
    expect(h.env.activeLists().length).toBe(0);
    expect(h.env.observers.length).toBe(1);
    expect(h.env.observers[0].disconnectCount).toBe(1);
  });

  it('FIGURE-15.3 e: a second dispose changes nothing', () => {
    const { h } = createBusyHarness();
    h.view.dispose();
    const after = snapshot(h);
    expect(() => h.view.dispose()).not.toThrow();
    expect(snapshot(h)).toEqual(after);
  });

  it('FIGURE-15.3 f: dispose inside onFrame draws nothing in that frame', () => {
    const h = createIdleHarness();
    h.hooks.onFrame = () => h.view.dispose();
    const renders = h.stub.renders();
    h.view.requestFrame();
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders);
    expect(h.sched.pendingCount).toBe(0);
    h.sched.runFor(200);
    expect(h.stub.renders()).toBe(renders);
  });

  it('FIGURE-15.3 g: a renderer that cannot be created leaves nothing behind', () => {
    const fake = createFakeCanvas();
    const sched = createManualScheduler();
    const env = createStubEnvironment();
    const error = new Error('no webgl');
    let controlsMade = 0;
    const geometryDispose = vi.spyOn(BufferGeometry.prototype, 'dispose');
    expect(() =>
      createView(fake.canvas, {
        createRenderer: () => {
          throw error;
        },
        scheduler: sched.scheduler,
        createControls: () => {
          controlsMade += 1;
          throw new Error('controls must not be created');
        },
        environment: env.api,
      }),
    ).toThrow(error);
    expect(controlsMade).toBe(0);
    expect(fake.activeCount()).toBe(0);
    expect(env.observers.every((o) => o.disconnectCount >= 1) || env.observers.length === 0).toBe(
      true,
    );
    expect(env.activeLists().length).toBe(0);
    expect(sched.pendingCount).toBe(0);
    expect(geometryDispose).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// FIGURE-17.1
// ---------------------------------------------------------------------------

describe('FIGURE-17.1: a screen opens in the follow-me view', () => {
  it('FIGURE-17.1 a: a view created mirrored is mirrored before its first tick, at azimuth 0, with one request and one render', () => {
    const h = createHarness({ mirrored: true });
    const figure = figureRoot(h.view.scene);
    expect(figure.scale.x).toBe(-1);
    expect(figure.scale.y).toBe(1);
    expect(figure.scale.z).toBe(1);
    expect(h.view.getAzimuth()).toBe(0);
    expect(h.sched.requestCount).toBe(1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(1);
    expect(h.sched.requestCount).toBe(1);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-17.1 b: when mirrored, the figure left hand is on the user left and the right hand on the right', () => {
    const h = createHarness({ mirrored: true });
    h.sched.tick();
    expect(screenX(h, 'leftPalm')).toBeLessThan(0);
    expect(screenX(h, 'rightPalm')).toBeGreaterThan(0);
  });

  it('FIGURE-17.1 c: without the mirrored option the figure is plain, its left hand on the right', () => {
    const h = createHarness();
    h.sched.tick();
    expect(figureRoot(h.view.scene).scale.x).toBe(1);
    expect(screenX(h, 'leftPalm')).toBeGreaterThan(0);
    expect(screenX(h, 'rightPalm')).toBeLessThan(0);
  });

  it('FIGURE-17.1 d: a pose and colours set later keep the mirroring and the hand sides', () => {
    const h = createHarness({ mirrored: true });
    h.sched.tick();
    h.view.setPose(pose6s());
    h.view.setColors(DARK);
    h.sched.tick();
    expect(figureRoot(h.view.scene).scale.x).toBe(-1);
    expect(screenX(h, 'leftPalm')).toBeLessThan(0);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-17.2
// ---------------------------------------------------------------------------

describe('FIGURE-17.2: mirror on and off', () => {
  /** An idle view with a pose at 6 s set and drawn, at azimuth 120. */
  function frozenPoseHarness() {
    const h = createIdleHarness();
    h.view.setAzimuth(120);
    h.sched.tick();
    const transforms = deepFreeze(pose6s());
    const clone = structuredClone(transforms);
    h.view.setPose(transforms);
    h.sched.tick();
    return { h, transforms, clone };
  }

  const descendantsOf = (root: Object3D): Object3D[] => {
    const objects: Object3D[] = [];
    root.traverse((o) => {
      if (o !== root) objects.push(o);
    });
    return objects;
  };

  it('FIGURE-17.2 a: setMirrored on then off, each followed by a tick, requests and draws one frame each', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();

    h.view.setMirrored(true);
    expect(h.sched.requestCount).toBe(requests + 1);
    expect(figureRoot(h.view.scene).scale.x).toBe(-1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);

    h.view.setMirrored(false);
    expect(h.sched.requestCount).toBe(requests + 2);
    expect(figureRoot(h.view.scene).scale.x).toBe(1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 2);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-17.2 b: setMirrored(false) on an unmirrored view requests and draws one frame', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setMirrored(false);
    expect(h.sched.requestCount).toBe(requests + 1);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(figureRoot(h.view.scene).scale.x).toBe(1);
  });

  it('FIGURE-17.2 c: several mirror changes and other changes before a tick draw one frame', () => {
    const h = createIdleHarness();
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setMirrored(true);
    h.view.setMirrored(false);
    h.view.setMirrored(true);
    h.view.setAzimuth(10);
    h.view.setColors(DARK);
    h.sched.tick();
    expect(h.sched.requestCount).toBe(requests + 1);
    expect(h.stub.renders()).toBe(renders + 1);
    expect(figureRoot(h.view.scene).scale.x).toBe(-1);
  });

  it('FIGURE-17.2 d: setMirrored called inside onFrame is drawn in that frame and requests no more', () => {
    const h = createIdleHarness();
    h.hooks.onFrame = () => {
      h.view.setMirrored(true);
    };
    const renders = h.stub.renders();
    const drawnScales: number[] = [];
    const renderer = h.stub.renderer;
    const originalRender = renderer.render;
    renderer.render = (scene, camera) => {
      drawnScales.push(figureRoot(h.view.scene).scale.x);
      originalRender(scene, camera);
    };
    h.view.requestFrame();
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
    expect(drawnScales).toEqual([-1]);
  });

  it('FIGURE-17.2 e: while animating, setMirrored adds no request, and each tick draws one frame', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setMirrored(true);
    expect(h.sched.requestCount).toBe(requests);
    h.sched.tick();
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 2);
    expect(figureRoot(h.view.scene).scale.x).toBe(-1);
  });

  it('FIGURE-17.2 f: after dispose, setMirrored does nothing and does not throw', () => {
    const h = createIdleHarness();
    h.view.dispose();
    const requests = h.sched.requestCount;
    const calls = h.stub.calls.length;
    expect(() => h.view.setMirrored(true)).not.toThrow();
    expect(h.sched.requestCount).toBe(requests);
    expect(h.stub.calls.length).toBe(calls);
    expect(figureRoot(h.view.scene).scale.x).toBe(1);
  });

  it('FIGURE-17.2 g: mirroring leaves the pose object, the local transforms and the figure data alone', () => {
    const { h, transforms, clone } = frozenPoseHarness();
    h.view.scene.updateMatrixWorld(true);
    const figure = figureRoot(h.view.scene);
    const before = descendantsOf(figure).map((o) => ({
      object: o,
      position: o.position.clone(),
      quaternion: o.quaternion.clone(),
      matrixWorld: o.matrixWorld.clone(),
    }));
    expect(() => h.view.setMirrored(true)).not.toThrow();
    expect(transforms).toEqual(clone);
    h.view.scene.updateMatrixWorld(true);
    const reflect = new Matrix4().makeScale(-1, 1, 1);
    expect(before.length).toBeGreaterThan(30);
    for (const b of before) {
      expect(b.object.position).toEqual(b.position);
      expect(b.object.quaternion.toArray()).toEqual(b.quaternion.toArray());
      const expected = reflect.clone().multiply(b.matrixWorld);
      for (let i = 0; i < 16; i += 1) {
        expect(
          Math.abs(b.object.matrixWorld.elements[i] - expected.elements[i]),
          b.object.name,
        ).toBeLessThan(1e-12);
      }
    }
  });

  it('FIGURE-17.2 h: mirroring leaves the azimuth, the camera and the azimuth callback alone', () => {
    const { h } = frozenPoseHarness();
    const { camera } = h.view;
    const position = camera.position.clone();
    const quaternion = camera.quaternion.toArray();
    const projection = [...camera.projectionMatrix.elements];
    const azimuths = h.azimuths.length;
    h.view.setMirrored(true);
    expect(Math.abs(h.view.getAzimuth() - 120)).toBeLessThan(1e-9);
    expect(h.azimuths.length).toBe(azimuths);
    expect(camera.position).toEqual(position);
    expect(camera.quaternion.toArray()).toEqual(quaternion);
    expect(camera.projectionMatrix.elements).toEqual(projection);
  });

  it('FIGURE-17.2 i: mirroring leaves the grid, the ground and the lights where they are, and the scene unmirrored', () => {
    const h = createIdleHarness();
    const { scene } = h.view;
    const lightsOf = () =>
      allObjects(scene).filter((o) => (o as { isLight?: boolean }).isLight === true);
    const watched = () => [
      scene.getObjectByName('grid'),
      scene.getObjectByName('ground'),
      ...lightsOf(),
    ];
    const snapshot = () => {
      scene.updateMatrixWorld(true);
      return watched().map((o) => ({
        matrixWorld: o?.matrixWorld.clone(),
        position: o?.position.clone(),
      }));
    };
    const before = snapshot();
    expect(before.length).toBeGreaterThanOrEqual(4);
    h.view.setMirrored(true);
    expect(snapshot()).toEqual(before);
    expect(scene.scale.x).toBe(1);
  });

  it('FIGURE-17.2 j: from azimuth 0, the left hand is on the user left when mirrored and on the right when not', () => {
    const h = createHarness();
    h.view.setMirrored(true);
    expect(screenX(h, 'leftPalm')).toBeLessThan(0);
    h.view.setMirrored(false);
    expect(screenX(h, 'leftPalm')).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-17.3
// ---------------------------------------------------------------------------

describe('FIGURE-17.3: from behind and back', () => {
  it('FIGURE-17.3 a: from behind, unmirrored, the left hand is on the user left', () => {
    const h = createHarness({ azimuth: 180 });
    h.sched.tick();
    expect(screenX(h, 'leftPalm')).toBeLessThan(0);
    expect(screenX(h, 'rightPalm')).toBeGreaterThan(0);
  });

  it('FIGURE-17.3 b: turning to the front and mirroring in one frame draws the mirrored figure once', () => {
    const h = createHarness({ azimuth: 180 });
    h.sched.tick();
    const renders = h.stub.renders();
    h.view.setAzimuth(0);
    h.view.setMirrored(true);
    h.sched.tick();
    expect(h.stub.renders()).toBe(renders + 1);
    expect(h.sched.pendingCount).toBe(0);
    expect(screenX(h, 'leftPalm')).toBeLessThan(0);
    expect(figureRoot(h.view.scene).scale.x).toBe(-1);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-20: the cases of docs/changes/53-follow-camera/test-design.md
// ---------------------------------------------------------------------------

/** The camera's offset from its target: 4.6 m away at 80 degrees from straight up. */
const CAMERA_R = 4.6 * Math.sin((80 * Math.PI) / 180);
const CAMERA_H = 4.6 * Math.cos((80 * Math.PI) / 180);
const TARGET_HEIGHT = 1.025;

type Rotations = Pose<StickPlusJointName>['rotations'];

const at = (x: number, z: number, rotations: Rotations = {}, y = 0) =>
  forwardKinematics(STICK_PLUS_SKELETON, { root: { x, y, z }, rotations });

const T_POSE: Rotations = {
  leftShoulder: { x: 0, y: 0, z: 90 },
  rightShoulder: { x: 0, y: 0, z: -90 },
};
const ARMS_FORWARD: Rotations = {
  leftShoulder: { x: -90, y: 0, z: 0 },
  rightShoulder: { x: -90, y: 0, z: 0 },
};

const AZIMUTHS = [0, 90, 180, 235];
/** Azimuths 0, 90, 180 and 235, each unmirrored and mirrored. */
const VIEWS = AZIMUTHS.flatMap((azimuth) =>
  [false, true].map((mirrored) => ({ azimuth, mirrored })),
);
/** The canvas at the viewports 390 x 844 and 1440 x 900. */
const SIZES = { narrow: { width: 390, height: 599 }, wide: { width: 1440, height: 736 } };

function resize(h: Harness, size: { width: number; height: number }): void {
  h.env.size = { ...size };
  h.env.observers[0].fire();
}

/** Largest difference per component between a point and where it should be; -0 equals 0. */
function miss(actual: Vec3, x: number, y: number, z: number): number {
  return Math.max(Math.abs(actual.x - x), Math.abs(actual.y - y), Math.abs(actual.z - z));
}

const cameraOffset = (h: Harness): Vector3 => h.view.camera.position.clone().sub(h.controls.target);

/** How far the camera is from where azimuth `a` puts it, seen from the target. */
function offsetMiss(h: Harness, a: number): number {
  const rad = (a * Math.PI) / 180;
  return miss(cameraOffset(h), CAMERA_R * Math.sin(rad), CAMERA_H, CAMERA_R * Math.cos(rad));
}

function expectTarget(h: Harness, x: number, z: number, tolerance = 1e-9): void {
  const { target } = h.controls;
  expect(miss(target, x, TARGET_HEIGHT, z), `target ${target.x} ${target.z}`).toBeLessThan(
    tolerance,
  );
}

function sceneObject(h: Harness, name: string): Object3D {
  const object = h.view.scene.getObjectByName(name);
  if (object === undefined) throw new Error(`the scene has no ${name}`);
  return object;
}
const groundOf = (h: Harness) =>
  sceneObject(h, 'ground') as Mesh & {
    geometry: { parameters: { width: number; height: number } };
  };
const gridOf = (h: Harness) => sceneObject(h, 'grid') as LineSegments;

function fogOf(h: Harness): Fog {
  const { fog } = h.view.scene;
  if (!(fog instanceof Fog)) throw new Error('the scene has no linear fog');
  return fog;
}

function updateMatrices(h: Harness): void {
  h.view.scene.updateMatrixWorld(true);
  h.view.camera.updateMatrixWorld(true);
}

/** The figure's meshes with a corner of their bounding box outside the camera's view. */
function outOfView(h: Harness): string[] {
  updateMatrices(h);
  const problems: string[] = [];
  for (const mesh of figureMeshes(h.view.scene)) {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (box === null) throw new Error(`${mesh.name} has no bounding box`);
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const p = new Vector3(x, y, z).applyMatrix4(mesh.matrixWorld).project(h.view.camera);
          if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1) {
            problems.push(`${mesh.name} at ${p.x.toFixed(3)} ${p.y.toFixed(3)} ${p.z.toFixed(3)}`);
          }
        }
      }
    }
  }
  return problems;
}

function expectInView(h: Harness, label = ''): void {
  expect(figureMeshes(h.view.scene).length).toBeGreaterThan(30);
  expect(outOfView(h), label).toEqual([]);
}

/** How deep a point lies, along the direction the camera looks: what linear fog measures. */
const depthOf = (h: Harness, p: Vector3): number =>
  -p.clone().applyMatrix4(h.view.camera.matrixWorldInverse).z;

/** Runs `record` at each render from now on. */
function onRender(h: Harness, record: () => void): void {
  const { renderer } = h.stub;
  const original = renderer.render;
  renderer.render = (scene, camera) => {
    record();
    original(scene, camera);
  };
}

/** An idle view with the figure 2.5 m from its start: the target is at (2.25, 0). */
function awayHarness(options: { colors?: ViewColors } = {}): Harness {
  const h = createIdleHarness(options);
  h.view.setPose(at(2.5, 0));
  h.sched.tick();
  return h;
}

describe('FIGURE-20.1: the camera goes along', () => {
  /** A pelvis 2.5 m from the start, and the target that follows it. */
  const rows = [
    { pelvis: [2.5, 0], target: [2.25, 0] },
    { pelvis: [-2.5, 0], target: [-2.25, 0] },
    { pelvis: [0, 2.5], target: [0, 2.25] },
    { pelvis: [0, -2.5], target: [0, -2.25] },
    { pelvis: [1.5, 2.0], target: [1.35, 1.8] },
  ];

  it('FIGURE-20.1 a: the target goes to 0.25 m from a pelvis that walked on, at its own height', () => {
    for (const { pelvis, target } of rows) {
      const h = createHarness();
      h.view.setPose(at(pelvis[0], pelvis[1]));
      expectTarget(h, target[0], target[1]);
    }
  });

  it('FIGURE-20.1 b: in every view the camera goes along at the same angle, and Mirror mirrors the target', () => {
    for (const { pelvis, target } of rows) {
      for (const { azimuth, mirrored } of VIEWS) {
        const label = `pelvis ${pelvis}, azimuth ${azimuth}, mirrored ${mirrored}`;
        const h = createHarness();
        h.view.setAzimuth(azimuth);
        h.view.setMirrored(mirrored);
        const quaternion = h.view.camera.quaternion.clone();
        const calls = h.azimuths.length;

        h.view.setPose(at(pelvis[0], pelvis[1]));

        const m = mirrored ? -1 : 1;
        expect(
          miss(h.controls.target, m * target[0], TARGET_HEIGHT, target[1]),
          label,
        ).toBeLessThan(1e-9);
        expect(offsetMiss(h, azimuth), label).toBeLessThan(1e-9);
        expect(Math.abs(h.view.getAzimuth() - azimuth), label).toBeLessThan(1e-9);
        expect(h.azimuths.length, label).toBe(calls);
        expect(h.view.camera.quaternion.angleTo(quaternion), label).toBeLessThan(1e-7);
      }
    }
  });

  it('FIGURE-20.1 c: up to 0.25 m the target stays; beyond it, it moves by the rest', () => {
    for (const [x, z] of [
      [0.2, 0],
      [0.25, 0],
      [0, -0.25],
    ]) {
      const h = createHarness();
      h.view.setPose(at(x, z));
      expectTarget(h, 0, 0);
    }
    const h = createHarness();
    h.view.setPose(at(0.35, 0));
    expectTarget(h, 0.1, 0);
  });

  it('FIGURE-20.1 d: the height of the pelvis moves neither the target nor the camera', () => {
    const h = createHarness();
    for (const transforms of [at(0, 0, {}, -0.3), at(2.5, 0, {}, 0.3)]) {
      h.view.setPose(transforms);
      expect(Math.abs(h.controls.target.y - TARGET_HEIGHT)).toBeLessThan(1e-9);
      expect(Math.abs(h.view.camera.position.y - (TARGET_HEIGHT + CAMERA_H))).toBeLessThan(1e-9);
    }
  });

  it('FIGURE-20.1 e: on the way back the target waits until the pelvis is 0.25 m past it', () => {
    const h = createHarness();
    const steps = [
      [2.5, 2.25],
      [2.1, 2.25],
      [2.0, 2.25],
      [1.0, 1.25],
      [0, 0.25],
    ];
    for (const [pelvis, target] of steps) {
      h.view.setPose(at(pelvis, 0));
      expectTarget(h, target, 0);
    }
  });

  it('FIGURE-20.1 f: a scrub there and back in one step follows the same rule', () => {
    const h = createHarness();
    const steps = [
      [2.5, 2.25],
      [0, 0.25],
      [0, 0.25],
      [2.5, 2.25],
    ];
    for (const [pelvis, target] of steps) {
      h.view.setPose(at(pelvis, 0));
      expectTarget(h, target, 0);
    }
  });

  it('FIGURE-20.1 g: the target moves straight towards the pelvis, not per axis', () => {
    const h = createHarness();
    h.view.setPose(at(2.5, 0));
    h.view.setPose(at(2.5, 2.5));
    expectTarget(h, 2.475124, 2.251241, 1e-6);
  });

  it('FIGURE-20.1 h: on a walk in 1 mm steps the pelvis stays within 0.25 m and the target never outruns it', () => {
    const corners = [
      [0, 0],
      [2.5, 0],
      [2.5, 2.5],
      [-2.5, -2.5],
      [0, 0],
    ];
    for (const { azimuth, mirrored } of [
      { azimuth: 0, mirrored: false },
      { azimuth: 235, mirrored: true },
    ]) {
      const h = createHarness({ azimuth, mirrored });
      const m = mirrored ? -1 : 1;
      const offset = cameraOffset(h);
      const calls = h.azimuths.length;
      let samples = 0;
      let distance = 0;
      let excess = 0;
      let offsetChange = 0;
      let pelvis = { x: 0, z: 0 };
      let target = h.controls.target.clone();
      for (let leg = 1; leg < corners.length; leg += 1) {
        const [x0, z0] = corners[leg - 1];
        const [x1, z1] = corners[leg];
        const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.001);
        for (let i = 1; i <= n; i += 1) {
          const next = { x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n };
          h.view.setPose(at(next.x, next.z));
          const now = h.controls.target;
          samples += 1;
          distance = Math.max(distance, Math.hypot(m * next.x - now.x, next.z - now.z));
          excess = Math.max(
            excess,
            Math.hypot(now.x - target.x, now.z - target.z) -
              Math.hypot(next.x - pelvis.x, next.z - pelvis.z),
          );
          offsetChange = Math.max(offsetChange, cameraOffset(h).distanceTo(offset));
          pelvis = next;
          target = now.clone();
        }
      }
      expect(samples).toBeGreaterThan(15_000);
      expect(distance).toBeLessThanOrEqual(0.25 + 1e-9);
      // The walk does reach the lead, so the bound above is not empty.
      expect(distance).toBeGreaterThan(0.249);
      expect(excess).toBeLessThanOrEqual(1e-9);
      expect(offsetChange).toBeLessThan(1e-9);
      expect(h.azimuths.length).toBe(calls);
    }
  });
});

describe('FIGURE-20.2: in its place', () => {
  /** Sets each transform on a mirrored view; returns how far anything moved from its start. */
  function watch(h: Harness) {
    const position = h.view.camera.position.clone();
    const { fov } = h.view.camera;
    const moved = { target: 0, camera: 0, fov: 0, ground: 0 };
    return {
      moved,
      set(transforms: WorldTransforms<StickPlusJointName>): void {
        h.view.setPose(transforms);
        moved.target = Math.max(moved.target, miss(h.controls.target, 0, TARGET_HEIGHT, 0));
        moved.camera = Math.max(moved.camera, h.view.camera.position.distanceTo(position));
        moved.fov = Math.max(moved.fov, Math.abs(h.view.camera.fov - fov));
        moved.ground = Math.max(
          moved.ground,
          miss(groundOf(h).position, 0, 0, 0),
          miss(gridOf(h).position, 0, 0, 0),
        );
      },
    };
  }

  function expectUnmoved(moved: ReturnType<typeof watch>['moved']): void {
    expect(moved.target).toBeLessThan(1e-9);
    expect(moved.camera).toBeLessThan(1e-9);
    expect(moved.fov).toBeLessThan(1e-9);
    expect(moved.ground).toBeLessThan(1e-9);
  }

  it('FIGURE-20.2 a: Wuji to Qi Shi moves neither the camera nor the ground', () => {
    const h = createHarness({ mirrored: true });
    const watched = watch(h);
    for (let step = 0; step <= 16 * 60; step += 1) {
      watched.set(
        forwardKinematics(
          STICK_PLUS_SKELETON,
          evaluate(WUJI_QISHI, STICK_PLUS_SKELETON, step / 60),
        ),
      );
    }
    expectUnmoved(watched.moved);
  });

  it('FIGURE-20.2 b: lesson 1, its blends included, moves neither the camera nor the ground', () => {
    const h = createHarness({ mirrored: true });
    const watched = watch(h);
    const session = createSession(LESSON_1, STICK_PLUS_SKELETON);
    session.play();
    let furthest = 0;
    let blends = 0;
    for (let step = 0; step < 60 * 3600; step += 1) {
      session.advance(1000 / 60);
      const transforms = forwardKinematics(STICK_PLUS_SKELETON, session.getPose());
      watched.set(transforms);
      const { x, z } = transforms.pelvis.position;
      furthest = Math.max(furthest, Math.hypot(x, z));
      const { state, blending } = session.getSnapshot();
      if (blending) blends += 1;
      if (state === 'completed') break;
    }
    expect(session.getSnapshot().state).toBe('completed');
    expect(blends).toBeGreaterThan(0);
    expect(furthest).toBeGreaterThan(0.15);
    expect(furthest).toBeLessThanOrEqual(0.25);
    expectUnmoved(watched.moved);
  });
});

describe("FIGURE-20.3: the view's controls away from the start", () => {
  it('FIGURE-20.3 a: a drag turns about the followed point, and following keeps the dragged angle', () => {
    const h = awayHarness();
    const calls = h.azimuths.length;
    moveCameraToAzimuth(h, 200);
    h.controls.emit('change');
    expect(Math.abs(h.view.getAzimuth() - 200)).toBeLessThan(1e-9);
    expect(h.azimuths.length).toBe(calls + 1);
    expectTarget(h, 2.25, 0);

    h.view.setPose(at(2.6, 0));
    expect(Math.abs(h.view.getAzimuth() - 200)).toBeLessThan(1e-9);
    expectTarget(h, 2.35, 0);
    expect(offsetMiss(h, 200)).toBeLessThan(1e-9);
  });

  it('FIGURE-20.3 b: the slider and the presets give the same angle and offset as at the start', () => {
    const h = awayHarness();
    const controls: [() => void, number][] = [
      [() => h.view.setAzimuth(235), 235],
      [() => h.view.preset('front'), 0],
      [() => h.view.preset('side'), 90],
      [() => h.view.preset('rear'), 180],
    ];
    for (const [use, azimuth] of controls) {
      use();
      expect(Math.abs(h.view.getAzimuth() - azimuth)).toBeLessThan(1e-9);
      expectTarget(h, 2.25, 0);
      expect(offsetMiss(h, azimuth), `azimuth ${azimuth}`).toBeLessThan(1e-9);
    }
  });

  it('FIGURE-20.3 c: Mirror moves the camera and the ground to the mirrored figure, at the same angle', () => {
    const h = awayHarness();
    h.view.setAzimuth(120);
    h.sched.tick();
    const calls = h.azimuths.length;
    const offset = cameraOffset(h);
    for (const [mirrored, x] of [
      [true, -2.25],
      [false, 2.25],
    ] as const) {
      const requests = h.sched.requestCount;
      const renders = h.stub.renders();
      h.view.setMirrored(mirrored);
      expectTarget(h, x, 0);
      expect(cameraOffset(h).distanceTo(offset)).toBeLessThan(1e-9);
      expect(Math.abs(groundOf(h).position.x - x)).toBeLessThanOrEqual(0.25 + 1e-9);
      expect(Math.abs(gridOf(h).position.x - x)).toBeLessThanOrEqual(0.25 + 1e-9);
      h.sched.tick();
      expect(h.sched.requestCount).toBe(requests + 1);
      expect(h.stub.renders()).toBe(renders + 1);
      expect(h.sched.pendingCount).toBe(0);
    }
    expect(Math.abs(h.view.getAzimuth() - 120)).toBeLessThan(1e-9);
    expect(h.azimuths.length).toBe(calls);
  });

  it('FIGURE-20.3 d: Follow me and Rear give their angle and mirroring in one frame each', () => {
    const h = awayHarness();
    for (const [preset, mirrored, azimuth, x] of [
      ['front', true, 0, -2.25],
      ['rear', false, 180, 2.25],
    ] as const) {
      const renders = h.stub.renders();
      h.view.preset(preset);
      h.view.setMirrored(mirrored);
      h.sched.tick();
      expect(h.stub.renders()).toBe(renders + 1);
      expect(h.sched.pendingCount).toBe(0);
      expect(Math.abs(h.view.getAzimuth() - azimuth)).toBeLessThan(1e-9);
      expect(figureRoot(h.view.scene).scale.x).toBe(mirrored ? -1 : 1);
      expectTarget(h, x, 0);
      expect(offsetMiss(h, azimuth)).toBeLessThan(1e-9);
    }
  });

  /** Checks the figure in every view at both sizes, on a view that already has its pose. */
  function expectInEveryView(h: Harness, label: string): void {
    for (const [size, measured] of Object.entries(SIZES)) {
      resize(h, measured);
      expect(Math.abs(h.view.camera.aspect - measured.width / measured.height)).toBeLessThan(1e-9);
      for (const { azimuth, mirrored } of VIEWS) {
        h.view.setAzimuth(azimuth);
        h.view.setMirrored(mirrored);
        expectInView(h, `${label}, ${size}, azimuth ${azimuth}, mirrored ${mirrored}`);
      }
    }
  }

  it('FIGURE-20.3 e: a figure away from the start is in view from every side at both sizes', () => {
    const wuji = evaluate(WUJI_QISHI, STICK_PLUS_SKELETON, 10);
    const poses: [string, WorldTransforms<StickPlusJointName>][] = [
      ['(2.5, 0) arms forward', at(2.5, 0, ARMS_FORWARD)],
      ['(-2.5, 0) arms forward', at(-2.5, 0, ARMS_FORWARD)],
      ['(0, 2.5) arms forward', at(0, 2.5, ARMS_FORWARD)],
      ['(0, -2.5) arms forward', at(0, -2.5, ARMS_FORWARD)],
      ['(0, 2.5) T pose', at(0, 2.5, T_POSE)],
      ['(0, -2.5) T pose', at(0, -2.5, T_POSE)],
      ['rest pose', at(1.5, 2.0)],
      [
        'Wuji to Qi Shi at 10 s',
        forwardKinematics(STICK_PLUS_SKELETON, {
          root: { x: wuji.root.x + 1.5, y: wuji.root.y, z: wuji.root.z + 2.0 },
          rotations: wuji.rotations,
        }),
      ],
    ];
    for (const [label, transforms] of poses) {
      const h = createHarness();
      h.view.setPose(transforms);
      expectInEveryView(h, label);
    }
  });

  it('FIGURE-20.3 f: after a scrub there and back the figure is in view', () => {
    const h = createHarness();
    h.view.setPose(at(0, 2.5, ARMS_FORWARD));
    h.view.setPose(at(0, 0, ARMS_FORWARD));
    expectTarget(h, 0, 0.25);
    expectInEveryView(h, 'back at the start');
  });

  it('FIGURE-20.3 g: Mirror inside onFrame is drawn in that frame, with the camera already there', () => {
    const h = awayHarness();
    h.hooks.onFrame = () => h.view.setMirrored(true);
    const drawn: number[] = [];
    onRender(h, () => drawn.push(h.controls.target.x));
    h.view.requestFrame();
    h.sched.tick();
    expect(drawn.length).toBe(1);
    expect(Math.abs(drawn[0] + 2.25)).toBeLessThan(1e-9);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-20.3 h: after dispose, nothing moves the camera or the ground or recolours the fog', () => {
    const h = awayHarness({ colors: LIGHT });
    h.view.dispose();
    const state = () => ({
      target: h.controls.target.toArray(),
      camera: h.view.camera.position.toArray(),
      ground: groundOf(h).position.toArray(),
      grid: gridOf(h).position.toArray(),
      fog: fogOf(h).color.getHex(),
    });
    const before = state();
    const requests = h.sched.requestCount;
    expect(() => {
      h.view.setMirrored(true);
      h.view.setPose(at(0, 2.5));
      h.view.setColors(DARK);
    }).not.toThrow();
    expect(state()).toEqual(before);
    expect(h.sched.requestCount).toBe(requests);
    expect(h.sched.pendingCount).toBe(0);
  });
});

describe('FIGURE-20.4: the ground goes along', () => {
  /** A pelvis, mirrored or not, and where the ground is then centred. */
  const rows = [
    { pelvis: [2.6, 0], mirrored: false, centre: [2.5, 0] },
    { pelvis: [-2.6, 0], mirrored: false, centre: [-2.5, 0] },
    { pelvis: [0, 2.6], mirrored: false, centre: [0, 2.5] },
    { pelvis: [1.5, 2.0], mirrored: false, centre: [1.5, 2.0] },
    { pelvis: [1.1, 0], mirrored: false, centre: [1.0, 0] },
    { pelvis: [2.6, 0], mirrored: true, centre: [-2.5, 0] },
  ];

  function viewOf(row: { pelvis: number[]; mirrored: boolean }): Harness {
    const h = createHarness({ mirrored: row.mirrored });
    h.view.setPose(at(row.pelvis[0], row.pelvis[1]));
    return h;
  }

  it('FIGURE-20.4 a: the plane and the grid are centred on the grid line nearest the target', () => {
    for (const row of rows) {
      const h = viewOf(row);
      const [x, z] = row.centre;
      expect(miss(groundOf(h).position, x, 0, z), `${row.pelvis}`).toBeLessThan(1e-9);
      expect(miss(gridOf(h).position, x, 0, z), `${row.pelvis}`).toBeLessThan(1e-9);
    }
  });

  it('FIGURE-20.4 b: halfway between two lines either one will do, for both', () => {
    const h = createHarness();
    h.view.setPose(at(2.5, 0));
    const ground = groundOf(h).position;
    expect(miss(gridOf(h).position, ground.x, ground.y, ground.z)).toBeLessThan(1e-9);
    expect(Math.abs(ground.x * 2 - Math.round(ground.x * 2))).toBeLessThan(1e-9);
    expect(Math.abs(ground.x - 2.25)).toBeLessThanOrEqual(0.25 + 1e-9);
    expect(Math.abs(ground.y)).toBeLessThan(1e-9);
    expect(Math.abs(ground.z)).toBeLessThan(1e-9);
  });

  it('FIGURE-20.4 c: the lines stay on the same 0.5 m world grid and reach as far around as at the start', () => {
    /** The grid's vertices in the world, as x and z pairs. */
    const verticesOf = (h: Harness): [number, number][] => {
      updateMatrices(h);
      const grid = gridOf(h);
      const position = grid.geometry.getAttribute('position');
      return Array.from({ length: position.count }, (_, i) => {
        const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(grid.matrixWorld);
        return [p.x, p.z];
      });
    };
    const start = createHarness();
    const startVertices = verticesOf(start);
    const { width, height } = groundOf(start).geometry.parameters;
    expect(startVertices.length).toBeGreaterThan(100);

    for (const h of [start, ...rows.map(viewOf)]) {
      const centre = groundOf(h).position;
      const vertices = verticesOf(h);
      expect(vertices.length).toBe(startVertices.length);
      expect(groundOf(h).geometry.parameters.width).toBe(width);
      expect(groundOf(h).geometry.parameters.height).toBe(height);
      let offLine = 0;
      let moved = 0;
      let halfX = 0;
      let halfZ = 0;
      for (let i = 0; i < vertices.length; i += 1) {
        const [x, z] = vertices[i];
        offLine = Math.max(
          offLine,
          Math.abs(x - Math.round(x * 2) / 2),
          Math.abs(z - Math.round(z * 2) / 2),
        );
        moved = Math.max(
          moved,
          Math.abs(x - centre.x - startVertices[i][0]),
          Math.abs(z - centre.z - startVertices[i][1]),
        );
        halfX = Math.max(halfX, Math.abs(x - centre.x));
        halfZ = Math.max(halfZ, Math.abs(z - centre.z));
      }
      expect(offLine).toBeLessThan(1e-6);
      expect(moved).toBeLessThan(1e-6);
      expect(Math.abs(halfX - width / 2)).toBeLessThan(1e-6);
      expect(Math.abs(halfZ - height / 2)).toBeLessThan(1e-6);
      for (const axis of [0, 1]) {
        const values = [...new Set(vertices.map((v) => Math.round(v[axis] * 1e6) / 1e6))].sort(
          (a, b) => a - b,
        );
        const gaps = values.slice(1).map((v, i) => v - values[i]);
        expect(gaps.filter((gap) => Math.abs(gap - 0.5) > 1e-6)).toEqual([]);
      }
    }
  });

  it('FIGURE-20.4 d: the fog has the background colour and only the grid takes it', () => {
    const h = createHarness({ colors: LIGHT });
    const fog = fogOf(h);
    const range = [fog.near, fog.far];
    const check = (hex: number) => {
      expect(fogOf(h).color.getHex()).toBe(hex);
      expect([fogOf(h).near, fogOf(h).far]).toEqual(range);
      const grid = gridOf(h);
      expect(materialsOf(grid).map((m) => (m as MeshLambertMaterial).fog)).toEqual([true]);
      const others = allObjects(h.view.scene)
        .filter((o) => o !== grid)
        .flatMap((o) => materialsOf(o).map((m) => ({ name: o.name, material: m })));
      expect(others.length).toBeGreaterThan(30);
      expect(
        others.filter((o) => (o.material as MeshLambertMaterial).fog !== false).map((o) => o.name),
      ).toEqual([]);
    };
    check(0xf6f2e9);
    h.view.setColors(DARK);
    check(0x14181f);
    h.view.setColors(LIGHT);
    check(0xf6f2e9);
  });

  it('FIGURE-20.4 e: the fog starts beyond the ground around the figure', () => {
    for (const size of Object.values(SIZES)) {
      for (const x of [0, 2.6]) {
        for (const azimuth of AZIMUTHS) {
          const h = createHarness({ azimuth });
          resize(h, size);
          h.view.setPose(at(x, 0));
          updateMatrices(h);
          const rad = (azimuth * Math.PI) / 180;
          const { target } = h.controls;
          const far = new Vector3(
            target.x - 0.95 * Math.sin(rad),
            0,
            target.z - 0.95 * Math.cos(rad),
          );
          const fog = fogOf(h);
          expect(fog.near).toBeLessThan(fog.far);
          expect(fog.near).toBeGreaterThanOrEqual(depthOf(h, far));
        }
      }
    }
  });

  it('FIGURE-20.4 f: every part of the ground edge inside the picture is fully faded', () => {
    const places = [
      { pelvis: [0, 0], mirrored: false },
      ...[
        [2.6, 0],
        [1.5, 2.0],
        [2.4268, 2.4268],
      ].flatMap((pelvis) => [false, true].map((mirrored) => ({ pelvis, mirrored }))),
    ];
    for (const [name, size] of Object.entries(SIZES)) {
      for (const place of places) {
        const h = viewOf(place);
        resize(h, size);
        const { far } = fogOf(h);
        const ground = groundOf(h);
        const half = ground.geometry.parameters.width / 2;
        const steps = Math.round((2 * half) / 0.05);
        const sample = new Vector3();
        const eye = new Vector3();
        const projected = new Vector3();
        let seen = 0;
        let nearest = Number.POSITIVE_INFINITY;
        for (let azimuth = 0; azimuth < 360; azimuth += 5) {
          h.view.setAzimuth(azimuth);
          updateMatrices(h);
          const { camera } = h.view;
          for (let i = 0; i <= steps; i += 1) {
            const s = -half + (2 * half * i) / steps;
            for (const [x, z] of [
              [s, -half],
              [s, half],
              [-half, s],
              [half, s],
            ]) {
              sample.set(ground.position.x + x, 0, ground.position.z + z);
              eye.copy(sample).applyMatrix4(camera.matrixWorldInverse);
              const depth = -eye.z;
              if (depth <= 0) continue;
              projected.copy(eye).applyMatrix4(camera.projectionMatrix);
              if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) continue;
              seen += 1;
              nearest = Math.min(nearest, depth);
            }
          }
        }
        const label = `${name}, pelvis ${place.pelvis}, mirrored ${place.mirrored}`;
        expect(seen, label).toBeGreaterThan(0);
        expect(nearest, label).toBeGreaterThanOrEqual(far);
      }
    }
  });
});

describe('FIGURE-20.5: one frame', () => {
  /** An idle view after a scrub 2.5 m away and a second more; what each render saw. */
  function scrubbed() {
    const h = createIdleHarness();
    const drawn: { x: number; outOfView: string[] }[] = [];
    onRender(h, () => drawn.push({ x: h.controls.target.x, outOfView: outOfView(h) }));
    const requests = h.sched.requestCount;
    h.view.setPose(at(2.5, 0));
    h.sched.tick();
    h.sched.runFor(1000);
    return { h, drawn, requests };
  }

  it('FIGURE-20.5 a: a scrub away draws exactly one frame, with the figure in view', () => {
    const { h, drawn, requests } = scrubbed();
    expect(h.sched.requestCount).toBe(requests + 1);
    expect(drawn.length).toBe(1);
    expect(Math.abs(drawn[0].x - 2.25)).toBeLessThan(1e-9);
    expect(drawn[0].outOfView).toEqual([]);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-20.5 b: the scrub back draws exactly one more', () => {
    const { h, drawn } = scrubbed();
    h.view.setPose(at(0, 0));
    h.sched.tick();
    h.sched.runFor(1000);
    expect(drawn.length).toBe(2);
    expect(Math.abs(drawn[1].x - 0.25)).toBeLessThan(1e-9);
    expect(drawn[1].outOfView).toEqual([]);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-20.5 c: a pose set inside onFrame is followed in that frame, and no other follows', () => {
    const h = createIdleHarness();
    h.hooks.onFrame = () => h.view.setPose(at(2.5, 0));
    const drawn: number[] = [];
    onRender(h, () => drawn.push(h.controls.target.x));
    h.view.requestFrame();
    h.sched.tick();
    expect(drawn.length).toBe(1);
    expect(Math.abs(drawn[0] - 2.25)).toBeLessThan(1e-9);
    expect(h.sched.pendingCount).toBe(0);
  });

  it('FIGURE-20.5 d: while animating, following adds no frame', () => {
    const h = createIdleHarness();
    h.view.setAnimating(true);
    const requests = h.sched.requestCount;
    const renders = h.stub.renders();
    h.view.setPose(at(2.5, 0));
    expect(h.sched.requestCount).toBe(requests);
    for (let tick = 1; tick <= 3; tick += 1) {
      h.sched.tick();
      expect(h.stub.renders()).toBe(renders + tick);
    }
  });
});
