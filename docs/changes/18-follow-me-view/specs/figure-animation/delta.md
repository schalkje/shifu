# Delta: figure-animation

Part of the [change folder for #18](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md). The format
is in [`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement FIGURE-17: Follow-me view

The app SHALL open every screen with the figure in the follow-me view: the
figure faces the user and is mirrored, so the user can copy it as their own
mirror image. The user SHALL be able to turn the mirroring on and off, follow
the figure from behind, and go back to the follow-me view. Mirroring SHALL NOT
change the movement, the pose or the camera.

#### Scenario FIGURE-17.1: A screen opens in the follow-me view

- **WHEN** the Lesson screen or the session opens
- **THEN** the camera is at azimuth 0 and the figure is mirrored: its left hand is on the user's left
- **AND** "Mirror" shows that it is on

#### Scenario FIGURE-17.2: Mirror on and off

- **WHEN** the user presses "Mirror", at any azimuth
- **THEN** the figure is drawn as its mirror image, left to right, or no longer so
- **AND** the azimuth, the playback time and the pose stay the same
- **AND** one frame is drawn

#### Scenario FIGURE-17.3: From behind and back

- **WHEN** the user presses "Rear"
- **THEN** the figure is seen from behind and not mirrored, with its left hand on the user's left
- **AND** pressing "Follow me" gives the follow-me view again

## MODIFIED

### Requirement FIGURE-10: Camera

The user SHALL be able to orbit the camera through 360 degrees horizontally,
by dragging the canvas or with the rotation slider, and jump to the front, side
and rear presets, also during playback. The camera SHALL NOT change the
figure's pose or orientation.

#### Scenario FIGURE-10.2: Presets

- **WHEN** the user presses Front, Side or Rear
- **THEN** the camera looks at the figure from azimuth 0, 90 or 180 degrees
- **AND** Front and Side leave the mirroring as it is

## REMOVED

None.

## Retired by this change

None.
