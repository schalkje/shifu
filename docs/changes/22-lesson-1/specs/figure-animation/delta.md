# Delta: figure-animation

Part of the [change folder for #22](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md). The format is in
[`docs/changes/README.md`](../../../README.md).

Besides the scenarios below, "Lesson screen" becomes "Movement screen" in
FIGURE-1.1 and FIGURE-9, and in FIGURE-17's scenario on the opening view "the
Lesson screen or the session opens" becomes "the Movement screen or a lesson
opens". What they ask of the app does not change.

## ADDED

#### Scenario FIGURE-8.2: The step to shoulder width

- **WHEN** the movement is sampled every 1 ms
- **THEN** at time 0 the feet stand flat side by side, their ankles 0.10 m apart
- **AND** the left foot is lifted once, and lands with the ankles as far apart as the shoulders, within 1 cm
- **AND** the right foot stays within 1 mm of its place throughout, and the left one from its landing to the end

## MODIFIED

#### Scenario FIGURE-5.3: Planted legs stay within limits

- **WHEN** the Wuji to Qi Shi movement and the planted test movement are sampled every 10 ms
- **THEN** every hip, knee and ankle angle that the steps or the plant constraints solve is within that joint's limits

#### Scenario FIGURE-7.1: Planted feet do not slide

- **WHEN** the planted test movement is sampled every 10 ms
- **THEN** each ankle and toe stays within 1 mm of its position at time 0

### Requirement FIGURE-8: Wuji to Qi Shi demonstration

The app SHALL include a movement from Wuji to Qi Shi, the opening of Yang 24, in
five phases:

1. neutral standing with the feet together and relaxed arms;
2. a step of the left foot out to shoulder width;
3. both arms rising in front of the body to shoulder height, palms down;
4. both arms lowering to the front of the abdomen while the knees bend;
5. a relaxed, stable finish.

#### Scenario FIGURE-8.1: The phases happen in order

- **WHEN** the movement is evaluated at its phase boundaries
- **THEN** at time 0 and at the end of the step both hands are beside the body, below the hips
- **AND** at the peak both hands are in front of the chest and within 5 cm of shoulder height, palms down
- **AND** at the end of the lowering both hands are in front of the abdomen, palms down, and both knees are bent at least 10 degrees more than at the peak
- **AND** at the end the knees are still bent as much and every joint's velocity is zero

#### Scenario FIGURE-16.2: A blend keeps the figure's guarantees

- **WHEN** a blend between two poses of the planted test movement or the arm-wave test movement is sampled at 1000 even steps
- **THEN** every bone keeps its rest length within 1e-6 m
- **AND** every planted ankle stays within 1e-6 m of its target
- **AND** every joint angle stays within its limits

#### Scenario FIGURE-18.7: Movements without steps are unchanged

- **WHEN** the planted test movement, the arm-wave test movement and blends between their poses are compared with poses recorded before stepping existed
- **THEN** every root component and angle is the same within 1e-9

## REMOVED

None.

## Retired by this change

None.
