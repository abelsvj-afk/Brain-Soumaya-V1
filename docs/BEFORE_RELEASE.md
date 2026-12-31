# Before Soumaya ships: must-do list

Owner's list of things that can wait but must never be forgotten. **Do not charge for Soumaya or any DLC, and do not call it
finished, while a box here is open.** Tick a box only when the owner has seen the result.

- [ ] **A new ship for Soumaya** (owner, 2026-12-30: "generate her a new ship and animate it properly, and then add those flames
  to it as well … before we ship it off at the end").
  - **Why:** `packages/web/public/soumaya-ship.glb` is licensed CC-BY-NC, so it can't be used in anything that makes money.
  - **What:** a newly generated 3D ship, properly animated, with her painted engine flame (`graph/flameStrip.ts`,
    `graph/enginePlume.ts`) fitted to its engines.
  - **Look** (`docs/lore/CONTINUITY_BIBLE.md`, `docs/lore/IMAGE_PROMPTS.md` §40): the seventh hull; sleek, soft blue-white with a
    faint violet edge, echoing the six Firstborn ships, with a blank rectangular nameplate. Never paint a name on it.
  - **When:** when there are enough credits, before release. Ask the owner before spending any.
  - **Check first:** that the generator's licence allows commercial use.
  - **Places that use the old file:** `graph/soumaya.ts`, `graph/soumayaShip.ts` (the warp and the worlds), `shared/src/fleetDefense.ts`,
    the credit in `components/WorldCredits.tsx` and `public/CREDITS.md`. Search for `soumaya-ship.glb` before calling it done.
  - **If it isn't ready in time:** use `organic-spaceship.glb` (CC-BY-4.0, credit required).
