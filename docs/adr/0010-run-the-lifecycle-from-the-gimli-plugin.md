# 0010. Run the lifecycle from the pinned Gimli plugin

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-20
- **Issue:** [#25](https://github.com/schalkje/shifu/issues/25)

## Context

Shifu has run the Gimli lifecycle from a hand copy of Gimli's skills, agents,
scripts and process documents. The copy was taken at Gimli commit `bc50858`,
as recorded in [`docs/gimli-adoption.md`](../gimli-adoption.md). Every Gimli
fix had to be copied by hand. The copy has drifted: Shifu had already changed
some of the copied files.

Gimli is now a Claude Code plugin, `gimli@gimli`. The marketplace `gimli` in
schalkje/Gimli serves it. Gimli's
[ADR 0010](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/adr/0010-gimli-as-a-plugin.md),
from [schalkje/Gimli#183](https://github.com/schalkje/Gimli/issues/183), sets out that design. Gimli v0.2.0 is the first release with the grilling method in
Refine and Plan, and with `/gimli:retro` after Merge.

## Decision

Shifu runs the stages as `/gimli:<stage>` from the installed plugin. The plugin
is pinned to a Gimli release tag, now `v0.2.0`. The pin is written to
`.claude/settings.json` and to `.github/workflows/ci.yml` by
`/gimli:setup --ref <tag>`. The plugin is installed at project scope.

Shifu keeps no copy of Gimli's skills, agents, scripts or process documents. It
keeps only its own documents: specs, architecture, ADRs, change folders, the
parts of `CLAUDE.md` outside the gimli markers, and the README.

Moving to a new release is one reviewed pull request made by
`/gimli:setup --ref <tag>`, which moves both pins. After it merges, each clone
runs `claude plugin marketplace add schalkje/Gimli#<tag> --scope project` and
`claude plugin update gimli@gimli --scope project`.

## Considered options

- **Keep the hand copy.** Rejected. Every fix is copied by hand, and the copy
  drifts from Gimli.
- **Plugin following Gimli `main`, unpinned.** Rejected. A Gimli change could
  break Shifu's stages in the middle of a change, with no record of what
  changed.
- **Pinned plugin release.** Chosen. Gimli fixes arrive as a reviewed change
  of the pin, and each release is a fixed, recorded version.

## Consequences

- Gimli fixes arrive by moving the pin in one reviewed pull request.
- Each clone installs the plugin once, with `claude plugin install gimli@gimli
  --scope project`.
- One Claude account holds one marketplace named `gimli`. Working on Gimli
  itself on the same machine uses `claude --plugin-dir <Gimli checkout>`.
- A problem with a Gimli skill, script or process document is filed as a
  lesson in schalkje/Gimli, as [`CLAUDE.md`](../../CLAUDE.md) describes. Shifu
  cannot patch it locally.
- The AI review workflow loads `code-review@gimli` from Gimli's marketplace. It
  is not pinned to the ref.
- The CI trace job runs Gimli's `trace.sh` at the pinned ref. Shifu has no
  `scripts/tests` folder, so the job passes with a notice.
- Shifu's process documents link to Gimli's lifecycle and risk assessment
  rather than copy them.
