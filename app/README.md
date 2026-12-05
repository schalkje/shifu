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
| `npm run test:e2e` | Runs the Playwright e2e tests in `e2e/`. Playwright starts the dev server itself on port 5199. The HTML report goes to `playwright-report/`. |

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
