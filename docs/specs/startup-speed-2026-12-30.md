# Startup speed, the lag prompt, the opening cinematic and the stars

**Status:** APPROVED by the owner 2026-12-30 ("Approve and build": S1 "Not now" kept 14 days, S2 about 15% of stars twinkle).
**Owner's words (2026-12-30):** "every time I log into the app, no matter if I'm on a computer or a phone, I still get that
warning … switch to performance mode … due to lag being detected"; "I never see the cinematic opening, because it's just
too much lag and too slow when it opens"; "stars probably don't flicker as much … maybe some of them need to flicker and
some of them need to not."

## What was measured (2026-12-30, local server, a 1,000-body brain; the app loads 300 bodies / 417 lines)

Headless Chromium draws with a software GPU, so its frame rate (1–7 fps here) says nothing about a real phone or
laptop. The counts below do not depend on the device: they are what the app asks every device to do.

| What | Measured | Why it matters on a real device |
| --- | --- | --- |
| Draw calls per frame | **≈1,400** (903 sphere meshes ≈ 3 per body, 418 line cylinders = one per line, 33 sprites, models) | Phones are comfortable at a few hundred. This alone can keep a phone or an integrated-GPU laptop under 24 fps all the time. |
| Shader programs compiled **after** the galaxy first appears | **9 at the first frame → 22 at 6 s → 44 at 14 s → 51 at 47 s** | Each new program compiles on first use and stalls the frame: typically 50–300 ms on a real GPU. Most land between 2 s and 14 s. |
| Model and texture work after the first frame | draco + basis decoders and 6 textures at 6 s, `space_station_3.glb` (3.8 MB) at 20.7 s, more textures at 25 s, the visitor ship at 43 s | Each decode + upload is a stall. |
| Geometries alive | **224 → 622 over a minute, still climbing** (+≈15 every few seconds, with Calm and with All) | A leak: memory and frame cost keep growing the longer the app is open. Not from calm lines (same with All). |
| When the lag prompt measures | arms when the galaxy first draws (≈1 s), waits 5 s, then asks after three 2-s windows under 24 fps | Its window (≈6–12 s) sits exactly on the shader and model stalls above. "Not now" is remembered only for the browser session, so every new login can ask again. |
| When the cinematic plays | starts on the first drawn frame (≈0.9 s), lasts 3.2 s by the wall clock | It plays while the loading screen fades and while the first, heaviest frames compile 9 shaders and upload ≈520 textures. A 3.2 s tween over a few long frames is seen as a jump: the fly-in is effectively invisible. |
| The automatic quality controller (Auto mode) | already exists (`adaptiveController.ts`) and steps quality down from measured cost | The prompt runs separately and fires before the controller has had a chance to act. |
| The stars | twinkle is already tiny (a 12% swing, one to three minutes per cycle). Computed: star sizes come out at 0.1–1.9 px and are floored to **1 px**; the whole sky turns 0.004 rad/s ≈ **4 px/s on a 900-px laptop screen, ≈12 device px/s on a phone** | A 1-px dot with no smoothing jumps from pixel to pixel as the sky turns: that is shimmer, which reads as flicker. Thousands of them crawl at once. (Not pixel-measured: the Observatory and the welcome card covered the sky in headless captures.) |

## Plan, in the order I would build it

1. **The lag prompt asks only when it is true and nothing else helped.**
   - It is only offered once the automatic controller has already stepped quality all the way down and frames are
     still under 24 fps, measured after startup work is done (the cinematic has finished and the deferred model loads
     have landed, or 30 s, whichever comes first).
   - "Not now" is remembered **on the device for 14 days** instead of for the session.
   - An explicit Quality pick in Settings is never second-guessed more than once per 14 days either.
2. **Compile behind the loading screen, not after it.**
   - While the loader is still up, compile the galaxy's known materials (`renderer.compileAsync`) and upload its first
     textures, so the stalls happen before you see anything move.
   - Target: **≤ 5 new shader programs after the first visible frame**, down from 42.
3. **You see the cinematic.**
   - It starts only once frames are steady (5 frames in a row under 40 ms, or after 4 s at most), not on the first frame.
   - The Observatory waits for the cinematic's real end (an event) instead of a 3.4 s timer from data arrival.
   - Reduced motion: unchanged (no fly-in).
4. **Fewer draw calls.**
   - Hidden lines in Calm stop being drawn at all (set the line object invisible; no object is rebuilt). With Calm at
     a hub that alone removes ≈400 draws.
   - Find what the three spheres per body are, and merge or skip the ones that cannot be seen at that distance (for
     example a glow shell on a body that is a few pixels wide). Measured first; target **under 600 draw calls** for this
     brain at the default view.
5. **Fix the geometry leak.** Find what creates ≈15 geometries every few seconds without disposing them. Target: flat
   after the first minute (measured over 3 minutes).
6. **Calmer stars, some steady, some twinkling** (the owner's idea):
   - No star is drawn smaller than 1.5 px; a star whose true size is smaller is drawn fainter instead, so its brightness
     stays the same overall but it no longer jumps between pixels.
   - About 85% of stars are steady. About 15% twinkle gently (a soft swing over 4–10 s, not a flash).
   - The sky's slow turn is halved.
   - Reduced motion: no twinkle and no turn.
   - The Milky Way's star dust gets the same size floor.

## Not in this plan

- Slimming the big model files (Muse task, already filed: `docs/specs/muse-glb-slimming-2026-10-29.md`).
- Instancing every body into one draw (a larger rebuild of `nodeObject`; only if step 4 falls short of its target).

## How it is checked

- The same three scripts, rerun after each step: the draw-call breakdown, shader programs per second after first frame,
  geometries over 3 minutes. Numbers recorded here.
- Unit tests: the prompt's new rule (never before the controller's lowest step, never after "Not now" within 14 days),
  the cinematic's steady-frames start, the star size floor and the steady/twinkle split.
- Screenshots at 412×915 and 1440×900.
- The owner's own check on the phone and the laptop: does the prompt stay away, is the cinematic seen, do the stars
  feel calm. Added to Pending Validation in CLAUDE.md.

## Open for the owner

- **S1:** "Not now" remembered for 14 days on the device. Longer, or forever?
- **S2:** about 15% of stars twinkling, gently. More or fewer?

## As built (2026-12-30)

All six steps are built. Measured on the same local brain, headless Chromium with software GL (so frame rates are not
meaningful there; the counts and timings below are).

| Step | What changed | Measured |
| --- | --- | --- |
| 1. Lag prompt | `lib/perfMonitor.ts`: "Not now" kept on the device 14 days (`brain.perfOfferDismissedAt`); a low streak offers only when the automatic controller is already on its cheapest step (or a fixed quality was picked). App arms it only after the galaxy's "startup settled" signal (`lib/startupSignals.ts`). The automatic controller also no longer samples before then, so load-in stalls cannot step quality down and save that lower step for the next launch. | Startup settled at 26.0 s (was: measuring from about 6 s). No prompt in any run. |
| 2. Compile off the frame | `graph/gltf.ts`: every loaded model's materials are compiled with `renderer.compileAsync` before the caller receives it (`setModelWarmUp`, set by the home galaxy only while it is visible; at most 3 s; a failure never holds a model back). Changed from the plan: no blanket compile behind the loader, because most programs come from models that arrive after it. | Not measurable in software GL (shader compiles there are synchronous). To judge on a real device. |
| 3. Cinematic | Posed on the first frame, started after 5 frames in a row under 45 ms (or 4 s at most); controls stay locked until it ends; the Observatory waits for its end (+0.6 s, at most 12 s). | Loader gone at 2.3 s, cinematic ran 4.4 → 8.1 s (it used to start at 0.9 s, under the fading loader). |
| 4. Draw calls | In Calm, a hidden line's object is invisible (no rebuild); packets ride only on full lines, at most 24 (most active first), none from the whole-galaxy view. All keeps the earlier look. | Whole-galaxy view in Calm: **≈1,450 → 589–637** draw calls. ≈900 of the old calls were line packets (this brain's memories were all recent, so every line carried two). All: unchanged (≈1,440). |
| 5. Geometry leak | It was three-forcegraph's packets: a new geometry + material per emitted packet, never disposed on removal. Packets now come from a small cache of meshes per (width, colour), with widths in half steps and the flash in quarter steps. | Renderer geometries over 40 s: **504 → 687 before, 492 → 495 after** (the 3 are one model loading). |
| 6. Stars | Floor 1.5 px, dimmed to the light of the old one-pixel dot; 15% twinkle softly (4–10 s), the rest steady; the sky turns at 0.002 rad/s (half); reduced motion: no twinkle, no turn; the Milky Way dust has the same floor. | Total sky light in the same crop: 723,793 before vs 723,446 after (−0.05%). |

Not done: the pre-existing `THREE.Color: Alpha component …` console warnings come from `graph/subAgents.ts` (fleet
craft colours), not from this work; harmless.
