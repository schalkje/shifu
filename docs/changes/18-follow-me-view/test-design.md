# Test design: Follow-me viewpoint

Part of the [change folder for #18](design.md).

The cases the tests of this change must cover, and what T3, T4 and T5 must
agree on. T4 writes the unit tests in `app/src/render/view.test.ts` (Vitest,
`node`, the stubs there), T5 the end-to-end tests (Playwright).

## Shared fixtures and conventions

### The pictures do not change

Wuji to Qi Shi, the only movement either screen plays, and the figure's meshes
are left-right symmetric at every moment. Reflected, the figure is the same
solid, and the camera and lights stay. So the mirrored and unmirrored pictures
are **the same at every azimuth**, apart from rounding. No screenshot can show
whether the app mirrors, at 45 degrees or anywhere else. So:

- **Which hand is on which side** is proven by the unit tests, by projecting a
  left-hand mesh through the camera.
- **That a screen mirrors** is proven by an end-to-end probe of the winding
  order (below).
- Screenshots only prove that the mirrored figure is not drawn inside out.

### The winding-order probe (T5, in `viewpoint.spec.ts`)

Three.js draws a mesh whose world matrix has a negative determinant with
`gl.frontFace(gl.CW)`. The probe is added with `page.addInitScript` before
`goto`, and needs nothing from the app:

```ts
const seen = { cw: 0, ccw: 0 };
(window as unknown as { __faces: typeof seen }).__faces = seen;
const proto = WebGL2RenderingContext.prototype;
for (const name of ['drawArrays', 'drawElements'] as const) {
  const draw = proto[name] as (this: WebGL2RenderingContext, ...args: number[]) => void;
  proto[name] = function (this: WebGL2RenderingContext, ...args: number[]) {
    seen[this.getParameter(this.FRONT_FACE) === this.CW ? 'cw' : 'ccw'] += 1;
    draw.apply(this, args);
  };
}
```

A frame is 40 draws: the figure's 38 meshes, the ground and the grid.

| Name | Counts since the last reset |
|---|---|
| mirrored frame | `{ cw: 38, ccw: 2 }`: exactly one frame, mirrored |
| plain frame | `{ cw: 0, ccw: 40 }`: exactly one frame, not mirrored |

"Press X gives a mirrored frame" means: the movement is paused and settled; set
both counts to 0; press X; `settle` (on the controlled clock:
`fastForward(250)`); read. Open the drawer before the reset.

At a screen's opening the number of frames is not fixed, so "opens mirrored"
is `cw >= 38` and `cw === 19 * ccw`.

### The unit harness

- `createHarness` also takes `mirrored?: boolean`, passed to `createView`.
- The mirrored state is read as `scene.getObjectByName('figure').scale.x`,
  exactly `-1` or `1`; `scale.y` and `scale.z` stay `1`.
- "Screen x of a hand": `scene.updateMatrixWorld(true)`,
  `camera.updateMatrixWorld()`, then
  `scene.getObjectByName(name).getWorldPosition(new Vector3()).project(camera).x`,
  negative on the user's left.

### The controls (T3)

- Accessible names exactly `Follow me` and `Mirror`. Order everywhere:
  Rotation, Follow me, Front, Side, Rear, Mirror.
- `Mirror` has `aria-pressed="true"` or `"false"`. The other buttons have no
  `aria-pressed`.
- Pressed `Mirror` differs from unpressed in at least one computed value of
  `border-top-width`, `box-shadow`, `text-decoration-line` or `font-weight`
  (decision 5: not colour alone).
- `Rear` and `Follow me` each set azimuth and mirroring in one handler, so each
  press draws one frame.
- The mirroring belongs to one opening of a screen. It is not stored.

### Trial break

Before T5 reports success it breaks the app once by hand (`setMirrored` does
nothing in `view.ts`), sees the probe cases fail, and restores it. T4 does the
same with its cases. Neither commits the break.

### End-to-end conventions

- Helpers of `helpers.ts`; the Lesson screen paused at time 0 unless a case
  says otherwise. The session on the controlled clock, opened as `openLesson`
  in `lesson.spec.ts` does, unless a case says otherwise.
- A test that plays on the real clock has `{ tag: '@real-time' }` (#36).
- "Same picture" is `imageDiffOf(page, a, b, 24) <= 50`, the drawer closed.
- With `SHIFU_EVIDENCE=1`, save to `docs/changes/18-follow-me-view/evidence/`
  (path resolved as in `stickplus.spec.ts`), dark theme:
  `viewpoint-mirrored.png`, `viewpoint-unmirrored.png`, `viewpoint-rear.png`
  (canvas), and `viewpoint-controls.png` (page, drawer open, Mirror pressed).
  The first two look alike.

### Existing tests that change (T5)

`Follow me` goes before `Front`, `Mirror` after `Rear`.

| Where | Change |
|---|---|
| `drawerControls` in `bar.spec.ts` | add both; it covers SHELL-5.1 and the Tab order of SHELL-8.1 |
| `drawerControls` in `shell.spec.ts` | add both; it covers SHELL-4.1's reach and size |
| `lesson.spec.ts`, "the session screen has the camera controls" | the names are `Follow me`, `Front`, `Side`, `Rear`, `Mirror` |
| `bar.spec.ts`, "every control works with its keys" | from Rotation to Side: `Tab` 3 times, not 2; back to Timeline: `Shift+Tab` 4 times, not 3 |

## Cases

Unit test names start with the scenario ID. "Idle" is `createIdleHarness`.

### FIGURE-10.2

Implemented by: T4 (a, b), T5 (c, d)

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Unit: mirrored at creation; `preset('front')`, `('side')`, `('rear')` | Azimuth 0, 90, 180; `scale.x` stays -1. The view's `rear` does not unmirror |
| b | normal | Unit: unmirrored; the same presets | `scale.x` stays 1 |
| c | normal | Lesson, Mirror on; press Front, then Side | Rotation `0`, then `90`; `aria-pressed="true"` after each; each gives a mirrored frame |
| d | edge | Lesson, Mirror pressed off; press Front, then Side | Rotation `0`, then `90`; `"false"` after each; each gives a plain frame |

### FIGURE-17.1

Implemented by: T4 (a to d), T5 (e to j)

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Unit: `createHarness({ mirrored: true })`, one tick | `scale.x` -1 before the tick; azimuth 0; one request, one render |
| b | normal | As a; screen x of `leftPalm` and `rightPalm` | left < 0, right > 0 |
| c | edge | Unit: no `mirrored` option | `scale.x` 1; `leftPalm` > 0, `rightPalm` < 0 |
| d | edge | Unit: mirrored, then `setPose` with the pose at 6 s, and `setColors(DARK)` | `scale.x` stays -1; `leftPalm` stays < 0 |
| e | normal | Lesson opens | Rotation `0`; Mirror `aria-pressed="true"`; probe: opens mirrored; no `aria-pressed` on Follow me, Front, Side, Rear |
| f | normal | Session opens | As e |
| g | edge | Lesson: press Rear, go Home by its link, follow `Start lesson 1` | Rotation `0`, `"true"`; after reset, the frames of the new opening satisfy "opens mirrored" |
| h | edge | Session: press Mirror, reload | `"true"`; opens mirrored |
| i | normal | Lesson: change the colour scheme to light, `settle` | `"true"`; the counts of the new frames are `cw === 19 * ccw`, `cw >= 38` |
| j | normal | Lesson and session, drawer or controls visible | DOM order Rotation, Follow me, Front, Side, Rear, Mirror; pressed and unpressed Mirror differ as in "The controls" |

### FIGURE-17.2

Implemented by: T4 (a to j), T5 (k to s)

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Unit, idle: `setMirrored(true)`, then `(false)`, a tick after each | `scale.x` -1, then 1; each requests one frame and draws one; nothing pending after |
| b | edge | Unit, idle: `setMirrored(false)` when already unmirrored | One request, one render |
| c | edge | Unit, idle: `setMirrored(true)`, `(false)`, `(true)`, `setAzimuth(10)`, `setColors(DARK)`, one tick | One request, one render; `scale.x` -1 |
| d | edge | Unit, idle: `onFrame` calls `setMirrored(true)`; `requestFrame()`, one tick | One render, nothing pending; `scale.x` is -1 when `render` is called |
| e | edge | Unit, animating: `setMirrored(true)`, two ticks | No extra request at the call; two renders |
| f | failure | Unit, idle, `dispose()`, then `setMirrored(true)` | No throw; no request, no renderer call; `scale.x` 1 |
| g | normal | Unit: a deep-frozen pose set, azimuth 120; note every figure descendant's `matrixWorld`; `setMirrored(true)` | No throw; the pose equals its clone; each descendant's local position and quaternion unchanged; its `matrixWorld` is `makeScale(-1, 1, 1)` times the noted one (each element within 1e-12) |
| h | normal | Unit: as g | `getAzimuth()` 120; `onAzimuthChange` not called; camera position, quaternion and projection matrix unchanged |
| i | normal | Unit: `setMirrored(true)` | `matrixWorld` of `grid`, `ground` and every light, and the lights' positions, unchanged; `scale.x` of `scene` stays 1 |
| j | normal | Unit: azimuth 0, `setMirrored(true)` then `(false)` | Screen x of `leftPalm` < 0, then > 0 |
| k | normal | Lesson: press Mirror twice | Plain frame and `"false"`, then mirrored frame and `"true"`; Rotation `0` and `data-time` `0.00` throughout |
| l | edge | Lesson paused at 6 s, Rotation 45; press Mirror twice | As k, with Rotation `45` and `data-time` `6.00` |
| m | normal | Lesson paused at 6 s, at Rotation 0, 45 and 90: picture, press Mirror, picture | Same picture at each azimuth; both pictures have the `segment` and `joint` minimums (not inside out) |
| n | edge | Lesson, Mirror off: move the Rotation slider to 200, drag the canvas, close and reopen the drawer | Stays `"false"` |
| o | normal | Lesson, `@real-time`: Play at speed 0.5, press Mirror twice | `aria-pressed` `"false"`, then `"true"`; Pause stays visible; `data-time` never decreases and then increases |
| p | normal | Session paused (Pause, one step): press Mirror twice | As k's frames and states; `.lesson` `data-time`, `data-state`, `data-segment` unchanged |
| q | normal | Session playing: note `data-time` t; reset the counts; press Mirror; one step of 250 ms | `data-time` t + 0.25; plain frame; `data-state` `playing`; Rotation `0` |
| r | normal | Lesson: focus Mirror by Tab; press Space, then Enter | `"false"`, then `"true"`; focus stays on Mirror; the focus ring shows |
| s | normal | Evidence | The four screenshots, as in "End-to-end conventions"; taken and attached to the test always, saved only with `SHIFU_EVIDENCE=1` |

### FIGURE-17.3

Implemented by: T4 (a, b), T5 (c to g)

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Unit: azimuth 180, unmirrored | Screen x of `leftPalm` < 0, `rightPalm` > 0 |
| b | normal | Unit: then `setAzimuth(0)`, `setMirrored(true)`, one tick | `leftPalm` < 0; `scale.x` -1; one render |
| c | normal | Lesson: press Rear | Rotation `180`, `"false"`, a plain frame |
| d | normal | Then press Follow me | Rotation `0`, `"true"`, a mirrored frame |
| e | edge | Lesson: Rotation 137 and Mirror off; press Follow me. Then press it again | Rotation `0`, `"true"` both times; a mirrored frame each time |
| f | edge | Lesson: press Rear twice, then Mirror | After Rear: `"false"`, `180`. After Mirror: `"true"`, `180`, a mirrored frame |
| g | normal | Session paused: press Rear, then Follow me, each by Enter on the focused button | As c and d |
