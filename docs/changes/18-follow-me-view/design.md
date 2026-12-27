# Design: Follow-me viewpoint

Part of the [change folders](../README.md).

- **Issue:** #18, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #18, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** [`test-design.md`](test-design.md).
- **Spec deltas:** [figure-animation](specs/figure-animation/delta.md) and
  [app-shell](specs/app-shell/delta.md).

## Approach

The view ([`view.ts`](../../../app/src/render/view.ts)) gets a mirrored state
beside its azimuth. Mirrored, the figure's meshes are reflected left to right;
nothing below the view knows about it. The camera controls
([`CameraControls.tsx`](../../../app/src/ui/CameraControls.tsx)), which both
screens share, get two buttons: "Follow me" and "Mirror".

## Decisions

1. **Reflect the figure, not the camera.** `figure.root.scale.x` is -1 when
   mirrored. Three.js turns the winding order of an object with a negative
   determinant and corrects its normals. The ground grid is symmetric, and the
   lights and the camera are not touched, so the azimuth, the drag and the
   light mean the same in both states. A mirrored projection would also mirror
   the drag.
2. **The view's interface.** `ViewOptions.mirrored?: boolean`, default `false`,
   and `View.setMirrored(mirrored: boolean): void`, which requests one frame,
   also when nothing changes, as `setColors` does, and is a no-op after
   `dispose`. The view has no follow-me concept: that is the screen's.
3. **The screens open mirrored.** `useFigure` creates the view with
   `mirrored: true` at azimuth 0 and keeps the state in a value store beside
   `azimuthStore`, so the controls show it.
4. **Rear is not mirrored.** From behind, the figure's own left is on the
   user's left, so "Rear" sets azimuth 180 and turns the mirroring off. "Front"
   and "Side" change only the azimuth. "Follow me" sets azimuth 0 and turns it
   on.
5. **The controls.** After Rotation: "Follow me", "Front", "Side", "Rear" and
   "Mirror", in this order. "Mirror" is a button with `aria-pressed`, styled so
   that the pressed state shows without colour alone. The other buttons keep no
   state.
6. **`CameraControlsProps`** gets `mirroredStore: Store<boolean>`,
   `onMirror: (mirrored: boolean) => void` and `onFollowMe: () => void`.

No ADR: no decision here binds later work beyond the view's interface.

## Where it lands

- `docs/specs/figure-animation/spec.md`: FIGURE-17 is new, FIGURE-10 and
  FIGURE-10.2 change.
- `docs/specs/app-shell/spec.md`: SHELL-5 lists the drawer's controls.
- `docs/architecture/README.md`: the bullet on the camera.
- `docs/changes/README.md`: the index row of this folder.
- `app/README.md`: the camera controls.
- `app/src/render/types.ts`, `app/src/render/view.ts`: decisions 1 and 2.
- `app/src/ui/FigureStage.tsx`, `app/src/ui/CameraControls.tsx`,
  `app/src/ui/screens.css`: decisions 3 to 6.

## Risks

- A wrong winding order would show the figure inside out. The end-to-end test
  compares the pixel classes of the mirrored and unmirrored figure.
- Two more controls in the drawer may not fit the smallest size. SHELL-4.1's
  tests check that every control is in reach.
