import * as THREE from "three";

/** Her hull's bounding radius: visible meshes only (her flame, glow and label sprites would inflate it). Not cached:
 *  her real model replaces a small procedural stand-in once it loads (and on a skin change), and this runs only when
 *  following starts or settles. */
export function shipHullRadius(ship: THREE.Object3D): number {
  const box = new THREE.Box3();
  ship.updateWorldMatrix(true, true);
  ship.traverseVisible((o) => {
    if ((o as THREE.Mesh).isMesh && !(o as THREE.Sprite).isSprite) box.expandByObject(o, false);
  });
  if (box.isEmpty()) return 4;
  const r = box.getBoundingSphere(new THREE.Sphere()).radius;
  return r > 0 ? r : 4;
}
