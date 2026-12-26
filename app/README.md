# Shifu web app

Part of the [Shifu documentation](../README.md#documentation).

The Shifu web app shows Stick+, an articulated 3D figure, performing the Wuji
to Qi Shi opening. It opens on a lesson that guides you through the movement,
and also has a movement player. The stack is decided in
[ADR 0006](../docs/adr/0006-web-technology-stack.md), and React for the
controls in [ADR 0008](../docs/adr/0008-ui-framework-react.md). How it is built
is in the [architecture overview](../docs/architecture/README.md#parts).

## Using the app

Run `npm run dev` and open the URL it prints. The app has two pages, each with
its controls below the canvas.

### The lesson page

The address `/` plays a sample lesson as soon as it opens
([lessons spec](../docs/specs/lessons/spec.md)); the lesson is a placeholder
with no teaching authority. The current cue is shown as a caption.

- **Pause / Play** pauses and resumes the lesson. After the lesson ends or after
  Exit, **Play** starts it from the beginning.
- **Back** restarts the segment or returns to the previous one
  ([LESSON-7](../docs/specs/lessons/spec.md#requirement-lesson-7-back)).
- **Next** skips to the next segment.
- **Exit** stops the lesson and returns to its start.
- The camera controls, as below.

### The movement player

The address `/?player` plays the movement on its own. It starts paused.

- **Play / Pause** starts and stops the movement. **Restart** goes back to the
  start.
- **Speed** sets the playback speed: 0.25x, 0.5x, 1x or 2x.
- **Timeline** scrubs through the movement; the readout next to it shows the
  time and the duration in seconds.
- The camera controls, as below.

### The camera controls

Both pages have them.

- **Rotation** turns the camera around the figure. Dragging the canvas does the
  same: the camera orbits horizontally only.
- **Front**, **Side** and **Rear** put the camera at 0, 90 and 180 degrees.

The camera never changes the figure's pose.

## Prerequisites

- Node.js 26 LTS. npm comes with it. `package.json` sets `engines.node` to
  `>=26`.

## Commands

Run all commands from `app/`.

| Command | What it does |
|---|---|
| `npm ci` | Installs the exact dependencies from `package-lock.json`. |
| `npm run dev` | Starts the Vite dev server. Open the URL it prints (default http://localhost:5173). |
| `npm run build` | Type checks (`tsc --noEmit`) and builds to `dist/`. Its warning that a chunk is larger than 500 kB is expected: that chunk is Three.js and React ([ADR 0006](../docs/adr/0006-web-technology-stack.md#consequences), [ADR 0008](../docs/adr/0008-ui-framework-react.md#consequences)). |
| `npm test` | Runs the Vitest unit tests once (`src/**/*.test.ts`). |
| `npx playwright install chromium` | One-time download of the browser the e2e tests use. On Linux, add `--with-deps`. |
| `npm run test:e2e` | Runs the Playwright e2e tests in `e2e/`. Playwright starts the dev server itself on port 5199, or on `SHIFU_E2E_PORT` when it is set. It runs two projects: `chromium`, and `chromium-dpr2`, which runs the density tests at device pixel ratio 2. The HTML report goes to `playwright-report/`; for a failing test it holds the trace and a screenshot (`npx playwright show-report` opens it). `SHIFU_EVIDENCE=1 npm run test:e2e` also saves the FIGURE-2.2 screenshots to `docs/changes/5-stick-plus-figure/evidence/`. |
| `npm run lint` | Lints the code with Biome. Warnings fail it too (`--error-on-warnings`), so CI fails on them. |
| `npm run format:check` | Checks the formatting with Biome without changing files. |
| `npm run format` | Formats the code with Biome, writing the changes. |
| `npm run check` | Runs `npm run lint`, `npm run format:check`, `npm run build` and `npm test`, in that order, and stops at the first that fails, with its non-zero exit code: the checks to run before pushing. It leaves out the Playwright browser install and the e2e suite (`npm run test:e2e`), which stay separate. |

Linting and formatting use Biome, decided in [ADR 0007](../docs/adr/0007-lint-and-format-with-biome.md). Its configuration is in `biome.json`. Markdown files are not formatted.

## Working in a worktree

Parallel sessions each work in their own git worktree (see "Parallel sessions and worktrees" in [`CLAUDE.md`](../CLAUDE.md)). A new worktree has no `node_modules`: run `npm ci` in its `app/` first. Lint, build and unit tests can run in several worktrees at once. Run the e2e suite in one worktree at a time: two suites at once compete for the CPU, and the real-time playback and camera tests then fail (#14). When port 5199 is taken, for example by another worktree's dev server, run the suite on another free port: `SHIFU_E2E_PORT=5200 npm run test:e2e` (in PowerShell: `$env:SHIFU_E2E_PORT = '5200'; npm run test:e2e`).

## Continuous integration

The workflow [`.github/workflows/app-ci.yml`](../.github/workflows/app-ci.yml) runs on every pull request to `main`, drafts included, and on every push to `main`. On Linux with Node 26, it runs `npm ci`, `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, installs Chromium with `npx playwright install --with-deps chromium`, and runs `npm run test:e2e`: the same commands as above. It is not a required check.

When a run fails, the Playwright HTML report is attached to the run as the artifact `playwright-report`, kept for 14 days: download it from the run's Summary page, unzip it, and open it with `npx playwright show-report <folder>`. A run that failed before the e2e tests has no report.

## Layout

- `src/main.tsx`: wires the layers into the two pages: the lesson session or
  playback, the view and the controls.
- `src/math/`: vectors and quaternions.
- `src/skeleton/`: the Stick+ figure, pose limits, forward and inverse
  kinematics.
- `src/animation/`: keyframes, interpolation, evaluating a movement at a time,
  blending between two poses (`blend.ts`), and playback.
- `src/movements/`: the movement data (`wuji-qishi.ts`; `test-wave.ts` is a
  test fixture).
- `src/lessons/`: the lesson format (`types.ts`), its validator
  (`validate.ts`), the session that plays a lesson (`session.ts`) and the
  sample lesson (`sample-lesson.ts`).
- `src/render/`: the Three.js view, figure meshes and colours.
- `src/ui/`: the React controls of the lesson page (`LessonControls.tsx`) and
  the player (`Controls.tsx`), the camera controls both use
  (`CameraControls.tsx`), and the stores that connect them to playback and the
  camera.
- `src/testing/helpers.ts`: helpers shared by unit tests.
- Unit tests sit next to their sources (`*.test.ts`). `src/layers.test.ts`
  checks the dependency rule between the layers.
- `e2e/`: the Playwright tests: `lesson.spec.ts`, `stickplus.spec.ts`,
  `playback.spec.ts`, `camera.spec.ts` and `density.spec.ts`, with
  `helpers.ts`.
- `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`: build, e2e and
  TypeScript configuration.
- `biome.json`: lint and format configuration (Biome). `app/` is checked out
  with LF line endings on every platform (`.gitattributes`), because Biome
  checks LF.
