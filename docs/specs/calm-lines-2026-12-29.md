# Calm lines: the galaxy's connections follow your attention

**Status:** APPROVED by the owner 2026-12-29 ("Approve and build": F1 faint ≈ 8%, F2 top 3 per body, F3 Calm is the default for
everyone). Built 2026-12-29; see "As built" at the end.
**Asked by the owner (2026-12-29):** "once your galaxy really starts to get intense and big, it becomes cluttered … when
you're really close up on somebody's ship, or zooming in to look closer at your planets … they just get really
cluttered." He asked for all five proposals, **on phone and laptop alike** ("I have my laptop now").
**Files:** `packages/web/src/graph/Graph3D.tsx` (`linkVisibility`, `shouldRenderLink`, `linkColor`, `linkWidthCb`),
`graph/graph3dHelpers.ts`, a new pure `graph/calmLines.ts`, `components/GalaxyViews.tsx` (the Lines choice).
Web only: no server, schema, shared types or route changes.

## Why it is cluttered: the rule runs backwards

Today (`Graph3D.tsx`):
- **Zoomed out** (camera more than 650 from what it looks at), on a brain with more than 350 lines: only lines whose
  weight plus recent activity reach 0.6 are drawn.
- **Zoomed in** (under 650): every line comes back. Weak lines need the camera under 800 as well.

So getting close turns everything on, which is exactly when the owner sees clutter. The "bounded links" selector
(`?boundedLinks=1`) exists but is off by default and has no faint tier.

## Measured (2026-12-29, `packages/web/scripts/measure-lines.ts`)

Synthetic brains made with the real orbit system (`makeOrbitSystem`), real `deriveMass`, and the real LOD constants.
Each body has about three links, 80% inside its own cluster, and one in ten bodies was tended recently. The cameras
match the app: field of view 50°; whole galaxy; a hub at 600; a tapped planet at 115 (`flyTo`); her ship's follow
view at 26. The counts are lines drawn today with any part on screen.

| Brain | View | Phone 412×915 | Laptop 1440×900 |
|---|---|---|---|
| 1,000 bodies, 2,827 lines | a hub at 600 | 409 | 797 |
| | tapped planet | 131 | **907** |
| | her ship | 127 | **890** |
| 3,000 bodies, 8,459 lines | a hub at 600 | 661 | **1,553** |
| | tapped planet | 287 | 739 |
| 300 bodies, 847 lines | tapped planet | 30 | 59 |

What the numbers say:
1. **Almost none of the lines in a close view touch what you're looking at.** With a big brain on a laptop, 907 lines
   are on screen around a tapped planet, and about 2 of them touch a body near it. The rest are long lines between far
   bodies that cross the frame.
2. **The laptop is hit hardest.** Its wider view takes in 2–7× the phone's lines, so the fix is not phone-only.
3. **Thick lines and lines cutting past the camera are rare** (0–15 per view). Proposal 4 is a small safety net, not
   the fix.
4. **The whole-galaxy view is fine.** Its lines are short on screen (low "ink"), and it is the view that "looks
   cool". It stays as it is.

Not measured: the owner's own brain. A Muse-sized task can report its body and line counts (counts only, no content)
so the thresholds below can be checked against it.

## Design

Every line is in one of three tiers: **full** (today's look), **faint** (a thread at about 8% opacity, no glow, thinnest
width) or **hidden**. Nothing is deleted. All of this only changes what is drawn.

1. **Lines follow your attention, not your zoom.** The attention point is what the camera looks at, or the selected
   body, or her ship's nearest body when she is followed. Closer in than the whole-galaxy view, a line is **full** if
   one of its ends is within the attention radius, `max(80, camera distance × 0.6)`. Otherwise it is **faint**. This
   replaces the "zoomed in: draw everything" branch.
2. **Selecting something quiets the rest.** The selected body's lines and its neighbours' lines are full. Every other
   line is faint. (Today the lighting already picks out neighbours, but unlit lines stay at full strength up close.)
3. **Idle bodies show their few strongest lines.** With nothing selected, each body contributes its top 3 lines by
   weight plus recent activity to the full tier. Its other lines are full only when it or a neighbour is selected.
   This keeps a growing galaxy readable without hiding any body's most important links.
4. **Lines cutting across the lens melt.** A line passing within `max(20, distance × 0.5)` of the camera fades out
   smoothly over 20 units (measured rare; a cheap safety net).
5. **A "Lines" choice in Views:** **Calm** (the default, 1–4), **All** (today's rules exactly) and **Off**. It is stored
   on the device, like the other Views choices.

**Faint is capped.** At most 150 faint lines on a phone and 300 on a laptop are drawn, chosen by strength and then
by closeness to the attention point. Past the cap a line is hidden, so a 3,000-body brain never paints 1,500 threads.

**Targets (checked by the measurement script and by unit tests of `calmLines.ts`):**
- Full lines on screen in any close view (a hub, a tapped planet, her ship): **at most 40 on a laptop and 25 on a
  phone**, for every brain size above. Today: up to 1,553 / 661.
- Faint lines on screen: within the cap above.
- The whole-galaxy view draws the same lines as today.
- The **All** setting draws exactly what today draws (byte-for-byte the same rule).

## Rules carried over

- **No flicker:** every distance threshold keeps a hysteresis band (the existing 80-unit pattern). Tier changes fade
  over about 250 ms instead of snapping. A test pins that the tier is stable while the camera wobbles near a threshold.
- **Reduced motion:** tier changes are instant (no fade animation). Nothing new moves.
- **Not colour alone:** tiers differ in opacity and width only. They carry no new meaning; the selected body's own
  highlight is unchanged.
- **Speed:** tiers are computed when something changes (selection, data, an attention point moving more than a tenth
  of its radius), never per line per frame in the render loop. The faint tier uses the cheapest width, so big brains
  should get faster. Draw calls are measured before and after in a real browser.
- **Isolate-system view, diagnostics and the bounded-links flag** keep working. Isolate view draws its cluster's lines
  full, as today.

## Verification

1. `calmLines.ts` unit tests: the tier for each rule, top-3 selection, the cap, hysteresis, and **All** equal to
   today's rule on the same inputs.
2. Rerun `scripts/measure-lines.ts` with the Calm rule and record the results here.
3. A real headless browser at 412×915 and 1440×900 on a seeded big brain: screenshots of the four views, before and
   after, and the draw call count.
4. Owner check on his phone and laptop (added to Pending Validation in CLAUDE.md).

## Decided by the owner (2026-12-29)

- **F1:** faint is 8% opacity (`FAINT_OPACITY`).
- **F2:** each body's top 3 lines at rest (`TOP_PER_BODY`).
- **F3:** Calm is the default for everyone; All and Off are in Views → Lines.

## As built (2026-12-29)

Code: `packages/web/src/graph/calmLines.ts` (the pure rule, 8 tests), `lib/linesMode.ts` (the stored choice),
`Graph3D.tsx` (tiers in a ref, recomputed once per render; `linkColor`, `linkWidthCb` and the packets read it; Off
goes through `linkVisibility`), `components/GalaxyViews.tsx` (Views → Lines: ✓ Calm / All / Off, pressed + ✓, 44 px).

**Changed from the design above, from measuring:**
- **Thickness is clutter too.** In a real browser, close up (≈115 units), a lit line with a little activity was drawn
  ≈50 px wide, a slab as wide as the planet. The synthetic count had called thick lines rare because it only counted
  lines far from the lens. Calm now caps every drawn line's on-screen thickness: full ≤ 4 px, faint ≤ 1.5 px, from
  its nearest point to the camera (`FULL_MAX_PX`, `FAINT_MAX_PX`, `widthForPixels`).
- **The attention radius is `max(80, distance × 0.4)`** (0.6 caught too many lines at mid zoom), and full lines are
  also capped (40 laptop / 25 phone), strongest first.
- **Off-screen lines are hidden** in Calm; they never use up a cap. When the camera turns, the settle digest
  re-decides them (a follow camera re-decides twice a second once it has moved a tenth of the radius).
- **Not built: the 250 ms fade** and the per-threshold hysteresis bands. Tiers change only at digests (a gesture
  ending, a flight landing, a selection, data), never per frame, so a wobbling camera cannot flicker them; a line
  near a threshold can change tier between two settles. Reduced motion is unaffected (nothing animates).
- **Not built: the lens fade over 20 units**; a line through the lens is simply hidden.

**Measured with the Calm rule** (`scripts/measure-lines.ts`, synthetic, lines on screen, full / faint):

| Brain | View | Phone today → Calm | Laptop today → Calm |
| --- | --- | --- | --- |
| 1,000 bodies | a hub at 600 | 409 → 22 / 150 | 797 → 24 / 300 |
| 1,000 bodies | a tapped planet | 131 → 2 / 127 | 907 → 2 / 300 |
| 1,000 bodies | her ship | 127 → 0 / 127 | 890 → 0 / 300 |
| 3,000 bodies | a hub at 600 | 661 → 7 / 150 | 1,553 → 7 / 300 |
| any | whole galaxy | unchanged | unchanged |

**Real headless browser** (Chromium, software GL; a seeded brain of 1,000 bodies / 2,837 links, of which the app's
overview loads 300 / 417): close to a planet, All shows two ≈50 px slabs plus two cross lines; Calm shows two thin
lines. At 600 units, All shows a tangle of thick tubes; Calm shows 9 full + 3 faint thin lines. 0 page errors at
412×915 and 1440×900. Draw calls are unchanged (123 → 123 close, 148 → 147 at 600): Calm changes how lines are drawn,
not how many objects exist, so it is not a speed change.
