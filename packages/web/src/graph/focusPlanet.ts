import * as THREE from "three";
import type { GraphNode } from "@brain/shared";
import { createProceduralPlanet, type PlanetKind, type PlanetSpec, type ProceduralPlanet } from "./proceduralPlanet.js";

/**
 * A tapped memory, up close, in the worlds' planet look (render audit A1, free part;
 * docs/specs/rendering-by-distance-2026-12-30.md §8). From far away a galaxy body is a few
 * pixels and its cheap shader is right; framed at a fifth of the screen it read as a toy — a
 * white ball with stamped craters, or a plain dark giant. Only the ONE selected body gets the
 * shader planet, and only while the camera is close, so the galaxy's cost is unchanged.
 *
 * It keeps the memory's own colour (the kind's palette leans toward it) and its review cue (a
 * memory due for recall stays dimmer), so nothing the body said far away is lost up close.
 * Stars keep their own blackbody shader; asteroids keep their jagged shape.
 */

type Celestial = NonNullable<GraphNode["celestial"]>;

/** Which look a class gets, chosen by id so a memory always looks the same; null = keep its own. */
export function focusPlanetKind(cls: Celestial | undefined, id: number): { kind: PlanetKind; rings: boolean } | null {
  const k = Math.abs(id);
  switch (cls) {
    case "moon":
      return { kind: "rock", rings: false };
    case "planet": {
      const kinds: PlanetKind[] = ["terran", "desert", "ice"];
      return { kind: kinds[k % kinds.length]!, rings: false };
    }
    case "gas_giant":
      return { kind: k % 2 === 0 ? "gasGold" : "gasBrown", rings: k % 3 === 0 };
    case "giant":
      return { kind: k % 2 === 0 ? "gasBrown" : "gasGold", rings: k % 4 === 1 };
    default:
      return null; // asteroid (jagged rock), star, supergiant, unknown
  }
}

/** How far the palette leans toward the memory's own colour: the colour family reads, the look survives. */
export const FOCUS_TINT_MIX = 0.4;
/** Shown inside this many body radii of the camera; hidden past the second (no flicker at the edge). */
export const FOCUS_SHOW_RADII = 40;
export const FOCUS_HIDE_RADII = 48;

export function focusPlanetSpec(
  node: Pick<GraphNode, "id" | "celestial" | "reviewStrength">,
  colorHex: string,
  radius: number,
): PlanetSpec | null {
  const look = focusPlanetKind(node.celestial, node.id);
  if (!look || !(radius > 0)) return null;
  // Same dimming as the galaxy body (nodeObject.ts `reviewDim`): never below ~55%, never colour alone.
  const reviewDim = node.reviewStrength != null ? 0.55 + 0.45 * Math.max(0, Math.min(1, node.reviewStrength)) : 1;
  return {
    kind: look.kind,
    rings: look.rings,
    seed: 1 + (Math.abs(node.id) % 997) / 97,
    diameter: radius * 2,
    tint: new THREE.Color(colorHex).getHex(),
    tintMix: FOCUS_TINT_MIX,
    brightness: reviewDim,
  };
}

/** Whether to show it at this camera distance, with hysteresis. */
export function focusPlanetVisible(wasVisible: boolean, dist: number, radius: number): boolean {
  return dist < radius * (wasVisible ? FOCUS_HIDE_RADII : FOCUS_SHOW_RADII);
}

/**
 * One shader planet at a time, laid over the selected body's own mesh (which is hidden while it
 * shows, and still answers taps: three.js ray-casts invisible meshes). Added beside the body,
 * not inside it, so the hover highlight that rewrites the body's materials never touches it.
 */
export function makeFocusPlanet(opts: { reducedMotion: () => boolean }) {
  let current: { id: number; planet: ProceduralPlanet; body: THREE.Object3D | null; parent: THREE.Object3D } | null = null;

  const clear = () => {
    if (!current) return;
    current.planet.group.removeFromParent();
    current.planet.dispose();
    if (current.body) current.body.visible = true;
    current = null;
  };

  return {
    /**
     * Each frame. `obj` is the selected node's group (null = nothing selected), `body` its body
     * mesh, `radius` its own radius (before the group's scale), `colorHex` its own colour.
     */
    update(
      obj: THREE.Object3D | null,
      body: THREE.Object3D | null,
      node: Pick<GraphNode, "id" | "celestial" | "reviewStrength"> | null,
      colorHex: string,
      radius: number,
      camDist: number,
      dtMs: number,
    ) {
      if (!obj || !node || !obj.parent) return clear();
      // Same memory AND the same body: a live update can rebuild the node's object (new colour, new review
      // state), and the old stand-in would keep the old look while the new body showed through it.
      const shown = current?.id === node.id && current.body === body && current.parent === obj.parent;
      const scale = obj.scale.x > 0 ? obj.scale.x : 1;
      if (!focusPlanetVisible(shown, camDist, radius * scale)) return clear();
      if (!shown) {
        clear();
        const spec = focusPlanetSpec(node, colorHex, radius);
        if (!spec) return;
        let planet: ProceduralPlanet;
        try {
          planet = createProceduralPlanet(spec, { reducedMotion: opts.reducedMotion() });
        } catch {
          return; // keep the body's own look
        }
        planet.group.name = "focus-planet";
        obj.parent.add(planet.group);
        current = { id: node.id, planet, body, parent: obj.parent };
        if (body) body.visible = false;
      }
      const c = current!;
      // Every frame: the LOD pass re-shows the body's fidelity children each frame, so run this after it.
      if (c.body) c.body.visible = false;
      c.planet.group.position.copy(obj.position);
      c.planet.group.scale.copy(obj.scale); // follows the body if its group grows or shrinks
      // The sun sits at the world origin; this body orbits it, so its lit side turns.
      c.planet.setSunDir(-obj.position.x, -obj.position.y, -obj.position.z);
      if (!opts.reducedMotion()) c.planet.update(dtMs);
    },
    clear,
    /** For the probe and tests. */
    shownId: () => current?.id ?? null,
  };
}
