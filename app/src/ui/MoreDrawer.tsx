/**
 * The drawer of the Movement screen (decision 8 of
 * `docs/changes/17-app-shell/design.md`; SHELL-5): Speed, Timeline, the time
 * readout and the camera controls. It lies over the canvas without blocking it.
 * Closed, it stays mounted but is inert and hidden.
 */

import { useSyncExternalStore } from 'react';
import {
  PLAYBACK_SPEEDS,
  type Playback,
  type PlaybackSnapshot,
  type PlaybackSpeed,
} from '../animation/types';
import { CameraControls, type CameraControlsProps } from './CameraControls';
import type { Store } from './playback-store';

export const DRAWER_ID = 'more-drawer';

export interface MoreDrawerProps extends CameraControlsProps {
  readonly open: boolean;
  readonly playback: Playback;
  readonly playbackStore: Store<PlaybackSnapshot>;
}

export function MoreDrawer({ open, playback, playbackStore, ...camera }: MoreDrawerProps) {
  const snapshot = useSyncExternalStore(playbackStore.subscribe, playbackStore.getSnapshot);

  return (
    <section
      id={DRAWER_ID}
      className="drawer"
      aria-label="More controls"
      data-open={open}
      inert={!open}
    >
      <label className="speed">
        Speed
        <select
          value={String(snapshot.speed)}
          onChange={(e) => playback.setSpeed(Number(e.target.value) as PlaybackSpeed)}
        >
          {PLAYBACK_SPEEDS.map((s) => (
            <option key={s} value={String(s)}>
              {`${s}x`}
            </option>
          ))}
        </select>
      </label>
      <output data-time={snapshot.time.toFixed(2)}>
        {`${snapshot.time.toFixed(1)} / ${snapshot.duration.toFixed(1)} s`}
      </output>
      <label>
        Timeline
        <input
          type="range"
          min={0}
          max={snapshot.duration}
          step={0.01}
          value={snapshot.time}
          onChange={(e) => playback.seek(Number(e.target.value))}
        />
      </label>
      <CameraControls {...camera} />
    </section>
  );
}
