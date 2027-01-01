# App shell

Part of the [Shifu specs](../README.md).

- **Prefix:** `SHELL`
- **Implemented by:** `app/src/ui/`, `app/src/styles/`,
  `app/src/assets/fonts/`, `app/src/render/`, `app/src/lessons/path.ts`,
  `app/src/main.tsx`.
- **Decisions:** [ADR 0006](../../adr/0006-web-technology-stack.md),
  [ADR 0008](../../adr/0008-ui-framework-react.md),
  [ADR 0012](../../adr/0012-hash-routes-with-react-router.md).

The screens around the figure, their look in a light and a dark theme, and the
Movement screen's controls, which stay out of the way. They are used by a
beginner 2-3 m from a phone or laptop.

## Requirements

### Requirement SHELL-1: Screens

The app SHALL have a Home screen at `#/`, a lesson page at `#/lesson/<id>` and a
Movement screen, the movement player, at `#/movement/<id>`. The lesson page also
plays a Flow, at `#/flow` and `#/flow/<id>`. Lessons 1 and 2 are the lessons with
content.

#### Scenario SHELL-1.1: Addresses

- **WHEN** the user opens `#/`, `#/lesson/1` or `#/movement/1`
- **THEN** Home, the lesson page or the Movement screen is shown
- **AND** a reload keeps the screen, and the browser's back and forward buttons move between the screens visited

**Verified by:** [`shell.spec.ts`](../../../app/e2e/shell.spec.ts)

#### Scenario SHELL-1.2: Unknown addresses

- **WHEN** the user opens an unknown route or a lesson that does not exist
- **THEN** Home is shown

**Verified by:** [`shell.spec.ts`](../../../app/e2e/shell.spec.ts)

#### Scenario SHELL-1.3: To the lesson and back

- **WHEN** the user presses "Start lesson 1" on Home, or lesson 1 in the path while it is not completed
- **THEN** `#/lesson/1` opens and lesson 1 plays
- **AND** a control on the lesson page and on the Movement screen leads back to Home

**Verified by:** [`shell.spec.ts`](../../../app/e2e/shell.spec.ts)

### Requirement SHELL-2: Themes

The app SHALL have a light and a dark theme, defined as CSS custom properties
in a stylesheet, and SHALL use the one matching the system's setting.

#### Scenario SHELL-2.1: The theme follows the system

- **WHEN** the system's setting is light or dark, or changes while the app is open
- **THEN** the page uses the matching theme, without a reload

**Verified by:** [`theme.spec.ts`](../../../app/e2e/theme.spec.ts)

#### Scenario SHELL-2.2: The figure follows the theme

- **WHEN** the theme changes while the Movement screen is open and paused
- **THEN** the background, ground grid, segments, joints, palms and face marker are redrawn in the new theme's colours

**Verified by:** [`theme.spec.ts`](../../../app/e2e/theme.spec.ts), [`view.test.ts`](../../../app/src/render/view.test.ts)

### Requirement SHELL-3: Contrast

In both themes, body text SHALL have a contrast of at least 4.5:1 with its
background, and large text, control boundaries and the focus ring at least 3:1.

#### Scenario SHELL-3.1: Every pair meets its limit

- **WHEN** the contrast of every text and control colour pair is computed from the stylesheet's values
- **THEN** each pair meets its limit in both themes

**Verified by:** [`tokens.test.ts`](../../../app/src/styles/tokens.test.ts)

### Requirement SHELL-4: Layout

The screens SHALL work equally on a phone, upright or sideways, and a laptop.

#### Scenario SHELL-4.1: Three sizes

- **WHEN** any screen is shown at 390 × 844, 844 × 390 or 1440 × 900 CSS px
- **THEN** it does not scroll horizontally and every control can be reached
- **AND** every touch target is at least 44 × 44 CSS px

**Verified by:** [`shell.spec.ts`](../../../app/e2e/shell.spec.ts)

#### Scenario SHELL-4.2: The figure is large

- **WHEN** the Movement screen is shown at those sizes
- **THEN** the canvas takes at least 60 % of the viewport height, and at least 80 % at 844 × 390

**Verified by:** [`shell.spec.ts`](../../../app/e2e/shell.spec.ts)

#### Scenario SHELL-4.3: The lesson page sideways

- **WHEN** the lesson page is shown at 844 × 390 or 568 × 320 CSS px
- **THEN** the canvas takes the whole viewport height, and at 844 × 390 at least 60 % of its width
- **AND** the progress bar, the caption and the buttons stand beside the canvas and overlap neither it nor each other, with every caption of every lesson in the path that has content, and of its Flow
- **AND** the page does not scroll, and every control can be reached and is at least 44 × 44 CSS px, also with the panel behind "More" open
- **AND** that panel covers neither the canvas nor the buttons, and the caption stays in view meanwhile, at the lower edge of the canvas
- **AND** the standing figure is then drawn smaller, between the title and the caption
- **AND** the canvas keeps its size while the cues change

**Verified by:** [`lesson-screen.spec.ts`](../../../app/e2e/lesson-screen.spec.ts)

### Requirement SHELL-5: Control bar and drawer

The Movement screen SHALL have a bar with Play or Pause, Restart and "More".
"More" SHALL open a drawer with speed, timeline, rotation, the Follow me, Front,
Side and Rear views and Mirror.

#### Scenario SHELL-5.1: The drawer opens and closes

- **WHEN** the user presses "More"
- **THEN** the drawer shows its controls and the figure stays visible
- **AND** pressing "More" again or Escape closes it
- **AND** closing it with the keyboard puts focus on "More", and closing it with a mouse or by touch leaves focus outside the bar, so the bar can fade

**Verified by:** [`bar.spec.ts`](../../../app/e2e/bar.spec.ts)

### Requirement SHELL-6: The bar fades

While the movement plays, the bar SHALL fade out after 3 s without input.

#### Scenario SHELL-6.1: Fade and return

- **GIVEN** the movement is playing
- **WHEN** 3 s pass without pointer, touch or key input
- **THEN** the bar fades out, and the canvas keeps its size
- **AND** any of those inputs brings it back
- **AND** the first press on the faded bar only brings it back and activates no button

**Verified by:** [`bar.spec.ts`](../../../app/e2e/bar.spec.ts)

#### Scenario SHELL-6.2: When it stays

- **WHEN** 3 s pass without input while the movement is paused, the drawer is open, focus is inside the bar or a button of the bar is held down
- **THEN** the bar stays visible

**Verified by:** [`bar.spec.ts`](../../../app/e2e/bar.spec.ts)

#### Scenario SHELL-6.3: Focus after a press

- **GIVEN** the movement is paused
- **WHEN** the user presses Play with a mouse or by touch and gives no further input for 3 s
- **THEN** the bar fades out

**Verified by:** [`bar.spec.ts`](../../../app/e2e/bar.spec.ts)

#### Scenario SHELL-6.4: Reduced motion

- **GIVEN** the system asks for reduced motion
- **WHEN** the bar hides or shows, or the drawer opens or closes
- **THEN** the change is instant

**Verified by:** [`bar.spec.ts`](../../../app/e2e/bar.spec.ts)

### Requirement SHELL-7: Own font and no third parties

Headings and captions SHALL use a serif font that ships with the app, and the
app SHALL make no request to another origin.

#### Scenario SHELL-7.1: The font is the app's own

- **WHEN** every screen is opened
- **THEN** the serif font is loaded from the app's own origin and headings and captions use it
- **AND** no request goes to another origin

**Verified by:** [`theme.spec.ts`](../../../app/e2e/theme.spec.ts)

### Requirement SHELL-8: Keyboard

Every control and the drawer SHALL be reachable and usable with the keyboard
alone, with a visible focus ring.

#### Scenario SHELL-8.1: Keyboard only

- **WHEN** the user moves through every screen and the drawer with the keyboard, in either theme
- **THEN** every control can be reached and used, and the focused one shows a focus ring

**Verified by:** [`bar.spec.ts`](../../../app/e2e/bar.spec.ts)

### Requirement SHELL-9: Home

Home SHALL show the next step, the user's progress and the path of the 24
lessons of Yang 24.

#### Scenario SHELL-9.1: The path

- **WHEN** Home is shown
- **THEN** it lists 24 lessons in order, each with its number and name
- **AND** a lesson with content has links that open it, and every other one says "Coming soon" and has no link

**Verified by:** [`path.test.ts`](../../../app/src/lessons/path.test.ts), [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario SHELL-9.2: The next step

- **WHEN** an open lesson is not completed
- **THEN** the primary button starts Learn of the first such lesson
- **AND** when every open lesson is completed, it starts the main Flow

**Verified by:** [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario SHELL-9.3: Progress

- **WHEN** the user has practised or completed a lesson
- **THEN** Home shows the whole minutes practised, the streak when it is at least 1, and "Completed" at each completed lesson
- **AND** before that it shows none of them

**Verified by:** [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario SHELL-9.4: Study the movement

- **WHEN** a lesson is completed
- **THEN** Home shows a "Study the movement" link at it, which opens its Movement screen
- **AND** before that there is no such link

**Verified by:** [`home.spec.ts`](../../../app/e2e/home.spec.ts)

#### Scenario SHELL-9.5: Learn and Flow of a lesson

- **WHEN** Home shows a lesson with content
- **THEN** it offers Learn and Flow of that lesson, and one, two or three times for the Flow, three to begin with
- **AND** the lesson's name opens Learn while the lesson is not completed, and after that Flow, as many times as chosen
- **AND** all of them can be used by touch and by keyboard

**Verified by:** [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

#### Scenario SHELL-9.6: The main Flow

- **WHEN** lesson 1 is completed and an open lesson is not
- **THEN** a second button beside the primary one starts the main Flow
- **AND** with lesson 1 not completed there is no such button, and `#/flow` leads to Home

**Verified by:** [`flow.spec.ts`](../../../app/e2e/flow.spec.ts)

## Retired scenario IDs

None.
