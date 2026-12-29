# Delta: figure animation

Part of the [change folder for #53](../../design.md). Changes the
[figure animation spec](../../../../specs/figure-animation/spec.md). The format
is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#spec-deltas).

## ADDED

### Requirement FIGURE-20: The view follows the figure

The view SHALL stay with a figure that walks, without changing its pose or the
camera's angle, and SHALL show ground wherever the figure stands.

#### Scenario FIGURE-20.1: The camera goes along

- **WHEN** the figure walks 2.5 m in any direction, seen from any angle, mirrored or not
- **THEN** the pelvis is never more than 0.25 m, over the ground, from the point the camera looks at
- **AND** between two samples 1 ms apart that point never moves further than the pelvis
- **AND** the camera's angle and height stay the same

#### Scenario FIGURE-20.2: In its place

- **WHEN** Wuji to Qi Shi or lesson 1 plays
- **THEN** the point the camera looks at does not move

#### Scenario FIGURE-20.3: The view's controls away from the start

- **GIVEN** the figure stands 2.5 m from where it started
- **WHEN** the user drags, moves the rotation slider, or presses Front, Side, Rear, Mirror or Follow me
- **THEN** the angle and the mirroring are those the same control gives at the start
- **AND** the figure is in view

#### Scenario FIGURE-20.4: The ground goes along

- **WHEN** the figure stands 2.5 m from where it started
- **THEN** the ground reaches as far around it as at the start, and its lines are where they were in the world, every 0.5 m
- **AND** no edge of the ground is seen at 390 × 844 and 1440 × 900 CSS px

#### Scenario FIGURE-20.5: One frame

- **GIVEN** the view is idle
- **WHEN** a scrub puts the figure 2.5 m away
- **THEN** exactly one frame is drawn, with the figure in view
- **AND** no frame follows

## MODIFIED

### Requirement FIGURE-17: Follow-me view

The app SHALL open every screen with the figure in the follow-me view: the
figure faces the user and is mirrored, so the user can copy it as their own
mirror image. The user SHALL be able to turn the mirroring on and off, follow
the figure from behind, and go back to the follow-me view. Mirroring SHALL NOT
change the movement, the pose or the camera's angle.

## REMOVED

None.

## Retired by this change

None.
