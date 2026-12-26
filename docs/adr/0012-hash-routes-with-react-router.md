# 0012. Screens at hash URLs, routed by react-router

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-26
- **Issue:** [#17](https://github.com/schalkje/shifu/issues/17)

## Context

The app gets screens with addresses of their own: a reload has to keep the
screen, the browser's back and forward buttons have to move between screens,
and an unknown address has to lead to Home
([SHELL-1](../specs/app-shell/spec.md#requirement-shell-1-screens)). The UI is
React ([ADR 0008](0008-ui-framework-react.md)).
[Change 17](../changes/17-app-shell/design.md) designs this.

## Decision

Route the screens with **react-router** and keep the route in the URL's hash
(`#/lesson/1`).

- **Version.** `react-router` 8.5.5, MIT. Its peers are `react` and
  `react-dom` 19.2.7 or later, and it depends on `cookie-es` and
  `@remix-run/route-pattern`. Checked on the npm registry on 2026-12-26.
- **What is used.** `HashRouter`, `Routes`, `Route`, `Navigate`, `Link` and
  `useLocation`; the routes are in [`App.tsx`](../../app/src/ui/App.tsx).
- **Why hash URLs.** Any static host can serve the app without rewrite rules,
  and reload and back work.

## Considered options

- **react-router with hash URLs.** Chosen.
- **History URLs** (`/lesson/1`). Cleaner addresses, but the host has to
  rewrite every route to the app's page, or a reload or a shared link fails.
  That ties the app to hosts that can do so. Rejected.
- **A small router of our own.** No dependency, but the app would write and
  test the route matching, the links and the redirect that replaces the
  history entry itself, and extend them as screens are added. Rejected.
- **No router,** with the current screen held in React state. No dependency,
  but the screens would have no addresses: a reload would lose the screen and
  the back button would leave the app. Rejected.

## Consequences

- Addresses contain `#`.
- The server never sees the route.
- Changing to history URLs later breaks shared links.
- A new screen is a new `Route` in `App.tsx`.
- An unknown route redirects to Home, replacing the history entry, so back
  does not return to it.
