# Delta: app-shell

Part of the [change folder for #17](../../design.md). Creates
`docs/specs/app-shell/spec.md`, prefix `SHELL`. The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement SHELL-1: Screens

The app SHALL have a Home screen at `#/` and a Lesson screen at
`#/lesson/<id>`. Lesson 1 is the only lesson.

#### Scenario SHELL-1.1: Addresses

- **WHEN** the user opens `#/` or `#/lesson/1`
- **THEN** Home or the Lesson screen is shown
- **AND** a reload keeps the screen, and the browser's back and forward buttons move between the screens visited

#### Scenario SHELL-1.2: Unknown addresses

- **WHEN** the user opens an unknown route or a lesson that does not exist
- **THEN** Home is shown

#### Scenario SHELL-1.3: To the lesson and back

- **WHEN** the user presses "Start lesson 1" on Home
- **THEN** `#/lesson/1` opens
- **AND** a control on the Lesson screen leads back to Home

### Requirement SHELL-2: Themes

The app SHALL have a light and a dark theme, defined as CSS custom properties
in a stylesheet, and SHALL use the one matching the system's setting.

#### Scenario SHELL-2.1: The theme follows the system

- **WHEN** the system's setting is light or dark, or changes while the app is open
- **THEN** the page uses the matching theme, without a reload

#### Scenario SHELL-2.2: The figure follows the theme

- **WHEN** the theme changes while the Lesson screen is open and paused
- **THEN** the background, ground grid, segments, joints, palms and face marker are redrawn in the new theme's colours

### Requirement SHELL-3: Contrast

In both themes, body text SHALL have a contrast of at least 4.5:1 with its
background, and large text, control boundaries and the focus ring at least 3:1.

#### Scenario SHELL-3.1: Every pair meets its limit

- **WHEN** the contrast of every text and control colour pair is computed from the stylesheet's values
- **THEN** each pair meets its limit in both themes

### Requirement SHELL-4: Layout

The screens SHALL work equally on a phone, upright or sideways, and a laptop.

#### Scenario SHELL-4.1: Three sizes

- **WHEN** either screen is shown at 390 × 844, 844 × 390 or 1440 × 900 CSS px
- **THEN** it does not scroll horizontally and every control can be reached
- **AND** every touch target is at least 44 × 44 CSS px

#### Scenario SHELL-4.2: The figure is large

- **WHEN** the Lesson screen is shown at those sizes
- **THEN** the canvas takes at least 60 % of the viewport height, and at least 80 % at 844 × 390

### Requirement SHELL-5: Control bar and drawer

The Lesson screen SHALL have a bar with Play or Pause, Restart and "More".
"More" SHALL open a drawer with speed, timeline, rotation and the Front, Side
and Rear views.

#### Scenario SHELL-5.1: The drawer opens and closes

- **WHEN** the user presses "More"
- **THEN** the drawer shows its controls and the figure stays visible
- **AND** pressing "More" again or Escape closes it
- **AND** closing it with the keyboard puts focus on "More", and closing it with a mouse or by touch leaves focus outside the bar, so the bar can fade

### Requirement SHELL-6: The bar fades

While the movement plays, the bar SHALL fade out after 3 s without input.

#### Scenario SHELL-6.1: Fade and return

- **GIVEN** the movement is playing
- **WHEN** 3 s pass without pointer, touch or key input
- **THEN** the bar fades out, and the canvas keeps its size
- **AND** any of those inputs brings it back
- **AND** the first press on the faded bar only brings it back and activates no button

#### Scenario SHELL-6.2: When it stays

- **WHEN** 3 s pass without input while the movement is paused, the drawer is open, focus is inside the bar or a button of the bar is held down
- **THEN** the bar stays visible

#### Scenario SHELL-6.3: Focus after a press

- **GIVEN** the movement is paused
- **WHEN** the user presses Play with a mouse or by touch and gives no further input for 3 s
- **THEN** the bar fades out

#### Scenario SHELL-6.4: Reduced motion

- **GIVEN** the system asks for reduced motion
- **WHEN** the bar hides or shows, or the drawer opens or closes
- **THEN** the change is instant

### Requirement SHELL-7: Own font and no third parties

Headings and captions SHALL use a serif font that ships with the app, and the
app SHALL make no request to another origin.

#### Scenario SHELL-7.1: The font is the app's own

- **WHEN** both screens are opened
- **THEN** the serif font is loaded from the app's own origin and headings and captions use it
- **AND** no request goes to another origin

### Requirement SHELL-8: Keyboard

Every control and the drawer SHALL be reachable and usable with the keyboard
alone, with a visible focus ring.

#### Scenario SHELL-8.1: Keyboard only

- **WHEN** the user moves through both screens and the drawer with the keyboard, in either theme
- **THEN** every control can be reached and used, and the focused one shows a focus ring

## MODIFIED

None.

## REMOVED

None.

## Retired by this change

None.
