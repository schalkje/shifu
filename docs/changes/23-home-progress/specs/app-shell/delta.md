# Delta: app-shell

Part of the [change folder for #23](../../design.md). Changes the
[app-shell spec](../../../../specs/app-shell/spec.md). The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement SHELL-9: Home

Home SHALL show the next step, the user's progress and the path of the 24
lessons of Yang 24.

#### Scenario SHELL-9.1: The path

- **WHEN** Home is shown
- **THEN** it lists 24 lessons in order, each with its number and name
- **AND** a lesson with content is a link that opens it, and every other one says "Coming soon" and is no link

#### Scenario SHELL-9.2: The next step

- **WHEN** an open lesson is not completed
- **THEN** the primary button starts the first such lesson
- **AND** when every open lesson is completed, it offers to practise the first one again

#### Scenario SHELL-9.3: Progress

- **WHEN** the user has practised or completed a lesson
- **THEN** Home shows the whole minutes practised, the streak when it is at least 1, and "Completed" at each completed lesson
- **AND** before that it shows none of them

## MODIFIED

SHELL-1.1 and SHELL-1.2 do not change.

### Requirement SHELL-1: Screens

The app SHALL have a Home screen at `#/` and a Lesson screen at
`#/lesson/<id>`. Lesson 1 is the only lesson with content.

#### Scenario SHELL-1.3: To the lesson and back

- **WHEN** the user presses "Start lesson 1" on Home, or lesson 1 in the path
- **THEN** `#/lesson/1` opens
- **AND** a control on the Lesson screen leads back to Home

## REMOVED

None.

## Retired by this change

None.
