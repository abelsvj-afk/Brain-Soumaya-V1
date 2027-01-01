import * as THREE from "three";
import { gltfLoader, fadeSwapIn, noteModelFallback } from "./gltf.js";
import { STATION_NAME } from "./sceneIdentity.js";

/**
 * When the station model (the heaviest decorative asset) starts downloading: after first paint and the models the
 * first screen needs. The procedural stand-in is on screen until it lands.
 */
export const STATION_LOAD_MIN_MS = 6_000;

/** The station's model is this long at its true size. */
export const STATION_SIZE = 460;
/** It is never drawn smaller than this on screen, so it can always be found and tapped to. */
export const STATION_MIN_PX = 44;
const LABEL_MIN_PX = 13;

/**
 * Where the Waystation is parked: straight above the sun (docs/specs/station-berth-visitor-ships-2027-01-01.md).
 * Memory orbits tilt at most ~20°, so no path comes near the pole; the floor clears the largest sun.
 */
export function berthHeight(galaxyRadius: number): number {
  return Math.max(1300, galaxyRadius * 0.4);
}

/** How much to enlarge something `size` units across so it covers at least `minPx`, given world units per pixel. */
export function floorScale(size: number, perPx: number, minPx: number): number {
  return Math.max(1, (minPx * perPx) / size);
}

/** The station as drawn: where it is and how big, for the ships holding a ring round it. */
export function stationBerth(station: THREE.Object3D | null, world: THREE.Vector3 | null): { position: THREE.Vector3; radius: number } | null {
  return station && world ? { position: world, radius: (STATION_SIZE / 2) * station.scale.x } : null;
}

/**
 * The Waystation, parked above the sun.
 */
export function makeSpaceStation(): THREE.Object3D {
  const group = new THREE.Group();

  // Procedural fallback (a rotating octagonal ring / frame)
  const fallback = new THREE.Mesh(
    new THREE.TorusGeometry(25, 2, 8, 32),
    new THREE.MeshStandardMaterial({
      color: "#222244",
      emissive: "#1a1a3a",
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.1,
    })
  );
  fallback.rotation.x = Math.PI / 2;
  group.add(fallback);

  // Subtle glow accent (keeps the model's original textures untouched): a soft
  // additive aura + a gentle light so the station reads against deep space.
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const gctx = glowCanvas.getContext("2d")!;
  const gg = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gg.addColorStop(0, "rgba(150,190,255,0.5)");
  gg.addColorStop(0.4, "rgba(110,150,255,0.18)");
  gg.addColorStop(1, "rgba(90,120,255,0)");
  gctx.fillStyle = gg;
  gctx.fillRect(0, 0, 128, 128);
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowCanvas),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.5,
    }),
  );
  aura.scale.set(700, 700, 1);
  group.add(aura);
  group.add(new THREE.PointLight(new THREE.Color("#9fc0ff"), 1.0, 1400, 2));

  // IM-22: an in-scene name label. The station is the largest object in the
  // scene and was the only one with no name where it's seen — its name lived
  // only in the follow card / Legend. A canvas sprite like the memory-body
  // labels (nodeObject.ts); update() keeps it above the hull.
  // Failure to build it must never break the
  // station itself, hence the guard.
  let nameLabel: THREE.Sprite | null = null;
  const labelSize = new THREE.Vector2();
  try {
    const canvas = document.createElement("canvas");
    const probe = canvas.getContext("2d");
    if (probe) {
      const FS = 44;
      const font = `600 ${FS}px Inter, system-ui, sans-serif`;
      probe.font = font;
      const w = Math.ceil(probe.measureText(STATION_NAME).width) + 28;
      canvas.width = w;
      canvas.height = FS + 28;
      const ctx = canvas.getContext("2d")!;
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillText(STATION_NAME, 14, canvas.height / 2);
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      nameLabel = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }),
      );
      labelSize.set(w * 0.35, canvas.height * 0.35);
      nameLabel.scale.set(labelSize.x, labelSize.y, 1);
      group.add(nameLabel);
    }
  } catch {
    nameLabel = null;
  }

  let mixer: THREE.AnimationMixer | null = null;
  let lastTime = 0;
  let selfSpin = 0;
  let loadStarted = false;
  const startLoad = () => {
    if (loadStarted) return;
    loadStarted = true;
    gltfLoader().load(
      "/space_station_3.glb",
      (gltf) => {
        const model = gltf.scene;

        // Keep the model's ORIGINAL materials/colors/textures (do NOT override them).
        const box = new THREE.Box3().setFromObject(model);
        const dim = new THREE.Vector3();
        box.getSize(dim);
        const maxDim = Math.max(dim.x, dim.y, dim.z) || 1;
        const k = STATION_SIZE / maxDim; // colossal — a looming celestial megastructure
        model.scale.setScalar(k);
        const center = new THREE.Vector3();
        box.getCenter(center);
        model.position.copy(center.multiplyScalar(-k)); // recenter

        // Play any animation clips baked into the model (rotating rings, lights…).
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          for (const clip of gltf.animations) mixer.clipAction(clip).play();
        }

        // IM-24: fade in over the procedural fallback instead of popping it out.
        group.add(model);
        fadeSwapIn(model, () => {
          fallback.visible = false;
        });
      },
      undefined,
      (err) => {
        console.warn("[space-station] model failed to load", err);
        noteModelFallback("The Waystation model");
      },
    );
  };

  // Skipped if the station left the scene first (a stale timer must not fetch the model for nothing).
  window.setTimeout(() => {
    if (group.parent) startLoad();
  }, STATION_LOAD_MIN_MS);

  let height = berthHeight(0);
  // Graph3D feeds the live galaxy radius so the berth rises with the galaxy.
  group.userData.setBerth = (galaxyRadius: number) => {
    height = berthHeight(galaxyRadius);
  };

  /** `view` is the camera's field of view and the screen height, for the on-screen size floor. */
  group.userData.update = (time: number, cameraPos?: THREE.Vector3, view?: { fov: number; height: number; still: boolean }) => {
    const dt = lastTime ? Math.min(0.05, time - lastTime) : 0;
    lastTime = time;
    if (!view?.still) {
      mixer?.update(dt); // the model's built-in animations
      selfSpin += dt * 0.03; // turns where it is parked
    }
    group.position.set(0, height, 0);
    group.rotation.y = selfSpin;

    const perPx = cameraPos && view ? (2 * group.position.distanceTo(cameraPos) * Math.tan((view.fov * Math.PI) / 360)) / Math.max(1, view.height) : 0;
    const scale = floorScale(STATION_SIZE, perPx, STATION_MIN_PX);
    group.scale.setScalar(scale);
    if (nameLabel) {
      // The name has its own floor, so it stays readable when the hull is at its smallest.
      const grow = floorScale(labelSize.y, perPx, LABEL_MIN_PX) / scale;
      nameLabel.scale.set(labelSize.x * grow, labelSize.y * grow, 1);
      nameLabel.position.set(0, STATION_SIZE * 0.5 + (labelSize.y * grow) / 2, 0);
    }
  };

  return group;
}
