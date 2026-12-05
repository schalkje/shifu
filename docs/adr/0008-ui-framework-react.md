# 0008. UI framework: React

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-05
- **Issue:** [#5](https://github.com/schalkje/shifu/issues/5)

## Context

[ADR 0006](0006-web-technology-stack.md) deferred the UI framework: lesson
screens and navigation need one (React, Svelte or Vue), and the decision was
left to the first feature with UI beyond the canvas.
[Issue #5](https://github.com/schalkje/shifu/issues/5) adds the first such UI,
the control bar around the stick figure, and the owner chose at Plan to decide
the framework in this change instead of deferring it again.

The framework must meet the bar of ADR 0006: current, actively maintained,
widely adopted, free and open source, and running on Windows and Linux. It must
also fit the stack: TypeScript 7.0.2 (the native compiler), Vite 8, Three.js
0.187, Vitest 5, Playwright, and Biome 2.6.10
([ADR 0007](0007-lint-and-format-with-biome.md)).

The decisions and the plan are in the
[change folder](../changes/5-stick-plus-figure/design.md) (decision 11).
Versions and release dates were checked against the npm registry with
`npm view <package> time` on 2026-12-05.

## Decision

Shifu uses React for its user interface: `react` and `react-dom` 19.3.1
(released 2026-10-14, MIT), with `@types/react` 19.3.3, `@types/react-dom`
19.3.0 and `@vitejs/plugin-react` 6.3.1 (released 2026-12-02, MIT, peer
`vite ^8.0.0`).

React owns only the DOM around the canvas: the control bar now, and later the
lesson screens. The Three.js view stays imperative behind `createView`, so
React Three Fiber is not adopted. Keeping the view imperative keeps the render
loop under the view's control, rendering on demand (design decision 9).

The controls live in `app/src/ui/Controls.tsx` and read the playback state
through a subscribe/snapshot adapter used with `useSyncExternalStore`, so the
playback state machine stays free of React.

## Considered options

- **React 19.3.1.** `.tsx` is type checked natively by `tsc` 7 and is fully
  linted and formatted by Biome. `@vitejs/plugin-react` 6.3.1 supports Vite 8;
  its other peers (`oxc-transform-react`, `@rolldown/plugin-babel`,
  `babel-plugin-react-compiler`) are optional. The largest ecosystem for the
  routing and testing libraries the lesson screens will want. Chosen.
- **Svelte 5.60.2** (MIT). It lost on TypeScript 7: its type checker
  `svelte-check` 4.7.9 declares the peer dependency
  `typescript ^5.0.0 || ^6.0.0`, so it does not install cleanly next to
  TypeScript 7.0.2. This is the same kind of conflict #4 hit with
  typescript-eslint (ADR 0007). Without `svelte-check`, `.svelte` files would
  not be type checked.
- **Vue 3.5.47** (MIT). It lost on unproven support. `vue-tsc` 3.4.0 accepts
  TypeScript 7 as a peer (`typescript >=5.0.0`), but it type checks `.vue`
  files through Volar (`@volar/typescript` 2.4.32 and `@vue/language-core`
  3.4.0) on top of the TypeScript language service API. That this works with
  TypeScript 7's native compiler is not proven, and Biome's support for `.vue`
  files is partial. It is not known to be broken.
- **Preact 11.3.0** (MIT). A smaller runtime and largely React-compatible. It
  lost for now because the lesson screens will want React's ecosystem. It is
  the fallback if bundle size matters.

## How React meets the stack

| Requirement | How it is met |
|---|---|
| TypeScript 7 | `.tsx` files are type checked by `tsc --noEmit` with the native compiler; no separate checker or peer conflict. |
| Vite 8 | `@vitejs/plugin-react` 6.3.1 declares the peer `vite ^8.0.0`. |
| Biome | Biome lints and formats `.tsx` fully. |
| Current and maintained | 19.3.1 is the latest release, from 2026-10-14; the Vite plugin was released three days before the decision. |
| Free and open source | MIT, with no paid service. |

## Consequences

- This ADR resolves the deferral in the Consequences of ADR 0006. ADR 0006
  itself stays Accepted and is not edited.
- React adds roughly 60 kB gzipped to the bundle. Preact is the fallback if
  that matters.
- New UI code is `.tsx`, and stays outside the Three.js view and the playback
  state machine.
- Tests of React components would need a DOM environment (jsdom or a browser).
  The controls in this change are covered by the Playwright e2e tests instead.
- A different UI framework needs a new ADR that supersedes this one.
