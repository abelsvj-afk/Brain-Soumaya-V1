# The Static, slice 1: swells that come on their own, and the first Knot (2027-01-01)

**Status: APPROVED and BUILT (2027-01-01).** Written by Claude on Jan 1 from the owner's words and the plan
(`docs/GAMIFICATION_PLAN_DUET_2026-12-30.md`, "Expeditions and the Static", "Static strains", "Static bosses: the Knots").
The owner answered §6 with "Build with your picks"; §7 records what was built. The look of the Static, the five strains and the Knots is already settled in
`docs/lore/scenes/static-script.md`, `strains-script.md` and `knots-script.md` (King's lane for the stills).

Owner, Jan 1: "The static tide needs to be autonomous and random." It replaces the Dec 30 ruling of a fixed weekly amount.

## 1. Why this slice

A review on Jan 1 found that nothing in the game pushes back yet: her stats and skills have nothing to beat. This slice is the
smallest thing that gives them one, and it is built from what the app already has: the worlds you travel to, her scout trips,
Flare (recall) and the one daily push.

## 2. How a swell comes

- **Rolled, never run.** Nothing processes while you're away. When you open the app, or arrive in a world, the server works out
  what has happened since your last look from a seed and the time passed, the way her scout trips and fuel refills are settled.
- **Random, with flat odds.** Each world has a small, flat chance per hour of a swell rising there, capped so at most two worlds
  are under Static at once. The odds never grow with time away, so a month away brings no more than a busy week.
- **Never near home after a break.** After three or more days away, the first visit back starts with no Static in your home
  galaxy or the world you're in.
- **Where it leans.** Cooled memories may tilt which world a swell picks (a world whose faction you've gone quiet with), never
  how big it is. The Static changes no memory, fuel balance or streak.
- **It passes.** A swell lasts 12 to 36 hours (rolled), then drifts off on its own. Nothing is lost if you never see it.

## 3. What it does, and what beats it

- **In a world under Static:** silver veins over the world (the settled look), and her scout trips there come home slower and
  bring back less, with the strain of that world's faction building on her ring (one strain per world, per the plan's table).
- **Her stats matter:** Swift and Hold soften the slowdown, Rekindle clears the strain faster once she docks. So a build that
  peaked Swift plays differently from one that spread its 20 levels.
- **Flare pushes it back:** each recall you do that day (a review or a Seed Pod) sheds a share of the swell in the world you're
  in. Recall is the one habit that beats the Static, which is the second brain's own job: looking back.
- **Clearing a swell pays** Lumen and a Chronicle line. Missing one costs nothing.

## 4. The first Knot

- **One at a time.** A Knot can wake at random the same way, only when no Knot is awake and at most once a week. It sits at the
  edge of a swell and holds that world's Static in place until it is undone.
- **Which one:** slice 1 builds one named Knot, picked by the faction you lean least toward (the plan's five shapes), so it is the
  fear of the answer you haven't taken.
- **Undoing it takes days, not taps.** It has a strength in Flares: about seven days of recall in its world, at most one day's
  worth counted per day. Damage you do stays if it drifts off, and it comes back where it left off.
- **What it leaves:** Lumen, a Book page and its first Keep (the plan's power layer), so the Knot is the first real loot.

## 5. The owner's rules, checked

| Rule | How this slice keeps it |
| --- | --- |
| Never punish absence | Flat, capped odds; none near home after a break; missing a swell costs nothing; Knot damage stays |
| Nothing runs while away | Rolled on open and on arrival from a seed and saved times |
| The game never touches memories | Reads cooled-ness to lean a swell; writes only its own tables |
| One push a day | A swell sends no push; a waking Knot may use the one daily slot if it is free |
| No Elden Ring names | Names are the plan's: the Static, swells, the five strains, the Knots |
| Locked lore untouched | Uses the settled looks; edits no lore file |

## 6. Questions for the owner

1. **How often:** a swell in roughly one world in three on a given day, at most two at once. Too much, too little?
2. **Who it slows:** her scout trips only in this slice (my pick), or also your own warps into that world (+1 fuel)?
3. **The Knot's strength:** about seven days of recall in its world (my pick), or shorter for a first Knot?
4. **Art first or build first:** build it with the settled look in code while King makes the stills (my pick), or wait for the
   stills?

**Answered (owner, 2027-01-01): "Build with your picks"** — about one world in three a day, two at most; only her scout
trips slow; about seven days of recall undo a Knot; built now with the settled look while King makes the art.

## 7. Built (2027-01-01)

- **Shared** `shared/src/staticSwells.ts`: the picks as constants, `rollSwells` (pure, seeded per brain, world and hour;
  only the last 36 hours are rolled), the strain each world carries (its governor's fear; an ungoverned world carries Haze),
  the five Knots, and the views.
- **Server** `server/src/static/static.ts`: `settleStatic` runs only on `GET /api/travel/state` (the app opening) and
  `POST /api/travel/arrive`; `flareStatic` runs after a fresh review grade, in the world the ship is in, and its result comes
  back on the grade as `static`; `swellOver` is read by her scout. Tables `static_swells` (backup v31) and `static_knots`
  (v32), claimed on the crew board; `space_meta.static_settled_at`; `scout_trips.static_strain`.
- **Her trips:** a trip you send (or an errand) into a swell runs 25% slower (`STATIC_TRIP_SLOW`, after her stats) and
  records the strain; her trips while you're away pick the first purpose not under Static.
- **The Knot:** a new swell wakes a Knot one time in four, only when none is awake and none woke in the last week. The Knot
  is the one for the swell's strain (the Grip for Drag, and so on), holds its swell past its time, and is undone by seven
  days of recall in its world (one a day). Pays 25 Lumen; a swell pushed back by three recalls pays 3.
- **Not built in this slice:** the strain meters on her ring, cures, remedies, Keeps, a Book page for the Knot, and any push
  (a swell or a Knot sends none).
- **Seen in the app:**
  - the world map marks a world under Static with a flickering silver crackle ring, the strain's coloured ring and its name
    in words, plus a knot mark where a Knot holds it. Selecting the world opens its Static card.
  - inside a world under Static, silver veins creep in at the edges of the view (CSS only, still under reduced motion), and
    a chip names the strain and the Knot. Tapping the chip opens the card.
  - her trip through Static shows a dimmer, dragging trail, a ring in the strain's colour around her light, and a line on
    her trip card.
- **Art (owner: "The in game static art comes from these videos", "They are interactive", "Crop them … Just do it"):**
  King's seven owner-approved clips, cropped to their centre and cut into seamless 5 s loops of about 25 to 580 KB, with his
  picked stills under them, in `packages/web/public/panels/static/` (see its README). They play the game: a press opens a
  gold flare and the loop recoils; the Grip dims, greys, shrinks and slows as days of recall undo it; a swell's card and the
  veil thin with each recall push; a new swell rolls in once per device; the strain on her trip brightens while she is
  pushing through. The veil over a world is the Static's own loop, laid over the edges with a screen blend. Reduced motion,
  Data Saver and slow lines keep the stills (or the drawn looks) and a plain flare. A missing file falls back to the drawn look.
- **Measured** (throwaway script over 90 days, 6 worlds, a look every 6 hours): a swell rose on 0.22 world-days and some
  Static touched 0.39 of world-days; never more than two at once; a month away shows no more than a day and a half would.
- **Tests:** `server/src/__tests__/staticSwells.test.ts` and `web/src/components/StaticCard.test.tsx`.
