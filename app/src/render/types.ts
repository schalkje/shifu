/**
 * Types of the view: `createView`, which draws the Stick+ figure with
 * Three.js on a canvas, and the dependencies it takes so that its unit tests
 * run without WebGL. Decisions 6 to 10 of the change folder for #5
 * (`docs/changes/5-stick-plus-figure/design.md`).
 *
 * Units and axes follow `skeleton/types.ts`: metres, y up, the figure facing
 * +z. Camera angles are in degrees.
 *
 * The view draws; it never changes a pose or the playback (FIGURE-10.3). It
 * draws only when asked or while animating (FIGURE-15).
 */

import type { Camera, Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { PoseHands, StickPlusJointName, WorldTransforms } from '../skeleton/types';

// ---------------------------------------------------------------------------
// Injected renderer (decision 9)
// ---------------------------------------------------------------------------

/**
 * The part of `WebGLRenderer` the view uses. A `WebGLRenderer` satisfies it;
 * a unit test passes a stub that records the calls.
 */
export interface RendererLike {
  readonly domElement: HTMLCanvasElement;
  setPixelRatio(ratio: number): void;
  /** Width and height in CSS pixels. The view passes `updateStyle` false. */
  setSize(width: number, height: number, updateStyle?: boolean): void;
  setClearColor(color: number, alpha?: number): void;
  render(scene: Object3D, camera: Camera): void;
  dispose(): void;
  forceContextLoss(): void;
}

/**
 * Creates the renderer on the given canvas. The default creates a
 * `WebGLRenderer` with `antialias: true` and `preserveDrawingBuffer: false`
 * (decision 7). It throws if WebGL is unavailable; `createView` then releases
 * whatever it had created and rethrows, so the caller can show its fallback
 * message.
 */
export type RendererFactory = (canvas: HTMLCanvasElement) => RendererLike;

// ---------------------------------------------------------------------------
// Injected frame scheduler (decision 9)
// ---------------------------------------------------------------------------

/**
 * Schedules frames. The default wraps `requestAnimationFrame` and
 * `cancelAnimationFrame`; a unit test passes a manual scheduler that runs the
 * pending callbacks when the test says so, and counts them.
 */
export interface FrameScheduler {
  /**
   * Calls `callback` once before the next frame, with a timestamp in
   * milliseconds on a monotonic clock (as `performance.now()`). Returns a
   * handle for `cancel`.
   */
  request(callback: (timeMs: number) => void): number;
  /** Cancels a pending request; an unknown or spent handle is ignored. */
  cancel(handle: number): void;
}

// ---------------------------------------------------------------------------
// Injected camera controls (decision 8)
// ---------------------------------------------------------------------------

/** The camera-controls events the view listens to. */
export type ControlsEventType = 'change' | 'start' | 'end';

/**
 * The part of `OrbitControls` the view uses. `OrbitControls` satisfies it; a
 * unit test passes a stub, since `OrbitControls` needs real pointer events.
 * The view sets `minPolarAngle` and `maxPolarAngle` equal, which holds the
 * camera at a fixed height and leaves horizontal orbit only.
 */
export interface ControlsLike {
  /**
   * The point the camera orbits and looks at: the middle of the framed space,
   * y = 1.025 m. Over the ground it follows the figure (`View.setPose`).
   */
  readonly target: Vector3;
  minPolarAngle: number;
  maxPolarAngle: number;
  enablePan: boolean;
  enableZoom: boolean;
  /** The camera's azimuth in radians, as `OrbitControls` measures it. */
  getAzimuthalAngle(): number;
  update(): unknown;
  addEventListener(type: ControlsEventType, listener: () => void): void;
  removeEventListener(type: ControlsEventType, listener: () => void): void;
  dispose(): void;
}

/**
 * Creates the controls for the camera, listening on the canvas. The default
 * creates `OrbitControls` from `three/addons`.
 */
export type ControlsFactory = (
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
) => ControlsLike;

// ---------------------------------------------------------------------------
// Injected environment (decision 10)
// ---------------------------------------------------------------------------

/** The part of `MediaQueryList` the view uses. */
export interface MediaQueryListLike {
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

/** The part of `ResizeObserver` the view uses. */
export interface ResizeObserverLike {
  observe(target: Element): void;
  disconnect(): void;
}

/**
 * The browser facilities the view reads, injectable so a unit test can
 * change the pixel ratio or the size and fire the listeners itself. Each
 * member defaults to the browser's own, given in its comment.
 *
 * On a resize, or on a pixel ratio change without one, the view calls
 * `setPixelRatio(devicePixelRatio())` with the ratio unchanged and
 * `setSize(width, height, false)` with the measured CSS size, updates the
 * camera's aspect, and requests one frame (FIGURE-12.2). It then registers a
 * new `matchMedia('(resolution: <ratio>dppx)')` listener for the new ratio,
 * and removes the old one.
 */
export interface ViewEnvironment {
  /** The current device pixel ratio. Default: `window.devicePixelRatio`. */
  devicePixelRatio(): number;
  /** Default: `window.matchMedia(query)`. */
  matchMedia(query: string): MediaQueryListLike;
  /** Default: `new ResizeObserver(() => callback())`. */
  createResizeObserver(callback: () => void): ResizeObserverLike;
  /**
   * The canvas's size in CSS pixels, at least 1 by 1. Default: its
   * `clientWidth` and `clientHeight`, each raised to at least 1.
   */
  measure(canvas: HTMLCanvasElement): { readonly width: number; readonly height: number };
}

// ---------------------------------------------------------------------------
// Camera presets (decision 8)
// ---------------------------------------------------------------------------

/**
 * The camera presets and their azimuths in degrees (FIGURE-10.2).
 *
 * Azimuth is measured about the world y axis, from +z towards +x, as
 * `OrbitControls` does: the camera stands at `target + (r sin a, h, r cos a)`,
 * where `target` is the middle of the framed space, which follows the figure. So
 * 0 faces the figure from the front, 90 looks at its left side (+x), and 180 at
 * its back.
 */
export const CAMERA_PRESETS = { front: 0, side: 90, rear: 180 } as const;

/** A camera preset name. */
export type CameraPreset = keyof typeof CAMERA_PRESETS;

// ---------------------------------------------------------------------------
// Colours (decision 5 of `docs/changes/17-app-shell/design.md`)
// ---------------------------------------------------------------------------

/**
 * The view's colours, each a hex number (`0xrrggbb`, sRGB). The caller decides
 * them; the view reads no CSS.
 */
export interface ViewColors {
  /** The clear colour, and the ground between the grid lines. */
  readonly background: number;
  /** The ground grid's lines. */
  readonly grid: number;
  /** The limbs, the spine, the shoulder and pelvis bars, the head, the backs of the hands, the feet. */
  readonly segment: number;
  /** The joint spheres, the palm side of each hand and the face marker. */
  readonly joint: number;
}

// ---------------------------------------------------------------------------
// createView (decision 9)
// ---------------------------------------------------------------------------

/** What the view tells `onFrame` about the frame it is drawing. */
export interface FrameInfo {
  /** The scheduler's timestamp for this frame, in milliseconds. */
  readonly timeMs: number;
  /**
   * Milliseconds since the previous frame of the same continuous run, or 0
   * for the first frame after the view was idle, and at most 250, so that a
   * pause in drawing (an idle view, a hidden tab) never becomes a jump in
   * playback time.
   */
  readonly dtMs: number;
}

/** Options for `createView`. Every member is optional. */
export interface ViewOptions {
  /** Default: a `WebGLRenderer` as described at `RendererFactory`. */
  readonly createRenderer?: RendererFactory;
  /** Default: `requestAnimationFrame`. */
  readonly scheduler?: FrameScheduler;
  /** Default: `OrbitControls`. */
  readonly createControls?: ControlsFactory;
  /** Members not given take the browser defaults of `ViewEnvironment`. */
  readonly environment?: Partial<ViewEnvironment>;
  /** The starting colours. Default: `DEFAULT_VIEW_COLORS` (`colors.ts`). */
  readonly colors?: ViewColors;
  /** The starting azimuth in degrees. Default: 0, the front preset. */
  readonly azimuth?: number;
  /** Whether the figure starts mirrored, as described at `View.setMirrored`. Default: false. */
  readonly mirrored?: boolean;
  /**
   * Called at the start of every drawn frame, before rendering. The app
   * advances playback here and sets the pose for the new time. Calls to
   * `setPose`, `setColors`, `setMirrored`, `setAzimuth`, `preset`,
   * `requestFrame` or `setAnimating` made inside it are drawn in this frame and
   * request no extra frame.
   */
  readonly onFrame?: (frame: FrameInfo) => void;
  /**
   * Called with the new azimuth in degrees, in `[0, 360)`, whenever it
   * changes: by drag, `setAzimuth` or `preset`. The rotation slider follows
   * the drag through it.
   */
  readonly onAzimuthChange?: (azimuthDeg: number) => void;
}

/**
 * A view of the Stick+ figure on one canvas. Every method is a no-op after
 * `dispose`.
 *
 * Frames are drawn on demand: a change requests one frame, and several
 * requests before it is drawn give one frame (FIGURE-15.2). While animating,
 * each frame requests the next. While neither, nothing is drawn
 * (FIGURE-15.1). A drag on the canvas requests a frame per camera change.
 */
export interface View {
  /**
   * Moves the figure's meshes to these world transforms, gives its hands the shapes
   * of `hands`, and requests a frame. Without `hands` both hands are relaxed, whatever
   * they were before (FIGURE-22).
   * When the pelvis is then more than 0.25 m, over the ground, from the point
   * the camera looks at, that point moves straight towards it until it is
   * 0.25 m away, at once and at the same height (FIGURE-20). The camera goes
   * along at the same azimuth, without `onAzimuthChange`, and the ground in
   * whole squares of the grid.
   * The view reads both and never mutates or keeps them; nothing the view does
   * changes a pose (FIGURE-10.3).
   */
  setPose(transforms: WorldTransforms<StickPlusJointName>, hands?: PoseHands): void;
  /**
   * Recolours the figure, the ground grid, the ground and the clear colour,
   * into which the grid fades, and requests a frame, also when the colours are unchanged. Replaces no
   * material, and changes no pose, azimuth or playback.
   */
  setColors(colors: ViewColors): void;
  /**
   * Draws the figure as its mirror image, left to right, or no longer so
   * (FIGURE-17), and requests a frame, also when nothing changes. Reflects the
   * figure's meshes in the plane x = 0 of the world, and the point the camera
   * looks at with them, so a figure away from its start stays in the picture:
   * the camera moves along at the same azimuth, and the ground in whole
   * squares of the grid. Changes no pose, azimuth, light or playback, and at
   * the start neither the camera nor the ground.
   */
  setMirrored(mirrored: boolean): void;
  /**
   * Turns the camera to `azimuthDeg` degrees, any real number, normalised to
   * `[0, 360)`, at the same height and distance, and requests a frame.
   */
  setAzimuth(azimuthDeg: number): void;
  /** The current azimuth in degrees, in `[0, 360)`. */
  getAzimuth(): number;
  /** Sets the azimuth of the preset (`CAMERA_PRESETS`). */
  preset(name: CameraPreset): void;
  /**
   * The share of the canvas's height, from 0 to below 1, that something covers at its
   * lower edge; 0 until it is set. The camera frames the figure in the rest, and the
   * ground is still drawn down to the lower edge (FIGURE-10.4).
   */
  setCovered(share: number): void;
  /** Requests one frame, unless one is already pending. */
  requestFrame(): void;
  /**
   * Runs the frame loop continuously while `true`, for example while playback
   * plays; `false` lets the loop stop after the current frame.
   */
  setAnimating(animating: boolean): void;
  /**
   * Releases everything, once; later calls do nothing (FIGURE-15.3):
   * cancels the pending frame and stops the loop; removes the canvas, controls
   * and media query listeners and disconnects the resize observer; disposes
   * every geometry, material and the controls; calls `renderer.dispose()` and
   * `renderer.forceContextLoss()`.
   */
  dispose(): void;

  /** The scene, for inspection by tests. Callers must not change it. */
  readonly scene: Scene;
  /** The camera, for inspection by tests. Callers must not change it. */
  readonly camera: PerspectiveCamera;
}

/**
 * Creates the view on `canvas` (`view.ts`): scene, lights, ground grid,
 * figure meshes at the rest pose, camera at the start azimuth, controls and
 * listeners. Builds the scene before creating the renderer, so an error there
 * leaks no WebGL context. Requests the first frame.
 *
 * The canvas's role and label belong to the caller.
 */
export type CreateViewFn = (canvas: HTMLCanvasElement, options?: ViewOptions) => View;
