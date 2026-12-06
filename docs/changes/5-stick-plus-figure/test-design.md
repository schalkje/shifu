# Test design: Introduce the animated Stick+ figure

Part of the [change folder for #5](design.md).

The cases the tests of this change must cover, written before the tests so that
whoever writes them, and whoever writes the code, work from the same list.
Every scenario of the [figure-animation spec](../../specs/figure-animation/spec.md)
(FIGURE-1.1 to FIGURE-15.3, 33 scenarios) has a section. The tests are written
by T7 (Vitest, pure layers), T10 (Vitest, the view with stubs) and T11
(Playwright, the app in Chromium). The interfaces they are written against are
in `app/src/skeleton/types.ts`, `app/src/animation/types.ts` and
`app/src/render/types.ts`.

## Shared fixtures and conventions

### Who writes which file

| Task | Environment | Files |
|---|---|---|
| T7 | Vitest, `node` | `app/src/math/vec3.test.ts`, `quat.test.ts`; `app/src/skeleton/stickplus.test.ts`, `skeleton.test.ts`, `limits.test.ts`, `ik.test.ts`; `app/src/animation/interpolate.test.ts`, `evaluate.test.ts`, `playback.test.ts`, `sampling.test.ts`; `app/src/movements/wuji-qishi.test.ts`, `test-wave.test.ts`; `app/src/layers.test.ts`; the fixtures `app/src/movements/test-wave.ts` and `app/src/testing/helpers.ts` |
| T10 | Vitest, `node`, no DOM, no jsdom | `app/src/render/view.test.ts` (one file: the stubs live at its top) |
| T11 | Playwright, Chromium | `app/e2e/stickplus.spec.ts`, `playback.spec.ts`, `camera.spec.ts`, `density.spec.ts`, `helpers.ts` |

`app/src/testing/helpers.ts` is not in T7's Owns list in `tasks.md`; Build adds
it (see the Sampling helper). Every pure-layer test file starts with
`// @vitest-environment node`. `vite.config.ts` (T9) must not set another
environment (no `jsdom`, which is not installed) and must keep
`include: ['src/**/*.test.ts']`.

### Names the tests import

`types.ts` fixed the signatures, not the export names. These names are a
convention for T4, T5, T6, T8 and T9. If an implementation differs, T7, T10 or
T11 adapts the import and tells Build.

| Name | File |
|---|---|
| `STICK_PLUS_SKELETON: StickPlusSkeleton` | `skeleton/stickplus.ts` |
| `forwardKinematics`, `bones`, `directionVectors` | `skeleton/skeleton.ts` |
| `clampToLimits` | `skeleton/limits.ts` |
| `solveTwoBoneIk` | `skeleton/ik.ts` |
| `interpolateChannel` | `animation/interpolate.ts` |
| `evaluate` | `animation/evaluate.ts` |
| `createPlayback` | `animation/playback.ts` |
| `WUJI_QISHI: Movement<StickPlusJointName>`, `WUJI_QISHI_PHASES` | `movements/wuji-qishi.ts` |
| `TEST_WAVE: Movement<StickPlusJointName>` | `movements/test-wave.ts` |
| `createView` | `render/view.ts` |
| `BACKGROUND_COLOR` 0x353538, `SEGMENT_COLOR` 0x1a8c8a, `JOINT_COLOR` 0xa3d9cf (also the palm side and the face marker), `GRID_COLOR` 0x5a5a5e | `render/colors.ts` |

### Units, oracles, tolerances

- Metres, degrees, seconds (milliseconds only for `advance(dtMs)`), y up, the
  figure faces +z, its left is +x. Azimuth 0 is the front, 90 the figure's left,
  180 the rear.
- **Independent oracles.** An expected value is a closed-form number or is
  computed by a helper that does not call the code under test. In particular
  the rotation oracle is `rotateAboutAxis(v, axis, deg)` in the test helpers,
  written out in the formulas below, and never the layer's own quaternion code.
  Right-handed: `rotX(v, a) = (x, y cos a - z sin a, y sin a + z cos a)`,
  `rotY(v, a) = (x cos a + z sin a, y, -x sin a + z cos a)`,
  `rotZ(v, a) = (x cos a - y sin a, x sin a + y cos a, z)`.
- **No vacuous passes.** A test that checks "every sample" first asserts the
  number of samples, and a test that checks "every joint" asserts the joint
  count (22) or bone count (21).
- **Tolerances.** The spec tolerance is the pass bar where the spec gives one
  (1e-6 for directions, 1e-6 m for bone length, 1e-5 m for continuity, 2 mm per
  ms, 1 mm sliding, 1e-6 m below ground, 1e-9 between frame rates, 1 px for
  width). Where the spec says "exactly" or "the same" the pure tests use
  1e-9 (angles in degrees, positions in metres) unless a case says `toBe`.
- Limits are read from `STICK_PLUS_SKELETON`, never copied into a test, except
  the lower bounds the Skeleton conventions below require of T4.

### Sampling helper

`app/src/testing/helpers.ts` (pure, no DOM, no Three.js) exports:

- `sampleTimes(duration, stepS, extra = [])`: `n = floor(duration / stepS + 1e-9)`;
  times `i * stepS` for `i = 0..n` (computed, not accumulated); the time
  `duration` is appended when the last time is more than 1e-9 below it; `extra`
  times inside `[0, duration]` are merged, sorted, de-duplicated within 1e-12.
  `sampleTimes(1, 0.25)` is `[0, 0.25, 0.5, 0.75, 1]`; `sampleTimes(1, 0.3)` is
  `[0, 0.3, 0.6, 0.9, 1]` (to 1e-12); `sampleTimes(12, 0.01)` has 1201 entries,
  the first 0 and the last exactly 12; `sampleTimes(12, 0.001)` has 12001.
- `sampleMovement(movement, skeleton, stepS, extra?)`: for each time,
  `{ t, pose: evaluate(...), world: forwardKinematics(skeleton, pose) }`.
- `kneeFlexionDeg(world, side)`: `180 - angle(hip - knee, ankle - knee)` in
  degrees, measured from world positions, so it does not depend on the Euler
  axis. 0 is a straight leg.
- `peakJointSpeed(samples)`: the largest `|P(i+1) - P(i)| / (t(i+1) - t(i))`
  over all 22 joints and all consecutive pairs of a 10 ms sampling, in m/s.
- `maxPoseDifference(a, b)`: the largest absolute difference over the root
  components and every Euler angle of every joint of two poses.
- `mulberry32(seed)` (seeded random numbers in `[0, 1)`), `deepFreeze`,
  `distance`, `rotateAboutAxis`.

`app/src/animation/sampling.test.ts` checks the examples above so that the
helper cannot hide a mistake. If Build does not add `app/src/testing/` to T7's
Owns, the helper moves into `app/src/movements/test-wave.ts` as extra exports.

### The test movement for FIGURE-13

`app/src/movements/test-wave.ts` exports `TEST_WAVE`: an arm wave unrelated to
Tai Chi, with the left foot planted. It is a test fixture: no shipped module
imports it.

- `name: 'Test wave'`, `duration: 4`.
- Constraint, one only: `{ type: 'plant', chain: { start: 'leftHip', mid:
  'leftKnee', end: 'leftAnkle' }, target: 'rest', pole: { x: 0, y: 0, z: 1 } }`
  (no `orientation`: the foot stays flat, toe to +z). The right leg is free.
- Seven keyframes, at 0, 1, 1.5, 2, 2.5, 3 and 4 s. Channels:

| t (s) | `rightShoulder.z` (deg) | `root.x` (m) | `root.y` (m) |
|---|---|---|---|
| 0 | 0 | 0 | -0.03 |
| 1 | -90 | not keyed | not keyed |
| 1.5 | -60 | not keyed | not keyed |
| 2 | -90 | 0.03 | -0.05 |
| 2.5 | -60 | not keyed | not keyed |
| 3 | -90 | not keyed | not keyed |
| 4 | 0 | 0 | -0.03 |

  Nothing else is keyed. A negative z on the right shoulder raises the arm
  sideways (outward is -x for the right arm). The root keys only at 0, 2 and 4
  test that a keyframe keys only the channels it names. The pelvis drops so
  that the planted leg is bent (about 30 to 40 degrees at the knee), away from
  the straight-leg singularity.
- Exact values from the interpolation rules (Hermite, Catmull-Rom tangents,
  zero tangent at the first and last key of each channel), used by the cases:
  `rightShoulder.z` at t = 0.5 is -40, at 1.25 is -77.5, at 1.0 is -90, at 1.5
  is -60, at 4 is 0. `root` at t = 1 and t = 3 is `(0.015, -0.04, 0)`; at t = 2
  `(0.03, -0.05, 0)`; at t = 0 and 4 `(0, -0.03, 0)`.
- Every keyed angle, and the interpolated curve between keys (overshoot is at
  most about 0.8 degrees past -90), stays inside the Stick+ limits, so no
  clamping alters it. This needs the shoulder abduction limit the Skeleton
  conventions require. If T4's limits are narrower, T7 lowers the amplitudes in
  `test-wave.ts` and the numbers above; T4's limits are not loosened for it.

### Wuji to Qi Shi: what T6 provides

`wuji-qishi.ts` exports `WUJI_QISHI` and
`WUJI_QISHI_PHASES = { start: 0, peak, lowered, end } as const`, in seconds:
`peak` is the end of phase 2 (arms at shoulder height), `lowered` the end of
phase 3 (end of the knee bend), `end` equals `WUJI_QISHI.duration`.

- `name` is `'Wuji to Qi Shi'`; `duration` is a multiple of 0.01 s between 10
  and 14 (T6 aims for 12); every phase time is a multiple of 0.01, and
  `0 = start < peak < lowered < end`. The timeline slider has step 0.01, so a
  duration that is not a multiple of it could not be reached by the slider.
- First keyframe at 0 and last at `duration`; the final segment is at least 1 s
  long, so that the velocity at the end is zero to 1 mm/s (FIGURE-8.1).
- Two `plant` constraints (both legs) with `target: 'rest'`, `pole` +z, no
  `orientation`.
- The pelvis at time 0 is below its rest height by the amount that gives each
  knee at least 5 degrees of bend, because the plant target is the rest
  ankle, and a rest-height pelvis would need a straight leg.
- No arm or trunk channel key leaves the limits, and the Catmull-Rom curve
  between keys does not either, so that clamping never creates a velocity kink
  (design Risks).

### Skeleton conventions T4 follows

The tests depend on these decisions, which `types.ts` leaves open.

- Rest pose: legs straight, arms hanging, facing +z. Left joints at +x,
  right joints exactly mirrored (`x` negated, `y` and `z` equal). The skeleton has
  the 22 joints of `STICK_PLUS_JOINTS` in that order, one root (`pelvis`), each
  parent before its children.
- Feet are flat at rest: both toes at y = 0 within 1e-9; the ankles are higher
  (0.03 m < y < 0.10 m). No joint is below y = 0 at rest.
- The `nose` offset is purely +z, so the `face` direction is `(0, 0, 1)` within
  1e-9. `leftPalm` is `(-1, 0, 0)`, `rightPalm` is `(1, 0, 0)`, both within
  1e-9, and each is perpendicular to its hand (`wrist` to `handTip`) within
  1e-9. A foot direction is the normalised toe offset: x = 0, y < 0, z > 0.
- Knees and elbows carry `hinge`. The knee hinge flexes so that the shank
  swings backward. The ankle's hinge axis, for FIGURE-2.1, is local `x` on both
  feet. The tests read knee axes from `hinge` and never hard-code them.
- Limits: every range contains 0. A shoulder can abduct at least 120 degrees
  outward (left: z max >= 120, right: z min <= -120). Knee flexion limit is at
  least 120 degrees. The knee and hip limits admit what the plant solves for
  the Wuji movement and the test wave (FIGURE-5.3).
- `forwardKinematics` ignores the limits; only `clampToLimits` applies them.
  `solveTwoBoneIk` returns Euler angles in the standard XYZ decomposition (the
  middle angle `y` in `[-90, 90]`). It returns a finite pose for every target,
  including the full-reach and out-of-reach targets, and normalising a zero
  vector in `math/` returns the zero vector, not NaN.

### View tests: the stubs (T10) and what T8 follows

`view.test.ts` builds everything `createView` needs without a DOM, a WebGL
context or jsdom. Real Three.js objects (`Scene`, `PerspectiveCamera`, `Mesh`,
`Raycaster`, geometries, materials) work in Node and are used as they are.

- **Fake canvas.** A plain object cast to `HTMLCanvasElement` with `width`,
  `height`, `style: {}`, and `addEventListener` / `removeEventListener` that
  record every `(type, listener)` pair in a map of active listeners.
  **T8 convention:** `view.ts` touches the canvas only through those two
  methods, passes it to the factories, and reads sizes only through
  `environment.measure`. It uses no `window`, no `document`, no `performance`
  directly, so a missing browser global fails the test.
- **Stub renderer** (the `createRenderer` option). It has the real
  `WebGLRenderer` semantics: `setSize(w, h, updateStyle)` sets the CSS size and
  `domElement.width = floor(w * ratio)`, `height` likewise; `setPixelRatio(r)`
  stores `r` and re-applies the stored size, as Three.js does. It records the
  external calls in order (`setPixelRatio`, `setSize`, `setClearColor`,
  `render`, `dispose`, `forceContextLoss`) and counts `render` calls. One
  `render` call is one drawn frame.
- **Manual scheduler** (the `scheduler` option): `request(cb)` returns an
  increasing handle and stores `cb`; `cancel(handle)` removes it; `now` is a
  simulated clock. `tick(stepMs = 1000 / 60)` advances `now` by `stepMs`, takes
  the callbacks pending at that moment, clears them, and calls each with `now`;
  callbacks requested during the tick wait for the next tick. `runFor(ms)` ticks
  `floor(ms / stepMs + 1e-9)` times. It exposes `pendingCount`, `requestCount`
  (total `request` calls) and `cancelCount` (cancels of a pending handle).
- **Stub controls** (the `createControls` option): created with
  `(camera, canvas)`. `target` is a `Vector3` the view sets; `minPolarAngle`,
  `maxPolarAngle` start at 0 and pi; `getAzimuthalAngle()` is
  `atan2(camera.x - target.x, camera.z - target.z)`; `update()` calls
  `camera.lookAt(target)` and counts itself, as `OrbitControls` does;
  `addEventListener`/`removeEventListener` keep the active listeners;
  `emit('change' | 'start' | 'end')` calls them; `dispose()` counts itself.
  **T8 convention:** after it moves the camera, the view calls
  `controls.update()`, and it sets `minPolarAngle === maxPolarAngle`,
  `enablePan = false`, `enableZoom = false`.
- **Stub environment** (the `environment` option): `devicePixelRatio()` returns a
  variable `ratio`; `measure()` returns a variable `{ width, height }` (800 by
  600 to start); `matchMedia(query)` returns a stub list that records its
  `query` and its active `change` listeners, and the stub keeps every list it
  made; `createResizeObserver(cb)` returns a stub that records `observe` targets,
  counts `disconnect()`, and has `fire()` to call `cb`.
- **Frame model.** A frame is: `onFrame({ timeMs, dtMs })`, then one
  `renderer.render(scene, camera)`. The first frame after the view was idle has
  `dtMs` 0; frames of one continuous run have `dtMs` equal to the difference of
  the scheduler timestamps (to 1e-9 ms).
- **T8 conventions:** the view requests its first frame when it is created
  (`pendingCount` 1, no render yet). `setAzimuth` and `preset` always request
  one frame, also when the azimuth does not change; whether they call
  `onAzimuthChange` when it does not change is free, and no test depends on it.
  If `dispose()` is called inside `onFrame`, that frame draws nothing.
  Figure meshes are `Mesh` objects; the face marker is drawn in `JOINT_COLOR`
  and the head in `SEGMENT_COLOR`; the ground grid is a `LineSegments` grid
  (`GridHelper`) in `GRID_COLOR` with an unlit `LineBasicMaterial`, over a ground
  that is unlit or invisible, so the grid is exactly `GRID_COLOR` and the ground
  between its lines is the background colour; tone mapping is off. Lights may
  follow the camera: tests that check "the figure did not change" ignore lights.

### e2e tests: the page contract (what T9 follows) and the helpers (T11)

**Page contract (T9).**

- The canvas has `role="img"` and `aria-label="Stick+ figure performing Wuji to
  Qi Shi"`; it is the only `canvas`. At the 1280 by 720 viewport it is at least
  800 by 400 CSS px, and its CSS size does not depend on the device pixel
  ratio. The control bar is in the viewport without scrolling.
- At load: paused, time 0, speed 1, azimuth 0, and the first frame drawn with no
  interaction. Nothing plays by itself.
- Controls by role and exact accessible name: buttons `Play` / `Pause` (one
  toggle button: its name is `Play` while paused and `Pause` while playing),
  `Restart`, `Front`, `Side`, `Rear`; combobox `Speed` with options labelled
  `0.25x`, `0.5x`, `1x`, `2x` and values `0.25`, `0.5`, `1`, `2`; sliders
  `Timeline` and `Rotation`.
- **Time readout:** exactly one `<output>` element in the page. Its attribute
  `data-time` is the playback time in seconds with two decimals
  (`time.toFixed(2)`, for example `"4.50"`). Its text is
  `` `${time.toFixed(1)} / ${duration.toFixed(1)} s` `` (for example
  `4.5 / 12.0 s`). It updates on every playback change. Tests read `data-time`.
- **Timeline slider:** `min` 0, `max` the duration in seconds (a decimal string,
  for example `"12"`), `step` 0.01; its value is the playback time.
  **Rotation slider:** `min` 0, `max` 359, `step` 1; its value is
  `Math.round(azimuth) % 360` and follows drags and presets.
- No test hook is added to `window`.

**Helpers (`app/e2e/helpers.ts`).**

- `setRange(slider, value)`: sets the value through the prototype's native
  setter (`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,
  'value').set`) and dispatches bubbling `input` and `change` events. A plain
  `value =` or `fill()` can be swallowed by React's value tracking. Keyboard
  input on a slider is tested only where a case says so.
- `readTime(page)`: `Number(await output.getAttribute('data-time'))`.
- `settle(page)`: two nested `requestAnimationFrame` waits in the page, so a
  requested frame has been drawn and presented. Not used where a case counts
  `requestAnimationFrame` calls; those wait with `page.waitForTimeout(250)`.
- `pauseAt(page, t)`: if the `Pause` button is visible, click it; `setRange`
  the Timeline to `t`; wait until `data-time` equals `t.toFixed(2)` and the
  `Play` button is visible; `settle`. Every screenshot comparison in this
  change is taken after `pauseAt`, so no frame is in flight.
- `shot(page)`: `canvas.screenshot({ animations: 'disabled' })`, a PNG buffer of
  the canvas element (device pixels). `preserveDrawingBuffer` is off, so canvas
  pixel reads are not used.
- Decoding and measuring run in the page (so no PNG library is added): the PNG
  goes in as base64, is drawn to an offscreen canvas, and `getImageData` is read
  there. `classCounts(page, png)`, `imageDiff(page, a, b, tol)`,
  `figureBounds(page, png)`, `shankWidthCss(page, png, dsf)` return small
  objects.

**Pixel classes.** The palette is written as literals in `helpers.ts`, not
imported from `colors.ts`, so a wrong colour in the app fails the test.
Lambert shading changes the lightness of a figure pixel, not its hue or its
saturation by much, so figure colours are classified by hue and saturation,
and the flat colours by distance. HSV: `v = max / 255`, `s = (max - min) / max`,
`h` in degrees.

| Class | Literal | Rule (first match wins, in this order) |
|---|---|---|
| background | (53, 53, 56) | each channel within 4 of it |
| grid | (90, 90, 94) | each channel within 8 of it |
| segment | (26, 140, 138) | `h` in 160 to 195, `s >= 0.55`, `v >= 0.20` |
| joint (and palm side, face marker) | (163, 217, 207) | `h` in 150 to 185, `s` in 0.12 to 0.40, `v >= 0.45` |
| other | | everything else: anti-aliased edges, shading outside the above |

Segment saturation is about 0.81 and joint saturation about 0.25 at any
lightness, so the two classes do not overlap. Anti-aliased edge pixels fall in
`other` and are never counted.

Minimum counts are fractions of the screenshot's pixel count `A` (about 0.7
million at 1280 by 720): background at least 0.40 A, segment at least 0.002 A,
joint at least 0.0005 A, grid at least 0.0005 A. They are set for a figure
about 400 CSS px tall. After the first correct render T11 may lower a minimum,
to at most half the measured value, and writes the measured value in a comment
beside the constant. A minimum is never lowered to make a failing render pass
unexplained: a deviation is reported to Build.

**Image measures.**

- `figureBounds`: the bounding box of the pixels classed segment or joint, using
  only rows and columns that hold at least 3 such pixels: `left`, `right`,
  `top`, `bottom`, `width`, `height`, `centerX`.
- `imageDiff(a, b, tol)`: the number of pixels whose largest channel difference
  is above `tol`. "The same image" is `imageDiff(a, b, 2) <= 20`; "different" is
  at least a stated count with `tol` 24. Both pictures must have the same size.
- `shankWidthCss`: from `figureBounds`, `h = height`; the band is the rows from
  `bottom - round(0.20 h)` to `bottom - round(0.12 h)` (the shank spans about
  0.04 to 0.28 of the height above the ground, so the band is clear of the knee
  and ankle spheres). In each band row, find the runs of at least 3 segment
  pixels; keep rows with exactly two runs (the two shanks seen from the front).
  At least 5 rows must remain, otherwise the helper throws. A run's width is
  its length plus the coverage of its two edge pixels, where the coverage of an
  edge neighbour is `clamp(|c - background| / |core - background|, 0, 1)`
  (Euclidean RGB; `core` is the nearest segment pixel of the run). This counts
  half-covered edge pixels as half, so the measure is unbiased at both densities.
  The row's width is the mean of the two runs; the result is the median over the
  rows, divided by `dsf` (the device scale factor), in CSS px.

**Waiting.** Anything that depends on real time (the 9.x tests) uses
`expect.poll` with a timeout of at least 5 s and states a bound, not a point,
because headless Chromium on a busy CI machine drops frames. The config may set
`workers: 1` so the real-time tests do not compete for the CPU. WebGL runs on the
software renderer in CI; if the first run shows the WebGL fallback message,
T11 adds the Chromium arguments `--use-angle=swiftshader` and
`--enable-unsafe-swiftshader` to the projects.

**Projects.** `chromium` (existing; add `viewport: { width: 1280, height: 720 }`)
and `chromium-dpr2` (`deviceScaleFactor: 2`, the same viewport, `testMatch:
/density\.spec\.ts/`). `density.spec.ts` therefore runs at device pixel ratio 1
and 2.

**Evidence screenshots (FIGURE-2.2).** When the environment variable
`SHIFU_EVIDENCE` is `1` (T14 sets it), the test copies its screenshots to
`docs/changes/5-stick-plus-figure/evidence/` (found from
`testInfo.config.rootDir` + `../docs/...`), as `figure-front.png`,
`figure-side.png`, `figure-rear.png` (time 0) and `figure-front-peak.png`,
`figure-side-peak.png`, `figure-rear-peak.png` (time
`WUJI_QISHI_PHASES.peak`). Without it nothing is written into the repository.
The screenshots are always attached to the Playwright report.

### Test names

Every test's name starts with its scenario ID and a colon, for example
`FIGURE-4.1: every bone keeps its rest length through Wuji to Qi Shi`. Tests
that support a scenario (the IK solver for FIGURE-7.1, the interpolation for
FIGURE-6.1) take that scenario's ID. Tests of the math layer that belong to no
scenario start with `math:`. `describe` blocks do not carry the ID instead of
the test.

### Where the spec leaves room, and what is settled here

| Scenario | Open in the spec | Settled |
|---|---|---|
| FIGURE-1.2 | which joints bound each segment; the top of the head is not a joint; Drillis and Contini measure the foot heel to toe, and there is no heel joint | the joint pairs in the FIGURE-1.2 table; head and neck is `height - y(neck)`; foot is the 3D distance `ankle` to `toe` |
| FIGURE-2.1 | "its own axis", "its hinge axis" of the ankle | forearm: the elbow's local y; ankle: local x |
| FIGURE-2.2 | the pose at which the cues "can be told apart"; at rest the palms are edge-on from the front and rear | unit cases prove the cues in any pose; e2e proves they are drawn and differ between views; the owner judges the saved screenshots |
| FIGURE-6.1 | "velocity by finite differences", "peak joint speed" | `vBefore`, `vAfter` over `delta` = 1e-6 s; peak speed from the 10 ms sampling |
| FIGURE-7.1 | "ground contact points" | the ankle and toe joints; the skeleton has no heel |
| FIGURE-7.3, 8.1 | "end of the knee bend", "beside", "in front of", "hand", "velocity is zero" | `lowered`; the numeric bounds of FIGURE-8.1; the hand is `handTip`; speed at most 1 mm/s by a 0.1 ms backward difference |
| FIGURE-9.4 | "within one frame" | exact to 1e-9, which is stricter |
| FIGURE-9.5, 12.1 | "the same image", "width" | `imageDiff(.., 2) <= 20`; the sub-pixel run width of the page contract |
| FIGURE-10.1 | how a test sees the camera from a browser | the figure's bounds in screenshots, and the stub controls in the unit test; no test hook |
| FIGURE-14.1 | "uses `window`" in a comment or string | comments and strings do not count; the list of names in FIGURE-14.1 |
| FIGURE-15.2 | whether a preset to the current azimuth is a change | it requests one frame |

### Trial breaks

Each test file is shown to fail once: apply the break to the code under test (or
the helper), run the file, see the named case fail, then revert and see it pass.
Build checks the diff is clean afterwards.

| Test file | Trial break | Case that fails |
|---|---|---|
| `math/vec3.test.ts` | negate one component of the cross product in `cross` | `math:` cross product |
| `math/quat.test.ts` | compose Euler angles as Z, Y, X instead of X, Y, Z | `math:` Euler XYZ order |
| `skeleton/stickplus.test.ts` | lengthen the left thigh offset to 0.52 m | FIGURE-1.2 thigh |
| `skeleton/skeleton.test.ts` | in forward kinematics, add a child's rest offset without rotating it by its parent's orientation | FIGURE-3.1, FIGURE-2.1 |
| `skeleton/limits.test.ts` | make `clampToLimits` skip the lower bound | FIGURE-5.1 minimum side |
| `skeleton/ik.test.ts` | flip the sign of the pole in the solver | FIGURE-7.1 knee side |
| `animation/interpolate.test.ts` | return a linear interpolation between keys | FIGURE-6.1 tangent and velocity |
| `animation/evaluate.test.ts` | skip the clamp step in `evaluate` | FIGURE-5.1 overshoot |
| `animation/playback.test.ts` | make `advance` add `1000 / 60` ms per call, whatever `dtMs` is | FIGURE-9.4, FIGURE-11.1 |
| `animation/sampling.test.ts` | make `sampleTimes` omit the final time | the `sampleTimes(1, 0.3)` example |
| `movements/wuji-qishi.test.ts` | remove the right foot's plant constraint | FIGURE-7.1 right ankle |
| `movements/test-wave.test.ts` | point the plant constraint at the right leg | FIGURE-13.1 left foot planted |
| `layers.test.ts` | add `import * as THREE from 'three'` to `math/vec3.ts` | FIGURE-14.1 imports |
| `render/view.test.ts` | request the next frame unconditionally at the end of every frame | FIGURE-15.1 |
| `e2e/stickplus.spec.ts` | set `SEGMENT_COLOR` to 0xff0000 in `colors.ts` | FIGURE-1.1 segment count |
| `e2e/playback.spec.ts` | make the Pause button do nothing | FIGURE-9.2 |
| `e2e/camera.spec.ts` | map the Rear preset to azimuth 270 | FIGURE-10.2 |
| `e2e/density.spec.ts` | drop the `setPixelRatio` call from the view | FIGURE-12.2 buffer size |

## Cases

### FIGURE-1.1: The figure is drawn

Implemented by: T11 (a, b, c, d); T10 (e, f).
Files: `e2e/stickplus.spec.ts`, `render/view.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `page.goto('/')` at 1280 by 720; `getByRole('img', { name: 'Stick+ figure performing Wuji to Qi Shi', exact: true })`; poll `shot` every 250 ms for up to 10 s until `classCounts.segment` reaches its minimum | exactly one match; visible; its tag is `CANVAS`; its box is at least 800 by 400. On the final screenshot: background >= 0.40 A, segment >= 0.002 A, joint >= 0.0005 A, grid >= 0.0005 A |
| b | edge | the same screenshot | the four pixels 2 px in from the corners are class background; `figureBounds` is at least 2 px from every border; its height is between 35 % and 92 % of the image height; `other` is at most 15 % of A |
| c | failure | listeners for `pageerror` and console messages of type `error` from before `goto` until 1 s after the first frame | none was reported |
| d | edge | classifier only, in Node: the RGB triples (53,53,56), (55,51,59), (90,90,94), (26,140,138), (13,70,69), (60,200,195), (163,217,207), (107,145,138), (200,240,228), (255,0,0), (0,0,0), (128,128,128), (70,70,74) | background, background, grid, segment, segment, segment, joint, joint, joint, other, other, other, other |
| e | normal | `createView` with the stubs | the stub renderer's `setClearColor` was called with `0x353538` (first argument); the scene's materials include `color.getHex()` equal to the literals `0x1a8c8a` (on at least 14 meshes) and `0xa3d9cf` (on at least 17 meshes); the scene holds at least one `LineSegments` in `0x5a5a5e` |
| f | edge | the scene's `CapsuleGeometry` meshes (the segments) | at least 14; all `parameters.radius` equal within 1e-9 ("uniform thickness") |

### FIGURE-1.2: Human proportions

Implemented by: T7. Files: `skeleton/stickplus.test.ts`.

The Drillis and Contini ratios are fractions of the height `H`; `H` is
`STICK_PLUS_SKELETON.height`, asserted to be 1.70 within 1e-9. A length is
measured at rest between the joints in the second column. The top of the head is
not a joint, so head and neck is measured from the `neck` joint to the top of
the head: `height - y(neck)`.

| Segment | Joints | Ratio | Expected length (m) | Pass range, 15 % (m) |
|---|---|---|---|---|
| head and neck | `neck` to the top of the head: `height - y(neck)` | 0.182 | 0.3094 | 0.2630 to 0.3558 |
| upper arm | `shoulder` to `elbow` | 0.186 | 0.3162 | 0.2688 to 0.3636 |
| forearm | `elbow` to `wrist` | 0.146 | 0.2482 | 0.2110 to 0.2854 |
| hand | `wrist` to `handTip` | 0.108 | 0.1836 | 0.1561 to 0.2111 |
| thigh | `hip` to `knee` | 0.245 | 0.4165 | 0.3540 to 0.4790 |
| shank | `knee` to `ankle` | 0.246 | 0.4182 | 0.3555 to 0.4809 |
| foot | `ankle` to `toe`, 3D distance | 0.152 | 0.2584 | 0.2196 to 0.2972 |
| shoulder bar (supporting) | `leftShoulder` to `rightShoulder` | 0.259 | 0.4403 | 0.3743 to 0.5063 |
| pelvis bar (supporting) | `leftHip` to `rightHip` | 0.191 | 0.3247 | 0.2760 to 0.3734 |

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | the table, for both sides of each paired segment | each measured length divided by `H` is within 15 % of the ratio, that is `abs(length / H / ratio - 1) <= 0.15`, for every row |
| b | edge | the skeleton's structure | 22 joints in the order of `STICK_PLUS_JOINTS`; one root `pelvis`; each parent appears before its children; 21 bones from `bones()`, each length equal to the length of the child's offset within 1e-12 and greater than 0 |
| c | edge | left and right | every `right*` offset is the `left*` offset with `x` negated, within 1e-12 |
| d | edge | feet and ground at rest | both toes at y = 0 within 1e-9; both ankles at 0.03 m < y < 0.10 m; the lowest joint y is 0 within 1e-9; `nose` y is below `height` |

### FIGURE-2.1: Directions follow joint rotations

Implemented by: T7. Files: `skeleton/skeleton.test.ts`.

The tests call `forwardKinematics` and `directionVectors` on the rest pose
with one rotation set. They do not clamp: the limits do not apply to forward
kinematics.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `neck: { y: 90 }` | `face` = `rotY((0,0,1), 90)` = `(1, 0, 0)`, each component within 1e-6 |
| b | normal | `leftElbow: { y: 90 }`, then `rightElbow: { y: 90 }` | `leftPalm` = `rotY((-1,0,0), 90)` = `(0, 0, 1)`; `rightPalm` = `rotY((1,0,0), 90)` = `(0, 0, -1)`; each within 1e-6 |
| c | normal | `leftAnkle: { x: 30 }`, then `rightAnkle: { x: 30 }` | `leftFoot` = `rotX(rest leftFoot, 30)`; `rightFoot` likewise, where the rest vector is the direction at rest; each within 1e-6 |
| d | edge | the rest pose | `face` (0,0,1), `leftPalm` (-1,0,0), `rightPalm` (1,0,0) within 1e-9; each foot direction has x = 0, y < 0, z > 0; every direction has length 1 within 1e-9; each palm is perpendicular to its hand (dot with the unit vector from `wrist` to `handTip`) within 1e-9 |
| e | edge | sweep: for every direction, every joint that is the direction's joint or one of its ancestors, each axis x, y, z, angle 30 and -75 | the direction equals `rotateAboutAxis(rest direction, axis, angle)` within 1e-6 (a single rotated joint has world-aligned axes because its ancestors are at rest) |
| f | edge | `neck: { y: 90 }` | the `leftPalm`, `rightPalm`, `leftFoot` and `rightFoot` vectors are unchanged within 1e-12 (a head turn does not turn the hands) |

### FIGURE-2.2: Directions are visible from the presets

Implemented by: T11 (e2e), T10 (unit, extra to its Covers).
Files: `e2e/stickplus.spec.ts`, `render/view.test.ts`.

The spec says the cues "can be told apart in each view" and does not name a pose.
At rest the palms face the thighs, so seen from the front or rear a hand is
edge-on. What is automated, and what is left to the owner, is therefore split.
The unit cases prove, in any pose, that the palm colour lies on the palm side,
the face marker on the face side and the toe on the toe side. The e2e cases prove
the cues are drawn and differ between views. Whether the cues read well at a
glance is judged by the owner on the saved screenshots (Evidence).

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | `pauseAt(0)`, then press `Front`, `Side`, `Rear`, `shot` after each (and again at `WUJI_QISHI_PHASES.peak`) | in each of the three pictures: segment and joint counts reach their minimums; the pictures differ pairwise by at least 300 pixels (`imageDiff` tol 24); the six pictures are attached, and saved when `SHIFU_EVIDENCE` is `1` |
| b | normal (e2e) | the time-0 front and rear pictures; head region = the rows from `top` to `top + round(0.12 h)` of `figureBounds` | light (joint class) pixels in the head region: front at least 12 and at least 3 times the rear count (the face marker faces the camera in the front view and is hidden in the rear view) |
| c | normal (e2e) | the time-0 side picture, azimuth 90, where the figure faces screen-left (the camera at +x has screen-right = world -z) | the centroid x of joint-class pixels in the head region is left of the centre x of the head region's `figureBounds` by at least 1 px; in the bottom 6 % of the rows the figure extends further left of the body axis than right of it: with the axis x as the centroid x of figure pixels in the rows 45 % to 65 % of the height, `axis - minX >= (maxX - axis) + 0.04 h` (toe forward, heel short) |
| d | normal (unit) | `createView` with the stubs, `setPose` of the forward kinematics of a pose with `leftShoulder: { z: 80 }`, `rightShoulder: { z: -80 }`; `scene.updateMatrixWorld(true)`; a `Raycaster` from `mid(wrist, handTip) + 0.06 n` in direction `-n`, where `n` is the palm vector from `directionVectors` | the nearest hit is at a distance between 0.01 and 0.06; its material (for an array, `material[face.materialIndex]`) has colour `0xa3d9cf`. A ray from `mid - 0.06 n` in direction `+n` hits colour `0x1a8c8a`. Both hands |
| e | edge (unit) | as d, plus `leftElbow: { y: 90 }`, `rightElbow: { y: -90 }` | the same colours: the palm colour stays on the palm side when the forearm twists |
| f | normal (unit) | pose `neck: { y: 60 }` and the rest pose; `f` = `face` vector; `p` = world `nose` | a ray from `p + 0.15 f` direction `-f` hits colour `0xa3d9cf` at a distance of 0.05 to 0.16 (the face marker); a ray from `p - 0.5 f` direction `+f` hits colour `0x1a8c8a` (the back of the head) |
| g | normal (unit) | rest pose, and `leftAnkle: { y: 40 }`; `hd` = the foot direction projected on the ground and normalised; `a` = world ankle; rays at height y = 0.01 | the forward ray from `a + 0.6 hd` direction `-hd` hits at `dot(hit - a, hd) >= 0.15`; the rear ray from `a - 0.6 hd` direction `+hd` hits at `dot(a - hit, hd) <= 0.10`; forward exceeds rear by at least 0.08 (the toe is where the foot points) |

### FIGURE-3.1: A rotation moves only descendants

Implemented by: T7. Files: `skeleton/skeleton.test.ts`.

The descendants of a joint come from the skeleton's `parent` links, not from
the code under test.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | for each of the 22 joints J and each axis, rest pose with J rotated 30 degrees about that axis; world positions compared with rest | every joint that is not a strict descendant of J is unchanged within 1e-12 (this includes J itself); every strict descendant K whose distance from the rotation axis (the line through the rest position of J along the world axis) is greater than 1e-9 moved by more than 1e-6 m; every descendant on the axis is unchanged within 1e-9 |
| b | normal | `leftShoulder: { z: 90 }` | `leftElbow` = `restLeftShoulder + rotZ(restLeftElbow - restLeftShoulder, 90)`; `leftWrist` and `leftHandTip` likewise about the shoulder; all within 1e-9 |
| c | edge | rotation 0 on every joint, and the empty pose | every position equals the rest position within 1e-12 |
| d | edge | `leftShoulder: { z: 40 }` and `rightHip: { x: 50 }` together | only the left arm joints and the right leg joints below the shoulder and the hip moved; every other joint is unchanged within 1e-12 |
| e | edge | root `{ x: 0.1, y: -0.2, z: 0.3 }`, no rotations | every joint moved by exactly that vector within 1e-12 |
| f | failure | the pose given to `forwardKinematics` is `deepFreeze`d first | no exception; the pose is unchanged afterwards (the function does not mutate its input) |

### FIGURE-3.2: Left and right are independent

Implemented by: T7. Files: `skeleton/skeleton.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `leftShoulder: { x: 45, y: -60, z: 90 }` | `rightShoulder`, `rightElbow`, `rightWrist`, `rightHandTip` unchanged within 1e-12; the whole body except the four left arm joints below the shoulder is unchanged |
| b | normal | `leftHip: { x: 60, z: 20 }` | the right leg joints are unchanged within 1e-12 |
| c | edge | the left and right shoulder together: `leftShoulder: { x: 45, y: -60, z: 90 }`, `rightShoulder: { x: 45, y: 60, z: -90 }` | the left arm positions equal those of case a; the right arm positions are those of the left arm with `x` negated, within 1e-9 (mirror rotation: `x` kept, `y` and `z` negated) |
| d | failure | rotating the right shoulder alone by the case-c angles | no left arm joint moves |

### FIGURE-4.1: Lengths hold through a movement

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`,
`movements/test-wave.test.ts`, `skeleton/skeleton.test.ts`, `skeleton/ik.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `sampleMovement(WUJI_QISHI, skeleton, 0.01)` | the count is `sampleTimes` of the duration (1201 at 12 s); in every sample, every one of the 21 bones has `abs(length - rest length) <= 1e-6` m (the expected rest length is the length of the child's offset) |
| b | normal | `sampleMovement(TEST_WAVE, skeleton, 0.01)` | 401 samples; the same check |
| c | edge | seeded `mulberry32(1)`, 200 poses with every angle in `[-180, 180]` and a random root in `[-1, 1]` m | every bone length equals the rest length within 1e-9 |
| d | edge | `bones(skeleton)` | each non-root joint appears once as `child`; its `parent` is the skeleton's parent; 21 entries |
| e | edge | after `solveTwoBoneIk` with a reachable target, and with a target 0.3 m out of reach | all bone lengths equal the rest lengths within 1e-9 |

### FIGURE-5.1: Out-of-range rotations clamp

Implemented by: T7. Files: `skeleton/limits.test.ts`, `animation/evaluate.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | for every joint and axis, a pose with that angle at `limits.max + 25` and, in a second pose, at `limits.min - 25` | `clampToLimits` returns exactly `max` and exactly `min` (`toBe`) on that axis |
| b | edge | the same joints, angle exactly `max` and exactly `min` | returned exactly (`toBe`) |
| c | edge | a locked axis (limits `{ min: 0, max: 0 }`, for example the knee axes other than its hinge): angle 12 and -12 | 0 |
| d | edge | the root translation and a joint that is absent from the pose | root unchanged (`toEqual`); the absent joint stays absent; no other entries are added |
| e | edge | `leftShoulder.z` keyed at 0 (t = 0), `max` (t = 0.5), `max` (t = 0.6), 0 (t = 1.1), where `max` is the limit; the Catmull-Rom curve rises above `max` between 0.5 and 0.6 (by about 4 % of `max`) | the test first asserts `interpolateChannel` at t = 0.55 is greater than `max + 0.01 * max`; then `evaluate` at t = 0.55 gives `leftShoulder.z` equal to `max` within 1e-9, and at every sample every 10 ms the angle is within `[min, max]` |
| f | failure | a movement keying `leftShoulder.z` at `max + 40` at t = 1 | `evaluate(t = 1)` gives `max` within 1e-9, not `max + 40` |

### FIGURE-5.2: In-range rotations are kept

Implemented by: T7. Files: `skeleton/limits.test.ts`, `animation/evaluate.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | for every joint and axis, the angle `0.37 * max` (and `0.37 * min`) | `clampToLimits` returns exactly that number (`toBe`) |
| b | edge | the angle 0 and the angle 12.345678 where within limits | returned exactly |
| c | normal | a movement keying `leftShoulder.z` at `0.5 * max` at t = 1 | `evaluate(t = 1)` gives that angle within 1e-9 |
| d | edge | the pose is `deepFreeze`d before the call | no exception; the input is unchanged |

### FIGURE-5.3: Planted legs stay within limits

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`,
`movements/test-wave.test.ts`, `animation/evaluate.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `sampleMovement(WUJI_QISHI, skeleton, 0.01)`; the Euler angles of `leftHip`, `leftKnee`, `leftAnkle`, `rightHip`, `rightKnee`, `rightAnkle` in `pose.rotations`, all three axes | every angle is within `[limits.min - 1e-9, limits.max + 1e-9]`: 6 joints x 3 axes x 1201 samples |
| b | normal | the same for `TEST_WAVE` (left leg only) | within limits; the right leg's angles are 0 within 1e-12 (it is not constrained) |
| c | edge | the knee bend in every Wuji sample, both legs (`kneeFlexionDeg`) | at least 5 degrees (design decision 4) and at most the knee's flexion limit |
| d | edge | the interpolated, unclamped channels of the arms and trunk: for each keyed channel of `WUJI_QISHI`, `interpolateChannel(keys, t)` every 10 ms | within that joint's limits, so that clamping never alters the movement |
| e | failure | the "not clamped" rule: a movement with a plant constraint at `'rest'` and `root.y` keyed at -0.75 m (a deep squat), no other keys | the test first asserts the knee flexion (`kneeFlexionDeg` of the forward kinematics of the unclamped pose) exceeds the knee's flexion limit; then `evaluate` leaves it unclamped and the ankle is at the rest position within 1e-6 m. If the squat is not deep enough to pass the first assertion, the test fails and the squat is deepened |

### FIGURE-6.1: Continuous at keyframes

Implemented by: T7. Files: `animation/interpolate.test.ts`,
`movements/wuji-qishi.test.ts`, `movements/test-wave.test.ts`.

Definitions: `delta = 1e-6` s (0.001 ms). For an inner keyframe time `tk` (a
keyframe with `0 < time < duration`) and a joint position `P(t)`:
`vBefore = (P(tk - delta) - P(tk - 2 delta)) / delta`,
`vAfter = (P(tk + 2 delta) - P(tk + delta)) / delta`. The peak joint speed is
`peakJointSpeed` of the 10 ms sampling of the same movement.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `WUJI_QISHI`, each inner keyframe, all 22 joints | `abs(P(tk + delta) - P(tk - delta)) < 1e-5` m; `abs(vAfter - vBefore) < 0.01 * peakJointSpeed`; the peak speed is above 0.05 m/s (guard) and the number of inner keyframes is at least 3 |
| b | normal | `TEST_WAVE`, the 5 inner keyframes (1, 1.5, 2, 2.5, 3 s) | the same bounds, the peak speed above 0.5 m/s |
| c | normal | channel level: `interpolateChannel` on keys `(0,0) (1,10) (3,50)` | value at 0, 1, 3 equals 0, 10, 50 within 1e-12; derivative at t = 1 (central difference, step 1e-6) is `(50 - 0) / (3 - 0)` = 16.6667 within 1e-5; derivative just after t = 0 is within 1e-5 of 0 (zero tangent at the first key), and at t = 3 too |
| d | edge | `interpolateChannel` | keys `(0,0) (1,1)`: at 0.25 `0.15625`, at 0.5 `0.5`, at 0.75 `0.84375` within 1e-12; before the first key the first value; after the last key the last value; one key: that value everywhere; no key: 0 |
| e | edge | keys `(0,0) (1,10) (2,20)` | the tangent at t = 1 is 10 per second (central difference within 1e-5) |

### FIGURE-6.2: No jumps between samples

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `sampleMovement(WUJI_QISHI, skeleton, 0.001)`, 12001 samples at 12 s (asserted from `sampleTimes`) | for every joint and every pair of consecutive samples, the distance moved is at most 0.002 m (the maximum found is reported in the failure message) |
| b | edge | the same samples, the knee joints and the ankles in particular (the straight-leg singularity of design Risks) | the same bound; the knee flexion never falls below 5 degrees (case c of FIGURE-5.3) |
| c | edge | `solveTwoBoneIk` for a target moving from 0.90 to 1.0 of full reach and beyond, in steps of 0.001 of the reach | every angle is finite; the knee flexion decreases monotonically to 0 within 1e-6 degrees and stays 0 beyond full reach; no step changes the ankle's reach error above 1e-9 below full reach |

`TEST_WAVE` is not held to 2 mm per ms: the spec asks that bound of Wuji only,
and the wave's fastest arm swing is close to it (about 1.8 mm per ms).

### FIGURE-7.1: Planted feet do not slide

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`, `skeleton/ik.test.ts`,
`movements/test-wave.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `sampleMovement(WUJI_QISHI, skeleton, 0.01, keyframe times)`; `leftAnkle`, `rightAnkle`, `leftToe`, `rightToe` | in every sample, each is within 0.001 m of its position at t = 0 |
| b | edge | the time-0 pose | the four positions equal their rest-pose positions within 1e-6 m (the target `'rest'`); both toes at y = 0 within 1e-6 |
| c | edge | a planted foot's orientation | the ankle's world orientation in every sample equals the identity within 1e-9 (the foot stays flat, toe to +z) |
| d | normal (ik) | rest pose with root `(0.05, -0.10, 0.02)`; goal: left leg, `target` the rest left ankle, `pole` (0,0,1), `endRotation` identity | the left ankle is at the target within 1e-9; its world orientation is the identity within 1e-9; the knee is on the pole side: `dot(kneePerp, pole) > 0.01`, where `kneePerp` is the part of `knee - hip` perpendicular to `target - hip`; the knee rotates about its hinge axis only (the other two Euler angles 0 within 1e-9); every other joint rotation and the root equal the input exactly (`toEqual`); the input pose is not changed |
| e | edge (ik) | target exactly at full reach (`L1 + L2` from the hip, straight down) | the ankle reaches it within 1e-9; the knee flexion is 0 within 1e-6 degrees; all angles are finite |
| f | edge (ik) | target 0.3 m beyond full reach | the leg is straight (knee flexion 0 within 1e-6); the ankle lies on the line from the hip to the target at distance `L1 + L2` within 1e-9; all finite |
| g | edge (ik) | pole (0,0,-1); pole (0,0,5) | with -z the knee is on the back side; with (0,0,5) the result equals that of (0,0,1) within 1e-9 (the pole's length is irrelevant) |
| h | edge (ik) | `endRotation` a 90 degree turn about y; `pelvis: { y: 20 }` rotated beforehand | the ankle reaches the target within 1e-9 and its world orientation equals `endRotation`; the toe is at `ankle + R * rest toe offset` within 1e-9 |
| i | edge (ik) | 500 targets from `mulberry32(7)`, each at 0.15 to 0.99 of full reach in a random direction below the hip, a pole at least 20 degrees off the hip-to-target line | the ankle reaches each target within 1e-9 |
| j | normal (wave) | `TEST_WAVE`: left ankle and left toe at every 10 ms sample, and the right ankle | the left ankle and toe are within 1e-6 m of the rest positions; the right ankle equals `rest + root(t)` within 1e-9 (the unplanted leg follows the pelvis, so it also shows the right foot has no constraint) |

A pole parallel to the hip-to-target line is outside the solver's contract
(`types.ts`), so no case feeds it.

### FIGURE-7.2: Nothing below the ground

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `sampleMovement(WUJI_QISHI, skeleton, 0.01)` | the lowest y of the 22 joints over the 1201 samples is at least -1e-6 |
| b | edge | the same samples | the planted toes stay at y within 1e-6 of 0 (the feet are on the ground, not floating); the failure message names the joint and time of the lowest point |

### FIGURE-7.3: The body lowers with bent knees

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`.

The end of the knee bend is `WUJI_QISHI_PHASES.lowered`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | pose and joints at `t = 0` and `t = lowered` | the pelvis y at `lowered` is lower than at 0 by at least 0.03 m and at most 0.30 m; `kneeFlexionDeg` of both knees is larger at `lowered` than at 0 by more than 1 degree (FIGURE-8.1 asks 10) |
| b | edge | the same at `peak` | the pelvis at `peak` is higher than at `lowered` by at least 0.01 m (the body sinks in phase 3, not phase 2) |
| c | failure | the pelvis lowering while the feet stay planted | the case-a poses also meet FIGURE-7.1 a at `lowered` (both ankles within 0.001 m of their time-0 position) |

### FIGURE-8.1: The phases happen in order

Implemented by: T7. Files: `movements/wuji-qishi.test.ts`.

"Hand" is the `handTip` joint. `hip`, `shoulder`, `chest` and `pelvis` are the
joints of the same side or the body at the same time as the hand. A velocity is
the speed of one joint, by the backward difference
`abs(P(end) - P(end - 1e-4)) / 1e-4`, in m/s.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `WUJI_QISHI_PHASES` | `start` = 0; `0 < peak < lowered < end`; `end` equals the duration; the duration is a multiple of 0.01 and between 10 and 14 |
| b | normal | time 0, each hand | `y <= hip.y - 0.05` (below the hips); `abs(x)` between 0.10 and 0.40 and on its own side; `abs(z - pelvis.z) <= 0.12` (beside the body) |
| c | normal | time `peak`, each hand | `z - chest.z >= 0.20` (in front of the chest); `abs(y - shoulder.y) <= 0.10` (within 10 cm of shoulder height); `abs(x - shoulder.x) <= 0.15` |
| d | normal | time `lowered` | each hand `y <= chest.y - 0.10` (below the chest); `kneeFlexionDeg` of each knee at least 10 degrees more than at time 0 |
| e | normal | time `end`, all 22 joints | speed at most 0.001 m/s for every joint (zero velocity at the end) |
| f | edge | hand heights over the phases | hand `y` at `peak` is at least 0.30 m above its `y` at 0; at `lowered` at least 0.30 m below its `y` at `peak`; the knee flexion at `peak` is at most its flexion at 0 plus 5 degrees (the knees bend in phase 3) |
| g | edge | `evaluate` beyond the ends | `evaluate(end + 1)` equals `evaluate(end)` and `evaluate(-1)` equals `evaluate(0)` (`toEqual`) |

### FIGURE-9.1: Play advances time

Implemented by: T11 (e2e); T7 (unit on the playback, extra to its Covers).
Files: `e2e/playback.spec.ts`, `animation/playback.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | load; `readTime` is 0; click `Play`; read `data-time` at four moments 300 ms apart | the `Play` button's name becomes `Pause`; the readings are strictly increasing; the last exceeds the first by at least 0.5 within 6 s; each Timeline slider value is within 0.05 of the readout at the same moment |
| b | normal (e2e) | `shot` at time 0 (paused); select `2` in `Speed`; click `Play`; poll until `readTime` is at least `WUJI_QISHI_PHASES.peak`; click `Pause`; `settle`; `shot` | `imageDiff(first, second, 24)` is at least 500: the figure moved |
| c | normal (unit) | `createPlayback(TEST_WAVE)`; `getSnapshot()` | `{ time: 0, duration: 4, speed: 1, playing: false }`; the snapshot is frozen |
| d | normal (unit) | `play()`, then `advance(500)` | time 0.5, playing true; the listener was called once for `play()` and once for `advance` |
| e | edge (unit) | calls that change nothing: `pause()` when paused, `seek` to the current time, `setSpeed` to the current speed, `advance(0)`, `advance(-5)` while playing, `advance(100)` while paused | no listener call, `getSnapshot()` returns the same object as before |
| f | edge (unit) | `getSnapshot()` twice with no change; once after `advance` while playing | the same object twice; a new frozen object after the change; `subscribe` returns a function that stops further calls |
| g | edge (unit) | `seek(-3)`, `seek(99)` on duration 4 | time 0; time 4; `playing` unchanged by the seek |

### FIGURE-9.2: Pause and resume

Implemented by: T11; T7 (unit, extra).
Files: `e2e/playback.spec.ts`, `animation/playback.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | `Speed` 2; click `Play`; poll until `readTime >= 2`; click `Pause`; `settle`; record the `data-time` string `tp` and `shot` 1; wait 1000 ms; read `data-time` and `shot` 2 | the strings are equal; `imageDiff(shot1, shot2, 2) <= 20`; the button's name is `Play` |
| b | normal (e2e) | then click `Play`; read `data-time` immediately and every 100 ms for 1 s | no reading is below `tp`; the first reading is at most `tp + 1.0` (it continues, it does not restart); the last exceeds `tp` by at least 0.3 (at speed 2 or more) |
| c | edge (e2e) | click `Pause` and `Play` five times in quick succession | no reading is ever below the reading before it |
| d | normal (unit) | `play()`, `advance(1000)`, `pause()`, `advance(1000)`, `play()`, `advance(500)` on `TEST_WAVE` | time 1.0 after the pause and still 1.0 after the second advance; 1.5 at the end |

### FIGURE-9.3: Restart

Implemented by: T11; T7 (unit, extra).
Files: `e2e/playback.spec.ts`, `animation/playback.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | `pauseAt(4)`; speed 1; click `Restart`; poll `readTime` | within 1 s every reading is below 1.0 (a reading of 4 or more means no restart); the `Pause` button is shown (it plays); readings then increase |
| b | edge (e2e) | while playing, click `Restart` | the readout falls back to below 1.0 and the button's name stays `Pause` |
| c | edge (e2e) | the movement at its end (Timeline `setRange` to its `max`), button `Play` shown; click `Restart` | plays from 0: readings below 1.0 and increasing, `Pause` shown |
| d | normal (unit) | `seek(3)`, `restart()` | time 0, playing true (exactly, `toBe(0)`); one listener call |
| e | edge (unit) | `restart()` at the end, while playing, while paused | always time 0 and playing true |

### FIGURE-9.4: Speed

Implemented by: T7 (unit); T11 (e2e smoke, extra).
Files: `animation/playback.test.ts`, `e2e/playback.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `createPlayback(WUJI_QISHI)`, `setSpeed(0.5)`, `play()`, 60 calls of `advance(1000 / 60)` | time is 0.5 within 1e-9 (the spec allows one frame, about 8 ms at this speed; an implementation that is exact is held to exact) |
| b | normal | the same for speeds 0.25, 1, 2 | 0.25, 1, 2 within 1e-9 |
| c | edge | `play()`, `advance(1000)` at speed 1, `setSpeed(0.5)`, `advance(1000)` | time 1.5: the speed applies from the change on; time was kept by `setSpeed` |
| d | edge | step sizes | 30 steps of 1000 / 30 ms, 144 steps of 1000 / 144 ms, and one step of 1000 ms at speed 0.5 all give 0.5 within 1e-9 |
| e | edge | paused: `advance(1000)`; playing with `advance(-1000)` and `advance(0)` | time unchanged |
| f | normal (e2e) | `pauseAt(0)`; select `2`; click `Play`; read `data-time` and the page's `performance.now()` in the same `evaluate`, wait 1500 ms, read both again; click `Pause`; repeat at `0.5` from `pauseAt(0)` | the speed `(t2 - t1) / ((n2 - n1) / 1000)` is within 15 % of 2 and of 0.5; the ratio of the two speeds is between 3.4 and 4.6 |

### FIGURE-9.5: Scrub

Implemented by: T11. Files: `e2e/playback.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `setRange(Timeline, 4.5)` while paused; `settle` | `data-time` is `"4.50"`; the output text starts with `4.5 / `; the Timeline's value is 4.5 |
| b | normal | `pauseAt(4.5)`, `shot` A; `pauseAt(9)`, `shot` B; `pauseAt(4.5)`, `shot` C | `imageDiff(A, C, 2) <= 20` (two scrubs to the same t draw the same image); `imageDiff(A, B, 24) >= 300` (a different t draws a different pose) |
| c | edge | load, `shot` at time 0; `pauseAt(4.5)`; `pauseAt(0)`, `shot` | equal to the first within `imageDiff(.., 2) <= 20` (the pose at 0 is the same however it is reached) |
| d | edge | `setRange(Timeline, max)` where `max` is the slider's `max` attribute | `data-time` equals `max` with two decimals; the button's name is `Play` (stopped at the end) |
| e | edge | while playing at speed 1, `setRange(Timeline, 2)` | the button's name stays `Pause`; within 1 s the reading is between 2.0 and 3.5 (a seek keeps playing) |
| f | failure | `setRange(Timeline, 0)` when already at 0 | no error; `data-time` `"0.00"` |

### FIGURE-9.6: End of the movement

Implemented by: T7 (unit); T11 (e2e smoke, extra).
Files: `animation/playback.test.ts`, `e2e/playback.spec.ts`.

The cases run for both `WUJI_QISHI` and `TEST_WAVE` (`describe.each`); `D` is
the movement's duration.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `play()`, then `advance` in frames of 1000 / 60 ms until the sum is past `D` | time is exactly `D` (`toBe(D)`) and `playing` is false; further `advance(500)` leaves them; `evaluate` at the playback time equals `evaluate(movement, skeleton, D)` (`toEqual`) |
| b | normal | at the end, `play()` | time exactly 0 and `playing` true |
| c | edge | `advance(1000 * D - 1)` then `advance(1)` | time `D`, stopped (within 1e-9); before the second call still playing |
| d | edge | one `advance(10 * 1000 * D)` | time `D` exactly, stopped (overshoot clamps) |
| e | edge | `seek(D)` while playing, then `advance(1)` | time `D`, `playing` false (a seek to the end ends playback at the next advance) |
| f | edge | `seek(D)` while paused, then `play()` | time 0, playing true (Play at the end restarts) |
| g | edge | `seek(D)` while paused, then `advance(100)` | time `D`, `playing` false, no listener call |
| h | normal (e2e) | `Speed` 2; `pauseAt(0)`; click `Play`; poll (timeout 15 s) `readTime` until it equals the Timeline's `max` | the button's name becomes `Play` (it stopped at the end); the readout stays at the max for 500 ms; click `Play`: the readout drops below 1.0 within 1 s and rises |

### FIGURE-10.1: Horizontal orbit

Implemented by: T11 (e2e); T10 (unit, extra to its Covers).
Files: `e2e/camera.spec.ts`, `render/view.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | `pauseAt(0)`; for azimuth 0, 45, 90, 135, 180, 225, 270, 315, 359 `setRange(Rotation, a)`, `settle`, `figureBounds` of `shot` | for every azimuth: `centerX` within 6 % of the image width of the image centre (the camera looks at the figure); `top` and `bottom` within 4 % of the image height of their values at azimuth 0 (a fixed height); `width(0) >= 1.15 * width(90)`; `width(180)` within 8 % of `width(0)`; `width(270)` within 8 % of `width(90)`; `width(359)` within 8 % of `width(0)` |
| b | normal (e2e) | `pauseAt(0)`; a left-button drag on the canvas of `dx = clientHeight / 4` px (many steps) | the Rotation slider's value is at a circular distance of 90 degrees +/- 4 from 0 (`min(v, 360 - v)`); `OrbitControls` turns by `360 * dx / clientHeight` degrees |
| c | edge (e2e) | from the state of case b, drag by `dx = clientHeight` px | the slider's value is within 4 degrees of the value before (a full turn) |
| d | edge (e2e) | `pauseAt(0)`, `shot` A; a vertical drag of 150 px; `settle`; `shot` B | `imageDiff(A, B, 24) <= 50` (the polar angle is fixed, so no tilt, and no pan or zoom); the Rotation value is unchanged |
| e | edge (e2e) | focus the Rotation slider at 90, press `ArrowRight` | its value is 91; the picture changed (`imageDiff >= 50`) |
| f | normal (unit) | stubs, start azimuth 0; record `h0` = `camera.y - target.y` and `r0` = the horizontal distance to `target`; for azimuths 0 to 359 in steps of 1 (`setAzimuth(a)`) | `camera.x - target.x = r0 sin(a)` and `camera.z - target.z = r0 cos(a)` within 1e-9; `camera.y - target.y = h0` within 1e-9; the camera's forward direction is towards the target within 1e-6 (`controls.update()` was called); `getAzimuth()` equals `a` within 1e-9; `h0 > -0.5`, `r0` between 2 and 8 |
| g | edge (unit) | `setAzimuth(-90)`, `setAzimuth(360)`, `setAzimuth(725)`, `setAzimuth(359.5)` | `getAzimuth()` is 270, 0, 5, 359.5 (within 1e-9); `onAzimuthChange` values are in `[0, 360)` |
| h | edge (unit) | the controls stub: move the camera to azimuth 200 and `emit('change')` | `onAzimuthChange` called with 200 within 1e-6; one frame is requested; `emit('start')` and `emit('end')` request none |
| i | edge (unit) | the stub controls after creation | `minPolarAngle === maxPolarAngle` and between 0 and pi (exclusive); `enablePan` and `enableZoom` false; `target.x` and `target.z` are 0 within 1e-9 and `target.y` is between 0 and `height` |

### FIGURE-10.2: Presets

Implemented by: T11 (e2e); T10 (unit, extra).
Files: `e2e/camera.spec.ts`, `render/view.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | `pauseAt(0)`; click `Front`, `Side`, `Rear`; read the Rotation value | 0, 90, 180 |
| b | normal (e2e) | for each preset, `shot` after the click and `shot` after `setRange(Rotation, 0 / 90 / 180)` | `imageDiff(.., 2) <= 20` (the preset and the slider reach the same azimuth) |
| c | edge (e2e) | the three presets in order and in reverse, and from azimuth 200 and 340 set by the slider | the value is always 0, 90 or 180 as pressed |
| d | edge (e2e) | the width pattern of FIGURE-10.1 a | `width(front) >= 1.15 * width(side)`; `width(rear)` within 8 % of `width(front)` |
| e | normal (unit) | stubs; `preset('front')`, `'side'`, `'rear'` | `getAzimuth()` 0, 90, 180 within 1e-9; the camera is at `target + (0, h0, r0)`, `(r0, h0, 0)`, `(0, h0, -r0)` within 1e-9 (the side preset looks at the figure's left, +x) |

### FIGURE-10.3: The camera leaves the figure alone

Implemented by: T11 (e2e), T10 (unit).
Files: `e2e/camera.spec.ts`, `render/view.test.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (e2e) | `Speed` 1, click `Play`; while playing, in turn: `setRange(Rotation, 90)`, click `Side`, click `Rear`, a drag on the canvas, click `Front`; read `data-time` before and after each action | the readings never decrease; the last exceeds the first by at least 0.8 over 2 s; the button's name stays `Pause` |
| b | normal (e2e) | `pauseAt(6)`, press `Front`, `shot` A; then `setRange(Rotation, 137)`, `setRange(Rotation, 271)`, `Side`, `Rear`, a drag, `Front`; `settle`; `shot` B | `imageDiff(A, B, 2) <= 50` (the same pose seen from the same side); `data-time` is `"6.00"` throughout |
| c | normal (unit) | stubs; `playback = createPlayback(WUJI_QISHI)`; `onFrame` = `playback.advance(dtMs)` then `view.setPose(forwardKinematics(skeleton, evaluate(...playback.time)))`; `playback.play()`; `view.setAnimating(true)`. Run A: 120 ticks of 1000 / 60 ms. Run B: the same, but with `setAzimuth(90)` before tick 20, `preset('rear')` before 40, a controls `change` after moving the camera by 30 degrees before 60, `preset('front')` before 80, `setAzimuth(-45)` before 100 | the playback time is equal in A and B (`toBe`), and equals `119 * (1000 / 60) / 1000` within 1e-9 (the first frame's `dtMs` is 0); `evaluate(movement, skeleton, time)` is equal (`toEqual`); the `matrixWorld.elements` of every scene object that is not a light are equal (`toEqual`); `playback.playing` is true throughout; `render` was called 120 times in both |
| d | edge (unit) | the transforms given to `setPose` are `deepFreeze`d, and a deep clone is taken before the call | no exception after camera changes; the transforms still equal the clone (the view reads and never mutates them) |

### FIGURE-11.1: Same pose at any frame rate

Implemented by: T7. Files: `animation/playback.test.ts`.

For `WUJI_QISHI` and `TEST_WAVE`; the pose is `evaluate(movement, skeleton,
playback.time)`. The step counts below keep the sum at `T` ms.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `T` = 3000 ms: 90 steps of 1000 / 30, 180 of 1000 / 60, 432 of 1000 / 144 | the three times agree within 1e-9 s; `maxPoseDifference` between each pair is at most 1e-9 |
| b | normal | `T` = 1500 ms (`TEST_WAVE`) and 6000 ms and 9000 ms (`WUJI_QISHI`), the same three step sizes | the same bounds |
| c | edge | an irregular sequence of steps (16, 17, 33, 5, 8, 250, 1, 99 ms, repeated until the sum is 3000 ms, the remainder as the last step) | the same bounds against the 1000 / 60 result |
| d | edge | the pose at `T` reached by `advance` and by `seek(T / 1000)` | `maxPoseDifference` at most 1e-9 |
| e | edge | `evaluate` is a pure function of `t`: `evaluate(a)`, `evaluate(b)`, `evaluate(a)` | the first and third are equal (`toEqual`); the movement and skeleton, `deepFreeze`d first, cause no exception |
| f | edge | speed 0.5 with 3000 ms in 1000 / 60 steps, and speed 1 with 1500 ms | the same time within 1e-9 |

### FIGURE-12.1: Same width in CSS pixels

Implemented by: T11. Files: `e2e/density.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | project `chromium` only: two contexts from `browser.newContext`, the same 1280 by 720 viewport, `deviceScaleFactor` 1 and 2; in each, `goto('/')` and wait for the first frame, `pauseAt(0)`, `shot`; widths `w1`, `w2` from `shankWidthCss(png, dsf)` | the canvas boxes are equal in the two contexts (within 0.5 px); the image width of the second is twice the first; `abs(w1 - w2) <= 1.0` |
| b | edge | the same | `w1` and `w2` are at least 6 CSS px and at most 40 (a one-device-pixel line would pass the difference test at 0.5 px, so the width must also be a real width) |
| c | edge | the measure on the same screenshot at its two scales | `shankWidthCss` finds at least 5 rows with two runs at both ratios |
| d | normal | both projects: `canvas.width` and `canvas.clientWidth` and `window.devicePixelRatio` | `canvas.width` equals `floor(clientWidth * devicePixelRatio)`, likewise the height; the screenshot's width is `clientWidth * devicePixelRatio` |

### FIGURE-12.2: Pixel ratio change without resize

Implemented by: T10 (unit); T11 (e2e, extra).
Files: `render/view.test.ts`, `e2e/density.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal (unit) | stubs: ratio 1, size 800 by 600; after creation | the last `setPixelRatio` argument is 1; the last `setSize` call is `(800, 600, false)`; the canvas buffer is 800 by 600; `matchMedia` was called once with `(resolution: 1dppx)`; that list has one `change` listener |
| b | normal (unit) | idle after the first frame; set `ratio = 2`; call the registered `change` listener; the size does not change | `setPixelRatio(2)` was called and `setSize(800, 600, false)` after it; the buffer is 1600 by 1200; the CSS size (`style`) was never set by the view; `pendingCount` is 1 and one `tick` draws exactly one frame (render count +1) |
| c | edge (unit) | the same change | `matchMedia` was called with `(resolution: 2dppx)`; the old list has no listener left; the new one has one |
| d | edge (unit) | ratio 1.25 | buffer 1000 by 750 (`floor`); the query is `(resolution: 1.25dppx)`; ratio 1.5 gives `(resolution: 1.5dppx)` |
| e | edge (unit) | ratio 1 to 2 to 1.5 in turn, each followed by its listener | after each change exactly one list has an active listener and it matches the current ratio; no listener accumulates |
| f | edge (unit) | a resize with no ratio change: `size = { width: 1024, height: 768 }`, `observer.fire()` | `setSize(1024, 768, false)`; the buffer is 1024 by 768; `camera.aspect` is 1024 / 768 within 1e-9 and `projectionMatrix.elements[5] / elements[0]` equals it (`updateProjectionMatrix` ran); one frame |
| g | edge (unit) | `size = { width: 1, height: 1 }` (the smallest `measure` returns) | `setSize(1, 1, false)`, `camera.aspect` 1, no exception |
| h | failure (unit) | after `dispose()`, call the old listeners and `observer.fire()` | no `setPixelRatio`, `setSize` or `render` call is added |
| i | normal (e2e) | `density.spec.ts`; `canvas.clientWidth` is `cw`; a CDP session `Emulation.setDeviceMetricsOverride` with the same 1280 by 720 and `deviceScaleFactor` 2, then 1.5, then 1 | for each, `expect.poll` finds `canvas.width === floor(cw * ratio)` within 2 s; `clientWidth` is still `cw`; the canvas is not blank (segment count at its minimum): a frame was drawn |

### FIGURE-13.1: A second movement plays

Implemented by: T7. Files: `movements/test-wave.test.ts`,
`animation/evaluate.test.ts`, `animation/playback.test.ts`, `layers.test.ts`.

The playback cases of FIGURE-9.6 and FIGURE-11.1 already run for both
`WUJI_QISHI` and `TEST_WAVE` (`describe.each`, same assertions, the movement's
own `duration`); case d repeats the contract under this ID.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `evaluate(TEST_WAVE, skeleton, t)` at t = 0, 0.5, 1, 1.25, 1.5, 2, 4 | `rightShoulder.z` is 0, -40, -90, -77.5, -60, -90, 0 within 1e-9; `pose.root` at 0 and 4 is `(0, -0.03, 0)`, at 2 `(0.03, -0.05, 0)`, within 1e-9; all 22 joints are present in `pose.rotations` and every unkeyed angle is 0. In addition `root` at t = 1 and t = 3 is `(0.015, -0.04, 0)` within 1e-9 |
| b | normal | the right hand tip at t = 1 | `world.rightHandTip` equals `restRightShoulder + root(1) + rotZ(restRightHandTip - restRightShoulder, -90)` within 1e-9 (the arm is out to the side, outward is -x) |
| c | normal | the left leg at 401 samples | the left ankle and toe are at their rest positions within 1e-6 (case j of FIGURE-7.1) |
| d | normal | `createPlayback(TEST_WAVE)`: `play()`, `advance(1000)`, `seek(2.5)`, `advance(10000)`, `play()` | plays (time 1 after the first advance); scrubs (time 2.5, `playing` unchanged by `seek`); stops at the end (time exactly 4, playing false, pose equals `evaluate(4)`); `play()` restarts at 0 |
| e | edge | a movement on a different skeleton: three joints `base` (root, offset (0,1,0)), `arm` (offset (0,0.5,0), `z` limits -90 to 90), `tip` (offset (0,0.5,0)); the movement keys `arm.z` at 0, 60, 0 at t = 0, 1, 2 and `arm.z` 120 at t = 3 (`duration` 3) | `evaluate` returns `arm.z` 60 at t = 1 within 1e-9; `forwardKinematics` puts `tip` at `(-0.4330127019, 1.75, 0)` within 1e-9; at t = 3 `arm.z` is 90 (clamped); the engine plays it with no change (it is generic over the joint names) |
| f | failure | static scan (as in FIGURE-14.1): code of the non-test files `animation/*.ts`, `skeleton/skeleton.ts`, `skeleton/limits.ts`, `skeleton/ik.ts`, with comments and strings removed | none contains `wuji`, `qishi`, `wave` or `taichi` (case-insensitive), and none imports from `../movements/` |
| g | edge | static scan of every non-test file under `app/src/`, outside `movements/` and `testing/` | none imports `test-wave` (the test movement is not shipped) |

### FIGURE-14.1: Layers stay pure

Implemented by: T7. Files: `layers.test.ts`.

The scanner `scanSource(source)` reads one file and returns the module
specifiers of its imports (`import ... from 'x'`, `import 'x'`, `import('x')`,
`export ... from 'x'`, `require('x')`) and the forbidden global names found in
code. Comments and the contents of string and template literals are blanked
before the global names are searched; import specifiers are read from the
strings of import statements. Forbidden names, as whole words not preceded by a
dot: `window`, `document`, `navigator`, `HTMLElement`, `HTMLCanvasElement`,
`requestAnimationFrame`, `cancelAnimationFrame`, `ResizeObserver`, `matchMedia`.
The files are every `.ts` and `.tsx` under `app/src/math/`, `skeleton/`,
`animation/` and `movements/`, tests included, read with `node:fs` from paths
built from `import.meta.url`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | the four folders | at least 20 files are found (guard); none has an import specifier equal to `three` or starting with `three/`; none has a forbidden global name in code |
| b | normal | the layering of design.md | the specifiers of `math/` files are relative to `math/` only; `skeleton/` files import only `../math/` and `./`; `animation/` only `../math/`, `../skeleton/`, `./`; `movements/` only `../math/`, `../skeleton/`, `../animation/`, `./`; the only package imports allowed are `vitest` and `node:` modules, and only in `*.test.ts` files |
| c | normal | the first 5 lines of every `*.test.ts` file in the four folders | contain `// @vitest-environment node` |
| d | normal | `layers.test.ts` itself, at run time | `typeof window` and `typeof document` are `'undefined'` (the tests run in the node environment) |
| e | edge | scanner self-check on fixture strings. It reports: `import * as T from 'three'`; `import type { Scene } from 'three'`; `import('three')`; `export * from "three/addons/controls/OrbitControls.js"`; `const w = window.innerWidth`; `document.createElement('canvas')`; `x instanceof HTMLElement` | each is reported (specifier `three` or `three/addons/...`, or the global's name) |
| f | edge | scanner self-check, not reported: `// uses window`; `/* document */`; `const s = 'window'`; `` `${a} document` ``; `const windowSize = 3`; `import { a } from './three-things'`; `foo.document` | nothing is reported |

### FIGURE-15.1: Idle draws nothing

Implemented by: T10 (unit); T11 (e2e, extra).
Files: `render/view.test.ts`, `e2e/playback.spec.ts`.

In all unit cases of FIGURE-15 `vi.useFakeTimers()` is on, so a `setTimeout` or
`setInterval` fallback would show up as a draw.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `createView` with the stubs, `onFrame` counting calls | right after creation: `pendingCount` 1 and render count 0 (the first frame is requested, not drawn); after one `tick`: render count 1, `onFrame` called once with `dtMs` 0, `pendingCount` 0 |
| b | normal | then `runFor(1000)` and `vi.advanceTimersByTime(1000)` | render count still 1; `requestCount` still 1; `pendingCount` 0; `onFrame` still called once |
| c | edge | `setAnimating(true)`, then 60 `tick`s of 1000 / 60 | render count is 1 + 60 (one per tick); `dtMs` of each is 1000 / 60 within 1e-9, except the first after idle, which is 0 |
| d | edge | `setAnimating(false)` with a request pending, then `tick` three times | the first draws exactly one frame (the pending one) and requests none; the next two draw nothing; `pendingCount` 0 |
| e | edge | controls `emit('start')`, `emit('end')` | no frame is requested; `emit('change')` three times before one `tick` draws one frame |
| f | normal (e2e) | `page.addInitScript` wraps `requestAnimationFrame` to count calls in `window.__rafCount`; `goto('/')`; wait until the first frame is drawn; `waitForTimeout(250)`; read the count; `waitForTimeout(1000)`; read it again | the two counts are equal (paused, camera still: no request) |
| g | edge | animating; `onFrame` throws once | the error propagates, the next frame is still requested, and the loop goes on (added at Review) |
| h | edge | animating; `onFrame` throws on every frame | the first error still requests a frame; the second in a row requests none, so the error does not repeat at frame rate (added at Review) |

### FIGURE-15.2: Changes draw one frame

Implemented by: T10 (unit); T11 (e2e, extra, for the app wiring of the scrub).
Files: `render/view.test.ts`, `e2e/playback.spec.ts`.

"Idle" is the state after the first frame was drawn and nothing is pending.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | idle view; for each of `setPose(transforms)`, `setAzimuth(45)`, `preset('side')`, `requestFrame()`, a resize (`size` changed, `observer.fire()`), a ratio change (`ratio` changed, list listener called), a controls `emit('change')` | right after the call `pendingCount` is 1 and nothing is drawn yet; one `tick` draws exactly one frame (render count +1, `onFrame` +1); a second `tick` draws none; `pendingCount` 0 |
| b | edge | idle; `setPose`, `setAzimuth(10)`, `preset('rear')`, a resize and `requestFrame()` all before the next tick | `requestCount` rises by 1 only; one tick draws one frame |
| c | edge | `preset('front')` while the azimuth is already 0 | exactly one frame is requested and drawn |
| d | edge | `onFrame` itself calls `view.setPose(...)` and `view.setAzimuth(30)` | they are drawn in that frame (render count +1) and request no further frame: `pendingCount` 0 after the tick |
| e | edge | idle for 1000 ms (`runFor(1000)`), then `setPose` and `tick` | that frame's `dtMs` is 0 (a pause in drawing is never a jump in playback time) |
| f | normal (e2e) | `addInitScript` as in FIGURE-15.1 f; no `settle`, only `waitForTimeout(250)` between steps; idle; `setRange(Timeline, 3)` | `__rafCount` rises by exactly 1 |
| g | edge (e2e) | the same for `setRange(Rotation, 120)` and a click on `Side` | each rises by exactly 1 |
| h | edge (e2e) | the same for `page.setViewportSize` to 1100 by 700 | rises by 1 or 2 (the observer may fire twice) and the count is stable 250 ms later |
| i | edge | animating; ticks of 1000/60 ms, then ticks of 10 000 ms (a hidden tab), 125 ms and 250 ms | the frame steps are 1000/60, 250, 125 and 250: a gap is capped, and a slow device keeps real time down to 4 frames a second: a gap never becomes a jump in playback time (added at Review) |

### FIGURE-15.3: Dispose releases resources

Implemented by: T10. Files: `render/view.test.ts`.

Before `dispose()` the test collects every geometry and material of the scene
(`scene.traverse`; a material may be an array) and listens to their `dispose`
events (a Three.js geometry or material dispatches `dispose` from `dispose()`,
which needs no WebGL). It records the fake canvas, controls, media query lists
and the observer. Several frames are drawn first, so that a frame is also
pending.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `setAnimating(true)`, one tick, then `view.dispose()` | `pendingCount` 0 (the pending request was cancelled: `cancelCount` at least 1); further `tick`s draw nothing; after `dispose`, `setPose`, `setAzimuth`, `preset`, `requestFrame`, `setAnimating(true)` add no request and no render |
| b | normal | the collected objects | at least 10 distinct geometries and at least 3 distinct materials were collected (guard); every one received a `dispose` event |
| c | normal | the stubs | `controls.dispose` called once; renderer `dispose` once and `forceContextLoss` once |
| d | normal | listeners | every `(type, listener)` added to the fake canvas, the stub controls and the media query lists is removed (the active maps are empty); the resize observer's `disconnect` was called (once) |
| e | edge | `dispose()` twice | the second changes nothing: counts of every call are as after the first; no exception |
| f | edge | `dispose()` called inside `onFrame` | that frame does not call `render`; nothing is pending afterwards |
| g | failure | `createRenderer` throws `new Error('no webgl')`; `BufferGeometry.prototype.dispose` is spied | `createView` throws that same error; the fake canvas and controls have no active listener; no observer was left connected; `pendingCount` 0; the geometries it made were disposed (the spy was called at least once) |

### Supporting cases without a scenario: the math layer

Implemented by: T7. Files: `math/vec3.test.ts`, `math/quat.test.ts`. Names
start with `math:`. They give forward kinematics trustworthy building blocks;
the function names are T4's.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | vectors: add, subtract, scale, dot, cross, length, normalise on `(1,2,3)` and `(-2,0.5,4)` | the closed-form results within 1e-12; `cross((1,0,0), (0,1,0))` is `(0,0,1)` |
| b | edge | normalise `(0,0,0)` | `(0,0,0)`, not NaN |
| c | normal | quaternion from Euler XYZ: `(90,0,0)` rotates `(0,1,0)` to `(0,0,1)`; `(0,90,0)` rotates `(0,0,1)` to `(1,0,0)`; `(0,0,90)` rotates `(1,0,0)` to `(0,1,0)` | within 1e-12 |
| d | normal | the XYZ order: `(90,90,0)` rotates `(0,1,0)` to `(0,0,1)` (a Z, Y, X order would give `(1,0,0)`) | within 1e-12 |
| e | edge | composition and inverse | `q * conj(q)` is the identity within 1e-12; the product of unit quaternions has length 1 within 1e-12 |
| f | edge | Euler to quaternion and back for `(30,-45,60)` and for `y = 90` (gimbal lock) | the first returns the same angles within 1e-9; at `y = 90` the angles may differ, but the quaternion built from them equals the original within 1e-9 |
