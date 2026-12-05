import {
  BufferGeometry,
  Color,
  Line,
  LineBasicMaterial,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { BACKGROUND_COLOR, FIGURE_COLOR } from './colors';
import type { StickFigure } from './model';

// The world area that must stay visible: the figure spans about x -0.4 to 0.4
// and y 0 to 1.85, with a margin.
const VIEW_WIDTH = 1.2;
const VIEW_HEIGHT = 2;
const CENTER_Y = 0.9;

export function renderFigure(canvas: HTMLCanvasElement, figure: StickFigure): void {
  const scene = new Scene();
  const material = new LineBasicMaterial({ color: FIGURE_COLOR });
  const byName = new Map(figure.joints.map((j) => [j.name, new Vector3(j.x, j.y, j.z)]));

  for (const part of figure.parts) {
    const points = part.joints.map((n) => {
      const p = byName.get(n);
      if (!p) throw new Error(`Unknown joint: ${n}`);
      return p;
    });
    if (part.radius !== undefined) {
      const c = points[0];
      const circle: Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        circle.push(
          new Vector3(c.x + Math.cos(a) * part.radius, c.y + Math.sin(a) * part.radius, c.z),
        );
      }
      scene.add(new Line(new BufferGeometry().setFromPoints(circle), material));
    } else {
      scene.add(new Line(new BufferGeometry().setFromPoints(points), material));
    }
  }

  // Created only after the scene is built, so a model error leaks no WebGL context.
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(new Color(BACKGROUND_COLOR));

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.set(0, CENTER_Y, 5);
  camera.lookAt(0, CENTER_Y, 0);

  const draw = () => {
    const width = Math.max(canvas.clientWidth, 1);
    const height = Math.max(canvas.clientHeight, 1);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height, false);
    // Fit the whole view area on both axes, whatever the aspect ratio.
    const aspect = width / height;
    const halfH = Math.max(VIEW_HEIGHT, VIEW_WIDTH / aspect) / 2;
    const halfW = halfH * aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  draw();
  window.addEventListener('resize', draw);
  // A mobile browser can drop the WebGL context, for example in a background
  // tab; Three.js restores it but does not redraw.
  canvas.addEventListener('webglcontextrestored', draw);
}
