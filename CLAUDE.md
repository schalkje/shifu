# Shifu

Shifu is a Tai Chi app: your personal Tai Chi master. It guides practice from
easy to advanced and teaches through a graphical interface, starting with stick
figures. All work on Shifu follows the Gimli development lifecycle described in
`docs/lifecycle.md`, copied from [Gimli](https://github.com/schalkje/Gimli) as
recorded in `docs/gimli-adoption.md`.

## How work happens here

- Every change starts as a GitHub issue created from the work item template.
  Do not start implementation from an informal request; create or refine an
  issue first.
- Follow the stages in `docs/lifecycle.md` in order: Refine, Plan, Build, Test,
  Evidence, Assess, Review, Merge. Each stage has entry and exit criteria.
  Do not skip a stage or declare one complete without meeting its exit criteria.
- Assess risk using `docs/risk-assessment.md`. Every change gets an AI review;
  the risk tier decides what human review it needs on top of that.
- Mark a pull request ready for review only when the Evidence stage is
  complete: marking it ready starts the AI review on GitHub
  (`.github/workflows/claude-code-review.yml`). It reviews a pull request
  once; if that review skipped, did not finish, or predates later commits,
  run `/code-review <pr>` on the final diff.
  `@claude` in a comment asks Claude for an explanation or a fix.
- Use the `gh` CLI for all GitHub interaction: reading and updating issues,
  commenting, creating pull requests, applying labels.
- Move issues between stages with `scripts/stage.sh <issue> <stage> [note]`,
  and set the risk tier with `scripts/risk.sh <issue> <tier> [note]`, never by
  editing `stage:*` or `risk:*` labels directly. See `scripts/README.md`.
- `main` accepts changes only through a squash-merged pull request: the
  ruleset `protect-main` enforces it, with no bypass for anyone. See
  `docs/repository-settings.md`. Everything else in Review, including human
  approval, is a process rule GitHub does not check.
- Merge a `risk:medium` or higher pull request only on the owner's explicit
  instruction in that session, and record it in a pull request comment first:
  `Human approval: <owner> instructed the merge on <date>.`
- Do not change, disable or delete the ruleset or the repository's merge
  settings unless the owner asks in that session. The admin credentials Claude
  runs with could; that is why this rule exists.
- Record decisions and evidence in GitHub, not only in the conversation. Plans
  go on the issue as a `## Plan` comment, which for a large change links to its
  change folder in `docs/changes/`; test evidence goes in the pull request body.

## Testing

The test commands `/gimli:test` runs, from the repository root. Each runs
the app's npm scripts in `app/` (details in [`app/README.md`](app/README.md)):

- `npm --prefix app ci`: installs the dependencies from the lockfile.
- `npm --prefix app run check`: Biome lint, the Biome formatting check, the
  type check and production build, and the unit tests, stopping at the first
  that fails.
- `npm --prefix app exec -- playwright install chromium`: the browser the
  end-to-end tests drive.
- `npm --prefix app run test:e2e`: the end-to-end tests.

Run the e2e suite in one worktree at a time, and set `SHIFU_E2E_PORT` to move
it off port 5199 (see Parallel sessions and worktrees below). In CI, the
workflow `App CI` (`.github/workflows/app-ci.yml`) runs the same scripts.

## Repository layout

- `README.md`: what Shifu is, and the documentation map.
- `app/`: the Shifu web app, its unit and e2e tests; see `app/README.md`.
- `docs/gimli-adoption.md`: which Gimli version was copied and what was
  changed or left out.
- `docs/lifecycle.md`, `docs/risk-assessment.md`: the lifecycle and risk tiers.
- `docs/documentation-model.md`: the documentation layers and where a new
  document goes.
- `docs/specs/`, `docs/architecture/`, `docs/adr/`, `docs/changes/`: Shifu's
  capability specs, architecture, decisions and change folders.
- `docs/ai-review.md`, `docs/workflow-dependencies.md`,
  `docs/repository-settings.md`: the AI review, its pins, and the ruleset.
- `scripts/`: the lifecycle helper scripts, documented in `scripts/README.md`.
- `.claude/skills/`, `.claude/agents/`: the stage skills and task agents.
- `.github/`: the work item and pull request templates, the AI review
  workflows, and the app's CI workflow `app-ci.yml`.
- `.claude-plugin/` and `vendor/claude-plugins/`: the vendored `code-review`
  plugin. Never edit it by hand.

The files `docs/gimli-adoption.md` lists as copied or adjusted are Gimli's;
`README.md`, `CLAUDE.md` and the content of `docs/specs/`, `docs/architecture/`,
`docs/adr/` and `docs/changes/` are Shifu's own. A problem with a Gimli file is
filed as a lesson (below). Change the file here as well only when Shifu cannot
wait for Gimli, and record the change in `docs/gimli-adoption.md`.

## Conventions

- Branch names: `<type>/<short-description>`, for example `feature/refine-skill`
  or `fix/issue-template-typo`. Reference the issue number in the pull request.
- Commit messages: imperative mood, one logical change per commit.
- Pull requests target `main` and use `.github/PULL_REQUEST_TEMPLATE.md`.
  Build, or Plan for a change with a change folder, opens the draft with only
  the Summary and linked issue filled; every
  section is filled by the Evidence and Assess stages, which the template
  implements.
- Documentation is the specification. When behaviour and `docs/` disagree,
  fix one of them in the same change, following the documentation rule in
  `docs/lifecycle.md`.

## Working style

- One change is one issue and one pull request. A large change gets a change
  folder at Plan instead of being split; work that is really several changes
  becomes children of a parent issue (`docs/lifecycle.md`, Parent issues).
- When a stage cannot be completed as specified, say so explicitly in the issue
  or pull request rather than silently adapting the process.
- Fix small review findings in the current change. Dismiss a nit with a
  one-line reason in the `## AI review` comment rather than fixing it or
  filing a follow-up. A follow-up issue is only for an important finding that
  does not fit the change.

### Parallel sessions and worktrees

Several Claude sessions may work on Shifu at once. Each works in its own git
worktree, so no session switches branches under another.

- One issue, one worktree, at `.claude/worktrees/<short-description>`, on the
  branch `<type>/<short-description>` from `origin/main`:
  `git fetch origin`, then
  `git worktree add .claude/worktrees/<d> -b <type>/<d> origin/main`, then
  enter it (Claude Code's worktree tool with `path`). Plan with a change
  folder, Build, and fixes during Test and Review all happen inside it.
  `.gitignore` ignores `.claude/worktrees/`.
- Never `git checkout` or `git switch` in the checkout a session started in.
  `/plan` and `/build` still create their branch with `git checkout`: create
  and enter the worktree first, and they then work in it.
- Update `main` without a checkout: `git fetch origin main:main`.
- Take a commit SHA from the pull request
  (`gh pr view <pr> --json headRefOid`) or from the worktree's own `HEAD`,
  never from another checkout.
- Leave every branch and worktree that `git worktree list` shows another
  session using alone: do not check it out, reset, delete, tag or push it.
- After merge, remove the worktree (`git worktree remove <path>`) and delete
  its branch with `git branch -D`, but only once the branch tip equals the
  merged pull request's `headRefOid`.
- Each worktree runs its own `npm ci` in `app/`. Lint, build and unit tests
  can run in several worktrees at once. Run the e2e suite in one worktree at
  a time: its real-time playback tests fail when two suites compete for the
  CPU. `SHIFU_E2E_PORT` moves a run off port 5199, for example while another
  worktree's dev server holds it (`app/README.md`).

## Lessons for Gimli

Shifu is Gimli's second user. When the lifecycle, a skill, a script or a
template gets in the way here, or works well in a way worth keeping, file it
in Gimli:

```sh
gh issue create -R schalkje/Gimli --label lesson --title "[Work item]: <lesson>" --body-file <path>
```

The body uses the headings of Gimli's work item template
(`.github/ISSUE_TEMPLATE/work-item.yml`) and links the Shifu issue or pull
request the lesson came from. A local change to a Gimli file never replaces
filing the lesson.

<!-- gimli:begin -->
## How work happens here

This repository follows the Gimli development lifecycle. Gimli is a Claude
Code plugin, `gimli@gimli`: its stage skills are `/gimli:<stage>`, its agents
`gimli:<kind>`, and its process documents and scripts ship in the plugin. A
path written `${CLAUDE_PLUGIN_ROOT}/...` below is in the installed plugin,
where the skills read and run it. Claude Code fills that variable in only in
a skill's text: outside a skill, run the stage's `/gimli:<stage>` skill, or
use the plugin's folder that `claude plugin list` shows. How to install the plugin, set a repository
up with `/gimli:setup` and update to a new release is in
[Gimli's installing guide](https://github.com/schalkje/Gimli/blob/main/docs/installing.md).

- Every change starts as a GitHub issue created from the work item template.
  Do not start implementation from an informal request; create or refine an
  issue first.
- Follow the stages in `${CLAUDE_PLUGIN_ROOT}/docs/lifecycle.md` in order:
  Refine, Plan, Build, Test, Evidence, Assess, Review, Merge. Each stage has
  entry and exit criteria. Do not skip a stage or declare one complete
  without meeting its exit criteria. A stage with a skill is run as
  `/gimli:<stage> <issue>`, which hands on to the next stage's skill; the
  table at the end of the lifecycle says which stages have one.
- Assess risk using `${CLAUDE_PLUGIN_ROOT}/docs/risk-assessment.md`. Every
  change gets an AI review; the risk tier decides what human review it needs
  on top of that.
- Mark a pull request ready for review only when the Evidence stage is
  complete: marking it ready starts the AI review on GitHub
  (`.github/workflows/claude-code-review.yml`). It reviews a pull request
  once; if that review skipped, did not finish, or predates later commits,
  run `/code-review <pr>` on the final diff.
  `@claude` in a comment asks Claude for an explanation or a fix. Both
  workflows need the Claude GitHub App and the `CLAUDE_CODE_OAUTH_TOKEN`
  secret.
- Use the `gh` CLI for all GitHub interaction: reading and updating issues,
  commenting, creating pull requests, applying labels.
- Move issues between stages with
  `sh "${CLAUDE_PLUGIN_ROOT}/scripts/stage.sh" <issue> <stage> [note]`, and
  set the risk tier with
  `sh "${CLAUDE_PLUGIN_ROOT}/scripts/risk.sh" <issue> <tier> [note]`, never
  by editing `stage:*` or `risk:*` labels directly. See
  `${CLAUDE_PLUGIN_ROOT}/scripts/README.md`.
- Changes reach `main` only through a squash-merged pull request. Where
  `/gimli:setup --ruleset` has applied the `protect-main` ruleset
  (`${CLAUDE_PLUGIN_ROOT}/scripts/protect-main.sh`), GitHub enforces it with
  no bypass for anyone; see
  `${CLAUDE_PLUGIN_ROOT}/docs/repository-settings.md`. Everything else in
  Review, including human approval, is a process rule GitHub does not check.
- Merge a `risk:medium` or higher pull request only on the owner's explicit
  instruction in that session, and record it in a pull request comment first:
  `Human approval: <owner> instructed the merge on <date>.` `/gimli:merge`
  follows this rule: it merges `risk:low` pull requests with no human step,
  except one that adds an ADR, and asks the owner for `risk:medium` and
  higher.
- Do not change, disable or delete the ruleset or the repository's merge
  settings unless the owner asks in that session. The admin credentials Claude
  runs with could; that is why this rule exists.
- Record decisions and evidence in GitHub, not only in the conversation. Plans
  go on the issue as a `## Plan` comment, which for a large change links to its
  change folder in `docs/changes/`; test evidence goes in the pull request body.
<!-- gimli:end -->
