# Shifu

Your personal Tai Chi master. Learn, practice and master Tai Chi through
interactive visual guidance, progressive lessons and mindful movement.

Shifu guides practice from easy to advanced and teaches Tai Chi through a
graphical interface, starting with stick figures. Its requirements are refined
issue by issue in this repository.

Shifu is built with the [Gimli](https://github.com/schalkje/Gimli) development
lifecycle: every change starts as an issue from the work item template and
goes through Refine, Plan, Build, Test, Evidence, Assess, Review and Merge
([Gimli's lifecycle](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md)).
Gimli is a Claude Code plugin, pinned to `v0.5.0` in `.claude/settings.json`.
The pin and what was set up are in
[`docs/gimli-adoption.md`](docs/gimli-adoption.md).

## Running Shifu

The app is in [`app/`](app/). It needs Node.js 26 LTS. Its commands, and how to
run its unit and e2e tests, are in [`app/README.md`](app/README.md).

## Setting up a clone for the lifecycle

In a new clone, and in each new worktree (`CLAUDE.md`, Parallel sessions and
worktrees), install the plugin at project scope; the install is recorded for
the folder it runs in:

```sh
claude plugin install gimli@gimli --scope project
```

In PowerShell, `scripts/claude.ps1` starts Claude Code in the checkout it is in,
from any folder. Extra arguments go to `claude`, for example
`.\scripts\claude.ps1 --continue`.

The stage skills are then `/gimli:<stage>`. The steps, and how to update, are
in [Gimli's installing guide](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/installing.md).

## Documentation

### Specification and architecture

The documentation is layered: start here and follow the links down. The
[documentation model](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/documentation-model.md)
explains the layers.

| Document | What it covers |
|---|---|
| [`docs/specs/README.md`](docs/specs/README.md) | What Shifu does: the index of specs, and where the spec format is defined. |
| [`docs/architecture/README.md`](docs/architecture/README.md) | How Shifu is built: its parts, the principles changes are reviewed against, and where Gimli's documents fit. |
| [`docs/adr/README.md`](docs/adr/README.md) | Why Shifu is built this way: the index of architecture decision records, including [ADR 0010](docs/adr/0010-run-the-lifecycle-from-the-gimli-plugin.md), which moved the lifecycle to the plugin. |
| [`docs/changes/README.md`](docs/changes/README.md) | How each large change is planned: the index of change folders, and where the formats are defined. |

### Process, review and repository controls

These are Gimli's documents, at the pinned release `v0.5.0`.

| Document | What it covers |
|---|---|
| [Lifecycle](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md) | The specification: principles, stage labels, every stage's entry and exit criteria and artifact, the documentation rule, returning to an earlier stage, and what is automated. |
| [Risk assessment](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/risk-assessment.md) | Risk tiers, the dimensions that score them, the procedure, and escalation. |
| [Documentation model](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/documentation-model.md) | The layers of the documentation, how they link, and where a new document goes. |
| [AI review](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/ai-review.md) | How the AI review workflow behaves, the local `/code-review` fallback, asking Claude on a pull request, and the cases where the workflow skips. |
| [Repository settings](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/repository-settings.md) | The `protect-main` ruleset and merge settings, what they enforce and what stays a process rule, and recovery. |
| [Installing Gimli](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/installing.md) | Installing the plugin, setting a repository up with `/gimli:setup`, and updating to a new release. |

### Tooling

| Document | What it covers |
|---|---|
| [`app/README.md`](app/README.md) | The Shifu web app: prerequisites, commands to run it and its unit and e2e tests, and its layout. |
| [`app/src/lessons/lesson-1.md`](app/src/lessons/lesson-1.md) | Lesson 1: the published references its movement and cues follow, and how to check them. |
| [`app/src/lessons/lesson-2.md`](app/src/lessons/lesson-2.md) | Lesson 2: the published references its movement and cues follow. |
| [`docs/workflow-dependencies.md`](docs/workflow-dependencies.md) | The pinned actions of Shifu's `app-ci.yml`, and how to update them. |
| [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) | The pull request body that carries the evidence and the final risk assessment. |

### Agent instructions

| Document | What it covers |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | The rules Claude Code follows in this repository: how work happens, testing, layout, and conventions. |
| [`docs/gimli-adoption.md`](docs/gimli-adoption.md) | The pinned Gimli release, what setup wrote, what Shifu keeps of its own, how to update, and how lessons go back to Gimli. |
