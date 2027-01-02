/**
 * The page `#/hands`: the figure with each hand shape, from three sides (decision 8 of
 * `docs/changes/98-hand-shapes/design.md`; FIGURE-22). It exists on the development
 * server only, for the end-to-end tests and for looking at a shape that no movement
 * uses yet.
 */

import { type CSSProperties, useLayoutEffect, useState } from 'react';
import { CAMERA_PRESETS, type CameraPreset, type View } from '../render/types';
import { handOfShape } from '../skeleton/hands';
import {
  type EulerDeg,
  HAND_SHAPES,
  type HandShape,
  type Pose,
  type StickPlusJointName,
} from '../skeleton/types';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';

const ARMS = ['raised', 'hanging'] as const;
type Arms = (typeof ARMS)[number];

const CAMERA_VIEWS = Object.keys(CAMERA_PRESETS) as CameraPreset[];

/**
 * How far the wrist of a raised arm bends with each shape, in degrees: the fingers up
 * for the settled palm, about as in the movements, and down for the relaxed palm and the
 * hook.
 */
const WRIST_BEND: Readonly<Record<HandShape, number>> = {
  relaxed: -15,
  settled: 45,
  fist: 0,
  hook: -35,
};

/** The right arm's angles for the left arm's. */
const mirrored = ({ x, y, z }: EulerDeg): EulerDeg => ({ x, y: -y, z: -z });

/**
 * A standing figure with both hands in `shape`. Raised, the arms reach forward with the
 * palms down, or facing each other for a fist; hanging, the palms face the thighs.
 */
function poseOf(shape: HandShape, arms: Arms): Pose<StickPlusJointName> {
  const raised = arms === 'raised';
  const turn = shape === 'fist' ? 0 : -40;
  const shoulder: EulerDeg = raised ? { x: -72, y: turn, z: 6 } : { x: 0, y: 0, z: 8 };
  const elbow: EulerDeg = raised ? { x: -14, y: turn, z: 0 } : { x: -8, y: 0, z: 0 };
  const wrist: EulerDeg = { x: 0, y: 0, z: raised ? WRIST_BEND[shape] : 0 };
  const hand = handOfShape(shape);
  return {
    root: { x: 0, y: 0, z: 0 },
    rotations: {
      leftShoulder: shoulder,
      rightShoulder: mirrored(shoulder),
      leftElbow: elbow,
      rightElbow: mirrored(elbow),
      leftWrist: wrist,
      rightWrist: mirrored(wrist),
    },
    hands: { left: hand, right: hand },
  };
}

/** What the page draws: a still pose, and `show`, which changes it. */
function createStillSource(first: Pose<StickPlusJointName>) {
  let pose = first;
  let shownIn: View | null = null;
  const source: FigureSource = {
    movementName: 'hand shapes',
    step: () => pose,
    start(view) {
      shownIn = view;
      return () => {
        shownIn = null;
      };
    },
  };
  const show = (next: Pose<StickPlusJointName>): void => {
    pose = next;
    shownIn?.requestFrame();
  };
  return { source, show };
}

// Here and not in `screens.css`, which a build includes.
const CONTROLS_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: 'var(--space-2) var(--space-6)',
  padding: 'var(--space-2)',
};
const CHOICE_STYLE: CSSProperties = {
  display: 'flex',
  gap: 'var(--space-2)',
  margin: 0,
  padding: 0,
  border: 0,
};

interface ChoiceProps<T extends string> {
  /** What the buttons choose, for a screen reader. */
  readonly label: string;
  readonly options: readonly T[];
  readonly chosen: T;
  readonly onChoose: (option: T) => void;
}

/** A button for each option, the chosen one pressed. */
function Choice<T extends string>({ label, options, chosen, onChoose }: ChoiceProps<T>) {
  return (
    <fieldset aria-label={label} style={CHOICE_STYLE}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === chosen}
          onClick={() => onChoose(option)}
        >
          {option}
        </button>
      ))}
    </fieldset>
  );
}

export function HandsScreen() {
  const [shape, setShape] = useState<HandShape>('relaxed');
  const [arms, setArms] = useState<Arms>('raised');
  const [cameraView, setCameraView] = useState<CameraPreset>('front');
  const [{ source, show }] = useState(() => createStillSource(poseOf(shape, arms)));
  const figure = useFigure(source);

  useLayoutEffect(() => show(poseOf(shape, arms)), [show, shape, arms]);

  const chooseView = (next: CameraPreset) => {
    setCameraView(next);
    // By way of the follow-me view, so that the side is mirrored after the rear too.
    figure.camera.onFollowMe();
    figure.camera.onPreset(next);
  };

  return (
    <main className="movement-screen" tabIndex={-1}>
      <FigureStage title="Hands" figure={figure} />
      {!figure.failed && (
        <div style={CONTROLS_STYLE}>
          <Choice label="Shape" options={HAND_SHAPES} chosen={shape} onChoose={setShape} />
          <Choice label="Arms" options={ARMS} chosen={arms} onChoose={setArms} />
          <Choice label="View" options={CAMERA_VIEWS} chosen={cameraView} onChoose={chooseView} />
        </div>
      )}
    </main>
  );
}
