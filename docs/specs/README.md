# Specs

Part of the [Shifu documentation](../../README.md#documentation), in the
spec layer of the [documentation model](../documentation-model.md).

A capability spec says what one capability of Shifu does, as requirements
with scenarios. It is the lasting answer to "what should this do?": tests and
evidence can point at its scenarios, and the reasons behind it are in the
[ADRs](../adr/README.md). The format is decided in
[ADR 0002](https://github.com/schalkje/Gimli/blob/bc50858/docs/adr/0002-documentation-model.md).

## Format

Each capability has a folder with one file, `docs/specs/<capability>/spec.md`,
where `<capability>` is a few lowercase words joined with hyphens. Start by
copying [`_template/spec.md`](_template/spec.md) to the new folder; its links
are already right for that location.

- A header names the capability's **prefix**, the files that implement it,
  and the ADRs behind it.
- Each requirement is a heading `### Requirement <CAP>-<req>: <name>` and one
  statement using SHALL, written so that it can be tested.
- Each requirement has one or more scenarios, each a heading
  `#### Scenario <CAP>-<req>.<n>: <name>` and a list of **GIVEN** (optional),
  **WHEN**, **THEN** and **AND** lines describing observable behaviour.
- A scenario may end with a **Verified by** line, a paragraph under its list:
  `**Verified by:** <link to the evidence>`, or
  `**Verified by:** not yet: <reason>`, followed where one exists by the
  issue that will close the gap, as in
  `**Verified by:** not yet: needs a gh stub, #66`. Evidence must be a
  Markdown link; any other text counts as no paragraph. It records coverage, not
  behaviour, so adding or editing one needs no [spec delta](../changes/README.md#spec-deltas).
  A scenario with a passing check, an `ok <ID>:` line printed by a test in
  `scripts/tests/` that exits 0, needs no Verified by paragraph.
  A Verified by paragraph may wrap over several lines: `scripts/trace.sh` reads
  its lines joined, up to a blank line, a heading, a fence or another
  Verified by line. See
  [Traceability](https://github.com/schalkje/Gimli/blob/bc50858/docs/specs/traceability/spec.md).
- Headings use `#`, not `---` or `===` underlines, and a code block's
  fences start a line, not a list item: `scripts/trace.sh` reads only
  these forms.
- A spec ends with a **Retired scenario IDs** section.

This is the requirement-and-scenario style OpenSpec uses, so the format stays
compatible with it.

## Scenario IDs

A scenario ID has the form `<CAP>-<req>.<n>`, for example `STAGE-3.2`:

- `<CAP>` is the capability prefix: a short uppercase word, unique across all
  specs, chosen when the spec is created. Pick the word people use for the
  capability, for example `STAGE` for stage transitions.
- `<req>` is the requirement number within the spec, from 1.
- `<n>` is the scenario number within the requirement, from 1.

IDs are stable once a spec is on `main`, because tests and evidence will
refer to them:

- A changed scenario keeps its ID if it still describes the same behaviour.
- A removed scenario gives up its ID, and a removed requirement gives up its
  number and the IDs of all its scenarios. Each is listed under **Retired
  scenario IDs**, a requirement as `<CAP>-<req>`, and is never used again.
- New requirements and scenarios take the next number never used on `main`,
  retired numbers included.

A change with a change folder states what it does to a spec in a
[spec delta](../changes/README.md#spec-deltas), which follows these rules.

## Index

| Capability | Prefix | What it covers |
|---|---|---|
| [figure-animation](figure-animation/spec.md) | `FIGURE` | The Stick+ figure, its skeleton and keyframe animation, playback and camera controls. |
