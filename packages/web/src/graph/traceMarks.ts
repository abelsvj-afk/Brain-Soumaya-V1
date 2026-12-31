/** The opal stroke resting beside a memory that carries a trace of her (docs/specs/traces-of-her-2026-12-30.md). */
import * as THREE from "three";
import { bodyRadius } from "./soumayaHelpers.js";

/** Never smaller than this on screen, so it can be found from the whole-galaxy view. */
const MIN_PX = 20;
/** Nor larger than this: up close the star is the subject, and its name must stay clear. */
const MAX_PX = 54;

/** World size of the mark: in proportion to its star, between a floor and a ceiling in pixels. */
export function traceMarkSize(radius: number, dist: number, fovDeg: number, viewH: number): number {
  const perPx = (2 * dist * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, viewH);
  return Math.min(perPx * MAX_PX, Math.max(radius * 1.5, perPx * MIN_PX));
}

function strokeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    g.lineCap = "round";
    // A soft body under a bright line: the shape reads without relying on its colour.
    for (const [w, a] of [[16, 0.12], [9, 0.3], [4, 1]] as const) {
      g.lineWidth = w;
      g.strokeStyle = `rgba(236,246,255,${a})`;
      g.beginPath();
      g.moveTo(16, 50);
      g.bezierCurveTo(24, 26, 42, 40, 48, 14);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface TraceMarks {
  group: THREE.Group;
  update: (nodes: readonly any[], camera: THREE.PerspectiveCamera, viewH: number) => void;
  dispose: () => void;
}

export function makeTraceMarks(): TraceMarks {
  const group = new THREE.Group();
  const map = strokeTexture();
  const mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false });
  const sprites: THREE.Sprite[] = [];
  const right = new THREE.Vector3();
  return {
    group,
    update: (nodes, camera, viewH) => {
      while (sprites.length < nodes.length) {
        const s = new THREE.Sprite(mat);
        s.raycast = () => {}; // the star under it takes the tap
        sprites.push(s);
        group.add(s);
      }
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      sprites.forEach((s, i) => {
        const n = nodes[i];
        s.visible = n?.x != null && n.__threeObj?.visible !== false;
        if (!s.visible) return;
        const r = bodyRadius(n);
        s.position.set(n.x, n.y, n.z ?? 0);
        const size = traceMarkSize(r, camera.position.distanceTo(s.position), camera.fov, viewH);
        s.scale.set(size, size, 1);
        s.position.addScaledVector(right, r + size * 0.55); // beside the star: its name sits above and below
      });
    },
    dispose: () => {
      map.dispose();
      mat.dispose();
    },
  };
}
