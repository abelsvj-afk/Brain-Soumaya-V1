# Rendering by distance and focus: the galaxy and the worlds

Status: DRAFT, a measured audit to run next, then a fix plan for the owner to approve. No code before approval
(docs/AI_ENGINEERING_WORKFLOW.md, Rule #1).

Owner (2026-12-30): "figuring out the rendering for … how things render on screen when you're at a certain distance,
when you're up close, when you're focused on things, when you're focused on a planet, when you're up close to Soumaya …
or any of the worlds." Second task after the opening sequence (`docs/specs/opening-sequence-2026-12-30.md`).

## 1. Already measured (2026-12-30, the local 300-memory test brain; the owner's has about 260)

- **The whole-galaxy view ends small on a phone.** Camera distance from the galaxy's centre to the bodies: median
  9,518, 90th percentile 18,508, farthest 30,896, orbit radius 31,322. The resting view frames the **farthest** body,
  so on a 412×915 phone the galaxy is a small smudge in the middle with empty sky around it: a few outliers at about
  3× the median decide the zoom for everyone. This is also the shot the new opening fly-in lands on.
- Lines are already handled by distance (Calm lines, `graph/calmLines.ts`) and are not re-opened here unless a state
  below shows a problem.

## 2. What the audit measures (each on a phone 412×915 and a laptop 1440×900)

For each state: a screenshot, how much of the screen the subject fills, what is named (labels, sector titles), how
many bodies are at full detail and how many are simplified, draw calls, and frame time on the owner's phone where
possible (headless frame rates are meaningless).

| State | How to reach it | Question |
| --- | --- | --- |
| Far: the whole galaxy | the resting view after the fly-in, Recenter | Does it fill the screen, or do outliers shrink it? |
| Middle distance | zoom in to one sector | Do names, sizes and lines hand over smoothly (no pop-in or dead zones)? |
| Up close | zoom until one body fills about a third of the screen | Is the body sharp (model or shader at full detail), is the label readable, does the glow wash it out? |
| Focused on a memory / planet | tap a body | Is it framed the same size whatever its mass? Are its neighbours readable? |
| Near Soumaya | follow her ship | Is the ship sharp, lit, at a sensible size; does the plume read? |
| Inside each world (15 worlds) | Travel, then Fly-to places | Do big bodies, places and people read at their stand-off distances; anything too dark, too small, or cut by the near/far planes? |

## 3. Likely fixes to weigh (decided from the measurements, not before)

- Frame the whole-galaxy view by a high percentile of distances (for example the 90th) instead of the farthest body,
  so outliers sit just off screen instead of shrinking everyone.
- One consistent "focus size": a focused body fills the same share of the screen whatever its radius.
- Level-of-detail handover distances checked against what is actually on screen, per device class.
- Per-world camera distances re-checked on portrait screens (several worlds were tuned on landscape).

## 4. Owner decisions (to fill in after the audit)

- Which framing rule for the whole galaxy.
- Whether outliers stay where they are or are drawn in toward the galaxy.
