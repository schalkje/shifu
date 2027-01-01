# Specs

Part of the [Shifu documentation](../../README.md#documentation), in the
spec layer of the
[documentation model](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/documentation-model.md).

A capability spec says what one capability of Shifu does, as requirements
with scenarios. It is the lasting answer to "what should this do?": tests and
evidence can point at its scenarios, and the reasons behind it are in the
[ADRs](../adr/README.md).

## Format

The format, the scenario IDs and the rules for keeping them stable are
Gimli's: see
[Gimli's specs README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/specs/README.md).
Start a new spec from its template,
[`_template/spec.md`](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/specs/_template/spec.md),
in a folder `docs/specs/<capability>/`. A change with a change folder states
what it does to a spec in a [spec delta](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#spec-deltas).

Shifu's capability prefixes must not be Gimli's `STAGE`, `ROUTE` or `TRACE`,
or any other prefix in Gimli's specs.

## Traceability

Gimli's `trace.sh` checks that every scenario is tested, evidenced or marked
not yet, as Gimli's
[traceability spec](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/specs/traceability/spec.md)
says. In Shifu, `ci.yml` runs it from the pinned Gimli on every pull request and
fails on a scenario that is none of these. A Shifu scenario is evidenced by a
**Verified by** link to its test, or marked not yet. The trace checks that the
line is there; App CI runs the tests it links to.

## Index

| Capability | Prefix | What it covers |
|---|---|---|
| [figure-animation](figure-animation/spec.md) | `FIGURE` | The Stick+ figure, its skeleton and keyframe animation, playback and camera controls. |
| [app-shell](app-shell/spec.md) | `SHELL` | Home, the lesson page and the Movement screen, their light and dark themes and layout, and the Movement screen's control bar and drawer. |
| [lessons](lessons/spec.md) | `LESSON` | Lessons as data, the session that plays one hands-free with timed cues and blends, the lesson page, and Flow through the lessons you know. |
| [progress](progress/spec.md) | `PROGRESS` | Practice time, completed lessons and the streak, kept in the browser. |
| [voice](voice/spec.md) | `VOICE` | The spoken cues of a session, muting and choosing the voice, and cues that fit their time. |
