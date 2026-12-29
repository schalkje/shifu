# Delta: app shell

Part of the [change folder for #57](../../design.md). Changes the
[app shell spec](../../../../specs/app-shell/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#spec-deltas).

## ADDED

#### Scenario SHELL-4.3: The lesson page sideways

- **WHEN** the lesson page is shown at 844 × 390 or 568 × 320 CSS px
- **THEN** the canvas takes the whole viewport height, and at 844 × 390 at least 60 % of its width
- **AND** the progress bar, the caption and the buttons stand beside the canvas and overlap neither it nor each other, with every caption of every lesson in the path that has content
- **AND** the page does not scroll, and every control can be reached and is at least 44 × 44 CSS px, also with the panel behind "More" open
- **AND** that panel covers neither the canvas nor the buttons, and the caption stays in view meanwhile, at the lower edge of the canvas
- **AND** the canvas keeps its size while the cues change

## MODIFIED

None.

## REMOVED

None.

## Retired by this change

None.
