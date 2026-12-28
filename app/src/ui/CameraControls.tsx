/**
 * The camera controls (decision 12 of
 * `docs/changes/5-stick-plus-figure/design.md`): Rotation, the Follow me,
 * Front, Side and Rear buttons and the Mirror toggle (decisions 5 and 6 of
 * `docs/changes/18-follow-me-view/design.md`), used by the Movement screen's
 * drawer and the lesson page's panel (decision 7 of
 * `docs/changes/59-lesson-screen/design.md`). They render as items of the
 * surrounding layout, `.drawer` or `.more-panel`.
 */

import { useSyncExternalStore } from 'react';
import type { CameraPreset } from '../render/types';
import type { Store } from './playback-store';

export interface CameraControlsProps {
  /** The camera azimuth in degrees, from the view. */
  readonly azimuthStore: Store<number>;
  readonly onRotate: (azimuthDeg: number) => void;
  readonly onPreset: (name: CameraPreset) => void;
  /** Whether the figure is drawn mirrored. */
  readonly mirroredStore: Store<boolean>;
  readonly onMirror: (mirrored: boolean) => void;
  /** Back to the follow-me view: from the front, mirrored. */
  readonly onFollowMe: () => void;
}

export function CameraControls({
  azimuthStore,
  onRotate,
  onPreset,
  mirroredStore,
  onMirror,
  onFollowMe,
}: CameraControlsProps) {
  const azimuth = useSyncExternalStore(azimuthStore.subscribe, azimuthStore.getSnapshot);
  const mirrored = useSyncExternalStore(mirroredStore.subscribe, mirroredStore.getSnapshot);

  return (
    <>
      <label>
        Rotation
        <input
          type="range"
          min={0}
          max={359}
          step={1}
          value={Math.round(azimuth) % 360}
          onChange={(e) => onRotate(Number(e.target.value))}
        />
      </label>
      <button type="button" onClick={onFollowMe}>
        Follow me
      </button>
      <button type="button" onClick={() => onPreset('front')}>
        Front
      </button>
      <button type="button" onClick={() => onPreset('side')}>
        Side
      </button>
      <button type="button" onClick={() => onPreset('rear')}>
        Rear
      </button>
      <button type="button" aria-pressed={mirrored} onClick={() => onMirror(!mirrored)}>
        Mirror
      </button>
    </>
  );
}
