# Design: Run Shifu on the installed Gimli plugin

Change folder for [#25](https://github.com/schalkje/shifu/issues/25). Tasks:
[tasks.md](tasks.md).

## Why a folder

The change has more than about five steps, in several streams: install and
set up, remove the copies, rewrite Shifu's own documents, and a pilot issue run
on the plugin.

## Approach

- **Pin:** Gimli `v0.2.0`. `.claude/settings.json` (written by
  `/gimli:setup --ref v0.2.0`) names the marketplace `schalkje/Gimli` at that
  ref and enables `gimli@gimli`. Install with
  `claude plugin marketplace add schalkje/Gimli#v0.2.0 --scope project` and
  `claude plugin install gimli@gimli --scope project`, run from the change's
  worktree.
- **Marketplace collision:** the owner's Claude config holds a local
  marketplace `gimli` (C:\repo\Gimli). One account holds one `gimli`
  marketplace (Gimli's installing guide), so the local one is removed, and
  Gimli work uses `claude --plugin-dir C:\repo\Gimli`, as the owner decided.
- **Setup:** `/gimli:setup --ref v0.2.0` writes the templates, `claude.yml`,
  `claude-code-review.yml`, the new `ci.yml` (trace job), the `lesson` label,
  `.claude/settings.json`, the Gimli block of `CLAUDE.md` and `.gitignore`.
  Read `git diff` and carry over what Shifu needs: `app-ci.yml` is untouched;
  the `actions/checkout` v7.0.1 pin is already Gimli's; the review workflow
  now loads `code-review@gimli` from Gimli's marketplace, so Shifu's
  `.claude-plugin/` and `vendor/claude-plugins/` go.
- **Remove the copies:** `.claude/skills/`, `.claude/agents/`, `scripts/`
  (including `scripts/tests/trace_test.sh`, Gimli's test of `trace.sh`),
  `.claude-plugin/`, `vendor/claude-plugins/`, and the process documents that
  only served them: `docs/lifecycle.md`, `docs/risk-assessment.md`,
  `docs/ai-review.md`, `docs/repository-settings.md`,
  `docs/documentation-model.md`, `docs/architecture/agents.md`,
  `docs/changes/_template/`, `docs/specs/_template/`, `docs/adr/template.md`.
  The skills read these from the plugin.
- **Kept as Shifu's, trimmed:** `docs/specs/README.md`, `docs/adr/README.md`,
  `docs/changes/README.md` keep Shifu's index and link Gimli's format rules;
  `docs/workflow-dependencies.md` keeps only `app-ci.yml`'s pins and links
  Gimli's for the workflows setup writes.
- **CI trace:** with `scripts/tests/` gone, the pinned `ci.yml` passes with a
  notice, as the owner accepted. Evidence adds a local run of the pinned
  `trace.sh` on `docs/specs`. Whether Gimli should trace specs without a
  tests folder is a candidate upstream lesson.
- **Pilot (AC3, AC5):** a new small `risk:low` Shifu issue, run from
  `/gimli:refine` to `/gimli:merge` and `/gimli:retro` in a session that has
  the installed plugin, while #25's pull request is open. The pilot merges
  first; #25's Evidence links it.

## Where it lands

- `CLAUDE.md`: the Gimli block between the markers replaces "How work happens
  here"; new `## Testing` (the app's npm commands from `app/README.md`) and
  `## Conventions` (branches, commits, pull requests, working style,
  worktrees) outside the markers; Repository layout and "Lessons for Gimli"
  updated.
- `README.md`: documentation map without the removed documents, linking
  Gimli's.
- `docs/gimli-adoption.md`: rewritten from a copy record to the plugin pin,
  what Shifu keeps of its own, and the update path.
- `docs/architecture/README.md`: links to the lifecycle point to Gimli.
- `docs/specs/README.md`, `docs/adr/README.md`, `docs/changes/README.md`,
  `docs/workflow-dependencies.md`: trimmed as above; the change folder index
  gets this folder's row.
- `.github/PULL_REQUEST_TEMPLATE.md` and the issue template: Gimli v0.2.0's,
  from setup.
- New ADR `docs/adr/0010-run-the-lifecycle-from-the-gimli-plugin.md`,
  Accepted: Shifu takes Gimli as a pinned plugin rather than a copy, which
  constrains later changes and is costly to reverse.
