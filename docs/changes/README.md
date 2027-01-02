# Change folders

Part of the [Shifu documentation](../../README.md#documentation). The decisions
behind change folders are in [ADR 0003](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/adr/0003-change-folders.md).

A change folder holds the plan of one large change: how it is built, the work
split into tasks, and what it changes in the capability specs.

## Format and rules

When a change gets a folder, the files in it, the `tasks.md` and spec delta
formats, and the life of a folder are Gimli's: see
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md).
Start a folder from
[Gimli's templates](https://github.com/schalkje/Gimli/tree/v0.5.0/docs/changes/_template).
Adding a task kind is a [lesson for Gimli](../../CLAUDE.md#lessons-for-gimli):
the routing table lives in Gimli.

A change folder is `docs/changes/<issue>-<slug>/`. Scenario IDs in `Covers` and
in spec deltas follow the rules in [`specs/README.md`](../specs/README.md).

## Index

| Change folder | Issue |
|---|---|
| [2-technology-stack](2-technology-stack/design.md) | [#2](https://github.com/schalkje/shifu/issues/2) |
| [4-app-ci](4-app-ci/design.md) | [#4](https://github.com/schalkje/shifu/issues/4) |
| [5-stick-plus-figure](5-stick-plus-figure/design.md) | [#5](https://github.com/schalkje/shifu/issues/5) |
| [10-monotone-interpolation](10-monotone-interpolation/design.md) | [#10](https://github.com/schalkje/shifu/issues/10) |
| [17-app-shell](17-app-shell/design.md) | [#17](https://github.com/schalkje/shifu/issues/17) |
| [25-gimli-plugin](25-gimli-plugin/design.md) | [#25](https://github.com/schalkje/shifu/issues/25) |
| [20-guided-session](20-guided-session/design.md) | [#20](https://github.com/schalkje/shifu/issues/20) |
| [18-follow-me-view](18-follow-me-view/design.md) | [#18](https://github.com/schalkje/shifu/issues/18) |
| [23-home-progress](23-home-progress/design.md) | [#23](https://github.com/schalkje/shifu/issues/23) |
| [21-voice-cues](21-voice-cues/design.md) | [#21](https://github.com/schalkje/shifu/issues/21) |
| [19-stepping](19-stepping/design.md) | [#19](https://github.com/schalkje/shifu/issues/19) |
| [22-lesson-1](22-lesson-1/design.md) | [#22](https://github.com/schalkje/shifu/issues/22) |
| [58-recorded-voice](58-recorded-voice/design.md) | [#58](https://github.com/schalkje/shifu/issues/58) |
| [59-lesson-screen](59-lesson-screen/design.md) | [#59](https://github.com/schalkje/shifu/issues/59) |
| [57-lesson-sideways](57-lesson-sideways/design.md) | [#57](https://github.com/schalkje/shifu/issues/57) |
| [53-follow-camera](53-follow-camera/design.md) | [#53](https://github.com/schalkje/shifu/issues/53) |
| [24-lesson-2](24-lesson-2/design.md) | [#24](https://github.com/schalkje/shifu/issues/24) |
| [94-learn-and-flow](94-learn-and-flow/design.md) | [#94](https://github.com/schalkje/shifu/issues/94) |
| [98-hand-shapes](98-hand-shapes/design.md) | [#98](https://github.com/schalkje/shifu/issues/98) |
| [103-lesson-3](103-lesson-3/design.md) | [#103](https://github.com/schalkje/shifu/issues/103) |
