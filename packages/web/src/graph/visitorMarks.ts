/**
 * Visitors in the galaxy (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3). Two moving things, no text:
 *  - a small ship waiting beside the star that drew them, bobbing on the side opposite her trace mark;
 *  - while they book in, small ships circling the Waystation with a blinking beacon.
 * The ship's shape carries the meaning; its faction's colour only tints it. Under reduced motion both hold still.
 */
import * as THREE from "three";
import { bodyRadius } from "./soumayaHelpers.js";
import { traceMarkSize } from "./traceMarks.js";

export interface VisitorMarkInput {
  nodeId: number;
  color: string;
}

function shipTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    // A small arrowhead hull with a lit wing line: reads as a ship at 20 px, without colour.
    g.fillStyle = "rgba(255,255,255,0.18)";
    g.beginPath();
    g.arc(32, 32, 26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(32, 10);
    g.lineTo(48, 50);
    g.lineTo(32, 42);
    g.lineTo(16, 50);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.arc(32, 54, 4, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface VisitorMarks {
  group: THREE.Group;
  update: (
    waiting: readonly { node: any; color: string }[],
    booking: readonly string[],
    station: THREE.Vector3 | null,
    camera: THREE.PerspectiveCamera,
    viewH: number,
    t: number,
    still: boolean,
  ) => void;
  dispose: () => void;
}

export function makeVisitorMarks(): VisitorMarks {
  const group = new THREE.Group();
  const map = shipTexture();
  const pool: THREE.Sprite[] = [];
  const mats = new Map<string, THREE.SpriteMaterial>();
  const mat = (color: string) => {
    let m = mats.get(color);
    if (!m) {
      m = new THREE.SpriteMaterial({ map, color: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35), transparent: true, depthWrite: false, fog: false });
      mats.set(color, m);
    }
    return m;
  };
  const sprite = (i: number) => {
    while (pool.length <= i) {
      const s = new THREE.Sprite(mat("#ffffff"));
      s.raycast = () => {}; // the star under it takes the tap
      pool.push(s);
      group.add(s);
    }
    return pool[i]!;
  };
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  return {
    group,
    update: (waiting, booking, station, camera, viewH, t, still) => {
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      let i = 0;
      for (const { node: n, color } of waiting) {
        if (n?.x == null || n.__threeObj?.visible === false) continue;
        const s = sprite(i++);
        s.material = mat(color);
        s.visible = true;
        const r = bodyRadius(n);
        s.position.set(n.x, n.y, n.z ?? 0);
        const size = traceMarkSize(r, camera.position.distanceTo(s.position), camera.fov, viewH) * 0.9;
        s.scale.set(size, size, 1);
        const bob = still ? 0 : Math.sin(t * 1.6 + n.id) * size * 0.12;
        s.position.addScaledVector(right, -(r + size * 0.6)).addScaledVector(up, bob);
        (s.material as THREE.SpriteMaterial).rotation = still ? 0 : Math.sin(t * 0.8 + n.id) * 0.12;
      }
      if (station) {
        booking.forEach((color, k) => {
          const s = sprite(i++);
          s.material = mat(color);
          s.visible = true;
          const size = traceMarkSize(40, camera.position.distanceTo(station), camera.fov, viewH) * 0.8;
          const a = (still ? 0 : t * 0.25) + (k * Math.PI * 2) / Math.max(1, booking.length);
          const ring = Math.max(520, size * 4);
          s.position.set(station.x + Math.cos(a) * ring, station.y + Math.sin(a * 2) * ring * 0.08, station.z + Math.sin(a) * ring);
          // The beacon: the ship blinks while it waits to be cleared.
          const blink = still ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(t * 3 + k));
          s.scale.set(size * blink, size * blink, 1);
          (s.material as THREE.SpriteMaterial).rotation = still ? 0 : -a;
        });
      }
      for (; i < pool.length; i++) pool[i]!.visible = false;
    },
    dispose: () => {
      map.dispose();
      for (const m of mats.values()) m.dispose();
    },
  };
}
