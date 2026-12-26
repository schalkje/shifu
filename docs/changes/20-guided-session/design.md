# Design: Guided session engine

Part of the [change folders](../README.md).

- **Issue:** #20, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #20, with the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [lessons](specs/lessons/delta.md),
  [figure-animation](specs/figure-animation/delta.md).

## Approach

A new pure layer, `app/src/lessons/`, sits above `movements/` and below the
view. It holds the lesson format, a validator, and the session: a state
machine in the style of
[`playback.ts`](../../../app/src/animation/playback.ts), with no clock of its
own, moved only by `advance(dtMs)`, with a frozen snapshot and `subscribe`.

The session turns a lesson into a list of spans (segment repetitions and the
blends between them), whose durations it reports before it plays. The pose at
any moment is `evaluate` at a movement time, or a blend of two poses. Blending
is engine work, so it goes in `animation/blend.ts`, next to `evaluate`, and
shares its plant-constraint step.

The page at `/` plays a sample lesson: the figure, a caption line, the session
buttons and the camera controls. Today's movement player moves unchanged to
`/?player`.

## Decisions

1. **The session keeps its own clock and calls `evaluate`.** It does not drive
   a `Playback` per segment: `Playback` always starts at 0 and stops at the
   movement's end, while a segment covers a range, repeats, or stands still,
   and leftover time of a step must carry into the next span. The speeds are
   still `PLAYBACK_SPEEDS`.
2. **The lesson format.** A lesson has `id`, `title`, `movement` (the
   `Movement` object, as there is no registry of movements) and `segments`:
   - `explain` and `hold`: `time` (movement time, seconds), `duration`
     (seconds), `cues`;
   - `demonstrate`: `from`, `to` (movement time), `speed`, `repeat`, `cues`;
   - `practise`: `repeat`, `cues`.

   A cue has `at`, `text`, `breath` (`'in'`, `'out'` or `'none'`) and `speak`.
   `at` is movement time in demonstrate and practise, and seconds since the
   segment began in explain and hold. The format is recorded in ADR 0011.
3. **The validator returns every problem.** `validateLesson` returns a list of
   messages, each starting with the segment and field, for example
   `segments[1].to`; an empty list means valid. `createSession` throws a
   `RangeError` with them. Besides AC1's cases it rejects a lesson with no
   segments, a non-finite number, a repeat that is not a whole number, and
   cues not in strictly increasing order. A cue must lie at or after the
   start and before the end: a cue at the end would never be seen.
4. **Blends interpolate Euler angles, not quaternions.** The issue suggested
   slerp. Measured on 2026-12-26 over five Wuji to Qi Shi pose pairs, slerp
   took joints up to 2.6 degrees past their limits (FIGURE-5), while
   per-axis interpolation cannot leave the limits of the two poses, and is
   how `evaluate` already works. Both kept bone lengths and planted ankles
   within 1e-15 m. The blend eases with `3u^2 - 2u^3`, interpolates the root
   and every angle, then solves the plant constraints. At `u` 0 and 1 it
   returns the given pose itself.
5. **A blend takes 1 s of real time and stays under 2 mm per ms.** The fastest
   pair measured, from raised arms to time 0, moves a hand tip 1.60 mm per
   ms; the test wave reaches 1.72. The bound is tested, not enforced: a
   movement with larger pose differences could exceed it.
6. **Repetitions blend too.** When a range ends in another pose than it starts
   in, the session also blends between two repetitions, because the figure
   never jumps within a segment. These blends count in the reported total.
   Poses differ when a root component differs by more than 1e-6 m or an
   angle by more than 1e-4 degrees.
7. **Cues.** The last cue of a repetition stays active through the blend and
   into the next repetition until the next cue starts. In a blend that leads
   into another segment no cue is active. Each time a cue becomes active it
   gets a new `activation` number, so voice (#21) can tell a repeated cue
   from one still showing. Back and next can start a cue while the session is
   paused, when no blend is needed; it is shown at once, and voice speaks only
   while the session plays.
8. **A blend belongs to the segment it leads into.** During it, next skips
   that segment, back goes to the one before, and exit reports it. Back's
   2 s count from the end of that blend; at exactly 2 s it restarts the
   segment.
9. **Next and back blend from the pose on screen,** also in the middle of a
   segment or of another blend. While paused they move and stay paused; the
   blend plays on resume. Next records the current segment as skipped; back
   removes the segment it lands on from that list.
10. **States.** `ready` (at the start), `playing`, `paused`, `completed`.
    Play in `completed` starts again from the beginning with an empty skipped
    list. Play there and exit go to the start pose at once, without a blend.
   Next and back do nothing in `completed`. Exit emits `exited`,
    unless the session is `ready` or `completed`, and returns to `ready`.
    Events are emitted after the snapshot has changed.
11. **Two addresses.** Decided with the owner on 2026-12-26: `/` is the lesson
    page and `/?player` the movement player, with FIGURE-9's controls as they
    are. #17 replaces these addresses with its routes and drawer. The camera
    controls move into their own component, used by both pages.
12. **The render loop runs while the session plays,** also when the figure
    stands still in explain and hold, because its frames are the session's
    clock. FIGURE-15 is reworded to say so.
13. **The sample lesson** (`lessons/sample-lesson.ts`) uses Wuji to Qi Shi:
    explain at 0 s for 3 s; demonstrate 2 to 6 s at 0.5x, twice; hold at 6 s
    for 2 s; practise twice. With its four blends it lasts 49 s. It is a
    placeholder until #22 and claims no teaching authority.

## Where it lands

This section is the plan's Documentation entry.

- `docs/specs/lessons/spec.md` (new): the `LESSON` spec (T1).
- `docs/specs/figure-animation/spec.md`: FIGURE-9, FIGURE-14 and FIGURE-15
  reworded, FIGURE-16 added (T1).
- `docs/specs/README.md`: the index row for lessons (T1).
- `docs/adr/0011-lessons-as-data.md` (new) and its row in
  `docs/adr/README.md`: decisions 1, 2 and 4. If `main` has taken 0011, Build
  uses the next number (T10).
- `docs/architecture/README.md`: the lessons layer, blending, the session's
  part in a frame, and the two pages (T10).
- `app/README.md`: the lesson page, the player's address, and the layout (T10).
- `docs/changes/README.md`: the index row for this folder (Plan).
- `README.md` and `CLAUDE.md`: no change; neither describes the layers or the
  page.

## Risks

- **A visible jump.** The session is sampled every 1 ms across every boundary
  and blend, and also after next and back in the middle of a segment.
- **Speed changes abruptly where a range starts or ends mid-movement.**
  Positions are continuous, velocities are not. The issue asks for the first
  only; #22 can choose ranges that start and end at rest.
- **Leftover time at span boundaries.** Tests advance in steps of 1, 1000/60
  and 250 ms and in one large step, and compare the end state.
- **`evaluate.ts` changes.** Its constraint step is only moved into a shared
  function; the existing tests must pass unchanged.
- **Merge with #17,** which changes `main.tsx`, `Controls.tsx` and
  `index.html`. The page code here stays thin; whichever lands second adapts.
- **Slow or flaky e2e.** The lesson test uses Playwright's controlled clock in
  steps of at most 250 ms, the view's frame-step cap.
