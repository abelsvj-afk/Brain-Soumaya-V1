/**
 * While her scout is out, her Scout, Defender and Escort tow the ship she left.
 * Visual only (docs/specs/scout-tow-2026-12-28.md): her own update still picks
 * jobs and moves her; this slows it into heaves, puts the craft out ahead and
 * draws the beams. Call `before` ahead of the ship update and `after` behind it.
 */
import * as THREE from "three";

export interface TowParts {
  ship: THREE.Object3D;
  /** Scout, Defender, Escort. The first one does the errands. */
  haulers: THREE.Object3D[];
  coldEngines: (cold: boolean) => void;
}

const COLORS = ["#4dffb8", "#ff965a", "#96c8ff"];
/** Where each pulls from: side and height off her nose line, and how far ahead. */
const FAN = [
  { side: 0, up: 3.5, ahead: 28 },
  { side: -13, up: -1.5, ahead: 22 },
  { side: 13, up: -1.5, ahead: 22 },
];
const NOSE = 7;
const HAULER_SCALE = 1.6;
const BEADS = 4;
const ERRAND_SECONDS = 4.5;

function glowTexture(): THREE.Texture | null {
  const c = typeof document === "undefined" ? null : document.createElement("canvas");
  const g = c?.getContext("2d");
  if (!c || !g) return null;
  c.width = c.height = 64;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function makeTowRig() {
  const group = new THREE.Group();
  group.name = "tow-rig";
  group.visible = false;
  const tex = glowTexture();
  const additive = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprite = (color: string, size: number) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    s.scale.set(size, size, 1);
    group.add(s);
    return s;
  };
  // A unit-long tube along +Z, stretched from her nose to each craft.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const lines = COLORS.map((color) => {
    const core = new THREE.Mesh(tube, additive("#e8fdff", 0.85));
    const halo = new THREE.Mesh(tube, additive(color, 0.28));
    group.add(core, halo);
    return { core, halo, flame: sprite(color, 4), beads: Array.from({ length: BEADS }, () => sprite("#e8fdff", 1.6)) };
  });
  const flash = sprite("#fff2b0", 1);
  const streak = Array.from({ length: 10 }, () => sprite("#ffe9a8", 3));
  flash.visible = false;
  streak.forEach((s) => (s.visible = false));

  let towing = false;
  let time = 0;
  let blend = 0; // 0 → 1 as they take up the load
  let homing = 0; // seconds left of the homecoming
  let errandT = 0;
  const errandAt = new THREE.Vector3();
  // Her position last frame, so the craft travel with her instead of chasing.
  const lastShip = new THREE.Vector3();
  const moved = new THREE.Vector3();
  const rest: number[] = [];
  const sway = new THREE.Quaternion();
  let swayed = false;
  const fwd = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const nose = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const tail = new THREE.Vector3();
  const euler = new THREE.Euler();

  const pulse = (i: number, calm: boolean) => (calm ? 0.4 : Math.max(0, Math.sin(time * 3.1 - i * 1.3)) ** 3);

  /** Undo last frame's sway and return the time step her ship should get. */
  function before(parts: TowParts | null, dt: number, calm: boolean): number {
    if (swayed && parts) parts.ship.quaternion.multiply(sway.invert());
    swayed = false;
    if (!towing) return dt;
    // Dead weight: she only gets along when they heave.
    return dt * (calm ? 0.6 : 0.35 + 0.75 * pulse(0, false));
  }

  function setTowing(parts: TowParts, on: boolean, calm: boolean): void {
    if (on === towing) return;
    towing = on;
    parts.coldEngines(on);
    if (on) {
      blend = 0;
      homing = 0;
      lastShip.copy(parts.ship.position);
      parts.haulers.forEach((h, i) => {
        rest[i] = h.scale.x;
        h.scale.setScalar(HAULER_SCALE);
      });
    } else {
      parts.haulers.forEach((h, i) => h.scale.setScalar(rest[i] ?? 1));
      homing = calm ? 0 : 1.6;
    }
  }

  /** Something for the Scout to nip out and do. */
  function errand(at: { x: number; y: number; z: number }): void {
    if (!towing) return;
    errandAt.set(at.x, at.y, at.z);
    errandT = ERRAND_SECONDS;
  }

  function after(parts: TowParts | null, dt: number, on: boolean, calm: boolean): void {
    time += dt;
    if (!parts || !parts.ship.visible) {
      group.visible = false;
      return;
    }
    setTowing(parts, on, calm);
    group.visible = towing || homing > 0;
    if (!group.visible) return;
    const { ship, haulers } = parts;
    fwd.set(0, 0, 1).applyQuaternion(ship.quaternion);
    side.set(1, 0, 0).applyQuaternion(ship.quaternion);
    up.set(0, 1, 0).applyQuaternion(ship.quaternion);
    errandT = Math.max(0, errandT - dt);
    blend = Math.min(1, blend + dt * 0.6);
    nose.copy(ship.position).addScaledVector(fwd, (NOSE * ship.scale.x) / 1.5);
    moved.copy(ship.position).sub(lastShip);
    lastShip.copy(ship.position);

    lines.forEach((line, i) => {
      const craft = haulers[i];
      const off = i === 0 && errandT > 0;
      const on3 = towing && !!craft && !off;
      line.core.visible = line.halo.visible = on3;
      line.beads.forEach((b) => (b.visible = on3));
      line.flame.visible = towing && !!craft;
      if (!towing || !craft) return;
      const p = pulse(i, calm);
      craft.visible = true;
      if (off) {
        const a = calm ? i : time * 5;
        aim.copy(errandAt).add(tail.set(Math.cos(a) * 14, Math.sin(a * 2) * 7, Math.sin(a) * 14));
        craft.position.lerp(aim, Math.min(1, dt * 4));
        craft.lookAt(errandAt);
      } else {
        craft.position.add(moved);
        const f = FAN[i]!;
        aim
          .copy(ship.position)
          .addScaledVector(fwd, f.ahead + p * 5)
          .addScaledVector(side, f.side)
          .addScaledVector(up, f.up + (calm ? 0 : Math.sin(time * 17 + i) * 0.35 * (0.4 + p)));
        craft.position.lerp(aim, Math.min(1, dt * (1.5 + 5 * blend)));
        craft.lookAt(tail.copy(craft.position).add(fwd));
        // Banking into the pull, outward craft leaning away.
        if (!calm) craft.rotateZ((i === 1 ? 1 : i === 2 ? -1 : 0) * 0.35 + Math.sin(time * 2.2 + i * 2) * 0.18);
      }
      tail.set(0, 0, -1).applyQuaternion(craft.quaternion);
      line.flame.position.copy(craft.position).addScaledVector(tail, 5 + p * 3);
      const flame = 3 + p * 7;
      line.flame.scale.set(flame, flame, 1);
      if (!on3) return;
      const end = tail.multiplyScalar(3).add(craft.position);
      const length = nose.distanceTo(end);
      for (const [mesh, width] of [[line.core, 0.12], [line.halo, 0.45 + p * 0.45]] as const) {
        mesh.position.copy(nose);
        mesh.lookAt(end);
        mesh.scale.set(width, width, length);
      }
      line.beads.forEach((bead, n) => {
        // Power flows from the craft down to her.
        const u = 1 - (((calm ? 0 : time * 0.9) + n / BEADS + i * 0.1) % 1);
        bead.position.lerpVectors(nose, end, u);
      });
    });

    if (towing) {
      flash.visible = false;
      streak.forEach((s) => (s.visible = false));
      if (!calm) {
        sway.setFromEuler(euler.set(Math.sin(time * 1.3) * 0.05, Math.sin(time * 0.9) * 0.1, Math.sin(time * 2.3) * 0.12));
        ship.quaternion.multiply(sway);
        swayed = true;
      }
      return;
    }
    // Coming home: a light streaks in from far off, then a flash.
    homing = Math.max(0, homing - dt);
    const t = 1 - homing / 1.6;
    streak.forEach((s, i) => {
      s.visible = t < 0.65;
      const u = Math.max(0, Math.min(1, t / 0.65) - i * 0.04);
      s.position.copy(ship.position).add(aim.set(-160, 90, -120).multiplyScalar(1 - u));
    });
    flash.visible = t >= 0.65 && homing > 0;
    const size = 6 + (t - 0.65) * 90;
    flash.position.copy(ship.position);
    flash.scale.set(size, size, 1);
    flash.material.opacity = Math.max(0, 1 - (t - 0.65) / 0.35);
  }

  return { object: group, before, after, errand, isTowing: () => towing };
}

export type TowRig = ReturnType<typeof makeTowRig>;
