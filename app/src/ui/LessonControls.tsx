/**
 * The controls of the sample session at `#/session` (LESSON-9; "The page (T8)" of
 * `docs/changes/20-guided-session/test-design.md`, and "The screen (T4)" of
 * `docs/changes/59-lesson-screen/test-design.md`): the progress bar, the caption
 * line with the active cue, Pause or Play, Back, Next, Exit and Mute, and "More",
 * which opens the panel with the other controls. They read the session and the
 * voice through their snapshots and call their methods; their only own state is
 * whether the panel is open.
 */

import { useRef, useState, useSyncExternalStore } from 'react';
import type { Session } from '../lessons/types';
import type { StickPlusJointName } from '../skeleton/types';
import type { Voice } from '../voice/types';
import type { CameraControlsProps } from './CameraControls';
import { useCloseOnEscape } from './close-on-escape';
import { LESSON_PANEL_ID, LessonPanel } from './LessonPanel';
import { LessonProgressBar } from './LessonProgressBar';

export interface LessonControlsProps extends CameraControlsProps {
  readonly session: Session<StickPlusJointName>;
  /** `null` until the screen has made its voice. */
  readonly voice: Voice | null;
}

/** Nothing in a browser that cannot play audio (VOICE-4.1). */
function MuteButton({ voice }: { readonly voice: Voice }) {
  const { muted, voiceURI } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  if (voiceURI === null) {
    return null;
  }

  return (
    <button type="button" aria-pressed={muted} onClick={() => voice.setMuted(!muted)}>
      Mute
    </button>
  );
}

export function LessonControls({ session, voice, ...camera }: LessonControlsProps) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const playing = snapshot.state === 'playing';
  const [panelOpen, setPanelOpen] = useState(false);
  const moreRef = useRef<HTMLButtonElement>(null);
  useCloseOnEscape(panelOpen, setPanelOpen, moreRef);

  return (
    <div
      className="lesson"
      data-state={snapshot.state}
      data-segment={snapshot.segment}
      data-blending={snapshot.blending}
      data-time={snapshot.time.toFixed(2)}
    >
      <LessonProgressBar spans={session.spans} snapshot={snapshot} />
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
        {voice && <MuteButton voice={voice} />}
        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls={LESSON_PANEL_ID}
          onClick={() => setPanelOpen(!panelOpen)}
          ref={moreRef}
        >
          More
        </button>
      </div>
      <LessonPanel open={panelOpen} voice={voice} {...camera} />
    </div>
  );
}
