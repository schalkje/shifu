# Tasks: Run Shifu on the installed Gimli plugin

Part of the [change folder for #25](design.md).

Build takes the next `todo` task whose dependencies are all `done`, and sets
its status in the commit that completes it. The format is in
[Gimli's change folder rules](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T2 | Install the plugin and run setup |
| B | T3, T4 | Remove the copies |
| C | T5, T6 | Shifu's own documents and the ADR |
| D | T7, T8 | Checks and the pilot issue |

### T1: Install gimli@gimli at project scope, pinned to v0.2.0

- **Stream:** A
- **Depends on:** none
- **Kind:** implement
- **Complexity:** low
- **Owns:** `.claude/settings.json`
- **Covers:** none
- **Status:** done

Remove the local `gimli` marketplace from the owner's config, then in the
worktree add `schalkje/Gimli#v0.2.0` and install `gimli@gimli`, both at
project scope. Save `claude plugin list` output for AC1.

### T2: Run /gimli:setup --ref v0.2.0 and review its diff

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `.github/`, `.gitignore`, `CLAUDE.md`
- **Covers:** none
- **Status:** done

Run setup without `--ruleset`, read `git diff`, keep `app-ci.yml` and anything
Shifu needs, and record what was replaced.

### T3: Remove the copied skills, agents, scripts and vendored plugin

- **Stream:** B
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** low
- **Owns:** `.claude/skills/`, `.claude/agents/`, `scripts/`, `.claude-plugin/`, `vendor/claude-plugins/`
- **Covers:** none
- **Status:** done

### T4: Remove the copied process documents

- **Stream:** B
- **Depends on:** T2
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/lifecycle.md`, `docs/risk-assessment.md`, `docs/ai-review.md`, `docs/repository-settings.md`, `docs/documentation-model.md`, `docs/architecture/agents.md`, `docs/changes/_template/`, `docs/specs/_template/`, `docs/adr/template.md`
- **Covers:** none
- **Status:** done

### T5: Rewrite CLAUDE.md, README.md and Shifu's indexes

- **Stream:** C
- **Depends on:** T3, T4
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `CLAUDE.md`, `README.md`, `docs/gimli-adoption.md`, `docs/architecture/README.md`, `docs/specs/README.md`, `docs/adr/README.md`, `docs/changes/README.md`, `docs/workflow-dependencies.md`
- **Covers:** none
- **Status:** done

### T6: Write ADR 0010

- **Stream:** C
- **Depends on:** T2
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/adr/0010-run-the-lifecycle-from-the-gimli-plugin.md`
- **Covers:** none
- **Status:** done

### T7: Check links, the app and the pinned trace

- **Stream:** D
- **Depends on:** T5, T6
- **Kind:** review
- **Complexity:** low
- **Owns:** none
- **Covers:** none
- **Status:** done

Grep for every removed path. Run the app's lint, build and unit tests, and
the pinned `trace.sh` on `docs/specs`.

### T8: Pilot issue from Refine to Retro on the installed plugin

- **Stream:** D
- **Depends on:** T7
- **Kind:** review
- **Complexity:** medium
- **Owns:** none
- **Covers:** none
- **Status:** deferred

File a small `risk:low` Shifu issue and take it from `/gimli:refine` to
`/gimli:merge` and the interactive `/gimli:retro` on the installed plugin. It
merges before #25. Record its links for AC3 and AC5.

Deferred from Build: the pilot needs an interactive session started by the
owner in this change's worktree on the installed v0.2.0 plugin (this Build
session loads Gimli from a checkout), a full run of another issue, and the
owner's confirmation of the retro's lessons. It runs during Test, before
Evidence, and its links are recorded for AC3 and AC5.
