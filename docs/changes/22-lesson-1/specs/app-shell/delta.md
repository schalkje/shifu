# Delta: app-shell

Part of the [change folder for #22](../../design.md). Changes the
[app-shell spec](../../../../specs/app-shell/spec.md). The format is in
[`docs/changes/README.md`](../../../README.md).

Besides the scenarios below, "Lesson screen" becomes "Movement screen" in the
introduction, SHELL-2.2, SHELL-4 and SHELL-5, which are about the movement
player. What they ask of the app does not change.

## ADDED

#### Scenario SHELL-9.4: Study the movement

- **WHEN** a lesson is completed
- **THEN** Home shows a "Study the movement" link at it, which opens its Movement screen
- **AND** before that there is no such link

## MODIFIED

### Requirement SHELL-1: Screens

The app SHALL have a Home screen at `#/`, a lesson page at `#/lesson/<id>` and a
Movement screen, the movement player, at `#/movement/<id>`. Lesson 1 is the only
lesson with content.

#### Scenario SHELL-1.1: Addresses

- **WHEN** the user opens `#/`, `#/lesson/1` or `#/movement/1`
- **THEN** Home, the lesson page or the Movement screen is shown
- **AND** a reload keeps the screen, and the browser's back and forward buttons move between the screens visited

#### Scenario SHELL-1.3: To the lesson and back

- **WHEN** the user presses "Start lesson 1" on Home, or lesson 1 in the path
- **THEN** `#/lesson/1` opens and lesson 1 plays
- **AND** a control on the lesson page and on the Movement screen leads back to Home

## REMOVED

None.

## Retired by this change

None.
