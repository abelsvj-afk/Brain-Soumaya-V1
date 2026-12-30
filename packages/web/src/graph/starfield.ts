import * as THREE from "three";

/**
 * Calmer stars (docs/specs/startup-speed-2026-12-30.md, owner-approved S2). The flicker people saw was not the twinkle
 * (already a slow 12% swing) but shimmer: most stars came out under a pixel, were floored to one hard pixel, and hopped
 * between pixels as the whole sky turned. Now:
 * - no star is drawn smaller than STAR_MIN_PX; a star that would be smaller is drawn that size but fainter, so it gives
 *   the same light as the one-pixel dot it used to be and no longer jumps pixel to pixel;
 * - about TWINKLE_SHARE of stars twinkle, gently (a soft swing over 4–10 s); the rest are steady;
 * - the sky turns half as fast (SKY_TURN rad/s);
 * - reduced motion: no twinkle and no turn.
 */
export const STAR_MIN_PX = 1.5;
export const TWINKLE_SHARE = 0.15;
export const SKY_TURN = 0.002;

/**
 * A living stellar backdrop: thousands of colored points scattered far out, on a
 * spherical shell (so it reads as a sky, never a cube) that slowly drifts and
 * twinkles instead of sitting dead-still.
 */
export function makeStarfield(count = 6500, spread = 7000): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phase = new Float32Array(count); // per-star twinkle phase
  const tw = new Float32Array(count); // per-star twinkle speed
  const baseSize = new Float32Array(count); // per-star base size (varied)
  const twinkles = new Float32Array(count); // 1 = this star twinkles, 0 = steady
  const palette = [
    new THREE.Color("#ffffff"),
    new THREE.Color("#9dd9ff"),
    new THREE.Color("#ffd9f0"),
    new THREE.Color("#cabfff"),
    new THREE.Color("#fff0c8"),
  ];

  const inner = spread * 0.18;
  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize().multiplyScalar(inner + Math.random() * (spread - inner));
    positions[i * 3] = dir.x;
    positions[i * 3 + 1] = dir.y;
    positions[i * 3 + 2] = dir.z;
    const c = palette[Math.floor(Math.random() * palette.length)]!;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    phase[i] = Math.random() * Math.PI * 2;
    // Galaxy render-recovery pass (2026-09-10): was 0.42-2.12 rad/s, a full
    // bright-dim-bright sine cycle every ~3-15s per star. Across ~6500 independently-
    // phased stars that read, in aggregate, as constant, fast, high-contrast flashing
    // ("a light show," not a night sky) — confirmed as the sole cause by inspection: this
    // is the ONLY per-frame driver of star brightness (vBright below), nothing else in
    // this file touches it. Slowed by roughly an order of magnitude (52-209s per cycle —
    // slow enough that a full swing is barely perceptible in a normal viewing session)
    // so any remaining shimmer reads as gentle stellar scintillation, not animation.
    // Startup speed (2026-12-30): most stars are steady; the few that twinkle do so softly over 4–10 s (2π/10..2π/4).
    tw[i] = 0.63 + Math.random() * 0.94;
    baseSize[i] = 2.0 + Math.random() * Math.random() * 6.0; // mostly small, a few big
    twinkles[i] = Math.random() < TWINKLE_SHARE ? 1 : 0;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  // Custom-named attributes so we don't depend on three's built-in `color`/USE_COLOR
  // wiring (which differs between materials and silently dropped the whole field).
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geometry.setAttribute("aTw", new THREE.BufferAttribute(tw, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(baseSize, 1));
  geometry.setAttribute("aTwinkle", new THREE.BufferAttribute(twinkles, 1));

  // Per-star twinkle + speed blur via a small ShaderMaterial. uBlur (camera speed,
  // 0..1) enlarges + softens points so stars smear past when you rush by close up.
  const uniforms = { uTime: { value: 0 }, uBlur: { value: 0 }, uMotion: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor; attribute float aPhase; attribute float aTw; attribute float aSize; attribute float aTwinkle;
      uniform float uTime; uniform float uBlur; uniform float uMotion;
      varying vec3 vColor; varying float vBright;
      void main() {
        vColor = aColor;
        // Steady stars sit at a constant 0.94 (the old swing's middle). A twinkling star swings softly between 0.75 and
        // 1.0 over 4–10 s; with reduced motion (uMotion 0) it is steady too.
        float swing = 0.5 + 0.5 * sin(uTime * aTw + aPhase);
        vBright = mix(0.94, 0.75 + 0.25 * swing, aTwinkle * uMotion);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float att = 300.0 / max(1.0, -mv.z);
        float size = aSize * att * (1.0 + uBlur * 5.0);
        float drawn = max(${STAR_MIN_PX.toFixed(2)}, size);
        // Same light as before: a star used to be drawn at least one pixel; one smaller than the floor is now drawn at the
        // floor and dimmed by the area ratio to that old one-pixel-or-larger dot, so the sky is as bright as it was.
        float was = max(1.0, size);
        vBright *= clamp((was * was) / (drawn * drawn), 0.0, 1.0);
        gl_PointSize = drawn;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uBlur;
      varying vec3 vColor; varying float vBright;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.0, d);
        float a = soft * vBright * (0.95 - uBlur * 0.45);
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });

  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  // `t` is elapsed time in SECONDS (already converted from performance.now()'s
  // milliseconds by Graph3D.tsx's tick loop — `const now = nowMs * 0.001;` — before this
  // function ever sees it; verified 2026-09-10 against a claimed ms/seconds mismatch that
  // does not exist in this call chain, see the regression test below). `aTw` above is
  // defined in rad/SECOND to match — do not pass raw performance.now() milliseconds here.
  // `blur` = camera-speed factor 0..1 from Graph3D.
  stars.userData.update = (t: number, blur = 0, still = false) => {
    uniforms.uMotion.value = still ? 0 : 1;
    if (!still) {
      stars.rotation.y = t * SKY_TURN;
      stars.rotation.x = Math.sin(t * 0.01) * 0.03;
    }
    uniforms.uTime.value = t;
    // ease toward the incoming blur so it ramps smoothly as she accelerates past.
    uniforms.uBlur.value += (blur - uniforms.uBlur.value) * 0.2;
  };
  return stars;
}

/**
 * The Milky Way — the luminous galactic band that arcs across a real night sky and is
 * the signature element of NASA's Deep Star Maps. Built 100% procedurally (no shipped
 * image, no licence, works offline), so it's safe to ship in a paid product. Two additive
 * point layers on a randomly-oriented great circle: a soft HAZE (few big, very faint points
 * → the milky glow) and dense STAR DUST (many tiny points → the grainy stellar sea). Both
 * concentrate near the galactic plane with a Gaussian off-plane falloff, and are brightened
 * along bright knots + darkened by dust-lane rifts so it never reads as a uniform smear.
 *
 * `level` scales the point counts so it runs on mid-range mobile, not just the top tier.
 */
export function makeMilkyWay(radius = 8600, level: "low" | "medium" | "high" = "medium"): THREE.Group {
  const group = new THREE.Group();

  // Random galactic plane: an in-plane basis (u, v) + the pole (n).
  const n = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const u = new THREE.Vector3()
    .crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0))
    .normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();

  // Two random seeds so the bright-knot / dust-lane pattern differs every session.
  const seedA = Math.random() * Math.PI * 2;
  const seedB = Math.random() * Math.PI * 2;

  const warm = new THREE.Color("#fff1d8"); // core glow
  const pale = new THREE.Color("#cfd8ff"); // cool star dust
  const rust = new THREE.Color("#caa27a"); // dust-lane tint

  // Brightness along the band: broad lobes (knots) × finer rifts, clamped ≥ 0 for dark lanes.
  const patch = (ang: number) =>
    Math.max(0, (0.55 + 0.45 * Math.sin(ang * 2.1 + seedA)) * (0.62 + 0.42 * Math.sin(ang * 6.3 + seedB)));

  // One point layer concentrated on the band.
  const layer = (count: number, thickness: number, size: number, opacity: number, warmMix: number): THREE.Points => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const dir = new THREE.Vector3();
    const base = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      // Box–Muller Gaussian → dense on the plane, thinning out with |latitude|.
      const g = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
      dir
        .copy(u)
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(v, Math.sin(ang))
        .addScaledVector(n, g * thickness)
        .normalize()
        .multiplyScalar(radius * (0.95 + Math.random() * 0.1));
      pos[i * 3] = dir.x;
      pos[i * 3 + 1] = dir.y;
      pos[i * 3 + 2] = dir.z;
      // Colour: warm core lerped toward cool star dust, tinted rust where a dust lane bites.
      const bright = patch(ang) * Math.exp(-Math.abs(g) * 0.4);
      base.copy(warm).lerp(pale, Math.random() * warmMix);
      if (bright < 0.28) base.lerp(rust, 0.35); // rifts glow faint rusty, not black
      base.multiplyScalar(0.35 + 0.65 * bright);
      col[i * 3] = base.r;
      col[i * 3 + 1] = base.g;
      col[i * 3 + 2] = base.b;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(
      geom,
      new THREE.PointsMaterial({
        size,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    // Calmer stars: the star dust gets the same size floor as the starfield, dimmed by area so its light is unchanged.
    (points.material as THREE.PointsMaterial).onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "varying float vFloorDim;\nvoid main() {")
        .replace(
          "#include <logdepthbuf_vertex>",
          `{ float sz0 = gl_PointSize; gl_PointSize = max(gl_PointSize, ${STAR_MIN_PX.toFixed(2)}); float was = max(1.0, sz0); vFloorDim = clamp((was * was) / (gl_PointSize * gl_PointSize), 0.0, 1.0); }\n#include <logdepthbuf_vertex>`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "varying float vFloorDim;\nvoid main() {")
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a *= vFloorDim;");
    };
    return points;
  };

  // Lighter point budgets (mobile was hitting the <24fps lag nag) but brighter, so the band
  // reads MORE clearly with LESS geometry — visibility from opacity/size, not point count.
  const haze = level === "low" ? 240 : level === "medium" ? 380 : 700;
  const dust = level === "low" ? 1600 : level === "medium" ? 2800 : 5200;
  group.add(layer(haze, 0.16, 240, 0.07, 0.25)); // soft milky glow (bigger, a touch brighter)
  group.add(layer(dust, 0.1, 8, 0.6, 0.85)); // grainy stellar sea (brighter, fewer points)
  // Barely-there drift so the band feels alive without visibly wandering.
  group.userData.update = (t: number, still = false) => {
    if (!still) group.rotation.z = t * 0.0006;
  };
  return group;
}

/** A drifting, slowly-rotating nebula cloud sprite (additive, far out). */
function makeNebula(spread: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const tints = ["#7a3cff", "#1f8fff", "#ff3c9d", "#22d3a0", "#b388ff"];
  for (let i = 0; i < 16; i++) {
    const x = 128 + (Math.random() - 0.5) * 120;
    const y = 128 + (Math.random() - 0.5) * 120;
    const r = 24 + Math.random() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const t = tints[Math.floor(Math.random() * tints.length)]!;
    const col = new THREE.Color(t);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    g.addColorStop(0, `rgba(${rgb},0.20)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  // Soft circular vignette so the sprite never reads as a square "box".
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.6, "rgba(0,0,0,1)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalCompositeOperation = "source-over";
  const mat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.16,
  });
  const s = new THREE.Sprite(mat);
  const size = 1100 + Math.random() * 1400;
  s.scale.set(size, size, 1);
  s.position.set(
    (Math.random() - 0.5) * spread,
    (Math.random() - 0.5) * spread,
    (Math.random() - 0.5) * spread,
  );
  s.userData.update = () => {
    mat.rotation += 0.0004; // slow morph
  };
  return s;
}

/** A handful of distant nebulae / "galaxies" floating behind the memory galaxy. */
export function makeNebulae(count = 4, spread = 6200): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) group.add(makeNebula(spread));
  return group;
}

/** One shooting star: a fading streak (Line) that crosses, then respawns. */
function makeComet(spread: number): THREE.Line {
  const geom = new THREE.BufferGeometry();
  const pos = new Float32Array(6);
  const posAttr = new THREE.BufferAttribute(pos, 3);
  geom.setAttribute("position", posAttr);
  geom.setAttribute(
    "color",
    new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0.5, 0.7, 1]), 3),
  );
  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const line = new THREE.Line(geom, mat);

  const head = new THREE.Vector3();
  const vel = new THREE.Vector3();
  let len = 120;
  let life = 0;
  let max = 0;

  const respawn = () => {
    head.set(
      (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * spread * 0.7,
      (Math.random() - 0.5) * spread,
    );
    vel
      .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
      .normalize()
      .multiplyScalar(16 + Math.random() * 26);
    len = 90 + Math.random() * 170;
    max = 60 + Math.random() * 120;
    life = -Math.floor(Math.random() * 700); // staggered delay before appearing
    mat.opacity = 0;
  };
  respawn();

  line.userData.update = () => {
    life++;
    if (life < 0) return;
    head.addScaledVector(vel, 1);
    const dir = vel.clone().normalize();
    pos[0] = head.x;
    pos[1] = head.y;
    pos[2] = head.z;
    pos[3] = head.x - dir.x * len;
    pos[4] = head.y - dir.y * len;
    pos[5] = head.z - dir.z * len;
    posAttr.needsUpdate = true;
    mat.opacity = Math.sin(Math.min(1, life / max) * Math.PI) * 0.9;
    if (life >= max) respawn();
  };
  return line;
}

/** A few shooting stars streaking through the far field. */
export function makeComets(count = 6, spread = 4200): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) group.add(makeComet(spread));
  return group;
}

/** One distant spiral galaxy: points along logarithmic arms (r = a·e^(bθ)). */
function makeSpiralGalaxy(): THREE.Points {
  const count = 1400;
  const arms = 2 + Math.floor(Math.random() * 4);
  // Bigger so they stay grand at their farther distance (see makeGalaxies).
  const radius = 700 + Math.random() * 950;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const core = new THREE.Color("#ffe9c0");
  const edge = new THREE.Color(["#7ab8ff", "#b388ff", "#7af9ff", "#ff9ec7"][Math.floor(Math.random() * 4)]!);

  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 0.6); // denser core
    const r = t * radius;
    const arm = Math.floor(Math.random() * arms);
    const theta = t * 4.0 + (arm / arms) * Math.PI * 2;
    const spread = (1 - t) * 40 + 6;
    const x = Math.cos(theta) * r + (Math.random() - 0.5) * spread;
    const y = (Math.random() - 0.5) * (8 + (1 - t) * 26); // thin disk
    const z = Math.sin(theta) * r + (Math.random() - 0.5) * spread;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    const col = core.clone().lerp(edge, t);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(
    geom,
    new THREE.PointsMaterial({
      size: 6.5, // bigger so they still read as galaxies at their far distance on a phone
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  // Real-device fix (Galaxy render recovery pass, 2026-09-10): this was a per-CALL
  // accumulator (`rotation.y += 0.00032`), unlike every other scenery object in this
  // file (makeStarfield/makeMilkyWay above both use `rotation = t * constant`, a pure
  // function of absolute elapsed time). An accumulator's rotation speed is tied to how
  // OFTEN this update callback gets invoked, not to real time — on a device with an
  // uneven tick cadence (long stalls, then a burst of several quick frames back to
  // back), the galaxy visibly jumps forward by many increments at once during a burst,
  // reading as "flying around fast" rather than a slow drift. A pure function of `t`
  // is immune to this by construction: whenever this callback fires, the rotation
  // snaps to the exact angle correct for the real elapsed time, however unevenly the
  // callback itself gets called. `baseY` preserves this galaxy's original random
  // starting orientation as a phase offset.
  const baseY = points.rotation.y;
  points.userData.update = (t = 0) => {
    points.rotation.y = baseY + t * 0.00032; // slow, dreamy spin (a touch more visible)
  };
  return points;
}

/**
 * A few spiral galaxies on a far shell, well beyond the memory galaxy so they
 * never collide with / overlap your brain — just distant scenery.
 */
// Distances are well beyond the camera's zoom-out ceiling (~6200) so these spinning
// clusters are pure backdrop — you can never reach or orbit behind them.
export function makeGalaxies(count = 3, minDist = 10500, maxDist = 15000): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const g = makeSpiralGalaxy();
    const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    g.position.copy(dir.multiplyScalar(minDist + Math.random() * (maxDist - minDist)));
    group.add(g);
  }
  return group;
}
