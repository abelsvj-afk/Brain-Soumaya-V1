# Lumen and her stats: the first playable slice

Dec 31, 2026 · Status: **approved by the owner Dec 31, built** (see §10 for what the build measured and changed)

Source: `docs/GAMIFICATION_PLAN_DUET_2026-12-30.md` (on branch `claude/gamification-plan-main`, not yet on `main`). Its sections
"Her Wisp's stats, a build like Elden Ring", "Lumen and the space between worlds", "Skills: Thread, Flare and Echo" and "Her
stat screen in the Soumaya tab" are the design. This spec adds nothing to that design; it cuts out the part that can be built
and played **now**, before the regions, the Static and the Knots exist.

## 1. Why a slice, and why now

The plan's build order puts her stats in step 6, together with the regions and the Static. But the stats already have something
real to change today: her scout trips (`server/src/soumaya/scout.ts`, `shared/src/scout.ts`). So the Lumen ledger, the stat
screen and the stats themselves can ship first, and steps 1–5 and the Static plug into them later without rework.

## 2. What ships in this slice

1. **A Lumen ledger** for each brain, beside fuel and Credits, with no exchange in either direction and no way to buy it (the
   plan's "O-1 wall").
2. **Lumen earned from things that exist today** (§3).
3. **Her five stats**, levelled by spending Lumen, each scaling a number the scout code already has (§4).
4. **Her three skills shown with their ranks**, earned from your habits counted by distinct days (§5). In this slice a rank is
   shown and earned, but skills only *do* something once expeditions exist.
5. **Her stat screen** in the Ship tab of her panel (§6). That panel was built on Dec 30 (`ChatDock.tsx`, `HerShipPane.tsx`).

## 3. Earning Lumen in this slice

| Source | Lumen | Rule | Code it hooks |
| --- | --- | --- | --- |
| The day's first memory | 1 | Once per local day (the plan's "spark") | ingest, beside `claimDailyEarn` in `server/src/economy.ts` |
| Her scout trip comes home | 3 | Per finished trip | `server/src/soumaya/scout.ts`, when a trip settles |
| …and she brought something back | +2 | A trip with a find | `server/src/soumaya/knacks.ts` |
| Streak milestones | 10 / 25 / 60 / 150 | At 7, 30, 100 and 365 days, once each | `server/src/streak.ts` (the plan's "Folded in from the Spade read") |

Later sources plug into the same ledger when they're built: daily quests (plan step 1), visitor quests (step 3), and clearing
Static and coming back from expeditions (step 6).

**Pace check:** about 1 a day from memories plus about 2 trips a day at 3–5 each comes to roughly 7–11 Lumen a day. That raises
one stat to its top level in about a month, and all five in about five months.

**Nothing is lost by being away.** Banked Lumen never decays. "Carried" Lumen and dropped caches come only with the Static.

## 4. Her five stats

Each stat runs from level 0 to level 10. Level L costs **5 × (L + 1)** Lumen to buy, so the first level costs 5, the tenth costs
50, and one stat costs 275 in all. Each level moves its number **4% of today's value**. At level 10 that is 40%, the plan's cap
that "keeps her small and slow".

| Stat | What it changes (plan) | Number it scales today | At level 10 |
| --- | --- | --- | --- |
| Swift | How fast her light flies between worlds | trip time from `SCOUT_UNITS_PER_HOUR` (120) | trips 40% shorter |
| Hold | How long she holds together out there | `STAY_MS` (1 h) | stays 40% longer (1 h 24 min) |
| Reach | How far one trip can go before she tires into a drift | `RESERVE_MAX` (30) | 42 |
| Rekindle | How fast she recovers back aboard | `REST_MS` (30 min) and `RESERVE_PER_HOUR` (1) | rest 18 min, refill 1.4 an hour |
| Sense | Better odds that she brings something back | the find chance in `knacks.ts` | odds × 1.4, with no change to *which* kind of find (the scout mood still decides that) |

- **The ship is never touched.** These stats change her Wisp only; the ship stays the fast way to travel.
- **Faction lean, mood stance and relics in her Keeps** add to the same numbers later (plan), under the same 40% cap. This slice
  builds the level part only, and leaves the cap in one place (`shared/src/soumayaStats.ts`) so those later additions can't pass it.
- **No respec** in this slice. A level bought stays bought (see open question 2).

## 5. Her three skills: ranks only, in this slice

| Skill | Learned from (distinct days) | Ranks I–V |
| --- | --- | --- |
| Thread | days you linked two memories yourself (not app-made links) | 3, 7, 15, 30, 60 days |
| Flare | days you recalled: a Seed Pod or a review | same |
| Echo | days you wrote in depth: a long entry, a daily log, or an answer to a question she asked | same |

- Counted by distinct days, so a rank can't be ground out by tapping.
- **Lumen never buys a rank** (plan). Ranks come from habits only.
- Where a habit already has a dated history in the database, it counts from that history. Where it doesn't, it counts from the
  day this ships. Which habit is which gets measured during the build and reported, not assumed.
- What each rank does (wider Flare, Echo opening sealed doors at III, and so on) arrives with expeditions.

## 6. Her stat screen (Ship tab of her panel)

Laid out as the plan's "Her stat screen", trimmed to what exists in this slice:

- **Lumen:** the banked amount, plus a line on how it's earned. Nothing is shown as "carried" until the Static exists.
- **Stats:** five rows. Each shows the stat's name, its level as "4 of 10" in words and a pip bar (never colour alone), a line on what it
  does in plain units ("Trips 16% shorter"), and a 44 px **Raise** button showing its cost.
  - The button is disabled, with its reason in words, when you can't afford it or the stat is at 10.
  - Raising asks nothing more: Lumen is earned by play and never bought, so one tap is enough. An Undo appears for 5 seconds after.
- **Skills:** three rows, each with its rank (I–V), and what earns the next rank in words ("link memories on 4 more days").
- **Keeps, faction, stance:** not shown until they're built. No empty "coming soon" slots.
- Reduced motion: the level-up glow becomes a steady highlight.

## 7. Server and data (Red Zone, built by Claude)

- **Tables** (additive and idempotent through `migrateSchema`, scoped by `space_id`, in the backup inventory and in account deletion):
  - `lumen_ledger` (id, space_id, delta, reason, ref, created_at). A unique (space_id, reason, ref) makes every earning idempotent: a
    trip or a day can pay only once.
  - `soumaya_stats` (space_id, stat, level).
- **Routes:**
  - `GET /api/soumaya/growth` returns the balance, the five stats (level, next cost, current effect), and the three skills
    (rank, days counted, days to the next rank).
  - `POST /api/soumaya/stats/:stat/raise` takes `{ fromLevel }`. A stale `fromLevel` is refused, so a double tap can't buy twice. It
    refuses if you're short of Lumen, and the balance can never go below 0.
  - `POST /api/soumaya/stats/:stat/undo` reverses the last raise within 10 s.
- **The scout reads the stats** through one helper (`effectiveScoutNumbers(spaceId)`), so every place that uses those constants
  agrees. Trips already under way keep the numbers they started with (the no-processing rule: a trip is fixed when it starts).
- **Offline:** no AI involved. Everything is plain counting, so heuristic mode works fully.

## 8. Tests that prove it

- The ledger: idempotent earnings (the same trip or day paying twice is refused); a balance never below 0; no conversion route to
  or from fuel or Credits exists.
- Stats: the cost curve; the 40% cap holding at level 10 (and with later additions stubbed in); a stale `fromLevel` refused.
- Scout: a level-10 Swift trip measured 40% shorter on the server's own trip clock, and a trip under way unchanged by a raise
  mid-trip.
- Skills: distinct days counted, so ten links in one day count as one day; ranks reached at 3, 7, 15, 30 and 60 days.
- The screen: every value shown in words as well as marks, 44 px targets, the disabled reason read out; headless at 412×915 and
  1440×900.

## 9. Open questions for the owner

1. **The numbers:** 5 × (L + 1) per level, 10 levels per stat, 40% at the top, and the earning amounts in §3. Do these feel right, or
   should she grow faster or slower?
   **Ruled (Dec 31): "the numbers do feel right."** They stay as built.
2. **Respec:** never; free once a month; or for Lumen at the Great Station? I'd go with "never in this slice, decide when Keeps arrive".
   **Ruled (Dec 31): "sure, later, but not right away."** No respec now; it is a later slice.
3. **Where Lumen shows:** only on her stat screen, or also as a small count beside Fuel in the HUD? I'd keep it on her screen, so the
   HUD doesn't grow.
   **Ruled (Dec 31): "next to the fuel as well."** Built: "✦ N Lumen" under the fuel gauge (mark plus word, never colour alone;
   in the gauge's accessible name too). It loads with the brain, follows a raise or undo at once, and refreshes every 2 minutes and
   when the app comes back to the screen (`hooks/useLumen.ts`).
4. **Merge the plan:** `docs/GAMIFICATION_PLAN_DUET_2026-12-30.md` lives only on `claude/gamification-plan-main`. Should it be
   merged to `main`, so every session can find it? Searches on `main` missed it today.

## 10. Built (Dec 31): what the build measured and changed

- **Sense waits.** Her finds aren't chance today: each scout knack brings back one thing per trip, chosen by the world and her mood
  (`knacks.ts`). With no odds to raise, Sense shows "Opens with expeditions" and its Raise is off, instead of taking Lumen for nothing.
- **Lumen is settled from records, not hooks.** The day's first memory (`nodes.created_at`), trips home (`scout_trips`), finds
  (`scout_finds`) and streak milestones (`space_meta`) are all read when the growth view or a raise is asked for, and paid once
  through the unique (space_id, reason, ref). So ingest isn't touched, and a missed hook can't lose an earning. Nothing before
  Dec 31 2026 pays. A streak milestone pays only for a streak still alive since then.
- **Skills, by habit:** Flare counts days with a graded recall (`review_grade_attempts`, which covers reviews and seed pods). Echo
  counts days with a memory of at least 400 characters, a daily log or an answered daily question. Thread had no record of its own
  (a link you make looks like any other edge), so a third table, `soumaya_habit_days`, notes the day on `/api/candidates/link` and
  on accepting a suggested link. Thread counts from Dec 31 on; the others count from their full history.
- **Backup:** the three tables take inventory v20 (`lumen_ledger`), v21 (`soumaya_stats`) and v22 (`soumaya_habit_days`), one
  version each (the backup test requires it). All three are claimed on the crew board.
- **Undo** shows for 5 s on screen; the server keeps it open for 10 s.
- **Checked:** server 3,401 tests and web 3,244 tests, plus new `soumayaLumen.test.ts` and `HerGrowth.test.tsx`. Headless at
  412×915 and 1440×900: every Raise and Undo is 44 px tall, a raise spends Lumen and offers Undo, 0 page errors.

## 11. Her build: 20 levels in all (owner, 2027-01-01)

The owner asked for builds that differ ("Fix it yourself"), after a review found that every player could max all four open
stats and end up the same. So her light now holds **20 levels in all** (`STAT_BUDGET` in `shared/src/soumayaStats.ts`), half
of the 40 the four open stats could take. Two stats at the top, or four at level 5, or anything between: raising one means
leaving another low.

- **Server:** `raiseStat` refuses with `budget` once 20 levels are placed (route: 409, "Every level her light can hold is
  placed."). Undo frees the level again. A brain already over 20 keeps every level it has and can't raise more. Nothing is
  taken away.
- **View:** `GrowthView.budget` is `{ used, total }`. The stat screen says "N of 20 levels placed" in words, and a full build
  shows "All 20 levels are placed" beside each Raise.
- **Later:** when Sense opens with expeditions the budget grows with it, and respec stays a later slice (ruling §9 Q2).
- **Tests:** `soumayaLumen.test.ts` (her build: a peaked build, a spread build, a brain over the budget, undo frees a level)
  and `HerGrowth.test.tsx` (the count in words and the disabled Raise).
