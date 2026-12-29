/**
 * The app's screens and their addresses (decisions 1 and 2 of
 * `docs/changes/17-app-shell/design.md`; SHELL-1). The routes are in the URL's
 * hash, so any static host can serve them; an unknown one goes to Home.
 *
 * `#/session`, the sample lesson, exists only in development, for the
 * end-to-end tests of the session and the voice (decision 9 of
 * `docs/changes/22-lesson-1/design.md`); a build leaves it out.
 */

import { useLayoutEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { LESSON_1 } from '../lessons/lesson-1';
import { LESSON_2 } from '../lessons/lesson-2';
import { SAMPLE_LESSON } from '../lessons/sample-lesson';
import { PART_MANE } from '../movements/part-mane';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { HomeScreen } from './HomeScreen';
import { MovementScreen } from './MovementScreen';
import { SessionScreen } from './SessionScreen';

export function App() {
  return (
    // Without `useTransitions={false}` a screen change is a React transition, which
    // a playing figure, rendering at every frame, holds back for up to seconds.
    <HashRouter useTransitions={false}>
      <Screens />
    </HashRouter>
  );
}

function Screens() {
  useFocusOnNavigation();
  return (
    <Routes>
      <Route path="/" element={<HomeScreen />} />
      {/* A key each, so that a move between two starts the other one afresh. */}
      <Route
        path="/lesson/1"
        element={<SessionScreen key="lesson-1" lesson={LESSON_1} number={1} />}
      />
      <Route
        path="/lesson/2"
        element={<SessionScreen key="lesson-2" lesson={LESSON_2} number={2} />}
      />
      <Route
        path="/movement/1"
        element={<MovementScreen key="movement-1" movement={WUJI_QISHI} />}
      />
      <Route
        path="/movement/2"
        element={<MovementScreen key="movement-2" movement={PART_MANE} />}
      />
      {import.meta.env.DEV && (
        <Route
          path="/session"
          element={<SessionScreen key="sample" lesson={SAMPLE_LESSON} number={1} />}
        />
      )}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/**
 * Moves focus to the new screen's `main` after a move inside the app, so that
 * Tab reaches its first control. The first page load leaves focus alone. It is a
 * layout effect, so the screen never shows before it has focus: a Tab pressed
 * in between would be undone.
 */
function useFocusOnNavigation(): void {
  const { pathname } = useLocation();
  const focused = useRef(pathname);
  useLayoutEffect(() => {
    if (focused.current === pathname) return;
    focused.current = pathname;
    document.querySelector('main')?.focus();
  }, [pathname]);
}
