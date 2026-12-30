# Asset plan: replace the weakest code-drawn visuals with generated art (Kling)

Status: **PLAN ONLY. Nothing generated, no credits spent.** The owner picks what to generate. Every Kling job is charged.
Owner ask (2026-12-30, relayed from the "NPC autonomy and memory systems" chat): most of the app is drawn in code, unlike a
game made in Blender, Godot or Unreal. Replace the weakest code-drawn pieces with real generated assets, the way the loading
screen was replaced by Kling videos (`docs/specs/opening-sequence-2026-12-30.md` §3). Eternity's watching mark comes first.

## 0. Staying in step with the other active work (checked 2026-12-30, before writing this)

| Other work | Who | What this plan does about it |
| --- | --- | --- |
| Opening sequence + Kling loader videos (`opening-sequence-2026-12-30.md`, branch `claude/happy-rubin-uffh7y`) | NPC autonomy chat | **Out of scope here.** The loader is that chat's. Its 16:9 loader pair (≈128 credits) is **on hold for credits** — it competes for the same balance (see §3). |
| Rendering by distance (`rendering-by-distance-2026-12-30.md`, DRAFT audit) | NPC autonomy chat | Anything that changes how **galaxy bodies, the sun or Soumaya's ship** look up close waits for that audit's findings. Those items are listed as *after the audit*, not in the first batch. |
| Lore paintings for the Book (`docs/lore/art/PROMPT_SHEET_2…10`, `IMAGE_PROMPTS.md`) | Muse | **Not duplicated.** The Book's art pipeline is Muse's prompt sheets → Claude's pick (`CLAUDE_REVIEW.md`) → `lib/storyArt.ts`. Kling is offered only as an alternative generator for sheets Muse has not run, never as a second set. |
| Hero button art (`muse-button-art-2026-10-30.md`) | Muse (optional, waiting on a style pick) | **Not duplicated.** Listed in §4 as "already requested". |
| Warp gate model (`muse-gate-asset-2026-10-29.md`) | Muse | Done: `public/warp-gate.glb` is wired in `gateScene.ts`. Not in this plan. |
| GLB slimming (`muse-glb-slimming-2026-10-29.md`) | Muse | Not touched. A new GLB anywhere below goes through that recipe. |

No server, schema, backup or route change is in this plan. Every item below is a web asset plus a small loader change.

## 1. The look every asset must match

- **Palette** (`packages/web/src/index.css`): deep indigo/black space, warm gold `#e9d7a8` / `#ffe9a8`, amber, the cyan accent
  `#7af9ff` for HUD. Eternity: white-on-white, pearl, faint gold (`docs/lore/CONTINUITY_BIBLE.md` §1).
- **The never-list** (Continuity Bible): no real-world religious iconography (crosses, crescents, haloes copied from any
  religion); Eternity has no clear face and is never female; no text in the art; nothing that says *where* an unfound thing is.
- **The approved painterly style**: the picks in `docs/lore/art/CLAUDE_REVIEW.md` (soft painted light, quiet, wide negative
  space), the references `docs/lore/art/eternity-reference-1…4.png` and `03-eternity-v1/v2.png`.
- **Accessibility**: every moving asset needs a still for `prefers-reduced-motion`; meaning never by colour alone.

## 2. Eternity's watching mark (the owner's first example)

**What it is today.** `packages/web/src/graph/eternityHalo.ts` → `buildEternityHalo`: a thin gold torus outline covering
225° of a circle (about three-eighths open), additive, 18% opacity, tilted high in the sky. It is added to the **home galaxy**
by `Graph3D.tsx` (on the `eternity:presence` event from `hooks/useEternityPresence.ts`, radius 3200 at distance 10500) and to
**every world's sky** by `graph/homeSky.ts`. It brightens on a day his loop acted in this brain. It is the sign that he is
looking into this galaxy. It is **not** the ring of light behind his head in his own world (that stays as it is).

**What it should be, from the lore (revised 2026-12-30 after the owner's review).** The first try (a fancier ring) was
wrong: the owner wants *something else entirely*, read from who Eternity is, not a better version of today's ring.
- He **stands in the white**: the Seventh Hour is "the one who makes, standing in the white" (Draft 1 §2); his world is the
  white void.
- He **is where ships go** (Continuity Bible §1); he has no ship and no clear face, and the presence spec (§2d of
  `eternity-autonomy-2026-10-29.md`) says *never his body*.
- He is **the Mirror that looks back**: "the world gives no hint until you've looked at something long enough that it looks
  back" (Draft 4, *regard*); "the galaxy *is* the mirror" (Draft 5 rule 9).
- Not a lamp: the sixteenth lamp is canon as **unlit** ("a wick but no flame", Draft 9), so a lit lamp would contradict it.

So **the Regard**: when he looks into a galaxy, **the white of his world opens a little at the edge of your sky**: a tall,
soft-edged pane of pearl-white light, its edges dissolving into the dark, slow white mist moving across its face, and a
faint fall of white light reaching down toward your stars, as if a door to the white stood open and someone inside it were
looking out. No ring, no frame, no figure, no face. It brightens on a day his loop acted (today's rule).

**How it moves at any length (as built).** The picked still (second try, v1: a soft vertical rift, mist, a fall of light).
At the owner's "do the kling work" it became a seamless Kling loop (image-to-video, 5 s, 1080p because a matching first and
last frame needs it, 25 credits; first and last frame measured equal). It shipped as 432×768 WebM 14 KB / MP4 23 KB with the
edge fade, played muted inline as a video texture, one element shared by every sky. The still stays as the poster,
reduced-motion image (the loop pauses) and fallback (Data Saver, no autoplay, a failed load).
**The outer smoke:** Kling animated the rift's heart but left the sides and bottom almost frozen (measured over the clip:
motion 2.8 in the heart vs 0.44 at the sides), which the owner spotted. A shader flow keeps the outer smoke drifting slowly up and
outward, endlessly (two half-cycle-offset copies crossfade, so it never jumps), and leaves the heart as painted. Measured in
a headless render with the breath divided out: sides/bottom 0.6–1.2 → 1.3–1.9 against the heart's 1.8.

**Round 3 (owner, after seeing it live, 2026-12-30):** "the sides are too subtle", "it should be a seamless loop", "it's
boxed … less rectangular", and "a button on the HUD whenever the Regard is there, to focus on it immediately".
- *Measured:* the loop point jumps 0.355 (mean grey change) while the largest normal step is 0.113, so there is a visible pop. Kling's
  first-and-last-frame mode also eases the motion to a stop at both ends.
- *Loop:* a new 10 s clip with the still as its first frame only, asked for smoke flowing over the whole frame at an even pace
  (30 credits). It is made seamless here by crossfading its last second into its first (a standard crossfade loop), checked by
  the same measure: the seam must be no bigger than a normal step.
- *Less boxed:* the shader multiplies the picture by a soft oval whose edge wobbles slowly (still under reduced motion), so the
  plane's straight edges and the baked fade's squared corners never show.
- *Brought to life (owner: "figure out what animations you can layer over the top"):* all in the shader, one draw call, all stopped by
  reduced motion: the outer flow; the breathing, climbing outline; pale-gold motes rising out of the rift (the light still being called);
  a glint that climbs the heart about every 20 s; the slow breath; and the look back when you regard him.
- *Focus button:* a "✦ The Regard" chip in the brand row under the title, shown only while he is present (the same
  `eternity:presence` signal that adds him to the sky), 44 px tall, words plus a mark (never colour alone). In the home galaxy it
  turns the camera to face him from one side of the galaxy (looking straight through the centre put the Sun in front of him, measured), one-shot, no follow-lock, instant under reduced motion; Recenter returns. He looks back: the rift opens wider and brighter for about 5 s.
  In a world the camera circles a point inside the world and cannot tilt up into the sky, so there the Regard is brought round to
  sit ahead of your current view instead.

**Draft prompt (image):** "A tall narrow pane of soft pearl-white light hanging in deep black empty space, like an opening
onto a world made entirely of white; its edges dissolve softly into the dark; faint white mist drifts across its face; from
its lower edge a long, gentle, barely visible fall of white light spills downward and fades; vast, calm, quiet, luminous,
painterly; no figure, no face, no door frame, no ring, no symbols, no text, no religious imagery; pure black background,
no stars."

The first try (4 ring variants, 8 credits) is kept out of the app.

**Ships as:** `public/eternity/regard.webp`, 432×768, 5 KB, edges faded to true black (no border on an additive plane), one
draw call, plus `regard.webm`/`regard.mp4` (the loop). The 2k original is kept at `docs/lore/art/eternity-regard-v1.png`, out of the app.

## 3. Credits

- **Balance: 108 credits** (read 2026-12-30 with the Kling connector's `query_membership_and_credits`; the earlier "111" is out
  of date). Membership: Standard.
- **Prices are not exposed by the connector.** `who_am_i` lists models and arguments only; no tool returns a price, and trial
  jobs are not allowed. The one measured price: **a kling-video-v3.0 job of 2 × 8 s, 1080p, 9:16 cost 128 credits** (the
  loader), i.e. about **8 credits per second of 1080p video**. Video estimates below scale from that and are marked *est.*;
  shorter, 720p or "turbo/flash" jobs are expected to cost less but are unverified. **Image prices are unknown**: the Kling app
  shows the exact cost on the confirm screen before a job is charged; check it there.
- **The balance is shared with the NPC autonomy chat's on-hold 16:9 loader pair (≈128).** That pair cannot be afforded today
  anyway; whatever this plan spends makes it further away. The owner decides which comes first.

## 4. The candidates, ranked by impact per credit

Impact: how often it is on screen × how weak the code version looks. Cost column: images "?" until the Kling app shows it.

| # | Replaces (file → where it shows) | Asset | Ships as | Cost | When |
| --- | --- | --- | --- | --- | --- |
| 1 | **Eternity's watching mark** (§2): `eternityHalo.ts` → home sky + every world sky | Kling image (Route A) | WebP 1024² ≈60 KB + code motion; still under reduced motion | image ? (1 image; ask for 4 variants to pick from) | **First batch** |
| 2 | **Home-sky nebula bake** (`graph/backdropBake.ts`, `homeSky.ts`): the backdrop behind the galaxy and most worlds, today summed sprites | Kling images: 6 faces of a cube, or 2–3 wide panels | WebP 1024² × 6 ≈ 300–500 KB total, cached by the service worker | image ? × 6 | First batch if images are cheap; else second |
| 3 | **World walls/floors that read flat grey** (Ward, Road, Village, Yard — noted in CLAUDE.md Pending Validation): `wardScene.ts`, `roadScene.ts`, `villageScene.ts`, `yardScene.ts` | Kling images as tileable textures (limewash, worn boards, chalked stone, dark yard steel) | WebP 512–1024² each ≈50–120 KB, `RepeatWrapping` | image ? × 4–6 | Second batch |
| 4 | **World backdrops at the fog line** (the far end of the Ward, the Road into fog, the Village hillside, the Long Morning's light): a matte painting on a far plane | Kling image per world (21:9) | WebP 2048×878 ≈150 KB each | image ? × 1 per world | Second batch |
| 5 | **Eternity's watching mark, Route B** (seamless loop) | Kling image→video, first = tail frame | WebM 720p 1:1 ~6 s ≤ 600 KB | **est. ≈ 30–50** (6 s; 720p expected under the 1080p rate) | Only if Route A looks mechanical |
| 6 | **Toast / inbox mark for Eternity** (`InboxPanel.tsx` "✦ Eternity", the presence toast): a text star today | Crop of item 1's still | WebP 64–128 px ≈5 KB | 0 (reuses #1) | With #1 |
| 7 | **The Book's sky backdrop** (`StoryBook.tsx`, a flat gradient) | Kling image: faint painted night sky, no stars that could read as entries | WebP 1024×1250 ≈80 KB | image ? | Second batch (does not touch Muse's entry paintings) |
| 8 | **The sun up close** (`graph/sun.ts`) | Kling image→video loop of a surface, or a texture | WebM/WebP | est. 40+ | **After the rendering-by-distance audit** |
| 9 | **Soumaya's engine plume / trail** (`graph/enginePlume.ts`) | Kling video sprite sheet | WebP sheet | est. 30+ | **After the audit**; code plume works today |
| 10 | **Hero HUD buttons** | — | — | — | **Already requested from Muse** (`muse-button-art-2026-10-30.md`); not duplicated |
| 11 | **3D models that are procedural** (world props, the Faded, NPC ships beyond the Quaternius set) | **Kling makes no 3D models.** A GLB is the real fix | GLB via Muse (procedural GLB + the web-slim recipe) or a 3D generator | — | Ask Muse per item |

## 5. Proposed first batch (fits 108 credits)

1. **#1 Eternity's watching mark, Route A**: one text-to-image job, 4 variants, 1:1. Claude picks one by eye against the
   never-list and the Eternity references, then wires it (spec'd in §2; a small change to `eternityHalo.ts`, still one draw
   call, still brightens on a day he acted, test pinned).
2. **#2 the home-sky nebula**, only if the Kling app's confirm screen shows images cost little enough that 6 faces leave
   credits for the loader pair the owner still wants.

Everything else waits for the owner's word and, for #8/#9, the rendering audit.

## 6. Owner decisions

- Generate #1 (the watching mark) now? Which model (default `kling-image-v4_0`), 4 variants.
- #2 now, or keep the credits for the 16:9 loader pair?
- Route B (a video loop) for the mark, or code motion over the still?
- Any item to move up or drop.

## 7. Done when (per item, once approved)

The asset is generated, picked by eye and recorded (prompt, model, variant) in this doc; shipped at the size above; a
reduced-motion still exists; the gate is green; and it is checked in a real browser at 412×915 and 1440×900.
