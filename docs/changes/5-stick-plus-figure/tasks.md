# Tasks: Introduce the animated Stick+ figure

Part of the [change folder for #5](design.md).

Build takes the next `todo` task whose dependencies are all `done`, and sets
its status in the commit that completes it. The format is in
[`docs/changes/README.md`](../README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5, T6, T7 | The interfaces, the test design, and the pure layers: math, skeleton, animation, movements, and their unit tests. |
| B | T8, T9, T10, T11 | The view: renderer, scene and loop, controls, and their unit and e2e tests. |
| C | T2, T15, T12, T13, T14 | The spec, the UI framework ADR, documentation, traceability, and the final check with evidence. |

### T1: Define the layer interfaces

- **Stream:** A
- **Depends on:** none
- **Kind:** design
- **Complexity:** high
- **Owns:** `app/src/skeleton/types.ts`, `app/src/animation/types.ts`, `app/src/render/types.ts`
- **Covers:** none
- **Status:** done

Write the TypeScript types and function signatures every other task builds
on, from `design.md` decisions 1, 3, 4, 5 and 9:

- the skeleton definition: joint, parent, rest offset, limits;
- the pose: root translation, per-joint Euler angles in degrees;
- world transforms;
- the movement definition: name, duration, keyframes, `plant` constraints;
- the playback state machine;
- `createView` with its injected renderer factory and frame scheduler,
  `setPose`, camera azimuth and presets, `requestFrame` and `dispose`.

Types only, with doc comments stating units and axes: metres, degrees, y up,
the figure facing +z.

### T2: Write the figure-animation spec

- **Stream:** C
- **Depends on:** none
- **Kind:** spec
- **Complexity:** low
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/specs/README.md`
- **Covers:** FIGURE-1.1 to FIGURE-15.3
- **Status:** done

Create `docs/specs/figure-animation/spec.md` from `docs/specs/_template/spec.md`,
with the header and requirements in
[`specs/figure-animation/delta.md`](specs/figure-animation/delta.md), and
`Retired scenario IDs: None.` Add the index row to `docs/specs/README.md`.

### T3: Design the test cases

- **Stream:** A
- **Depends on:** T1, T2
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/5-stick-plus-figure/test-design.md`
- **Covers:** FIGURE-1.1 to FIGURE-15.3
- **Status:** done

Write `test-design.md`: the cases for every FIGURE scenario, with exact
expected values and tolerances. Shared conventions:

- the sampling helper;
- the test movement for FIGURE-13 (an arm wave with the left foot planted);
- pixel-classification thresholds per colour;
- how the e2e tests pause at a fixed time before measuring;
- the stub renderer and manual frame scheduler for view tests;
- test names start with the scenario ID.

Name the trial break for each test file.

### T4: Implement math and skeleton

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/math/vec3.ts`, `app/src/math/quat.ts`, `app/src/skeleton/skeleton.ts`, `app/src/skeleton/limits.ts`, `app/src/skeleton/ik.ts`, `app/src/skeleton/stickplus.ts`
- **Covers:** FIGURE-1.2, FIGURE-2.1, FIGURE-3.1, FIGURE-3.2, FIGURE-4.1, FIGURE-5.1, FIGURE-5.2, FIGURE-14.1
- **Status:** done

Write the following, with no Three.js or DOM imports:

- vector and quaternion helpers;
- forward kinematics from a pose to world transforms;
- clamping to joint limits;
- the analytic two-bone IK solver with a knee pole and planted foot
  orientation;
- the Stick+ skeleton: the joints of decision 2, Drillis and Contini
  lengths at 1.70 m, per-axis limits, and the face, palm and toe direction
  joints.

### T5: Implement the animation engine

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/animation/interpolate.ts`, `app/src/animation/evaluate.ts`, `app/src/animation/playback.ts`
- **Covers:** FIGURE-6.1, FIGURE-9.1 to FIGURE-9.6, FIGURE-11.1, FIGURE-13.1, FIGURE-14.1
- **Status:** done

Write the following:

- per-channel cubic Hermite interpolation with Catmull-Rom tangents, zero
  at the ends;
- `evaluate(movement, skeleton, t)`: interpolates, clamps, applies `plant`
  constraints through the IK solver, and returns a pose;
- `createPlayback(movement)` per decision 5.

The engine names no movement.

### T6: Author the Wuji to Qi Shi movement

- **Stream:** A
- **Depends on:** T4, T5
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/movements/wuji-qishi.ts`
- **Covers:** FIGURE-7.1, FIGURE-7.2, FIGURE-7.3, FIGURE-8.1
- **Status:** todo

Write the movement as data. The keyframes are:

1. Wuji: soft knees of at least 5 degrees, arms relaxed;
2. arms rising forward to shoulder height, wrists soft;
3. arms lowering with the pelvis dropping and the knees bending;
4. a stable finish.

It runs about 12 s at 1x. Both feet are planted at their rest positions.
Export the phase boundary times for FIGURE-8.1. Tune the keyframes until the
T7 tests pass.

### T7: Unit test the pure layers

- **Stream:** A
- **Depends on:** T3, T4, T5, T6
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/math/*.test.ts`, `app/src/skeleton/*.test.ts`, `app/src/animation/*.test.ts`, `app/src/movements/*.test.ts`, `app/src/movements/test-wave.ts`, `app/src/layers.test.ts`, `app/src/testing/helpers.ts`
- **Covers:** FIGURE-1.2, FIGURE-2.1, FIGURE-3.1, FIGURE-3.2, FIGURE-4.1, FIGURE-5.1, FIGURE-5.2, FIGURE-5.3, FIGURE-6.1, FIGURE-6.2, FIGURE-7.1, FIGURE-7.2, FIGURE-7.3, FIGURE-8.1, FIGURE-9.1, FIGURE-9.2, FIGURE-9.3, FIGURE-9.4, FIGURE-9.6, FIGURE-11.1, FIGURE-13.1, FIGURE-14.1
- **Status:** todo

Implement the `test-design.md` cases for these scenarios with Vitest:

- the playback state machine for FIGURE-9.4 and FIGURE-9.6, with a
  simulated clock;
- the test wave movement;
- `layers.test.ts`, which scans the pure layers' sources for `three` and
  DOM globals.

Mark the pure layers' test files with `// @vitest-environment node`. `vite.config.ts` belongs to T9.
Break each test once on purpose before committing.

### T8: Implement the renderer and scene

- **Stream:** B
- **Depends on:** T1, T4
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/render/colors.ts`, `app/src/render/figure.ts`, `app/src/render/view.ts`, `app/src/figure/` (deleted)
- **Covers:** FIGURE-1.1, FIGURE-2.2, FIGURE-10.1, FIGURE-10.2, FIGURE-10.3, FIGURE-12.1, FIGURE-12.2, FIGURE-15.1, FIGURE-15.2, FIGURE-15.3
- **Status:** todo

Write the following:

- `figure.ts`: the meshes of decision 6 from the Stick+ skeleton, and
  `update(worldTransforms)`;
- `view.ts`: `createView` per decisions 7 to 10:
  - scene, lights, ground grid;
  - perspective camera and `OrbitControls` held horizontal;
  - azimuth presets;
  - render on demand;
  - `ResizeObserver` and the `matchMedia` pixel ratio listener;
  - `preserveDrawingBuffer: false`;
  - `dispose()`.

Move `colors.ts` here with the new palette. Delete `app/src/figure/`.

### T9: Implement the controls and wire the app

- **Stream:** B
- **Depends on:** T5, T6, T8, T15
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/ui/Controls.tsx`, `app/src/ui/playback-store.ts`, `app/src/main.ts` (deleted), `app/src/main.tsx`, `app/index.html`, `app/package.json`, `app/package-lock.json`, `app/tsconfig.json`, `app/vite.config.ts`
- **Covers:** FIGURE-9.1 to FIGURE-9.6, FIGURE-10.1, FIGURE-10.2
- **Status:** todo

Add React at the versions in ADR 0008. `npm install` updates
`package.json` and the lockfile. Add `"jsx": "react-jsx"` to `tsconfig.json`
and `@vitejs/plugin-react` to the plugins in `vite.config.ts`.

Write the controls of decision 11 in `Controls.tsx`, with accessible names:
- Play/Pause toggle;
- Restart;
- Speed select;
- Timeline slider and the time `<output>`;
- Rotation slider;
- Front, Side and Rear buttons.

They read playback through `playback-store.ts`, a subscribe/snapshot
adapter for `useSyncExternalStore`.

Wire playback, evaluation and the view in `main.tsx`, keeping the WebGL
fallback message. Lay out the canvas and a control bar in `index.html`.

### T10: Unit test the view

- **Stream:** B
- **Depends on:** T3, T8, T9
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/render/*.test.ts`
- **Covers:** FIGURE-1.1, FIGURE-2.2, FIGURE-10.1, FIGURE-10.2, FIGURE-10.3, FIGURE-12.2, FIGURE-15.1, FIGURE-15.2, FIGURE-15.3
- **Status:** todo

Implement these `test-design.md` cases against `createView`, using the stub
renderer factory and the manual frame scheduler:

- no frames while idle;
- one frame per change;
- `dispose` releases everything;
- a pixel ratio change resizes the buffer;
- camera changes leave the pose and time alone.

Break each test once on purpose before committing.

### T11: E2e test the app

- **Stream:** B
- **Depends on:** T3, T9
- **Kind:** test-e2e
- **Complexity:** high
- **Owns:** `app/e2e/figure.spec.ts` (deleted), `app/e2e/stickplus.spec.ts`, `app/e2e/playback.spec.ts`, `app/e2e/camera.spec.ts`, `app/e2e/density.spec.ts`, `app/e2e/helpers.ts`, `app/playwright.config.ts`
- **Covers:** FIGURE-1.1, FIGURE-2.2, FIGURE-9.1, FIGURE-9.2, FIGURE-9.3, FIGURE-9.4, FIGURE-9.5, FIGURE-9.6, FIGURE-10.1, FIGURE-10.2, FIGURE-10.3, FIGURE-12.1, FIGURE-12.2, FIGURE-15.1, FIGURE-15.2
- **Status:** todo

Replace the walking skeleton's e2e test. Implement the `test-design.md` cases
with Playwright:

- the figure's colours are present, using element screenshots;
- the playback controls change the time readout;
- equal scrubs give equal images;
- rotation and presets work during playback;
- shank width in CSS pixels at `deviceScaleFactor` 1 and 2, using a second
  Playwright project.

FIGURE-2.2 also saves the front, side and rear screenshots that T14 uses.

### T12: Update the documentation

- **Stream:** C
- **Depends on:** T8, T9, T15
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** todo

Apply `design.md` "Where it lands":

- **Architecture overview, Parts:** describes the five layers and their
  dependency rule.
- **Architecture overview, new Rendering subsection:**
  - mesh thickness instead of lines, and why;
  - `preserveDrawingBuffer` off, with its performance reason;
  - render on demand and `dispose()`;
  - pixel ratio handling;
  - React for the controls, linking ADR 0008; the Three.js view stays
    imperative.
- **`app/README.md`:**
  - a description that no longer says "walking skeleton";
  - the new layout;
  - a "Using the app" section naming the controls.

### T13: Record traceability

- **Stream:** C
- **Depends on:** T2, T7, T10, T11
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/specs/figure-animation/spec.md`
- **Covers:** FIGURE-1.1 to FIGURE-15.3
- **Status:** todo

Add a `**Verified by:**` line under each scenario in the spec, linking the
test file whose test names start with that ID. FIGURE-2.2 links the
screenshots in `evidence/`, and FIGURE-1.1 links both. Run `scripts/trace.sh`
and fix any scenario it reports uncovered.

### T14: Check the whole change and gather evidence

- **Stream:** C
- **Depends on:** T7, T10, T11, T12, T13, T15
- **Kind:** review
- **Complexity:** medium
- **Owns:** `docs/changes/5-stick-plus-figure/evidence/`
- **Covers:** none
- **Status:** todo

From a clean `npm ci` in `app/`, run `npm run build`, `npm test`,
`npm run test:e2e` and `scripts/trace.sh`, and save the output to
`evidence/`. Copy in:

- the front, side and rear screenshots;
- the reference image from the issue, for side-by-side comparison;
- a frame strip of the movement, about eight frames.

Check the diff against the spec, `design.md` and the architecture
principles, and report gaps as deviations.

### T15: Write ADR 0008

- **Stream:** C
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/adr/0008-ui-framework-react.md`, `docs/adr/README.md`
- **Covers:** none
- **Status:** done

Write the ADR from `docs/adr/template.md`, status `Accepted`, from
`design.md` decision 11. It gives:
- React's version and latest release date, re-checked on the day with
  `npm view <pkg> time`;
- the alternatives Svelte, Vue and Preact, each with its version and why
  it lost, rechecking the `svelte-check` and `vue-tsc` TypeScript 7 facts;
- how React meets ADR 0006's stack (TypeScript 7, Vite 8) and Biome (#4);
- that React owns the DOM around the canvas and not the Three.js view.

Consequences say this ADR resolves the deferral in ADR 0006's Consequences.

Take the next free ADR number on `main`, and add the index row.

