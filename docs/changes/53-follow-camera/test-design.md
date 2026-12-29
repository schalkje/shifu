# Test design: Camera that follows a travelling figure

Part of the [change folder for #53](design.md).

The cases the unit tests must cover, and what T3 (the view) and T4 (the tests)
must agree on. T4 writes them in `app/src/render/view.test.ts` (Vitest, `node`,
the stubs there). There are no new end-to-end tests.

## Shared fixtures and conventions

### The pelvis and the target

- The **pelvis** P is `(x, z)` of `transforms.pelvis.position` as given to
  `setPose`: the root joint, in the figure's own, unmirrored world. Its y is
  ignored.
- The view keeps a **target** T `(x, z)` in that same world, `(0, 0)` at
  creation. On each `setPose`, with `d = hypot(P - T)`, measured over the ground
  only:
  - `d <= 0.25`: T does not change;
  - `d > 0.25`: `T = P - (P - T) * 0.25 / d`.
- The **shown target** is `controls.target = (m * T.x, 1.025, T.z)`, with `m`
  `-1` when mirrored and `1` when not.
- The camera is at `controls.target + (r sin a, h, r cos a)`, `a` the azimuth,
  `r = 4.6 sin 80°` (4.530116), `h = 4.6 cos 80°` (0.798782).
- The **ground centre** is `(0.5 * round(x / 0.5), 0, 0.5 * round(z / 0.5))` of
  the **shown** target, for both `ground` and `grid`. So it moves on Mirror when
  away from the start; the lines stay at the same places in the world.
- `setPose` and `setMirrored` update target, camera and ground at once, not at
  the next frame, and also inside `onFrame`. `setMirrored` uses the stored T and
  needs no new `setPose`. Neither calls `onAzimuthChange`.
- After `dispose`, nothing changes the target, camera, ground or fog.

### The fog

- `scene.fog` is a Three.js `Fog`; its colour is the background, from creation
  and after `setColors`.
- `grid.material.fog` is `true`. Every other material in the scene has `fog ===
  false`: the ground's and the figure's. `figure.ts` is not T3's, so `view.ts`
  sets the figure's flags.
- Three.js measures linear fog by **view depth**, not by straight distance:
  `depth(p) = -p.applyMatrix4(camera.matrixWorldInverse).z`.
- `near` and `far` are chosen in T3 by looking. Tests require only the bounds
  in FIGURE-20.4.

### Helpers and reading

- `at(x, z, rotations = {}, y = 0)`: `forwardKinematics` of the root
  `{ x, y, z }`. `T_POSE`: `leftShoulder.z = 90`, `rightShoulder.z = -90`.
  `ARMS_FORWARD`: both shoulders `x = -90`.
- Read only `controls.target`, `view.camera`, `scene.fog`, the objects `ground`,
  `grid` and `figure`. Do not count `controls.updateCount`, and read no private
  state. Ground size is `ground.geometry.parameters.width`; never write 8, T3
  may make it larger.
- Numbers are compared within `1e-9` (grid vertices `1e-6`, they are
  `Float32`). `-0` equals `0`: use a tolerance, not `toEqual`.
- **In view** (`expectInView`): update the scene's and camera's matrices; for
  every figure mesh, take the 8 corners of `geometry.boundingBox` (after
  `computeBoundingBox`), apply `matrixWorld`, `project(camera)`; all have
  `|x| <= 1`, `|y| <= 1`, `-1 <= z <= 1`.
- **Sizes**: `narrow` 390 × 599 and `wide` 1440 × 736 (the canvas at the two
  viewports), set by `env.size`, then `env.observers[0].fire()`.
- **Views**: azimuths 0, 90, 180, 235, each unmirrored and mirrored.
- Ties (`x / 0.5` ending in .5, as at T = 2.25 or 0.25) may round either way:
  there, assert only `|centre - target| <= 0.25 + 1e-9` per axis.
- Arms stretched sideways while the figure walks sideways can leave the narrow
  picture (`design.md`, Risks). No case asks for it.
- T3 is free in how it keeps the figure in view. The design allows a larger
  framed radius only while T is not `(0, 0)`; at `(0, 0)` the `camera.fov` is
  the same as before this change.

### Trial break

In `view.ts`, leave out the reflection of the target's x when mirrored.
FIGURE-20.1 b and FIGURE-20.3 c must fail. Then put it back.

## Cases

### FIGURE-20.1: The camera goes along

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | a fresh view per row; one `setPose(at(P))`, P = (2.5,0), (-2.5,0), (0,2.5), (0,-2.5), (1.5,2.0) | T = (2.25,0), (-2.25,0), (0,2.25), (0,-2.25), (1.35,1.8); target y 1.025 |
| b | normal | the rows of a, in each of the 8 views (`setAzimuth`, `setMirrored` first) | shown target `(m*T.x, 1.025, T.z)`; camera - target = `(r sin a, h, r cos a)`; `getAzimuth()` = a; no new `onAzimuthChange`; camera quaternion as before the `setPose` |
| c | edge | P = (0.2,0), (0.25,0), (0,-0.25), each on a fresh view; then (0.35,0) | target (0,0) for the first three; (0.10,0) for the last |
| d | edge | `at(0, 0, {}, -0.3)`, then `at(2.5, 0, {}, 0.3)` | target y stays 1.025, camera y 1.025 + h |
| e | edge | path back: P = (2.5,0), (2.1,0), (2.0,0), (1.0,0), (0,0) | T.x = 2.25, 2.25, 2.25, 1.25, 0.25 |
| f | edge | scrub in one step: P = (2.5,0), (0,0), (0,0), (2.5,0) | T.x = 2.25, 0.25 (0.25 m from the start), 0.25, 2.25 |
| g | edge | P = (2.5,0), then (2.5,2.5): the target moves straight, not per axis | T = (2.475124, 2.251241), within 1e-6 |
| h | normal | walk at 1 m/s, one `setPose` per 1 ms (1 mm steps): (0,0) → (2.5,0) → (2.5,2.5) → (-2.5,-2.5) → (0,0), in the views 0 unmirrored and 235 mirrored | at every sample: shown pelvis `(m*P.x, P.z)` at most `0.25 + 1e-9` from the target; target step `<= pelvis step + 1e-9`; camera - target unchanged; no `onAzimuthChange` during the walk. Collect the maxima and assert once |

### FIGURE-20.2: In its place

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `evaluate(WUJI_QISHI, …, t)` for t = 0 to 16 s in steps of 1/60 s, mirrored view | at every step target (0, 1.025, 0), `camera.position` and `camera.fov` as at creation; ground and grid at (0,0,0) |
| b | normal | `createSession(LESSON_1, STICK_PLUS_SKELETON)`, `play()`, `advance(1000/60)` until `completed` (blends included), `setPose` of `getPose()` each step, mirrored view | the same as a; also the largest pelvis distance from (0,0) seen is > 0.15 and <= 0.25, so the case is not empty |

### FIGURE-20.3: The view's controls away from the start

Implemented by: T4. "Away" is `setPose(at(2.5, 0))` and a tick: T = (2.25,0).

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | away; `moveCameraToAzimuth(h, 200)`, emit `change` | azimuth 200, one `onAzimuthChange`, target unchanged; a further `setPose(at(2.6, 0))` keeps 200, target x 2.35, camera - target at 200 |
| b | normal | away; `setAzimuth(235)`, `preset('front' / 'side' / 'rear')` | azimuth 235, 0, 90, 180; target (2.25, 1.025, 0); camera - target as at the start |
| c | normal | away; `setMirrored(true)`, tick, `setMirrored(false)`, at azimuth 120 | target x -2.25, then 2.25; camera - target unchanged; azimuth 120, no `onAzimuthChange`; one request and one render each; ground centre x within 0.25 of the target x each time |
| d | normal | away; in each handler Follow me (`preset('front')`, `setMirrored(true)`) and Rear (`preset('rear')`, `setMirrored(false)`) | (0°, mirrored, target x -2.25); (180°, plain, 2.25); one frame each |
| e | normal | P = (2.5,0), (-2.5,0) with `ARMS_FORWARD`; (0,2.5), (0,-2.5) with `ARMS_FORWARD` and with `T_POSE`; each in the 8 views at `narrow` and `wide`; also the rest pose and `WUJI_QISHI` at 10 s at (1.5,2.0) | `expectInView` |
| f | edge | a scrub there and back: `ARMS_FORWARD` at (0,2.5), then at (0,0) (T.z = 0.25), 8 views, both sizes | `expectInView` |
| g | edge | away; `onFrame` calls `setMirrored(true)`; `requestFrame`, tick | one render, none pending; at `render` the target x is -2.25 |
| h | failure | away; `dispose()`; then `setMirrored(true)`, `setPose(at(0, 2.5))`, `setColors(DARK)` | no throw, no request; target, camera position, ground, grid and `scene.fog.color` unchanged |

### FIGURE-20.4: The ground goes along

Implemented by: T4. "No visible edge" as a picture rests on T6.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | fresh views; P = (2.6,0), (-2.6,0), (0,2.6), (1.5,2.0), (1.1,0); and (2.6,0) mirrored | `ground.position` and `grid.position` = (2.5,0,0), (-2.5,0,0), (0,0,2.5), (1.5,0,2.0), (1.0,0,0); (-2.5,0,0) |
| b | edge | P = (2.5,0): a tie | ground and grid at the same place; x is a multiple of 0.5 within 0.25 of 2.25; y 0 |
| c | normal | the views of a, and the start | every grid vertex, in world coordinates, has x and z multiples of 0.5; its distinct x (and z) values are 0.5 apart; the vertices minus the centre, and the ground's size, are as at the start; grid and ground have the same half size |
| d | normal | creation with `LIGHT`; `setColors(DARK)`; `setColors(LIGHT)` | `scene.fog` is a `Fog`; colour 0xf6f2e9, 0x14181f, 0xf6f2e9; same `Fog` range; grid material `fog` true, all others false |
| e | normal | both sizes, 4 azimuths; at the start and P = (2.6,0) | `near < far`; `near >= depth(F)`, F the ground point 0.95 m from the target, horizontally, away from the camera (about 5.72) |
| f | normal | both sizes; azimuths 0 to 355 in steps of 5; P = (0,0), (2.6,0), (1.5,2.0), (2.4268,2.4268), the last three also mirrored (fresh view each) | sample the four edges of the ground square every 0.05 m at y = 0; every sample that projects inside the viewport has `depth >= far`. At least one sample is inside the viewport in each run of azimuths |

### FIGURE-20.5: One frame

Implemented by: T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | idle view; record target and `expectInView` inside `render`; `setPose(at(2.5,0))`, tick, then `runFor(1000)` | one request, one render, T.x 2.25 and in view at that render; then no request, no render, none pending |
| b | normal | a, then `setPose(at(0,0))`, tick | one more render, T.x 0.25; none pending |
| c | edge | idle view; `onFrame` calls `setPose(at(2.5,0))`; `requestFrame`, tick | one render, none pending; at `render` the target x is 2.25 |
| d | edge | animating; `setPose(at(2.5,0))` | no extra request; one render per tick |

## Present cases

No present case changes its input or expected result. Checked, as they all keep
the pelvis within the lead, so T stays (0,0):

| Case | Why it still holds |
|---|---|
| FIGURE-17.2 h | `TEST_PLANTED` moves the pelvis only in y, so mirroring moves neither camera nor projection. Away from the start it does move the camera: FIGURE-20.3 c. |
| FIGURE-17.2 i | the same: ground and grid stay at (0,0,0) |
| FIGURE-1.1 e | the grid is still line segments in the grid colour |
| SHELL-2.2 | fog is not a material; the fog colour is FIGURE-20.4 d |
| FIGURE-10.1 f, i | no pose moves the target |
