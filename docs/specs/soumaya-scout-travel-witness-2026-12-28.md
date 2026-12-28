# Soumaya inhabits the worlds: travel + witness

**Status:** plan approved by the owner 2026-12-28. Build in slices; each slice is merged only on the owner's word.

## Context
She chats, remembers and runs background jobs, but in the galaxy she is parked. NPCs live in the worlds; nothing she
knows about them comes from being there. Goal: she goes places, sees things, and can truthfully tell you what she saw.

Proposed order: (1) travel, (2) witness, (3) world skills, (4) reports. Build 1 + 2 together first.

## What the code does today (checked)
- One ship ledger, the user's (`travel_journeys`, `TravelRepo`). It moves only when the user drives, and it
  drives Fuel, world gates and Book finds. She has no position of her own.
- NPC whereabouts and activity are pure functions of the clock (`npcLocation` 2 h slots, `npcDoing` 30 min slots,
  `worldLife` in `shared/societyLife.ts`). The server can compute who is where without any 3D scene.
- That activity is ambient ("refuelling", "trading fuel with the Broker"). Nothing has an outcome or leaves a trace.
- NPC ticks are lazy: they run when a client looks.
- A 5 min background loop exists (`server/src/index.ts`, `AUTONOMY`).
- Chat and Telegram already get a worlds snapshot (`server/src/worlds/awareness.ts`).
- Places inside a world come from 3D scene names (web only); `shared/placeLore.ts` lists landmarks the server can use.

## Is the world up to par?
Partly. She could witness "who was there and what they were doing", which gets repetitive fast. To be worth asking
about, the world needs **happenings**: small events with a beginning and an outcome.

- **Slice 0: happenings.** `shared/happenings.ts`, pure and deterministic like `npcDoing`: for (world, slot, society)
  return zero or one event built from the NPCs present (their pair, activity, faction, topic) and the landmark.
  Most slots return nothing, so an event means something. Written lines only, no model needed, never reveals lore
  secrets. The same function lets the user see the event if they are there too, so it is real in the world, not
  only in her log.

## Slice 1: travel
- Her own state and journey log, per brain. Never touches the user's ship, Fuel, gates or finds.
- The background loop moves her: stays about an hour, hops between landmarks, then travels on. Deterministic
  choice with a logged reason ("Bex is there", "not been in a while").
- You see where she is: map marker, "Who's here" entry in that world, label on her galaxy ship.
- Kill switch like Eternity's (Settings: Stop / Resume). If `AUTONOMY=off` she stays home.

## Slice 2: witness
- When she is somewhere on a tick, record what `worldLife` + happenings show there, marked `witnessed`.
- Only what a tick actually saw. Downtime leaves a gap; nothing is invented afterwards.
- Kept in its own tables, **not** memory nodes, so it never mixes with your words or changes your galaxy.
  Label everywhere: your words / what she saw / what she thinks about it.
- Ask her "what did you see?": recent entries go into the existing worlds snapshot; an agent tool searches older ones.
- A "Her log" panel; no push notifications.

## Later (not in this build)
World skills (read strata, tend, errands, research from her own log) and return reports.

## Files
- shared: `happenings.ts` (new), types + schema for her state and log
- server: `db/client.ts` (additive tables), new `repositories/soumayaTravel.repo.ts`, `soumaya/travel.ts`, `soumaya/witness.ts`,
  route, one job in the background loop, `worlds/awareness.ts`, new tool in `agent/tools/`
- each new table: `backup/inventory.ts` (the next free versions after King's `world_events`, which was to take 13, since renumbered to 17; so 14 and 15 + `TABLE_ADDED_IN`), `auth/spaces.ts`
  (`SPACE_SCOPED_TABLES`, `LEGACY_CLAIM_TABLES`)
- web: log panel, map marker, "Who's here" entry, Help, `api/client.ts`

## Verification
- Unit: same clock gives same happenings; she never moves the user's ledger or unlocks anything; no entry without a tick.
- Simulate 30 days with a script: count distinct places, happenings per day and repeated lines; tune from the numbers.
- Server suite, `backupOldCopies`, typecheck, build; real-browser check at phone and laptop width.
- Process: spec committed to `docs/specs/` and approved before code; each slice pushed separately; you approve merges.

## Decided (owner)
- She only goes where you have already been.
- Happenings come first (slice 0), then travel, then witness.
- AI writes the lines, and they must not drift from the lore.

### How AI lines are held to the lore
- Code decides the facts: who, where, what, outcome. The model only words them.
- Wording is requested in the existing one-call-a-day character script (`npcs/dailyScript.ts`), for that day's few happenings.
- A validator rejects a line that names anyone or any place not in the facts, hits a forbidden-secret list, or is too long.
  A rejected or missing line (no key, call failed) falls back to a written template.
- Her log stores the facts; prose is presentation only. This lowers drift a lot but cannot prove none, so the panel
  shows the plain facts beside her words.

## Decided: she stays part of you ("scout and return")
One ship, one companion. With you in a world, she is aboard and remembers what you both see. While you are away,
your ship stays put and she goes out as a small scout light, then returns to you and can tell you what she saw.
No second character and no second ship. This changes the slices above as follows:
- Travel: her state is only the scout's whereabouts; opening a world recalls her to you.
- Witness: two sources, "we saw" (aboard with you) and "I scouted" (apart).
- Show: the scout is a small light (a shape and a text label, not colour alone; still under reduced motion). Your
  galaxy and ship look as they do now; the only addition is where she is, in words.

## Owner additions: she travels for a reason, and obeys the world's rules

### Every trip has a reason, and it is shown
`soumaya/intent.ts`, deterministic, picks one candidate from what already exists, restricted to places you've been:

| Source | Existing code | Example reason |
|---|---|---|
| A question you left open | `analysis/inquiry.ts` `listInquiries` | "You never answered what you asked about your brother." |
| A lore thread with no ending | `shared/storyRoads.ts` + `story_roads` | "The Ward's soup road is still unfinished." |
| Someone not checked on | her log: longest since she saw a character you've met | "I haven't seen Calend in a while." |

- Each source maps to a place by rule (thread and character: their world; open question: the world tied to its
  topic, falling back to People or Deep Past). No honest candidate means she stays with you, not a random trip.
- The reason is stored with the trip and shown wherever her location is: "In the Deep Past, because ...".
- The reason comes from templates on the server. Your question or memory text is never sent to the AI for this.
- A trip ends when she has looked (and the log says what she found, including "nothing new").

### Same rules as you, her own stores
- Departure uses the same gate checks as yours (relic and story gates, Eternity's chain through intermediate
  worlds). Pull them out of `TravelRepo.depart` into one function both use, so they cannot drift apart. No teleport.
- Because she is part of you, the relics you hold are what open gates for her. She cannot earn, claim or unlock
  anything, and the owner's gate exemption gives her no places you haven't actually been.
- She has her own reserve that refills with time and pays the same chart cost (`warpCost`). When short, she drifts
  (slower) or rests. Your Fuel is never read for spending or changed.

Added checks: her trip never changes your Fuel, ledger, relics or Book; a locked gate refuses her; every trip has a
reason; Eternity takes the full chain.

## Owner addition: hard to work out, never unsolvable
"Real Elden Ring difficulty but not so cryptic you can't figure it out." The challenge is figuring things out, with no
combat in this plan.

- Happenings carry **clues**: an outcome can point at a hidden place, a lock or a thread, in the world's own voice.
- Fairness rules, checked by tests: every answer has at least two independent clues; each clue is reachable with
  what you already have; no clue exists only in a moment that cannot come round again; AI wording may never add,
  remove or reword the clue itself (clue lines are written by hand and passed through unchanged).
- No markers, counts, percentages or "you missed it". Her log records what was seen, not what it means.
- **Help only when you ask.** First ask: what she saw. Second: which things seem connected. Third: where to go or
  what to try. She never states the full answer, and never offers unprompted.
- Her scout can bring you a clue but cannot solve or open anything for you.
- Slice 0 therefore includes a small clue design: 3 threads to start, written as fact, clue 1, clue 2, answer,
  three hints. You judge the difficulty on those before more are written.

## Build order
0. Happenings (visible to you when you are there) · 1. Scout travel · 2. Witness + "ask her" · later: skills, reports.

## Pitfall check (2026-12-28, against the code) — these override the sections above where they differ

Measured over 30 days: the share of two-hour slots with two or more speaking characters is 98% at the Great Station,
78% Scale, 64% Quiet, 26–41% Growing Place / Deep Past / People, 8% Eternity, and **0–3% in the nine newest worlds**.

| # | Pitfall | Fix |
|---|---|---|
| 1 | Happenings built from characters would almost never occur in the newest worlds | Two kinds: character happenings, and place happenings that need no one |
| 2 | "Your ship stays where you left it" is false: opening the app already sends it home (`recallHome`) | Leave that as it is. The scout never touches it |
| 3 | A world cannot answer a personal open question, so that trip reason would be hollow or invented | Questions: she goes somewhere quiet to think it over, and claims no answer. Trips that find things come from lore |
| 4 | Character meetings are recorded on the device only, so the server cannot know who you have met | "Someone not checked on" uses her own log. Threads use roads you have taken (`story_roads`) |
| 5 | The scout cannot advance a road, so one reason would repeat forever | A reason rests for 7 days after a trip |
| 6 | Eternity's chain rule reads your ledger | The same rule, given her own legs. Gates re-checked through shared code; a visited world is otherwise open |
| 7 | Looking via NPC ticks would claim relics and stir things | Witnessing calls pure functions only (`worldLife`, happenings). A test proves no other table changes |
| 8 | Character activity depends on your recent memories, so it may not recur | Clue happenings depend only on world, time and cast |
| 9 | The chat model could blurt an answer it was given | Answers and hints stay server-side, served by code one tier per ask; the model never receives them |
| 10 | Clue answers in shared code would be readable in the web bundle | Clue text in shared, answers and hints in server only |
| 11 | The daily character script carries private memory context | Happening wording is a separate small call given the facts only (one more call a day when a key is set) |
| 12 | A check cannot catch every invented detail in AI wording | Keep the plain facts beside the words; clue lines are never AI-written |
| 13 | Her log would grow without limit | Keep 90 days of ambient entries; keep happenings and clues |
| 14 | Several new tables | Each gets its own backup inventory version, `TABLE_ADDED_IN`, space-scoped and legacy-claim lists |
| 15 | Another batch is in flight and may touch the same screens | Slice 0 starts in new files; rebase before wiring into the world screens |

## Second pitfall check: overlap with King's Slice 1 (2026-12-28)

King has started an event layer (history store, places registry, meeting engine, read API). Nothing of it is pushed yet, so
this is checked against King's description, not code. It covers most of Slice 0 here, so **Slice 0 is not built separately**:
happenings and clues become event types in King's store.

For King's design:

| # | Risk | Ask |
|---|---|---|
| K1 | A meeting engine with its own schedule would contradict where `npcLocation` already puts each character on screen | Derive meetings from `npcLocation` and `npcDoing` pairs; never place anyone |
| K2 | Activity captions and topics come from the viewer's memories. In one shared record they would leak between brains | Shared world events hold no brain-derived text. Anything personal is per space |
| K3 | A read API can reveal worlds not yet visited | Filter to visited worlds |
| K4 | Relic anchors as places can reveal where relics are | Never return anchor positions or relic places |
| K5 | The listed places miss most worlds; `shared/placeLore.ts` already names landmarks in them | Include it in the registry (nothing invented) |
| K6 | Restarts or overlapping ticks can write an event twice, and append-only cannot remove it | A unique key per kind, slot, place and participants |
| K7 | With the loop off or during downtime, events are missing | Say so as a gap, or derive past slots from the clock; choose one |
| K8 | Both lanes add tables | One backup version each; agree the numbers before pushing |

Still open in this plan:

| # | Pitfall | Fix |
|---|---|---|
| 16 | The travel ledger says you are in a world even after you close the app, so "we saw" would record while you are away | "We saw" needs the open app to report it |
| 17 | "Away" is undefined | No app report for 15 minutes |
| 18 | You return while she is mid-trip | The trip ends at once; the log keeps only what she had reached |
| 19 | Guessing from chat text whether you asked for a hint will misfire and could spend tiers | An explicit "hint" button or command |
| 20 | A clue's moment might not come round | A simulation test: every clue recurs within 7 days |

## King's reply (2026-12-28)

King reports the event-layer design amended: happenings derived from `npcLocation`/`npcDoing`, no memory content, reads
limited to visited worlds with no relic positions, places from `shared/placeLore.ts`, deterministic keys with
insert-or-ignore, downtime left as a gap, `world_events` at backup version 13 (renumbered to 17 on 2026-12-28, owner ruling: `npc_knows_you` landed first at 16), and King's later slices defer to this spec.
Not yet checked against code (nothing pushed).

**One more risk (K9):** `npcDoing` is not the same for every brain. A character's solo activity is weighted by
`calling` and `ordinance`, which come from the viewer's memories. Shared events must use only what is the same for
everyone: location, the pairing, and the pair's trade-or-discuss roll. Never solo activity, caption or topic.


## World skills (planned with the owner 2026-12-28; built after travel and witnessing)

Called **knacks**, because "skills" already means the user's own abilities in this app.

Decided: growth shows in what she says and in a visual cue (no levels or bars); it comes from both of you, with things done together
counting more than her solo trips; anything that would change the brain is a suggestion the user approves; the first
knack is **Reading strata**. Common rule: a knack changes what she notices or brings, never solves or unlocks.

Others, later: Tending (Growing Place), Errands (Great Station), Research (Quiet).

### Reading strata (first)
Needs a visited Deep Past. On a trip there she reads one layer and brings back one of:
- **A rubbing:** part of a line from a lore entry you have not found. It is not a find and lights nothing; you still
  have to go and look.
- **Something of yours:** a memory of yours resting in that layer, offered as a gentle prompt to recall it. Read on the
  server, never sent to the AI. (The Deep Past has only 7 lore finds, so this is what keeps the knack alive.)

| Stage (never named to the user) | What changes |
|---|---|
| First | One rubbing or one memory, described plainly |
| Next | She can say which layer it came from and what it was lying near |
| Later | When asked, she can say which rubbings seem to belong together |

**Visual cue (owner-approved):** small facets around her scout light, one per stage, and a change in the shape of its
trail (longer and more braided as she grows). Both are still when reduced motion is on, with a few words on tap ("reads deeper now"). Told by shape and text, never colour alone. The trail change is
the scout's only: her ship, its existing trail colours and the galaxy look as they do today.

Connections are only offered when asked, the same as hints. Growth is stored server-side and never shown as a number.

Checks: a rubbing never writes to the Book; nothing changes in the brain; no forgotten memory is ever surfaced; the
same memory is not offered again for 30 days.

### Errands (second knack, planned 2026-12-28; needs King's event layer and travel first)

Decided: she carries **both** questions and keepsakes; an errand **can fail, fairly**; **one at a time**.

- **Who:** only characters she has seen with you (the server does not know your meetings) and in worlds you have visited.
- **Question** (from the start): you pick from a short list built from what you have already found.
- **Keepsake** (as the knack grows): she shows something you have found and reports the reaction.
- **Travel:** she has to reach the character, who moves (`npcLocation`), paying from her own reserve.
- **Failing:** the character has moved on, or will not say until something has changed. She always says which and why,
  in words, so another try can succeed. Nothing is lost and no Fuel of yours is spent.
- **Limits:** a reply points and hints. It never counts as a meeting, find, gift or road step, and never states a clue
  answer. A reply does not repeat until something has changed.
- **Writing:** replies are hand-written or checked lines (there are only 8 rumours today). Start with 3 characters,
  3 questions each, and judge them before writing more.
- **Checks:** a failed or successful errand changes no story, meeting or relic table; every failure reason can be
  cleared by something the user can do or by waiting at most 7 days.

## AI for variety, with no one checking sentences (owner, 2026-12-28; replaces the earlier approve-every-line reading)

AI is there so characters never sound the same. Neither the owner nor users will fact-check its output.

- Each reply is two parts: **the core** (the information: fixed text, shown unchanged) and **the manner** around it (a
  short lead-in or closing gesture, AI-written in the character's voice).
- The manner may carry no information. Automatic rules reject names, places, numbers, items, instructions, promises and
  banned words, and cap the length. A second model check rejects anything that states or implies a fact.
- Any rejection, doubt, error or missing key: the core is shown alone. Nothing waits for a person.
- Recently used manners are not repeated.
- What this guarantees: the core is never altered. What it cannot guarantee: that a lead-in is never odd in tone.
- Applies to errand replies, happenings and hints. Clues and answers get no manner at all.
- Before release: generate a large sample, measure how often checks reject and repeat, and tighten from the numbers.

### Tending (third knack, planned 2026-12-28)

Decided: she **spots and points**, you do the tending; a stalled Journey comes up **only when you visit or ask**.

- Builds on `analysis/garden.ts` `suggestGardenPlots` (cold, untended) and the 30-day Journey inactivity rule
  (`analysis/temporal.ts`). No second detector.
- As it grows: she leads you to a plot; then says why it is going cold; later notices a Journey slowing before 30 days.
- She never tends, writes to a memory or Journey, or sends a notification. Revisiting stays your act.
- She reads only on the server; nothing from a memory goes to the AI (the manner around a line carries no information).
- Checks: a visit by her changes no memory, review schedule or Journey.

### Research (fourth knack, planned 2026-12-28)

Decided: **a hybrid** — her own log and your Book first, with links to your memories; findings arrive **both** as a note
waiting on a desk in Quiet and as an answer when you ask.

- A finding always starts from something she gathered or you found in the Book. A memory is added only as a link to it,
  never as the subject.
- A memory link is shown only with a stated reason you can check ("both mention a door"), labelled as what she thinks.
  No honest reason, no link. Forgotten memories are never used.
- Matching runs on the server; no memory text goes to the AI. No web.
- At most one new note on the desk; no notification, badge or count. Unread notes are replaced, not piled up.
- A finding never states a clue answer and changes nothing in the Book, the brain or a Journey.
- As it grows: links two of her own observations; then reaches further back; later crosses two worlds.

**All four knacks are now planned.** Build order: King's event layer → scout travel → witnessing → Reading strata →
Errands → Tending → Research.

## Review amendments (2026-12-28) — these override earlier sections where they differ

1. **World events are derived, her log is stored.** A shared event is a pure function of the clock (location, pairing,
   trade-or-talk roll), so any past slot can be recomputed; King's store is a record of it, not the only source, and
   downtime leaves no hole in world history. Her witness log does keep gaps: she only records what she was there for,
   never backfilled. Each witness entry and clue stores its own copy of the facts, because a later change to the cast or
   rules would change what the past derives to. **King agreed (relayed by the owner, 2026-12-28): past events are derived from location and pairing; no solo
   activity or memory content. The restore drill on Railway must be practised once before the event table is merged.*
2. **"We were there", not "we saw".** Recorded only when the app reports that world on screen, the page visible, for at
   least 10 seconds during the event. An open or background app records nothing. Replaces pitfalls 16 and 17 for this
   purpose; "away" for the scout stays 15 minutes without any report.
3. **Gate refactor is its own step, before the scout.** First pin your current `depart` behaviour with tests for every
   gate and refusal, then move the checks, with those tests unchanged. Her code calls it only after that lands.
4. **Simulate her itinerary for 30 days** before fixing her reserve numbers. A reason is chosen only at departure (there
   is no queue) and cannot change mid-trip. Report trips per day, time resting, and repeated reasons.
5. **Errands start thin.** The list comes from her log, including moments you shared, so it fills as you visit. Judge
   the knack only after the log has a couple of weeks in it.
6. **Which of your memories she may bring back (decided):** it depends on where you are in life now and on what she is
   helping you get through. Not a fixed filter.

### Choosing the memory
- She first reads your current state from what exists: the current life season and its trend
  (`repositories/lifeSeasons.repo.ts`), recent emotional weight, check-ins, and active Journeys.
- Then picks what would help: in a hard stretch, something you got through or were grateful for; while pushing on a
  Journey, a lesson that bears on it; in a calm stretch, something long unvisited, heavy ones included.
- She says why in one line ("you have been carrying a lot; you got through something like this before"). The line is
  a fixed template and states only what the signals show.
- Floors: never forgotten; in a hard stretch never a painful memory; "not this one" removes it for good; if the signals
  are thin or unclear, she picks a gentle one or none.
- **The model may help choose (decided):** code first applies every floor and builds a short list; the configured model
  only picks one id from it, or none. It writes nothing that is shown. Its answer is rejected unless it is on the list.
  No key, an error or Research Mode off: the simple rules above decide.
- This replaces "never sent to the AI" for the short list only.
- Checks: tests with a made-up hard stretch, calm stretch and no data, showing what she picks and refuses.

## Backend requirements (owner: "backend systems working properly are crucial here")

A slice is not ready to merge until each of these is shown by a test or a measured run.

| Area | Requirement |
|---|---|
| Restarts and deploys | A restart at any step (departing, mid-trip, writing an entry) resumes or ends cleanly; nothing runs twice |
| Double running | Two ticks, or a tick and an open app, cannot both move her or spend her reserve (one transaction, unique keys) |
| Privacy | Every new row is scoped by brain; a test with two brains proves neither sees the other's log, choices or memories |
| Account delete and legacy claim | New tables are covered by both |
| Upgrades | Additive migrations only; boot tested on a copy of an older database |
| Backups | New tables listed with their own version; an older backup still restores (guard test) |
| Your own data | A test that her activity changes no memory, Fuel, travel ledger, relic or Book table |
| Load | The loop handles 20 brains per tick; measure its time with 100 brains and a year of log before release |
| Failure | An error for one brain is logged and does not stop the others; the model failing never blocks a tick |
| Seeing it work | A status line in Settings: last tick, last trip, last error, so silence is not mistaken for health |
| Kill switch | Stop takes effect before the next write |

Order of proof for each slice: unit tests → a simulated 30 days → the full server suite and typecheck → a run against a
copy of real data → merge on the owner's word.

**Still unproven for the whole app:** restoring a backup on Railway has never been practised. Do that drill before the
first slice that adds tables.

## Scale: without the ship she is small and slow (owner, 2026-12-28)

Her travelling without the ship shows how far apart the worlds are and how much speed the ship adds.

- Travel time comes from the chart distance (`WORLD_COORDS`), not the fixed 10 and 40 minutes of slice 1.
- On her own the scout is small and slow; the same leg with the ship is many times faster, and both figures are shown
  side by side ("3 hours alone; minutes aboard").
- Shown on the World map (she is a tiny mark against the chart) and in words. Your galaxy and ship look as they do now.
- Never slows your own travel. Times are tuned from a simulation so trips still finish, including recalls.
- The Scale world already shows one real thing at real size (the ISS); this is the first use of scale for distance.

**Built:** 120 chart units an hour (about 1.2 to 4 hours one way), half that when her reserve is empty; the map shows the
latest trip's progress, since opening the app calls her home.

**Built (witnessing):** `scout_log`, one row per character per half hour, kept 90 days. It holds who was there and what
they were doing; happenings and clues are not built yet. Settings shows the sightings and the last background check.
The check time is kept in memory, so it is blank after a deploy.
