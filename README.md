# Shifu

Your personal Tai Chi master. Learn, practice and master Tai Chi through
interactive visual guidance, progressive lessons and mindful movement.

Shifu guides practice from easy to advanced and teaches Tai Chi through a
graphical interface, starting with stick figures. Its requirements are refined
issue by issue in this repository.

Shifu is built with the [Gimli](https://github.com/schalkje/Gimli) development
lifecycle: every change starts as an issue from the work item template and
goes through Refine, Plan, Build, Test, Evidence, Assess, Review and Merge
(`docs/lifecycle.md`). The copied Gimli version and what was adapted are in
[`docs/gimli-adoption.md`](docs/gimli-adoption.md).

## Running Shifu

The app is in [`app/`](app/). It needs Node.js 26 LTS. Its commands, and how to
run its unit and e2e tests, are in [`app/README.md`](app/README.md).

## Documentation

### Specification and architecture

The documentation is layered: start here and follow the links down. The
[documentation model](docs/documentation-model.md) explains the layers.

| Document | What it covers |
|---|---|
| [`docs/documentation-model.md`](docs/documentation-model.md) | The layers of Shifu's documentation, how they link, and where a new document goes. |
| [`docs/specs/README.md`](docs/specs/README.md) | What Shifu does: the capability spec format, scenario IDs, and the index of specs. |
| [`docs/architecture/README.md`](docs/architecture/README.md) | How Shifu is built: its parts, the principles changes are reviewed against, and where the process documents fit. |
| [`docs/adr/README.md`](docs/adr/README.md) | Why Shifu is built this way: when to write an architecture decision record, the format, and the index of decisions. |
| [`docs/changes/README.md`](docs/changes/README.md) | How each large change is planned: the change folder, `tasks.md` and spec delta formats, and the index of change folders. |

### Process

| Document | What it covers |
|---|---|
| [`docs/lifecycle.md`](docs/lifecycle.md) | The specification: principles, stage labels, every stage's entry and exit criteria and artifact, the documentation rule, returning to an earlier stage, and what is automated. |
| [`docs/risk-assessment.md`](docs/risk-assessment.md) | Risk tiers, the dimensions that score them, the procedure, and escalation. |

### Review and repository controls

| Document | What it covers |
|---|---|
| [`docs/ai-review.md`](docs/ai-review.md) | How the AI review workflow behaves, the local `/code-review` fallback, asking Claude on a pull request, and the cases where the workflow skips. |
| [`docs/workflow-dependencies.md`](docs/workflow-dependencies.md) | The pinned actions and vendored plugin the workflows run, what the review loads from `main` and from the pull request, its limits, and how to update a pin or re-vendor the plugin. |
| [`docs/repository-settings.md`](docs/repository-settings.md) | The `protect-main` ruleset and merge settings, what they enforce and what stays a process rule, the exact API calls, and recovery. |
| [`vendor/claude-plugins/README.md`](vendor/claude-plugins/README.md) | Provenance of the vendored `code-review` plugin: upstream commit, tree hash, version. |

### Tooling

| Document | What it covers |
|---|---|
| [`app/README.md`](app/README.md) | The Shifu web app: prerequisites, commands to run it and its unit and e2e tests, and its layout. |
| [`scripts/README.md`](scripts/README.md) | `stage.sh`, `risk.sh`, `guard.sh`, `route.sh`, `trace.sh`, `protect-main.sh`, the shared `lib.sh` and the tests: usage, behaviour and exit codes. |
| [`.claude/skills/_shared/preamble.md`](.claude/skills/_shared/preamble.md) | The steps every stage skill starts with: argument parsing, interactive or not, stage check, and the duplicate guard. |
| [`.claude/skills/refine/SKILL.md`](.claude/skills/refine/SKILL.md) | The `/refine` skill. |
| [`.claude/skills/plan/SKILL.md`](.claude/skills/plan/SKILL.md) | The `/plan` skill. |
| [`.claude/skills/build/SKILL.md`](.claude/skills/build/SKILL.md) | The `/build` skill. |
| [`.claude/agents/gimli-design.md`](.claude/agents/gimli-design.md) | The agent for `design` tasks. |
| [`.claude/agents/gimli-spec.md`](.claude/agents/gimli-spec.md) | The agent for `spec` tasks. |
| [`.claude/agents/gimli-implement.md`](.claude/agents/gimli-implement.md) | The agent for `implement` tasks. |
| [`.claude/agents/gimli-test-unit.md`](.claude/agents/gimli-test-unit.md) | The agent for `test-unit` tasks. |
| [`.claude/agents/gimli-test-e2e.md`](.claude/agents/gimli-test-e2e.md) | The agent for `test-e2e` tasks. |
| [`.claude/agents/gimli-test-design.md`](.claude/agents/gimli-test-design.md) | The agent for `test-design` tasks. |
| [`.claude/agents/gimli-docs.md`](.claude/agents/gimli-docs.md) | The agent for `docs` tasks. |
| [`.claude/agents/gimli-review.md`](.claude/agents/gimli-review.md) | The agent for `review` tasks. |
| [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) | The pull request body that carries the evidence and the final risk assessment. |

### Agent instructions

| Document | What it covers |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | The rules Claude Code follows in this repository: how work happens, merge and ruleset rules, layout, and conventions. |
| [`docs/gimli-adoption.md`](docs/gimli-adoption.md) | Which Gimli commit was copied, what was changed or left out, and how lessons go back to Gimli. |
