/**
 * Visitors in the galaxy (docs/specs/station-berth-visitor-ships-2027-01-01.md): real ships, no text.
 *  - one waiting beside the star that drew them, nose toward it, bobbing on the side opposite her trace mark;
 *  - while they book in, ships holding a slow ring round the parked Waystation.
 * Each person keeps the same hull; their faction's colour tints it (the sheet and the Observatory say it in words).
 * Under reduced motion everything holds still. Nothing is drawn while a hull loads.
 */
import * as THREE from "three";
import { createEngineFlame, type EngineFlame } from "./enginePlume.js";
import { bodyRadius } from "./soumayaHelpers.js";
import { loadStationAsset } from "./stationAssets.js";

export interface WaitingVisitor {
  node: any;
  color: string;
  who: string;
}
export interface BookingVisitor {
  color: string;
  who: string;
}

/** Quaternius hulls, CC0 (public/CREDITS.md). */
export const VISITOR_HULLS = [
  "bob", "challenger", "dispatcher", "executioner", "imperial", "insurgent", "omen", "pancake", "spitfire", "striker", "zenith",
].map((n) => `/quaternius-${n}.glb`);

/** The same person always flies the same hull. */
export function hullFor(who: string): string {
  let h = 0;
  for (const c of who) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return VISITOR_HULLS[h % VISITOR_HULLS.length]!;
}

/** World units covered by one screen pixel at this distance. */
function perPixel(dist: number, fovDeg: number, viewH: number): number {
  return (2 * dist * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, viewH);
}

/** A waiting ship's length: smaller than its star, but never too small to find or so large it covers the name. */
export function waitingShipLength(radius: number, dist: number, fovDeg: number, viewH: number): number {
  const p = perPixel(dist, fovDeg, viewH);
  return Math.min(p * 44, Math.max(radius * 0.8, p * 18));
}

/** A booking ship's length beside the Station (`stationRadius` as drawn). */
export function bookingShipLength(stationRadius: number, dist: number, fovDeg: number, viewH: number): number {
  const p = perPixel(dist, fovDeg, viewH);
  return Math.min(p * 30, Math.max(stationRadius * 0.16, p * 14));
}

/** Hull length inside a ship's holder, before it is scaled to its size on screen (the flame is drawn for this). */
const HULL = 12;

export interface VisitorMarks {
  group: THREE.Group;
  update: (
    waiting: readonly WaitingVisitor[],
    booking: readonly BookingVisitor[],
    station: { position: THREE.Vector3; radius: number } | null,
    camera: THREE.PerspectiveCamera,
    viewH: number,
    t: number,
    still: boolean,
  ) => void;
  dispose: () => void;
}

interface Ship {
  holder: THREE.Group;
  flame: EngineFlame;
  materials: THREE.Material[];
}

export function makeVisitorMarks(load: (url: string) => Promise<THREE.Object3D | null> = loadStationAsset): VisitorMarks {
  const group = new THREE.Group();
  const hulls = new Map<string, Promise<THREE.Object3D | null>>();
  const ships = new Map<string, Ship>();
  let disposed = false;

  const hull = (url: string) => {
    let p = hulls.get(url);
    if (!p) hulls.set(url, (p = load(url)));
    return p;
  };

  const ship = (who: string, color: string): Ship => {
    const key = `${who}|${color}`;
    const found = ships.get(key);
    if (found) return found;
    const holder = new THREE.Group();
    holder.visible = false;
    const flame = createEngineFlame("blue", { scale: 0.45 });
    flame.setThrust(0.15);
    flame.group.position.set(0, 0, HULL / 2); // her nose points −z; the flame leaves the tail
    const s: Ship = { holder, flame, materials: [] };
    ships.set(key, s);
    group.add(holder);
    void hull(hullFor(who)).then((source) => {
      if (!source || disposed || ships.get(key) !== s) return;
      const model = source.clone(true);
      const tint = new THREE.Color(color);
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.raycast = () => {}; // the star under it takes the tap
        const own = (m: THREE.Material) => {
          const c = m.clone() as THREE.MeshStandardMaterial;
          c.color?.lerp(tint, 0.3);
          s.materials.push(c);
          return c;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
      });
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const wrap = new THREE.Group();
      wrap.scale.setScalar(HULL / Math.max(0.001, size.z));
      model.position.sub(box.getCenter(new THREE.Vector3()));
      wrap.add(model);
      holder.add(wrap, flame.group);
      holder.userData.ready = true;
    });
    return s;
  };

  const drop = (s: Ship) => {
    group.remove(s.holder);
    s.flame.dispose();
    for (const m of s.materials) m.dispose(); // geometry and textures belong to the shared hull
  };

  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const look = new THREE.Vector3();
  /** Nose along `heading`, deck turned partly to the viewer so the hull reads as a ship and not an edge. */
  const pose = (holder: THREE.Group, camera: THREE.Camera) => {
    toCamera.copy(camera.position).sub(holder.position).normalize();
    holder.up.copy(up).addScaledVector(toCamera, 0.8).normalize();
    // Object3D.lookAt turns +z to the target, and the nose is −z.
    holder.lookAt(look.copy(holder.position).sub(heading));
  };

  return {
    group,
    update: (waiting, booking, station, camera, viewH, t, still) => {
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      const seen = new Set<Ship>();
      for (const { node: n, color, who } of waiting) {
        if (n?.x == null || n.__threeObj?.visible === false) continue;
        const s = ship(who, color);
        seen.add(s);
        s.holder.visible = !!s.holder.userData.ready;
        const r = bodyRadius(n);
        s.holder.position.set(n.x, n.y, n.z ?? 0);
        const len = waitingShipLength(r, camera.position.distanceTo(s.holder.position), camera.fov, viewH);
        s.holder.scale.setScalar(len / HULL);
        const bob = still ? 0 : Math.sin(t * 1.6 + n.id) * len * 0.1;
        s.holder.position.addScaledVector(right, -(r + len * 0.9)).addScaledVector(up, bob);
        heading.copy(right);
        pose(s.holder, camera);
      }
      if (station) {
        booking.forEach(({ color, who }, k) => {
          const s = ship(who, color);
          seen.add(s);
          s.holder.visible = !!s.holder.userData.ready;
          const len = bookingShipLength(station.radius, camera.position.distanceTo(station.position), camera.fov, viewH);
          const a = (still ? 0 : t * 0.12) + (k * Math.PI * 2) / Math.max(1, booking.length);
          const ring = station.radius + len * 1.2;
          s.holder.scale.setScalar(len / HULL);
          s.holder.position.set(station.position.x + Math.cos(a) * ring, station.position.y, station.position.z + Math.sin(a) * ring);
          heading.set(-Math.sin(a), 0, Math.cos(a)); // along the ring
          pose(s.holder, camera);
        });
      }
      for (const [key, s] of ships) {
        if (seen.has(s)) continue;
        drop(s);
        ships.delete(key);
      }
    },
    dispose: () => {
      disposed = true;
      for (const s of ships.values()) drop(s);
      ships.clear();
    },
  };
}
