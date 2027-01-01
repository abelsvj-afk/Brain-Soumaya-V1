import * as THREE from "three";
import { glowTexture } from "./shipHeat.js";
import { createFlameStrip } from "./flameStrip.js";
import type { V3 } from "./worldFlight.js";

/**
 * Her engine in every place (owner 2026-10-30: "the colour and flame that come off her ship in her brain should come off in the other worlds
 * and in the warp too"). At home the ship leaves a world-space plume of soft additive puffs tinted by the trail colour she wears
 * (soumaya.ts); the worlds and the warp only had a single glow. Two pieces here, shared by the world flight avatar, the garden walk,
 * the warp ship and the NPC ships:
 *  - a PLUME: world-space puffs dropped along the path the exhaust travels, fading where they were born (the trail left behind);
 *  - a FLAME: a short stretched glow attached to the tail that lengthens with thrust (the flame at the nozzle).
 */

/** The four trails she can wear — the same tints as the home galaxy's (soumaya.ts setTrailColor). */
export const TRAIL_TINTS: Readonly<Record<string, number>> = {
  blue: 0xb5dcff,
  neon: 0xff4099,
  gold: 0xffc733,
  purple: 0xb38cff,
};

export function trailTint(trail: string | undefined, out = new THREE.Color()): THREE.Color {
  return out.set(TRAIL_TINTS[trail ?? "blue"] ?? TRAIL_TINTS.blue!);
}

export const PLUME_POOL = 40;
export const PLUME_LIFE_S = 0.55;
export const PLUME_STEP = 3.2;

/**
 * Where to drop puffs for an exhaust that moved from `last` to `exhaust`: one every `step` along the segment (so a fast streak stays
 * continuous), at most `max` per frame, and none across a teleport (a jump bigger than 24 steps restarts the trail instead of streaking
 * across the void). Pure so it is unit-tested.
 */
export function plumePuffs(last: V3 | null, exhaust: V3, step = PLUME_STEP, max = PLUME_POOL): { points: V3[]; last: V3 } {
  if (!last) return { points: [], last: exhaust };
  const dx = exhaust[0] - last[0];
  const dy = exhaust[1] - last[1];
  const dz = exhaust[2] - last[2];
  const d = Math.hypot(dx, dy, dz);
  if (d > step * 24) return { points: [], last: exhaust };
  const points: V3[] = [];
  let cur: V3 = last;
  let remaining = d;
  while (remaining >= step && points.length < max) {
    const k = step / remaining;
    cur = [cur[0] + (exhaust[0] - cur[0]) * k, cur[1] + (exhaust[1] - cur[1]) * k, cur[2] + (exhaust[2] - cur[2]) * k];
    points.push(cur);
    remaining -= step;
  }
  return { points, last: cur };
}

/**
 * The trail's length and brightness are capped (render audit R6, docs/specs/rendering-by-distance-2026-12-30.md): puffs are
 * dropped every PLUME_STEP and each lived PLUME_LIFE_S whatever the speed, so at burn speed the trail ran hundreds of units and its
 * 2–4 overlapping additive puffs summed past white — a solid beam across the Siege's and the Unmade Hour's bright floors.
 *  - LENGTH: a puff lives only as long as it takes the ship to fly PLUME_MAX_LEN (× scale) at its current speed.
 *  - BRIGHTNESS: each puff's opacity is divided by how many puffs overlap at its size, so the summed glow stays about half (measured: 0.85 → ~0.55 at burn speed; length 128 → ≤ 70).
 */
export const PLUME_MAX_LEN = 70;
// Only a guard against a zero/negative life: any larger floor lets a very fast ship (Scale's 6.5 s burns between planets
// thousands of units apart reach ~1,750 u/s and more) stretch the trail past PLUME_MAX_LEN.
export const PLUME_MIN_LIFE_S = 1e-4;
export const PLUME_COVER = 0.75;

/** How long a puff dropped now should live, from the exhaust's speed (units/s). */
export function plumeLife(speed: number, scale = 1): number {
  if (!(speed > 0)) return PLUME_LIFE_S;
  return Math.min(PLUME_LIFE_S, Math.max(PLUME_MIN_LIFE_S, (PLUME_MAX_LEN * scale) / speed));
}

/** One puff's opacity at life fraction `k` (1 new, 0 gone) and on-screen size `size`, so overlapping puffs sum to ~PLUME_COVER. */
export function puffOpacity(k: number, size: number, step = PLUME_STEP): number {
  const overlap = Math.max(1, size / step);
  return Math.min(0.7, (PLUME_COVER / overlap) * 1.6) * Math.max(0, Math.min(1, k));
}

export interface EnginePlume {
  /** Add to the SCENE (not the ship): the puffs live in world space. */
  group: THREE.Group;
  /** Call every frame with the exhaust's world position, or null while the ship is hidden/parked-away. */
  update: (dtMs: number, exhaust: THREE.Vector3 | null) => void;
  setTrail: (trail: string) => void;
  dispose: () => void;
}

export function createEnginePlume(trail = "blue", opts: { scale?: number } = {}): EnginePlume {
  const scale = opts.scale ?? 1;
  const tex = glowTexture();
  const group = new THREE.Group();
  group.name = "engine-plume";
  group.frustumCulled = false;
  const tint = trailTint(trail);
  const puffs = Array.from({ length: PLUME_POOL }, () => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, color: tint.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }),
    );
    s.visible = false;
    s.raycast = () => {};
    group.add(s);
    return { sprite: s, life: 0, maxLife: PLUME_LIFE_S };
  });
  let last: V3 | null = null;
  let prevExhaust: V3 | null = null; // last frame's nozzle: speed comes from one frame, not from the last puff
  const step = PLUME_STEP * scale;
  return {
    group,
    update(dtMs, exhaust) {
      const dt = Math.max(0, dtMs) / 1000;
      if (exhaust) {
        const prev = prevExhaust;
        const r = plumePuffs(last, [exhaust.x, exhaust.y, exhaust.z], step);
        last = r.last;
        prevExhaust = [exhaust.x, exhaust.y, exhaust.z];
        const moved = prev ? Math.hypot(exhaust.x - prev[0], exhaust.y - prev[1], exhaust.z - prev[2]) : 0;
        const life = dt > 0 ? plumeLife(moved / dt, scale) : PLUME_LIFE_S;
        for (const p of r.points) {
          const free = puffs.find((q) => q.life <= 0) ?? puffs.reduce((a, b) => (a.life < b.life ? a : b));
          free.life = life;
          free.maxLife = life;
          free.sprite.position.set(p[0], p[1], p[2]);
          free.sprite.visible = true;
        }
      } else {
        last = null;
        prevExhaust = null; // hidden or away: the next sighting starts a fresh trail
      }
      // Length cap by DISTANCE as well: a puff's life is set from the speed when it was dropped, so one dropped early in an
      // eased burn would outlive the cap as she speeds up. Fade each puff out by how far behind the nozzle it now is.
      const maxLen = PLUME_MAX_LEN * scale;
      for (const p of puffs) {
        if (p.life <= 0) {
          if (p.sprite.visible) p.sprite.visible = false;
          continue;
        }
        p.life -= dt;
        if (exhaust) {
          const left = 1 - p.sprite.position.distanceTo(exhaust) / maxLen;
          if (left <= 0) p.life = 0;
          else p.life = Math.min(p.life, left * p.maxLife);
        }
        const k = Math.max(0, p.life / p.maxLife);
        const sc = (7 + (1 - k) * 7) * scale;
        (p.sprite.material as THREE.SpriteMaterial).opacity = puffOpacity(k, sc, step);
        p.sprite.scale.set(sc, sc, 1);
        if (p.life <= 0) p.sprite.visible = false;
      }
    },
    setTrail(t) {
      trailTint(t, tint);
      for (const p of puffs) (p.sprite.material as THREE.SpriteMaterial).color.copy(tint);
    },
    dispose() {
      for (const p of puffs) (p.sprite.material as THREE.SpriteMaterial).dispose();
      tex.dispose();
      group.removeFromParent();
    },
  };
}

export interface EngineFlame {
  /** Attach to the ship at its tail; the flame trails along +z (her nose points −z). */
  group: THREE.Group;
  /** 0..1 thrust: 0 is a bare glow, 1 a long bright flame. */
  setThrust: (level: number) => void;
  setTrail: (trail: string) => void;
  dispose: () => void;
}

const FLAME_SEGMENTS = 4;

/** Length of the painted flame out of the nozzle at thrust 0..1, before the ship's scale (her hull is about 12 long). */
export function flameStripLength(thrust: number): number {
  const t = Math.min(1, Math.max(0, thrust));
  return 4 + 14 * t;
}

export interface TwinFlame extends EngineFlame {
  /** Distance of each flame from the centre line (0 = one flame's place, both on top of each other). */
  setHalf: (half: number) => void;
}

/** One flame per engine (her hull has two), driven as one. `scale` sizes each flame. */
export function createTwinFlame(trail = "blue", opts: { scale?: number; half?: number } = {}): TwinFlame {
  const flames = [createEngineFlame(trail, opts), createEngineFlame(trail, opts)];
  const group = new THREE.Group();
  group.name = "engine-flames";
  for (const f of flames) group.add(f.group);
  const setHalf = (half: number) => flames.forEach((f, i) => (f.group.position.x = i === 0 ? -half : half));
  setHalf(opts.half ?? 0);
  return {
    group,
    setHalf,
    setThrust: (level) => flames.forEach((f) => f.setThrust(level)),
    setTrail: (t) => flames.forEach((f) => f.setTrail(t)),
    dispose() {
      flames.forEach((f) => f.dispose());
      group.removeFromParent();
    },
  };
}

export function createEngineFlame(trail = "blue", opts: { scale?: number } = {}): EngineFlame {
  const scale = opts.scale ?? 1;
  const tex = glowTexture();
  const group = new THREE.Group();
  group.name = "engine-flame";
  const tint = trailTint(trail);
  // The painted flame (render audit A3) lies along the axis; the glow sprites below stay as its hot nozzle and as the
  // whole flame seen end-on or before the sheet has loaded. Added first so the last child is still the tip glow.
  let level = 0;
  // How side-on the camera sees the flame (1 = side-on). Seen from behind, down the axis, the painted strip fades out,
  // so the glows must carry the flame at full strength there; side-on they drop back to a faint hot core.
  let side = 1;
  const strip = createFlameStrip(
    tint,
    () => apply(level),
    (v) => {
      if (Math.abs(v - side) < 0.02) return;
      side = v;
      apply(level);
    },
  );
  group.add(strip.mesh);
  const segs = Array.from({ length: FLAME_SEGMENTS }, () => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, color: tint.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }),
    );
    s.raycast = () => {};
    group.add(s);
    return s;
  });
  const apply = (to: number) => {
    level = to;
    const t = Math.min(1, Math.max(0, to));
    // With the painted flame showing, the glows past the nozzle would read as beads along it: keep them faint.
    const painted = strip.mesh.visible;
    segs.forEach((s, i) => {
      const f = i / (FLAME_SEGMENTS - 1); // 0 at the nozzle, 1 at the tip
      s.position.set(0, 0, (1 + i * 2.6 * (0.4 + t)) * scale);
      const size = (6 - f * 3.2) * (0.5 + 0.9 * t) * scale;
      s.scale.set(size, size, 1);
      (s.material as THREE.SpriteMaterial).opacity = (0.9 - f * 0.55) * Math.min(1, 0.25 + t) * (painted && i > 0 ? 1 - 0.7 * side : 1);
    });
    strip.set(flameStripLength(t) * scale, (3 + 3 * t) * scale, 0.3 + 0.7 * t);
  };
  apply(0);
  return {
    group,
    setThrust: apply,
    setTrail(t) {
      trailTint(t, tint);
      for (const s of segs) (s.material as THREE.SpriteMaterial).color.copy(tint);
      strip.setTint(tint);
    },
    dispose() {
      for (const s of segs) (s.material as THREE.SpriteMaterial).dispose();
      strip.dispose();
      tex.dispose();
      group.removeFromParent();
    },
  };
}
