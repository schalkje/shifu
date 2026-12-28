# Delta: figure-animation

Part of the [change folder for #19](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md). The format
is in [`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement FIGURE-18: Stepping

A movement SHALL be able to step: a foot stands on the ground for a time,
moves through the air, and stands in another place and direction. On the
ground a foot SHALL stand flat, or roll or turn on its heel or its ball, and
SHALL NOT slide.

#### Scenario FIGURE-18.1: The point on the ground stays still

- **WHEN** the stepping test movement is sampled every 10 ms
- **THEN** while a foot stands flat, its ankle, heel and toe stay within 1 mm of their place
- **AND** while it stands on its heel, the heel does, and while it stands on its ball, the toe does

#### Scenario FIGURE-18.2: A step reaches its place

- **WHEN** the stepping test movement, and a movement in which the right foot steps sideways, are evaluated at the end of each step
- **THEN** the foot stands at the place and in the direction the movement gives, for a step sideways and forward, with the left and the right foot

#### Scenario FIGURE-18.3: No jump where the contact changes

- **WHEN** the stepping test movement is evaluated 0.001 ms before and after each moment a foot's contact changes, and sampled every 1 ms
- **THEN** every joint's position and velocity are continuous within the limits of FIGURE-6.1
- **AND** no joint moves more than 2 mm between consecutive samples

#### Scenario FIGURE-18.4: A step keeps the figure's guarantees

- **WHEN** the stepping test movement is sampled every 10 ms
- **THEN** every bone keeps its rest length within 1e-6 m and every angle stays within its joint's limits
- **AND** no joint and no heel is lower than y = -1e-6 m

#### Scenario FIGURE-18.5: The weight is on the standing foot

- **WHEN** a foot of the stepping test movement leaves the ground, and until it lands
- **THEN** the other foot is on the ground, and the pelvis is within 0.10 m, measured over the ground, of the line from that foot's heel to its toe

#### Scenario FIGURE-18.6: Wrong steps are refused

- **WHEN** a movement's steps are out of order, outside the movement, or give a foot a contact its pitch does not allow
- **THEN** evaluating it fails with an error that names the step

#### Scenario FIGURE-18.7: Movements without steps are unchanged

- **WHEN** Wuji to Qi Shi, the arm-wave test movement and blends between their poses are compared with poses recorded before stepping existed
- **THEN** every root component and angle is the same within 1e-9

### Requirement FIGURE-19: Stepping between poses

The engine SHALL go from any pose of a movement to another whose feet stand
elsewhere by stepping, one foot at a time, and SHALL report beforehand how
long that takes. The joint limits are kept on the ways of FIGURE-19.2; from the
middle of a step or a turned stance an ankle can pass its limit on the way.

#### Scenario FIGURE-19.1: One foot at a time

- **WHEN** the figure goes between two poses 0.2, 0.8 and 2.5 m apart, sampled every 10 ms
- **THEN** at every moment at least one foot stands still within 1 mm
- **AND** it starts in the first pose and ends in the second

#### Scenario FIGURE-19.2: The way keeps the figure's guarantees

- **WHEN** the same ways are sampled every 1 ms
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m, every angle stays within its joint's limits, and no joint and no heel is lower than y = -1e-6 m

#### Scenario FIGURE-19.3: From the middle of a step

- **WHEN** the first pose has a foot in the air
- **THEN** that foot is set down before the other one leaves the ground

## MODIFIED

### Requirement FIGURE-5: Joint limits

Each joint SHALL have per-axis rotation limits, and an interpolated rotation
outside them SHALL be clamped to the limit. Angles that a plant or a step
solves are not clamped, because clamping would pull the foot off its place;
a movement SHALL keep them within the limits.

Its scenarios do not change.

### Requirement FIGURE-16: Pose blending

The engine SHALL blend smoothly between any two poses of a movement whose feet
stand in the same places, keeping bone lengths, joint limits and planted feet.

Its scenarios do not change.

## REMOVED

None.

## Retired by this change

None.
