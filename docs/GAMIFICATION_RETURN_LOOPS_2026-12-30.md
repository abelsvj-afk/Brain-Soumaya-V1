# Gamification & Return Loops — what's there, where retention leaks, what to build

> Design-only plan (no code changed). Read of `main` at `e2090af5` plus the uncommitted working tree,
> 2026-12-30. Per `docs/AI_ENGINEERING_WORKFLOW.md` Rule #1, every item below needs its own spec before
> code. Weighed against `HONEST_ASSESSMENT.md` and `docs/OPTIMIZATION_ROADMAP.md`: nothing here removes
> a feature. Most of it **connects and pays off systems that already exist** instead of adding new ones.

---

## 1. What is in the app today

### 1.1 The core second brain (finished, the strongest part)
- **Capture → graph:** natural-language ingest (`server/src/ingestion/pipeline.ts`) → typed nodes, edges,
  embeddings, associative auto-linking. Works offline (`hash` embeddings, `heuristic` LLM). Also capture
  through Telegram (`server/src/telegram/bot.ts`), attachments, OCR, documents.
- **The galaxy:** mass model (`shared/celestial.ts`), kinematic orbits (`web/src/graph/orbits.ts`),
  Sun, constellation hubs (MOCs), belief bodies, Soumaya's ship, station, beacons, visitors, comets.
- **Chat with your brain:** GraphRAG with citations (`server/src/chat/*`, `ChatDock.tsx`), persona,
  voice, Telegram.
- **Thinking layer:** synthesis digest, contradictions, dream-cycle beliefs, foresight, undertakings,
  dormant recovery, emotional weather, life areas, people rollups, timeline / Chronicle / Life Seasons,
  lenses + views, working memory (`MindPanel.tsx`), Words panel.
- **Life tools:** Financial OS (`FinancePanel`, `WealthPanel`, bills, safe-to-spend), action items +
  reminders, **Journeys** (`JourneysPanel.tsx`) with missions.

### 1.2 Return-loop machinery that already exists
| System | Where | State |
|---|---|---|
| Daily streak + nebula shields (1 missed day forgiven, shield earned back per 7 days) | `server/src/streak.ts` | **Finished.** Advances on capture, review, answering Soumaya, inquiry, Telegram. |
| Fuel economy (earn by memory 15, review 3, link 2, action done 3, codex 4; regen 3.5/h; spend on warps, relic scans, autonomy) | `shared/economy.ts`, `server/src/economy.ts` | Finished. |
| Spaced-repetition review (SM-2), "Worth a moment" card, dimming stars | `server/src/analysis/review.ts`, `ReviewPanel.tsx` | Finished, but presented as a flash-card list. |
| Daily Contact — Soumaya asks one question a day; answering *is* logging | `server/src/analysis/dailyContact.ts` | Finished. |
| "While you were away" digest | `server/src/analysis/awayDigest.ts`, Observatory | Finished. |
| Daily quests ("Today's tending") | `web/src/components/quests.ts` | **Half:** client-only, **no reward**, no server record. |
| Pilot Rank (memory-count ladder) | `web/src/components/rank.ts` | Finished, but rewards *only* volume of dumping. |
| Achievements (31 feats) | `web/src/components/achievements.ts` | **Half:** persisted in `localStorage` — re-lock on a new device. |
| Codex (discoveries → one-time fuel) | `shared/codex.ts`, `CodexPanel.tsx` | Finished. |
| Hangar cosmetics, music unlocks | `HangarPanel.tsx`, `shared/unlockables.ts` | Finished, mostly gated on raw counts. |
| Relics (15) + stirrings (clue hunts) + buffs | `shared/relics.ts`, `server/src/relics/*` | Hunt finished; buffs design still DRAFT. |
| Worlds (7 originals + 8 seam worlds), warp/drift travel, fuel by distance | `shared/worlds.ts`, `WorldsSurface.tsx` | Built; most not seen on a phone. Scale missing `ISS-A.glb`. |
| The Growing Place — groves per Journey, tend/carry/place, "garden day" | `graph/gardenGuide.ts`, `GardenObjective.tsx` | Built; carry → place not seen on screen. |
| The Sixteenth's Book (lore as a night sky), side roads (23 of the 36 in Draft 8), rumours, Lines | `shared/story*.ts`, `StoryBook.tsx` | Built; narration not heard live. 13 side roads unwritten. |
| NPC cast + society (factions, faith tide mirrored from the brain), talk panel, daily batched script | `shared/npcs.ts`, `society.ts`, `NpcTalk.tsx` | Built; first live day of model-written lines not confirmed. |
| Eternity — autonomous, writes to you (06:45 wake-up), halo, daily toast | `server/src/npcs/eternity*.ts` | Built; voice not heard live. |
| Captains (fake players), commission board | `shared/captains.ts`, `CaptainsPanel.tsx` | L1/P1 built. |
| Fleet missions (15–60 min, free), her scout (hours-long trips), errands | `shared/missions.ts`, `shared/scout.ts`, `shared/errands.ts` | Missions built; errands are **draft writing** (9 replies). |
| Fleet defense (purge fleets from things you chose to release) | `shared/fleetDefense.ts` | Built. |
| G1 "The Hold" — Credits economy: gather, refine, sell, transfer | `shared/gameEconomy.ts`, `server/src/api/routes/gameEconomy.ts` | **Half: server only. No screen uses `/api/game/*`.** |
| Tours (a finished Journey replayed as a route) | `shared/tours.ts`, `ToursPanel.tsx` | Built. |
| Sound: SFX kit, adaptive ambience, engine audio, lore beds | `graph/sfx.ts`, `adaptiveAudio.ts`, `loreBeds.ts` | Built (the June audit's "mute app" is mostly fixed). |

### 1.3 Not built at all (relevant to retention)
- A **weekly recap** of any kind.
- An **evening / mood check-in** ritual (the June audit asked for it; emotional weather has no one-tap input).
- **Streak milestones** (7/30/100) — listed as planned in `TECHNICAL_INVENTORY.md` §13.
- **A diary mode** — nothing treats "one entry per day" as a first-class shape.
- **Server-side quests** and a quest reward.
- **Any UI for Credits.**

### 1.4 The loop a user is in each time they open it
1. Fly-in intro → (first run only) Welcome card → **Observatory**: a vertical stack of up to ~15 cards —
   place, while-you-were-away, agenda, *Worth a moment* (recall), Daily Contact, foresight, discovery,
   safe-to-spend, journeys, **Add a memory**, today's tending, observations, constellations, jump back in.
2. Close it → the galaxy HUD (rails, fuel gauge, streak ember, Tools, Panels, chat).
3. ~15 s later, at most one Eternity toast; held toasts release.
4. From here the user picks one of roughly a dozen separate loops: capture, chat, review, journeys, money,
   travel to a world, garden, the Book, talk to NPCs, scout, missions, defense, captains, Hangar.

**The core habit the economy actually reinforces is "dump a memory":** it is the only thing that pays big
(15 fuel vs 3 for a recall), the only thing Pilot Rank counts, and what most achievements and Hangar gates
count. Everything else is optional and parallel.

---

## 2. Where retention is weak

1. **No single reason to open today.** There are ~10 daily-ish loops (quests, Daily Contact, recall, garden
   day, Eternity's wake-up, NPC script, scout return, mission return, stirrings) and each lives on its own
   card, panel or world. The Observatory is a dashboard, not a goal. A user can't answer "what's my thing
   today, and when am I done?"
2. **The reward points at the boring verb.** Fuel, rank and unlocks all scale with memory volume. A person
   with nothing new to dump has nothing to earn, so they stop — exactly the "dumping gets boring" problem.
   Recall (the north star: *memory is made by retrieval*) pays a fifth of a capture.
3. **Quests don't pay and don't persist.** "Today's tending" can be completed and nothing happens. Feats
   vanish on a new device. Effort that isn't kept doesn't build a habit.
4. **Fuel is the only payoff, and it only buys travel.** A user who doesn't care about worlds has no use
   for what they earn. Credits — the second currency meant to give explorers their own loop — has no screen.
5. **One shape of user is assumed.** A diary-keeper, a planner (Journeys/money), a thinker (connections,
   chat) and an explorer (worlds/lore) all get the same Observatory and the same rewards. A diary-keeper
   is actively mis-served: their best day (one long honest entry) earns the same as one throwaway line.
6. **Nothing to look forward to.** There are few timers that pull you back with anticipation (the scout and
   missions are the exception, and they don't notify or pay much on return). No weekly moment, no "opens in
   3 days", no season.
7. **Your own past rarely comes back as a moment.** Resurfacing exists (dormant, recall, tours) but quietly,
   as cards. The emotional payoff of a second brain — "past me left this for present me" — isn't staged.
8. **The game layer has outgrown the eyes on it.** Large parts of the worlds/lore/NPC layer are unseen on a
   phone (see CLAUDE.md "Pending Validation"). New gamification should *route people into* what's built,
   not add another island.

Guardrails that bind every idea below (from the repo's own rules): no shame or loss-aversion beyond the
existing shields; never colour alone; `prefers-reduced-motion` calms everything; offline fallback must
work; every table space-scoped with additive migrations; fuel never gates access to your own brain; the
Book shows no counts; NPCs never enter a personal brain.

---

## 3. Gamification and return-loop ideas (each tied to what it touches)

### A. Unify the day

**A1. The Daily Voyage — one run per day, three stops.** Each morning the server picks **3 stops** from what
is actually available today (a due recall, Soumaya's question, a cooling memory to warm, a garden plot, an
NPC with something to say, a stirring, a Journey's next step, a diary entry). Done = all three; a fourth
"bonus" stop appears afterwards for those who want more. Finishing pays a **voyage reward** (fuel + a small
chance of a cosmetic/lore drop) and counts for the streak whichever stops you did — so you never *need* a
new memory to keep a streak.
- Touches: `web/src/components/quests.ts` → move to a server `voyage` service (new `voyage_days` table,
  space-scoped, additive via `migrateSchema`); `Observatory.tsx` (the voyage becomes the hero card, the other
  cards collapse under it); `server/src/streak.ts` (`touch()` from a completed stop);
  `shared/economy.ts` (new `EARN_VOYAGE`); `analysis/dailyContact.ts`, `analysis/review.ts`,
  `analysis/garden.ts`, `relics/stirrings.ts` as stop sources; `shared/guide.ts` answers.

**A2. Play-style paths ("How do you use your brain?").** At first run (and any time in Settings) the user picks
one or more paths: **Diarist, Thinker, Planner, Explorer, Storyteller**. The path only *weights* which stops the
Voyage offers and which Observatory cards lead — it never hides a feature.
- Touches: `WelcomeIntro.tsx`, `SettingsPanel.tsx`, a `play_paths` pref in `space_meta` (additive column),
  the voyage picker (A1), `Observatory.tsx` card order.

**A3. Diary mode, done properly.** For Diarists: one **page per day** — a quiet writing surface, a prompt drawn
from yesterday (Daily Contact's question ladder already does this), and an **evening one-tap mood** that feeds
emotional weather. A day's page shows in Chronicle as its own glyph; a long entry earns more than a line (by
length bands with a daily cap, not per character). Missed days are just blank pages, never a red mark.
- Touches: `IngestPanel.tsx` (a "today's page" mode), `server/src/analysis/emotional.ts` (accept a mood tap),
  `daily_logs` (already per-space), `TimelineView.tsx` / `Chronicle.tsx`, `shared/economy.ts` (`EARN_ENTRY_*`
  bands + cap), `dailyContact.ts` (prompt source).

### B. Make retrieval the game (the north-star lever)

**B1. Recall Runs — relight the dimming stars.** Turn the review queue into a flight: Soumaya flies to a dim
star, shows a cue (its title with words blanked, its date, a linked person), you say what it was / tap
"I remember" or "show me". A remembered star **flares and regains brightness on screen**; a run of 3–5 stars
ends with a small payoff. Raise recall's fuel to sit near capture's, so remembering is as rewarding as dumping.
- Touches: `server/src/analysis/review.ts` (`dueForReview`, `memoryStrength` → cue builder),
  `api/routes/review.ts` (a run endpoint wrapping `gradeReview`, keeps idempotency keys), `ReviewPanel.tsx`
  → a run mode, `graph/Graph3D.tsx` + `shaders.ts` (strength drives glow; flare on success),
  `graph/soumaya.ts` (fly-to), `shared/economy.ts` (`EARN_REVIEW`), `graph/sfx.ts` (relight cue).

**B2. Constellation completion.** A constellation hub (MOC) shows a ring of how "lit" it is (shape + label,
not colour alone). Recalling, linking or adding to it lights it; a fully lit constellation earns a one-time
Codex entry and a name plate. Gives the thinker a collection goal made of their own ideas.
- Touches: `server/src/analysis/constellations.ts`, `api/routes/constellations.ts`, `shared/codex.ts`
  (dynamic `constellation-<hubId>` family already exists), `graph/nodeObject.ts`.

**B3. "Ask Soumaya to quiz me" (chat game).** A chat mode where she asks 5 questions about your own brain
("Who did you go to Montreal with?"), grades honestly with citations, and the score is just "4 of 5
remembered" — then tends those nodes. Social, low-friction, works on Telegram too.
- Touches: `server/src/chat/*` (a quiz persona/route), `ChatDock.tsx`, `telegram/bot.ts`, `review.ts` grading.

### C. Things to look forward to

**C1. Time capsules / returning comets.** Seal a memory (or a letter to future-you) to open on a date or in
N days. It flies off as a comet and **returns** on that day as a visible event in the galaxy and a Voyage
stop. Uses the user's own words as the payoff — the best non-dump reason to come back.
- Touches: reminders / `remindAt` (already stored), `RelicComet.tsx` + `graph/` comet visuals, a `sealed_until`
  column on nodes (additive), `awayDigest.ts` ("a capsule came back"), push (`PushToggle.tsx`,
  `server/src/push`).

**C2. The Sunday Signal — a weekly recap.** Once a week: new stars, the constellation that grew most, mood arc,
Journeys moved, recalls kept, worlds visited, what the Book gained (words, not counts). Ends with one
question for the week ahead. Shareable as a postcard image of *your* galaxy.
- Touches: `server/src/synthesis/dailyDigest.ts` (a weekly variant), `analysis/emotional.ts`,
  `analysis/journeyLinking.ts`, `DigestPanel.tsx`, `Inbox`/push/Telegram delivery, `graph/Graph3D.tsx`
  (snapshot for the postcard).

**C3. Timers that pay on return.** Missions (15–60 min) and the scout (hours) already create "come back later"
— make the return a moment: a push when she's back, a return card with what she found (a lore hint, a
gathered good, an errand reply), counted as a Voyage stop.
- Touches: `server/src/missions/reports.ts`, `shared/scout.ts`, `ScoutScreen.tsx`, `FleetMissionsPanel.tsx`,
  `server/src/push`, finish `shared/errands.ts` writing (owner's words).

**C4. Seasons.** A 4–6 week season with a theme drawn from the lore Hours (already in `graph/hourTint.ts`): a
seasonal sky tint, a seasonal Voyage stop type, a seasonal cosmetic in the Hangar earned by finishing N
voyages (not by memory count). Gives long-time users new texture without new systems.
- Touches: `shared/unlockables.ts`, `HangarPanel.tsx`, `graph/hourTint.ts`, voyage picker.

### D. Rewards worth having

**D1. Give Credits a screen (finish G1 "The Hold").** The server already gathers, refines, sells and keeps a
ledger. Add the Hold panel at the Station (sell, refine, Buyer's Guide) and spend Credits on cosmetics and
ship trails. Explorers get a loop that never needs a memory; the existing Fuel/Credits wall stays.
- Touches: new `HoldPanel.tsx` + `web/src/api/game.ts`, `routes/gameEconomy.ts` (already there),
  `StationInteriorRooms.tsx`, `HangarPanel.tsx` (Credits prices), gather points in worlds (`WorldsSurface.tsx`).

**D2. Streak milestones + visible shields.** At 7 / 30 / 100 / 365 days: a named ship trail or sky ornament,
and a quiet line from Soumaya. Show banked shields on the streak ember (shape + count). Pairs with A1 so the
streak is fed by any voyage stop.
- Touches: `server/src/streak.ts` (milestone check in `touch()`), `StreakEmber.tsx`, `shared/unlockables.ts`,
  `UnlockCelebration.tsx`.

**D3. Move feats and quest state server-side.** Store achievements and daily quest/voyage state per space so
nothing re-locks on a new phone.
- Touches: `components/achievements.ts` (22 `localStorage` reads), `useUnlockWatcher.ts`, a new
  `feats` table + route (space-scoped).

**D4. Rank that measures more than volume.** Keep Pilot Rank, but feed it a mix: memories, recalls kept,
voyages finished, Journeys moved, worlds charted. A diarist and an explorer both climb.
- Touches: `components/rank.ts`, `App.tsx` `pilotSpeed`, server stats for D3.

### E. The worlds and people as reasons to return

**E1. Bonds with the cast.** Meeting counts already open each person's thread. Show the bond as a shape on
their card (◌ → ● like the Book's marks, no numbers) and let a deeper bond bring a small gift or a letter
(Eternity already writes; extend to one letter a week from a met person, through the same daily batched
script — still one model call per brain per day).
- Touches: `shared/npcDialogue.ts`, `NpcTalk.tsx`, `server/src/npcs/dailyScript.ts`, Inbox.

**E2. Finish the side roads as weekly quests.** 23 of 36 roads are built and they are already quests in all but
name. Surface "a road is offered" on the name tag, and let a walking road be a Voyage stop.
- Touches: `shared/storyRoads.ts`, `BookRoads.tsx`, `WorldsSurface.tsx` name tags, voyage picker.

**E3. Journey chapters.** A Journey shows chapters (milestones) and its grove grows a stage per chapter; a
weekly 30-second Journey check-in ("Did anything move?") is a Voyage stop for Planners.
- Touches: `JourneysPanel.tsx`, `graph/gardenLayout.ts`, `analysis/journeyLinking.ts`.

### F. Feel (small, cheap, everywhere)
- Number tweens on fuel/streak/rank (`hooks/useCountUp.ts` already exists — apply it to `FuelGauge.tsx`,
  `StreakEmber.tsx`, rank bar).
- A distinct "voyage complete" sting and haptic (`graph/sfx.ts`, `navigator.vibrate`, honouring the sound switch).
- A daily "first open" moment: the sky brightens a little the first time each day (`graph/adaptiveAudio.ts`,
  `hourTint.ts`), calm under reduced motion.

---

## 4. Top 3 to build first

### 1. The Daily Voyage (A1, with A2 paths folded in)
**Why first:** it fixes the biggest leak — no single reason to open — without building new content. It turns
~10 existing daily loops into one visible run with a finish line, pays for things that aren't capture, feeds
the streak from any stop, and routes people into the worlds, Book and garden that are already built but
rarely reached. Path weighting (Diarist/Thinker/Planner/Explorer) is what gives "variety for different
users" for nearly free. **Cost:** medium — one service + table, the Observatory hero card, a reward constant.
**Red Zone:** new table + migration, economy constant, streak wiring — Claude's.

### 2. Recall Runs (B1)
**Why second:** it's the product's own north star (*memory is made by retrieval*) made into play. It gives a
user with nothing new to write something satisfying to do every day, using memories they already have, and
it's visible — dim stars relighting is the galaxy finally *doing* something for you. Raising recall's reward
breaks the "only dumping pays" bias. **Cost:** medium — review endpoints exist; the work is the run mode, the
cue builder and the glow/flare. Must be measured on screen (per CLAUDE.md "prove behaviour").

### 3. Time capsules + the Sunday Signal (C1 + C2)
**Why third:** they add **anticipation**, which nothing else in the app does well — a comet coming back on a
date you chose, a recap waiting every Sunday. Both are made of the user's own past, so they deepen the
diary/second-brain value instead of pulling away from it, and both serve every play style. **Cost:** low–
medium — `remindAt`, comets, digest and push all exist; one additive column and a weekly digest variant.

**Next in line:** D3 (server-side feats — small, removes a trust leak), D1 (Credits UI — gives explorers their
own loop), A3 (full diary mode, once A2 shows how many users pick Diarist).

**How to tell it worked:** days-active per week, share of days where the user did *something other than
capture*, voyage completion rate, recall-run completion, capsule opens. Log them in the existing usage/
diagnostics surface; re-run `HONEST_ASSESSMENT.md` after the top 3 ship.
