/**
 * The camera controls (decision 12 of
 * `docs/changes/5-stick-plus-figure/design.md`): Rotation and the Front, Side
 * and Rear buttons, used by the Lesson screen's drawer and the sample session
 * (decision 11 of `docs/changes/20-guided-session/design.md`). They render as
 * items of the surrounding layout, `.drawer` or `.controls`.
 */

import { useSyncExternalStore } from 'react';
import type { CameraPreset } from '../render/types';
import type { Store } from './playback-store';

export interface CameraControlsProps {
  /** The camera azimuth in degrees, from the view. */
  readonly azimuthStore: Store<number>;
  readonly onRotate: (azimuthDeg: number) => void;
  readonly onPreset: (name: CameraPreset) => void;
}

export function CameraControls({ azimuthStore, onRotate, onPreset }: CameraControlsProps) {
  const azimuth = useSyncExternalStore(azimuthStore.subscribe, azimuthStore.getSnapshot);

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
      <button type="button" onClick={() => onPreset('front')}>
        Front
      </button>
      <button type="button" onClick={() => onPreset('side')}>
        Side
      </button>
      <button type="button" onClick={() => onPreset('rear')}>
        Rear
      </button>
    </>
  );
}
