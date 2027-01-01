# A parked Waystation and real visitor ships (2027-01-01)

Owner: "a actual booking station isn't parked in main galaxy for visitor booking and why visitor ships are place holder
triangles". Fixes step 3b's look (`step-3-visitors-factions-hold-2026-12-31.md` §6 already asked for Quaternius hulls).

## Measured before (412×915, 445-memory test brain, whole view)
- The Waystation circled at galaxy radius + 800 = 5,331 units, and was off the screen.
- Beyond 6,000 units the model was swapped for a ring about 4 px wide; the camera was 11,946 away.
- A visitor ship was a flat arrow drawn on a canvas.

## Station
- **Parked.** A fixed berth straight above the sun: height `max(1300, 0.4 × galaxy radius)`. Orbit planes tilt at most
  ~20°, so no memory's path comes near the pole.
- **Always visible.** The model is never swapped out for distance (68k triangles, 8 draws: measured). It is drawn at
  least 44 px across, and its name at least 13 px tall. Up close it is its true size.
- It turns slowly where it is; still under reduced motion. It loads 6 s after the galaxy.

## Visitor ships
- One of the eleven Quaternius hulls (CC0, already shipped, free to sell with), fixed per person, lightly tinted by
  faction, with the shared engine flame.
- Beside a star: 0.8 of the star's radius, kept between 18 and 44 px, nose toward the star. Booking: they hold a ring
  round the Station. Nothing is drawn while a hull loads.

## Not in this change
Memory and ship sizing for depth: measured and put to the owner first.
