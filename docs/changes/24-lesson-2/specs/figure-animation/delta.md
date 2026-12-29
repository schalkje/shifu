# Delta: figure animation

Part of the [change folder for #24](../../design.md). Changes the
[figure animation spec](../../../../specs/figure-animation/spec.md). The format
is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#spec-deltas).

## ADDED

### Requirement FIGURE-21: Part the Wild Horse's Mane

The app SHALL include the movement Part the Wild Horse's Mane: from the end of
Wuji to Qi Shi, three bow steps forward, left, right and left.

#### Scenario FIGURE-21.1: The walk

- **WHEN** the movement plays from start to end
- **THEN** it starts in the last pose of Wuji to Qi Shi
- **AND** the left, the right and the left foot step forward in turn, each landing on its heel, and the pelvis ends 1.5 to 2.5 m further

#### Scenario FIGURE-21.2: Holding the ball

- **WHEN** a foot is about to step
- **THEN** it is beside the standing foot
- **AND** the hand on the side of the standing foot is at chest height, palm down, above the other at the abdomen, palm up

#### Scenario FIGURE-21.3: The bow stance

- **WHEN** a step ends
- **THEN** the front knee is bent and above the front foot, the back foot is turned out 30 to 60 degrees, and the feet are 0.15 to 0.35 m apart sideways
- **AND** the front hand is between chest and shoulder height with the palm up or inwards, and the other is beside the hip, palm down

#### Scenario FIGURE-21.4: The figure's guarantees

- **WHEN** the movement is sampled every 10 ms, and every 1 ms for speed
- **THEN** what FIGURE-18.1, 18.4 and 18.5 say of the stepping test movement holds
- **AND** no joint moves more than 2 mm between samples 1 ms apart

## MODIFIED

#### Scenario FIGURE-1.1: The figure is drawn

- **WHEN** the Movement screen opens, in the light or the dark theme
- **THEN** a canvas with role `img` is visible, whose label names the movement shown: at `#/movement/1` "Stick+ figure performing Wuji to Qi Shi"
- **AND** it shows pixels of the theme's segment colour, joint colour and ground grid colour on its background colour

## REMOVED

None.

## Retired by this change

None.
