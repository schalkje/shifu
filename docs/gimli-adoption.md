# Gimli adoption

Part of the [Shifu documentation](../README.md#documentation).

Shifu runs the [Gimli](https://github.com/schalkje/Gimli) development
lifecycle from the Gimli Claude Code plugin, `gimli@gimli`, pinned to a
release. This record says which release, how it is installed, what Gimli's
setup wrote, and what Shifu keeps of its own. The decision is
[ADR 0010](adr/0010-run-the-lifecycle-from-the-gimli-plugin.md).

## Pinned release

`v0.5.0`. The pin is in three places, and they move together:

- `.claude/settings.json`: the marketplace `gimli`, from `schalkje/Gimli` at
  ref `v0.5.0`, and the enabled plugin `gimli@gimli`.
- `.github/workflows/ci.yml`: the job `trace` checks Gimli out at `v0.5.0`.
- `.github/workflows/claude-code-review.yml`: the AI review loads its plugin
  from Gimli at `v0.5.0`.

The links to Gimli in the two templates setup writes name the release too.

## Installed at project scope

The settings file is committed, so every clone knows the marketplace and the
plugin. A project-scope install is recorded for the folder it runs in, and
each worktree under `.claude/worktrees/` is a folder of its own, so the
install runs once in the main checkout and once in each new worktree:

```sh
claude plugin install gimli@gimli --scope project
```

Without it, a session in that folder has no `/gimli:*` skills.

Gimli's [installing guide](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/installing.md)
has the full steps.

## What setup wrote

`/gimli:setup` wrote these files and owns them. They change only by rerunning
setup, and a problem with one is a lesson for Gimli (`CLAUDE.md`, "Lessons for
Gimli").

- `.github/ISSUE_TEMPLATE/work-item.yml` and `.github/PULL_REQUEST_TEMPLATE.md`
- `.github/workflows/claude.yml`, `claude-code-review.yml` and `ci.yml`. The
  job `trace` of `ci.yml` runs on Linux and Windows, chosen with
  `/gimli:setup --ci-systems linux,windows` (#88): nobody here uses a Mac, and
  GitHub often had none free. Later runs of setup keep the choice.
- the block between the `gimli` markers in `CLAUDE.md`
- `.claude/settings.json`
- the `lesson` label

## What Shifu keeps of its own

- `README.md`, and `CLAUDE.md` outside the markers
- `docs/specs/`, `docs/architecture/`, `docs/adr/` and `docs/changes/`, with
  their indexes
- `docs/workflow-dependencies.md`, for the pins of `app-ci.yml`
- `.github/workflows/app-ci.yml`
- the `app/** text=auto eol=lf` line in `.gitattributes`: Biome checks LF line
  endings, and Git on Windows with `core.autocrlf=true` checks files out with
  CRLF (#4, [ADR 0007](adr/0007-lint-and-format-with-biome.md))
- `scripts/tests/`, empty but for a `.gitkeep`: `ci.yml` traces `docs/specs`
  only when this folder exists. Shifu has no shell tests; the app's tests run in
  `app-ci.yml`.

## Update

1. In a pull request, run `/gimli:setup --ref <tag>`. It rewrites what it
   owns, including the pins.
2. After the merge, in each clone:

   ```sh
   claude plugin marketplace add schalkje/Gimli#<tag> --scope project
   claude plugin update gimli@gimli --scope project
   ```

3. Once, in a new session on the new release: run `/gimli:setup --ref <tag>`
   again and bring what it changes to `main` in a pull request. The run of
   step 1 still used the old release, so it left the old Gimli block in
   `CLAUDE.md`, whose rules, such as what merges without the owner, can differ.
   This step is not needed when step 1 ran the new release's own
   `scripts/setup.sh`.

An account holds one marketplace named `gimli`. To work on Gimli itself on the
same machine, start Claude Code with `claude --plugin-dir <path to Gimli>`
instead of adding a second marketplace.

## History

Until issue #25, Shifu copied the lifecycle by hand from Gimli `main` at commit
[`bc50858`](https://github.com/schalkje/Gimli/tree/bc508583b9f8f730786c02b3615393a4949b118d),
set up under [schalkje/Gimli#48](https://github.com/schalkje/Gimli/issues/48).
#25 removed the copied skills, agents, scripts, vendored plugin and process
documents, and moved to the plugin
([ADR 0010](adr/0010-run-the-lifecycle-from-the-gimli-plugin.md)). Of the local
changes made to the copy, the `.gitattributes` line is kept; the
`actions/checkout` v7 pin in the Claude workflows is now Gimli's own; and
`docs/workflow-dependencies.md` is now Shifu-only.

## Lessons for Gimli

A lesson from Shifu becomes an issue in Gimli with the `lesson` label, as
`CLAUDE.md`, section "Lessons for Gimli", describes.
