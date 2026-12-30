# Opening sequence: loader → fly-in with no black gap, and a new loading screen

Status: APPROVED by the owner (2026-12-30: "finish the next task"; PR #210 merged first). Kling: one 9:16 job of 2 videos cost 128 credits; the 16:9 pair is on hold (111 left).

Owner: "the loading screen should not be clearing if it is black afterwards … the cinematic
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

**What shipped (owner, 2026-12-30: "they both look real good … randomly whenever I load into the app … it can't never be
the same"; "it'll do that at whatever speed it has to do … if it's a slow loading, it's going to be slow; if it's a fast
loading, it's going to be fast"):**
- Kling generated one 9:16 pair (128 credits). **Both takes ship** (`public/loader/core-a|b.{webm,mp4,webp}`), graded
  to the app's dark, 720×1280, whole 8 s, about 1.5 MB each (above the 1.2 MB aim: a keyframe every half second, so
  steering the speed never stutters). The 16:9 pair is on hold (111 credits left; a pair costs 128).
- **Random, never the same twice in a row:** `index.html` picks the take before the bundle loads (the other one than
  `localStorage["brain.loaderLast"]`), shows its first frame at once, and leaves the pick on `window` so React shows
  the same take (`lib/loaderPace.ts` `pickClip` is the same rule, tested).
- **Never loops; paced by real loading:** `lib/loadProgress.ts` reports how far loading really is (code running 5% →
  brain open 15% → memories in 35% → first frame 55% → steady frames up to 100%). `lib/loaderPace.ts` steers the
  video's playback rate every 200 ms so its position follows that progress, holding back the last 22% (the push into
  the core). It never stops dead while catching up, crawls (≥ 0.0625×) when it is ahead, and holds 0.6 s short of the
  end on a long stall. Once the galaxy is ready the rest plays out in 1.6 s while the screen dissolves (the fade waits
  0.6 s, then 1 s). Measured: fast local load = the whole clip in about 11 s; memories held back 6 s = crawled at 0.12×
  through the wait, then caught up and ended as the galaxy arrived.
- **The galaxy picks up the video's last frame:** the fly-in now starts close on the sun, centred, filling about a third
  of the screen's width (where the video's core is), and pulls back along an arc to the whole galaxy
  (`graph/introFlight.ts`: the pivot moves from the sun to the galaxy's centre, the distance grows geometrically). No
  names or sector titles during the fly-in; the loading screen waits for the sun's real model (or its failure).
- **Fit:** phone portrait fills the screen (cover). Wider screens show the art whole at full height in the middle, sides
  feathered into a blurred copy of itself (no hard bars, never cropping the ring). Checked at 412×915, 1440×900, 360×640.
- **Never static** (owner: "it can't be static … it has to function … for any type of loading speed"): whenever the
  picture is not moving by itself (the video has not arrived yet, or it holds near its end through a very long stall,
  after about a minute), the art breathes: a slow 5 s swell and glow (CSS). Measured with the video blocked: scale
  moved 1.004 → 1.032 → 1.026 across 5 s. The existing safety nets stay: a memories download that stalls past 12 s
  shows the recovery screen (Retry); a galaxy that has its memories but cannot draw within 12 s lifts the loader.
- Data Saver / 2G / reduced motion: the still only. The caption ("Mapping your galaxy…") sits on a dark scrim.

### 3b. Music from the start
Music the owner had not turned off starts with the app (`lib/musicAutostart.ts`): it tries at once and, when the
browser refuses sound before a first touch (every phone browser does), starts on that first tap or key, inside the
gesture. Turning music off is remembered (`music.autoplay`). Data Saver: no autostart.

## 4. Not in this spec (next, measured first)

**Rendering by where you are** (far / mid / close / focused on a planet / beside Soumaya / inside each world): a
measured audit (draw calls, triangles, what is visible and what is wasted at each position, on phone and laptop sizes)
becomes its own spec with a fix list. Starts after this one ships; it must not hold up the opening.

## 5. Owner decisions

- **O1.** Approve the plan in §2. (Recommended.)
- **O2.** Approve generating 4 Kling videos (§3, 8 s each, `kling-video-v3_0`, 1080p) from the 239 credits. I don't know the
  exact credit price per video until the first job; I stop and report if 4 would cost more than about half the balance.
- **O3.** The look in §3, or change it (e.g. Eternity's halo instead of the ring, or a world's gate).

## 3c. Revision after the owner's first look (2026-12-30)

Owner: the laptop showed the phone video; "there was no rotation at all" on a slow load, then the speed "hit out of
nowhere" when it was ready; "if it's a long load … the circle is going slower, and the speed will hit once it knows
it's about to load in … going at a pace all the way up until it loads in".

- **A wide take for laptops and desktops.** Kling made a 16:9 pair from the same prompt (128 credits, approved by the
  owner). Landscape screens (`min-aspect-ratio: 1/1`) show `wide-a|b`, filling the screen; portrait screens keep
  `core-a|b`. The random pick and "never the same twice" rule are shared, so take A is take A in both shapes.
- **Always turning.** While loading, the ring turns at a pace set so the turning part lasts about as long as loading is
  expected to take (from progress so far): never below 0.25× (visible), never above 1.6×. A longer load turns slower.
- **No sudden hit.** The rate changes by at most 1.2× per second (`slewRate`). Once the galaxy is drawing and is due
  within a few seconds the pace no longer drops; at ready it builds to about 1.3× over half a second and the clip ends
  about 1.8 s after ready (was: up to 16×).
- Measured (simulation): a 10 s load turns at 0.62× throughout; a 20 s load at 0.30×; both end 1.8 s after ready. In
  a real browser at 1440×900 with the memories held 8 s: the wide take played, 0.25–0.49× while loading, built to
  1.24× after ready, ended as the screen faded.

