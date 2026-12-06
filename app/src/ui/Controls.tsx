/**
 * The controls around the canvas (decisions 11 and 12 of
 * `docs/changes/5-stick-plus-figure/design.md`): Play/Pause, Restart, Speed,
 * Timeline and the time readout, Rotation, and the Front, Side and Rear
 * buttons. They read playback through a store and call playback and view
 * methods; they hold no state of their own.
 */

import { useSyncExternalStore } from 'react';
import {
  PLAYBACK_SPEEDS,
  type Playback,
  type PlaybackSnapshot,
  type PlaybackSpeed,
} from '../animation/types';
import type { CameraPreset } from '../render/types';
import type { Store } from './playback-store';

export interface ControlsProps {
  readonly playback: Playback;
  readonly playbackStore: Store<PlaybackSnapshot>;
  /** The camera azimuth in degrees, from the view. */
  readonly azimuthStore: Store<number>;
  readonly onRotate: (azimuthDeg: number) => void;
  readonly onPreset: (name: CameraPreset) => void;
}

export function Controls(props: ControlsProps) {
  const { playback, playbackStore, azimuthStore, onRotate, onPreset } = props;
  const snapshot = useSyncExternalStore(playbackStore.subscribe, playbackStore.getSnapshot);
  const azimuth = useSyncExternalStore(azimuthStore.subscribe, azimuthStore.getSnapshot);

  return (
    <div className="controls">
      <button type="button" onClick={() => (snapshot.playing ? playback.pause() : playback.play())}>
        {snapshot.playing ? 'Pause' : 'Play'}
      </button>
      <button type="button" onClick={() => playback.restart()}>
        Restart
      </button>
      <label>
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
      <label className="grow">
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
      <output data-time={snapshot.time.toFixed(2)}>
        {`${snapshot.time.toFixed(1)} / ${snapshot.duration.toFixed(1)} s`}
      </output>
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
    </div>
  );
}
