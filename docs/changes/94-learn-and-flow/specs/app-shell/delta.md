# Delta: app-shell

Part of the [change folder for #94](../../design.md). Changes the
[app-shell spec](../../../../specs/app-shell/spec.md).

## ADDED

#### Scenario SHELL-9.5: Learn and Flow of a lesson

- **WHEN** Home shows a lesson with content
- **THEN** it offers Learn and Flow of that lesson, and one, two or three times for the Flow, three to begin with
- **AND** the lesson's name opens Learn while the lesson is not completed, and after that Flow, as many times as chosen
- **AND** all of them can be used by touch and by keyboard

#### Scenario SHELL-9.6: The main Flow

- **WHEN** lesson 1 is completed and an open lesson is not
- **THEN** a second button beside the primary one starts the main Flow
- **AND** with lesson 1 not completed there is no such button, and `#/flow` leads to Home

## MODIFIED

### Requirement SHELL-1: Screens

The app SHALL have a Home screen at `#/`, a lesson page at `#/lesson/<id>` and a
Movement screen, the movement player, at `#/movement/<id>`. The lesson page also
plays a Flow, at `#/flow` and `#/flow/<id>`. Lessons 1 and 2 are the lessons with
content.

#### Scenario SHELL-1.3: To the lesson and back

- **WHEN** the user presses "Start lesson 1" on Home, or lesson 1 in the path while it is not completed
- **THEN** `#/lesson/1` opens and lesson 1 plays
- **AND** a control on the lesson page and on the Movement screen leads back to Home

#### Scenario SHELL-4.3: The lesson page sideways

- **WHEN** the lesson page is shown at 844 × 390 or 568 × 320 CSS px
- **THEN** the canvas takes the whole viewport height, and at 844 × 390 at least 60 % of its width
- **AND** the progress bar, the caption and the buttons stand beside the canvas and overlap neither it nor each other, with every caption of every lesson in the path that has content, and of its Flow
- **AND** the page does not scroll, and every control can be reached and is at least 44 × 44 CSS px, also with the panel behind "More" open
- **AND** that panel covers neither the canvas nor the buttons, and the caption stays in view meanwhile, at the lower edge of the canvas
- **AND** the standing figure is then drawn smaller, between the title and the caption
- **AND** the canvas keeps its size while the cues change

#### Scenario SHELL-9.1: The path

- **WHEN** Home is shown
- **THEN** it lists 24 lessons in order, each with its number and name
- **AND** a lesson with content has links that open it, and every other one says "Coming soon" and has no link

#### Scenario SHELL-9.2: The next step

- **WHEN** an open lesson is not completed
- **THEN** the primary button starts Learn of the first such lesson
- **AND** when every open lesson is completed, it starts the main Flow

## REMOVED

None.

## Retired by this change

None.
