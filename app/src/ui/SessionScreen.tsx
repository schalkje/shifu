/**
 * The screen at `#/session` (LESSON-9; decision 2 of
 * `docs/changes/17-app-shell/design.md`): plays the sample lesson from the
 * start. Nothing links to it until #22 supplies the real lesson 1. What it
 * plays counts as practice, and reaching its end completes lesson 1, whose
 * movement it practises (PROGRESS-1 and 2).
 */

import { useState } from 'react';
import { SAMPLE_LESSON } from '../lessons/sample-lesson';
import { createSession } from '../lessons/session';
import { recorder } from '../progress/app-progress';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';
import { LessonControls } from './LessonControls';

function createSessionPlayer() {
  const session = createSession(SAMPLE_LESSON, STICK_PLUS_SKELETON);
  const source: FigureSource = {
    step(dtMs) {
      // Before the clock advances, so that the last frame counts too.
      if (session.getSnapshot().state === 'playing') {
        recorder.played(dtMs);
      }
      session.advance(dtMs);
      return session.getPose();
    },
    start(view) {
      // The frames are the session's clock, so the loop runs while it plays.
      const stop = session.subscribe(() => {
        const playing = session.getSnapshot().state === 'playing';
        view.setAnimating(playing);
        view.requestFrame();
        if (!playing) {
          recorder.flush();
        }
      });
      const stopEvents = session.onEvent((event) => {
        // Skipped segments do not matter: the user reached the end.
        if (event.type === 'completed') {
          recorder.completed(1);
        }
      });
      session.play();
      return () => {
        stop();
        stopEvents();
        // Leaving the screen loses no played time.
        recorder.flush();
      };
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
