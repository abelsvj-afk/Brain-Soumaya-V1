# Rendering by distance and focus, and what to replace with generated art

Status: **APPROVED by the owner 2026-12-30 ("i approve minus the sun one"), the recommended answers to §6, without A2 (the
Kling sun loop) and R4 (the far-sun glow).** Building in the §5 order, R1–R3 first.

Owner (2026-12-30): "figuring out the rendering for … how things render on screen when you're at a certain distance,
when you're up close, when you're focused on things, when you're focused on a planet, when you're up close to Soumaya …
or any of the worlds." Later the same day: the audit is also to find **which code-drawn things we could generate and
replace**, the way the loading screen was, including the things you travel through, tap and focus on.

Companion plan: `docs/specs/asset-plan-2026-12-30.md` (the other chat's Kling asset plan; Eternity's watching mark is
already built from it). This audit does not repeat that plan. §4 below adds what the screenshots showed and settles the
two items that plan left waiting on this audit (#8 the sun, #9 her engine flame).

## 1. How it was measured

Local test brain, 300 memories (the owner's has about 260), headless Chromium with software rendering, at a phone size
(412×915) and a laptop size (1440×900). Galaxy states were reached through the app's own measuring hook (camera distance,
focus on a memory) and the Focus button for her ship. Every one of the 15 worlds was entered (all load, 0 reloads) and
flown to one of its "Fly to" places on the phone. Screenshots are kept out of the repo (scratch). Frame rates from
software rendering mean nothing and are not reported; draw calls are.

Memory distances from the galaxy's centre: median 9,518, 90th percentile 18,508, farthest 30,896, orbit ring 31,322.

## 2. What the screenshots show

### The home galaxy

| State | What it looks like | Draw calls (phone / laptop) |
| --- | --- | --- |
| **Whole galaxy** (resting view after the fly-in, Recenter) | **Nearly empty on both screens**: the sun as a small flat yellow disc, a faint arc, memories as tiny dots. | 581 / 558 |
| Zoom toward the centre (4,000 → 1,500 units) | The sun fills the screen; **no memories in view**. Zooming in from the resting view heads into empty space beside the sun. | 230 → 46 / 326 → 121 |
| Up close (350 units from the centre) | Black: nothing there. | 28 / 46 |
| **Tap a small memory** (a moon) | A plain white ball with stamped crater circles: reads as a toy, and small on screen. | 58 / 183 |
| **Tap a big memory** (a giant) | Fills about 40% of the screen, **seen from its dark side**: almost black. | 109 / 244 |
| **Follow her ship** | Laptop: the ship is sharp, lit and well sized, but **two memory names right beside the camera are drawn huge and blurred across the top**. Phone: the ship is small in the middle. | 265 / 35 |

Why, from the code (`graph/Graph3D.tsx`):
1. **Whole galaxy too small.** `frameGalaxy` backs the camera off to fit the farthest memory *and* the orbit ring, with
   margin. On the phone the camera ends about 134,000 away: the median ring covers about a third of the screen width and
   every body is under a pixel. On the laptop about 88,000: the median ring covers about a quarter of the height. A few
   far memories set the zoom for everyone.
2. **Zooming in goes nowhere.** The resting view looks at the **average position** of the memories, which sits in empty
   space beside the sun, so pinch-zoom heads there.
3. **Tap = fixed distance.** `flyTo` always stops 115 units away, whatever the body's size (bodies are about 2 to 16
   across, `nodeObject.ts` `SIZE`): a moon is about 4% of the screen height, a supergiant about 25%. It keeps the camera's
   current direction, so if the sun is behind the body you arrive on its night side.
4. **Names near the camera are not capped.** Labels are sprites sized in world units; nothing limits how big one gets on
   screen when the camera passes close by.
5. **The sun far away** draws as a flat disc (no glow, no surface) once it is small on screen.

### The worlds (phone, entered and flown to a place)

- **Planets and big bodies read well**: the Station's lava and Quaternius planets and Scale's bodies (the shader planets
  from 2026-10-31) are sharp and lit at their stand-off distances.
- **The story worlds read as blockouts**: the Ward's cots are boxes and a mannequin; the Long Morning's leaves a flat
  white sheet with gold lines; the Village a green plane and a dark strip; the Unlit Hulls grey tiles and crates; the
  Siege a table and white crescents; Quiet/Archive pale grey slabs with almost no contrast. They work, but look unfinished.
- **Her engine flame washes out over bright floors**: in the Siege, the Unmade Hour and the Station the trail becomes a
  long solid white or blue beam.
- **Overlays cover the scene**: up to three "Something glimmers…" cards, unlock banners and the inbox toast cover the top
  third of a phone. Not rendering, but it decides how much of a world you can see (worth its own pass).

## 3. Rendering fixes (code only, no credits)

| # | Fix | Where | Effect |
| --- | --- | --- | --- |
| R1 | **Frame the whole galaxy by most memories, not the farthest.** Fit the 90th-percentile distance; the few beyond sit just off screen. Look at the sun (the galaxy's real centre) instead of the average position. | `frameGalaxy` | Worked out from the data: phone camera about 134,000 → 79,000 (the median ring from a third to over half the width); laptop 88,000 → 52,000. Pinch-zoom then heads into the galaxy. It is also the shot the opening fly-in lands on. |
| R2 | **One focus size.** Stop where the tapped body fills the same share of the screen (about a fifth of the height) whatever its size, and swing to its **sunlit side** when the camera would arrive on the night side. | `flyTo` | Every tapped memory looks deliberate; no black arrivals. |
| R3 | **Cap names on screen**: a name never draws taller than a set pixel size (about 28 px), and names of bodies inside the camera's near zone fade out. | label loop in `Graph3D.tsx` | No giant blurred text when following her or passing a body. |
| R4 | **The far sun keeps a glow**: once it is a few pixels across, show a soft glow sized in pixels instead of the flat disc. | `graph/sun.ts` | The galaxy's centre reads from far away. |
| R5 | **Ship follow framed the same on phone and laptop**: pick the follow distance from the ship's size and the screen's shape. | `toggleFollowShip` | Her ship is the same comfortable size on both. |
| R6 | **Flame strength in the worlds**: cap the trail's brightness and length over bright floors. | `graph/enginePlume.ts`, `shipAvatar.ts` | No solid beams across bright worlds. |

Each gets a test (a measuring script for R1/R2, as for the opening's fly-in) and is checked at both sizes before shipping.
Reduced motion is unchanged (R2's swing is a cut there, as flights already are).

## 4. What to generate and replace (adds to the asset plan)

Rule of thumb from the screenshots: **what you look at up close is worth generating; what is a dot from far away is not.**
Kling makes images and video, not 3D models, so a model (a cot, a crate, a table) is a GLB job for Muse, not a Kling job.

| # | Code-drawn today | Seen when | Generated replacement | Cost | Note |
| --- | --- | --- | --- | --- | --- |
| A1 | **Memory bodies up close** (moons as white balls with stamped craters; giants plain): `nodeObject.ts` | tapping a memory, following her | **First, no credits:** give focused galaxy bodies the worlds' shader-planet look (`graph/proceduralPlanet.ts`, already in use). **Then, if still wanted:** a small Kling texture set per kind (moon, planet, gas giant, giant, star), 2–3 variants each. | 0, then images (the Kling app shows the price before charging) | Biggest win per credit: it is what you look at every time you tap. |
| A2 | **The sun up close** (asset plan #8) | zooming in; the first frame of the fly-in | A Kling image→video **seamless surface loop** as the sun's texture, a still under reduced motion. | est. 25–40 (one 5 s 1080p loop; the watching mark's cost 25) | The fly-in starts close on the sun, so every opening shows it. |
| A3 | **Her engine flame** (asset plan #9) | following her; every flight in a world | A short Kling **flame loop** as a sprite sheet, tinted by her trail colour as today. | est. 25–40 | After R6, so its size is right first. |
| A4 | **Story-world floors and walls** (Ward, Road, Village, Yard, Unmade Hour, Long Morning, Quiet/Archive): asset plan #3 | inside each world | Kling **tileable textures** (wood floor, plaster, stone, cobbles, paper, pale stone), one image each. | 7 images | The screenshots confirm it: the flattest-looking part of the worlds. |
| A5 | **World horizons at the fog line** (asset plan #4) | inside each world | A wide Kling **matte painting** per world on a far plane. | 1 image per world | Depth for one image each. |
| A6 | **Props that are plain boxes** (cots, crates, tables, the mannequin) | flying to places | **GLBs** (Muse: procedural GLB + the web-slim recipe). | Muse time | Listed so it is not mistaken for a Kling job. |

Stays as code (not worth generating): memories seen from far away (dots), the lines between memories, the starfield, the
HUD (icons were redrawn 2026-10-30; hero button art is already a Muse task).

## 5. Proposed order

1. **R1 + R2 + R3** together (one PR): the whole galaxy fills the screen, every tap frames the same, no giant names.
2. **A1, free part** (shader-planet look for focused bodies) + **R4** (far sun glow).
3. **R5 + R6** (ship framing, flame strength).
4. Kling: **A2 the sun loop**, then **A4 textures** for the worlds visited most, then A3 and A5.

Kling balance: about 220 credits after the 16:9 loader pair (351 − 128), less anything the other chat has spent since.
Each job is confirmed with the owner before it is charged.

## 6. Owner decisions

1. **Whole-galaxy framing:** fit the 90th percentile (recommended; the farthest tenth sits just off screen), the 95th, or
   keep fitting everything.
2. **Far memories:** leave them where their orbits put them (recommended), or draw outliers in toward the galaxy.
3. **Focus size:** about a fifth of the screen height (recommended), smaller, or larger.
4. **Order:** as in §5, or something else first.
5. **Kling:** approve A2 (the sun loop, est. 25–40 credits) now, or after the code fixes ship.

## 7. Built: R1–R3 (2026-12-30)

`graph/galaxyFraming.ts` (pure, unit-tested) + `Graph3D.tsx`, `nodeObject.ts` (`bodyRadius`), `soumayaHelpers.ts`.
Measured in a real headless browser with the app's measuring hook (`__galaxyProbe.cam()` / `.node(id)`, new):

| | Phone 412×915 | Laptop 1440×900 |
| --- | --- | --- |
| R1 resting distance (was) | **81,700** (≈134,000) | **53,700** (≈88,000) |
| R1 looks at | the sun (was the average position, in empty space) | the sun |
| R2 moon r 3.4: share of screen height (was ≈4%) | 0.22 | 0.24 |
| R2 giant r 9.2 (was ≈40%) | 0.19 | 0.21 |
| R2 how sunlit the arrival view is (cos, min 0.35) | 0.37–0.40 | 0.36–0.46 |
| R3 following her ship | task line at normal size, no giant names | same |

Notes from looking:
- The giant still reads dark after arriving on its lit side: its own colour is a dark brown. That is the look of the
  body (A1), not the camera.
- From the resting view a memory is still under a pixel at both sizes (bodies are 2–16 units across, the camera tens of
  thousands away); the galaxy reads as glows and orbits. It is now about 1.6× bigger on screen; more would mean drawing
  far memories bigger (a separate decision).
- R3 also caps her task line (30 px) and speech bubble (96 px), which were the "…loying an Aura bea…" text.

## 8. Built: A1, free part — a tapped memory in the planet look (2026-12-30)

- **What:** the ONE selected memory, while the camera is within 40 body radii (hidden past 48, so no flicker
  at the edge), is drawn by the worlds' noise shader (`graph/proceduralPlanet.ts`) instead of its cheap
  galaxy shader. `graph/focusPlanet.ts` picks the look by class, by id so a memory always looks the same:
  moon → grey rock (new `rock` palette on the existing desert branch); planet → land-and-sea, rust or ice;
  gas giant / giant → banded gas (some with rings). Stars keep their blackbody shader; asteroids keep their
  jagged shape.
- **Nothing the body said is lost:** the palette leans 40% toward the memory's own colour, and a memory due
  for review keeps the same dimming as far away (never below ~55%, never colour alone). The lit side tracks
  the sun as the body orbits (`setSunDir`).
- **Cost:** one extra sphere (+ thin atmosphere, rings on some), only while one memory is tapped and close.
  The galaxy's own bodies are unchanged; the body's mesh is hidden while the planet shows and still answers
  taps.
- **Measured** (headless, 412×915, the 300-memory test brain, moon 966 / planet 33 / gas giant 13 /
  giant 159): before, a white ball with stamped craters and three dark brown spheres; after, a grey moon with
  a soft terminator, a cloudy land-and-sea planet, and two banded giants. 0 page errors. Needs the owner's
  phone and laptop.
- **Not done:** the Kling texture set (A1's paid half) — only if this still reads too plain.

## 9. Built: R5 + R6 — her ship framed alike, her trail capped (2026-12-30)

- **R5, following her ship** (`Graph3D.tsx` `toggleFollowShipImpl`, `galaxyFraming.ts` `shipFollowDistance`): the
  follow distance comes from her hull's bounding radius (visible meshes only, measured 9.4 units) and the screen's
  shape — her full length spans 40% of the screen height, never more than 75% of its width. Measured a second cause on
  the way: the fly-in aimed at where she WAS, and she moves during it, so the camera landed at 72 (phone) and 260
  (laptop) when it was aiming for 26. After landing the camera now eases onto the intended distance for 1.4 s
  (`FOLLOW_SETTLE_MS`), then it is yours to zoom. Measured headless: phone 59.9 (wanted 59.9), laptop 50.2 (wanted
  50.3); her hull reads about the same size on both. The old fixed 26 put her side-on length at 1.8× a phone's width.
- **R6, her trail in the worlds** (`enginePlume.ts`): a puff lives only as long as it takes her to fly 70 units at her
  current speed, and each puff's opacity is divided by how many overlap. Measured on the real module, peak summed
  glow 0.85 → 0.55 and live trail length 128 → ≤ 57 at burn speed. In the Siege (412×915) the solid white beam is now a
  short soft glow. The long vertical light in the Unmade Hour is the scene's own "held note" column, not her trail
  (the audit's §2 note misread part of it).

## 10. Built: A4 — painted floors and walls for the story worlds (2026-12-30)

- **Seven Kling textures** (`packages/web/public/surfaces/`): wood, plaster, flagstone, rock, soil, pale stone and
  metal, picked from 13 generations (26 credits). Each was made tileable by
  `scripts/surfaces/seamless.py` (flatten the low-frequency light, then a smoothstep cross-fade across each edge) and
  given a normal map from its high-passed luminance. Colour maps 1024 px, normal maps 512 px, 1.8 MB in all. Measured:
  the raw images' wrap seams differed by up to 48 (flagstone) and 44 (metal) against an interior of 7–25; after the
  step every wrap sits at the interior level (3–11).
- **Wiring** (`worldCraft.ts` `SURFACE_ART`, `requestSurfaceArt`): a world's surface keeps its procedural texture until
  the picture loads, then wears it at that pattern's own scale (wood 0.32, flagstone 0.45, metal 1.5, rock 0.7, the rest
  1); a failed load leaves the procedural surface and allows a later retry. The offline/no-download path is unchanged.
- **Looked at** (412×915, before/after): the Road's walls read as cracked stone, the Village path has pebbles, the Ward
  floor has grain; the Unlit Hulls, Deep Past, People and Quiet/Archive read at a sensible scale. Not seen on a phone.

## 11. Built: A3 — her engine flame as a painted loop (2026-12-30)

- **The art** (`packages/web/public/flame/flame.webp`, 15 KB): one Kling clip (15 credits) of an engine plume seen
  side-on, cut by `scripts/flame/bake.py` into a 4×4 sheet of grey frames: a cross-faded loop, sparks and stars removed,
  tapered so it is wide and white-hot at the nozzle and narrows to nothing at the tip. Kling drew a nozzle and a billowing
  plume rather than the sharp flame asked for; cropped past the nozzle and tapered, it reads as a turbulent flame.
- **The drawing** (`graph/flameStrip.ts`, wired into `createEngineFlame`, so the world flight, garden walk, warp and NPC
  ships all get it): one strip lying along the flame's axis that turns about it to face the camera, playing the frames at
  18 fps with a cross-fade. Tinted by her trail colour, white where brightest. It fades out when seen straight down the axis
  (the chase camera's own view), where the round nozzle glow carries the look. Once it has loaded, the glow sprites past
  the nozzle drop to 30% so they don't read as beads along it.
- **Washout fixed for the flame**: premultiplied blending (`FLAME_COVER` 0.7) — on black it is exactly additive, over a
  bright floor it keeps her colour instead of summing to white.
- **Reduced motion** holds one frame (measured: 0 pixels change between shots). Until the sheet loads, or if it fails, the
  flame is the glow sprites as before.
- **Looked at** headless with the real module, side-on, four trails × three thrusts over black and a bright floor: a
  continuous coloured plume with a hot core (before: a row of beads); over the bright floor pink/gold/lilac, not white;
  frames 250 ms apart differ in about 5,000 pixels. In a world flight the chase camera looks down the axis, so the change
  shows when the camera is turned to her side. Not seen on a phone.

## 12. Built: A5 — painted horizons for the open story worlds (2026-12-30)

- **Which worlds**: only the open ones, where the camera can see a horizon — the Village, the Siege and the Unmade Hour.
  The Ward and the Road are closed halls; the Long Morning is meant to have no horizon. The Unlit Hulls were tried and
  left out: both takes drew Earth cargo ships at a harbour with lit windows, which contradicts a dark, unlit spaceship yard.
- **The art** (`packages/web/public/horizons/`, 200 KB for three): Kling matte paintings, 21:9, two takes per world
  (8 credits). The Village's moon was painted out (the band wraps the painting twice, so it would show two moons).
- **The drawing** (`graph/worldHorizon.ts`, a `horizon` entry on the world's mood in `worldMood.ts`): an open cylinder just
  past the scene's own edge (1.25× its horizontal reach, measured from the built scene; at most 7,000, inside the camera's far
  plane), the painting going round twice, mirrored, so the two joins are the same pixels and nothing is stretched. Each
  painting's own horizon line (measured: 0.335 / 0.252 / 0.311 from the bottom) sits at floor level, so the floor's far edge
  meets it. It takes the world's fog by distance but never more than 55%, and its top fades into the shared starfield. Until
  it loads, or if it fails, the world looks as before. Nothing moves.
- **Looked at** in a real browser at 412×915: the Village shows a ridgeline with a warm glow behind its houses, the Siege a
  warm hazy sky over the crescents, the Unmade Hour faint ridges past the floor. Not seen on a phone or laptop.

### 11b. Fix: the painted flame on her home ship (2026-12-30, owner: "the live app still is not showing the new flames")

A3 fitted the painted flame to her ship in the worlds, the warp and the NPCs' ships, but never to her ship in the home
galaxy (`soumaya.ts`), where the hull model's own baked, static flame kept showing. Now the home ship hides that baked
flame (it stays marked for towing), wears the same painted flame seated at the hull's real tail (measured from its solid
meshes; the model's bounding box reaches past the tail because of the baked flame), thrust from her speed, her trail
colour, and out when the scouts tow her. Her old round propulsion glow is half its former size so it no longer drowns the
flame. Seen from straight behind, where the strip fades, the glow sprites now come back to full strength (they were held
at 30% whenever the painted flame had loaded). Looked at in a real browser at 412×915 with her ship followed.
