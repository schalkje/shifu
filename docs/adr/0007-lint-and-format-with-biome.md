# 0007. Lint and format with Biome

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-05
- **Issue:** [#4](https://github.com/schalkje/shifu/issues/4)

## Context

[ADR 0006](0006-web-technology-stack.md) left linting, formatting and
continuous integration for a follow-up. [Issue #4](https://github.com/schalkje/shifu/issues/4)
adds them, so a linter and a formatter must be chosen. They are held to the
same bar as the rest of the stack in ADR 0006: current, actively maintained,
widely adopted, free and open source, and running on Windows and Linux. They
must also work with TypeScript 7.0.2, the version ADR 0006 chose.

The decisions and the plan are in the
[change folder](../changes/4-app-ci/design.md). Versions and release dates were
checked against the npm registry on 2026-12-05.

## Decision

Shifu lints and formats `app/` with Biome (`@biomejs/biome` 2.6.10, released
2026-12-03, licensed MIT OR Apache-2.0). One tool does both. It is written in
Rust and has its own TypeScript parser, so it does not depend on the TypeScript
compiler's API. The owner chose it at Plan.

The commands, the configuration and the line-ending rule are in the
[change folder](../changes/4-app-ci/design.md) and then in
[`app/README.md`](../../app/README.md).

## Considered options

- **Biome 2.6.10.** Linter and formatter in one tool, one configuration file,
  and no TypeScript peer dependency. Chosen.
- **ESLint 10.16.0 with typescript-eslint 8.74.0 and Prettier 3.10.2** (all
  MIT). The most established combination, but it is three packages and two
  tools. It lost on TypeScript 7: typescript-eslint 8.74.0 declares the peer
  dependency `typescript: '>=4.8.4 <6.1.0'`, and supports TypeScript 7 only
  through `@typescript/native` aliased to a 7.1 pre-release
  (`>=7.1.0-dev.20261009.1 || >=7.1.0-beta <7.1.0-dev`). Shifu uses TypeScript
  7.0.2, so this combination would need a second, older TypeScript or a peer
  override.
- **oxlint 1.96.0 (MIT) with oxfmt 0.81.0.** Fast and promising, with the same
  one-vendor design. It lost because the formatter is still below 1.0, which
  is not yet the stable, widely adopted tool the bar asks for.

## How Biome meets the bar

| Requirement | How it is met |
|---|---|
| Current | 2.6.10 is the latest release, from 2026-12-03. |
| Maintained | A release two days before the decision. |
| Widely adopted | A mainstream alternative to ESLint and Prettier for TypeScript projects. |
| Free and open source | MIT OR Apache-2.0, and no paid service. |
| Windows and Linux | Ships prebuilt native binaries for both, installed by npm. |

## Consequences

- The same commands run locally and in CI. `npm run lint` runs
  `biome lint --error-on-warnings`, because the recommended preset reports
  some rules, such as unused variables, as warnings, which Biome otherwise
  lets pass with exit code 0.
- The existing code is formatted once, in this change.
- Biome does not do type-aware linting the way typescript-eslint does.
  `tsc --noEmit`, run by `npm run build`, remains the type check.
- If typescript-eslint later supports TypeScript 7 stable, a superseding ADR
  can revisit this choice. Until then, a different linter or formatter needs
  a new ADR that supersedes this one.
