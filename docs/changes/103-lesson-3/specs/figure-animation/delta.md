# Delta: figure animation

Part of the [change folder for #103](../../design.md). Changes the
[figure animation spec](../../../../specs/figure-animation/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#spec-deltas).

## ADDED

### Requirement FIGURE-23: White Crane Spreads Its Wings

The app SHALL include the movement White Crane Spreads Its Wings, after one bow step
of Part the Wild Horse's Mane that leads into it.

#### Scenario FIGURE-23.1: The half step

- **WHEN** the movement plays from start to end
- **THEN** it starts in the last pose of Wuji to Qi Shi and does the first bow step of Part the Wild Horse's Mane
- **AND** the right foot then lands on its ball, nearer to the left foot than it was, and comes down flat before it takes the weight

#### Scenario FIGURE-23.2: Holding the ball

- **WHEN** the right foot has done its half step
- **THEN** the left hand is at chest height, palm down, above the right one at the abdomen, palm up

#### Scenario FIGURE-23.3: The last pose

- **WHEN** the movement ends
- **THEN** at least 85 % of the weight is on the right leg, the left foot is in front on its ball, and both knees are bent
- **AND** the trunk is upright and faces forward, after a turn to the right
- **AND** the right hand is in front of the right side of the forehead with the palm to the left and back, and the left hand is beside the left hip, palm down

#### Scenario FIGURE-23.4: The figure's guarantees

- **WHEN** the movement is sampled every 10 ms, and every 1 ms for speed
- **THEN** what FIGURE-18.1, 18.4 and 18.5 say of the stepping test movement holds
- **AND** no joint moves more than 2 mm between samples 1 ms apart
- **AND** no part of a hand comes closer than 2 cm to a leg, the trunk, the head or the other arm

## MODIFIED

None.

## REMOVED

None.

## Retired by this change

None.
