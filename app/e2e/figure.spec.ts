import { expect, test } from '@playwright/test';

// Source of truth: app/src/figure/render.ts (not imported, to keep Three.js out of the Node test process).
const BACKGROUND_COLOR = 0xf5f5f0;
const FIGURE_COLOR = 0x1a1a1a;

const LABEL = 'Stick figure: head, torso, left arm, right arm, left leg, right leg';

test('stick figure canvas is visible and not blank', async ({ page }) => {
  await page.goto('/');

  const canvas = page.getByRole('img', { name: LABEL });
  await expect(canvas).toBeVisible();

  // Wait for the first frame to be drawn, then count pixels.
  await expect
    .poll(async () => {
      const counts = await canvas.evaluate(
        (el, colors) => {
          const source = el as HTMLCanvasElement;
          const copy = document.createElement('canvas');
          copy.width = source.width;
          copy.height = source.height;
          const ctx = copy.getContext('2d');
          if (!ctx) throw new Error('No 2D context');
          ctx.drawImage(source, 0, 0);
          const { data } = ctx.getImageData(0, 0, copy.width, copy.height);
          const near = (i: number, c: number) =>
            Math.abs(data[i] - ((c >> 16) & 0xff)) <= 24 &&
            Math.abs(data[i + 1] - ((c >> 8) & 0xff)) <= 24 &&
            Math.abs(data[i + 2] - (c & 0xff)) <= 24;
          let background = 0;
          let figure = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (near(i, colors.background)) background++;
            else if (near(i, colors.figure)) figure++;
          }
          return { background, figure };
        },
        { background: BACKGROUND_COLOR, figure: FIGURE_COLOR },
      );
      return counts.background > 1000 && counts.figure > 50;
    })
    .toBe(true);
});
