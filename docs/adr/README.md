# Architecture decision records

Part of the [Shifu documentation](../../README.md#documentation), in the
decision layer of the
[documentation model](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/documentation-model.md).

An architecture decision record (ADR) records one decision that shapes Shifu:
the context, the decision, the options that were considered, and the
consequences. ADRs say *why* Shifu is the way it is; the
[specs](../specs/README.md) and the [architecture](../architecture/README.md)
say *what* it is now.

## Format and rules

When to write an ADR, its format, numbering and statuses are Gimli's: see
[Gimli's ADR README](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/adr/README.md).
Start a new ADR from
[Gimli's template](https://github.com/schalkje/Gimli/blob/v0.2.0/docs/adr/template.md).

Shifu's ADRs start at 0006. Numbers 0001 to 0005 are Gimli's ADRs, which
Gimli's documents cite, so "ADR 0001" always means one decision.

## Index

| ADR | Decision | Status |
|---|---|---|
| [0006](0006-web-technology-stack.md) | Web technology stack: TypeScript, Vite, Three.js, Vitest, Playwright, Node.js 26 LTS | Accepted |
| [0007](0007-lint-and-format-with-biome.md) | Lint and format with Biome | Accepted |
| [0008](0008-ui-framework-react.md) | UI framework: React | Accepted |
| [0009](0009-monotone-keyframe-interpolation.md) | Keyframe interpolation: monotone cubic (Fritsch–Butland) tangents | Accepted |
| [0010](0010-run-the-lifecycle-from-the-gimli-plugin.md) | Run the lifecycle from the pinned Gimli plugin | Accepted |
