import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PLUME_LIFE_S, PLUME_MAX_LEN, PLUME_POOL, PLUME_STEP, TRAIL_TINTS, createEngineFlame, createEnginePlume, plumeLife, plumePuffs, puffOpacity, trailTint } from "./enginePlume.js";

describe("plumePuffs", () => {
  it("drops nothing on the first sighting and for a parked exhaust", () => {
    expect(plumePuffs(null, [0, 0, 0]).points).toEqual([]);
    expect(plumePuffs([0, 0, 0], [0.5, 0, 0]).points).toEqual([]);
  });
  it("spaces puffs evenly along the segment so a fast streak is continuous", () => {
    const r = plumePuffs([0, 0, 0], [PLUME_STEP * 5.5, 0, 0]);
    expect(r.points).toHaveLength(5);
    r.points.forEach((p, i) => expect(p[0]).toBeCloseTo(PLUME_STEP * (i + 1), 5));
    expect(r.last[0]).toBeCloseTo(PLUME_STEP * 5, 5);
  });
  it("restarts the trail across a teleport instead of streaking across the void", () => {
    const r = plumePuffs([0, 0, 0], [PLUME_STEP * 100, 0, 0]);
    expect(r.points).toEqual([]);
    expect(r.last).toEqual([PLUME_STEP * 100, 0, 0]);
  });
  it("never exceeds the pool in one frame", () => {
    expect(plumePuffs([0, 0, 0], [PLUME_STEP * 23, 0, 0], PLUME_STEP, 5).points).toHaveLength(5);
    expect(PLUME_POOL).toBeGreaterThan(0);
  });
});

describe("trail tints", () => {
  it("knows her four trails and falls back to blue", () => {
    expect(trailTint("gold").getHex()).toBe(TRAIL_TINTS.gold);
    expect(trailTint("nope").getHex()).toBe(TRAIL_TINTS.blue);
    expect(trailTint(undefined).getHex()).toBe(TRAIL_TINTS.blue);
  });
});

describe("EnginePlume", () => {
  it("puffs appear behind a moving exhaust, fade, and clear when it stops", () => {
    const plume = createEnginePlume("neon");
    const live = () => plume.group.children.filter((c) => c.visible).length;
    plume.update(16, new THREE.Vector3(0, 0, 0));
    for (let i = 1; i <= 10; i++) plume.update(16, new THREE.Vector3(i * 4, 0, 0));
    expect(live()).toBeGreaterThan(5);
    for (let i = 0; i < 60; i++) plume.update(16, null); // ~1 s with the ship hidden/parked
    expect(live()).toBe(0);
    plume.dispose();
  });
  it("recolours every puff when the trail changes", () => {
    const plume = createEnginePlume("blue");
    plume.setTrail("purple");
    const mat = (plume.group.children[0] as THREE.Sprite).material as THREE.SpriteMaterial;
    expect(mat.color.getHex()).toBe(TRAIL_TINTS.purple);
    plume.dispose();
  });
});

describe("EngineFlame", () => {
  it("lengthens and brightens with thrust", () => {
    const flame = createEngineFlame("gold");
    const tip = () => flame.group.children[flame.group.children.length - 1] as THREE.Sprite;
    flame.setThrust(0);
    const idleZ = tip().position.z;
    const idleOp = (tip().material as THREE.SpriteMaterial).opacity;
    flame.setThrust(1);
    expect(tip().position.z).toBeGreaterThan(idleZ);
    expect((tip().material as THREE.SpriteMaterial).opacity).toBeGreaterThan(idleOp);
    flame.dispose();
  });
});

describe("trail length and brightness are capped (render audit R6)", () => {
  it("a fast ship's trail stops at PLUME_MAX_LEN; a slow one keeps its full life", () => {
    expect(plumeLife(20)).toBe(PLUME_LIFE_S);
    for (const v of [300, 900, 1500, 1750, 3000, 8000]) expect(plumeLife(v) * v).toBeLessThanOrEqual(PLUME_MAX_LEN + 1e-6);
    expect(plumeLife(0)).toBe(PLUME_LIFE_S);
  });

  it("overlapping puffs sum to about the same glow whatever their size (no white beam)", () => {
    // Box sum (opacity × how many overlap) is the same for every size the puffs grow through; the soft glow texture
    // makes the real peak about half of it (the measured test below).
    const sums = [12, 14, 20, 28].map((size) => puffOpacity(1, size) * (size / PLUME_STEP));
    for (const v of sums) expect(v).toBeCloseTo(sums[0]!, 6);
    expect(puffOpacity(0, 10)).toBe(0);
  });

  it("measured: at burn speed the live trail is short and its summed glow stays well under white", () => {
    const pl = createEnginePlume("blue");
    const pos = new THREE.Vector3();
    for (let f = 0; f < 120; f++) {
      pos.x += 1200 / 60;
      pl.update(1000 / 60, pos.clone());
    }
    const live = pl.group.children.filter((c) => c.visible) as THREE.Sprite[];
    const tail = Math.min(...live.map((s) => s.position.x));
    expect(pos.x - tail).toBeLessThanOrEqual(PLUME_MAX_LEN);
    let peak = 0;
    for (let x = tail; x <= pos.x; x += 0.5) {
      let sum = 0;
      for (const s of live) {
        const h = s.scale.x / 2;
        const d = Math.abs(s.position.x - x);
        if (d < h) sum += (s.material as THREE.SpriteMaterial).opacity * (1 - d / h);
      }
      peak = Math.max(peak, sum);
    }
    expect(peak).toBeLessThan(0.7);
    pl.dispose();
  });

  it("an eased burn that speeds up never stretches the trail past PLUME_MAX_LEN", () => {
    // A 5,000-unit, 6.5 s eased burn (smoothstep): puffs dropped while slow got the full life and, before the distance cap,
    // stayed ~130 units behind as she sped up.
    const pl = createEnginePlume("blue");
    const pos = new THREE.Vector3();
    const T = 6.5, D = 5000, dt = 1 / 60;
    let worst = 0;
    for (let t = dt; t <= T; t += dt) {
      const u = t / T;
      pos.x = D * u * u * (3 - 2 * u);
      pl.update(dt * 1000, pos.clone());
      for (const c of pl.group.children as THREE.Sprite[]) {
        if (c.visible && (c.material as THREE.SpriteMaterial).opacity > 0) worst = Math.max(worst, pos.x - c.position.x);
      }
    }
    expect(worst).toBeLessThanOrEqual(PLUME_MAX_LEN);
    pl.dispose();
  });

  it("a slow ship keeps the full trail life (speed is measured per frame, not per puff)", () => {
    const pl = createEnginePlume("blue");
    const pos = new THREE.Vector3();
    for (let f = 0; f < 60; f++) {
      pos.x += 40 / 60;
      pl.update(1000 / 60, pos.clone());
    }
    const live = pl.group.children.filter((c) => c.visible) as THREE.Sprite[];
    const tail = Math.min(...live.map((s) => s.position.x));
    // 40 u/s × 0.55 s ≈ 22 units of trail; the per-puff estimate made it ~10 (measured).
    expect(pos.x - tail).toBeGreaterThan(18);
    pl.dispose();
  });
});
