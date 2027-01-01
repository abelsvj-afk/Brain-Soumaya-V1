# Her flame on her engines, and a smaller ship (2027-01-01, owner: "fix her flame", "yes" to shrinking)

## Measured (home galaxy, her hull in ship units; nose +z)
- Her hull has TWO engines, nozzles at x = ±0.73, z = −1.3 (where the model's baked flames begin).
- The painted flame sat at z = −2.59 (home: ~2-unit gap), at 7.5 in worlds/warp (nozzles at 1.73: ~6-unit gap) and at 13 in the
  garden (~10). Worlds never hid the baked static flames, so they showed inside that gap.
- Visible hull 9.75 world units (planets 8–16, moons 6–11).

## Change
- `soumayaShip.ts`: the shared loader hides the baked flames; `soumayaNozzle(length)` gives the two nozzles.
- `createTwinFlame`: one painted flame per engine, used at home, in every world, the garden and the warp. The organic skin
  keeps one flame at its tail.
- Home ship scale 1.5 → 0.77 (hull 5 units, about a third of a planet), never under 6 px on screen. Flame, glow, trail,
  label offsets and the scouts' tow point shrink with her. Following her looks the same. Memory sizes are unchanged.
- World ships keep their size.
