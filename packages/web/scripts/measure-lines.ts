// Measurement for docs/specs/calm-lines-2026-12-29.md (run: cd packages/web && npx tsx scripts/measure-lines.ts): how many link lines are on screen, by view and screen shape,
// under today's rules vs. the proposed "calm lines" rules. Real orbit system + real LOD constants.
import * as THREE from "three";
import { makeOrbitSystem } from "../src/graph/orbits.js";
import { LINK_LOD_MIN, LINK_LOD_ZOOM, LINK_LOD_CUTOFF } from "../src/graph/graph3dHelpers.js";
import { deriveMass } from "@brain/shared";

let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

function galaxy(n: number, perNode: number) {
  const clusters = Math.max(4, Math.round(n / 40));
  const nodes = Array.from({ length: n }, (_, i) => ({ id: i + 1, cluster: Math.floor(rnd() * clusters), importance: rnd() ** 1.6, emotionalWeight: rnd() * 0.6, tended: rnd() < 0.1 }));
  const links: any[] = []; const seen = new Set<string>();
  for (const a of nodes) for (let k = 0; k < perNode; k++) {
    const same = rnd() < 0.8;
    const pool = same ? nodes.filter((b) => b.cluster === a.cluster) : nodes;
    const b = pool[Math.floor(rnd() * pool.length)]!;
    if (b.id === a.id) continue;
    const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
    if (seen.has(key)) continue; seen.add(key);
    links.push({ source: a.id, target: b.id, weight: 0.3 + rnd() * 0.6 });
  }
  const deg = new Map<number, number>();
  for (const l of links) for (const e of [l.source, l.target]) deg.set(e, (deg.get(e) ?? 0) + 1);
  for (const x of nodes as any[]) { x.degree = deg.get(x.id) ?? 0; x.mass = deriveMass({ importance: x.importance, degree: x.degree, emotionalWeight: x.emotionalWeight }); x.val = 1 + x.mass * 8; }
  return { nodes: nodes as any[], links };
}

const activity = (l: any, by: Map<number, any>) => (by.get(l.source).tended || by.get(l.target).tended ? 0.8 : 0);

function measure(label: string, g: ReturnType<typeof galaxy>) {
  const orb = makeOrbitSystem();
  orb.rebuild(g.nodes, g.links);
  for (let i = 0; i < 30; i++) orb.update(1 / 60, g.nodes);
  const by = new Map(g.nodes.map((x) => [x.id, x]));
  const P = (id: number) => { const x = by.get(id); return new THREE.Vector3(x.x, x.y, x.z ?? 0); };
  const radius = orb.getRadius();
  // Topmost-degree node = a hub; a mid-degree node = an ordinary planet.
  const sorted = [...g.nodes].sort((a, b) => b.degree - a.degree);
  const hub = sorted[0]; const planet = sorted[Math.floor(sorted.length / 2)];
  // Top-3 strongest per node (proposal 3).
  const top3 = new Set<any>();
  const perNode = new Map<number, any[]>();
  for (const l of g.links) for (const e of [l.source, l.target]) (perNode.get(e) ?? perNode.set(e, []).get(e)!).push(l);
  for (const [, ls] of perNode) ls.sort((a, b) => b.weight + activity(b, by) - (a.weight + activity(a, by))).slice(0, 3).forEach((l) => top3.add(l));

  const views = [
    { name: "whole galaxy", target: new THREE.Vector3(), dist: radius * 2.2 },
    { name: "a hub, mid zoom (600)", target: P(hub.id), dist: 600 },
    { name: "tap a planet (115)", target: P(planet.id), dist: 115 },
    { name: "on her ship (26)", target: P(planet.id).add(new THREE.Vector3(40, 10, 0)), dist: 26 },
  ];
  console.log(`\n## ${label}: ${g.nodes.length} bodies, ${g.links.length} lines, galaxy radius ${Math.round(radius)}`);
  for (const screen of [{ name: "phone 412x915", aspect: 412 / 915 }, { name: "laptop 1440x900", aspect: 1440 / 900 }]) {
    for (const v of views) {
      const cam = new THREE.PerspectiveCamera(50, screen.aspect, 1, 1e6);
      cam.position.copy(v.target).add(new THREE.Vector3(0, v.dist * 0.35, v.dist).normalize().multiplyScalar(v.dist));
      cam.lookAt(v.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const dist = v.dist;
      const zoomedIn = dist < LINK_LOD_ZOOM; const close = dist < 800;
      let thick = 0; const H = screen.aspect > 1 ? 900 : 915;
      let todayOn = 0, nearCam = 0, attentionFull = 0, calmFull = 0, calmFaint = 0, ink = 0;
      const R = Math.max(60, dist * 0.6); // attention radius around the look-target
      for (const l of g.links) {
        const a = P(l.source), b = P(l.target);
        // On screen if any of 9 sample points is in the frustum.
        let onScreen = false; let minCam = Infinity;
        const s = new THREE.Vector3(); let prev: THREE.Vector2 | null = null; let len = 0;
        for (let t = 0; t <= 1.0001; t += 0.125) {
          s.lerpVectors(a, b, t);
          if (fr.containsPoint(s)) onScreen = true;
          minCam = Math.min(minCam, s.distanceTo(cam.position));
          const p = s.clone().project(cam); const q = new THREE.Vector2(p.x, p.y);
          if (prev && p.z < 1 && Math.abs(p.x) < 3 && Math.abs(p.y) < 3) len += q.distanceTo(prev);
          prev = q;
        }
        if (!onScreen) continue;
        const strength = l.weight + activity(l, by);
        const today = g.links.length <= LINK_LOD_MIN || zoomedIn || strength >= LINK_LOD_CUTOFF ? (activity(l, by) > 0.4 || close) : false;
        if (!today) continue;
        todayOn++; ink += Math.min(len, 4);
        const w = 0.7 + l.weight * 0.9 + activity(l, by) ** 2 * 5;
        if ((w * H) / (2 * Math.max(minCam, 1) * Math.tan((25 * Math.PI) / 180)) > 6) thick++;
        if (minCam < Math.max(20, dist * 0.5)) nearCam++;
        const nearTarget = Math.min(a.distanceTo(v.target), b.distanceTo(v.target)) < R;
        if (nearTarget) attentionFull++;
        // Calm = attention ∧ (top-3 of an end) ∧ not cutting across the lens; everything else faint.
        if (nearTarget && top3.has(l) && minCam >= Math.max(20, dist * 0.5)) calmFull++; else calmFaint++;
      }
      console.log(`${screen.name.padEnd(16)} ${v.name.padEnd(24)} today: ${String(todayOn).padStart(5)} drawn on screen (ink ${ink.toFixed(0).padStart(4)} screen-widths, ${String(nearCam).padStart(4)} cut near the lens, ${String(thick).padStart(4)} thicker than 6 px) | calm: ${String(calmFull).padStart(4)} full, ${String(calmFaint).padStart(5)} faint`);
    }
  }
}

measure("medium brain", galaxy(300, 3));
measure("big brain", galaxy(1000, 3));
measure("very big brain", galaxy(3000, 3));
