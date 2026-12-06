# Architecture

Part of the [Shifu documentation](../../README.md#documentation), in the
architecture layer of the [documentation model](../documentation-model.md).

How Shifu is built: its parts, how they work together, and the principles
changes are reviewed against. What Shifu does is in the
[specs](../specs/README.md); why it is built this way is in the
[ADRs](../adr/README.md).

## Parts

The web app is in [`app/`](../../app/README.md), built with the stack in
[ADR 0006](../adr/0006-web-technology-stack.md). What the figure does is in the
[figure animation spec](../specs/figure-animation/spec.md); the decisions behind
the parts are in the
[change's design](../changes/5-stick-plus-figure/design.md). The code in
[`app/src/`](../../app/src/) has five layers, lowest first:

- [`math/`](../../app/src/math/): vectors and quaternions;
- [`skeleton/`](../../app/src/skeleton/): the Stick+ figure as joints and
  bones, pose limits, forward kinematics and inverse kinematics;
- [`animation/`](../../app/src/animation/): keyframes, interpolation,
  evaluating a movement at a time, and the playback state machine;
- [`movements/`](../../app/src/movements/): the movement data, Wuji to Qi Shi
  (`test-wave.ts` is a test fixture);
- the view: [`render/`](../../app/src/render/) draws with Three.js and
  [`ui/`](../../app/src/ui/) holds the React controls.
  [`main.tsx`](../../app/src/main.tsx) wires them together.

Each layer imports only lower layers. `math`, `skeleton`, `animation` and
`movements` import neither Three.js nor the DOM (FIGURE-14, checked by
[`layers.test.ts`](../../app/src/layers.test.ts)), so a later 2D view can reuse
them. One frame: playback turns elapsed time into movement time; `evaluate`
gives a pose (interpolation, limit clamping, and plant constraints through
inverse kinematics); `forwardKinematics` gives world transforms; the view moves
its meshes and renders.

### Rendering

The view is [`render/view.ts`](../../app/src/render/view.ts) with the figure
meshes in [`render/figure.ts`](../../app/src/render/figure.ts).

- **Meshes, not lines.** Bones are capsules, joints spheres, the head an
  ellipsoid with a face marker, the hands two-coloured blocks and the feet
  wedges, lit by a hemisphere light and a directional light that follows the
  camera. Thickness is in world units, so it does not depend on the device
  pixel ratio. The walking skeleton's lines were one device pixel thin on
  high-DPI screens, because WebGL ignores `linewidth` above 1. `Line2`, which
  has a constant pixel width, was the alternative; it is flat and reads badly
  in 3D.
- **`preserveDrawingBuffer` is off.** The walking skeleton turned it on so its
  e2e test could copy the canvas. With it on, the browser must keep each frame
  instead of swapping or discarding the buffer, which on tiled mobile GPUs costs
  a full-buffer copy every frame of a continuous loop. The e2e tests take
  Playwright element screenshots instead, which come from the compositor.
- **Render on demand.** The loop runs only while playback plays. Any other change
  (scrub, preset, resize, rotation slider, each step of a camera drag) requests
  one frame; when idle nothing is drawn. `createView` returns `dispose()`, which
  stops the loop, removes listeners and the `ResizeObserver`, disposes
  geometries, materials and controls, and releases the WebGL context. The
  renderer factory, frame scheduler, controls and environment are injected, so
  [`view.test.ts`](../../app/src/render/view.test.ts) runs without WebGL.
- **Pixel ratio.** A `ResizeObserver` handles size changes and a `matchMedia`
  resolution listener, registered again after each change, handles a ratio
  change without a resize. Either updates the renderer and draws a frame. A
  `webglcontextrestored` listener redraws after a lost context.
- **Camera.** A perspective camera on a horizontal circle around the figure,
  with orbit controls limited to horizontal rotation (no pan or zoom) and
  presets for front, side and rear. The camera never changes the pose.
- **React for the controls only.** React owns the DOM around the canvas
  ([ADR 0008](../adr/0008-ui-framework-react.md)). The Three.js view stays
  imperative behind `createView`, so the render loop stays under the view's
  control. The controls read playback through a `useSyncExternalStore` adapter
  ([`ui/playback-store.ts`](../../app/src/ui/playback-store.ts)), so the
  playback state machine stays free of React.

The app is linted and formatted with Biome
([ADR 0007](../adr/0007-lint-and-format-with-biome.md)), and the workflow
[`app-ci.yml`](../../.github/workflows/app-ci.yml) runs its lint, format
check, build, unit tests and end-to-end tests on every pull request and push
to `main`.

The development tooling copied from Gimli is described in
[agents](agents.md), [`scripts/README.md`](../../scripts/README.md) and
[`ai-review.md`](../ai-review.md).

## Principles

Changes are reviewed against these. Each links to where it is defined.

- **GitHub is the system of record.** Anything that matters is written to an
  issue or pull request, not only to a conversation
  ([`lifecycle.md`](../lifecycle.md#principles)).
- **Documentation is the specification.** A change updates the documents
  that describe what it changes, in the same pull request
  ([documentation rule](../lifecycle.md#documentation-rule)).
- **Progressive disclosure.** Short layers that link down to detail
  ([ADR 0001](https://github.com/schalkje/Gimli/blob/bc50858/docs/adr/0001-progressive-disclosure.md)).
- **Scripts are small, deterministic, and use only `gh` and POSIX shell,** so
  they run on Windows, macOS and Linux ([`scripts/README.md`](../../scripts/README.md)).
- **Record before acting.** The scripts that change issue or pull request
  labels or state, `stage.sh` and `risk.sh`, post their comment first, so a
  failure part way leaves the change documented
  ([STAGE-4](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/stage-transitions/spec.md#requirement-stage-4-comment-before-label)).
- **Agents change only their task's files; Build commits.** An agent edits
  the files in its task's Owns list and never commits, pushes or labels;
  Build checks the files and commits
  ([ROUTE-3](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/task-routing/spec.md#requirement-route-3-delegate-the-tasks-of-a-change-folder)).
- **Every scenario is tested, evidenced or marked not yet.** `scripts/trace.sh`
  fails on a scenario that is none of these
  ([traceability spec](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/traceability/spec.md),
  [ADR 0005](https://github.com/schalkje/Gimli/blob/bc50858/docs/adr/0005-traceability.md)).
- **Pinned and vendored dependencies.** Workflow actions are pinned and the
  review plugin is vendored, never edited by hand
  ([`workflow-dependencies.md`](../workflow-dependencies.md)).

## Where the documents in docs/ fit

The documents directly in `docs/`, outside the three layer folders, stay where
they are. This table places each one in a layer; a new one is added here.

| Document | Layer | Notes |
|---|---|---|
| [`documentation-model.md`](../documentation-model.md) | None: it describes the layers | The top of the documentation below `README.md`, and the rule for where a new document goes. |
| [`gimli-adoption.md`](../gimli-adoption.md) | None: it records where the lifecycle files came from | Which Gimli commit was copied and what differs; the input for packaging Gimli as a plugin. |
| [`lifecycle.md`](../lifecycle.md) | Specs | The functional specification of the lifecycle, not yet in capability format. A candidate for conversion. |
| [`risk-assessment.md`](../risk-assessment.md) | Specs | The functional specification of risk tiers, not yet in capability format. A candidate for conversion. |
| [`ai-review.md`](../ai-review.md) | Architecture | How the AI review workflow and its fallback behave. |
| [`workflow-dependencies.md`](../workflow-dependencies.md) | Architecture | What the workflows pin and load, and how to update them. |
| [`repository-settings.md`](../repository-settings.md) | Architecture | The `protect-main` ruleset and merge settings. |
