/**
 * The lesson page, such as `#/lesson/1` (LESSON-9; decisions 7 and 8 of
 * `docs/changes/22-lesson-1/design.md`): plays its lesson from the start. What
 * it plays counts as practice, and reaching its end completes the lesson with
 * its number (PROGRESS-1 and 2). A Flow, such as `#/flow`, plays here too and
 * completes none (decision 10 of `docs/changes/94-learn-and-flow/design.md`).
 * A voice speaks its cues while the screen is
 * open (decision 8 of `docs/changes/21-voice-cues/design.md`), by playing
 * recordings (`docs/changes/58-recorded-voice/design.md`).
 *
 * It also turns the camera towards the angle the lesson asks for, until the user
 * moves the camera (LESSON-11; `camera-turn.ts`).
 */

import { useLayoutEffect, useState } from 'react';
import { createSession } from '../lessons/session';
import type { Lesson, Session } from '../lessons/types';
import { recorder } from '../progress/app-progress';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { spokenTexts } from '../voice/recorded';
import type { Voice, VoiceSession } from '../voice/types';
import { createBrowserVoice } from '../voice/voice';
import type { CameraControlsProps } from './CameraControls';
import { type CameraTurn, createCameraTurn } from './camera-turn';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';
import { LessonControls } from './LessonControls';

export interface SessionScreenProps {
  readonly lesson: Lesson<StickPlusJointName>;
  /**
   * The lesson's place in the path, under which its completion is recorded;
   * `null` for a Flow, which completes nothing.
   */
  readonly number: number | null;
}

function createSessionPlayer({ lesson, number }: SessionScreenProps) {
  const session = createSession(lesson, STICK_PLUS_SKELETON);
  const turn = createCameraTurn();
  const source: FigureSource = {
    movementName: lesson.movement.name,
    step(dtMs, view) {
      // Before the clock advances, so that the last frame counts too.
      if (session.getSnapshot().state === 'playing') {
        recorder.played(dtMs);
      }
      session.advance(dtMs);
      const azimuth = turn.step({
        dtMs,
        asked: session.getTurn(),
        azimuth: view.getAzimuth(),
        // Asked anew on each frame: in WebKit a list that is kept is a frame late.
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        playing: session.getSnapshot().state === 'playing',
      });
      if (azimuth !== null) {
        view.setAzimuth(azimuth);
      }
      return session.getPose();
    },
    start(view) {
      // The frames are the session's clock, so the loop runs while it plays.
      const stop = session.subscribe(() => {
        const { state } = session.getSnapshot();
        const playing = state === 'playing';
        if (state === 'ready') {
          // Exit: to the front at once, as the figure goes to its start pose.
          const azimuth = turn.exit(view.getAzimuth());
          if (azimuth !== null) {
            view.setAzimuth(azimuth);
          }
        }
        view.setAnimating(playing);
        view.requestFrame();
        if (!playing) {
          recorder.flush();
        }
      });
      const stopEvents = session.onEvent((event) => {
        // Skipped segments do not matter: the user reached the end.
        if (event.type === 'completed' && number !== null) {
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
  return { session, source, turn };
}

/**
 * The camera controls with the turning: a view the user chooses ends it, Follow
 * me starts it again. They say so themselves, as Front at the front moves
 * nothing. Mirror does not change the camera's angle.
 */
function withTurning(camera: CameraControlsProps, turn: CameraTurn): CameraControlsProps {
  return {
    ...camera,
    onRotate(deg) {
      turn.stop();
      camera.onRotate(deg);
    },
    onPreset(name) {
      turn.stop();
      camera.onPreset(name);
    },
    onFollowMe() {
      camera.onFollowMe();
      turn.follow();
    },
  };
}

/**
 * One voice for as long as the screen is open. Made and disposed by the same
 * effect, so that leaving stops the speech and an effect run twice, as under
 * StrictMode, leaves only one voice following the session.
 *
 * A reload or a closed tab runs no cleanup, and a locked phone or another app in
 * front stops the frames but not the sound: the sentence would go on while the
 * figure stands still. So the session pauses when the page is hidden or closed.
 * Nothing resumes it: back on the page, it is paused where the user left it
 * (VOICE-2.3; decision 6 of `docs/changes/58-recorded-voice/design.md`).
 */
function useVoice(
  session: VoiceSession & Pick<Session, 'pause'>,
  lesson: Lesson<StickPlusJointName>,
): Voice | null {
  const [voice, setVoice] = useState<Voice | null>(null);
  // Before the first paint, so that the canvas is not resized after it is seen.
  useLayoutEffect(() => {
    const opened = createBrowserVoice(session, spokenTexts(lesson));
    setVoice(opened);
    const pause = () => session.pause();
    const pauseWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        pause();
      }
    };
    window.addEventListener('pagehide', pause);
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => {
      window.removeEventListener('pagehide', pause);
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      opened.dispose();
    };
  }, [session, lesson]);
  return voice;
}

export function SessionScreen({ lesson, number }: SessionScreenProps) {
  const [{ session, source, turn }] = useState(() => createSessionPlayer({ lesson, number }));
  const figure = useFigure(source);
  const voice = useVoice(session, lesson);

  return (
    <main className="session-screen" tabIndex={-1}>
      <FigureStage title={lesson.title} figure={figure} />
      {!figure.failed && (
        <LessonControls
          session={session}
          voice={voice}
          onLayout={figure.onLayout}
          {...withTurning(figure.camera, turn)}
        />
      )}
    </main>
  );
}
