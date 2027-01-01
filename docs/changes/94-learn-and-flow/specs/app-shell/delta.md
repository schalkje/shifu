# Delta: app-shell

Part of the [change folder for #94](../../design.md). Changes the
[app-shell spec](../../../../specs/app-shell/spec.md).

## ADDED

#### Scenario SHELL-9.5: Learn and Flow of a lesson

- **WHEN** Home shows a lesson with content
- **THEN** it offers Learn and Flow of that lesson, and one, two or three times for the Flow, three to begin with
- **AND** the lesson's name opens Learn while the lesson is not completed, and Flow after that
- **AND** all of them can be used by touch and by keyboard

#### Scenario SHELL-9.6: The main Flow

- **WHEN** lesson 1 is completed and an open lesson is not
- **THEN** a second button beside the primary one starts the main Flow
- **AND** with lesson 1 not completed there is no such button, and `#/flow` leads to Home

## MODIFIED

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
