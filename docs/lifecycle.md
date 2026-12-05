# Development lifecycle

Part of the [Shifu documentation](../README.md#documentation).

This document defines the Gimli development lifecycle. It is the specification
that Gimli's skills, agents, and GitHub automation implement. When tooling and
this document disagree, one of them is wrong and must be fixed.

```mermaid
flowchart LR
	idea[Idea] --> refine[Refine] --> plan[Plan] --> build[Build]
	build --> test[Test] --> evidence[Evidence] --> assess[Assess]
	assess --> aiReview[AI review]
	aiReview -->|Low risk| merge[Merge, when ready]
	aiReview -->|Higher risk| humanReview[Human review]
	humanReview --> merge
```

## Principles

- **GitHub is the system of record.** Issues are work items, pull requests are
  the unit of delivery, and comments and labels form the audit trail. Anything
  that matters is written there, not only in an agent conversation.
- **Human involvement follows risk, not ceremony.** Every change is assessed
  using `risk-assessment.md`. Low-risk changes may proceed autonomously;
  higher-risk changes are presented to a human with everything needed for an
  effective review. Today this means `/build` runs unattended, through to the
  draft pull request, only for `risk:low` issues.
- **Each stage has explicit exit criteria.** A stage is complete only when its
  exit criteria are met and its artifact exists. Stages are not skipped.
- **Evidence over assertion.** A claim that something works is backed by test
  output, screenshots, or logs attached to the pull request.
- **Documentation is part of the change.** A change updates the documentation
  that describes what it changes, in the same pull request. The
  [documentation rule](#documentation-rule) says what that covers and where it
  is checked.

## Stage status

Stage progress is recorded on the issue with labels of the form
`stage:<name>`, for example `stage:refine` or `stage:build`. A work item
carries exactly one stage label at any time; a [parent issue](#parent-issues)
carries none. The risk tier is recorded with `risk:<tier>`.

Change the stage with `scripts/stage.sh <issue> <stage> [note]`. It swaps the
label and posts a `Stage: <old> → <new>` comment so the transition is in the
audit trail. Change the tier with `scripts/risk.sh <issue> <tier> [note]`,
which does the same with a `Risk: <old> → <new>` comment. Do not edit stage
or risk labels by hand.

## Parent issues

One change is one issue and one pull request, however large: a large change
gets a [change folder](changes/README.md) at Plan instead of being split.
Work that is really several changes, such as a roadmap, is a **parent
issue**:

- it holds the plan of the whole, and its children are work items, linked as
  GitHub sub-issues, that each run the lifecycle;
- it carries no `stage:*` label; `scripts/stage.sh <issue> parent` removes
  one with a recorded `Stage: <old> → parent` transition;
- it is closed when every child is closed or dropped, with a comment linking
  each child.

## Documentation rule

Documentation is the specification, so a change that alters what a document
describes updates that document in the same pull request. Documentation means
everything that describes behaviour:

- every document under `docs/`, including the three layers of the
  [documentation model](documentation-model.md): the capability specs in
  `docs/specs/`, the architecture in `docs/architecture/`, and the
  architecture decision records in `docs/adr/`;
- `README.md`: its stage, status and documentation map tables, and the
  colours of its lifecycle diagram, which show who carries out each stage;
- `scripts/README.md`, when a script's behaviour changes;
- the skill files under `.claude/skills/`, when a stage's procedure changes;
- the issue and pull request templates under `.github/`;
- the Repository layout section of `CLAUDE.md`.

Where a new document goes, which index lists it, and whether the documentation
map in `README.md` lists it are set in
[where a new document goes](documentation-model.md#where-a-new-document-goes).

The rule is applied at three stages:

- **Plan** names the documents the change updates, or says
  `None, because <reason>`.
- **Evidence** lists the documents updated in the pull request's
  Documentation section, or says `None, because <reason>`. An empty section,
  or a bare `None`, does not meet the Evidence exit criteria.
- **Review** checks the Documentation section against the diff: every
  behaviour the diff changes is reflected in a listed document.

The skills, the pull request template and `CLAUDE.md` refer to this section
rather than repeating the list.

## Stages

### 1. Idea

A need, bug, or improvement is captured as a GitHub issue using the work item
template.

| | |
|---|---|
| Entry | Someone has something they want changed. |
| Artifact | A GitHub issue created from the work item template. |
| Exit | The issue exists with at least a title and a goal statement. Fields may be incomplete. |
| Label | `stage:refine` is applied on creation. |

### 2. Refine

The issue is clarified interactively until it is sufficiently defined to plan.
Gimli asks questions, proposes wording, and updates the issue body.

| | |
|---|---|
| Entry | Issue exists with `stage:refine`. |
| Activity | Clarify goal, scope (in and out), requirements, acceptance criteria, technical considerations, and expected test evidence. If the issue is really several changes, split it into children of a [parent issue](#parent-issues); a single large change stays one issue. |
| Artifact | Updated issue body with all template sections filled. |
| Exit | Acceptance criteria are specific and testable. Expected test evidence is named. Scope boundaries are stated. A preliminary risk tier is proposed. |
| Label | `stage:plan` |

### 3. Plan

An implementation plan is produced and recorded on the issue.

| | |
|---|---|
| Entry | Issue has `stage:plan`. |
| Activity | Inspect the codebase, identify affected files and components, decide on approach, list steps, identify tests to add or change, identify the documentation to update under the [documentation rule](#documentation-rule), decide whether the change needs an architecture decision record under [`adr/README.md`](adr/README.md#when-to-write-an-adr), decide whether it gets a [change folder](changes/README.md#when-a-change-gets-a-folder), confirm or revise the risk tier. For a change with a folder, write the folder and, after confirmation in an interactive run, create the branch, commit the folder and open the draft pull request before posting the plan comment. |
| Artifact | A plan posted as an issue comment, headed `## Plan`. For a change with a folder, the comment links to the folder on the change branch, and to where it lands on `main` at merge, and holds the Tests table and the risk assessment; the folder holds the rest. A comment headed `## Plan: draft` is an unconfirmed draft from a non-interactive run and `## Plan: not ready` records that the Refine exit criteria were not met; neither is the Plan artifact. |
| Exit | The plan, in the comment or in the comment and its change folder, lists concrete steps (the tasks, for a folder), files or areas affected, the documents the change updates under the documentation rule or `None, because <reason>`, including a new architecture decision record when [`adr/README.md`](adr/README.md#when-to-write-an-adr) calls for one, the tests that will prove each acceptance criterion, and the assessed risk tier with reasoning. For `risk:high` and above, a human has acknowledged the plan with a comment or reaction before Build starts. |
| Label | `risk:<tier>` applied with `scripts/risk.sh`. `stage:build` for low and medium. High and critical stay at `stage:plan` until a human acknowledges the plan; the Build transition is then made by hand. |

### 4. Build

The change is implemented on a branch.

| | |
|---|---|
| Entry | Issue has `stage:build`. |
| Activity | Create a branch named per `CLAUDE.md` conventions, or, for a change with a folder, continue on the branch and draft pull request Plan opened. Implement following the plan; with a change folder, follow `tasks.md` in dependency order, hand each task to the agent, model and effort the [task routing spec](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/task-routing/spec.md) gives and commit its work, set each task's status in the commit that completes it, and apply each spec delta to its living spec. Add or update tests. Commit in logical steps. Deviations from the plan and deferred steps are noted as issue comments headed `## Build: deviation`. `/build` stops for confirmation before anything is pushed; a non-interactive run proceeds unattended only when the issue carries `risk:low`, and refuses otherwise. |
| Artifact | A branch with commits, and a draft pull request referencing the issue, opened by Build or, for a change with a folder, by Plan. |
| Exit | All planned steps are implemented or explicitly deferred with a reason recorded on the issue. The draft pull request exists. |
| Label | `stage:test` |

### 5. Test

Automated tests are run against the change.

| | |
|---|---|
| Entry | Draft pull request exists with `stage:test`. |
| Activity | Run the full automated test suite locally and in CI. Run `scripts/trace.sh`, which runs every test and reports each spec scenario as tested, evidenced, not yet, failing or uncovered ([traceability spec](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/traceability/spec.md)). Run any manual or exploratory checks the plan called for. Fix failures and return to Build if the fix is non-trivial. |
| Artifact | Green CI on the pull request. Test output captured. |
| Exit | CI is green. `scripts/trace.sh` exits 0: no scenario is uncovered or failing, every test file exits 0, and every scenario heading is well formed with its own ID. Every acceptance criterion has at least one test or check that exercises it. |
| Label | `stage:evidence` |

### 6. Evidence

The pull request is completed with everything a reviewer needs.

| | |
|---|---|
| Entry | `stage:evidence`. |
| Activity | Fill the pull request template: summary, linked issue, acceptance criteria and evidence (one row per criterion, keyed by the criterion's `AC<n>` identifier), documentation (the documents updated, starting from the plan's list), test output, including the `scripts/trace.sh` lines for the scenarios the change touches, or screenshots, known limitations, deviations from plan (summarising the deviation comments on the issue). Leave the Risk assessment section for the Assess stage. |
| Artifact | A complete pull request body following `.github/PULL_REQUEST_TEMPLATE.md`. |
| Exit | Each acceptance criterion has a stated evidence item. The Documentation section lists the documents updated, or `None, because <reason>`; an empty section or a bare `None` does not meet this criterion (see the [documentation rule](#documentation-rule)). The pull request is marked ready for review, which starts the AI review workflow (see Review); it runs while Assess is under way. |
| Label | `stage:assess` |

### 7. Assess

The final risk tier is determined and the review path is chosen.

| | |
|---|---|
| Entry | Pull request is ready for review with `stage:assess`. |
| Activity | Re-evaluate risk against `risk-assessment.md` using the actual diff, not the plan. Compare with the tier set at Plan. Fill the Risk assessment section of the pull request body with the tier and justification; if the tier changed, explain what changed. |
| Artifact | `risk:<tier>` label on the pull request, set with `scripts/risk.sh <pr> <tier>`, and a completed Risk assessment section in the pull request body. |
| Exit | Risk tier is final and the review path is selected. |
| Label | `stage:review` |

### 8. Review

The change is reviewed by the path the risk tier requires.

| Tier | Review path |
|---|---|
| `risk:low` | AI review. A human may review but is not required. |
| `risk:medium` | AI review plus at least one human approval. |
| `risk:high` | AI review plus human approval from the owner. The reviewer confirms evidence against acceptance criteria. |
| `risk:critical` | As high, plus a second human approval. With one maintainer this cannot be met today. |

| | |
|---|---|
| Entry | `stage:review`. |
| Activity | AI review runs on every pull request (see below). Findings are addressed or explicitly dismissed with a reason in a `## AI review` comment, posted by whoever does Review. The Documentation section is checked against the diff: every behaviour the diff changes is reflected in a listed document. Human review as required by tier. |
| Artifact | A `## AI review` comment resolving every AI review finding, the `Human approval:` comment where the tier requires one, and resolved review threads on the pull request. |
| Exit | An AI review that is present, complete, and current (see below) exists, and its findings are fixed or dismissed in the `## AI review` comment. Every required human approval is recorded in a `Human approval:` comment (see below). The Documentation section matches the diff. All review threads are resolved. CI is green. |
| Label | `stage:merge` |

**Human approval.** For `risk:medium` and higher, human approval is the
owner's instruction to merge. It is not a GitHub review approval: GitHub never
counts the author's own approval, and the owner authors every pull request.
Whoever merges records the instruction in a pull request comment before
merging:

```text
Human approval: <owner> instructed the merge on <date>.
```

Claude merges such a pull request only on the owner's explicit instruction in
that session.

**What GitHub enforces.** The ruleset `protect-main` (see
`repository-settings.md`) makes changes reach `main` only through a pull
request, blocks force pushes and deletion of `main`, allows only squash merge,
and has no bypass for anyone, including the owner and the Claude GitHub App.
Everything else in the Review exit criteria, including the AI review, human
approval, resolved threads and green CI, is a process rule: GitHub does not
check it, and Claude runs with the owner's admin credentials, which could
change or remove the ruleset itself. Claude does not change the ruleset or the
merge settings unless the owner asks in that session.

**The AI review.** `.github/workflows/claude-code-review.yml` runs the
`code-review` plugin on GitHub when a pull request is marked ready and posts
its findings as the Claude GitHub App. It reviews a pull request only once: it
skips any pull request that already has a Claude comment, or one it judges
trivial. `/code-review <pr>` in Claude Code is the local review. How the workflow behaves, when it skips,
and how to ask Claude on a pull request with a mention are in
[`ai-review.md`](ai-review.md).

**Present, complete, current.** Review needs an AI review that ran, finished,
and covers the diff being merged. The workflow's review counts only when a
Claude comment, inline or summary, was posted on the pull request after its
head commit. It does not count when it skipped (for example because an
`@claude` reply already counts as a Claude comment), when its run finished
without posting anything because the plugin judged the change trivial, when
its run is held as `action_required` after a commit by the `claude.yml`
workflow, when its run was cancelled or failed, or when commits landed after
it, including after a return to Build or commits by `@claude`. In any of
those cases, run `/code-review <pr>` in Claude Code on the final diff and
resolve its findings in the `## AI review` comment as well.

### 9. Merge

The change is merged and the issue is closed.

| | |
|---|---|
| Entry | `stage:merge`. |
| Activity | For `risk:medium` and higher, post the `Human approval:` comment first if Review has not. If the pull request adds an ADR whose number `main` has taken since, renumber it as [`adr/README.md`](adr/README.md#numbering) says, which means a return to Build. Squash merge, the only method the repository allows. `risk:low` pull requests may auto-merge, except one that adds an ADR: its number is checked against `main` at merge, so it is merged by hand. Then run `scripts/stage.sh <issue> close "Merged in #<pr>"`: it removes the stage label and records the transition whether or not GitHub already closed the issue through a closing keyword. The head branch is deleted automatically. |
| Artifact | Squash commit on `main`; closed issue. |
| Exit | Change is on `main`. Issue is closed. |
| Label | None; the issue is closed. |

## Returning to an earlier stage

Any stage may send work back to an earlier one. When that happens:

1. Run `scripts/stage.sh <issue> <stage> "<reason>"`. It posts the comment and
   moves the label, and reopens the issue if it was closed.
2. Continue from that stage's entry criteria.

Common returns: Plan reveals the issue is underspecified (back to Refine);
Test reveals a design problem (back to Plan); Review requests changes
(back to Build).

## What is not yet automated

This document describes the target process. Stages without a skill below are
executed by a person working with Claude Code interactively, using
`scripts/stage.sh` for transitions.

| Stage | Implementation |
|---|---|
| Idea | Issue template `.github/ISSUE_TEMPLATE/work-item.yml` |
| Refine | `/refine <issue>` skill in `.claude/skills/refine/` |
| Plan | `/plan <issue>` skill in `.claude/skills/plan/` |
| Build | `/build <issue>` skill in `.claude/skills/build/` |
| Test | Manual, with `scripts/trace.sh` |
| Evidence | Pull request template `.github/PULL_REQUEST_TEMPLATE.md`, filled manually |
| Assess | Manual |
| Review | AI review via `.github/workflows/claude-code-review.yml` when the pull request is marked ready; `/code-review <pr>` as local fallback. See [`ai-review.md`](ai-review.md) |
| Merge | Manual, with `scripts/stage.sh <issue> close` |
