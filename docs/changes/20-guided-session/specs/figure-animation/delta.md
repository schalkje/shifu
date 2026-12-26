# Delta: figure-animation

Part of the [change folder for #20](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md). The format
is in [`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement FIGURE-16: Pose blending

The engine SHALL blend smoothly between any two poses of a movement, keeping
bone lengths, joint limits and planted feet.

#### Scenario FIGURE-16.1: A blend starts and ends exactly

- **WHEN** a blend between two poses is evaluated at its start and at its end
- **THEN** it gives the first and the second pose

#### Scenario FIGURE-16.2: A blend keeps the figure's guarantees

- **WHEN** a blend between two poses of the Wuji to Qi Shi movement or the test movement is sampled at 1000 even steps
- **THEN** every bone keeps its rest length within 1e-6 m
- **AND** every planted ankle stays within 1e-6 m of its target
- **AND** every joint angle stays within its limits

## MODIFIED

The scenarios of FIGURE-9, FIGURE-15.2 and FIGURE-15.3 do not change.

### Requirement FIGURE-9: Playback controls

The app SHALL have a movement player, at the address `/?player`, that lets
the user play, pause, resume and restart the movement. It SHALL offer speeds
of 0.25x, 0.5x, 1x and 2x and a scrubbable timeline. The shown pose always
matches the playback time.

### Requirement FIGURE-14: Rendering-independent model

The math, skeleton, animation, movement and lesson layers SHALL import neither
React, Three.js nor DOM APIs.

#### Scenario FIGURE-14.1: Layers stay pure

- **WHEN** the sources under `app/src/math/`, `app/src/skeleton/`, `app/src/animation/`, `app/src/movements/` and `app/src/lessons/` are checked
- **THEN** none imports `react` or `three` or uses `window`, `document` or `HTMLElement`
- **AND** each imports only lower layers
- **AND** their tests pass in Vitest's `node` environment

### Requirement FIGURE-15: Render loop lifecycle

The view SHALL draw frames continuously only while something moves or a
lesson session plays. When disposed, it SHALL release everything it holds.

#### Scenario FIGURE-15.1: Idle draws nothing

- **GIVEN** playback or the lesson session is not playing and the camera is still
- **WHEN** one second passes
- **THEN** no frame is drawn

## REMOVED

None.

## Retired by this change

None.
