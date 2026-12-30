import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { focusPlanetKind, focusPlanetSpec, focusPlanetVisible, makeFocusPlanet, FOCUS_SHOW_RADII, FOCUS_HIDE_RADII } from "./focusPlanet.js";

describe("focus planet (render audit A1)", () => {
  it("gives moons, planets and giants a look; stars and asteroids keep their own", () => {
    expect(focusPlanetKind("moon", 3)?.kind).toBe("rock");
    expect(["terran", "desert", "ice"]).toContain(focusPlanetKind("planet", 7)?.kind);
    expect(["gasGold", "gasBrown"]).toContain(focusPlanetKind("giant", 7)?.kind);
    expect(["gasGold", "gasBrown"]).toContain(focusPlanetKind("gas_giant", 8)?.kind);
    expect(focusPlanetKind("star", 1)).toBeNull();
    expect(focusPlanetKind("supergiant", 1)).toBeNull();
    expect(focusPlanetKind("asteroid", 1)).toBeNull();
    // Same memory, same look, every time.
    expect(focusPlanetKind("planet", 42)).toEqual(focusPlanetKind("planet", 42));
  });

  it("keeps the memory's size, leans toward its colour and keeps its review dimming", () => {
    const fresh = focusPlanetSpec({ id: 5, celestial: "planet", reviewStrength: 1 }, "#ff9ec7", 6)!;
    expect(fresh.diameter).toBe(12);
    expect(fresh.tint).toBe(0xff9ec7);
    expect(fresh.brightness).toBe(1);
    const due = focusPlanetSpec({ id: 5, celestial: "planet", reviewStrength: 0 }, "#ff9ec7", 6)!;
    expect(due.brightness).toBeCloseTo(0.55);
    expect(focusPlanetSpec({ id: 5, celestial: "star" }, "#fff", 6)).toBeNull();
  });

  it("shows close, hides farther out, without flicker at the edge", () => {
    const r = 4;
    expect(focusPlanetVisible(false, r * (FOCUS_SHOW_RADII - 1), r)).toBe(true);
    expect(focusPlanetVisible(false, r * (FOCUS_SHOW_RADII + 1), r)).toBe(false);
    // Already shown: stays until past the farther edge.
    expect(focusPlanetVisible(true, r * (FOCUS_SHOW_RADII + 1), r)).toBe(true);
    expect(focusPlanetVisible(true, r * (FOCUS_HIDE_RADII + 1), r)).toBe(false);
  });

  it("stands in for the body while close, and gives it back when you leave", () => {
    const parent = new THREE.Group();
    const obj = new THREE.Group();
    obj.position.set(300, 0, 0);
    parent.add(obj);
    const body = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());
    obj.add(body);
    const fp = makeFocusPlanet({ reducedMotion: () => true });
    const node = { id: 11, celestial: "moon" as const };
    fp.update(obj, body, node, "#cfd6e6", 4, 50, 16);
    expect(fp.shownId()).toBe(11);
    expect(body.visible).toBe(false);
    const planet = parent.getObjectByName("focus-planet")!;
    expect(planet.position.x).toBe(300);
    // Pull back past the edge: the body is itself again and the planet is gone.
    fp.update(obj, body, node, "#cfd6e6", 4, 4 * (FOCUS_HIDE_RADII + 5), 16);
    expect(fp.shownId()).toBeNull();
    expect(body.visible).toBe(true);
    expect(parent.getObjectByName("focus-planet")).toBeUndefined();
    // Deselect while close also gives it back.
    fp.update(obj, body, node, "#cfd6e6", 4, 50, 16);
    fp.update(null, null, null, "#000", 0, Infinity, 16);
    expect(body.visible).toBe(true);
    expect(fp.shownId()).toBeNull();
  });

  it("follows a rebuilt body instead of keeping the old one hidden behind a stale planet", () => {
    const parent = new THREE.Group();
    const obj = new THREE.Group();
    parent.add(obj);
    const oldBody = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());
    obj.add(oldBody);
    const fp = makeFocusPlanet({ reducedMotion: () => true });
    const node = { id: 11, celestial: "moon" as const };
    fp.update(obj, oldBody, node, "#cfd6e6", 4, 50, 16);
    const first = parent.getObjectByName("focus-planet");
    // A live update rebuilds the node: a new body mesh in a new object.
    const obj2 = new THREE.Group();
    parent.add(obj2);
    const newBody = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());
    obj2.add(newBody);
    fp.update(obj2, newBody, node, "#ff9ec7", 4, 50, 16);
    expect(newBody.visible).toBe(false);
    expect(oldBody.visible).toBe(true);
    const planets: THREE.Object3D[] = [];
    parent.traverse((o) => { if (o.name === "focus-planet") planets.push(o); });
    expect(planets).toHaveLength(1);
    expect(planets[0]).not.toBe(first);
  });
});
