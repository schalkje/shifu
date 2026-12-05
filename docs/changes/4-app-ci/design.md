# Design: Run the app's build and tests in CI

Part of the [change folders](../README.md).

- **Issue:** #4, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #4, with the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** none. CI and code style are tooling, not a capability of
  Shifu.

## Approach

Add one tool, Biome, that both lints and formats the TypeScript in `app/`,
record the choice in [ADR 0007](../../adr/0007-lint-and-format-with-biome.md),
and apply it to the existing code in a commit of its own. Then add a
workflow, `.github/workflows/app-ci.yml`, that runs the same npm scripts a
developer runs locally, on Linux, for every pull request to `main` and every
push to `main`.

The workflow has one job, `app`, with `working-directory: app` and these
steps in order: checkout, `actions/setup-node` with Node 26 and the npm cache
keyed on `app/package-lock.json`, `npm ci`, `npm run lint`,
`npm run format:check`, `npm run build`, `npm test`,
`npx playwright install --with-deps chromium`, and `npm run test:e2e`. Each
step is named, so a failure shows which check failed. Its permissions are
`contents: read`, it uses no secrets, and a `concurrency` group per ref
cancels a superseded run.

Versions were checked against the npm registry and GitHub on 2026-12-05;
Build re-checks them when it writes the ADR.

## Decisions

1. **Biome for linting and formatting.** `@biomejs/biome` 2.6.10 (released
   2026-12-03, MIT OR Apache-2.0). It is one tool, written in Rust, with its
   own TypeScript parser, so it does not depend on the TypeScript compiler's
   API. That matters here: typescript-eslint 8.74.0 declares
   `typescript >=4.8.4 <6.1.0` as its peer, and supports TypeScript 7 only
   through a 7.1 pre-release, so ESLint with typescript-eslint would not
   install cleanly next to the TypeScript 7.0.2 that ADR 0006 chose.
   Alternatives for ADR 0007: ESLint 10.16 with typescript-eslint plus
   Prettier 3.10 (two tools, and the TypeScript 7 peer conflict above), and
   oxlint 1.96 plus oxfmt 0.81 (fast and promising, but the formatter is
   still below 1.0). ADR 0007. The owner chose Biome at Plan.
2. **Scripts.** `lint` runs `biome lint --error-on-warnings .` (added at
   Build: without the flag, warnings such as unused variables exit 0),
   `format:check` runs
   `biome format .`, and `format` runs `biome format --write .`. `biome.json`
   uses the recommended lint rules, two-space indentation, single quotes and
   a line width of 100, close to the current code, so the reformatting stays
   small. It ignores `node_modules`, `dist`, `test-results` and
   `playwright-report`, and leaves out `package-lock.json`.
3. **LF line endings for `app/`.** Biome writes and checks LF. Git on the
   owner's Windows machine has `core.autocrlf=true`, which checks files out
   with CRLF, so `format:check` would fail locally and pass in CI. A rule
   `app/** text=auto eol=lf` in `.gitattributes` checks `app/` out with LF on
   every platform. `.gitattributes` came from Gimli, so the change is
   recorded in `docs/gimli-adoption.md`.
4. **Reuse the existing checkout pin.** `actions/checkout` stays at
   `d23441a48e516b6c34aea4fa41551a30e30af803` (v6.1.0), the pin the other
   two workflows use, so the repository has one pin per action. v7.0.1 is
   out; moving all workflows to it is a separate pin update, as
   `docs/workflow-dependencies.md` describes.
5. **Pin `actions/setup-node` at v7.2.0,**
   `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (released 2026-12-02), with
   `node-version: 26` and `cache: npm`.
6. **Not a required check.** The ruleset is not touched (#4, Out of scope).

## Where it lands

This section is the plan's Documentation entry.

- `docs/adr/0007-lint-and-format-with-biome.md` (new): the lint and format
  decision, versions, alternatives and the TypeScript 7 reason.
- `docs/adr/README.md`: the index lists ADR 0007.
- `docs/workflow-dependencies.md`: `actions/setup-node` is a new row in
  "What is pinned", and `app-ci.yml` is added to the `actions/checkout` row.
- `docs/gimli-adoption.md`: records Shifu's changes to two Gimli files,
  `docs/workflow-dependencies.md` and `.gitattributes`.
- `docs/architecture/README.md`: Parts says the app is linted, formatted and
  tested in CI by `app-ci.yml`, linking to ADR 0007.
- `app/README.md`: the `lint`, `format:check` and `format` commands, and a
  CI section naming the workflow.
- `CLAUDE.md`: the Repository layout line for `.github/` names the app CI
  workflow.
- `docs/changes/README.md`: the index lists this change folder (written by
  Plan).
- Code and config: `.github/workflows/app-ci.yml` (new), `app/biome.json`
  (new), `app/package.json`, `app/package-lock.json`, `.gitattributes`, and
  formatting changes across `app/src/`, `app/e2e/` and the `app/*.ts`
  config files.

## Risks

- **Line endings.** After the `.gitattributes` rule, the Windows working copy
  still has CRLF until files are checked out again. T2 renormalises and
  re-checks out `app/`, and T6 confirms `format:check` passes on Windows.
- **WebGL on the Linux runner.** Headless Chromium uses SwiftShader. The e2e
  pixel check counts any clearly dark pixel since PR #3, but this is its
  first Linux run. If it fails, Build investigates rather than loosening the
  test, and records a deviation.
- **Recommended lint rules may flag existing code**, for example the
  non-null assertion in `main.ts`. T3 fixes real findings. A rule is turned
  off in `biome.json` only with a one-line reason there, and recorded as a
  deviation.
- **Reformatting touches many files.** T3 keeps it in its own commit, which
  changes formatting only.
