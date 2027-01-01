# Architecture

Part of the [Shifu documentation](../../README.md#documentation), in the
architecture layer of the
[documentation model](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/documentation-model.md).

How Shifu is built: its parts, how they work together, and the principles
changes are reviewed against. What Shifu does is in the
[specs](../specs/README.md); why it is built this way is in the
[ADRs](../adr/README.md).

## Parts

The web app is in [`app/`](../../app/README.md), built with the stack in
[ADR 0006](../adr/0006-web-technology-stack.md). What the figure does is in the
[figure animation spec](../specs/figure-animation/spec.md), what a lesson
does in the [lessons spec](../specs/lessons/spec.md), what is spoken in the
[voice spec](../specs/voice/spec.md), what is kept of the user's
practice in the [progress spec](../specs/progress/spec.md) and what the screens
do in the [app shell spec](../specs/app-shell/spec.md); the decisions behind the
parts are in the designs of
[change 5](../changes/5-stick-plus-figure/design.md),
[change 17](../changes/17-app-shell/design.md),
[change 19](../changes/19-stepping/design.md),
[change 20](../changes/20-guided-session/design.md),
[change 21](../changes/21-voice-cues/design.md),
[change 22](../changes/22-lesson-1/design.md),
[change 23](../changes/23-home-progress/design.md),
[change 24](../changes/24-lesson-2/design.md),
[change 58](../changes/58-recorded-voice/design.md),
[change 59](../changes/59-lesson-screen/design.md),
[change 94](../changes/94-learn-and-flow/design.md) and
[change 98](../changes/98-hand-shapes/design.md). The code in
[`app/src/`](../../app/src/) has eight layers, lowest first:

- [`math/`](../../app/src/math/): vectors and quaternions;
- [`skeleton/`](../../app/src/skeleton/): the Stick+ figure as joints and
  bones, pose limits, forward kinematics and inverse kinematics. A pose holds
  the root, the joint angles and, where shapes are set, for each hand the
  weight of each hand shape ([`hands.ts`](../../app/src/skeleton/hands.ts),
  [ADR 0016](../adr/0016-hand-shapes-in-poses.md));
- [`animation/`](../../app/src/animation/): keyframes, which may also name the
  shape of each hand, interpolation, the steps
  of the feet, evaluating a movement at a time, the transition from one pose to
  another, which blends or steps
  ([ADR 0013](../adr/0013-steps-as-foot-keys.md)), linking parts of movements
  into one and mirroring one
  ([ADR 0015](../adr/0015-flow-built-from-lessons.md)), and the playback state
  machine;
- [`movements/`](../../app/src/movements/): the movement data, Wuji to Qi Shi
  and Part the Wild Horse's Mane (`test-planted.ts`, `test-wave.ts` and
  `test-steps.ts` are test fixtures);
- [`lessons/`](../../app/src/lessons/): the lesson format
  ([ADR 0011](../adr/0011-lessons-as-data.md)), its validator, the session that
  plays a lesson, lessons 1 and 2 (`lesson-1.ts` and `lesson-2.ts`, with their
  references in [`lesson-1.md`](../../app/src/lessons/lesson-1.md) and
  [`lesson-2.md`](../../app/src/lessons/lesson-2.md)), the sample lesson on
  `test-planted.ts`, which only tests and the development server use, the
  function that makes a Flow from lessons, as a lesson (`flow.ts`,
  [ADR 0015](../adr/0015-flow-built-from-lessons.md)), the list of the lessons
  and Flows whose cues are recorded (`shipped.ts`) and the lesson path of Yang 24
  as data, with the lessons that have content (`path.ts`). A segment's turns are
  data, and the session gives the camera angle they ask for at a moment; the
  session knows no camera;
- [`progress/`](../../app/src/progress/): what the user has practised. It holds
  pure rules, among them how many lessons are learned in a row from lesson 1, a
  store and the recorder that the playing screens feed.
  `app-progress.ts` makes the app's one store, and is the only file of the layer
  that touches `localStorage`, the clock and `pagehide`;
- [`voice/`](../../app/src/voice/): speaks a session's cues by playing
  recordings ([ADR 0014](../adr/0014-recorded-voice.md)), with a player
  (`recorded.ts`) and the list of the recordings (`recordings.json`). It follows
  the session and never drives it, imports only types from `lessons`, and
  touches no browser global at import. It stores the voice settings in
  `localStorage` under `shifu.voice`, beside the progress's `shifu.progress`;
- the view: [`render/`](../../app/src/render/) draws with Three.js,
  [`ui/`](../../app/src/ui/) holds the React screens and controls, and
  [`styles/`](../../app/src/styles/) the colours and element styles.
  [`main.tsx`](../../app/src/main.tsx) loads the stylesheets and mounts
  [`App`](../../app/src/ui/App.tsx). The lesson page turns the camera towards
  the angle the session gives; the lessons and render layers do not move it.

Each layer imports only lower layers. `math`, `skeleton`, `animation`,
`movements` and `lessons` import neither React, Three.js nor the DOM
(FIGURE-14, checked by [`layers.test.ts`](../../app/src/layers.test.ts)), so a
later 2D view can reuse them.

### Recordings

The recordings are files in [`app/public/voice/`](../../app/public/), served
with the app. A developer's script in [`app/tools/voice/`](../../app/tools/)
makes them beforehand for the lessons and Flows in `lessons/shipped.ts` and writes their
list, `voice/recordings.json`. It has its own `package.json` and lockfile; the
app's install and CI never run it, and nothing of it is in the build
([how to record](../../app/README.md#recording-a-lesson)).

### Screens

[`App`](../../app/src/ui/App.tsx) shows one screen per route, at hash URLs
([ADR 0012](../adr/0012-hash-routes-with-react-router.md)):

| Address | Screen | Shows |
|---|---|---|
| `#/` | [`HomeScreen`](../../app/src/ui/HomeScreen.tsx) | The next step, the user's progress and the lesson path ([SHELL-9](../specs/app-shell/spec.md#requirement-shell-9-home)). |
| `#/lesson/1`, `#/lesson/2` | [`SessionScreen`](../../app/src/ui/SessionScreen.tsx) | Lesson 1 or 2, guided ([LESSON-9](../specs/lessons/spec.md#requirement-lesson-9-lesson-page)). |
| `#/flow` | [`SessionScreen`](../../app/src/ui/SessionScreen.tsx) | The main Flow ([LESSON-14](../specs/lessons/spec.md#requirement-lesson-14-flow)). With lesson 1 not completed it leads to Home. |
| `#/flow/1`, `#/flow/2` | [`SessionScreen`](../../app/src/ui/SessionScreen.tsx) | The Flow of lesson 1 or 2, with `?times=` for the number of times ([LESSON-14.3](../specs/lessons/spec.md#scenario-lesson-143-the-flow-of-one-lesson)). A Flow records practice time and completes no lesson ([PROGRESS-2](../specs/progress/spec.md#requirement-progress-2-completed-lessons)). |
| `#/movement/1`, `#/movement/2` | [`MovementScreen`](../../app/src/ui/MovementScreen.tsx) | The Movement screen, the movement player, given the movement of lesson 1 or 2. |
| `#/session` | [`SessionScreen`](../../app/src/ui/SessionScreen.tsx) | The sample lesson, on the development server only. The route is behind `import.meta.env.DEV`, so the build leaves it, the sample lesson and `test-planted.ts` out, and the address leads to Home there ([change 22](../changes/22-lesson-1/design.md)). |
| `#/hands` | [`HandsScreen`](../../app/src/ui/HandsScreen.tsx) | The figure in each hand shape, on the development server only; the build leaves it out, as it does `#/session` ([change 98](../changes/98-hand-shapes/design.md)). |

- **React owns the screens** ([ADR 0008](../adr/0008-ui-framework-react.md));
  `useFigure` adds the canvas to them. The Three.js view stays imperative
  behind `createView`, so the render loop stays under the view's control. The
  controls read their state with `useSyncExternalStore`: the session's controls from the session itself, the
  player's through an adapter
  ([`ui/playback-store.ts`](../../app/src/ui/playback-store.ts)). The playback
  state machine and the session stay free of React.
- **The view's lifetime is the screen's.** `useFigure` in
  [`FigureStage.tsx`](../../app/src/ui/FigureStage.tsx) creates a canvas and a
  view when a screen with the figure opens, and disposes both when it closes.
  Each opening gets a new canvas, since one whose context was released cannot
  be used again.
- **Themes.** [`styles/tokens.css`](../../app/src/styles/tokens.css) is the one
  source of colours, the figure's included, with a light and a dark set.
  [`ui/theme.ts`](../../app/src/ui/theme.ts) reads the computed values and
  reports a change of the system's setting; `view.setColors` then recolours the
  scene and draws one frame. The view reads no CSS.
- **The bar.** The rule for when the Movement screen's bar fades
  ([SHELL-6](../specs/app-shell/spec.md#requirement-shell-6-the-bar-fades)) is
  in [`ui/bar-fade.ts`](../../app/src/ui/bar-fade.ts), apart from the DOM. The
  bar keeps its 56 px row while faded, so the canvas never resizes.
- **Putting the page away.** `SessionScreen` pauses the session at
  `visibilitychange`, when the page becomes hidden, and at `pagehide`
  ([VOICE-2.3](../specs/voice/spec.md#scenario-voice-23-putting-the-page-away)).

One frame: the screen's clock takes the elapsed time and gives a pose;
`forwardKinematics` gives world transforms; the view takes them, with the
pose's hand shapes, moves its meshes and renders. In the player, playback turns elapsed time into movement time and
`evaluate` gives the pose (interpolation, limit clamping, and plant constraints
and steps through inverse kinematics). On the lesson page, the session advances
by the elapsed time and takes the pose from `evaluate` while the figure moves or
stands, and from a transition during a blend. `planTransition` plans the
transitions between the parts of the lesson when the session is created, and one
from the pose on screen when the user presses Next or Back. While either plays,
the screen also gives the elapsed time to the recorder
([PROGRESS-1](../specs/progress/spec.md#requirement-progress-1-practice-time)).

### Rendering

The view is [`render/view.ts`](../../app/src/render/view.ts) with the figure
meshes in [`render/figure.ts`](../../app/src/render/figure.ts) and the hands in
[`render/hand.ts`](../../app/src/render/hand.ts).

- **Meshes, not lines.** Bones are capsules, joints spheres, the head an
  ellipsoid with a face marker and the feet wedges. Each hand is a palm, a
  thumb of two parts and four fingers of three, light on the palm side and dark
  on the back. Each hand shape is a set of bend angles, and a pose's weights mix
  them. All are lit by a hemisphere light and a directional light that follows the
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
- **Render on demand.** The loop runs only while playback or a lesson session
  plays; a session's frames are its clock, so it also runs while the figure
  stands still. Any other change (scrub, lesson button, preset, resize, theme
  change, rotation slider, each step of a camera drag) requests one frame; when
  idle nothing is drawn. `createView` returns `dispose()`, which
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
  presets for front, side and rear. The camera never changes the pose. The
  view can also mirror the figure left to right without changing the pose; the
  screens open mirrored, facing the user
  ([FIGURE-17](../specs/figure-animation/spec.md#requirement-figure-17-follow-me-view)).
  The point the camera looks at follows the pelvis over the ground once it is
  more than 0.25 m away, and the ground goes along in whole squares of 0.5 m, so
  its lines keep their places, and fades into the background at a distance
  ([FIGURE-20](../specs/figure-animation/spec.md#requirement-figure-20-the-view-follows-the-figure)).

The app is linted and formatted with Biome
([ADR 0007](../adr/0007-lint-and-format-with-biome.md)), and the workflow
[`app-ci.yml`](../../.github/workflows/app-ci.yml) runs its lint, format
check, build, unit tests and end-to-end tests on every pull request and push
to `main`, the end-to-end tests in parts on four machines at the same time.

The development tooling comes from the Gimli plugin and is described in
Gimli's [agents](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/architecture/agents.md),
[`scripts/README.md`](https://github.com/schalkje/Gimli/blob/v0.5.0/scripts/README.md)
and [AI review](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/ai-review.md).

## Principles

Changes are reviewed against these. Each links to where it is defined.

- **GitHub is the system of record.** Anything that matters is written to an
  issue or pull request, not only to a conversation
  ([Gimli's lifecycle](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md#principles)).
- **Documentation is the specification.** A change updates the documents
  that describe what it changes, in the same pull request
  ([documentation rule](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md#documentation-rule)).
- **Progressive disclosure.** Short layers that link down to detail
  ([ADR 0001](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/adr/0001-progressive-disclosure.md)).
- **Scripts are small, deterministic, and use only `gh` and POSIX shell,** so
  they run on Windows, macOS and Linux
  ([Gimli's `scripts/README.md`](https://github.com/schalkje/Gimli/blob/v0.5.0/scripts/README.md)).
  Shifu's CI runs them on Linux and Windows only
  ([Gimli adoption](../gimli-adoption.md#what-setup-wrote)).
- **Record before acting.** The scripts that change issue or pull request
  labels or state, `stage.sh` and `risk.sh`, post their comment first, so a
  failure part way leaves the change documented
  ([STAGE-4](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/specs/stage-transitions/spec.md#requirement-stage-4-comment-before-label)).
- **Agents change only their task's files; Build commits.** An agent edits
  the files in its task's Owns list and never commits, pushes or labels;
  Build checks the files and commits
  ([ROUTE-3](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/specs/task-routing/spec.md#requirement-route-3-delegate-the-tasks-of-a-change-folder)).
- **Every scenario is tested, evidenced or marked not yet.** Gimli's
  `trace.sh` fails on a scenario that is none of these
  ([traceability spec](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/specs/traceability/spec.md),
  [Gimli's ADR 0005](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/adr/0005-traceability.md)).
  The `CI` workflow runs it on `docs/specs` on every pull request
  ([`gimli-adoption.md`](../gimli-adoption.md)).
- **Pinned dependencies.** Workflow actions are pinned, and the Gimli plugin
  is pinned to a release, also the `code-review@gimli` plugin the AI review
  workflow loads. Shifu's own pins, those of `app-ci.yml`, are in
  [`workflow-dependencies.md`](../workflow-dependencies.md); the other
  workflows are Gimli's
  ([ADR 0010](../adr/0010-run-the-lifecycle-from-the-gimli-plugin.md)).
- **Try media in both test browsers before deciding a design.** A design that
  depends on how a browser plays sound or other media is first tried in
  Playwright's Chromium and WebKit, and records the result: in the change's
  `design.md`, or in the `## Plan` comment of a change without a folder. In #58
  two decisions had to change during Build, because Playwright's WebKit on
  Windows refuses to play an object URL and never finishes a sound of 100 ms or
  less ([the findings](https://github.com/schalkje/shifu/issues/58#issuecomment-8154140852)).
  Playwright's WebKit is not Safari on an iPhone, so this does not replace a
  check on a real phone.

## Where the documents in docs/ fit

The documents directly in `docs/`, outside the three layer folders, stay where
they are. This table places each one in a layer; a new one is added here.
The process documents are Gimli's, in the plugin.

| Document | Layer | Notes |
|---|---|---|
| [`gimli-adoption.md`](../gimli-adoption.md) | None: it records the pinned Gimli release | Which release is pinned, what setup wrote, what Shifu keeps, and how to update. |
| [`workflow-dependencies.md`](../workflow-dependencies.md) | Architecture | What `app-ci.yml` pins, and how to update it. |
