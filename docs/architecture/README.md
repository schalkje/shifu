# Architecture

Part of the [Shifu documentation](../../README.md#documentation), in the
architecture layer of the [documentation model](../documentation-model.md).

How Shifu is built: its parts, how they work together, and the principles
changes are reviewed against. What Shifu does is in the
[specs](../specs/README.md); why it is built this way is in the
[ADRs](../adr/README.md).

## Parts

The web app is in [`app/`](../../app/README.md), built with the stack in
[ADR 0006](../adr/0006-web-technology-stack.md). Its parts are:

- the figure model, [`app/src/figure/model.ts`](../../app/src/figure/model.ts):
  pure data, joints with 3D positions, with no rendering imports;
- the renderer, [`app/src/figure/render.ts`](../../app/src/figure/render.ts):
  Three.js, with an orthographic camera now. The 3D view comes later without
  changing the model;
- the entry point, [`app/src/main.ts`](../../app/src/main.ts).

The app is linted and formatted with Biome
([ADR 0007](../adr/0007-lint-and-format-with-biome.md)), and the workflow
[`app-ci.yml`](../../.github/workflows/app-ci.yml) runs its lint, format
check, build, unit tests and end-to-end tests on every pull request and push
to `main`.

The development tooling copied from Gimli is described in
[agents](agents.md), [`scripts/README.md`](../../scripts/README.md) and
[`ai-review.md`](../ai-review.md).

## Principles

Changes are reviewed against these. Each links to where it is defined.

- **GitHub is the system of record.** Anything that matters is written to an
  issue or pull request, not only to a conversation
  ([`lifecycle.md`](../lifecycle.md#principles)).
- **Documentation is the specification.** A change updates the documents
  that describe what it changes, in the same pull request
  ([documentation rule](../lifecycle.md#documentation-rule)).
- **Progressive disclosure.** Short layers that link down to detail
  ([ADR 0001](https://github.com/schalkje/Gimli/blob/bc50858/docs/adr/0001-progressive-disclosure.md)).
- **Scripts are small, deterministic, and use only `gh` and POSIX shell,** so
  they run on Windows, macOS and Linux ([`scripts/README.md`](../../scripts/README.md)).
- **Record before acting.** The scripts that change issue or pull request
  labels or state, `stage.sh` and `risk.sh`, post their comment first, so a
  failure part way leaves the change documented
  ([STAGE-4](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/stage-transitions/spec.md#requirement-stage-4-comment-before-label)).
- **Agents change only their task's files; Build commits.** An agent edits
  the files in its task's Owns list and never commits, pushes or labels;
  Build checks the files and commits
  ([ROUTE-3](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/task-routing/spec.md#requirement-route-3-delegate-the-tasks-of-a-change-folder)).
- **Every scenario is tested, evidenced or marked not yet.** `scripts/trace.sh`
  fails on a scenario that is none of these
  ([traceability spec](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/traceability/spec.md),
  [ADR 0005](https://github.com/schalkje/Gimli/blob/bc50858/docs/adr/0005-traceability.md)).
- **Pinned and vendored dependencies.** Workflow actions are pinned and the
  review plugin is vendored, never edited by hand
  ([`workflow-dependencies.md`](../workflow-dependencies.md)).

## Where the documents in docs/ fit

The documents directly in `docs/`, outside the three layer folders, stay where
they are. This table places each one in a layer; a new one is added here.

| Document | Layer | Notes |
|---|---|---|
| [`documentation-model.md`](../documentation-model.md) | None: it describes the layers | The top of the documentation below `README.md`, and the rule for where a new document goes. |
| [`gimli-adoption.md`](../gimli-adoption.md) | None: it records where the lifecycle files came from | Which Gimli commit was copied and what differs; the input for packaging Gimli as a plugin. |
| [`lifecycle.md`](../lifecycle.md) | Specs | The functional specification of the lifecycle, not yet in capability format. A candidate for conversion. |
| [`risk-assessment.md`](../risk-assessment.md) | Specs | The functional specification of risk tiers, not yet in capability format. A candidate for conversion. |
| [`ai-review.md`](../ai-review.md) | Architecture | How the AI review workflow and its fallback behave. |
| [`workflow-dependencies.md`](../workflow-dependencies.md) | Architecture | What the workflows pin and load, and how to update them. |
| [`repository-settings.md`](../repository-settings.md) | Architecture | The `protect-main` ruleset and merge settings. |
