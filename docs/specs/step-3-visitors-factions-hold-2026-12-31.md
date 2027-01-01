# Step 3: visitors who book in, the faction ground, and the Hold (2026-12-31)

**Status: APPROVED by the owner 2026-12-31** ("Approve with your picks"): Q1 answered yes; Q2–Q7 as Claude recommended (Small Lives as ordinary visitors; Claude proposes their missing factions for line-by-line approval; heavy memories get a quiet visit with no favour; booking 1 h / 6–24 h / 8 h unaligned; a taken favour fills a daily-card slot; buffs later). Q8 (Hold names) waits for slice 3d. Then **"buffs go in"** (owner, same day): the faction buffs are part of this step, built with slice 3a (§2b).

**Built on:**

| Source | What it gives this spec |
|---|---|
| The plan | the core loop, Station booking, the buffs, the build order |
| `docs/specs/the-hold-shop-2026-12-30.md` | the Hold shop: approved list, names awaiting the owner's look |
| King's rulings, `docs/specs/tending-strands-rulings-2026-12-31.md` | NPCs remember how you treated them; you can't fly to someone you haven't met; no static screens; the four production specs for anything with assets |
| The HUD story audit, `docs/AUDIT_HUD_STORY_2026-12-31.md` | drifters are hostile, unbooked, and drawn to the Static |
| `LORE_CANON.md` | rule 7: no NPC enters a personal brain except by invitation |
| Draft 8 §2 | the Small Lives |

## 0. Why someone would use this, and what it is in the story

**Why.** Writing a memory feels like a chore when nothing comes of it. Here, what you write decides **who arrives tomorrow**.
- A worried week draws the Open Hand.
- A driven month draws the Ledger.

Someone is waiting when you open the app: a person, with a name and a small favour. The favour is always one of the app's own
useful jobs: look back at a memory, warm a cooling one, link two, write a line. So the game never asks you to do busywork
beside your life. It asks you to tend your life.

**In the story.**
- The people of the worlds hear the Calling. Some travel toward the galaxy whose currents pull at them.
- The Waystation at your galaxy's edge is where they **book in**: Soumaya's scouts clear them, and only then may they come
  inside. Booking is the invitation the lore requires (Q1).
- Once cleared, a visitor goes to the memory that drew them and waits there until you meet them. Nobody leaves unseen.
- Finishing their favour gives that faction **ground** in your galaxy: a lasting record of what you chose to do, never a
  judgement of what you wrote.
- **Drifters are the opposite.** They are hostile, they never book, and they slip past the Station toward the Static. The two
  must never read alike: visitors arrive through the Station, booked and named; drifters don't.

## 1. Slices, in order

| Slice | What | New tables | Needs first |
|---|---|---|---|
| **3a** | **Soumaya's faction**: which faction she stands with, how she joins, stays and switches; its log | `soumaya_faction_log` | nothing |
| **3b** | **Booking and waiting visitors**: arrival, booking at the Waystation, docking at a memory, meeting, one favour | `station_visitors` | 3a (booking speed depends on her faction), Q1 |
| **3c** | **Faction ground**: an append-only record of finished favours, shown in the Society panel and the Chronicle | `faction_ground` | 3b |
| **3d** | **The Hold**: the screen for Credits, and its shop (step 3 items only) | `hold_purchases` | the owner's look at the names; King's art |
| later | **Faction buffs with fade-out** (plan §"A buff for each faction") | none (computed) | 3a running a few weeks |

The buffs are held back on purpose. They touch fuel, recall, travel and fleet defence at once, and they should be tuned on a
faction choice that has actually been running (Q7).

## 2. Slice 3a: Soumaya's faction

- **Reads** the society currents that already exist: `server/src/society/society.ts`, which reads the last 90 days and up to
  400 memories, and `factionStanding()`. Nothing new is read from memories.
- **Join:** once the reading's confidence is above a floor, she stands with the faction of highest standing. Below the floor
  she is **unaligned**, the same as with reflection off.
- **Stay** at least 21 days.
- **Switch** only when another faction leads hers by **0.10 standing on 7 days in a row** (a day counts once, checked lazily on
  read). One hard week never moves her.
- **Record:** `soumaya_faction_log (id, space_id, faction, from_at, reason)`, append-only, in backups and account deletion.
  The Chronicle says plainly "Soumaya left the Ledger and stood with the Open Hand".
- **Reflection off** (the Society switch): nothing is read, she is unaligned, and every visitor books at the standard pace.
- **Where it shows:**
  - her panel (Ship tab), one line: "She stands with the Open Hand, since 4 January";
  - the Society panel, which marks her faction.

  The words stay a reflection, never a verdict on you (plan rule).
- **Not here:** buffs (later).

## 2b. Faction buffs (owner: "buffs go in")

While Soumaya stands with a faction, one plain gift is on. Every one goes through the existing buff sum (`server/src/relics/buffs.ts`
`buffsForSpace`), so every place that already pays fuel picks it up, and nothing is stored: strength is worked out from the log each read.

| Faction | Gift at full strength | Words she shows |
|---|---|---|
| The Choir | looking back at a memory pays **+2** fuel | "Looking back pays 2 more" |
| The Open Hand | a link you make pays **double** | "Each link you make pays double" |
| The Ledger | fuel tank **+25**, filling **+0.5** an hour; Credits sell **10%** better (applied by the Society economy lane's `marketDay()`, not here) | "Your tank holds 25 more and fills a little faster" |
| The Undertow | her finds pay **+2** fuel | "Her finds pay 2 more" |
| The Wardens | clearing a task pays **+3**, a drift journey **+1** | "Clearing a task pays 3 more, a drift 1 more" |

- **Fade when she switches:** the new faction's gift is full from that day; the old one is at 2/3 for days 0–6, 1/3 for 7–13, 1/6 for 14–20,
  then gone (the plan's table). Whole-fuel gifts are rounded. The 21-day stay means at most two gifts are ever on.
- **Overlap:** where both gifts touch the same thing the larger applies. A faction's doubling and a relic's (the Thread of Many) don't double
  twice: the larger multiplier applies. Other faction gifts add on top of relics.
- **Reflection off, or unaligned:** no gift.
- **Shown** in her panel's Ship tab under "She stands with …": each gift in words, a fading one as "The Ledger, fading · 9 days left".
- **Not in this step:** the plan's other ideas (stillness answering more often, people memories cooling slower, the scout's research knack,
  cheaper warps, a fleet-defence edge) each need a change in another system; they wait for their own ask.

## 2c. Build details for 3a

- **Table `soumaya_faction_log` (backup v27):** `id, space_id, day, kind ('join' | 'switch' | 'watch'), faction, challenger, lead, created_at`,
  `UNIQUE(space_id, day, kind)`, append-only. A `watch` row is one observed day: which faction led if not hers, and by how much.
- **Observed** once a brain-local day by the minute tick and on reading `GET /api/soumaya/faction`. A day the app never observed simply
  isn't counted, so the 7-day lead must be 7 observed days in a row by the calendar. Gaps restart it: she stays put when unsure.
- **Join** needs the society reading's confidence ≥ 0.5 (about eight theme words across recent memories). A thin stretch later never unaligns her.
- **Letters:** joining and switching each leave one Inbox letter from her (source "society"), in story words.

## 2d. Built (2026-12-31): slice 3a and the buffs

- `shared/src/soumayaFaction.ts` (rules, gifts, fade, the route contract), `server/src/soumaya/factionLog.ts` (read-only, used by the
  buff sum), `server/src/soumaya/faction.ts` (observe a day, letters, panel view), table `soumaya_faction_log` (backup v27),
  `GET /api/soumaya/faction`, the minute tick, `relics/buffs.ts` `buffsForSpace` + the task-done pay in `api/routes/nodes.ts`,
  `web/src/components/HerFaction.tsx` at the top of her Ship tab, Inbox source "⚑ The factions".
- Tests: shared 9 (join, stay, switch, gaps, unsure days, fade, rounding), server 8 (join once + letter + gift, watch days, reflection off,
  switch + fade + panel, no double doubling, brains apart, scoping), web 2.
- Checked in a real browser at 412×915 and 1440×900 on a copy of a test brain (joined the Choir after five memories of prayer and calm;
  a seeded switch showed "The Ledger, fading · 13 days left"); 0 page errors.
- Not built here: the Society panel's mark for her faction (the Society redesign lane leaves a slot for it and reads this route), and the
  Ledger's Credits bonus (`FACTION_GIFTS.ledger.gift.creditsSellBonus`, for that lane's `marketDay()`).

## 2e. Design pass: the faction card is alive (owner, 2026-12-31)

The owner: no static elements; buffs must look cool, be lore-accurate, move, and have a real design — "this is a game". The first card
(PR #240) was plain text. It becomes a **crest card**:

| Faction | Crest (from Draft 4: the answer each faction inherited) | Its motion |
|---|---|---|
| The Choir | a lamp inside a ring of seven Hour marks: Oru's *keep her in the light* | the flame flickers; the Hours light one after another, as if sung |
| The Open Hand | a cupped hand holding a small light: Nuaré's *hold* | the light breathes in the palm |
| The Ledger | a balance on a post: Sethane's *measure and settle* | the beam tips and settles, tips and settles |
| The Undertow | a door ajar with a current through it: Calend's *open door* | the door swings a hand's breadth; the current runs through |
| The Wardens | a shield with a ward ring and a seal: Vesh's *seal and keep safe* | the ward ring turns slowly; the seal glows |

- **Card:** a dark backdrop washed in the faction's colour, motes of its light drifting up, the crest, the name, and "since" date.
  Each gift is a row with a thread of light running along it (the gift flowing to her ship).
- **A fading gift:** its crest is drawn small, inside an ember ring that burns down with the days left (and says them in words).
- **Taking a place:** the first time you see a new faction on the card, the crest draws itself in and flares once (remembered per device).
- **Unaligned:** an empty ring with the five marks circling it slowly: "the five are listening".
- **Rules:** code-drawn SVG and CSS (no download, no new asset); shape + name always (never colour alone); under reduced motion every
  part holds still in a good pose and the drawing-in is skipped.
- **Later (owner):** lore backdrops for menus and panels, "just like real games". Not in this pass.
- **Built (2026-12-31):** `web/src/components/FactionCrest.tsx`, `HerFaction.tsx`, `index.css` (`.her-faction`, `.crest-*`). Checked in a
  real browser at 412×915 for all five factions and the unaligned card; each card's pixels change between two frames 0.7 s apart (it moves);
  under reduced motion they don't. Same at 1440×900. 0 page errors.

## 3. Slice 3b: booking and waiting visitors

### Who visits (Q2)
- **Ordinary visitors** are Draft 8's **Small Lives**: named ordinary people (Brisa the ferrywoman, Pod the berth-boy, Sister
  Tevey of the Choir, Baker Corvin, Gardener Joss and the rest).
  - Each has a home world, one or two lines, and a faction. Draft 8 gives a faction to only a few of them, so I propose the
    rest for the owner's approval (Q3).
  - They are cheap to add and make the worlds a town.
- **Rare visitors** come later: canon cast members, long-road characters or a Lost Signal, at the plan's 2% rising with
  bright stars. Slice 3b ships ordinary visitors only.

### How one arrives
- **One choosing a day, at 06:00 brain time.** If fewer than 3 visitors are inside or booking, one new visitor is drawn:
  - from the faction the day's **strongest current** leans to, weighted by the factions' callings;
  - picking someone from that faction not met in the last 7 days.
- The memory that drew them is chosen by that current's words among memories of the last 90 days, the same reading the
  society already does. **Never a heavy memory** (grief, worry, very negative weight) for a favour (Q4). A visitor drawn by
  weight sits with it quietly and asks nothing (§3 "Gentle visits").
- **Booking at the Waystation:** every visitor waits there first.
  - Soumaya's own faction: about **1 hour**.
  - Others: **6–24 hours**, shorter for higher standing.
  - Unaligned: a standard **8 hours** (Q5).
  - It runs on timestamps and catches up while the app is closed (the scout's pattern).
- **Cleared:** they fly to their memory and **wait there until met**. At most 3 inside; the rest wait at the Station. Nobody
  leaves unseen and nobody expires.
- **Discovery before fast travel** (King's ruling):
  - The Observatory says who is waiting and **at which memory**, but there is no "fly to them" button until you've met them
    once.
  - You find them by going to that star (tap it, or Search).
  - After the first meeting, they can be flown to from then on.

### Meeting
- At the memory, a small ship sits beside the star with a **name tag**, the same tag the worlds' NPCs already wear
  (`graph/npcBodies.ts`, `NpcTalk.tsx`).
- Tapping it opens the **talk sheet** with three things:
  1. who they are (their line);
  2. what drew them, naming the memory;
  3. **one favour**.
- **They remember how you treated them** (King's ruling). The choices are **Take it up**, **Not now** and **Wave them off**:
  - *Not now* keeps them waiting, with no mark.
  - *Wave them off* sends them home, and is remembered: next time they are cooler, with shorter lines and slower to book.
  - It changes only through kept favours over later visits, never by time or a single apology.
  - Stored in the existing `npc_knows_you` facts (new kind `"visit"`), so their mind lives where the cast's already does.
- **Gentle visits:** a visitor drawn by a heavy memory offers no favour, only a line ("I'll sit here a while"). Meeting them
  pays like a recall's visit and nothing more.

### The favour (slice 1 kinds)
Only kinds whose routes already call `completeQuest` (`server/src/quests/daily.ts`), so finishing one needs no new hook:

| Favour | Done by | Pays |
|---|---|---|
| Look back at this memory | recall it (`review.ts`) | fuel 6, ground 1 |
| Warm a cooling star | tend a cold memory | fuel 6, ground 1 |
| Tie two together | link this memory to another | fuel 6, ground 1 |
| Write a line about it | add a memory linked to it | fuel 6, ground 1 |

- `completeQuest` gets one more step: after the daily card, it finishes any taken visitor favour of the same kind and memory.
  The rule is unchanged: only the user's own act pays.
- Journey steps, world visits and bills join later, when their routes call the hook.

**Daily cards and favours are one signpost, not two** (King's register PURP-13 says the daily cards already duplicate a
signpost). While a visitor's favour is taken, it **takes one of the three daily-card slots**, and that card names who asked.
The cards stop being anonymous chores and become requests from people (Q6).

**Afterward:**
- the visitor thanks you in a line, then goes home;
- the faction gains **ground** (3c);
- the Chronicle gets a line;
- a kept visitor's next visit books faster.

### Drifters versus visitors
- The two never share a word or a look:
  - visitors have a name tag and a talk sheet and come booked through the Station;
  - drifters (King's handoff) have neither, and circle cold stars.
- A visitor never waits at a memory a drifter is circling. Their placement avoids it, so the two moods never overlap on one
  star.

### 3z. Built (2027-01-01)

- **Shared** `shared/stationVisitors.ts`: the 21 Small Lives of Draft 8 §2, each with a home world, a faction and a first line.
  Draft 8 names a faction for only two (Lysa, Sister Tevey). The other 19 factions were my proposal; **the owner approved them all
  on 2027-01-01 (Q3).** Words by faction (what drew them, thanks, the cooler greeting after a wave-off) and
  by favour; `bookingHours` (own faction 1 h, unaligned 8 h, others 6–24 h by how much the faction is felt, +6 h once waved off);
  `favourFor` (due → recall, cold → warm, alone → link, else write a line).
- **Server** `station/visitors.ts` and table `station_visitors` (backup **v28**): one choosing a brain-local day from 06:00 while fewer
  than three are in; faction weighted by the day's standings; a person not met in seven days; the memory whose words pull hardest at
  that faction (last 90 days). A memory with emotional weight ≤ −0.5 draws a quiet visit that asks nothing and pays 3 for the meeting.
  Nobody expires. Meeting, take / later / send home, goodbye; waved off and kept are remembered in `npc_knows_you` (kind `visit`),
  and a wave-off is undone only by a favour kept after it. A favour is kept only by the user's own act, in the routes that already
  pay the daily cards (recall, warm, link, a line tended onto the memory, a new memory linked to it); it pays 6 once and leaves a
  thank-you letter. The minute tick clears booking and leaves one Inbox notice (and a push, inside the cap).
- **One signpost (Q6):** a taken favour takes a daily-card slot. The last unfinished card yields (its pay set to 0, so a hidden card
  can never pay) and the favour shows in its place, signed "⚓ Brisa asked: …". The yield is done when the cards are read, so a day not
  yet dealt is covered.
- **Routes** `/api/station/visitors`: `GET`, `POST /:id/meet`, `POST /:id/answer {take|later|wave}`, `POST /:id/farewell`.
- **Web:** an Observatory row (while booking it names only the faction, never the person); the talk sheet `VisitorTalk` (their
  faction's crest turning in a medallion where a portrait will go, rising motes, words arriving line by line; a "write a line" favour
  is done right in the sheet); a line in the memory's details ("Brisa, the ferrywoman, is waiting here · Meet"); in the galaxy, a
  small bobbing ship beside the star they wait at, and ships with blinking beacons circling the Waystation while they book in
  (`graph/visitorMarks.ts`). Everything is still under reduced motion.
- **Measured** in a real headless browser at 412×915, 1440×900, 915×412 and 412×915 with reduced motion, 0 errors. The sheet moves
  between frames and holds still under reduced motion. Row → meet → take → visiting the star warmed it → thanks → goodbye, walked end
  to end. Found by looking: nested quotation marks, and "has met you before" shown at a first meeting (both fixed). Also fixed an old
  label-loop crash (`Graph3D.tsx`, since Oct 27) that fires when the galaxy refreshes mid-frame.
- **Not built:** portraits (King's stills), canon cast as rare visitors, the booking ring seen up close (checked only by code and the
  galaxy view from afar).

## 4. Slice 3c: faction ground

- **Table:** `faction_ground (id, space_id, faction, source, ref, amount, at)`, append-only.
  - `source = 'favour'` for slice 3b. Later sources are fleet defence and the Commission Board.
- **Never drops while you're away**, and never moves from what you wrote. Only what you chose to do moves it (the plan's
  rule; it is a record, not a mood).
- **Shown:**
  - the Society panel, per faction: a mark plus words ("You've stood with the Open Hand 12 times"), never a bar alone;
  - the Chronicle, a line each time;
  - the Sunday recap, which already has a "society" section and gains one line on ground that moved this week.
- **Thresholds** that open lore, roads and regions are step 5, not here. 3c only keeps the record honestly so step 5 has
  something true to read.

### 4z. Built (2027-01-01)

- **Record:** `faction_ground` (backup v30), written only by `server/src/station/ground.ts`, which only INSERTs (a test reads
  the file to hold that). `(space_id, source, ref)` is unique, so a retried favour never counts twice. `keepVisitorFavour`
  records the ground in the same transaction that keeps the favour. Favours kept before the table existed are carried in once,
  dated when they were kept.
- **One reading for every screen:** `groundTotals` (Society panel + `GET /api/society/ground`, also inside `GET /api/society`),
  `groundChronicle` (merged into the Chronicle without reordering the NPC log) and `groundBetween` (the recap's week). A test
  checks all three agree. The words are in `shared/factionGround.ts`.
- **Shown:**
  - the Society panel: on each faction card "✋ You've stood with the Open Hand 5 times" (only once there is some);
  - on its page, one breathing stone per time (up to twelve, then "…"), the words, and "This week: twice". The stones hold
    still under reduced motion.
  - the Chronicle: "Brisa, the ferrywoman — Was helped — You kept their favour… (what you did)", with the faction's mark;
  - the recap: "You stood with the Open Hand twice this week." under the society section.
- **Wording change:** the recap used to say "{faction} gained ground" about the memory reading. It now says "{faction} drew
  nearer", so "ground" only ever means what you did.
- **The faction mark** (♪ ✋ ◈ ≈ ⛨) moved to one shared copy, `FACTION_MARK`.
- Checked in a real browser at 412×915, 1440×900 and 412×915 with reduced motion: 0 errors.

## 5. Slice 3d: the Hold

- Build the **step 3 rows** of the already-approved list in `docs/specs/the-hold-shop-2026-12-30.md`: Longshore Net,
  Wreck-Teller's Word, and the three ship Wakes. Its rules carry over unchanged:
  - Credits never buy fuel, Lumen, stats, endings or standing;
  - nothing is needed to finish anything;
  - supplies never expire.
- **Where:** the Great Station, as a place you visit, not a menu. The Hold opens from the Station's interior (it already has
  rooms) and from Tools, then **Hold**.
- **Table:** `hold_purchases (id, space_id, item, at, credits)`. Credits are spent through the existing
  `server/src/game/economy.ts` ledger. Prices live in one shared file (`shared/src/hold.ts`).
- **Waiting on:**
  - the owner's look at the item names (that spec's status line);
  - King's item paintings (the board has the request);
  - the four production specs below.

### 5a. The Hold, exact rules (proposed 2027-01-01, waits for the owner)

**Found while preparing the build:** the Credits economy (`server/src/game/economy.ts`, `/api/game/*`) has no screen at all. No web
code calls it, so no player can gather, sell or refine, and every brain has 0 Credits. A shop alone would sell to nobody. So the
Hold is first **the Credits screen**, and the shop is one counter in it. The gathering nodes also have no place in any world (they
are rows with ids only).

**1. Where you gather: out in the worlds, with your ship** (plan: "gathering goods … no panel can do them").
- The three ore belts hang in **Scale** (its belt pieces already exist as Fly-to places).
- The two data signals are in **the Quiet** (the Archive's field).
- The day's three wrecks drift near **the Station** (its debris/annex side).
- Fly to one and park. A **Gather** button appears beside it, like "Look closely". The server refuses unless the travel ledger says
  you are in that node's world. Position inside the world is the client's report, the same game rule as the lore spots.
- Each node shows in the scene with a small animated marker: ore motes circling a belt piece, a slow pulse at a signal, a wreck
  turning slowly. Each carries a shape and a word, never colour alone, and the marker holds still under reduced motion.

**2. Docking is being at the Station.**
- `dock` is refused unless the travel ledger says you are at the Great Station.
- Entering the Hold room docks you, and leaving the Station undocks you. The old buttons stay for tests.
- Selling, refining and moving goods between hold and storage work only while docked, as they already do.

**3. The Hold room: a fifth room in the Station interior** ("Hold", beside the Hangar bay), also opened from Tools → Hold, which
flies you to the Station if you are elsewhere. It moves:
- your cargo as up to 20 crates that settle when goods land and lift out when sold;
- swaying lamps over the counter;
- Credits counting up on a sale.

Under reduced motion it is all still. It holds four parts:
- **Your hold and storage:** crates by good (shape and word), with Store / Load.
- **Buyers:** today's prices from the society's market (`dayPrice`/`dayCap`/`marketFor`, never `postedPrice`), with ▲/▼ and the
  demand left.
- **Refinery:** R-1 and R-2 with their inputs and fee.
- **The counter:** the shop (step 3 rows only).

King's paintings (the room and the two item pictures) replace drawn-in-code placeholders when they land.

**4. Who keeps the counter: Wim Ostler** (canon, the Station's clerk who keeps the berth count; he is not drawn, only his lines).
One line on each purchase, written by me as data for the owner to rewrite. No new character is invented.

**5. The items (step 3 rows):**
- **Longshore Net** (60): a supply. You can carry several. One is used on the first gather that goes past 20 (that gather may fill
  to 30). It is kept until then and never expires.
- **The Wreck-Teller's Word** (30): a supply. Today's wrecks show their kind but **not** how much they hold (that is hidden from now
  on). Using a Word marks the richest wreck today ("the Word points here") and is used up.
- **Bloom, Ember and Dawn Wakes** (400 each): three new trails, bought once and kept for good. They are added to the Hangar's trail
  choices and drawn with her painted flame, tinted. Earned trails are unchanged.
- Credits never buy fuel, Lumen, stats, endings or standing. Nothing here is needed to finish anything.

**6. Table `hold_items`** (backup **v31**, to be claimed on the crew board):
`(id, space_id, item, bought_at, credits, used_at NULL, used_ref NULL)`, one row per unit bought.
- A purchase debits Credits through the economy's own ledger and inserts the row in the same transaction, with an idempotency key.
- A Wake can be bought once.
- A supply is used by setting `used_at` once.
- Prices live in `shared/src/hold.ts`.

**7. Routes:**
- `GET /api/hold`: items, prices, what you hold, and the Word's mark.
- `POST /api/hold/buy {item, idempotencyKey}`.
- `POST /api/hold/word`: use a Word today.
- `POST /api/game/gather`: now also takes the player's world, uses a Net when needed, and is refused away from the node's world.

**8. It serves the story:**
- every buyer answers to a faction;
- a kept favour can be "a Credits haul" for the Ledger;
- Wim's lines;
- the Hold gets a "What next?" answer in `GUIDE_TOPICS` in the same commit.

## 6. Production specs (owner's rule, 2026-12-31: four per piece)

| Piece | Clean asset | Animation layer | Length | Interaction |
|---|---|---|---|---|
| A visitor's ship | the existing Quaternius cast ships (`graph/npcBodies.ts`), tinted by faction **plus** a faction sigil on the tag (never colour alone) | engine flame (shared `flameStrip.ts`); a slow bob while waiting | arrives over ~6 s; waits indefinitely | tap the tag to open the talk sheet; flies home over ~6 s after |
| Booking at the Waystation | the existing Waystation model | ships hold in a small ring around it, one beacon blinking per ship while booking | live, until cleared | tap a booking ship to read "{name}, booking in · cleared in about 3 hours" |
| A visitor's portrait in the talk sheet | **King: one still per Small Life** (16:9 crop to a circle), from the Continuity Bible | a slow light drift over the still (code) | loops while open | none beyond the sheet |
| Hold items | the shop spec's King paintings | per that spec | per that spec | buy → the item lands in the hold, with one line from the shopkeeper |

**No static screens** (owner, 2026-12-31): booking is a ring of real ships at a real Station you can fly to, not a list. The
Hold is a room at the Station.

## 7. Build notes

- **Backup versions:** claimed on the crew board at build time, one per new table (v27 onward).
  - Each table goes into the backup inventory, account deletion and the legacy claim lists.
  - Each is added through `schemaSql` with `CREATE TABLE IF NOT EXISTS`, the same additive pattern as `time_capsules`.
- **Routes:**
  - `GET /api/station/visitors`
  - `POST /api/station/visitors/:id/meet`
  - `POST /api/station/visitors/:id/favour` (take / not now / wave off)
  - `GET /api/society/ground`
  - `GET /api/soumaya/faction`

  **Note:** the old `api/routes/visitors.ts` (drifter visit counts) keeps its path; the new routes go under
  `/api/station/visitors` so the two never mix.
- **Lazy on read:** arrivals, booking and switches are all worked out from timestamps when read, like the scout. There is no
  background job beyond the minute tick's push.
- **Notices:** one push when a visitor clears booking, inside the daily notice cap (build step 6 of the plan, folded in here
  because it is one line).
- **Offline:** works without a cloud key. Lines are authored; the daily NPC script may add flavour when a key exists.

## 8. Done when (per slice)

- **3a:**
  - tests show join, the 21-day stay, the 7-day switch, reflection off → unaligned, and a log line;
  - her panel and the Society panel show it at 412×915 and 1440×900.
- **3b:**
  - tests show booking times, the cap of 3, nobody expiring, the favour paying once (retries included), heavy memories
    never getting a favour, wave-off remembered, nothing crossing brains, and no fly-to before the first meeting;
  - a real browser shows a ship waiting at a star and the talk sheet, at three sizes.
- **3c:**
  - tests show append-only, never dropping, and Society, Chronicle and recap reading the same numbers.
- **3d:**
  - tests show Credits only, a purchase recorded, nothing buyable with the wrong currency;
  - the room shows at the Station.

## 9. Questions for the owner

1. **ANSWERED (owner, 2026-12-31: "Yes booking invites"):** booking in at the Station is the invitation LOCKED rule 7 asks for. Recorded in `docs/lore/LORE_CANON.md` under rule 7.
   *Was:* **Booking is the invitation.** LOCKED lore rule 7 says no NPC enters a personal brain except by invitation. Does booking
   in at the Station count as that invitation? (Without a yes, visitors can't come inside at all.)
2. **Who visits:** Draft 8's Small Lives for ordinary visitors, canon cast and long-road characters as rare ones later?
3. **Their factions:** Draft 8 names a faction for only some. May I propose the rest, for your approval line by line?
4. **Heavy memories:** a visitor drawn by grief or worry sits quietly and asks nothing. Right?
5. **Booking times:** own faction about 1 h, others 6–24 h, unaligned 8 h. Fine as a start?
6. **One signpost:** may a taken favour take one of the three daily-card slots, so cards become requests from people?
7. **Buffs later:** build the faction buffs after 3a has run a few weeks, not in this step?
8. **ANSWERED (owner, 2027-01-01: "Yes"):** the step 3 Hold names stand as written: Longshore Net, the Wreck-Teller's Word, and the
   Bloom, Ember and Dawn Wakes.
   *Was:* **Hold item names** (from the shop spec): approve as written, or rename?
