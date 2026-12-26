# Delta: figure-animation

Part of the [change folder for #17](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md) as #34
leaves it. The format is in [`docs/changes/README.md`](../../../README.md).

## ADDED

None.

## MODIFIED

FIGURE-2.2 keeps its text and is now tested in both themes. The scenarios of
FIGURE-9 and FIGURE-10, and FIGURE-15.1 and FIGURE-15.3, do not change.

#### Scenario FIGURE-1.1: The figure is drawn

- **WHEN** the Lesson screen opens, in the light or the dark theme
- **THEN** a canvas with role `img` and label "Stick+ figure performing Wuji to Qi Shi" is visible
- **AND** it shows pixels of the theme's segment colour, joint colour and ground grid colour on its background colour

### Requirement FIGURE-9: Playback controls

The Lesson screen SHALL let the user play, pause, resume and restart the
movement from its control bar. Its drawer SHALL offer speeds of 0.25x, 0.5x,
1x and 2x and a scrubbable timeline. The shown pose always matches the
playback time.

### Requirement FIGURE-10: Camera

The user SHALL be able to orbit the camera through 360 degrees horizontally,
by dragging the canvas or with the rotation slider in the drawer, and jump to
the front, side and rear presets in the drawer, also during playback. The
camera SHALL NOT change the figure's pose or orientation.

#### Scenario FIGURE-15.2: Changes draw one frame

- **GIVEN** the view is idle
- **WHEN** a scrub, a preset, a resize or a theme change happens
- **THEN** exactly one frame is drawn

## REMOVED

None.

## Retired by this change

None.
