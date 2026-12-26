/**
 * The screen at `#/session` (LESSON-9; decision 2 of
 * `docs/changes/17-app-shell/design.md`): plays the sample lesson from the
 * start. Nothing links to it until #22 supplies the real lesson 1.
 */

import { useState } from 'react';
import { SAMPLE_LESSON } from '../lessons/sample-lesson';
import { createSession } from '../lessons/session';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';
import { LessonControls } from './LessonControls';

function createSessionPlayer() {
  const session = createSession(SAMPLE_LESSON, STICK_PLUS_SKELETON);
  const source: FigureSource = {
    step(dtMs) {
      session.advance(dtMs);
      return session.getPose();
    },
    start(view) {
      // The frames are the session's clock, so the loop runs while it plays.
      const stop = session.subscribe(() => {
        view.setAnimating(session.getSnapshot().state === 'playing');
        view.requestFrame();
      });
      session.play();
      return stop;
    },
  };
  return { session, source };
}

export function SessionScreen() {
  const [{ session, source }] = useState(createSessionPlayer);
  const figure = useFigure(source);

  return (
    <main className="session-screen" tabIndex={-1}>
      <FigureStage title={SAMPLE_LESSON.title} figure={figure} />
      {!figure.failed && <LessonControls session={session} {...figure.camera} />}
    </main>
  );
}
