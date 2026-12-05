# Tasks: Run the app's build and tests in CI

Part of the [change folder for #4](design.md).

Build takes the next `todo` task whose dependencies are all `done`, and sets
its status in the commit that completes it. The format is in
[`docs/changes/README.md`](../README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T5 | The decision record and the documentation. |
| B | T2, T3 | Biome, the line endings, and applying them to the code. |
| C | T4 | The CI workflow. |
| D | T6 | Verifying the checks locally on Windows. |

### T1: Write ADR 0007

- **Stream:** A
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/adr/0007-lint-and-format-with-biome.md`, `docs/adr/README.md`
- **Covers:** none
- **Status:** done

Write ADR 0007 from `docs/adr/template.md`, status `Accepted`, from decision 1
in `design.md`. Give Biome's version, release date and licence, the
alternatives (ESLint with typescript-eslint plus Prettier, and oxlint plus
oxfmt) with their versions and why each lost, including the TypeScript 7
peer range of typescript-eslint. Say how Biome meets ADR 0006's bar: current,
maintained, widely adopted, free and open source, Windows and Linux. Add the
row to the index in `docs/adr/README.md`.

### T2: Add Biome and LF line endings for app/

- **Stream:** B
- **Depends on:** none
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/package.json`, `app/package-lock.json`, `app/biome.json`, `.gitattributes`
- **Covers:** none
- **Status:** todo

Install `@biomejs/biome` 2.6.10 as an exact devDependency. Add the scripts
`lint`, `format:check` and `format`, and `app/biome.json` as decision 2 in
`design.md` describes. Add `app/** text=auto eol=lf` to `.gitattributes`.
Do not reformat or fix source files; T3 does that.

### T3: Apply Biome to the existing code

- **Stream:** B
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/src/main.ts`, `app/src/figure/model.ts`, `app/src/figure/render.ts`, `app/src/figure/colors.ts`, `app/src/figure/model.test.ts`, `app/e2e/figure.spec.ts`, `app/vite.config.ts`, `app/playwright.config.ts`, `app/tsconfig.json`, `app/index.html`
- **Covers:** none
- **Status:** todo

Run `npm run format`, then fix what `npm run lint` reports, without changing
behaviour. Afterwards `npm run lint`, `npm run format:check`,
`npx tsc --noEmit`, `npm test` and `npm run test:e2e` all pass. Build commits
the formatting and the lint fixes separately if both are non-trivial.

### T4: Add the app CI workflow

- **Stream:** C
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `.github/workflows/app-ci.yml`
- **Covers:** none
- **Status:** todo

Write `.github/workflows/app-ci.yml` as `design.md` describes:
- triggers on `pull_request` to `main`, drafts included, and on `push` to
  `main`;
- permissions `contents: read`, and a `concurrency` group per ref with
  cancel-in-progress;
- one job `app` on `ubuntu-latest`, with `defaults.run.working-directory: app`
  and a named step for each check, in the order given;
- the pins from decisions 4 and 5, each with its version in a trailing
  comment.

Match the style of the existing workflows, including a header comment saying
what the workflow does.

### T5: Document the checks and the workflow

- **Stream:** A
- **Depends on:** T1, T2, T4
- **Kind:** docs
- **Complexity:** low
- **Owns:** `app/README.md`, `docs/workflow-dependencies.md`, `docs/gimli-adoption.md`, `docs/architecture/README.md`, `CLAUDE.md`
- **Covers:** none
- **Status:** todo

Update each document as "Where it lands" in `design.md` says.

### T6: Verify the checks on Windows

- **Stream:** D
- **Depends on:** T1, T3, T4, T5
- **Kind:** review
- **Complexity:** medium
- **Owns:** none
- **Covers:** none
- **Status:** todo

On a fresh clone of the branch on Windows, run `npm ci`, `npm run lint`,
`npm run format:check`, `npm run build`, `npm test` and `npm run test:e2e`,
and keep the output. Then break one line on purpose, once for lint (an unused
variable) and once for format (wrong indentation), and show that each
command exits non-zero. Review `app-ci.yml` against AC4 and AC7: triggers,
runner, Node version, step order, permissions, pins. Check every link in the
changed documents. Report any gap as a finding.
