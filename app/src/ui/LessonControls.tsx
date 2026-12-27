/**
 * The controls of the sample session at `#/session` (LESSON-9; "The page (T8)" of
 * `docs/changes/20-guided-session/test-design.md`): the caption line with the
 * active cue, Pause or Play, Back, Next and Exit, and the camera controls.
 * They read the session through its snapshot and call its methods; they hold
 * no state of their own.
 */

import { useSyncExternalStore } from 'react';
import type { Session } from '../lessons/types';
import type { StickPlusJointName } from '../skeleton/types';
import { CameraControls, type CameraControlsProps } from './CameraControls';

export interface LessonControlsProps extends CameraControlsProps {
  readonly session: Session<StickPlusJointName>;
}

export function LessonControls({ session, ...camera }: LessonControlsProps) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const playing = snapshot.state === 'playing';

  return (
    <div
      className="lesson"
      data-state={snapshot.state}
      data-segment={snapshot.segment}
      data-blending={snapshot.blending}
      data-time={snapshot.time.toFixed(2)}
    >
      {/* Always present, also when empty, so that a screen reader hears each new cue. */}
      <p className="caption" role="status">
        {snapshot.cue?.text}
      </p>
      <div className="controls">
        <button
          type="button"
          className="play"
          onClick={() => (playing ? session.pause() : session.play())}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={() => session.back()}>
          Back
        </button>
        <button type="button" onClick={() => session.next()}>
          Next
        </button>
        <button type="button" onClick={() => session.exit()}>
          Exit
        </button>
        <CameraControls {...camera} />
      </div>
    </div>
  );
}
