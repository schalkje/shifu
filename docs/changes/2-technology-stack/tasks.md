# Tasks: Choose Shifu's technology stack

Part of the [change folder for #2](design.md).

Build takes the next `todo` task whose dependencies are all `done`, and sets
its status in the commit that completes it. The format is in
[`docs/changes/README.md`](../README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T5 | The decision record and the documentation that points to it. |
| B | T2, T3, T4 | The walking skeleton and its tests. |
| C | T6 | Verifying the whole change on Windows. |

### T1: Write ADR 0006

- **Stream:** A
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/adr/0006-web-technology-stack.md`, `docs/adr/README.md`
- **Covers:** none
- **Status:** done

Write ADR 0006 from `docs/adr/template.md`, status `Accepted`, from the
decisions in `design.md`. For each of language, build tooling, rendering,
unit test tool, e2e test tool and runtime, give the choice, the version, its
latest release date (re-checked on the day with `npm view <pkg> time` and
nodejs.org), at least one alternative and why it lost, and how the choice
meets each requirement in #2: web platform, modern and future-proof, free
and open source, Windows and Linux, smooth 2D with a 3D path, no feature
code. Consequences name the deferred UI framework ADR and the CI follow-up.
Add the row to the index in `docs/adr/README.md`.

### T2: Scaffold the app and the figure

- **Stream:** B
- **Depends on:** none
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/package.json`, `app/package-lock.json`, `app/tsconfig.json`, `app/vite.config.ts`, `app/index.html`, `app/src/main.ts`, `app/src/figure/model.ts`, `app/src/figure/render.ts`, `app/.gitignore`
- **Covers:** none
- **Status:** done

Create the Vite + TypeScript app in `app/` with the versions in `design.md`,
`engines.node` set to `>=26`, and npm scripts `dev`, `build`, `test` (Vitest,
single run) and `test:e2e` (Playwright). `model.ts` exports a function that
returns the figure's joints (3D positions) and its six named parts.
`render.ts` draws it with Three.js through an orthographic camera.
`main.ts` mounts the canvas with `role="img"` and an `aria-label` built from
the part names. `app/.gitignore` ignores `node_modules/`, `dist/`,
`test-results/` and `playwright-report/`. No feature code.

### T3: Unit test the figure model

- **Stream:** B
- **Depends on:** T2
- **Kind:** test-unit
- **Complexity:** low
- **Owns:** `app/src/figure/model.test.ts`
- **Covers:** none
- **Status:** done

With Vitest, check that the model has exactly the parts head, torso, left
arm, right arm, left leg and right leg; that every bone joins two joints that
exist; and that the head is above the torso and the feet are below the hips.
Before committing, break the model on purpose once to show that the test can
fail.

### T4: E2e test the rendered figure

- **Stream:** B
- **Depends on:** T2
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/playwright.config.ts`, `app/e2e/figure.spec.ts`
- **Covers:** none
- **Status:** done

Configure Playwright with Chromium and a `webServer` that starts the Vite
dev server. The test loads the page and checks that a canvas with role `img`
and the label "Stick figure: head, torso, left arm, right arm, left leg,
right leg" is visible, and that the canvas is not blank: its screenshot holds
pixels in both the background colour and the figure colour. No baseline
screenshot comparison.

### T5: Document the app and the stack

- **Stream:** A
- **Depends on:** T1, T2
- **Kind:** docs
- **Complexity:** low
- **Owns:** `app/README.md`, `README.md`, `docs/architecture/README.md`, `CLAUDE.md`
- **Covers:** none
- **Status:** done

Write `app/README.md`: prerequisites (Node 26 LTS), `npm ci`, `npm run dev`,
`npm test`, `npx playwright install chromium` and `npm run test:e2e`. In
`README.md`, add a short "Running Shifu" section that links to it, and an
`app/README.md` row in the documentation map. Replace the "None yet" under
Parts in `docs/architecture/README.md` with the app's parts, linking to ADR
0006. Add an `app/` line to Repository layout in `CLAUDE.md`.

### T6: Verify on a clean Windows clone

- **Stream:** C
- **Depends on:** T1, T3, T4, T5
- **Kind:** review
- **Complexity:** medium
- **Owns:** none
- **Covers:** none
- **Status:** todo

In a fresh clone of the branch on Windows, follow `app/README.md` exactly:
install, start the app, run `npm test` and `npm run test:e2e`, and keep the
output and a screenshot of the running app for the evidence. Check ADR 0006
against every requirement in #2 and every link in the changed documents.
Report any gap as a finding for Build to fix.
