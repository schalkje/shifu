# Shifu web app

Part of the [Shifu documentation](../README.md#documentation).

The Shifu web app shows Stick+, an articulated 3D figure, performing the Wuji
to Qi Shi opening and Part the Wild Horse's Mane. It opens on a Home screen with
your progress and the lesson path, which leads to lessons 1 and 2, a guided
lesson of each movement (Learn), and to a Flow, which leads you through the forms
without teaching them again. Once you have completed a lesson, you can also study
its movement in a player. The stack is
decided in [ADR 0006](../docs/adr/0006-web-technology-stack.md), React for the
UI in [ADR 0008](../docs/adr/0008-ui-framework-react.md) and the routing in
[ADR 0012](../docs/adr/0012-hash-routes-with-react-router.md). How it is built
is in the [architecture overview](../docs/architecture/README.md#parts).

## Using the app

Run `npm run dev` and open the URL it prints. What the screens do is in the
[app shell spec](../docs/specs/app-shell/spec.md). The app is light or dark,
following the system's setting.

### Home

The address `#/`. An unknown address leads here. From top to bottom it has:

- the title and its line;
- the primary button, **Start lesson 1** or **Start lesson 2** for the first
  lesson not yet completed, which opens [lesson 1](#lesson-1) or
  [lesson 2](#lesson-2), or **Flow** once both are, which starts the main
  [Flow](#flow);
- a second button, **Flow**, beside it once lesson 1 is completed and lesson 2 is
  not;
- your progress: the minutes practised and the days in a row, once there is
  something to show;
- **Yang 24**, the path of its 24 lessons. Lessons 1 and 2 each have their name as
  a link, **Learn**, **Flow** and a list to choose 1, 2 or 3 times for that Flow;
  the others say "Coming soon". The name opens Learn until the lesson is
  completed, and after that its Flow, as many times as chosen. A completed lesson also has a
  **Study the movement** link, which opens
  [the Movement screen](#the-movement-screen).

The exact rules are
[SHELL-9](../docs/specs/app-shell/spec.md#requirement-shell-9-home).

### Your progress

The app stores the lessons you completed, with the day of the first time, and
the seconds you practised per day. What counts is in the
[progress spec](../docs/specs/progress/spec.md). It is in `localStorage` under
the key `shifu.progress`, only in this browser, and is sent nowhere.

To clear it, clear the site's data in the browser's settings, or run
`localStorage.removeItem('shifu.progress')` in the console of the browser's
developer tools. Then reload the page.

### Lesson 1

The address `#/lesson/1` plays lesson 1 (Learn), a guided lesson of under 2 minutes, as
soon as it opens ([lessons spec](../docs/specs/lessons/spec.md)). It has five
rounds of the movement, the first three at half speed
([LESSON-12](../docs/specs/lessons/spec.md#requirement-lesson-12-lesson-1)). The
references its teaching follows are in
[`lesson-1.md`](src/lessons/lesson-1.md). **Home**, at the top left, leads back.
Playing the lesson to the end completes it.

The current cue is shown as a caption, and the cues marked to be spoken are also
spoken, in English, from recordings ([voice spec](../docs/specs/voice/spec.md)).
When you open the page by its address, or reload it, it is silent until you
press something; the next cue is then heard. The captions carry every word, also
when a recording cannot be played. In a browser that cannot play audio there are
no voice controls. A progress bar shows how far the lesson is
([LESSON-10](../docs/specs/lessons/spec.md#requirement-lesson-10-progress)).
The row of controls is below the canvas. On a phone held sideways, in landscape
at most 30rem (480 px) high and at least 35rem (560 px) wide, the progress bar,
the caption and the buttons stand in a column to the right of the figure
instead, and the figure has the full height
([SHELL-4.3](../docs/specs/app-shell/spec.md#scenario-shell-43-the-lesson-page-sideways)).

- **Pause / Play** pauses and resumes the lesson. After the lesson ends or after
  Exit, **Play** starts it from the beginning. The lesson also pauses when you
  put the page away, for example by locking the phone
  ([VOICE-2.3](../docs/specs/voice/spec.md#scenario-voice-23-putting-the-page-away)).
- **Back** restarts the segment or returns to the previous one
  ([LESSON-7](../docs/specs/lessons/spec.md#requirement-lesson-7-back)).
- **Next** skips to the next segment.
- **Exit** stops the lesson and returns to its start.
- **Mute** silences the voice until you press it again.
- **More** opens a panel over the lower part of the canvas, right above the
  lesson's text and buttons. Sideways it opens over the progress bar, and
  the text moves to the lower edge of the canvas, so that the figure and the text
  stay in view. It holds the choice of voice: Emma (UK), which is used until you
  choose, Heart (US) or Michael (US), and the camera controls, as below. The
  lesson keeps playing while the panel is open. Pressing **More** again or
  Escape closes it.

The app remembers whether the voice is muted and which voice you chose, in
`localStorage` under the key `shifu.voice`, only in this browser.

### Lesson 2

The address `#/lesson/2` plays lesson 2, Part the wild horse's mane, with the
screen and controls of lesson 1
([LESSON-13](../docs/specs/lessons/spec.md#requirement-lesson-13-lesson-2)). The
references its teaching follows are in
[`lesson-2.md`](src/lessons/lesson-2.md).

### Flow

A Flow is for doing forms you know. You stand still, do the form at full speed in
pairs of rounds, one as taught and one mirrored, and stand still again. Cues name
the breath, and the side you are on. It has the screen and controls of lesson 1.
How it runs is in
[LESSON-14](../docs/specs/lessons/spec.md#requirement-lesson-14-flow).

- **The main Flow**, at `#/flow`, links the lessons you have completed, from
  lesson 1 on, in three pairs. Start it with the **Flow** button on Home.
- **The Flow of one lesson**, at `#/flow/1` or `#/flow/2`, plays that lesson's
  form alone, completed or not. On Home, choose the number of times in the list
  beside the lesson and press its **Flow** link. One time is one pair.

The time a Flow plays counts as practice, but a Flow does not complete a lesson:
only Learn does ([progress spec](../docs/specs/progress/spec.md)).

### The Movement screen

The addresses `#/movement/1` and `#/movement/2` play the movement of lesson 1 or
2 on its own, to study it. On Home, the **Study the movement** link opens it once
its lesson is completed. It starts paused. **Home**, at the top left, leads back.

The bar below the canvas has:

- **Play / Pause**, which starts and stops the movement.
- **Restart**, which goes back to the start.
- **More**, which opens and closes a drawer over the canvas; Escape closes it
  too. The drawer is a bottom sheet in portrait and a side panel otherwise.

The drawer has:

- **Speed**, which sets the playback speed: 0.25x, 0.5x, 1x or 2x.
- **Timeline**, which scrubs through the movement; the readout shows the time
  and the duration in seconds.
- The camera controls, as below.

While the movement plays, the bar fades out, and any input brings it back
([SHELL-6](../docs/specs/app-shell/spec.md#requirement-shell-6-the-bar-fades)).
The first press on a faded bar only brings it back.

### The sample session

On the development server only (`npm run dev`), the address `#/session` plays a
short sample lesson, with the controls of lesson 1. The end-to-end tests of the
session and the voice use it. It is a placeholder with no teaching authority,
and nothing links to it. A build leaves it out, and the address leads to Home
there.

### The hand shapes page

On the development server only, the address `#/hands` shows the figure with each
of the hand shapes
([FIGURE-22](../docs/specs/figure-animation/spec.md#requirement-figure-22-hand-shapes)).
Buttons choose the shape, raised or hanging arms, and the front, side or rear
view. Nothing links to it, and a build leaves it out.

### The camera controls

The Movement screen's drawer and the lesson page's **More** panel have them.

- **Follow me** is the default view: the camera faces the figure and the figure
  is mirrored, so you copy it as your mirror image.
- **Mirror** turns the mirroring on and off.
- **Rotation** turns the camera around the figure. Dragging the canvas does the
  same: the camera orbits horizontally only.
- **Front**, **Side** and **Rear** put the camera at 0, 90 and 180 degrees.
  **Rear** also turns the mirroring off, so you follow the figure from behind.
- On the lesson page the camera also turns by itself, towards the angle the
  lesson asks for at each moment, and back to the front
  ([LESSON-11](../docs/specs/lessons/spec.md#requirement-lesson-11-gentle-turning)).
  A Flow has turns of its own
  ([LESSON-14.6](../docs/specs/lessons/spec.md#scenario-lesson-146-the-camera-turns-in-a-flow)).
  Once you move the camera by a drag, Rotation, Front, Side or Rear, it stays
  where you put it, until **Follow me** starts the turning again. **Mirror** does
  not stop it. The camera does not turn by itself when your device asks for
  reduced motion.

The camera never changes the figure's pose, and it goes along when the figure
walks. The rules are in
[FIGURE-10](../docs/specs/figure-animation/spec.md#requirement-figure-10-camera),
[FIGURE-17](../docs/specs/figure-animation/spec.md#requirement-figure-17-follow-me-view)
and [FIGURE-20](../docs/specs/figure-animation/spec.md#requirement-figure-20-the-view-follows-the-figure).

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
| `npx playwright install chromium webkit` | One-time download of the browsers the e2e tests use. On Linux, add `--with-deps`. |
| `npm run test:e2e` | Runs the Playwright e2e tests in `e2e/`. Playwright starts the dev server itself on port 5199, or on `SHIFU_E2E_PORT` when it is set. Most tests run side by side, with 4 workers, or 3 in CI, in three projects: `chromium`; `chromium-dpr2`, which runs the density tests at device pixel ratio 2; and `webkit`, which runs the tests of the app shell, the voice and the lesson screen (`shell`, `theme`, `bar`, `voice`, `flow`, `lesson-screen`, `lesson-1`, `lesson-2` and `hands.spec.ts`) again in the engine of the iPhone's browser. Playwright's WebKit is not Safari itself. Outside Linux its Tab key goes past links, as Safari's does by default, so there the keyboard tests that need a link run in Chromium only; CI runs them in both. The tests tagged `@real-time` measure real time or count frames, so they run in two projects of their own, `chromium-real-time` and then `webkit-real-time`, one at a time and only after the others have passed. Give a new test that tag when it plays on the real clock. The tests make no sound: headless Chromium is muted, and `e2e/fixtures.ts` sets every real audio element to volume 0, so a spec imports `test` and `expect` from `./fixtures`, not from `@playwright/test`; the lint checks that. The HTML report goes to `playwright-report/`; for a failing test it holds the trace and a screenshot (`npx playwright show-report` opens it). `SHIFU_EVIDENCE=1 npm run test:e2e` also saves the evidence screenshots, with the theme in their names, to the `evidence/` folders of the changes in `docs/changes/` whose tests take them. |
| `npm run test:e2e:chromium-1`, `:chromium-2`, `:webkit`, `:webkit-real-time`, `:chromium-real-time` | The same suite in five parts, for CI: the projects `chromium` and `chromium-dpr2` in two halves, and `webkit` and the two `@real-time` projects whole. Together they run every test once. On one machine, run them one after the other. |
| `npm run lint` | Lints the code with Biome. Warnings fail it too (`--error-on-warnings`), so CI fails on them. |
| `npm run format:check` | Checks the formatting with Biome without changing files. |
| `npm run format` | Formats the code with Biome, writing the changes. |
| `npm run check` | Runs `npm run lint`, `npm run format:check`, `npm run build` and `npm test`, in that order, and stops at the first that fails, with its non-zero exit code: the checks to run before pushing. It leaves out the Playwright browser install and the e2e suite (`npm run test:e2e`), which stay separate. |

Linting and formatting use Biome, decided in [ADR 0007](../docs/adr/0007-lint-and-format-with-biome.md). Its configuration is in `biome.json`. Markdown files are not formatted.

## Recording a lesson

The spoken cues are recordings, made beforehand
([ADR 0014](../docs/adr/0014-recorded-voice.md)). Record again when a spoken cue
of a shipped lesson is new or changed. From the repository root:

```sh
npm --prefix app run voice:record
```

It installs the tools of `tools/voice/`, then makes the clips that are missing
for the lessons and Flows in `src/lessons/shipped.ts`, in every voice, into
`public/voice/`. It writes their list, `src/voice/recordings.json`, and removes
the clips no lesson uses. The first time, it downloads a model of about 90 MB.

To make every clip again, run `npm --prefix app run voice:record -- --all`.

Listen to the new clips afterwards, as no test hears a wrong word, and commit
them with the list.

## Working in a worktree

Parallel sessions each work in their own git worktree (see "Parallel sessions and worktrees" in [`CLAUDE.md`](../CLAUDE.md)). A new worktree has no `node_modules`: run `npm ci` in its `app/` first. Lint, build and unit tests can run in several worktrees at once. Run the e2e suite in one worktree at a time: two suites at once compete for the CPU, and the real-time playback and camera tests then fail (#14). When port 5199 is taken, for example by another worktree's dev server, run the suite on another free port: `SHIFU_E2E_PORT=5200 npm run test:e2e` (in PowerShell: `$env:SHIFU_E2E_PORT = '5200'; npm run test:e2e`).

## Continuous integration

The workflow [`.github/workflows/app-ci.yml`](../.github/workflows/app-ci.yml) runs on every pull request to `main`, drafts included, and on every push to `main`. On Linux with Node 26, it runs the commands listed under Testing in [`CLAUDE.md`](../CLAUDE.md), with the same text and from the repository root: the install, lint, the formatting check, the type check and build, the unit tests, the install of the browsers and the e2e tests, each as its own step. Five jobs run at the same time, each on its own machine, and none waits for another: one for the checks up to the unit tests, and four for the e2e tests: Chromium's two halves, Chromium's `@real-time` tests, and WebKit. The WebKit job runs its `@real-time` tests after the others have passed, so those too have the machine to themselves, and only that job downloads the 140 MB of system packages WebKit needs. When the package mirror is slow, that download passes its limit of 5 minutes and the job fails before any test: re-run the failed job. A new spec falls into a part by itself; a new Playwright project needs a place in one of the `test:e2e:*` scripts, and `src/e2e-parts.test.ts` fails until every test is in exactly one part. When a part takes too long, split it with `--shard`, as Chromium is, and add its command to `CLAUDE.md` and its job to the workflow. `npm --prefix app run lint` there is `npm run lint` here. Two kinds of step are only in CI: `npm --prefix app exec -- playwright install-deps`, which installs the Linux system packages of the browsers a job uses, and, in the jobs that run Chromium only, `npm --prefix app exec -- playwright install chromium`. It is not a required check.

When e2e tests fail, the Playwright HTML report of each job they fail in is attached to the run as an artifact named after the part, for example `playwright-report-webkit`, kept for 14 days: download it from the run's Summary page, unzip it, and open it with `npx playwright show-report <folder>`. A job that failed before its e2e tests has no report.

## Layout

- `src/main.tsx`: loads the stylesheets, mounts the app and, at the first press
  or key, starts the audio element of the voice.
- `src/math/`: vectors and quaternions.
- `src/skeleton/`: the Stick+ figure, pose limits, forward and inverse
  kinematics, and the hand shapes a pose holds (`hands.ts`).
- `src/animation/`: keyframes, interpolation, the steps of the feet
  (`steps.ts`), evaluating a movement at a time, blending between two poses
  (`blend.ts`), going from one pose to another by a blend or by steps
  (`transition.ts`), linking parts of movements (`link.ts`), mirroring a
  movement (`mirror.ts`), and playback.
- `src/movements/`: the movement data (`wuji-qishi.ts` and `part-mane.ts`;
  `test-planted.ts`, `test-wave.ts` and `test-steps.ts` are test fixtures).
- `src/lessons/`: the lesson format (`types.ts`), its validator
  (`validate.ts`), the session that plays a lesson (`session.ts`), lessons 1
  and 2 (`lesson-1.ts` and `lesson-2.ts`, with their references in `lesson-1.md`
  and `lesson-2.md`), the sample lesson of the tests and the development server
  (`sample-lesson.ts`), the function that makes a Flow from lessons
  (`flow.ts`), the list of the lessons and Flows whose cues are recorded
  (`shipped.ts`) and the lesson path of Yang 24, with the lessons that have
  content (`path.ts`).
- `src/progress/`: what the user has practised:
  - the types (`types.ts`), the pure rules (`progress.ts`), the store
    (`store.ts`) and the recorder that the playing screens feed
    (`recorder.ts`);
  - `app-progress.ts`: the app's one store, and the only file there that touches
    `localStorage`, the clock and `pagehide`.
- `src/voice/`: the spoken cues: the types (`types.ts`), the voice that follows
  a session (`voice.ts`), the player of the recordings (`recorded.ts`), their
  list (`recordings.json`), the store of the voice's settings (`settings.ts`) and
  the check that a lesson's cues fit their time (`fit.ts`).
- `src/render/`: the Three.js view, figure meshes and colours.
- `src/ui/`: the React screens and controls:
  - `App.tsx` (the routes), `HomeScreen.tsx`, `MovementScreen.tsx`,
    `SessionScreen.tsx`, and `HandsScreen.tsx` (on the development server only);
  - `FigureStage.tsx`: the canvas, the view's lifetime and the way back to
    Home;
  - the Movement screen's `ControlBar.tsx`, `MoreDrawer.tsx` and `bar-fade.ts`
    (when the bar fades);
  - the session's `LessonControls.tsx`, `LessonProgressBar.tsx` and
    `LessonPanel.tsx` (behind More), and `camera-turn.ts` (how the camera follows
    the lesson's turns);
  - `CameraControls.tsx` and `close-on-escape.ts`, which both screens use;
  - `theme.ts` (reads the colours), `playback-store.ts` (the stores that
    connect the controls to playback and the camera) and `screens.css` (the
    screens' layout).
- `src/styles/`: `tokens.css` (colours, type sizes, spacing and durations) and
  `base.css` (the font and element styles).
- `src/assets/fonts/`: Source Serif 4, the font of headings and captions, under
  OFL-1.1, with its licence in `source-serif-4-LICENSE.txt`.
- `src/testing/`: helpers shared by unit tests (`helpers.ts`), and poses recorded
  before the engine had steps (`recorded-poses.json`), which
  `src/animation/unchanged.test.ts` compares with and which are never written
  again.
- Unit tests sit next to their sources (`*.test.ts`). `src/layers.test.ts`
  checks the dependency rule between the layers and that no shipped file imports
  a test movement (`src/movements/test-*.ts`), and `src/test-commands.test.ts`
  that every test command in `CLAUDE.md` is a step of `app-ci.yml`.
  `src/e2e-parts.test.ts` checks that the e2e commands there are together the
  whole suite.
- `e2e/`: the Playwright tests: `home.spec.ts`, `shell.spec.ts`, `theme.spec.ts`,
  `bar.spec.ts`, `flow.spec.ts`, `lesson.spec.ts`, `lesson-1.spec.ts`, `lesson-2.spec.ts`,
  `lesson-screen.spec.ts`, `voice.spec.ts`, `stickplus.spec.ts`,
  `playback.spec.ts`, `camera.spec.ts`,
  `density.spec.ts`, `viewpoint.spec.ts` and `hands.spec.ts`, with
  `helpers.ts`.
- `public/voice/`: the recordings, one folder per voice.
- `tools/voice/`: the script that makes them (`record.mjs`), with its own
  `package.json` and lockfile.
- `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`: build, e2e and
  TypeScript configuration.
- `biome.json`: lint and format configuration (Biome). `app/` is checked out
  with LF line endings on every platform (`.gitattributes`), because Biome
  checks LF.
