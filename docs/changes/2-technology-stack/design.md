# Design: Choose Shifu's technology stack

Part of the [change folders](../README.md).

- **Issue:** #2, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #2, with the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** none. The skeleton proves the stack and is not a feature:
  the first feature that renders figures for practice writes the capability
  spec for it.

## Approach

Decide the stack in [ADR 0006](../../adr/0006-web-technology-stack.md) and
prove it with a walking skeleton in `app/`: a page that renders one static
stick figure, one Vitest unit test and one Playwright e2e test, each run by a
documented npm script. The app lives in `app/` so it stays separate from the
Gimli lifecycle tooling at the root (`scripts/`, `.claude/`, `.github/`,
`docs/`).

The figure is split into a model and a renderer, so the 3D path in the
requirements is built in from the start:

- `app/src/figure/model.ts`: a pure data model, a set of named joints with
  3D positions (z = 0 for now) and six parts: head, torso, left arm, right
  arm, left leg, right leg. A part is an ordered list of joints, with a bone
  between each pair of consecutive joints, or one joint with a radius for
  the head. No rendering imports, so it is unit tested without a browser.
- `app/src/figure/render.ts`: draws the model with Three.js, using an
  orthographic camera facing the figure, so it looks 2D today. Moving to 3D
  later means a perspective camera and solid limbs, not a new model or
  renderer.
- `app/src/main.ts`: mounts the canvas. The canvas has `role="img"` and an
  `aria-label` built from the model's part names ("Stick figure: head, torso,
  left arm, right arm, left leg, right leg"). That makes the figure
  accessible and gives the e2e test something to check besides pixels.

Versions were checked against the npm registry and nodejs.org on
2026-12-05. Build re-checks them when it writes the ADR and takes the latest
stable release of each major at that moment.

## Decisions

1. **Web app built with Vite.** Vite 8 builds and serves the app. It is the
   standard build tool for framework-free and framework web apps, built on
   ES modules, and Vitest shares its config. ADR 0006.
2. **TypeScript, strict mode.** TypeScript 7 (the native compiler) with
   `strict: true`. Type safety for the figure model and joint maths, and it
   is the standard for modern web code. ADR 0006.
3. **Three.js for rendering, model kept separate.** Three.js (r187) through
   its `WebGLRenderer`. It is the most widely used web 3D library, covers 2D
   through an orthographic camera now and real 3D later, and has a WebGPU
   renderer for later. Its alternatives in the ADR: SVG and Canvas 2D (no
   3D path), PixiJS (2D only) and Babylon.js (heavier, and the ecosystem is
   smaller). ADR 0006.
4. **Vitest for unit tests.** Vitest 5. It shares Vite's config and
   transforms, runs TypeScript without a separate build, and its API matches
   Jest's. ADR 0006.
5. **Playwright for e2e tests.** `@playwright/test` 1.65, on Chromium for
   the skeleton. It runs on Windows and Linux, starts the Vite dev server
   itself (`webServer`), and adds Firefox, WebKit and mobile viewports later
   without a new tool. ADR 0006.
6. **Node.js 26 LTS and npm.** `engines` requires Node `>=26`, the current
   active LTS line ("Lithium"), and npm ships with it, so no other package
   manager has to be installed. The committed `package-lock.json` pins
   exact versions. ADR 0006. The owner chose Node 26 LTS over `>=24` (maintenance
   LTS until April 2028) at Plan, and installs Node 26 on the development
   machine, which ran Node 24.12.
7. **No UI framework yet.** The skeleton is framework-free TypeScript.
   Lesson screens and navigation will need a framework (React, Svelte,
   Vue). It is chosen in its own ADR by the first feature that has UI beyond
   the canvas, so that choice is made with real screens in view. ADR 0006
   records this as a consequence. The owner agreed to defer it at
   Plan.
8. **No linting or formatting in this change.** ESLint and a formatter are
   worth adding alongside the CI follow-up. They are not needed to prove the
   stack, and keeping them out keeps this change small.

## Where it lands

This section is the plan's Documentation entry.

- `docs/adr/0006-web-technology-stack.md` (new): the decision, with each
  choice's version, latest release date, alternatives, and how it meets
  every requirement of #2.
- `docs/adr/README.md`: the index lists ADR 0006.
- `docs/architecture/README.md`: Parts describes the app (`app/`: the figure
  model, the renderer and the entry point) and links to ADR 0006.
- `app/README.md` (new): prerequisites, and the commands to install, run, and
  run the unit and e2e tests.
- `README.md`: a short "Running Shifu" section, plus an `app/README.md` row
  in the documentation map (a document next to the folder it describes).
- `CLAUDE.md`: Repository layout gets an `app/` line.
- `docs/changes/README.md`: the index lists this change folder (written by
  Plan).
- Code: `app/package.json`, `app/package-lock.json`, `app/tsconfig.json`,
  `app/vite.config.ts`, `app/playwright.config.ts`, `app/index.html`,
  `app/src/main.ts`, `app/src/figure/model.ts`, `app/src/figure/render.ts`,
  `app/src/figure/model.test.ts`, `app/e2e/figure.spec.ts`, `app/.gitignore`.

## Risks

- **New major versions (TypeScript 7, Vite 8, Vitest 5) may not work well
  together yet.** T6 runs every command on a clean clone. If a pairing
  fails, Build drops back to the previous major of that one tool and records
  why in the ADR and in a `## Build: deviation` comment.
- **WebGL in headless browsers.** Headless Chromium falls back to software
  rendering (SwiftShader), which can fail on some machines. The e2e test
  checks the accessible label and that the canvas is not blank, and does not
  compare screenshots against a baseline, which would differ between
  Windows and Linux.
- **Line endings on Windows.** `.gitattributes` forces LF only for `*.sh`.
  npm and the tools accept CRLF, so no change is needed. T6 confirms this on
  Windows.
