# Delta: figure-animation

Part of the [change folder for #10](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md). The
format is in [`docs/changes/README.md`](../../../README.md#spec-deltas).

## ADDED

Under Requirement FIGURE-6, after FIGURE-6.2:

#### Scenario FIGURE-6.3: No overshoot between keys

- **WHEN** a movement is sampled every 1 ms
- **THEN** every channel between two consecutive keys stays within the range of those two keys' values, within 1e-9
- **AND** a channel whose two consecutive keys are equal keeps that value between them

## MODIFIED

### Requirement FIGURE-6: Smooth interpolation

Playback SHALL interpolate between keyframes with joint positions and
velocities continuous, without sudden jumps, and without any channel going
beyond the values of the two keys around it.

FIGURE-6.1 and FIGURE-6.2 are unchanged.

## REMOVED

None.

## Retired by this change

None.
