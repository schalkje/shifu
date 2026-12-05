import { describe, it, expect } from 'vitest';
import { createStickFigure, figureLabel, PART_NAMES } from './model';

function jointByName(figure: ReturnType<typeof createStickFigure>, name: string) {
  const joint = figure.joints.find((j) => j.name === name);
  if (!joint) throw new Error(`missing joint: ${name}`);
  return joint;
}

describe('stick figure model', () => {
  it('has exactly the parts head, torso, left arm, right arm, left leg and right leg', () => {
    const figure = createStickFigure();
    expect(figure.parts.map((p) => p.name)).toEqual([
      'head',
      'torso',
      'left arm',
      'right arm',
      'left leg',
      'right leg',
    ]);
    expect([...PART_NAMES]).toEqual(figure.parts.map((p) => p.name));
  });

  it('joins every bone between two joints that exist', () => {
    const figure = createStickFigure();
    const jointNames = new Set(figure.joints.map((j) => j.name));
    for (const part of figure.parts) {
      for (const joint of part.joints) {
        expect(jointNames.has(joint), `${part.name} references ${joint}`).toBe(true);
      }
      // A part is either a circle around one joint or at least one bone.
      if (part.radius !== undefined) {
        expect(part.joints, `${part.name} is a circle around one joint`).toHaveLength(1);
      } else {
        expect(part.joints.length, `${part.name} has at least one bone`).toBeGreaterThanOrEqual(2);
      }
      // Consecutive joints are joined by a bone; each bone has two ends.
      for (let i = 0; i + 1 < part.joints.length; i++) {
        expect(part.joints[i]).not.toBe(part.joints[i + 1]);
      }
    }
  });

  it('places the head above the torso and the feet below the hips', () => {
    const figure = createStickFigure();
    const head = jointByName(figure, 'head');
    const hips = jointByName(figure, 'hips');
    const leftFoot = jointByName(figure, 'left foot');
    const rightFoot = jointByName(figure, 'right foot');
    expect(head.y).toBeGreaterThan(jointByName(figure, 'neck').y);
    expect(head.y).toBeGreaterThan(hips.y);
    expect(leftFoot.y).toBeLessThan(hips.y);
    expect(rightFoot.y).toBeLessThan(hips.y);
  });

  it('labels the figure with exactly the part names', () => {
    expect(figureLabel(createStickFigure())).toBe(
      'Stick figure: head, torso, left arm, right arm, left leg, right leg',
    );
  });

  it('keeps every joint in the z = 0 plane', () => {
    for (const joint of createStickFigure().joints) {
      expect(joint.z, joint.name).toBe(0);
    }
  });
});
