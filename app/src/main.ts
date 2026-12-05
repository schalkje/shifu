import { createStickFigure, figureLabel } from './figure/model';
import { renderFigure } from './figure/render';

const figure = createStickFigure();
const canvas = document.createElement('canvas');
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', figureLabel(figure));
canvas.style.width = '100%';
canvas.style.height = '100%';
const app = document.getElementById('app');
if (!app) {
  throw new Error('Shifu: the #app element is missing from index.html.');
}
app.appendChild(canvas);
try {
  renderFigure(canvas, figure);
} catch (error) {
  // WebGL is unavailable or blocked: say so instead of leaving a blank page.
  console.error(error);
  canvas.remove();
  const message = document.createElement('p');
  message.textContent =
    'Shifu needs WebGL to draw the figure, and this browser could not start it.';
  app.appendChild(message);
}
