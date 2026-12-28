# Design: Lesson screen: progress, gentle turning and More

Part of the [change folders](../README.md).

- **Issue:** #59, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #59, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** `test-design.md`, written by T1.
- **Spec delta:** [lessons](specs/lessons/delta.md).

## Approach

The lesson says which moments turn the figure, and how far. The session, which
knows the time, gives the angle the lesson asks for now. The screen moves the
camera towards that angle, until the user moves the camera. The progress bar is
computed from the session's plan and its snapshot. The camera controls and the
voice choice move from the row of controls to a panel over the canvas, as on the
Movement screen.

The owner tried all of it but the voice choice's place in a trial version of
lesson 1, on a phone.

## Decisions

1. **Turns are data of a segment.** `demonstrate` and `practise` get an optional
   `turns`, a list of `{ from, to, angle }`: `from` and `to` in movement time, as
   the cues' `at`; `angle` in degrees, as the camera's azimuth (90 shows the
   figure from the side). It applies in `[from, to)`, on every repetition. A
   segment without `turns`, `explain`, `hold` and every blend ask for 0, the
   front. A valid list is in order without overlap, each turn within the
   segment's range with `to` after `from`, and each `angle` finite, not 0 and
   within -180 to 180. Lessons without turns stay valid and look as before, so
   this follows [ADR 0011](../../adr/0011-lessons-as-data.md) and needs no ADR.
2. **The session gives the angle.** `Session.getTurn()` returns the angle asked
   for at its position, and stays pure: it knows no camera.
3. **The camera follows like a spring without overshoot** (critically damped,
   1.3 per second), stepped with its exact solution, so that the motion does not
   depend on the frame rate. This is what the owner tried. For 45° it turns at
   most about 22° per second. It moves only while the session plays: on Pause,
   and at the end of the lesson, it stops with the figure. On Exit the camera goes to the front at once, as the
   figure goes to its start pose at once (LESSON-4).
4. **The user goes first.** A drag, Rotation, Front, Side or Rear ends the turning
   until Follow me, which gives the follow-me view and starts the turning again.
   Mirror is not a move of the camera and ends nothing. The buttons and the
   slider say so themselves, as Front at angle 0 changes no angle; a drag is seen
   as an azimuth the app did not set.
5. **Reduced motion.** With `prefers-reduced-motion: reduce` the camera never
   turns by itself. It is read on each frame, so a change during a lesson counts.
6. **Progress.** One part for each segment, as wide as its planned time, with its
   repetitions and the blends between them; the blends that lead into a segment
   are not counted. Parts before the current segment are full, also when they
   were skipped; those after it are empty. The label beside it is
   "Round <n> of <m>", or "Completed". It is one `role="progressbar"` named
   "Lesson progress", with a whole percentage as its value, and the label with
   the percentage as its value text. It is no live region, so a screen reader is
   not told of each change.
7. **More.** A button at the end of the row, after Mute, opens a panel over the
   lower part of the canvas, right above the lesson's text and buttons. It holds
   the voice choice, Rotation, Follow me, Front, Side, Rear and Mirror. It behaves
   as the drawer of the Movement screen: More or Escape closes it, closed it is
   inert, and it does not block the canvas beside it (SHELL-5.1). What the row of
   controls holds no longer depends on the voices, but for Mute.
8. **Sizes.** The panel is over the canvas, so opening it changes no size. Where
   the screen is low, it scrolls inside itself. The canvas takes at least 65 % of
   the height at 390 × 844 (578 px, 68 %, in the trial). The sideways phone gets
   its own layout in #57; here it must only stay usable.
9. **The sample lesson gets one turn,** so that the page shows it and the tests can
   drive it: 30° from second 2 to second 8 of its `practise` segment. #22 sets the
   turns of the real lesson.

## Where it lands

- `docs/specs/lessons/spec.md`: the delta. `docs/specs/app-shell/spec.md`: only if
  SHELL-5 or SHELL-4 names the lesson page wrongly after this.
- `docs/architecture/README.md`: the turn in the lessons layer, and who moves the
  camera.
- `app/README.md`: the lesson page's progress bar, turning and More.
- `docs/changes/README.md`: this folder in the index.
- Code: `app/src/lessons/`, `app/src/ui/`, and the tests.

## Risks

- **Built on #58.** Both change the lesson page, so this branch starts from
  `feature/recorded-voice`. It merges after #58, once `main` is merged into it.
- **Turning can distract.** The owner tried these angles on a phone; #22 sets them
  per round.
- **Frames.** The slider in the closed panel follows the camera on every frame.
  The trial did too.
