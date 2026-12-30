# Opening sequence: loader → fly-in with no black gap, and a new loading screen

Status: DRAFT (2026-12-30). Owner: "the loading screen should not be clearing if it is black afterwards … the cinematic
… skips … how do we get the opening of this app perfect … use Kling to develop a new loading screen … more high tech, the
theme of the worlds and the lore."

## 1. What happens now (measured in a real headless browser at 412×915, main @ 85d03552)

| t (s) | what is on screen |
|---|---|
| 0.1 | loader ("Aligning the stars…") |
| 0.4 | the galaxy's first tick fires `onFirstFrame` → the loader starts fading |
| 1.1 | loader gone. The HUD is up. The view is almost black (mean brightness 6.8 / 255): the intro has parked the camera at **3× the resting distance**, so the galaxy is a single dot |
| 1.1 → ~5 | the camera waits for 5 frames under 45 ms, or 4 s. On a phone loading models, frames are never steady, so it is the full 4 s of black |
| ~5 → 15 | the fly-in. It is timed by the clock, so every stall (a model compiling, a texture uploading) jumps the camera forward: the "skipped" look |
| 15.6 | the Observatory opens on top of the end of the fly-in. A "Fusion Core Destroyer — Unlocked!" toast also played over the black stretch |

Root causes, from the code:
1. **The loader lifts too early.** "Galaxy rendered" is the first animation tick with nodes, not the first moment
   anything is visible (App.tsx `liftLoadGate("first-frame")` ← Graph3D tick `onFirstFrame`).
2. **The start pose is too far.** `frameGalaxy(…, isIntro)` puts the camera at `dist * 3.0`, past where bodies read.
3. **The wait is spent in public.** The steady-frame wait happens after the loader is gone, with the HUD on screen.
4. **The flight is wall-clock.** react-force-graph's camera tween uses elapsed time, so a 300 ms stall skips 10 % of it.
5. **Nothing holds the HUD and toasts back** until the flight ends.

## 2. The new opening (one continuous shot, never black)

1. **Loader holds until the galaxy is ready to be seen**: first frame drawn AND the models in view compiled
   (`compileAsync` warm-up already exists) AND 10 steady frames (under 45 ms), or 9 s at most (a slow phone still gets in;
   the 12 s safety timeout stays).
2. **The loader hands off into the flight**: its last beat is a push forward into light (§3). The flight starts the
   moment the loader starts fading, under it, so there is no frame where neither is showing.
3. **Closer start**: 1.8× the resting distance (not 3×), with the galaxy already filling a third of the screen, then
   the swoop down to the resting view. Tuned by screenshot, not by reasoning.
4. **Our own flight, frame-stepped**: a small camera tween in the tick that advances by `min(dt, 1/30 s)`, so a stall
   slows the flight for an instant instead of skipping it. Hard cap at 2× its planned length, then it lands.
5. **HUD, toasts and the Observatory wait**: the HUD fades in over the last 600 ms of the flight; held toasts
   (unlocks like the Fusion Core Destroyer) and the Observatory come after, as today's first-run calm queue already does.
6. **Reduced motion**: the loader is a still image, the galaxy fades in at the resting view, no flight, no push.
7. **Lite mode / init error / recovery** paths unchanged.

Done when: in a real browser at 412×915 and 1440×900, sampling every 100 ms, **no sampled frame between the loader
and the resting view is darker than the loader**, the flight's camera path has no step larger than 3 % of its length,
and the HUD is not visible before the flight's last 600 ms. A test pins the frame-stepped tween (a stall never
advances it more than 1/30 s).

## 3. The new loading screen (Kling)

**Look:** the threshold of Soumaya's universe. Deep indigo space. A ring of faint gold sigils (the Gate's language, no
readable text, no logos) slowly turns around a dark sun-core; fine particle threads (memories) drift inward and
connect into a constellation; at the end the camera pushes through the ring's centre into warm light. High-tech but
calm: thin holographic lines, no flashing, no faces, no ships we don't own.

**Assets to generate (asking before spending credits):**
- Video, portrait 9:16 (phones) and landscape 16:9 (laptops): `kling-video-v3_0`, 1080p, **8 s**, no audio,
  **2 variants each** = 4 videos. I pick the best by eye (sending you the frames), then we can re-roll once if neither is right.
- No still poster needed from Kling: the poster is the video's first frame, extracted.

Prompt (both ratios):
> Slow cinematic shot in deep space, indigo and black. In the centre a dark glowing sun-core with a soft amber corona.
> Around it, a large thin ring of faint gold holographic sigils slowly rotates; no readable letters, no logos.
> Hundreds of tiny luminous particles drift inward from the edges along curved paths and link into a delicate
> constellation web of thin light lines. Calm, reverent, high-tech, elegant, subtle film grain. In the final two seconds
> the camera glides forward through the centre of the ring into warm golden light. No people, no spaceships, no text,
> no flashing.

**How it ships (weight matters: it is the first thing downloaded):**
- Re-encoded here with ffmpeg to H.264 MP4 + WebM, 720p, ≤ 1.2 MB each, poster ≤ 60 KB WebP. Served immutable,
  cached by the service worker.
- The poster shows instantly (inline in `index.html`'s loader, so it appears before the JS bundle). The video plays over
  it once it can play through. The loop is the first 6 s; the last 2 s (the push into light) play once, as the hand-off.
- Data Saver / 2G / reduced motion: poster only, never the video.
- The text stays: one short line under it ("Aligning the stars…"), legible on the art (a soft dark scrim behind it).

## 4. Not in this spec (next, measured first)

**Rendering by where you are** (far / mid / close / focused on a planet / beside Soumaya / inside each world): a
measured audit (draw calls, triangles, what is visible and what is wasted at each position, on phone and laptop sizes)
becomes its own spec with a fix list. Starts after this one ships; it must not hold up the opening.

## 5. Owner decisions

- **O1.** Approve the plan in §2. (Recommended.)
- **O2.** Approve generating 4 Kling videos (§3, 8 s each, `kling-video-v3_0`, 1080p) from the 239 credits. I don't know the
  exact credit price per video until the first job; I stop and report if 4 would cost more than about half the balance.
- **O3.** The look in §3, or change it (e.g. Eternity's halo instead of the ring, or a world's gate).
