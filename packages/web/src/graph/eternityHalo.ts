import * as THREE from "three";

/**
 * Eternity's presence in a sky (docs/specs/eternity-autonomy-2026-10-29.md §2d; the look:
 * docs/specs/asset-plan-2026-12-30.md §2, "the Regard"). Never his body: when he looks into a galaxy, the white of his
 * world opens a little at the edge of your sky — a soft rift of white light with mist drifting across it (he stands in
 * the white; he is where ships go; the mirror looks back). A painted still (public/eternity/regard.webp, generated with
 * Kling and picked by eye) on one camera-facing plane; the mist and the breath are done here in the shader, so it moves
 * for as long as it is on screen and never stops dead like a clip. Brighter on a day his loop acted in this brain.
 * Additive, no depth write, no fog, no lights: one draw call. Reduced motion: it holds still.
 */
export interface EternityHalo {
  group: THREE.Group;
  /** 0..1 — faint presence (0.35) to a day he acted (1). */
  setIntensity: (k: number) => void;
  update: (tSeconds: number, reducedMotion?: boolean) => void;
  dispose: () => void;
}

/** The painted rift. Baked black at every edge, so an additive plane never shows a border. */
export const REGARD_SRC = "/eternity/regard.webp";
/** The moving Regard: a seamless Kling loop of the same painting (first frame = last), edges faded to black like the still. */
export const REGARD_VIDEO_SRCS = [
  { src: "/eternity/regard.webm", type: "video/webm" },
  { src: "/eternity/regard.mp4", type: "video/mp4" },
];
/** The painting's shape (432 × 768, 9:16). */
const ASPECT = 432 / 768;

/** Opacity for an intensity: faint presence → a day he acted. */
export function regardOpacity(intensity: number): number {
  return 0.22 + 0.5 * Math.max(0, Math.min(1, intensity));
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The mist. Two motions, both endless and both stopped under reduced motion (uTime holds):
// - a small sway: the picture sampled twice with slow, different wobbles (the still only — the loop carries its own);
// - a flow for the OUTER smoke (the sides and the bottom), in the still AND over the loop: Kling's loop animates the
//   rift's heart but leaves the outer smoke nearly frozen (measured: motion 2.8 in the heart vs 0.44 at the sides), so
//   the smoke there drifts slowly up and outward. Two copies offset by half a cycle crossfade, so the drift never resets
//   with a jump (a standard flow-map blend). The heart is left exactly as painted.
const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uOpacity;
uniform float uTime;
uniform float uSway;
varying vec2 vUv;
void main() {
  vec2 a = vUv + uSway * vec2(sin(vUv.y * 9.0 + uTime * 0.31) * 0.006, sin(vUv.x * 7.0 + uTime * 0.23) * 0.004);
  vec2 b = vUv + uSway * vec2(sin(vUv.y * 5.0 - uTime * 0.19) * 0.010, cos(vUv.y * 4.0 + uTime * 0.17) * 0.008);
  vec3 base = mix(texture2D(uMap, a).rgb, texture2D(uMap, b).rgb, 0.45 * uSway);
  float side = abs(vUv.x - 0.5);
  float outer = max(smoothstep(0.05, 0.2, side), smoothstep(0.34, 0.1, vUv.y));
  vec2 dir = vec2(sign(vUv.x - 0.5) * 0.35, 1.0) * 0.09;
  float p1 = fract(uTime * 0.07);
  float p2 = fract(uTime * 0.07 + 0.5);
  float w1 = 1.0 - abs(2.0 * p1 - 1.0);
  vec2 sway = vec2(sin(vUv.y * 6.0 + uTime * 0.21), cos(vUv.x * 5.0 - uTime * 0.17)) * 0.014;
  vec3 flow = texture2D(uMap, vUv - dir * p1 + sway).rgb * w1 + texture2D(uMap, vUv - dir * p2 - sway).rgb * (1.0 - w1);
  vec3 c = mix(base, flow, outer);
  float breath = 0.9 + 0.1 * sin(uTime * 0.28);
  gl_FragColor = vec4(c * uOpacity * breath, 1.0);
  #include <colorspace_fragment>
}`;

/** Data Saver / 2G: keep the still (the loop is small, but it plays forever). */
function dataIsPrecious(): boolean {
  const c = (typeof navigator !== "undefined" ? (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection : undefined);
  return !!c && (!!c.saveData || /(^|-)2g$/.test(c.effectiveType ?? ""));
}

/**
 * The loop, shared by every sky that shows the Regard (the home galaxy and the worlds' sky), so only one video decodes.
 * Muted + inline, so phones allow it to play without a tap. Null where there is no DOM or the browser cannot make one.
 */
let sharedVideo: { el: HTMLVideoElement; users: number } | null = null;
function acquireVideo(): HTMLVideoElement | null {
  if (sharedVideo) {
    sharedVideo.users++;
    return sharedVideo.el;
  }
  if (typeof document === "undefined" || dataIsPrecious()) return null;
  try {
    const el = document.createElement("video");
    el.muted = true;
    el.loop = true;
    el.playsInline = true;
    el.setAttribute("playsinline", "");
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    for (const s of REGARD_VIDEO_SRCS) {
      const source = document.createElement("source");
      source.src = s.src;
      source.type = s.type;
      el.appendChild(source);
    }
    sharedVideo = { el, users: 1 };
    return el;
  } catch {
    return null;
  }
}
function releaseVideo(): void {
  if (!sharedVideo) return;
  if (--sharedVideo.users > 0) return;
  try {
    sharedVideo.el.pause();
    sharedVideo.el.removeAttribute("src");
    sharedVideo.el.load();
  } catch {
    /* nothing to release */
  }
  sharedVideo = null;
}
/** For tests: forget the shared loop. */
export function _resetRegardVideoForTests(): void {
  sharedVideo = null;
}

export function buildEternityHalo(radius: number, distance: number): EternityHalo {
  const group = new THREE.Group();
  group.name = "eternity-halo";
  const height = radius * 1.5;
  const geo = new THREE.PlaneGeometry(height * ASPECT, height);
  let tex: THREE.Texture | null = null;
  try {
    tex = new THREE.TextureLoader().load(REGARD_SRC);
    tex.colorSpace = THREE.SRGBColorSpace;
  } catch {
    tex = null; // no loader (a test without a DOM): the plane draws black, which adds nothing
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uOpacity: { value: regardOpacity(0.35) }, uTime: { value: 0 }, uSway: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
  const rift = new THREE.Mesh(geo, mat);
  rift.name = "eternity-regard";
  rift.frustumCulled = false;
  rift.renderOrder = -5;
  group.add(rift);
  // High in the sky ahead, facing the centre: something you notice at the edge of the heavens, not a wall.
  group.position.set(0, distance * 0.42, -distance * 0.9);
  group.lookAt(0, 0, 0);
  rift.rotation.z = -Math.PI * 0.04;
  let intensity = 0.35;
  // The loop replaces the still once it is really playing; until then (and if it never plays) the still + shader mist show.
  const video = acquireVideo();
  let videoTex: THREE.VideoTexture | null = null;
  let videoFailed = !video;
  let showingVideo = false;
  const showVideo = (on: boolean) => {
    if (on === showingVideo) return;
    if (on && !videoTex && video) {
      videoTex = new THREE.VideoTexture(video);
      videoTex.colorSpace = THREE.SRGBColorSpace;
    }
    showingVideo = on && !!videoTex;
    mat.uniforms.uMap!.value = showingVideo ? videoTex : tex;
    mat.uniforms.uSway!.value = showingVideo ? 0 : 1; // the loop carries its heart's motion; the outer flow stays on
  };
  const onError = () => {
    // A <source> that fails lets the browser try the next one; only give up once none is left.
    if (video && video.networkState !== video.NETWORK_NO_SOURCE && !video.error) return;
    videoFailed = true;
    showVideo(false);
  };
  video?.addEventListener("error", onError, true); // a <source> error does not bubble; capture it
  // One play() at a time; a refused one (autoplay blocked) is tried again at most every few seconds, never per frame.
  let playPending = false;
  let lastTry = -Infinity;
  const tryPlay = (t: number) => {
    if (!video || videoFailed || playPending || t - lastTry < 4) return;
    lastTry = t;
    try {
      const p = video.play();
      if (p && typeof p.then === "function") {
        playPending = true;
        p.then(
          () => {
            playPending = false;
            showVideo(true);
          },
          () => {
            playPending = false;
            showVideo(false);
          },
        );
      }
      else if (!video.paused) showVideo(true);
    } catch {
      showVideo(false);
    }
  };
  return {
    group,
    setIntensity(k) {
      intensity = Math.max(0, Math.min(1, k));
      mat.uniforms.uOpacity!.value = regardOpacity(intensity);
    },
    update(t, reducedMotion) {
      if (reducedMotion) {
        // The still: no mist, no breath, no loop.
        if (showingVideo) {
          showVideo(false);
          video?.pause();
        }
        return;
      }
      mat.uniforms.uTime!.value = t;
      if (!showingVideo && video && !videoFailed) {
        // Another sky may already have started the shared loop.
        if (!video.paused && video.readyState >= 2) showVideo(true);
        else if (video.paused) tryPlay(t);
      }
    },
    dispose() {
      video?.removeEventListener("error", onError, true);
      releaseVideo();
      videoTex?.dispose();
      geo.dispose();
      mat.dispose();
      tex?.dispose();
    },
  };
}
