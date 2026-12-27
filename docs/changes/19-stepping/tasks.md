# Tasks: Stepping in the engine

Part of the [change folder for #19](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in [`docs/changes/README.md`](../README.md).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T4, T5, T6, T7 | The test design and the engine: steps, transitions, the session. |
| B | T2, T11, T12 | The specs, the documents, and the final check with evidence. |
| C | T3, T8, T9, T10 | The unit tests. |

### T1: Write the test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** high
- **Owns:** `docs/changes/19-stepping/test-design.md`
- **Covers:** FIGURE-18.1, FIGURE-18.2, FIGURE-18.3, FIGURE-18.4, FIGURE-18.5, FIGURE-18.6, FIGURE-18.7, FIGURE-19.1, FIGURE-19.2, FIGURE-19.3, LESSON-4.1, LESSON-4.3
- **Status:** done

Write the cases with exact values from `design.md`: the test movement's keys and
places, the pose pairs of FIGURE-19, one case per refused key, and a lesson on
the test movement with its spans and total. Fix the exported names and types.
Name the poses T3 records. Trial breaks: a foot that does not come to rest at a
key fails FIGURE-18.3, and the 1 s blend instead of the steps fails LESSON-4.3.

### T2: Apply the spec deltas

- **Stream:** B
- **Depends on:** none
- **Kind:** spec
- **Complexity:** medium
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/specs/lessons/spec.md`
- **Covers:** none
- **Status:** done

Apply both deltas. Give each new or changed scenario a **Verified by** line that
links the test files of T3, T8, T9 and T10.

### T3: Record today's poses

- **Stream:** C
- **Depends on:** T1
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/animation/unchanged.test.ts`, `app/src/testing/recorded-poses.json`
- **Covers:** FIGURE-18.7
- **Status:** done

Before any engine code changes, record the poses the test design names, of both
existing movements and of blends between them, and write the test that compares
them within 1e-9.

### T4: Add steps to the engine

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/animation/types.ts`, `app/src/animation/steps.ts`, `app/src/animation/evaluate.ts`, `app/src/skeleton/stickplus.ts`, `app/src/render/figure.ts`
- **Covers:** FIGURE-18.1, FIGURE-18.2, FIGURE-18.3, FIGURE-18.4, FIGURE-18.6, FIGURE-18.7
- **Status:** done

Add the `steps` list and its evaluation as decisions 1, 2, 3 and 5 say, and
the heel and ball points of decision 8. Leave the `plant` path of `evaluate`
as it is.

### T5: Add the stepping test movement

- **Stream:** A
- **Depends on:** T4
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/movements/test-steps.ts`
- **Covers:** FIGURE-18.1, FIGURE-18.2, FIGURE-18.4, FIGURE-18.5
- **Status:** done

Write the movement of decision 9 with the keys of the test design, and tune its
root keys until every angle is within its limits.

### T6: Add transitions

- **Stream:** A
- **Depends on:** T4, T5
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/animation/transition.ts`, `app/src/animation/types.ts`
- **Covers:** FIGURE-19.1, FIGURE-19.2, FIGURE-19.3
- **Status:** done

Write `planTransition` as decisions 6 and 7 say, for any skeleton and movement,
with its numbers as named constants.

### T7: Use transitions in the session

- **Stream:** A
- **Depends on:** T6
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/lessons/session.ts`, `app/src/lessons/types.ts`
- **Covers:** LESSON-4.1, LESSON-4.3
- **Status:** done

Replace the fixed blend by a transition, planned once for the reported spans and
again at Next and Back. The segment time, the spans and the total use the
transition's own duration. `session.test.ts` must pass unchanged.

### T8: Test the steps

- **Stream:** C
- **Depends on:** T1, T5
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/animation/steps.test.ts`, `app/src/movements/test-steps.test.ts`
- **Covers:** FIGURE-18.1, FIGURE-18.2, FIGURE-18.3, FIGURE-18.4, FIGURE-18.5, FIGURE-18.6
- **Status:** done

Write the cases of the test design and run the first trial break.

### T9: Test the transitions

- **Stream:** C
- **Depends on:** T1, T6
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/animation/transition.test.ts`
- **Covers:** FIGURE-19.1, FIGURE-19.2, FIGURE-19.3
- **Status:** todo

Write the cases of the test design.

### T10: Test the session's steps back

- **Stream:** C
- **Depends on:** T1, T7
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/lessons/session-steps.test.ts`
- **Covers:** LESSON-4.1, LESSON-4.3
- **Status:** todo

Write the cases of the test design: a repetition, a new segment, Next and Back,
also while paused and in the middle of a step. Run the second trial break.

### T11: Write ADR 0013 and update the documents

- **Stream:** B
- **Depends on:** T2, T7
- **Kind:** docs
- **Complexity:** high
- **Owns:** `docs/adr/0013-steps-as-foot-keys.md`, `docs/adr/0011-lessons-as-data.md`, `docs/adr/README.md`, `docs/architecture/README.md`, `app/README.md`, `docs/specs/figure-animation/spec.md`, `docs/specs/lessons/spec.md`
- **Covers:** none
- **Status:** todo

Write the ADR with the options: plants with a time range and a free foot moved by
joint angles, and sliding or fading back in a session. If `main` has taken 0013,
use the next number. Of ADR 0011, change only the status line. Add the
ADR to the Decisions line of both specs, and the new files to their Implemented
by lines. Update the other
documents as "Where it lands" says.

### T12: Check the whole change and gather evidence

- **Stream:** B
- **Depends on:** T2, T3, T8, T9, T10, T11
- **Kind:** review
- **Complexity:** high
- **Owns:** `docs/changes/19-stepping/evidence/`
- **Covers:** none
- **Status:** todo

Run `npm run check` and the pinned `trace.sh`. With a temporary page outside the
repository, take pictures of the test movement in a side step, a heel landing,
a turned foot and a lifted heel, and of a step back. Check the diff against the
specs and `design.md`, and report gaps as deviations.
