import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shipHullRadius } from "./shipHull.js";

describe("shipHullRadius", () => {
  it("measures her again once her real model replaces the small stand-in (never a stale cached size)", () => {
    const ship = new THREE.Group();
    const standIn = new THREE.Mesh(new THREE.ConeGeometry(1, 4, 8));
    ship.add(standIn);
    const early = shipHullRadius(ship);
    const model = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 18));
    ship.add(model);
    standIn.visible = false;
    expect(shipHullRadius(ship)).toBeGreaterThan(early * 3);
  });

  it("ignores sprites (her glow and labels) and falls back when nothing is visible", () => {
    const ship = new THREE.Group();
    ship.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)));
    const glow = new THREE.Sprite();
    glow.scale.set(100, 100, 1);
    ship.add(glow);
    expect(shipHullRadius(ship)).toBeLessThan(2);
    expect(shipHullRadius(new THREE.Group())).toBe(4);
  });
});
