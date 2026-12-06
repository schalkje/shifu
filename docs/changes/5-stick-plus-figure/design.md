# Design: Introduce the animated Stick+ figure

Part of the [change folders](../README.md).

- **Issue:** #5, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #5, with the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [figure-animation](specs/figure-animation/delta.md), a new
  capability spec with prefix `FIGURE`.

## Approach

Replace the walking skeleton's static stick figure
(`app/src/figure/`, deleted by this change) with five layers, each a
folder under `app/src/`. Each layer depends only on the layers above it:

| Layer | Folder | Depends on | Holds |
|---|---|---|---|
| Math | `math/` | nothing | Vectors and quaternions, plain TypeScript. |
| Skeleton | `skeleton/` | math | The skeleton definition format, forward kinematics, joint limits, two-bone inverse kinematics, and the Stick+ skeleton. |
| Animation | `animation/` | skeleton | The movement definition format, keyframe interpolation, and playback state. |
| Movements | `movements/` | animation | Movement definitions as data: Wuji to Qi Shi. |
| View | `render/`, `ui/` | all above, Three.js, DOM, React (`ui/` only) | The figure renderer, the scene, camera and render loop, and the controls. |

The first four layers import neither Three.js nor the DOM
([FIGURE-14](specs/figure-animation/delta.md)), so a later 2D view can reuse
the same skeleton and movement data. `main.tsx` wires the layers together.

A frame works like this:
1. Playback turns elapsed real time into movement time.
2. The animation layer evaluates the movement at that time into a pose.
3. The skeleton turns the pose into world-space joint transforms.
4. The renderer moves its meshes to those transforms.

Movement time depends only on real elapsed time and speed, never on how many
frames were drawn ([FIGURE-11](specs/figure-animation/delta.md)).

## Decisions

1. **Skeleton format.** A skeleton is a list of joints. Each joint has:
   - a name;
   - a parent;
   - a rest offset from its parent, in metres, y up, the figure facing +z;
   - per-axis rotation limits in degrees.

   The root is the pelvis. It carries a translation, which is how the body
   lowers when the knees bend.

   Forward kinematics composes local quaternions from parent to child, so
   bone lengths are the rest offsets and cannot drift
   ([FIGURE-4](specs/figure-animation/delta.md)).

   Hands, feet and head end in a direction joint: a fingertip, a toe, a
   nose point. That gives the palm, toe and face direction vectors of
   [FIGURE-2](specs/figure-animation/delta.md).
2. **Stick+ joints and proportions.** The joints are:
   - pelvis, lower spine, chest, neck, head and nose;
   - for each side: shoulder, elbow, wrist and hand tip;
   - for each side: hip, knee, ankle and toe.

   Segment lengths follow the Drillis and Contini ratios for a height of
   1.70 m. The test in FIGURE-1.2 checks them within 15 %.

   Fingers are not articulated (issue #5, Out of scope).
3. **Pose and interpolation.** A pose is:
   - a root translation;
   - per joint, three Euler angles (XYZ order, degrees).

   A movement is:
   - a name;
   - a duration;
   - keyframes, each holding a time and a partial pose;
   - optional constraints.

   Each angle and each translation component is interpolated on its own as
   a cubic Hermite curve with Catmull-Rom tangents. Tangents are zero at the
   first and last keyframe, so the movement starts and ends at rest.

   Catmull-Rom makes position and velocity continuous through a keyframe
   without stopping there ([FIGURE-6](specs/figure-animation/delta.md)).

   Euler angles per channel are simpler to author and test than quaternion
   splines. Gimbal lock does not arise within the joint limits Stick+ uses.

   Angles are clamped to the joint limits after interpolation
   ([FIGURE-5](specs/figure-animation/delta.md)).
4. **Grounded feet by inverse kinematics.** A movement can declare a
   `plant` constraint: a two-bone chain (hip, knee, ankle), the foot's world
   target, and a knee pole direction.

   After interpolation, a generic analytic two-bone solver sets the hip and
   knee angles so the ankle reaches the target. It then sets the ankle so
   the foot keeps its planted orientation.

   The demonstration plants both feet at their rest positions, so contact
   points stay put while the pelvis lowers
   ([FIGURE-7](specs/figure-animation/delta.md)). Authoring the leg angles
   by hand cannot hold contact between keyframes.

   The solver lives in the skeleton layer and knows nothing about Tai Chi.
   The movements keep the knees bent at least 5 degrees, away from the
   straight-leg singularity.
5. **Playback.** `createPlayback(movement)` is a pure state machine with:
   - `time`, `speed` and `playing`;
   - `play()`, `pause()` and `restart()`;
   - `setSpeed(s)` for 0.25, 0.5, 1 and 2;
   - `seek(t)`;
   - `advance(dtMs)`.

   It clamps time to `[0, duration]` and stops at the end. `seek` while
   playing keeps playing. The engine names no movement, so any movement
   plays ([FIGURE-13](specs/figure-animation/delta.md)).
6. **Solid meshes, not lines.** Segments are capsules with a radius in
   metres. Joints are spheres in a lighter colour; the head is an ellipsoid.
   Hands are flat boxes with a palm side in a different colour, and feet are
   wedge shapes pointing at the toe.

   Mesh thickness is in world units, so it is independent of the device
   pixel ratio. That resolves the thin 1-device-pixel lines of the walking
   skeleton: WebGL ignores `linewidth` above 1
   ([FIGURE-12](specs/figure-animation/delta.md)).

   `Line2` was the alternative. It gives a constant pixel width, but it is
   flat, which reads badly in 3D.

   Materials are `MeshLambertMaterial` with a hemisphere light and a
   directional light. The ground is a grid on a plane.

   Colours follow the reference in the issue:
   - background `0x353538`;
   - segments `0x1a8c8a`;
   - joints and the palm side `0xa3d9cf`;
   - grid `0x5a5a5e`.
7. **`preserveDrawingBuffer` off.** The walking skeleton turned it on so its
   e2e test could copy the canvas. With it on, the browser must keep the
   frame instead of swapping or discarding it. On tiled mobile GPUs that
   costs a full-buffer copy every frame of a continuous loop.

   The e2e tests take Playwright element screenshots instead. Those come
   from the compositor and do not need the buffer kept.
8. **Camera and orbit.**
   - **Camera:** a `PerspectiveCamera` on a circle around the figure,
     looking at the middle of the framed space (y = 1.025 m), so the whole
     figure with raised arms stays in view at any aspect ratio.
   - **Orbit:** `OrbitControls` from `three/addons`, with the polar angle
     fixed, gives horizontal drag orbit through 360 degrees.
   - **Rotation slider:** an azimuth slider (0 to 359) gives the same
     rotation by keyboard and in tests.
   - **Presets:** front, side and rear set the azimuth to 0, 90 and 180.

   The camera never touches the pose
   ([FIGURE-10](specs/figure-animation/delta.md)).
9. **Render on demand.** The loop runs `requestAnimationFrame` only while
   playback is playing; any other change, including each step of a camera
   drag, requests one frame ([FIGURE-15](specs/figure-animation/delta.md)).

   `createView` returns `dispose()`, which:
   - stops the loop;
   - removes the listeners and the `ResizeObserver`;
   - disposes geometries, materials and controls;
   - calls `renderer.dispose()` and `forceContextLoss()`.

   `createView` takes the renderer factory and the frame scheduler as
   parameters, so its unit tests run without WebGL.
10. **Sharp on a pixel ratio change.** A `ResizeObserver` handles size
    changes. A `matchMedia('(resolution: <dpr>dppx)')` listener,
    re-registered on each change, handles a pixel ratio change without a
    resize. Either one updates `setPixelRatio` and `setSize` and requests a
    frame. This was PR #3's AI review, nit 4.
11. **React for the controls, decided in ADR 0008.** *The owner chose at
    Plan to decide the UI framework in this change, not to defer it.*

    The recommendation is React 19.3.1 (released 2026-10-14), with
    `react-dom` 19.3.1, `@types/react` 19.3.3 and `@vitejs/plugin-react`
    6.3.1, versions checked on 2026-12-05.

    The deciding factor is the stack ADR 0006 already chose:
    - React needs only `.tsx`, which `tsc` 7 type checks natively and Biome
      (#4) lints and formats in full.
    - Svelte 5.60 was rejected: `svelte-check` 4.7.9 declares
      `typescript ^5 || ^6` as its peer, so it does not install cleanly
      next to TypeScript 7.0.2. That is the same conflict #4 hit with
      typescript-eslint.
    - Vue 3.5 was rejected: `vue-tsc` drives the TypeScript compiler's
      JavaScript API, which TypeScript 7's native compiler changes.
      Biome's Vue support is partial.
    - Preact 11 was rejected for now: smaller, but the lesson screens will
      want React's ecosystem (routing, testing). The ADR records it as the
      fallback if bundle size matters.

    React owns only the DOM around the canvas: the control bar, and later
    the lesson screens. The Three.js view stays imperative behind
    `createView`, so React Three Fiber is not adopted. Keeping the view
    imperative keeps the render loop under decision 9's control.

    ADR 0008 takes the next free number: #4's ADR 0007 is planned. Build
    re-checks versions and the number when it writes the ADR. The ADR
    supersedes the deferral in ADR 0006's Consequences, and ADR 0006 itself
    stays Accepted.

    The controls are:
    - a Play/Pause toggle;
    - Restart;
    - a speed select;
    - a timeline slider and a time readout;
    - a rotation slider;
    - Front, Side and Rear buttons.

    The controls live in `ui/Controls.tsx`. They read the playback state
    through a small subscribe/snapshot adapter, using
    `useSyncExternalStore`, so the playback state machine (decision 5)
    stays free of React.

12. **Accessibility.** The canvas keeps `role="img"`, with the label
    "Stick+ figure performing Wuji to Qi Shi". Every control has an
    accessible name, and the time readout is an `<output>`. The e2e tests
    find elements by role and name.
13. **Traceability.** `scripts/trace.sh` counts only shell tests in
    `scripts/tests/`. App scenarios are therefore traced through
    `**Verified by:**` lines that link to the Vitest or Playwright test
    covering them. Each test's name starts with its scenario ID, for
    example `FIGURE-4.1: ...`.

    That `trace.sh` cannot run app tests is a candidate
    [lesson for Gimli](../../../CLAUDE.md#lessons-for-gimli), filed at
    Evidence if it gets in the way.
14. **The walking skeleton goes.** These are deleted:
    - `app/src/figure/model.ts`;
    - `app/src/figure/render.ts`;
    - `app/src/figure/model.test.ts`;
    - `app/e2e/figure.spec.ts`.

    `colors.ts` moves to `app/src/render/colors.ts`.

## Where it lands

This section is the plan's Documentation entry.

- `docs/specs/figure-animation/spec.md` (new): the capability spec, from the
  delta.
- `docs/specs/README.md`: the index lists `figure-animation`, prefix
  `FIGURE`.
- `docs/architecture/README.md`: Parts describes the five layers and their
  dependency rule, replacing the walking skeleton's model and renderer. A new
  "Rendering" subsection records:
  - mesh thickness, and why not lines;
  - `preserveDrawingBuffer` off, and its performance reason;
  - render on demand and `dispose()`;
  - pixel ratio handling;
  - React for the controls, linking ADR 0008, and the imperative Three.js
    view.

  This covers AC16.
- `app/README.md`: the description is no longer "walking skeleton"; it mentions React. Layout
  lists the new folders. A short "Using the app" section names the controls.
- `docs/changes/README.md`: the index lists this change folder (written by
  Plan).
- `docs/adr/0008-ui-framework-react.md` (new): React for the UI, with the
  alternatives of decision 11. This covers AC18. The renderer stays Three.js
  under ADR 0006. The mesh, camera and loop choices are reversible
  implementation decisions, recorded in the architecture overview, not ADRs.
- `docs/adr/README.md`: the index lists ADR 0008.
- `README.md`, `CLAUDE.md`: unchanged. No new document needs a README map
  row, and the repository layout already has `app/`.
- Code:
  - **new:** `app/src/math/`, `app/src/skeleton/`, `app/src/animation/`,
    `app/src/movements/`, `app/src/render/`, `app/src/ui/`, and their tests;
  - **changed:** `app/src/main.ts` (becomes `main.tsx`), `app/index.html`,
    `app/package.json`, `app/package-lock.json`, `app/tsconfig.json` (JSX),
    `app/vite.config.ts` (React plugin), `app/playwright.config.ts`;
  - **e2e:** new files under `app/e2e/`;
  - **deleted:** the files in decision 14.

## Risks

- **The figure looks wrong.** It might look stiff, badly proportioned or
  unlike the reference. AC1 is the owner's judgement at review. T13 puts
  front, side and rear screenshots next to the reference before review, so
  a second pass is cheap.
- **Knee singularity.** Two-bone IK near full extension makes knee velocity
  spike, which would fail FIGURE-6.2. The movements keep 5 degrees of knee
  bend, and the test design covers the extreme of each leg.
- **Catmull-Rom overshoot** past a joint limit is clamped. Clamping can
  create a velocity kink, which FIGURE-6.1 would catch; the keyframes are
  then adjusted.
- **Flaky screenshot tests.** The tests compare pixel counts and widths with
  tolerances, not whole images, and pause playback at a fixed time before
  measuring.
- **Conflict with #4.** #4 (PR #6) adds Biome and reformats `app/`. Whichever
  pull request merges second rebases, then runs `npm run format` and
  `npm run lint` and fixes what they report.
- **Bundle size.** React adds about 60 kB gzipped, and `OrbitControls` a few
  kB to the Three.js chunk. Expected; ADR 0008 records Preact as the
  fallback.
- **ADR number clash.** If #4's ADR 0007 does not land, or another ADR
  lands first, T15 takes the next free number and updates the links.
