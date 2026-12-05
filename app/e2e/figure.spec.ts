import { expect, test } from '@playwright/test';
import { BACKGROUND_COLOR } from '../src/figure/colors';

const LABEL = 'Stick figure: head, torso, left arm, right arm, left leg, right leg';

test('stick figure canvas is visible and not blank', async ({ page }) => {
  await page.goto('/');

  const canvas = page.getByRole('img', { name: LABEL });
  await expect(canvas).toBeVisible();

  // Wait for the first frame to be drawn, then count pixels.
  await expect
    .poll(async () => {
      const counts = await canvas.evaluate(
        (el, background) => {
          const source = el as HTMLCanvasElement;
          const copy = document.createElement('canvas');
          copy.width = source.width;
          copy.height = source.height;
          const ctx = copy.getContext('2d');
          if (!ctx) throw new Error('No 2D context');
          ctx.drawImage(source, 0, 0);
          const { data } = ctx.getImageData(0, 0, copy.width, copy.height);
          // Anti-aliased line pixels blend into the background, so a figure
          // pixel is any pixel clearly darker than the background.
          const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const bg = luminance((background >> 16) & 0xff, (background >> 8) & 0xff, background & 0xff);
          let backgroundPixels = 0;
          let figurePixels = 0;
          for (let i = 0; i < data.length; i += 4) {
            const l = luminance(data[i], data[i + 1], data[i + 2]);
            if (Math.abs(l - bg) <= 8) backgroundPixels++;
            else if (l < bg / 2) figurePixels++;
          }
          return { background: backgroundPixels, figure: figurePixels };
        },
        BACKGROUND_COLOR,
      );
      return counts.background > 1000 && counts.figure > 50;
    })
    .toBe(true);
});
