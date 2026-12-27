/**
 * The app's screens and their addresses (decisions 1 and 2 of
 * `docs/changes/17-app-shell/design.md`; SHELL-1). The routes are in the URL's
 * hash, so any static host can serve them; an unknown one goes to Home.
 */

import { useLayoutEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { HomeScreen } from './HomeScreen';
import { LessonScreen } from './LessonScreen';
import { SessionScreen } from './SessionScreen';

export function App() {
  return (
    <HashRouter>
      <Screens />
    </HashRouter>
  );
}

function Screens() {
  useFocusOnNavigation();
  return (
    <Routes>
      <Route path="/" element={<HomeScreen />} />
      <Route path="/lesson/1" element={<LessonScreen />} />
      {/* The sample session, without a link from Home, until #22 supplies the real lesson 1. */}
      <Route path="/session" element={<SessionScreen />} />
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
