# 0006. Web technology stack

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-05
- **Issue:** #2

## Context

Shifu has no code yet. [Issue #2](https://github.com/schalkje/shifu/issues/2)
asks for a technology stack and a skeleton that proves it, before any feature
is built. Its requirements:

1. **Platform.** A web app, mobile-friendly, running in current browsers.
   Native apps stay possible later but are not a requirement.
2. **Modern and future-proof.** Every chosen tool is at its latest stable major
   version at the time of the decision, actively maintained (a release in the
   past year), widely adopted, and built on web standards rather than a
   proprietary runtime. Deprecated, legacy or declining options are not chosen.
3. **Free and open source.** Everything needed to build, test and run is free
   and open source, with no paid licences or services.
4. **Windows and Linux.** The app builds and both test suites run on Windows,
   the owner's development machine, and on Linux for later CI.
5. **Rendering.** The approach animates 2D stick figures smoothly and has a
   credible path to 3D figures later without a rewrite.
6. **Minimal skeleton.** The skeleton contains only what is needed to prove the
   stack. No feature code.

The decisions and the plan are in the
[change folder](../changes/2-technology-stack/design.md). Versions and release
dates were checked against the npm registry and nodejs.org on 2026-12-05.

## Decision

Shifu is a web app written in strict TypeScript, built and served with Vite,
rendered with Three.js, unit tested with Vitest, end-to-end tested with
Playwright, and run on Node.js 26 LTS with npm. The app lives in `app/`, apart
from the lifecycle tooling at the repository root.

| Role | Choice | Version | Latest release | Licence | Alternatives not chosen |
|---|---|---|---|---|---|
| Language | TypeScript, `strict: true` | 7.0.2 | 2026-07-08 | Apache-2.0 | Plain JavaScript |
| Build tooling | Vite | 8.4.1 | 2026-12-02 | MIT | webpack, Parcel |
| Rendering | Three.js (`three`), `WebGLRenderer` | 0.187.0 (r187) | 2026-10-30 | MIT | SVG, Canvas 2D, PixiJS, Babylon.js |
| Unit tests | Vitest | 5.1.2 | 2026-11-25 | MIT | Jest |
| End-to-end tests | Playwright (`@playwright/test`), Chromium first | 1.65.2 | 2026-12-01 | Apache-2.0 | Cypress |
| Runtime and packages | Node.js, LTS line "Lithium", with npm | 26.14.0 | 2026-11-30 | MIT | Node 24, pnpm |

`engines` requires Node `>=26`. The committed `package-lock.json` pins exact
versions. The dev dependencies `@types/three` 0.187.0 and `@types/node`
26.6.11 are type definitions for Three.js and Node.js and follow their
versions. The skeleton uses no UI framework, no linter and no formatter.

The stick figure is a pure data model (`app/src/figure/model.ts`): named joints
with 3D positions, with z = 0 for now, grouped into six parts (head, torso,
left arm, right arm, left leg, right leg). A separate renderer
(`app/src/figure/render.ts`) draws it. Moving to 3D later means a perspective
camera and solid limbs, not a new model or renderer.

## Considered options

- **TypeScript 7, strict.** Types protect the figure model and joint maths, and
  it is the standard for modern web code. TypeScript 7 is the native compiler.
  *Plain JavaScript* was not chosen: no type checking for that maths.
- **Vite 8.** The standard build and dev server for web apps, built on ES
  modules, and Vitest shares its configuration. *webpack* is older and needs
  more configuration; *Parcel* has a smaller ecosystem and does not share
  config with the test tool.
- **Three.js r187.** The most widely used web 3D library. It draws 2D through an
  orthographic camera now, real 3D later, and has a WebGPU renderer for later.
  *SVG and Canvas 2D* have no path to 3D. *PixiJS* is 2D only. *Babylon.js* is
  heavier and has a smaller ecosystem.
- **Vitest 5.** Shares Vite's config and transforms, runs TypeScript without a
  separate build, and its API matches Jest's. *Jest* needs its own transform
  setup for TypeScript and ES modules.
- **Playwright 1.65.** Runs on Windows and Linux, starts the Vite dev server
  itself (`webServer`), and adds Firefox, WebKit and mobile viewports later
  without a new tool. *Cypress* was not chosen: Playwright's multi-browser and
  mobile-viewport support is built in and covers the later needs directly.
- **Node.js 26 LTS with npm.** The current active LTS line, and npm ships with
  it, so no other package manager has to be installed. The owner chose it over
  Node 24 (maintenance LTS until April 2028) at Plan. Node 27 is pre-release.
  *pnpm* would be one more tool to install for no need yet.

## How the stack meets each requirement

| Requirement | How it is met |
|---|---|
| Platform | Vite builds a static web app; Three.js uses WebGL, supported by current desktop and mobile browsers; Playwright can test mobile viewports. Native wrappers remain possible later. |
| Modern and future-proof | Every tool is at its latest stable major version on 2026-12-05, each released within the past year (dates in the table, the oldest is 2026-07-08), widely adopted, and built on web standards: ES modules, WebGL with WebGPU to come, and browser automation. No deprecated or declining option was chosen. |
| Free and open source | Every tool is MIT or Apache-2.0 licensed, and none needs a paid service. |
| Windows and Linux | Node.js, Vite, Vitest and Playwright run on both. Commands are npm scripts, with no shell-specific syntax. |
| Rendering | Three.js draws the 2D figure through an orthographic camera; the skeleton draws it once and on resize, and animating it is a render loop over the same scene, which Three.js runs at the display refresh rate. The model and renderer are separate, so 3D is a camera and limb change, not a rewrite. |
| Minimal skeleton | One figure model, one renderer, one unit test file and one end-to-end test prove the stack. No UI framework, linter or formatter is added. |

## Why each tool is expected to stay viable

- **TypeScript:** Microsoft-maintained, the standard language of web tooling;
  version 7 is the native compiler.
- **Vite:** the default build tool of most web frameworks, with a release in
  the week of the decision.
- **Three.js:** the dominant web 3D library with monthly releases; it follows
  the WebGL and WebGPU standards.
- **Vitest:** the test tool of the Vite ecosystem, released in the past month.
- **Playwright:** maintained by Microsoft, released in the week of the
  decision, with Chromium, Firefox and WebKit support.
- **Node.js:** an LTS line with a published support schedule; the next LTS
  line is an upgrade of `engines`, not a change of tool.

## Consequences

- Later changes build on this stack. A different language, build tool,
  renderer or test tool needs a new ADR that supersedes this one.
- Lesson screens and navigation will need a UI framework (React, Svelte or
  Vue). It is deferred to its own ADR, written by the first feature that has UI
  beyond the canvas, so the choice is made with real screens in view. The owner
  agreed to defer it at Plan.
- ESLint, a formatter and continuous integration are not part of this change.
  A follow-up adds CI that runs the unit and end-to-end suites on Linux, and
  linting and formatting go in alongside it.
- Requiring Node `>=26` means contributors need that version installed.
- Three.js makes the production bundle about 530 kB (130 kB gzipped), so
  `npm run build` warns that a chunk is larger than 500 kB. The warning is
  expected; splitting the bundle is a later concern, when there is more code
  to split.
- Tool versions drift. The lockfile pins them, and moving to a new major
  version is a normal change that updates this stack, with an ADR only if the
  tool itself changes.
