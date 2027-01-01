# Strands: A1, a strand draws itself

Status: **spec, 2027-01-01** (Claude, upbeat-knuth). Parent: `lore-strands-plan-2026-12-31.md` §4 A1 and its §5
A1 row; the owner said "Yes" to A1 next.

## What the player sees

A new link threads across the sky from its first memory to its second, woven as it goes, a bright tip leading,
taking **0.9–1.6 s** by length. Tapping it mid-draw opens its strand card, as for any strand.

## Rules (from the plan)

- It plays only once **both memories are in view**. Until then it waits, undrawn. At most **3** wait at once; any
  more new links appear plain, as today.
- A strand still waiting **60 s** after it formed gives up and appears plain (the plan: skip a strand created more
  than 60 s before it came into view).
- **Reduced motion:** no draw-on; new links appear plain, as today.
- The first load of a galaxy is the baseline: nothing already there draws itself.
- The existing comet along a new connection, and Soumaya flying out to pulse it, stay as they are.
- No new App state, nothing allocated per frame (≤ 3 entries; a point projected into a scratch vector).

## How

- `strandWeave.ts`: per-strand `uDrawU` (2 = whole). The weave and its fog discard past it, with a bright soft tip at
  it. `drawTo(link, p)` sets it; p ≥ 1 restores whole.
- `Graph3D.tsx`: the new-link detector (`knownLinksRef`) also files up to 3 into a draw-on ref. A strand waiting
  or drawing is woven while drawn (at least "near"), so the shader can draw it. The tick starts one once both
  memories project inside the view, eases `uDrawU` over its duration, and drops it when done or after 60 s.

## Tests

`uDrawU` shared with the fog and restored to whole; the duration by length; the 3 cap and the 60 s give-up (pure
helper). Measured headless: a new link's strand reads partly drawn mid-way and whole after.
