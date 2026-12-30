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
