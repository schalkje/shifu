# Shifu

Shifu is a Tai Chi app: your personal Tai Chi master. It guides practice from
easy to advanced and teaches through a graphical interface, starting with stick
figures. All work on Shifu follows the [Gimli](https://github.com/schalkje/Gimli)
development lifecycle, which comes from the Gimli plugin pinned in
`.claude/settings.json`, not from a copy, as recorded in
`docs/gimli-adoption.md` and
[ADR 0010](docs/adr/0010-run-the-lifecycle-from-the-gimli-plugin.md).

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
- Merge a `risk:high` or higher pull request, or one that adds
  an ADR, only on the owner's explicit instruction in that session, and record
  it in a pull request comment first:
  `Human approval: <owner> instructed the merge on <date>.` `/gimli:merge`
  follows this rule: it merges `risk:low` and `risk:medium` pull requests that
  meet the Review exit criteria with no human step, except one that adds an
  ADR, which stays with the owner. It waits while a person's objection is
  open, and for `risk:medium` records a `Standing approval:` comment first, as
  Review in `${CLAUDE_PLUGIN_ROOT}/docs/lifecycle.md` says.
- Do not change, disable or delete the ruleset or the repository's merge
  settings unless the owner asks in that session. The admin credentials Claude
  runs with could; that is why this rule exists.
- Record decisions and evidence in GitHub, not only in the conversation. Plans
  go on the issue as a `## Plan` comment, which for a large change links to its
  change folder in `docs/changes/`; test evidence goes in the pull request body.
<!-- gimli:end -->

## Testing

The test commands `/gimli:test` runs, from the repository root. Each runs
the app's npm scripts in `app/` (details in [`app/README.md`](app/README.md)):

- `npm --prefix app ci`: installs the dependencies from the lockfile.
- `npm --prefix app run lint`: Biome lint.
- `npm --prefix app run format:check`: the Biome formatting check.
- `npm --prefix app run build`: the type check and production build.
- `npm --prefix app test`: the unit tests.
- `npm --prefix app exec -- playwright install chromium webkit`: the
  browsers the end-to-end tests drive.
- `npm --prefix app run test:e2e:chromium-1`: the end-to-end tests in
  Chromium, the first half.
- `npm --prefix app run test:e2e:chromium-2`: the second half.
- `npm --prefix app run test:e2e:webkit`: the end-to-end tests in WebKit.
- `npm --prefix app run test:e2e:webkit-real-time`: the end-to-end tests that
  measure real time, in WebKit.
- `npm --prefix app run test:e2e:chromium-real-time`: the same in Chromium.

The five end-to-end commands together are the whole e2e suite, which `npm
--prefix app run test:e2e` runs at once. On one machine, run them one after the
other. Run the e2e suite in one worktree at a time, and set `SHIFU_E2E_PORT` to
move it off port 5199 (see Parallel sessions and worktrees below). In CI, the
workflow `App CI` (`.github/workflows/app-ci.yml`) runs every command above,
with the same text and from the root, the end-to-end ones spread over four
machines, so `/gimli:test` takes CI's result and does not run them again. Change
a command in both files together. The workflow `CI` (`.github/workflows/ci.yml`)
runs Gimli's `trace.sh` on `docs/specs`, and fails on a scenario without a
**Verified by** line.

## Repository layout

- `README.md`: what Shifu is, and the documentation map.
- `app/`: the Shifu web app, its unit and e2e tests; see `app/README.md`.
- `docs/gimli-adoption.md`: the pinned Gimli release, what setup wrote, what
  Shifu keeps of its own, and how to update.
- `docs/specs/`, `docs/architecture/`, `docs/adr/`, `docs/changes/`: Shifu's
  capability specs, architecture, decisions and change folders.
- `docs/workflow-dependencies.md`: the pins of `app-ci.yml`.
- `scripts/claude.ps1`: starts Claude Code in the checkout it is in.
- `scripts/tests/`: empty on purpose; Gimli's `CI` workflow traces the specs
  only when this folder exists (`docs/gimli-adoption.md`).
- `.claude/settings.json`: the Gimli pin: the marketplace at `v0.5.0` and the
  enabled plugin `gimli@gimli`.
- `.github/`: the work item and pull request templates and the workflows
  `claude.yml`, `claude-code-review.yml` and `ci.yml`, all written by Gimli's
  setup, and the app's CI workflow `app-ci.yml`, which is Shifu's.

Gimli's skills, agents, scripts and process documents live in the plugin, not
here. What `/gimli:setup` wrote (the templates, the three workflows, the block
in this file between the `gimli` markers, and `.claude/settings.json`) is
setup's, and is changed only by rerunning `/gimli:setup`. `README.md`, this
file outside the markers, `.github/workflows/app-ci.yml` and the content of
`docs/specs/`, `docs/architecture/`, `docs/adr/` and `docs/changes/` are
Shifu's own. A problem with something setup wrote or with the plugin is filed
as a lesson (below).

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
  [Gimli's lifecycle](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md#documentation-rule).
  Where a new document goes is in
  [Gimli's documentation model](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/documentation-model.md).

### Working style

- One change is one issue and one pull request. A large change gets a change
  folder at Plan instead of being split; work that is really several changes
  becomes children of a parent issue (Parent issues in
  [Gimli's lifecycle](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md)).
- When a stage cannot be completed as specified, say so explicitly in the issue
  or pull request rather than silently adapting the process.
- Fix small review findings in the current change. Dismiss a nit with a
  one-line reason in the `## AI review` comment rather than fixing it or
  filing a follow-up. A follow-up issue is only for an important finding that
  does not fit the change.

### Parallel sessions and worktrees

Several Claude sessions may work on Shifu at once. Each works in its own git
worktree, so no session switches branches under another.

- One issue, one worktree, at `.claude/worktrees/<type>-<short-description>`,
  on the branch `<type>/<short-description>` from `origin/main`. The folder is
  the branch name with every `/` replaced by `-`, as the `/gimli:*` skills name
  it. Run `git fetch origin`, then
  `git worktree add --no-track -b <type>/<d> .claude/worktrees/<type>-<d> origin/main`,
  then enter it (Claude Code's worktree tool with `path`) and run
  `claude plugin install gimli@gimli --scope project` in it, since a
  project-scope install is recorded per folder. `--no-track` leaves the branch
  without an upstream until its first `git push -u`, as the `/gimli:*`
  skills' own worktree step does. Plan with a change
  folder, Build, and fixes during Test and Review all happen inside it.
  `.gitignore` ignores `.claude/worktrees/`.
- Never `git checkout` or `git switch` in the checkout a session started in.
  The `/gimli:*` stage skills find or add the change's worktree themselves,
  the same way, and work in it.
- To branch from or compare with `main`, `git fetch origin` and `origin/main`
  are enough; the worktree command above already branches from `origin/main`.
  Update local `main` only with `git pull --ff-only` in the main checkout
  itself, never from another worktree, as
  [Gimli's lifecycle](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/lifecycle.md#parallel-sessions-and-worktrees)
  says, and only when that checkout's working tree is clean and no other
  session works in it: the pull updates that checkout's files.
  `git fetch origin main:main` does not work here: git refuses it while any
  checkout has `main` checked out.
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
request the lesson came from. Shifu has no local copy of Gimli to change, so
the lesson is the way a fix reaches Shifu: in a later Gimli release, taken up
with `/gimli:setup --ref <tag>` (`docs/gimli-adoption.md`).
