export type Joint = { name: string; x: number; y: number; z: number };

export type Part = {
  name: string;
  /** Joint names forming the part, in order; consecutive joints are joined by bones. */
  joints: string[];
  /** Set for a part drawn as a circle around its single joint. */
  radius?: number;
};

export type StickFigure = { joints: Joint[]; parts: Part[] };

export const PART_NAMES = [
  'head',
  'torso',
  'left arm',
  'right arm',
  'left leg',
  'right leg',
] as const;

/**
 * A standing figure, y up, all joints in the z = 0 plane. The arms start at
 * the neck and the legs at the hips, so every part joins the torso.
 */
export function createStickFigure(): StickFigure {
  const joints: Joint[] = [
    { name: 'head', x: 0, y: 1.7, z: 0 },
    { name: 'neck', x: 0, y: 1.55, z: 0 },
    { name: 'hips', x: 0, y: 0.9, z: 0 },
    { name: 'left elbow', x: -0.3, y: 1.15, z: 0 },
    { name: 'left hand', x: -0.4, y: 0.85, z: 0 },
    { name: 'right elbow', x: 0.3, y: 1.15, z: 0 },
    { name: 'right hand', x: 0.4, y: 0.85, z: 0 },
    { name: 'left knee', x: -0.15, y: 0.45, z: 0 },
    { name: 'left foot', x: -0.2, y: 0, z: 0 },
    { name: 'right knee', x: 0.15, y: 0.45, z: 0 },
    { name: 'right foot', x: 0.2, y: 0, z: 0 },
  ];
  const parts: Part[] = [
    { name: 'head', joints: ['head'], radius: 0.15 },
    { name: 'torso', joints: ['neck', 'hips'] },
    { name: 'left arm', joints: ['neck', 'left elbow', 'left hand'] },
    { name: 'right arm', joints: ['neck', 'right elbow', 'right hand'] },
    { name: 'left leg', joints: ['hips', 'left knee', 'left foot'] },
    { name: 'right leg', joints: ['hips', 'right knee', 'right foot'] },
  ];
  return { joints, parts };
}

/** The accessible label, built from the part names. */
export function figureLabel(figure: StickFigure): string {
  return `Stick figure: ${figure.parts.map((p) => p.name).join(', ')}`;
}
