# Strands: A3, resonance

Status: **spec, 2027-01-01** (Claude, upbeat-knuth). Parent: `lore-strands-plan-2026-12-31.md` §4 A3 and its §5
row ("strands tremble outward from the touched memory, nearest first, 0.6 s"). Owner: "Yes" to A3 next.

## What the player sees

Tap a memory: each of its strands shivers once, the shiver spreading outward from that memory along the strand and
dying away, with a brief brightening where it passes. Shorter strands go first, longer ones a beat later, all
within about 0.6 s. It is a tremble (the strand's width shivers and settles all along the stretch it has reached),
never a single bump running down the line, so it never reads as an arrow (Draft 6 rule 4).

## Rules

- On each tap that selects a memory (not on hover). Reduced motion: no tremble.
- Only strands already woven (the selected memory's strands are), so the cost stays bounded.
- Nothing allocated per frame; no new App state. One touch serial in a Graph3D ref; each strand's material takes
  a touch once.
- Not in this: "hold → the tremble repeats along the longest strand" (needs a long-press path; later).

## How

- `strandWeave.ts`: per-strand `uTrembleAt` (clock seconds; far past = none), `uTrembleFrom` (0 = from the source
  end, 1 = from the target end), `uTrembleDelay`. The vertex shader pushes the tube out along its normals by a few
  screen pixels × a decaying shiver that starts at the touched end and reaches the far end over the strand's
  share of 0.6 s; the fragment brightens with the same envelope. `trembleFrom(link, serial, fromEnd, delay)`
  starts it once per serial.
- `Graph3D.tsx`: a selection change bumps the serial and notes the memory; the per-frame link update starts each of
  its woven strands' tremble once, the delay by the strand's length rank (nearest first).

## Tests

The envelope (a pure TS mirror): zero before the delay, reaching the far end last, settled by 0.6 s; a serial
starts a strand once; reduced motion starts nothing. Measured: a real shader render of strands mid-tremble.
