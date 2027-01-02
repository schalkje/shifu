/**
 * The app's screens and their addresses (decisions 1 and 2 of
 * `docs/changes/17-app-shell/design.md`; SHELL-1). The routes are in the URL's
 * hash, so any static host can serve them; an unknown one goes to Home.
 *
 * `#/flow` is the main Flow, through the lessons learned, and
 * `#/flow/<n>?times=<1 to 3>` the Flow of one lesson; where there is no such Flow,
 * they go to Home too (decision 9 of `docs/changes/94-learn-and-flow/design.md`).
 *
 * `#/session`, the sample lesson, exists only in development, for the
 * end-to-end tests of the session and the voice (decision 9 of
 * `docs/changes/22-lesson-1/design.md`); a build leaves it out. The same goes
 * for `#/hands`, which shows every hand shape (decision 8 of
 * `docs/changes/98-hand-shapes/design.md`).
 */

import { useLayoutEffect, useRef, useState } from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router';
import { lessonFlow, mainFlow } from '../lessons/flow';
import { LESSON_1 } from '../lessons/lesson-1';
import { LESSON_2 } from '../lessons/lesson-2';
import { PATH_LESSONS } from '../lessons/path';
import { SAMPLE_LESSON } from '../lessons/sample-lesson';
import type { Lesson } from '../lessons/types';
import { PART_MANE } from '../movements/part-mane';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { progressStore } from '../progress/app-progress';
import { learnedInARow } from '../progress/progress';
import type { StickPlusJointName } from '../skeleton/types';
import { HandsScreen } from './HandsScreen';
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

/** The main Flow through what the user has learned by now. */
function learnedFlow(): Lesson<StickPlusJointName> | null {
  return mainFlow(learnedInARow(progressStore.getSnapshot(), PATH_LESSONS.length));
}

/**
 * Plays the Flow that `make` gives when the screen opens, and goes to Home when
 * there is none. A Flow completes no lesson.
 */
function FlowScreen({ make }: { readonly make: () => Lesson<StickPlusJointName> | null }) {
  const [lesson] = useState(make);
  return lesson === null ? (
    <Navigate to="/" replace />
  ) : (
    <SessionScreen lesson={lesson} number={null} />
  );
}

/** The Flow of one lesson, as the address says. */
function LessonFlowScreen() {
  const { number = '' } = useParams();
  const [params] = useSearchParams();
  const times = params.get('times');
  // A key of both, so that a changed address starts the other Flow afresh.
  return <FlowScreen key={`${number}?${times}`} make={() => lessonFlow(number, times)} />;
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
      <Route path="/flow" element={<FlowScreen key="flow" make={learnedFlow} />} />
      <Route path="/flow/:number" element={<LessonFlowScreen />} />
      {import.meta.env.DEV && (
        <Route
          path="/session"
          element={<SessionScreen key="sample" lesson={SAMPLE_LESSON} number={1} />}
        />
      )}
      {import.meta.env.DEV && <Route path="/hands" element={<HandsScreen />} />}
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
