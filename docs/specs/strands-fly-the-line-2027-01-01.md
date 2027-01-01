# Strands: Fly the line, and the Hush parting around her ship (A2)

Status: **spec, 2027-01-01** (Claude, upbeat-knuth). Parent: `lore-strands-plan-2026-12-31.md` (§4 A2, §5 H1 row,
§8 rows 6 and 8). The owner said "Yes" to building the mist parting around her ship next.

## 1. What the player sees

1. **The Hush parts around her ship.** Wherever Soumaya's ship passes through a misted strand (her own tending
   rounds included), the mist and the fog thin to nothing within about two hull-lengths of the ship and close
   again behind her. Pure look: nothing is tended by it.
2. **Fly the line.** A resting strand's card offers **Fly the line**. Tapping it closes the card, the camera
   follows her ship, and she flies to the first memory, then down the strand to the second.
3. **A2, re-weaving as she flies.** While she flies a strand the player asked for, the mist stays lifted behind
   her and the strand brightens down its length, following her ship.
4. **On arrival** both memories are tended (the same tend a visit does), so the strand stops resting and the
   existing 1.2 s lift clears what is left.

## 2. Rules

- **Only the player's ask tends.** Her autonomous link rounds (every ~10 s, the coldest links) only part the mist
  as she passes. If they tended memories, nothing would ever rest and the Hush would mean nothing
  (NEURO_ALIGNMENT: memory is made by retrieval; the player choosing to walk the line is that act).
- Neutral words (PURP-11): the button reads "Fly the line", and the card's note stays "Resting. A little mist lies
  on it." No guilt, no streak.
- No new App state (PERF-4): the walk lives in a Graph3D ref; App only gets one callback on arrival.
- No per-frame allocation (PERF-6): one shared ship-position uniform written once a frame; the walked strand's
  progress is one float on its cached material.
- Reduced motion: the parting and trail still show (they follow a ship that moves anyway); the mist's drift stays
  still as today.
- Colour is not the only signal: the trail is brighter *and* clear of mist; the card also names the action.
- The strand drawn during the walk is woven (at least the "near" mode), so the weave and mist are visible.
- Offline-safe: tending is the existing `POST /nodes/:id/tend`; no cloud key involved.

## 3. How

- `strandWeave.ts`: shared uniforms `uShipPos` (world) and `uShipR` (world radius), set by
  `setShipForMist(pos, radius)` once a frame. Both vertex shaders pass a world position; both fragment shaders
  scale `mist` by `1 - part`, `part = 1 - smoothstep(R, 2.2R, distance)`. Per strand `uWalkU` (−1 = none): for
  `u < uWalkU` the mist is cleared and the weave brightened, soft-edged. A change of the strand's mist target (the
  tend landed) resets `uWalkU`.
- `soumaya.ts`: `enqueueLinks(tasks, { front: true })` puts the asked strand first; `walkingLinkKey()` reports the
  link she is flying down (mode `linkToTarget`).
- `Graph3D.tsx`: `flyTheLine(a, b)` on the imperative handle finds the link, remembers the walk, enqueues it first.
  Each frame, for the walked strand, her ship's position is projected onto the strand (straight chord, clamped)
  and `uWalkU` only grows. When she completes it (`onLinkConnect` with its key), `onStrandWalked(a, b)` fires once.
- `StrandCard.tsx`: a **Fly the line** button when the strand is resting and an `onFlyLine` prop is given.
- `App.tsx`: `onFlyLine` follows the ship and calls `flyTheLine`; `onStrandWalked` tends both memories and refreshes.

## 4. Tests

Shader uniforms shared and present; `uWalkU` resets when the mist target changes; a strand card shows the button
only when resting; the handle's front-of-queue order; the chord projection. Measured in a real headless browser:
the fog thins where the ship sits, and the walked strand ends clear after the tend.

## 5. Not in this

B7's surfacing and the "steer a little, boost or stop" flight (row 8, the tending-improvement spec); C9's clip.
