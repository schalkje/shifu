# Gimli adoption

Part of the [Shifu documentation](../README.md#documentation).

Shifu runs the [Gimli](https://github.com/schalkje/Gimli) development
lifecycle, copied by hand until Gimli is packaged as a plugin (Gimli #46,
Track B step 8). This record says exactly what was copied and what differs,
so the move to the plugin is a migration and not guesswork. Set up under
[schalkje/Gimli#48](https://github.com/schalkje/Gimli/issues/48).

## Copied version

Gimli `main` at commit
[`bc50858`](https://github.com/schalkje/Gimli/tree/bc508583b9f8f730786c02b3615393a4949b118d),
the squash merge of Gimli pull request #72, copied with `git archive`.

## Copied as-is

- `.claude/skills/` (the `_shared` preamble, `refine`, `plan`, `build`)
- `.claude/agents/` (the eight `gimli-<kind>` agents)
- `scripts/` and `scripts/tests/trace_test.sh`, except `scripts/README.md` (below)
- `.github/`: the issue template and its config, the pull request template,
  `claude-code-review.yml` and `claude.yml`
- `.claude-plugin/marketplace.json` and `vendor/claude-plugins/`
- `.gitattributes`
- `docs/changes/_template/`

The skills, agents and templates still say "the Gimli lifecycle", which is
what Shifu runs. Plain-text paths in them to Gimli's own specs, such as
`docs/specs/task-routing/spec.md` in `/build`, are left as they are: they name
Gimli's specs of that tooling.

## Adjusted

Links to Gimli files that were left out now point to Gimli on GitHub at the
copied commit; breadcrumbs say "Shifu documentation".

| File | Change | Why |
|---|---|---|
| `docs/lifecycle.md`, `docs/risk-assessment.md`, `docs/ai-review.md`, `docs/repository-settings.md`, `docs/workflow-dependencies.md` | Breadcrumb "Gimli documentation" → "Shifu documentation"; links to Gimli's ROUTE and TRACE specs point to Gimli | They are part of Shifu's documentation map; Gimli's specs are not copied |
| `docs/documentation-model.md` | "Gimli" → "Shifu" where it means the product; ADR links point to Gimli | It describes Shifu's own documentation layers |
| `docs/specs/README.md`, `docs/specs/_template/spec.md` | Index emptied of Gimli's three capabilities; "Gimli" → "Shifu"; spec and ADR links point to Gimli | Shifu's specs are its own |
| `docs/adr/README.md`, `docs/adr/template.md` | Index emptied of Gimli's five ADRs; "Gimli" → "Shifu"; ADR links point to Gimli | Shifu's decisions are its own |
| `docs/changes/README.md` | Index emptied of Gimli's five change folders; spec and ADR links point to Gimli; adding a task kind is a lesson for Gimli | Shifu's change folders are its own; the routing table lives in Gimli |
| `docs/architecture/agents.md` | Spec and ADR links point to Gimli | It describes the copied agents; their specs stay in Gimli |
| `scripts/README.md` | Breadcrumb "Shifu documentation"; spec and ADR links point to Gimli; `route_test.sh` removed from the Tests section | Same; the test is not copied |
| `docs/adr/README.md` | Also: Shifu's ADRs start at 0006 | ADR 0001 to 0005 in the copied documents are Gimli's |

### Kept as Gimli's on purpose

- "The Gimli lifecycle" in `docs/lifecycle.md`, `docs/repository-settings.md`,
  the skills, agents and the issue template: Shifu runs that lifecycle.
- `docs/ai-review.md` cites Gimli's workflow runs as examples of how the
  review behaves; they are Gimli's runs, not Shifu's.
- The capability prefixes `STAGE`, `ROUTE` and `TRACE` are Gimli's. The copied
  `scripts/tests/trace_test.sh` prints `ok TRACE-…` lines, so a Shifu spec must
  not use those prefixes.

## Written for Shifu

| File | Based on |
|---|---|
| `README.md` | Gimli's Documentation section, with a short app description |
| `CLAUDE.md` | Gimli's "How work happens here", "Conventions" and "Working style", plus a Shifu layout, the rule to fit small findings in the current change, and "Lessons for Gimli" |
| `docs/architecture/README.md` | Gimli's Principles and placement table; Parts left empty until the app's stack is chosen |
| `docs/gimli-adoption.md` | This file |

## Left out

| Gimli file | Why |
|---|---|
| `README.md`, `LICENSE`, `assets/` | Gimli's product description, licence and images |
| `docs/specs/stage-transitions/`, `task-routing/`, `traceability/` | Gimli's specs of its own tooling, linked instead |
| `docs/adr/0001` to `0005` | Gimli's decisions, linked instead |
| `docs/changes/52-…` to `71-…` | Gimli's change history |
| `docs/architecture/README.md` | Describes Gimli's parts; rewritten for Shifu |
| `scripts/tests/route_test.sh` | It checks `route.sh` against Gimli's task routing spec, which is not copied. `route.sh` itself is copied and works; its comment still names the test |

## Repository setup

Not files, but part of the copy:

- `scripts/protect-main.sh schalkje/shifu` applied the `protect-main` ruleset
  and merge settings of `docs/repository-settings.md`.
- The eight `stage:*` and four `risk:*` labels were created with Gimli's
  colours and descriptions.
- The `CLAUDE_CODE_OAUTH_TOKEN` secret is set by the owner; it cannot be
  copied.
- The AI review cannot run on the pull request that adds its workflow: the
  action runs only when the workflow file matches the one on `main`, and loads
  the plugin marketplace from `main`. The setup pull request was reviewed
  locally with `/code-review` instead; the workflow runs from the next pull
  request on.

## Changed in Shifu since the copy

Gimli files that Shifu changed after the copy, for its own needs; each is
recorded here.

| File | Change | Why |
|---|---|---|
| `.gitattributes` | Adds `app/** text=auto eol=lf` | Biome checks LF line endings, and Git on Windows with `core.autocrlf=true` checks files out with CRLF (#4, [ADR 0007](adr/0007-lint-and-format-with-biome.md)) |
| `.github/workflows/claude-code-review.yml`, `.github/workflows/claude.yml` | Pin `actions/checkout` at v7.0.1 instead of v6.1.0 | Keep every workflow on the current major version of `actions/checkout`, the same as `app-ci.yml` (#11) |
| `docs/workflow-dependencies.md` | Lists `app-ci.yml` under `actions/checkout`, pins `actions/setup-node` and `actions/upload-artifact`, says the workflows use four actions, and "Update an action pin" covers every action and every workflow that uses it, with `actions/checkout` at `v7` | Shifu's app CI workflow (#4), its report upload (#8), and the `actions/checkout` v7 update (#11) |

## Lessons for Gimli

A lesson from Shifu becomes an issue in Gimli with the `lesson` label, as
`CLAUDE.md`, section "Lessons for Gimli", describes.
