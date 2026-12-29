# Delta: lessons

Part of the [change folder for #57](../../design.md). Changes the
[lessons spec](../../../../specs/lessons/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#spec-deltas).

## ADDED

None.

## MODIFIED

#### Scenario LESSON-9.3: More

- **WHEN** the user presses "More" on the lesson page
- **THEN** a panel over the canvas, or on a phone held sideways over the progress bar and the caption ([SHELL-4.3](../../../../specs/app-shell/spec.md#scenario-shell-43-the-lesson-page-sideways)), shows Rotation, Follow me, Front, Side, Rear, Mirror and the choice of voice, and the lesson keeps playing
- **AND** pressing "More" again or Escape closes it
- **AND** the canvas keeps its size, whether the panel is open or closed

#### Scenario LESSON-9.4: The figure is large

- **WHEN** the lesson page is shown at 390 × 844 CSS px with the panel closed
- **THEN** the canvas takes at least 65 % of the viewport height
- **AND** at 390 × 844, 844 × 390 and 1440 × 900 the page does not scroll, every control can be reached, and every touch target is at least 44 × 44 CSS px
- **AND** at those sizes, 360 × 800, 320 × 568, 320 × 460, 800 × 280 and 568 × 240 every caption of every lesson in the path that has content stays clear of the progress bar and the buttons

## REMOVED

None.

## Retired by this change

None.
