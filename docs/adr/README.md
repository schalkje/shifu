# Architecture decision records

Part of the [Shifu documentation](../../README.md#documentation), in the
decision layer of the
[documentation model](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/documentation-model.md).

An architecture decision record (ADR) records one decision that shapes Shifu:
the context, the decision, the options that were considered, and the
consequences. ADRs say *why* Shifu is the way it is; the
[specs](../specs/README.md) and the [architecture](../architecture/README.md)
say *what* it is now.

## Format and rules

When to write an ADR, its format, numbering and statuses are Gimli's: see
[Gimli's ADR README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/adr/README.md).
Start a new ADR from
[Gimli's template](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/adr/template.md).

Shifu's ADRs start at 0006. Gimli numbers its own ADRs in the same way, and
from 0006 on the two sets share numbers: Gimli's lifecycle and skills, which
Shifu now follows from the plugin, cite Gimli's ADRs 0006 to 0014, while
Shifu's ADRs from 0006 on are other decisions. So an ADR number in a Gimli
document means Gimli's ADR, and Shifu's documents write Gimli's as "Gimli's
ADR NNNN" with a link to Gimli's repository.

## Index

| ADR | Decision | Status |
|---|---|---|
| [0006](0006-web-technology-stack.md) | Web technology stack: TypeScript, Vite, Three.js, Vitest, Playwright, Node.js 26 LTS | Accepted |
| [0007](0007-lint-and-format-with-biome.md) | Lint and format with Biome | Accepted |
| [0008](0008-ui-framework-react.md) | UI framework: React | Accepted |
| [0009](0009-monotone-keyframe-interpolation.md) | Keyframe interpolation: monotone cubic (Fritsch–Butland) tangents | Accepted |
| [0010](0010-run-the-lifecycle-from-the-gimli-plugin.md) | Run the lifecycle from the pinned Gimli plugin | Accepted |
| [0011](0011-lessons-as-data.md) | Lessons as data, played by a session with its own clock; blends interpolate Euler angles | Accepted; the fixed 1 s blend superseded by [0013](0013-steps-as-foot-keys.md) where the feet stand elsewhere |
| [0012](0012-hash-routes-with-react-router.md) | Screens at hash URLs, routed by react-router | Accepted |
| [0013](0013-steps-as-foot-keys.md) | Steps as keys per foot, and stepping between poses whose feet stand elsewhere | Accepted |
| [0014](0014-recorded-voice.md) | The voice is recorded beforehand with Kokoro; the browser's speech is removed | Accepted |
| [0015](0015-flow-built-from-lessons.md) | A Flow is a lesson made from lessons: linked and mirrored movements | Accepted |
| [0016](0016-hand-shapes-in-poses.md) | A hand's shape is data beside the joints: keyframes name it, poses hold weights | Accepted |
