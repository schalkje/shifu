/**
 * The panel behind "More" on the lesson page (LESSON-9.3; decision 7 of
 * `docs/changes/59-lesson-screen/design.md`): the choice of voice and the camera
 * controls. It lies over the canvas, from its lower edge, or on a phone held
 * sideways over the progress bar, while the caption moves to the canvas.
 * Closed, it stays mounted but is inert and hidden, as the Movement screen's
 * drawer (`MoreDrawer.tsx`).
 */

import { useSyncExternalStore } from 'react';
import type { Voice } from '../voice/types';
import { CameraControls, type CameraControlsProps } from './CameraControls';

export const LESSON_PANEL_ID = 'lesson-more';

export interface LessonPanelProps extends CameraControlsProps {
  readonly open: boolean;
  /** `null` until the screen has made its voice. */
  readonly voice: Voice | null;
}

/** Nothing in a browser that cannot play audio; a choice only between two or more (VOICE-3.2, 4.1). */
function VoiceChoice({ voice }: { readonly voice: Voice }) {
  const { voices, voiceURI } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  if (voiceURI === null || voices.length < 2) {
    return null;
  }

  return (
    <label>
      Voice
      <select value={voiceURI} onChange={(e) => voice.chooseVoice(e.target.value)}>
        {voices.map((choice) => (
          <option key={choice.voiceURI} value={choice.voiceURI}>
            {choice.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LessonPanel({ open, voice, ...camera }: LessonPanelProps) {
  return (
    <section
      id={LESSON_PANEL_ID}
      className="more-panel"
      aria-label="More controls"
      data-open={open}
      inert={!open}
    >
      {voice && <VoiceChoice voice={voice} />}
      <CameraControls {...camera} />
    </section>
  );
}
