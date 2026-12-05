# Shifu web app

Part of the [Shifu documentation](../README.md#documentation).

The Shifu web app is a walking skeleton: it renders one static stick figure in
the browser. The stack is decided in [ADR 0006](../docs/adr/0006-web-technology-stack.md).

## Prerequisites

- Node.js 26 LTS. npm comes with it. `package.json` sets `engines.node` to
  `>=26`.

## Commands

Run all commands from `app/`.

| Command | What it does |
|---|---|
| `npm ci` | Installs the exact dependencies from `package-lock.json`. |
| `npm run dev` | Starts the Vite dev server. Open the URL it prints (default http://localhost:5173). |
| `npm run build` | Type checks (`tsc --noEmit`) and builds to `dist/`. Its warning that a chunk is larger than 500 kB is expected: that chunk is Three.js ([ADR 0006](../docs/adr/0006-web-technology-stack.md#consequences)). |
| `npm test` | Runs the Vitest unit tests once (`src/**/*.test.ts`). |
| `npx playwright install chromium` | One-time download of the browser the e2e tests use. On Linux, add `--with-deps`. |
| `npm run test:e2e` | Runs the Playwright e2e tests in `e2e/`. Playwright starts the dev server itself on port 5199. The HTML report goes to `playwright-report/`; for a failing test it holds the trace and a screenshot (`npx playwright show-report` opens it). |
| `npm run lint` | Lints the code with Biome. Warnings fail it too (`--error-on-warnings`), so CI fails on them. |
| `npm run format:check` | Checks the formatting with Biome without changing files. |
| `npm run format` | Formats the code with Biome, writing the changes. |

Linting and formatting use Biome, decided in [ADR 0007](../docs/adr/0007-lint-and-format-with-biome.md). Its configuration is in `biome.json`. Markdown files are not formatted.

## Continuous integration

The workflow [`.github/workflows/app-ci.yml`](../.github/workflows/app-ci.yml) runs on every pull request to `main`, drafts included, and on every push to `main`. On Linux with Node 26, it runs `npm ci`, `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, installs Chromium with `npx playwright install --with-deps chromium`, and runs `npm run test:e2e`: the same commands as above. It is not a required check.

When a run fails, the Playwright HTML report is attached to the run as the artifact `playwright-report`, kept for 14 days: download it from the run's Summary page, unzip it, and open it with `npx playwright show-report <folder>`. A run that failed before the e2e tests has no report.

## Layout

- `src/main.ts`: mounts the canvas, with role `img` and an accessible label.
- `src/figure/model.ts`: the figure as pure data: joints with 3D positions and
  six named parts.
- `src/figure/render.ts`: draws the model with Three.js through an orthographic
  camera.
- `src/figure/colors.ts`: the background and figure colours, shared with the
  e2e test.
- `src/figure/model.test.ts`: unit tests for the model.
- `e2e/figure.spec.ts`: the e2e test.
- `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`: build, e2e and
  TypeScript configuration.
- `biome.json`: lint and format configuration (Biome). `app/` is checked out
  with LF line endings on every platform (`.gitattributes`), because Biome
  checks LF.
