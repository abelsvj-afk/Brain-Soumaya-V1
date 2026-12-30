import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

/**
 * Shared glTF loader, configured once for the whole app.
 *
 * Why this exists: some of our models (e.g. aura-satellite.glb) are exported with
 * KHR_draco_mesh_compression. A bare GLTFLoader has no Draco decoder, so it throws
 * on load — the model silently falls back to its procedural stand-in (right shape,
 * but none of the real textures/designs). We attach a DRACOLoader pointing at the
 * decoder we bundle in /public/draco (served as static assets, so it works offline
 * and behind any network policy — no CDN dependency). WebP textures
 * (EXT_texture_webp) are handled by three's GLTFLoader natively.
 *
 * The decoder is only fetched the first time a Draco mesh is actually decoded, so
 * non-Draco models (ship, station) pay nothing.
 *
 * KTX2 (Basis Universal / KHR_texture_basisu): our hero models' textures are baked
 * to KTX2/UASTC so they upload to the GPU already block-compressed instead of as
 * raw decoded RGBA — the actual VRAM cost of a texture (not just its download size)
 * drops by roughly 4-6x. `KTX2Loader.detectSupport(renderer)` is a SYNCHRONOUS
 * capability query (which GPU compressed-texture formats this device supports) that
 * must run before any KTX2-containing model loads, so `ensureKtx2Support` is called
 * once from Graph3D.tsx as early as the renderer exists — before any of the other
 * modules that call `gltfLoader()` (sun/satellites/soumaya/etc.) get a chance to.
 * If that ordering were ever violated (e.g. a future call site loading a model
 * before Graph3D finishes its own setup), every one of those `.load()` calls already
 * has an error callback that falls back to a procedural stand-in — the same
 * resilience path that already covers a slow network or a decode failure — so this
 * degrades gracefully rather than throwing into the void.
 */
let loader: GLTFLoader | null = null;
let ktx2: KTX2Loader | null = null;

/**
 * Startup speed (docs/specs/startup-speed-2026-12-30.md): measured, ~40 shader programs compiled AFTER the galaxy first
 * appeared, each on the frame that first drew a freshly loaded model — a stall of 50–300 ms on a real GPU, right in the
 * window the lag prompt measured. A "warm-up" set by the home galaxy compiles a loaded model's materials off the frame
 * (`compileModelAsync` below, which lets the browser compile in parallel) BEFORE the caller receives the model, so the
 * first frame that draws it no longer compiles. It is set only while the home galaxy is the visible scene; with none
 * set (worlds, tests) loads behave exactly as before. A warm-up that fails or takes longer than WARM_MAX_MS never holds
 * a model back.
 */
type WarmUp = (model: THREE.Object3D) => Promise<unknown>;
let warmUp: WarmUp | null = null;
const WARM_MAX_MS = 3000;

export function setModelWarmUp(fn: WarmUp | null): void {
  warmUp = fn;
}

/** Calls `deliver` once the warm-up has finished (or failed, or WARM_MAX_MS passed); at once with no warm-up. */
export function afterWarmUp(model: THREE.Object3D | undefined, deliver: () => void): void {
  const w = warmUp;
  if (!w || !model) {
    deliver();
    return;
  }
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    deliver();
  };
  const timer = setTimeout(go, WARM_MAX_MS);
  try {
    w(model).then(go, go);
  } catch {
    go();
  }
}

/**
 * Guarded replacement for `renderer.compileAsync` (three 0.182.0), used by the warm-up above.
 *
 * Why not three's own: its readiness poll reads
 * `properties.get(material).currentProgram.isReady()` with no guard, so a material that
 * compiled without ever acquiring a program makes the poll throw
 * "Uncaught TypeError: Cannot read properties of undefined (reading 'isReady')" inside a
 * timer — uncaught, and the returned promise never settles. This version treats "no
 * program" as nothing to wait for, guards every read, and gives up at WARM_MAX_MS; it
 * resolves in all cases and never throws, so a warm-up can never wedge or crash a load.
 */
export function compileModelAsync(
  renderer: THREE.WebGLRenderer,
  model: THREE.Object3D,
  camera: THREE.Camera,
  targetScene: THREE.Scene | null,
): Promise<void> {
  return new Promise((resolve) => {
    let pending: Set<THREE.Material>;
    try {
      pending = new Set(renderer.compile(model, camera, targetScene));
    } catch {
      resolve();
      return;
    }
    const deadline = Date.now() + WARM_MAX_MS;
    const check = () => {
      try {
        pending.forEach((m) => {
          const props = renderer.properties.get(m) as
            | { currentProgram?: { isReady?: () => boolean } }
            | undefined;
          const program = props?.currentProgram;
          if (!program || typeof program.isReady !== "function" || program.isReady()) {
            pending.delete(m);
          }
        });
      } catch {
        resolve();
        return;
      }
      if (pending.size === 0 || Date.now() >= deadline) {
        resolve();
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

/**
 * Per-file fix-ups that run on a loaded model BEFORE its warm-up compile, so a material change made by the caller
 * does not force a second shader compile on the first frame that draws it (smooth frames,
 * docs/specs/smooth-frames-2026-12-30.md). Keyed by the URL exactly as the caller passes it to load().
 */
const fixups = new Map<string, (model: THREE.Object3D) => void>();
export function setModelFixup(url: string, fn: (model: THREE.Object3D) => void): void {
  fixups.set(url, fn);
}

/**
 * Turns glass (`transmission`) into plain transparency. In three.js ANY visible material with transmission > 0 adds a
 * whole extra render of the opaque scene into a multisampled half-float target, with a full mipmap chain rebuilt, on
 * every frame (see sun.ts). The look kept: the material's own alpha and reflections.
 */
export function stripTransmission(model: THREE.Object3D): void {
  model.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const pm = m as THREE.MeshPhysicalMaterial;
      if ("transmission" in pm && pm.transmission > 0) {
        pm.transmission = 0;
        pm.transparent = true;
        pm.depthWrite = false;
        pm.needsUpdate = true;
      }
    }
  });
}

/** Every texture a model's materials use, once each. */
export function modelTextures(model: THREE.Object3D): THREE.Texture[] {
  const seen = new Set<THREE.Texture>();
  model.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      for (const v of Object.values(m as unknown as Record<string, unknown>)) {
        if (v && (v as THREE.Texture).isTexture) seen.add(v as THREE.Texture);
      }
    }
  });
  return [...seen];
}

/**
 * Uploads a model's textures to the GPU `perFrame` at a time, one batch per animation frame, and resolves when all are
 * up. Measured (smooth frames 2026-12-30): the Station's 13 textures of 1024² all went up on the first two or three
 * frames that drew it — each upload plus its mipmaps is several milliseconds on a phone, so that was a visible skip.
 * `upload` is `renderer.initTexture`.
 */
export function uploadTexturesOverFrames(
  textures: THREE.Texture[],
  upload: (t: THREE.Texture) => void,
  perFrame = 1,
  nextFrame: (cb: () => void) => void = (cb) => requestAnimationFrame(() => cb()),
): Promise<void> {
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      for (let n = 0; n < perFrame && i < textures.length; n++, i++) {
        try {
          upload(textures[i]!);
        } catch {
          /* the first draw uploads it instead */
        }
      }
      if (i >= textures.length) resolve();
      else nextFrame(step);
    };
    step();
  });
}

export function gltfLoader(): GLTFLoader {
  if (loader) return loader;
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  if (ktx2) loader.setKTX2Loader(ktx2);
  // Every call site (and loadAsync, which goes through load) gets the warm-up without changing.
  const rawLoad = loader.load.bind(loader);
  loader.load = (url, onLoad, onProgress, onError) =>
    rawLoad(
      url,
      (gltf) => {
        const fix = fixups.get(url);
        if (fix && gltf?.scene) {
          try {
            fix(gltf.scene);
          } catch {
            /* a fix-up never holds a model back */
          }
        }
        afterWarmUp(gltf?.scene, () => onLoad(gltf));
      },
      onProgress,
      onError,
    );
  return loader;
}

/**
 * IM-24 — model-fallback registry. A glTF that fails to load used to swap to
 * its procedural stand-in with only a console line, so the user saw a pop
 * (or a permanently simpler object) with no explanation anywhere. Callers
 * now record the failure here; Settings → diagnostics surfaces it as a
 * visible note via getModelFallbacks(), and the "brain-model-fallback"
 * window event lets an already-open surface refresh.
 */
const modelFallbacks: string[] = [];

export function noteModelFallback(asset: string): void {
  if (!modelFallbacks.includes(asset)) modelFallbacks.push(asset);
  try {
    window.dispatchEvent(new CustomEvent("brain-model-fallback"));
  } catch {
    /* no window (tests / SSR) — the registry itself still holds the note */
  }
}

export function getModelFallbacks(): string[] {
  return [...modelFallbacks];
}

/**
 * IM-24 — soften a model swap-in: fade the loaded model in over ~0.6s
 * instead of popping it in, hiding the procedural fallback once the model
 * is mostly visible (a crossfade, not a cut). Materials are set transparent
 * for the fade and restored afterwards. Never throws — a failed fade still
 * leaves the model fully visible.
 */
export function fadeSwapIn(model: THREE.Object3D, hideFallback: () => void): void {
  try {
    const mats = new Set<THREE.Material>();
    model.traverse((o: any) => {
      const m = o?.material;
      if (Array.isArray(m)) m.forEach((x) => x && mats.add(x));
      else if (m) mats.add(m);
    });
    // Capture each material's resting state BEFORE zeroing opacity.
    const saved = [...mats].map((m) => ({ m, transparent: m.transparent, target: m.opacity }));
    for (const s of saved) {
      s.m.transparent = true;
      s.m.opacity = 0;
    }
    const DURATION = 600;
    const start = performance.now();
    let hidFallback = false;
    const stepFn = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      for (const s of saved) s.m.opacity = s.target * t;
      if (t >= 0.5 && !hidFallback) {
        hidFallback = true;
        hideFallback();
      }
      if (t < 1) {
        requestAnimationFrame(stepFn);
      } else {
        for (const s of saved) {
          s.m.opacity = s.target;
          s.m.transparent = s.transparent;
        }
      }
    };
    requestAnimationFrame(stepFn);
  } catch {
    try {
      hideFallback();
    } catch {
      /* ignore */
    }
  }
}

/** Call once, as early as a renderer exists (see gltfLoader's doc comment for why). */
export function ensureKtx2Support(renderer: THREE.WebGLRenderer): void {
  if (!ktx2) {
    ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath("/basis/");
  }
  ktx2.detectSupport(renderer);
  gltfLoader().setKTX2Loader(ktx2);
}

