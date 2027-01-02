/**
 * The view: draws the Stick+ figure with Three.js on a canvas (decisions 6 to
 * 10 of `docs/changes/5-stick-plus-figure/design.md`). The contract is in
 * `types.ts`: `createView`, `View` and `ViewOptions`.
 *
 * - Scene: the figure's meshes (`figure.ts`), a hemisphere light and a key
 *   light that turns with the camera, and a ground grid on an unlit plane in
 *   the background colour. Tone mapping is off, so the flat colours are exact.
 * - Colours: given as `ViewColors` and changed by `setColors` (decision 5 of
 *   `docs/changes/17-app-shell/design.md`); the view reads no CSS.
 * - Mirroring: `setMirrored` reflects the figure's root left to right, and
 *   the point the camera looks at with it, and keeps the camera's angle and
 *   the lights (decisions 1 and 2 of `docs/changes/18-follow-me-view/design.md`;
 *   FIGURE-17).
 * - Camera: a perspective camera on a horizontal circle around the figure,
 *   a little above the point it looks at, framing the figure with its arms
 *   raised at any aspect ratio. The controls hold its polar angle fixed, so a
 *   drag only orbits horizontally (FIGURE-10).
 * - Following: when the figure walks on, the camera and the ground go along
 *   with it, and the grid fades out before the ground's edge (decisions 1 to 6
 *   of `docs/changes/53-follow-camera/design.md`; FIGURE-20).
 * - Frames are drawn on demand (FIGURE-15): a change requests one frame; the
 *   loop runs only while animating.
 * - Size and pixel ratio: a resize observer and a `matchMedia` resolution
 *   query keep the drawing buffer at the canvas's CSS size times the device
 *   pixel ratio (FIGURE-12).
 *
 * Browser globals are used only in the defaults below, and only when the
 * matching option is not given, so the unit tests run in Node.
 */

import {
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DEFAULT_VIEW_COLORS } from './colors';
import { createFigure } from './figure';
import {
  CAMERA_PRESETS,
  type ControlsLike,
  type CreateViewFn,
  type FrameScheduler,
  type MediaQueryListLike,
  type RendererLike,
  type ResizeObserverLike,
  type ViewColors,
  type ViewEnvironment,
} from './types';

// ---------------------------------------------------------------------------
// Camera and framing (decision 8)
// ---------------------------------------------------------------------------

/**
 * The space the camera keeps in view from every azimuth: a vertical cylinder
 * around the figure, from the ground to the hands raised overhead (2.05 m;
 * an arm held straight up, 2.13 m, reaches into the margin), wide enough for
 * arms stretched out sideways or forwards (0.94 m from the body axis). Wuji
 * to Qi Shi itself stays below 1.70 m and within 0.78 m of the axis.
 */
const FRAME_BOTTOM = 0;
const FRAME_TOP = 2.05;
const FRAME_RADIUS = 0.95;
/** Extra room around the framed cylinder, as a factor on the field of view's tangent. */
const FRAME_MARGIN = 1.06;

/** The height of the point the camera orbits and looks at: halfway up the framed space. */
const TARGET_Y = (FRAME_BOTTOM + FRAME_TOP) / 2;
/**
 * How far the pelvis may stand from that point, over the ground, in metres,
 * before the point goes along (decision 1 of the change folder for #53). A
 * shift of weight stays within it.
 */
const FOLLOW_LEAD = 0.25;
/** The camera's distance from the target, in metres. */
const CAMERA_DISTANCE = 4.6;
/**
 * The longest frame step passed to `onFrame`, in milliseconds. A browser
 * stops sending animation frames to a hidden tab; without this cap the
 * first frame back would carry the whole time away as one step. Steps up to
 * it pass unchanged, so playback keeps real time down to 4 frames a second.
 */
const MAX_FRAME_STEP_MS = 250;
/** The camera's fixed polar angle from straight up: 80 degrees, 10 degrees above the horizontal. */
const POLAR_ANGLE = (80 * Math.PI) / 180;
const CAMERA_NEAR = 0.05;
const CAMERA_FAR = 60;

// ---------------------------------------------------------------------------
// Lights and ground (decision 6)
// ---------------------------------------------------------------------------

/**
 * Lambert shading divides by pi, so these intensities keep every lit colour
 * between about a quarter of its albedo (a surface facing the ground, away
 * from the key light) and 1.25 times it (facing the key light), below
 * clipping: the hue and saturation of the palette are kept.
 */
const HEMISPHERE_SKY = 0xffffff;
const HEMISPHERE_GROUND = 0xa0a0a0;
const HEMISPHERE_INTENSITY = 2.2;
const KEY_LIGHT_INTENSITY = 1.8;
/**
 * The key light's position at azimuth 0, relative to the figure: above, in
 * front and to the camera's left. It turns with the camera, so the figure is
 * lit the same way from every side.
 */
const KEY_LIGHT_OFFSET = new Vector3(-2.5, 4, 4);

/**
 * The ground grid: lines every 0.5 m, on a square large enough that its edge
 * lies beyond `GRID_FADE_END` wherever a canvas up to 3.5 times as wide as
 * high shows it, from any azimuth.
 */
const GRID_SPACING = 0.5;
const GRID_SIZE = 28;
/**
 * Where the grid's lines begin to blend into the background, and where they
 * are gone: metres in front of the camera, along the direction it looks. The
 * furthest ground of the framed cylinder is at 5.72, so the lines around the
 * figure keep their colour.
 */
const GRID_FADE_START = 6;
const GRID_FADE_END = 10;

// ---------------------------------------------------------------------------
// Browser defaults (only used when the option is not given)
// ---------------------------------------------------------------------------

function createWebGLRenderer(canvas: HTMLCanvasElement): RendererLike {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
  renderer.toneMapping = NoToneMapping;
  return renderer;
}

function createOrbitControls(camera: PerspectiveCamera, canvas: HTMLCanvasElement): ControlsLike {
  return new OrbitControls(camera, canvas);
}

function createAnimationFrameScheduler(): FrameScheduler {
  return {
    request: (callback) => requestAnimationFrame(callback),
    cancel: (handle) => cancelAnimationFrame(handle),
  };
}

/** The environment with the browser's own for every member not given. */
function resolveEnvironment(given: Partial<ViewEnvironment>): ViewEnvironment {
  return {
    devicePixelRatio: () =>
      given.devicePixelRatio ? given.devicePixelRatio() : window.devicePixelRatio,
    matchMedia: (query) => (given.matchMedia ? given.matchMedia(query) : window.matchMedia(query)),
    createResizeObserver: (callback) =>
      given.createResizeObserver
        ? given.createResizeObserver(callback)
        : new ResizeObserver(() => callback()),
    measure: (canvas) =>
      given.measure
        ? given.measure(canvas)
        : { width: Math.max(1, canvas.clientWidth), height: Math.max(1, canvas.clientHeight) },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** An angle in degrees, normalised to `[0, 360)`. */
function normalizeAzimuth(degrees: number): number {
  const a = ((degrees % 360) + 360) % 360;
  return a >= 360 ? 0 : a;
}

/**
 * The largest tangents, vertical and horizontal, at which the camera at
 * azimuth 0 sees the framed cylinder. The cylinder is round about the axis
 * the camera orbits, so they hold at every azimuth.
 */
function framingTangents(): { readonly vertical: number; readonly horizontal: number } {
  const target = new Vector3(0, TARGET_Y, 0);
  const eye = new Vector3(
    0,
    TARGET_Y + CAMERA_DISTANCE * Math.cos(POLAR_ANGLE),
    CAMERA_DISTANCE * Math.sin(POLAR_ANGLE),
  );
  const forward = target.clone().sub(eye).normalize();
  const right = forward
    .clone()
    .cross(new Vector3(0, 1, 0))
    .normalize();
  const up = right.clone().cross(forward);
  let vertical = 0;
  let horizontal = 0;
  const steps = 72;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    for (const y of [FRAME_BOTTOM, FRAME_TOP]) {
      const d = new Vector3(FRAME_RADIUS * Math.sin(angle), y, FRAME_RADIUS * Math.cos(angle)).sub(
        eye,
      );
      const depth = d.dot(forward);
      vertical = Math.max(vertical, Math.abs(d.dot(up)) / depth);
      horizontal = Math.max(horizontal, Math.abs(d.dot(right)) / depth);
    }
  }
  return { vertical, horizontal };
}

const FRAMING = framingTangents();

/** The vertical field of view, in degrees, that frames the figure at this aspect ratio. */
function fieldOfView(aspect: number): number {
  const tangent = Math.max(FRAMING.vertical, FRAMING.horizontal / aspect) * FRAME_MARGIN;
  return (2 * Math.atan(tangent) * 180) / Math.PI;
}

/** The multiple of the grid's spacing nearest to `x`. */
function nearestLine(x: number): number {
  return Math.round(x / GRID_SPACING) * GRID_SPACING;
}

/**
 * The grid's lines, in pieces of one square. The camera stands above the
 * ground, and a software renderer (SwiftShader, in headless Chromium) leaves
 * out a line that starts behind the camera, so no line runs from edge to edge.
 */
function gridGeometry(): BufferGeometry {
  const squares = GRID_SIZE / GRID_SPACING;
  const at = (i: number): number => (i - squares / 2) * GRID_SPACING;
  const points: number[] = [];
  for (let line = 0; line <= squares; line++) {
    for (let i = 0; i < squares; i++) {
      points.push(at(line), 0, at(i), at(line), 0, at(i + 1));
      points.push(at(i), 0, at(line), at(i + 1), 0, at(line));
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
}

// ---------------------------------------------------------------------------
// createView
// ---------------------------------------------------------------------------

export const createView: CreateViewFn = (canvas, options = {}) => {
  const environment = resolveEnvironment(options.environment ?? {});
  const scheduler = options.scheduler ?? createAnimationFrameScheduler();
  const createRenderer = options.createRenderer ?? createWebGLRenderer;
  const createControls = options.createControls ?? createOrbitControls;
  const { onFrame, onAzimuthChange } = options;
  const colors = options.colors ?? DEFAULT_VIEW_COLORS;

  // The scene, built before the renderer so an error here leaks no context.
  const scene = new Scene();
  // The fade of the grid, which alone takes it: every other material has `fog` false.
  const fade = new Fog(colors.background, GRID_FADE_START, GRID_FADE_END);
  scene.fog = fade;

  const figure = createFigure(undefined, colors);
  figure.root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    for (const material of [object.material].flat()) material.fog = false;
  });
  // A negative scale mirrors; Three.js turns the winding order and the normals with it.
  const mirrorFigure = (): void => {
    figure.root.scale.x = mirrored ? -1 : 1;
  };
  let mirrored = options.mirrored ?? false;
  mirrorFigure();
  scene.add(figure.root);

  const ground = new Mesh(
    new PlaneGeometry(GRID_SIZE, GRID_SIZE),
    // Unlit and pushed back in depth: exactly the background colour, under the grid.
    new MeshBasicMaterial({
      color: colors.background,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  ground.name = 'ground';
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grid = new LineSegments(gridGeometry(), new LineBasicMaterial({ color: colors.grid }));
  grid.name = 'grid';
  scene.add(grid);

  const hemisphere = new HemisphereLight(HEMISPHERE_SKY, HEMISPHERE_GROUND, HEMISPHERE_INTENSITY);
  const keyLight = new DirectionalLight(0xffffff, KEY_LIGHT_INTENSITY);
  scene.add(hemisphere, keyLight);

  const camera = new PerspectiveCamera(fieldOfView(1), 1, CAMERA_NEAR, CAMERA_FAR);
  /** The followed point over the ground, in the figure's own, unmirrored world. */
  const followed = { x: 0, z: 0 };
  /** The point the camera looks at: the followed point, mirrored with the figure. */
  const target = new Vector3(0, TARGET_Y, 0);

  // State.
  let disposed = false;
  let pending: number | null = null;
  let animating = false;
  let inFrame = false;
  /** True when the previous frame's onFrame threw. */
  let lastFrameFailed = false;
  /** The previous frame's timestamp while the loop runs; null after idle. */
  let lastFrameTime: number | null = null;
  let azimuth = normalizeAzimuth(options.azimuth ?? 0);
  /** True while the view itself updates the controls, whose `change` it then ignores. */
  let syncingControls = false;
  let covered = 0;
  let applied = { width: 0, height: 0, ratio: 0, covered: 0 };
  let watched: { list: MediaQueryListLike; ratio: number } | null = null;

  let renderer: RendererLike | null = null;
  let controls: ControlsLike | null = null;
  let observer: ResizeObserverLike | null = null;

  // Frames (decision 9).

  const drawFrame = (timeMs: number): void => {
    pending = null;
    if (disposed || renderer === null) return;
    const dtMs = lastFrameTime === null ? 0 : Math.min(timeMs - lastFrameTime, MAX_FRAME_STEP_MS);
    inFrame = true;
    let completed = false;
    try {
      onFrame?.({ timeMs, dtMs });
      completed = true;
    } finally {
      inFrame = false;
      // An error in onFrame still propagates. A running loop survives one
      // failed frame, so it stays in step with the playback state that started
      // it; an error on two frames in a row stops it rather than repeating.
      const retry = !completed && !lastFrameFailed;
      lastFrameFailed = !completed;
      if (retry && animating && !disposed) {
        lastFrameTime = timeMs;
        pending = scheduler.request(drawFrame);
      }
    }
    if (disposed) return;
    renderer.render(scene, camera);
    if (animating) {
      lastFrameTime = timeMs;
      pending = scheduler.request(drawFrame);
    } else {
      lastFrameTime = null;
    }
  };

  const requestFrame = (): void => {
    if (disposed || inFrame || pending !== null) return;
    pending = scheduler.request(drawFrame);
  };

  // Camera (decision 8).

  const placeKeyLight = (): void => {
    const a = (azimuth * Math.PI) / 180;
    const { x, y, z } = KEY_LIGHT_OFFSET;
    keyLight.position.set(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a));
  };

  const placeCamera = (): void => {
    const a = (azimuth * Math.PI) / 180;
    const radius = CAMERA_DISTANCE * Math.sin(POLAR_ANGLE);
    camera.position.set(
      target.x + radius * Math.sin(a),
      target.y + CAMERA_DISTANCE * Math.cos(POLAR_ANGLE),
      target.z + radius * Math.cos(a),
    );
    if (controls !== null) {
      controls.target.copy(target);
      syncingControls = true;
      try {
        controls.update();
      } finally {
        syncingControls = false;
      }
    }
    placeKeyLight();
  };

  // Following (FIGURE-20).

  /** Moves the camera and the ground to the followed point, at the same azimuth. */
  const placeTarget = (): void => {
    const x = mirrored ? -followed.x : followed.x;
    if (x === target.x && followed.z === target.z) return;
    target.setX(x).setZ(followed.z);
    placeCamera();
    // In whole squares, so the lines keep their places in the world.
    ground.position.set(nearestLine(x), 0, nearestLine(followed.z));
    grid.position.copy(ground.position);
  };

  /**
   * Draws the followed point straight towards the pelvis until it is within
   * the lead. It depends on the poses given alone, not on time, so nothing
   * moves on after the figure stops.
   */
  const follow = (pelvis: { readonly x: number; readonly z: number }): void => {
    const dx = pelvis.x - followed.x;
    const dz = pelvis.z - followed.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= FOLLOW_LEAD) return;
    followed.x = pelvis.x - (dx * FOLLOW_LEAD) / distance;
    followed.z = pelvis.z - (dz * FOLLOW_LEAD) / distance;
    placeTarget();
  };

  const setAzimuth = (azimuthDeg: number): void => {
    if (disposed) return;
    azimuth = normalizeAzimuth(azimuthDeg);
    placeCamera();
    onAzimuthChange?.(azimuth);
    requestFrame();
  };

  /** A drag moved the camera: follow it. */
  const onControlsChange = (): void => {
    if (disposed || syncingControls || controls === null) return;
    azimuth = normalizeAzimuth((controls.getAzimuthalAngle() * 180) / Math.PI);
    placeKeyLight();
    onAzimuthChange?.(azimuth);
    requestFrame();
  };

  // Colours.

  const setColors = (next: ViewColors): void => {
    if (disposed || renderer === null) return;
    figure.setColors(next);
    ground.material.color.setHex(next.background);
    grid.material.color.setHex(next.grid);
    fade.color.setHex(next.background);
    renderer.setClearColor(next.background, 1);
    requestFrame();
  };

  // Mirroring (FIGURE-17).

  const setMirrored = (value: boolean): void => {
    if (disposed) return;
    mirrored = value;
    mirrorFigure();
    placeTarget();
    requestFrame();
  };

  // Size and pixel ratio (decision 10).

  /** Applies the current size and ratio; returns whether either changed. */
  const applySize = (): boolean => {
    if (renderer === null) return false;
    const ratio = environment.devicePixelRatio();
    const measured = environment.measure(canvas);
    const width = Math.max(1, measured.width);
    const height = Math.max(1, measured.height);
    if (
      width === applied.width &&
      height === applied.height &&
      ratio === applied.ratio &&
      covered === applied.covered
    ) {
      return false;
    }
    applied = { width, height, ratio, covered };
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    // The figure is framed in what is not covered; the picture goes on below that.
    const framed = height * (1 - covered);
    camera.fov = fieldOfView(width / framed);
    if (covered === 0) camera.clearViewOffset();
    camera.aspect = width / framed;
    if (covered > 0) camera.setViewOffset(width, framed, 0, 0, width, height);
    camera.updateProjectionMatrix();
    return true;
  };

  const setCovered = (share: number): void => {
    if (disposed) return;
    covered = share;
    if (applySize()) requestFrame();
  };

  const unwatchPixelRatio = (): void => {
    watched?.list.removeEventListener('change', onEnvironmentChange);
    watched = null;
  };

  /** Listens for the end of the current ratio, replacing a listener for an older one. */
  const watchPixelRatio = (): void => {
    const ratio = environment.devicePixelRatio();
    if (watched !== null && watched.ratio === ratio) return;
    unwatchPixelRatio();
    const list = environment.matchMedia(`(resolution: ${ratio}dppx)`);
    list.addEventListener('change', onEnvironmentChange);
    watched = { list, ratio };
  };

  /** A resize, or a pixel ratio change without one. */
  function onEnvironmentChange(): void {
    if (disposed) return;
    if (applySize()) requestFrame();
    watchPixelRatio();
  }

  /** The browser restored a lost WebGL context; Three.js does not redraw by itself. */
  const onContextRestored = (): void => requestFrame();

  // Release (decision 9, FIGURE-15.3), also used when creation fails.

  const release = (): void => {
    disposed = true;
    animating = false;
    if (pending !== null) {
      scheduler.cancel(pending);
      pending = null;
    }
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    controls?.removeEventListener('change', onControlsChange);
    unwatchPixelRatio();
    observer?.disconnect();
    controls?.dispose();
    figure.dispose();
    ground.geometry.dispose();
    ground.material.dispose();
    grid.geometry.dispose();
    grid.material.dispose();
    hemisphere.dispose();
    keyLight.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
  };

  try {
    renderer = createRenderer(canvas);
    renderer.setClearColor(colors.background, 1);

    controls = createControls(camera, canvas);
    controls.minPolarAngle = POLAR_ANGLE;
    controls.maxPolarAngle = POLAR_ANGLE;
    controls.enablePan = false;
    controls.enableZoom = false;

    applySize();
    placeCamera();

    controls.addEventListener('change', onControlsChange);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    observer = environment.createResizeObserver(onEnvironmentChange);
    observer.observe(canvas);
    watchPixelRatio();
  } catch (error) {
    release();
    throw error;
  }

  requestFrame();

  return {
    setPose: (transforms, hands) => {
      if (disposed) return;
      figure.update(transforms, hands);
      follow(transforms.pelvis.position);
      requestFrame();
    },
    setColors,
    setMirrored,
    setAzimuth,
    getAzimuth: () => azimuth,
    preset: (name) => setAzimuth(CAMERA_PRESETS[name]),
    setCovered,
    requestFrame,
    setAnimating: (value) => {
      if (disposed) return;
      animating = value;
      if (value) requestFrame();
    },
    dispose: () => {
      if (!disposed) release();
    },
    scene,
    camera,
  };
};
