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
import type { StickFigure } from './model';

export const BACKGROUND_COLOR = 0xf5f5f0;
export const FIGURE_COLOR = 0x1a1a1a;

const FIGURE_HEIGHT = 2; // world units shown vertically (figure spans about 0 to 1.85)
const CENTER_Y = 0.9;

export function renderFigure(canvas: HTMLCanvasElement, figure: StickFigure): void {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(new Color(BACKGROUND_COLOR));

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
        circle.push(new Vector3(c.x + Math.cos(a) * part.radius, c.y + Math.sin(a) * part.radius, c.z));
      }
      scene.add(new Line(new BufferGeometry().setFromPoints(circle), material));
    } else {
      scene.add(new Line(new BufferGeometry().setFromPoints(points), material));
    }
  }

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.set(0, CENTER_Y, 5);
  camera.lookAt(0, CENTER_Y, 0);

  const draw = () => {
    const width = Math.max(canvas.clientWidth, 1);
    const height = Math.max(canvas.clientHeight, 1);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height, false);
    const halfH = FIGURE_HEIGHT / 2;
    const halfW = halfH * (width / height);
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  draw();
  window.addEventListener('resize', draw);
}
