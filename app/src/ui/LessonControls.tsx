/**
 * The controls of the sample session at `#/session` (LESSON-9; "The page (T8)" of
 * `docs/changes/20-guided-session/test-design.md`): the caption line with the
 * active cue, Pause or Play, Back, Next and Exit, the voice's Mute and Voice
 * (decision 8 of `docs/changes/21-voice-cues/design.md`) and the camera
 * controls. They read the session and the voice through their snapshots and
 * call their methods; they hold no state of their own.
 */

import { useSyncExternalStore } from 'react';
import type { Session } from '../lessons/types';
import type { StickPlusJointName } from '../skeleton/types';
import type { Voice } from '../voice/types';
import { CameraControls, type CameraControlsProps } from './CameraControls';

export interface LessonControlsProps extends CameraControlsProps {
  readonly session: Session<StickPlusJointName>;
  /** `null` until the screen has made its voice. */
  readonly voice: Voice | null;
}

/** Nothing in a browser that cannot play audio; a choice only between two or more (VOICE-3.2, 4.1). */
function VoiceControls({ voice }: { readonly voice: Voice }) {
  const { muted, voices, voiceURI } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  if (voiceURI === null) {
    return null;
  }

  return (
    <>
      <button type="button" aria-pressed={muted} onClick={() => voice.setMuted(!muted)}>
        Mute
      </button>
      {voices.length > 1 && (
        <label className="voice">
          Voice
          <select value={voiceURI} onChange={(e) => voice.chooseVoice(e.target.value)}>
            {voices.map((choice) => (
              <option key={choice.voiceURI} value={choice.voiceURI}>
                {choice.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

export function LessonControls({ session, voice, ...camera }: LessonControlsProps) {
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
        {voice && <VoiceControls voice={voice} />}
        <CameraControls {...camera} />
      </div>
    </div>
  );
}
