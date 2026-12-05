import { createStickFigure, figureLabel } from './figure/model';
import { renderFigure } from './figure/render';

const figure = createStickFigure();
const canvas = document.createElement('canvas');
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', figureLabel(figure));
canvas.style.width = '100%';
canvas.style.height = '100%';
document.getElementById('app')!.appendChild(canvas);
renderFigure(canvas, figure);
