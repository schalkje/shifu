/**
 * The lesson page, such as `#/lesson/1` (LESSON-9; decisions 7 and 8 of
 * `docs/changes/22-lesson-1/design.md`): plays its lesson from the start. What
 * it plays counts as practice, and reaching its end completes the lesson with
 * its number (PROGRESS-1 and 2). A voice speaks its cues while the screen is
 * open (decision 8 of `docs/changes/21-voice-cues/design.md`).
 */

import { useLayoutEffect, useState } from 'react';
import { createSession } from '../lessons/session';
import type { Lesson, Session } from '../lessons/types';
import { recorder } from '../progress/app-progress';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import type { Voice, VoiceSession } from '../voice/types';
import { createBrowserVoice } from '../voice/voice';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';
import { LessonControls } from './LessonControls';

export interface SessionScreenProps {
  readonly lesson: Lesson<StickPlusJointName>;
  /** The lesson's place in the path, under which its completion is recorded. */
  readonly number: number;
}

function createSessionPlayer({ lesson, number }: SessionScreenProps) {
  const session = createSession(lesson, STICK_PLUS_SKELETON);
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
          recorder.completed(number);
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

/**
 * One voice for as long as the screen is open. Made and disposed by the same
 * effect, so that leaving stops the speech and an effect run twice, as under
 * StrictMode, leaves only one voice following the session.
 *
 * A reload or a closed tab runs no cleanup, and a browser may then finish the
 * sentence. So the session pauses when the page is put away; if the browser
 * brings the page back, it is paused where the user left it.
 */
function useVoice(session: VoiceSession & Pick<Session, 'pause'>): Voice | null {
  const [voice, setVoice] = useState<Voice | null>(null);
  // Before the first paint, so that the canvas is not resized after it is seen.
  useLayoutEffect(() => {
    const opened = createBrowserVoice(session);
    setVoice(opened);
    const pause = () => session.pause();
    window.addEventListener('pagehide', pause);
    return () => {
      window.removeEventListener('pagehide', pause);
      opened.dispose();
    };
  }, [session]);
  return voice;
}

export function SessionScreen({ lesson, number }: SessionScreenProps) {
  const [{ session, source }] = useState(() => createSessionPlayer({ lesson, number }));
  const figure = useFigure(source);
  const voice = useVoice(session);

  return (
    <main className="session-screen" tabIndex={-1}>
      <FigureStage title={lesson.title} figure={figure} />
      {!figure.failed && <LessonControls session={session} voice={voice} {...figure.camera} />}
    </main>
  );
}
