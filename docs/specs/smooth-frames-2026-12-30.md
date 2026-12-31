# Smooth frames — fewer skips and freezes on phones and ordinary computers

**Status:** built 2026-12-30 (owner: "get it to the point where it's loading good … we can't be having these skips and
freezes … Definitely not on the phone either"). Follows `startup-speed-2026-12-30.md`.

## How it was measured

A local server with a seeded 600-memory brain (the app loads 300 bodies and about 510 lines). Headless Chromium
draws with a software GPU, so its frame rate means nothing on its own. These numbers don't depend on the device:

- **Main-thread JavaScript per frame**, from a CPU profile mapped back to the source, at normal speed and with the CPU
  slowed 4× to stand in for a phone.
- **Draw calls** per frame, from the renderer's own count and from counting `drawElements` calls.
- **GPU uploads**: buffer bytes per frame, and texture uploads and shader links over time, by wrapping the WebGL calls.
- **Movement**: how far bodies move per 60 Hz frame (`makeOrbitSystem` over the brain's real graph).

## What was found, and the fix for each

| # | Found (measured) | Fix | After (same measurement) |
|---|---|---|---|
| 1 | **Every visible line was refitted and re-uploaded every frame.** A line's tube is rebuilt on the CPU (30 × 7 vertices + bounding sphere + 2 buffer uploads) when its ends move more than 0.12 world units. 268 of 300 bodies move more than that every 60 Hz frame, so nearly every line refitted every frame, even where that drift is a tiny fraction of a pixel. 603 KB of buffer uploads per frame. | `tubeSync.ts`: with the camera's distance known, the thresholds are in **screen pixels** (refit at once past 0.75 px, near band 0.35 px; the world-unit floors stay), and the backstop refits a resting line once per window, not on every frame inside it. A line whose width changes (a pulse) still refits at once. | Buffer uploads: **603 → 144 KB per frame**, then **0** at the resting view (with fix 4). |
| 2 | **A second full render every frame.** `sf-nebula-traveller.glb` (a drifter) has a glass material (`transmission`). In three.js any visible transmission material re-renders the whole opaque scene into a multisampled half-float target and rebuilds its mipmaps, every frame (the same trap `sun.ts` already closed for the Sun). 4 clears per frame instead of 2. | `gltf.ts` `stripTransmission` (see-through, keeps its alpha and reflections), applied through a new per-file fix-up that runs **before** the warm-up compile, so it costs no second compile. | Clears per frame **4 → 2**; the extra target is gone. |
| 3 | **Bunched texture uploads when a model arrives.** The Station's 13 textures of 1024² went up within 2–3 frames when it appeared (~20 s in); the ship, comet and visitor craft did the same. Each 1024² upload plus mipmaps takes several ms on a phone. | The home warm-up (`setModelWarmUp`) now also uploads a new model's textures **one per frame** (`uploadTexturesOverFrames` + `renderer.initTexture`) before the model is handed over (still capped at 3 s). | Station textures: one per frame (~80 ms apart in headless), none bunched. |
| 4 | **Packets kept being sent at the far view.** The ambient "idle pulse" emitted up to 15 packets at a time on random lines without checking Calm's packet rule, and nothing re-decided Calm when the fly-in pulled back. At the resting view 129 packet meshes = 129 draw calls. | The idle pulse follows Calm's rule (none from the whole-galaxy view, only on allowed lines). The fly-in's landing asks for one digest, and the half-second check also re-decides when the camera crosses the whole-galaxy distance. | Packets at rest: **129 → 2** (the 2 are Soumaya tending a memory). |
| 5 | **Invisible lines drawn at the far view.** At the resting view every one of 230 drawn line tubes was ≈0.02 px wide: invisible, but each was a draw call. | `calmLines.ts` `farViewTiers`: in Calm's whole-galaxy view, lines thinner than **0.25 px** on screen are hidden. Wider lines keep the earlier look exactly. "All" is unchanged. | Draw calls at rest: **≈506 → ≈150**. Lines still drawn: 49 at 6,000 units, 66 at 3,500. |
| 6 | **Pointer check over everything, every 50 ms.** The library ray-tests the whole galaxy (≈2,200 objects, line tubes included) about every 50 ms to know what the pointer is over, even with the pointer still and on phones, which have no hover. ≈5 ms a frame at phone CPU speed. | Lines opt out of raycasting (nothing hovers or taps a line). `hoverGate.ts`: the force-graph group's own raycast walks its children only while the pointer is in use (and 1.5 s after), and hands back the last hits while it rests. The library's switch isn't reachable through react-force-graph's ref, so this goes through three.js's own "return false stops the walk" rule. | Raycasting gone from the resting profile. **A tap on a body after 6 s of rest still opens its Details** (checked on an emulated Pixel 7). |

**Overall, at a phone's CPU speed (4× slowed), resting view:**
- Main-thread JavaScript per frame, leaving out the software-only video upload: **≈60 ms → ≈32 ms**.
- Draw calls: **≈500 → ≈150**.
- Buffer uploads: **603 KB → 0 per frame**.

At normal speed the software-GPU frame rate rose from 8.3 to 13.3 frames per second after fix 1 alone.

## Not changed (and why)

- **The Regard's video texture.** Uploaded on each new video frame. In software GL it's the largest JS item, but Chrome
  copies video frames GPU-to-GPU on real hardware. Leave it unless a phone shows otherwise.
- **The resting camera distance.** The fly-in lands about 129,000 units out on this brain, framing the farthest body.
  This is the known "galaxy ends small" item in CLAUDE.md. It's a look decision, left for after the owner judges the
  opening; fix 5 makes it cheap either way.
- **`updateMatrix` over node children** (≈3 ms a frame at 4× CPU). Freezing decorative children's matrices is possible
  but touches every node object's animation, so it's for a later pass if a phone still shows it.
- **Large model files** (first-visit download): still the Muse slimming task.

## How it is checked

- Unit tests: `tubeSync.test.ts` (pixel thresholds, once-per-window backstop, world floor kept close up),
  `calmLines.test.ts` (`farViewTiers`), `gltfSmooth.test.ts` (textures one per frame, glass → transparency),
  `hoverGate.test.ts` (walks while in use, hands back hits at rest, keeps walking while pressed, dispose).
- The measurement scripts above, rerun after each fix (numbers in the table).
- The owner's phone and laptop: does the galaxy stay smooth at rest, while orbiting, and when the Station appears about
  20 s in? Added to Pending Validation in CLAUDE.md.

## Round 2 — what the owner's phone showed after the deploy (2026-12-30, owner: "fix all of it yourself")

The owner sent three screenshots and a 67 s recording from the live app. Measured from the recording, then fixed:

| # | Seen on the phone | Cause (how it was found) | Fix | Measured |
|---|---|---|---|---|
| R2-1 | **The Sun flashes.** Held still near the Sun, the disc and its halo step between two looks. | The left-half brightness of every frame is exactly 48 or 73 (0–255), never between, switching irregularly: nothing fades, two renders alternate. The disc was lit PBR (texture + an emissive copy of it), so it added whatever the scene's lights did — including the six-light star pool, re-pointed at the nearest stars every 6 frames — and the bloom pass (three's default 1 % knee: a near step) amplified each change into the halo. Not reproduced headless (the test brain has no stars near the Sun); two other causes were ruled out by measurement (focus dim and flare fade, a 3 % light change moves the disc 1 %). | `sun.ts` `unlitSunMaterial`: the sun's materials become unlit (`MeshBasicMaterial`, which no light reaches), with a gain (3.2) and a per-channel lift matched to today's look. `bloom.ts`: knee 0.01 → 0.12. | Disc centre colour (0–255) before / after: **(255, 210, 62) / (255, 201, 59)**. A light change can no longer reach the disc. |
| R2-2 | **Lines as thick flat bands**, and a two-frame **teal wash** over the whole screen while orbiting. | The 4 px cap was set at digests, from where the camera was then. A camera moving without a gesture ending (orbiting close, a follow) met lines still carrying their far-away width; one passing through the camera fills the screen. | `calmLines.ts` `frameLineWidth`, applied in `linkPositionUpdateCb` **every frame** in every lines mode: width ≤ 4 px at the line's nearest point to the camera now (judged 30 % nearer for curvature); a line within 2 units of the camera is not drawn. | Unit test: at 10–1,000 units a 30-unit line is ≤ 4 px. |
| R2-3 | **The tapped planet drawn as cubes and steps** (A1's planet look). | The jagged silhouette means vertices moved, not colours. The planet shader built `gl_Position` through world space (`projection * view * (model * p)`), carrying the body's world position (thousands of units) through the vertex maths; the phone's GPU did that at reduced precision and snapped vertices to a coarse grid. Headless (full precision) never showed it; three's own materials use camera-relative maths, which is why every other body looked right. | `proceduralPlanet.ts` vertex shader: `modelViewMatrix` (camera-relative) for the position; the view vector is passed camera-relative too. Fragment shaders unchanged. Also fixes the worlds' planets (same shader). | Headless renders of a planet, moon, giant and ringed gas giant unchanged by eye. The phone is the real check. |
| R2-4 | **"ROUGH DAY" / "THE COSMIC BURDEN OF WEALTH" huge over a close-up.** | A sector title showed whenever the camera was far from *that hub*; framed close on another memory, every distant hub still counted as far, and its title scaled to map size. | Titles need the camera itself pulled back (distance to its target > 2,600 = Calm's whole-galaxy distance, ±200 band). | Visible titles with a planet framed close: **0 of 5** (camera 64 and 113 units from its target); the whole-galaxy view still shows them. |

Not changed: names at their 28 px cap (the R3 maximum) can still look large on a phone; tuning that is a look decision
for the owner. The phone's frame rate close to the Sun (14–16 per second in the recording) is helped by R2-1 (an unlit
material is cheaper than two PBR layers) but not otherwise addressed here.

## Round 3 — the Sun still flickered, "more on anything going closer to or away from the sun" (2026-12-31)

| # | Seen | Cause (how it was found) | Fix | Measured |
|---|---|---|---|---|
| R3-1 | Less flicker after R2-1, but still there, strongest while the camera moves toward or away from the Sun. | The Sun model is a core sphere (radius 771.6 in the test brain) and a see-through shell 1 % outside it (779.3): 7.7 units apart. The camera's depth range runs from 0.1 to ≥ 30,000 units, so the depth buffer's step at distance *d* is about d²/(0.1·2²⁴): past ~4,000 units from the surface the step is larger than the gap, and the shell wins or loses each pixel by rounding. The pattern changes with every step closer or away — the flicker — and the two exact brightness levels in the first recording were "shell showing" vs "shell hidden". Not seen before because earlier checks held the camera still (the pattern is fixed then). | `sun.ts`: the unlit shell material gets a polygon offset (`SHELL_DEPTH_OFFSET` = −1, −4), a few depth steps toward the camera at any distance. Same offset on the planet look's air shell (`proceduralPlanet.ts`, 3.5 % outside the body; the worlds hang those planets thousands of units out). | Sun rotation frozen, camera stepped 3 units at a time at ~7,000: disc brightness 202.7–204.2 with 1.6–3.8 change per step → **202.3 on every step, ≤ 0.15 change** (real build). |
