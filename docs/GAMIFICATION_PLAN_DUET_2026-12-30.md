# Soumaya Second Brain: return loops and gamification plan

Dec 30, 2026

> **Read this first (Dec 30, late).** The plan grew through the day, so the later sections win wherever they differ from the early ones. The sections near the end (“Top 3 to build first”, “What brings people back, and the gaps”, “Build order” and “Open questions”) come from the start of the day and miss later decisions. The core loop is also written twice; the first version, at the top, is the current one.
>
> **Build order and where it stands (updated Jan 1, 2027):**
> 1. ✅ Built: looking back pays near capture (trace with a line 12, review 10, link you make 4, memory 15) and the daily cards live on the server as quests (`docs/specs/recall-pay-and-server-quests-2026-12-30.md`).
> 2. ✅ Built: traces of her (PR #233), the Sunday recap and the evening mood tap (PR #230), and time capsules (PR #234). Time capsules were built as their own feature, “set down in the Quiet”, not as a kind of trace.
> 3. Partly built: Soumaya’s faction and its gift (PRs #240, #241), visitors who book in at the Station (PR #244), the 19 approved factions (PR #246), and ordinances and petitions (PRs #242, #243). Not built yet: the faction ground ledger (slice 3c) and the Hold screen with its shop (slice 3d, `docs/specs/the-hold-shop-2026-12-30.md`).
>    Also built, ahead of the order: Lumen, her five stats, her three skills and her stat screen (PRs #228, #229), and the Strands (PRs #239, #245, #248).
> 4. **Next (owner, Jan 1), the two depth fixes:** ✅ a cap on her total stat levels, so builds differ (built Jan 1: her light holds 20 levels in all, `docs/specs/lumen-and-her-stats-2026-12-31.md` §11); then a thin Static that comes on its own, at random, with one Knot (proposed Jan 1, waiting on the owner's answers: `docs/specs/static-swells-and-first-knot-2027-01-01.md`), so her stats and skills have something to push against. After those: the faction ground ledger, one long road, and visitors who compete for one open slot.
> 5. Write the 13 unbuilt side roads.
> 6. The First Morning opening (it needs art; ask before any Kling generation).
> 7. Her Wisp’s three states, the regions, and the rest of the Static and the Knots.
> 8. Last: the endings, the Unison and the broken-name path.
>
> **Notices:** push on `main` already has quiet hours and a limit of one push a day in total (`packages/server/src/push/`), so the Wisp’s “she’s home” notice shares that one slot with reminders.
>
> **Gardener’s name:** Maren’s heir is called the Sower in this plan, because “the Tender” is already Junia’s captain title and the fleet’s Tender Squadron. The code and lore files still say the Keeper.
> The owner decided later on Dec 30 that the lines characters speak change to the Sower too, as its own change after step 1. File names, ids and the locked lore drafts stay as they are.
>
> **Panels (added Dec 31):** “The Panels: every tab serves the story”, right after the two-minute visit, audits the Panels tabs and gives each one a keeper, a place in the story and a job in the loop. Revised Dec 31 with your calls: Money is removed, Dorrow keeps Agenda and Wim keeps Progress, and panels only prepare a quest while places settle it. Its word-only changes can ship at any time. The rest rides along with steps 2, 3, 6 and 7 above, and it adds no new step.


Soumaya already has most of a game; what it lacks is one loop where a memory you write turns into something in the world that waits for you and asks you to act. Read from the `main` branch (merge `ec630a6`, Dec 30 2026), read-only.

## The core game loop

**Your memories call visitors; visitors bring quests; quests are the app’s own jobs; finishing them moves factions, lore and the galaxy itself.** Writing is never a chore beside the game, because what you write decides who arrives tomorrow. Every existing system becomes either a quest, a reward, or a place.

### Moment to moment (a 1 to 5 minute visit)

1. **Arrive.** The Observatory’s “while you were away” report (`Observatory.tsx`, `analysis/awayDigest.ts`) leads with who is waiting, what Soumaya’s scout brought back (`soumaya/scout.ts`), and any ripe Seed Pod.
2. **Meet a visitor.** It is docked at the memory that drew it. The talk sheet (`NpcTalk.tsx`) names that memory and offers one quest.
3. **Play the quest with tools that already exist:** link two memories (galaxy), recall a pod (`GardenRecallSheet.tsx`), tend or affirm a memory (`GardenTendSheet.tsx`), take a Journey step (`GardenGroveSheet.tsx`), travel to a world (`TravelPanel.tsx`, costs fuel), finish an action (Agenda), or answer a question by writing. A step done in a panel makes the quest ready; it’s paid when you hand it in where the giver is (see “Panels prepare, places settle”).
4. **Get paid:** fuel (`economy.ts`), faction ground (new), a Chronicle line (`ChronicleFeed.tsx`), and sometimes a Book light (`StoryBook.tsx`) or relic stirring (`relics/stirrings.ts`).
5. **Write.** Any memory, diary style included, shifts the currents (`shared/society.ts`) that pick tomorrow’s visitors.

### Daily

- Up to 3 visitors waiting, chosen by the day’s strongest currents and the factions’ callings.
- Seed Pods due for recall; the streak with shields (`streak.ts`) advances on any quest or recall, not only capture.
- When you leave, Soumaya scouts; one notice tells you when she lands with a find.
- Tonight’s world meetings, worked out from the clock (`shared/happenings.ts`), show ahead as something to catch.

### Weekly

- The weekly review (`agent/tools/weeklyReview.ts`) becomes “the week in the galaxy”: which faction’s ground moved, a new lore chapter (`lore/engine.ts`), groves that grew.
- The Commission Board (`CommissionBoardPanel.tsx`) posts one larger faction quest that spans a few days.
- A relic trail opens or closes (`relics/stirrings.ts` windows).

### Long term (months to years)

- Faction ground crosses thresholds that open lore entries, side roads (`story/roads.ts`) and landmarks through the change rail (`worlds/mutation.ts`).
- The galaxy ages: memory count opens outer rings and regions with new visitor kinds, on top of rank (`rank.ts`), Hangar unlocks (`shared/unlockables.ts`) and the 365-memory Singularity.
- The Eternity gate (relics), the Book filling, and Life Seasons (`LifeSeasonsBand.tsx`) mark eras.
- Procedural lore keeps writing after the authored canon runs out, so the story does not end.

### Which faction asks for which job

| Faction | Leans on | Quests it brings (existing features) |
| --- | --- | --- |
| The Choir | reverence, peace | Recall a Seed Pod, answer a reflection question, Life Vision, a quiet visit to Quiet Archive |
| The Open Hand | giving, weight | Write about or reach out to a person, close an open thread in People |
| The Ledger | ambition, appetite | Keep a promise (finish an action or keep a reminder), take a Journey step, a Credits haul |
| The Undertow | friction | Review a contradiction, affirm “still true or changed” on an old belief |
| The Wardens | friction, appetite | Clear an Inbox item, link an orphan memory, a fleet defense |

### Unfinished work the loop depends on

- **Commission Board offers and rewards** were deferred; the board only routes to other screens (`CommissionBoardPanel.tsx` header). Visitor quests need that offer, accept, reward step built.
- **One Soumaya panel** is proposed and awaiting your approval (`docs/design/soumaya-art/soumaya-panel-plan.md` on the `claude/soumaya-second-brain-v1-m4z4hc` branch). Her face and scout-activity changes are saved there as patches, not in the app.
- **Relic buffs design pass** and server-side find checks were left open (`PROJECT_STATE.md`, Oct 29 entry). Relics as quest rewards need these settled.
- **Invite-only sharing and shared public worlds** are designed only.
- **Demo-mode cleanup:** `demoGalaxy.ts` is gone on `main`, but demo switches remain in `packages/web/src/graph/soumaya.ts`.
- **Status docs are stale:** `PROJECT_STATE.md` stops at Oct 29 and `TASKS.md` is flagged stale, so what is deployed today needs checking before this builds on it.

## The two-minute visit

Most days are short, so the app opens on three small things that each take under a minute and finish a day on their own, with one button into the deep game for days you have time.

**What’s on screen when the app opens:** the Observatory (`web/src/components/Observatory.tsx`), which already shows the “while you were away” report (`server/src/analysis/awayDigest.ts`) and today’s quests (`web/src/components/quests.ts`). It becomes three cards, best first:

1. **Greet a visitor.** One waiting visitor, with the memory that drew them named. One tap says hello and saves their quest for later; nothing else is asked. Uses the talk sheet (`NpcTalk.tsx`).
2. **Read the scout’s report.** One headline from her last trip and one find to keep or wave off (`server/src/soumaya/knacks.ts`, with the no-repeat rules below).
3. **One quick memory.** A single question Soumaya asks, drawn from your open questions (`server/src/analysis/inquiry.ts`) or this day last year. One line is enough.

**What that one line pays, right away:** the star appears and glows in the galaxy; fuel as capture already earns (`economy.ts`); a Lumen spark for the day’s first memory; the day’s streak (`server/src/streak.ts`); and one line on what it stirred, such as “Someone at the station noticed”, because your writing sets tomorrow’s visitors.

**The way in to the deep game:** one button under the cards, pointing at the single best deep thing today: an expedition that’s ready, a storm this week, or a dropped Lumen cache. Eternity’s daily presence toast (`web/src/graph/eternityPresenceToast.ts`) keeps its place.

**Rules:** three cards at most; closing the app after them is a complete day; nothing nags; the galaxy loads behind the cards so they appear first.

**Your play style (you choose it) and her faction (your memories decide it)**

You decided on the call to keep both. Her faction comes from your memories and decides who she is: her buffs, her visitors and the story. Your play style is a choice, “what I’m here for”, and it only decides which card leads your two minutes and what that card offers. The two never touch the same thing, so they can’t conflict or double up.

| Style | Spade’s name | What the lead card offers | Systems it uses |
| --- | --- | --- | --- |
| Journal | Diarist | The evening check-in, one quick memory, On This Day | Capture, the mood tap, `onThisDay.ts` |
| Reflect | Thinker | A trace of her, a “how I see it now” line, a link to make, one of Soumaya’s questions | Traces, garden tending, `analysis/inquiry.ts` |
| Build | Planner | A Journey step, an action to finish, a goal check | Journeys, actions, Mind |
| Venture | Explorer | A wisp mission, a region to traverse, this week’s storm or a dropped cache | Scouting, regions, the Static |
| Story | Storyteller | A road chapter, a visitor’s quest, a Book or Codex entry | Side and long roads, visitors, the Book |

- **Renamed to fit the lore:** “Storyteller” is how the lore describes Ossian Reed, and “Explorer” is already a ship’s description in `shared/src/unlockables.ts`, so all five get plain names that the lore doesn’t use.
- **It only weights the cards.** No style locks, hides or slows anything. Every card stays one tap away, and the other two cards keep rotating through the rest.
- **Change it any time,** from the card itself or Settings, and it takes effect on the next card. Choosing none gives an even mix, which is also how the first week runs.
- **Rewards stay equal across styles,** so no style is the better deal.

## The Panels: every tab serves the story

Dec 31, revised the same day with your calls. An audit of the Panels tabs on `main` at `7cd6e369` (`web/src/components/RightDock.tsx`), against your crew-board rule that every function must serve the story. Each tab is written the way the time-capsules spec was reworked: why someone opens it, what it is in the story, and what changes.

> ✅ Your calls (Dec 31): **Money is removed from the app entirely**, and Dorrow Quint and Wim Ostler get new work. Panels prepare a quest, but places settle it, so nobody plays the whole story from the home galaxy. Keepers' lines are allowed, as word sent from their world. Mind's "skill" shows as "Craft". Insights is folded, with its duplicate sections moved out. Pell's own notes arrive a day late.

Apart from Money, no tab is removed, renamed or reordered. The plain names stay on the tabs, so someone who only journals can always find Agenda. The story goes in a line under each panel's title, in the words of its main action, and in the quests that send you there.

### What's in Panels today

Soumaya and Hangar moved into her own panel on Dec 30. With Money gone, Panels holds nine tabs.

| Tab | What it holds | Part of the game today? |
| --- | --- | --- |
| Details | One memory: its mass and importance, what it's tied to, edit, rest it (archive) or delete, your earlier answers, a one-line lore (`NodeInspector.tsx`, `graph/lore.ts`) | No |
| Browse | All (filters for "going cold" and "drifting, no links"), Folders (including Archived, plus a Markdown export) and Hubs (constellations) (`NodeList`, `LibraryPanel`, `SectorView`) | No |
| Mind | Ten kinds of thing you're pursuing or becoming: goals, ideas, skills, people, identity, mental models, intentions, coming events, motivations and Life Vision, plus "Thinking now" (`MindPanel.tsx`) | Mind fuel, with its daily cap |
| Your Words | Your own words exactly as you said them, searched with receipts, and the review of what you flagged to forget (`WordsPanel.tsx`) | No |
| Agenda | Action items and reminders: snooze, acknowledge, add (`ActionsPanel.tsx`) | Finishing an action pays 3 fuel |
| Insights | About fourteen sections in one scroll: her daily digest, connections today, latent connections, how your thinking evolved, what she believes about you, her self-check, emotional weather, going cold, dormant, constellations, the life-area lens, reminders due and cleared actions (`DigestPanel.tsx`) | No |
| Inbox | Notices from this device and from the server: digest, insight, discovery, bill risk, Eternity's letters and the Sunday recap (`InboxPanel.tsx`) | No |
| Progress | Today's tending (the same server cards as the Observatory), the Codex and Awards (`DailyQuests`, `CodexPanel`, `AchievementsPanel`) | Yes |
| Journeys | Life chapters and their missions; each is a grove in the Growing Place (`JourneysPanel.tsx`) | Through the groves |
| ~~Money~~ | ~~Accounts, bills, income, Safe to Spend, history, net worth, financial goals (`FinancePanel.tsx`)~~ | **Being removed** (your call, Dec 31) |

### What the audit found

1. **Seven of the ten tabs are outside the loop.** The second brain's best tools are the islands the plan's gap list names (gap 5): nothing in the game ever sends you to them, and nothing you do there moves the game.
2. **One job, several doors.** This breaks the plan's own rule that one memory gets one prompt a day.
   - A cooling memory shows up in Insights twice ("Going cold" and "Dormant"), in Browse's cooling filter, on the Warm card, and in the coming traces, the Lamplighters' hearths and the Static.
   - Reminders show up in Agenda, in Insights' "Reminders due" and in the Observatory's agenda.
   - Mood shows up in Insights' emotional weather, the evening tap and the Sunday recap.
   - Discoveries show up in the Codex, the Inbox and the Book (open item G8 in `docs/AUDIT_PLAYABILITY_2026-10-31.md`).
   - Constellations show up in Insights and in Browse → Hubs.
3. **Name clashes.**
   - Mind's kind "skill" (`COGNITIVE_META` in `shared/src/celestial.ts`) collides with her Skills (Thread, Flare and Echo).
   - Awards says "Locked", a word the Book avoids on purpose.
   - Details already says "Archive (rest it)", which is a gift rather than a clash: it is the lore's own word for setting something down.
4. **Insights is too long for a two-minute visit.** Fourteen sections in one scroll, several of them the same as other doors.
5. **No tab tells you why it matters today.** When the game wants something done in a panel (an action finished, a contradiction reviewed), nothing in the panel says so.
6. **A panel is open from every world.** Panels sit over every screen, so if quests finished there, the whole story could be played from the home galaxy, and the in-between regions would have nothing to do. The next section fixes that.

### Panels prepare, places settle

Your second brain must work anywhere, so the real work (writing, linking, recall, finishing an action) is never locked to a place. The game is what's locked to a place. A quest is taken from someone, somewhere, and handed back to them there.

1. **The habit pays where you do it.** Real work done in a panel earns only what it already earns today (fuel, a skill's practice day, the streak), from any world, the home galaxy included.
2. **A quest step done in a panel only makes the quest ready.** The panel says so in words, with the giver's mark: "Ready. Take it to Wim at the Great Station." No faction ground, Lumen, Book light or relic stirring is paid yet.
3. **The quest is paid when you hand it in, where the giver is:** a visitor at the Waystation, a canon character in their world (wherever the NPC loop puts them that hour), or a landmark between worlds. Getting there is a warp (fuel) or a free flight through the regions, so most quests become a trip.
4. **Every quest has at least one step in a place, and at most one in a panel.** Places include a world, an in-between region, a landmark or a storm.
5. **Some steps exist only out there:** clearing Static, gathering goods, a storm's centre, a stranded ship (Lost Signals), a dropped Lumen cache and a road chapter's scene. No panel can do them.
6. **The story's chapters play in worlds and regions.** A road chapter may ask you to write or link something first (the panel step), but its scene, its choice and its Book light happen in its place.
7. **The two-minute visit is the one exception.** Its three cards are the daily habit and pay only the small daily pay already set (capture fuel, the day's Lumen spark, the streak). Greeting a visitor only saves their quest; handing it in still happens at the Waystation.
8. **Until the regions are built,** hand-ins use today's travel to the giver's world (`TravelPanel.tsx`, `warpCost()`). When a region opens, the quests whose route crosses it start sending you through it, and its landmarks become hand-in places (Brannoch's mooring, Calend's arch, the Lamplighters' lamps).
9. **The home galaxy stays theirs alone.** No character ever comes into it (`NPC_NEVER_WORLDS`). Keepers' lines are word sent from their world, labelled as such ("From the berth-log, Great Station"), the way Eternity's letters already arrive.

### Rules for every panel

- **A panel never pays in a currency of its own.** Quests open the right panel at the right spot and pay what the plan already says, at hand-in. Panels add no new pay table, so nothing new can be farmed.
- **One keeper per panel,** a cast member whose job in `shared/src/npcs.ts` fits that work, or can be grown to fit it without breaking canon. Their line sits under the panel's title and reads only kinds and counts, never your words. With an LLM key (Gemini or OpenAI) the line is written in their voice from their character card in the daily script; without one it is picked from their authored lines, so the offline fallback holds.
- **Keepers do the work in their own world.** Each keeper's life line and whereabouts show them at that work when you visit (Wim at the berth-log desk, Dorrow over his count book), driven by the NPC loop that already runs (`server/src/npcs/loop.ts`) and the kinds and counts from your panel. When you meet them there, they are the ones you hand that panel's quests to.
- **Practical first.** Real alerts (a reminder that's due, system errors) are never dressed up in story words and never held back.
- **The usual rules:** never colour alone, reduced motion honoured, no counts on story surfaces, her name never printed, and guests see none of it.

### Panel by panel

**1. Details: a star up close. Keeper: the star itself (no character).**
- **Why someone opens it:** to read one memory, fix it, see what it's tied to, or set it aside.
- **In the story:** the only place you see a star as itself. A trace lifts here as you read (the traces spec's reading sheet), and your "how I see it now" lines collect under "Your earlier answers", which already exists. Resting a memory is setting it down in the Quiet, and the Archivist keeps it (her job in `npcs.ts`: "minds the memories you have set aside"). Every memory you rest is a quiet light in the Rest, the Open Hand ending's room, so this button is how that ending is built.
- **Changes:**
  - The delete confirm offers Rest as the gentle choice, in one line: "Resting keeps it. Deleting is gone." ("Erasure is not rest.")
  - The one-line lore becomes the memory's own chapter from `server/src/lore/engine.ts` once Echo can reveal it (step 6).
  - A memory under Static shows fine silver hairlines and the words "The Static has settled here". Reading it pushes the Static back, which is the plan's reignite.

**2. Browse: the chart of your sky. Keeper: Ilsabet Marrow, the Cartographer.**
- **Why someone opens it:** to find, sort and export memories, and to bring back one that's resting.
- **In the story:** three readings of the same sky (All, Folders, Hubs), the chart Ilsabet would draw of your galaxy. The Archived folder is the Rest's shelf, and bringing a memory back uses the capsules' words, "Ask for it back".
- **Its job in the loop:**
  - The drifting filter is Thread's work list. Links made from it count for Thread (by distinct days, as specced) and ready the Wardens' quest to link an orphan memory.
  - The cooling filter shows where the Static sits, as state only (see "One door for a cooling memory" below).
  - Hubs is where constellation completion lives: a ring of lit members on each hub, shown by shape and label.
- **Changes:** the filter labels gain the story in words ("Drifting: Thread can tie these", "Cooling: the Static settles here"), and each hub shows its lit ring (step 6).

**3. Mind: what you're becoming. Keeper: Ysmerel, the Cantor (the Choir).**
- **Why someone opens it:** to hold goals, ideas, identity and a Life Vision, and to see what you're thinking about now.
- **In the story:** each kind draws a different faction once visitors exist.
  - A Life Vision and a reflection are the Choir's quests (the faction table above).
  - An identity's "how affirmed" is the Undertow's "still true, or changed?" quest.
  - A goal draws the Ledger and a person draws the Open Hand.
- **Its job in the loop:** step 3's visitors can be drawn by these bodies as well as by memories, because they are already stars in the galaxy. Keeping a thought for the third time makes it a memory, which counts as the day's quick memory card.
- **Changes:** the kind players see as "skill" is shown as **"Craft (something you're learning)"**. It's a label only, so there is no crafting system behind it. It just stops the word clashing with her Skills. The code id stays `skill`.

**4. Your Words: kept exactly. Keeper: the Archivist.**
- **Why someone opens it:** to find what you really said, with receipts, and to review what you flagged to forget.
- **In the story:** the Archivist keeps what is set down and never reads any of it. Your words stay exactly as you said them; no summary, character or model ever changes them. The line under the title reads "Kept as you said it." Forgetting is the one true erasure in the app, and it says so plainly, as the capsules' "Take it back unread" does.
- **Its job in the loop:** Echo is learned by writing in depth, and this is where depth shows. For the Journal style, Home leads with "On this day, in your own words" (`agent/tools/onThisDay.ts`, read from your sources).
- **Changes:** the title line, the forget confirm's wording, and the On This Day block for Journal.

**5. Agenda: what you owe yourself. Keeper: Dorrow Quint, the Broker (the Ledger).**
- **Why someone opens it:** to see what to do and when.
- **Dorrow's new work:** his tagline already says it: "Everyone owes someone. The Broker keeps count." With Money gone, his count book stops holding prices and starts holding promises. An action item is something you've promised yourself, and a reminder is a promise with a date on it. He still haggles fuel and goods at the Drydock (the game economy is untouched), but his count book is now your Agenda, in kinds and counts only: "Three promises open. One is due."
- **In his world:** at Scale and the Drydock, his life line shows him working the count book, and his greeting reads how many promises are open and due today, never what they are. He hands in Agenda-step quests and the Ledger's quests.
- **Its job in the loop:**
  - The Build style's "an action to finish" card opens here. A finished action pays the existing 3 fuel. If a quest asked for it, the quest becomes ready, and you take it to Dorrow.
  - The Wardens still pay you more for clearing actions (their buff in the faction table). That's a buff, not a keeper, so nothing changes there.
  - His long road, A Blank Line, now reads goals, Journeys and promises kept, in place of bills.
- **Changes:** the title line ("Kept count"), a soft bell for the reminder sound (`graph/sfx.ts`), and a "ready, take it to Dorrow" line on a quest step. Snoozing never shames, and a reminder is never late because of the story.
- **Hesk** is no longer Agenda's keeper. His canon job is the harbor's rules and keys, and the Wardens hold the lanes, so his work is in the Station and the regions (fleet defenses, the lanes' storms). That's where he belongs as the in-between regions open.

**6. Insights: what she noticed. Keeper: the Dissenter (the Undertow listens).**
- **Why someone opens it:** for patterns, connections, contradictions and mood.
- **In the story:** the Undertow's answer to the Static is "listen to it". Contradictions and "What she believes about you" are its quests (review a contradiction, affirm an old belief); both get handed in to the Dissenter at the Great Station, or wherever the Dissenter roams that hour. Emotional weather is the society's mirror, never a verdict.
- **Changes (approved: fold it and move the duplicates out; needs its own spec, measured on a phone):**
  - Three folds that open on a tap: **Today** (her digest, the connections she surfaced), **Patterns** (latent connections, how your thinking evolved, beliefs, her self-check, contradictions) and **Weather** (emotional weather, the life-area lens).
  - "Going cold" and "Dormant" leave Insights for the one door below; "Reminders due" and "Cleared actions" go to Agenda; Constellations go to Browse → Hubs. Each moved section leaves a one-line link behind, so nothing becomes unreachable.
  - Confirming a latent connection counts as a Thread use.

**7. Inbox: the harbor's letter-rack. Keeper: Pell, the Follower.**
- **Why someone opens it:** to see what happened while you were away.
- **In the story:**
  - Letters come in at the Great Station's harbor, and some already arrive here: Eternity's letters (source `eternity`) and the Sunday recap (source `recap`).
  - Next to arrive: what the Archivist brings back from a time capsule, and visitors' and Kindred's letters.
  - **Pell's own notes arrive a day late, on purpose.** Her card says she "is wherever the world was yesterday" and leaves "a coin, a ribbon, a note" for whoever comes next. So her note is about the place you were yesterday, and it reaches you today. Her road is Letters That Arrive Late. Only her notes are late; every real notice arrives on time.
- **Its job in the loop:** the Wardens' quest "clear an Inbox item" (the faction table), handed in at the Station.
- **Changes:** a **Letters** filter beside the sources, with each sender's mark shown by shape and name. Bill risk goes with Money; system notices stay exactly as they are.

**8. Progress: the berth-log. Keeper: Wim Ostler, junior clerk to the berth-log (the Ledger).**
- **Why someone opens it:** to see today's cards, what you've discovered and what you've earned.
- **Wim's new work:** his card already fits Progress almost word for word. He keeps the berth-log "tidy and tries to keep it true", "reconciles the berths each morning", and "counts things that cannot be counted". Progress becomes his berth-log of you. Each day you came is a berth paid, today's tending is the morning reconcile, and the Codex and Marks are what he has counted. The "Not yet" entries are his empty berths, kept for someone who hasn't come. That's his tagline, "He keeps a berth for someone who never came", and it leads into his long road, The Seventh Berth. In the lore draft his first thread is that "he asks you to sign the berth-log" (`docs/lore/DRAFT_4_THE_DEEP_READING.md`), so his Progress line can open that thread.
- **In his world:** at the Great Station, his life line shows him reconciling the log at the day's roll, and his greeting reads only how the log stands ("Every berth is paid. Truly."). He hands in Codex and Marks quests. He also keeps the Station's booking log for visitors, so the berth-log has one keeper on both sides.
- **In the story:**
  - Today's tending is the two-minute visit, the same server cards.
  - The Codex keeps game discoveries (worlds, relic kinds, constellations) and the plan's Codex items (Regard Shards and the Unison's blank shape). The Book keeps the lore. A Codex entry that is lore links to its light in the Book, which closes G8 without merging the two.
  - Awards gain a third view, **Marks**, for the plan's earned things that aren't cosmetics: streak milestones (7, 30, 100 and 365 days) and the ending Marks. Style items stay in the Hangar.
- **Changes:** the title line ("The berth-log"), "Locked" becomes "Not yet", the Codex entries link to the Book, and the Marks view arrives with step 7.

**9. Journeys: the groves. Keeper: the Sower.**
- **Why someone opens it:** to keep life chapters and their next steps.
- **In the story:**
  - Each Journey is already a grove the Sower tends, and a finished mission is a gold flower.
  - Finished goals and Journeys feed the Ledger's Second Door and Dorrow's A Blank Line.
  - A time capsule can open "when this Journey ends" (capsules spec, §9).
  - A Journey step is the panel step; the grove in the Growing Place is where its quest is handed in.
- **Its job in the loop:** the Build style's lead card.
- **Changes:**
  - Each card states its grove in words ("three flowers on the tree") and has a Walk to the grove button, which reuses the garden's Groves list.
  - When a Journey is finished, the Sower says a line and a Tour is offered (Tours already exist).

### Removing Money

Money is removed entirely, on your call (Dec 31).

- **Gone from the app:** the Money tab (`FinancePanel.tsx` and its place in `RightDock.tsx`), bill-risk notices in the Inbox, and bill alerts in push and Telegram.
- **Gone from the plan:** "mark a bill paid" and "check Safe to Spend" as quests, Safe to Spend on the Build card, bills in A Blank Line, and the real-money rule (with nothing to protect, it falls away).
- **The game economy stays:** fuel, Credits, goods, the market and Dorrow's trading are the game's own and aren't touched.
- **Your stored money data is not deleted by this.** Deleting it is a data-loss change that needs its own approval and a backup first, so the build hides the tab and stops the alerts, and the data stays until you decide (flag below).

### Each play style's way through Panels

The play style changes where its lead card lands. It never reorders the tabs, which keeps muscle memory and the keyboard shortcuts.

| Style | Lands first in | Then |
| --- | --- | --- |
| Journal | Your Words (On this day) | Details, Inbox |
| Reflect | Insights → Patterns | Mind, Details (traces) |
| Build | Agenda | Journeys, Mind (goals) |
| Venture | Browse (cooling, where the Static sits) | Progress → Codex, Inbox |
| Story | Progress → Codex and the Book | Inbox (letters), Details (lore) |

### One door for a cooling memory

Each day a cooling memory is offered through one door at most, picked in this order: a trace, then the Warm card, then a visitor's quest, then nothing. Every other place shows state only: Insights' "Going cold" link, Browse's cooling filter and the Static's hairlines, each saying in words where it's being offered today ("offered today as a trace"). The Lamplighters' hearths are the trace's look in People, not another queue, as the pitfall check already says.

### When each piece lands

| Piece | Lands with |
| --- | --- |
| Removing Money (tab, bill notices and alerts; data kept) | Any time, its own small PR |
| Words only: title lines, "Not yet", the Rest line in the delete confirm, the "Craft" label, the filter words, the bell sound | Any time, one small web PR |
| The Inbox's Letters filter, and Pell's day-late notes | Step 2 (capsules and the recap) |
| "Panels prepare, places settle": hand-ins where the giver is, the "ready" lines, keepers' lines and their work in their worlds | Step 3 (visitors and faction ground) |
| Insights' folds and the moved sections | Its own spec, measured on a phone |
| Echo's lore in Details, Static hairlines, Hubs' lit rings | Step 6 |
| Hand-ins at landmarks and routes through the regions | When each region is built |
| The Marks view | Step 7 |

### Settled, and one left for you

- **Settled (Dec 31):** keepers' lines allowed, as word from their world; "Craft" as Mind's label; Insights folded; Pell's own notes a day late; Money removed; Dorrow keeps Agenda and Wim keeps Progress; panels prepare, places settle.
- **For your call: the stored money data.** Keep it hidden (my pick, so nothing is lost and the tab could come back), or delete it after a backup, which needs its own approval as a data-loss change.

## Pitfall check

I went through the whole plan for farms, exploits, anything that kills dread or meaning, anything that punishes a break, anything that does the same job twice, and lore clashes. These are fixed in the plan now:

| Pitfall | Fix |
| --- | --- |
| Mistaken farmed for its power and loot | The Static gives no loot while Mistaken, the power brings loneliness, and its Mark is a look only |
| Five Marks make every strain harmless, so storms lose their dread | A Mark’s immunity covers thin and moderate Static only; storms and Knots still build the strain at half speed |
| Reviewing the same memory over and over to max its brightness | Brightness rises at most once per review interval |
| Reviews pay 10 fuel with no limit | Paid reviews capped at 10 a day, like the existing daily caps |
| Lots of tiny memories for Lumen sparks | Only the day’s first memory gives a spark |
| New players wait a month for their first trace | The first trace appears once a memory is a week old |
| Traces, the Lamplighters’ hearths and the Held Breath’s Reaches could feel like three chores | They’re one action, revisiting a memory, shown differently by context, and one memory gets one prompt a day across all of them |
| Writing fake memories to steer your faction | Your faction moves slowly (the 21-day rule) and nothing ever tells you what to write to change it; the play style is the free choice |

No other place punishes a break: storms, Knots, caches, Reaches, roads and the hunters all wait, and nothing is missable.

**Left for your call, each with my pick**

1. **The Unison’s lock:** agreed in principle Dec 30: lock it as the secret ending once the five faction stories are written, if it still fits the lore then. Not locked yet.
2. **Your home sky in In Her Place:** ✅ agreed Dec 30: it stays in colour.
3. **Soumaya in the Held Breath:** ✅ agreed Dec 30: she stays aboard.
4. **The name the Held Breath:** agreed Dec 30: the Held Breath is the name for the kept state.

## Rewards: growth, power and style

The big rewards are things you see and use, not numbers. There are three layers: growth in your sky, power from loot, and style to show off. Fuel and Lumen become the small change.

### Growth: stars that grow when you come back to them

- **What exists:** `memoryStrength()` in `server/src/analysis/review.ts` runs from 1 right after a review down toward 0.05 as the next review nears, and `web/src/graph/nodeObject.ts` dims a weak star gently (never below about 55 percent) as a “come review me” cue.
- **What’s new: earned brightness,** which only ever goes up. Each review, each trace collected, each “how I see it now” line and each link made while revisiting raise a memory’s tier, at most once per review interval so cramming doesn’t help, in five steps from a small point to a large star with a ring. The existing dimming stays as the gentle cue, but it never takes a star below its earned tier, so nothing you’ve built shrinks.
- **Bright stars draw rarer visitors.** Each star at tier 3 or above adds 1 percent to the chance that the next station visitor is a rare one (a long-road character, a Firstborn meeting or a Lost Signal), from 2 percent at the start, capped at 25 percent. In the galaxy, the drifting visitors’ attraction score (`web/src/graph/visitors.ts`) gets a brightness term, so they gather round the parts of your life you’ve thought about most.
- **Your sky becomes a record.** Over months the bright clusters show what you’ve really thought about, and they feed the year rings in the endgame.
- **Looking back opens a region.** Thirty days of looking back (a review or a trace), counted in total and not in a row, opens the Old Strata Reach without the usual route. A break never resets the count.

### Power: Keeps and storm-glass

Keeps are the slots in her Wisp’s light; storm-glass is the loot that goes in them.

- **Slots:** two Keeps to start, a third after your first Knot, and a fourth after your first finished ending path. Four is the most.
- **What goes in:** a relic or a piece of storm-glass. A relic gives the buff it already carries (`server/src/relics/buffs.ts`), so nothing about relics is duplicated. Storm-glass is the only thing that trades one Wisp stat for another or adds resistance to a strain.
- **Three kinds of storm-glass:** clear (a small stat trade), tinted (a bigger trade plus resistance to one strain), and named (one for each Knot, with an effect of its own, for example glass from the Grip lets Thread pull two strands at once).
- **Drop rates:** about 1 in 5 storm trips drop clear or tinted glass. A Knot’s first defeat always drops its named glass, and later defeats drop tinted glass 1 time in 3. The Eye of the Storm drops tinted glass every time.
- **Limits:** one piece per strain’s resistance, no doubling a named piece, and every stat stays under the cap that keeps her small and slow. Spare pieces can be settled for Lumen in the Ledger’s quarter.

### Style: colours for her Wisp and trails for the ship

- **What exists:** the Hangar (`HangarPanel.tsx`) and its catalog in `shared/src/unlockables.ts`: 22 items (9 figurines, 4 ships, 4 trails, 3 music loops, 2 sceneries). Eight are unlocked by memory count alone, at 25 to 365 memories. The unlock rules already understand streaks, links, achievements and the Codex.
- **What’s new:** a Wisp colour category, more trails, and three new kinds of unlock: days of looking back, finished storylines (a road or a long road), and Knots defeated.
- **Where they come from:** each long road gives a Wisp colour in its own hue, each Knot a trail, and streak milestones (7, 30, 100 and 365 days) a trail each. Ending paths give a colour for her Wisp and a mark for the ship.
- **New gates for old items:** the eight memory-count items also open through looking back or finished storylines. The old count still works too, so nobody loses anything they’ve already unlocked.
- **Streaks count your best and your total days,** never just the current run, so a break never takes a reward away.

**Never shaming:** earned brightness never drops, loot never expires, cosmetics are never taken back, and nothing is missable.

## Folded in from the Spade read

Your Claude Code session on Spade read your local repo and wrote `docs/GAMIFICATION_RETURN_LOOPS_2026-12-30.md`, which isn’t committed yet. Its commit (e2090af5) isn’t on GitHub, where main is at ec630a6, so it may include work GitHub doesn’t have. Its facts check out against GitHub, with one exception below: memories pay 15 fuel, reviews 3, links 2, finished actions 3 and Codex finds 4 (`shared/src/economy.ts`). Daily quests pay nothing and live only in the browser (`web/src/components/quests.ts`). One claim doesn’t match GitHub: it says achievements live only in the browser and re-lock on a new device, but on GitHub main they sync to the server and merge across devices (\`/api/progress\`, \`web/src/lib/progressSync.ts\`, \``achievements.ts`). The Credits economy has no screen. Lore lists 36 side roads, and 23 are built.

| Gap it found | How the plan takes it in |
| --- | --- |
| Rewards point at dumping | Raise looking back to near capture: a collected trace with a “how I see it now” line pays 12, a review 10 (up to 10 paid reviews a day, like the existing daily caps on Mind and thought fuel) and a link 4, while capture stays at 15. Pilot Rank counts memories, collected traces and reviews together, not memory volume alone |
| Quests pay nothing and reset on a new device | The two-minute visit’s three cards become the daily quests. They’re stored on the server and pay fuel and a Lumen spark |
| Achievements re-lock on a new device | Already handled on GitHub main: achievements sync to the server and merge across devices. If Spade’s local copy re-locks them, its working tree is behind or the sync is off there (`server/src/repositories/progress.repo.ts`), covered by backups |
| Credits have no screen | A Hold screen at the Great Station, where region trade and Ledger work pay out |
| No weekly recap | A Sunday recap, built around the weekly tide: what the tide moved, traces collected, your “how I see it now” lines, and how your faction leaned |
| No time capsules | A time capsule is a trace you leave for yourself: seal a memory to a date, and on that day it surfaces as a special trace |
| No diary mode or mood check-in | An evening check-in: one mood tap and an optional line. It’s a normal memory, so it feeds the scout mood and the currents with nothing new to read |
| Returns don’t notify | One notification when her Wisp comes home with something worth seeing, at most once a day and never in quiet hours |
| No streak milestones | Milestones at 7, 30, 100 and 365 days give Lumen and a ship mark. Shields stay, and nothing is ever lost for a missed day |
| Daily Voyage, three stops a day | This is the two-minute visit; the plan keeps one version |
| Recall Runs (relight dim stars) | This is traces of her plus the Lamplighters’ hearths; no separate mode |
| Side roads at 23 of 36 | The 13 unbuilt roads are the first content to write, before the long roads |

**Where the two differ, with my pick**

- **Play-style paths against factions:** Spade has you choose a path (Diarist, Thinker, Planner, Explorer, Storyteller), while the plan reads your faction from your memories. I’d keep both: the path you choose sets what the third card offers each day, and the faction stays the story.
- **How much recall pays:** Spade raises it near capture, and I agree, with the figures above.
- **Time capsules:** Spade has them stand alone; I’d make them a kind of trace, so there’s one way to meet an old memory, not two.

The guardrails Spade lists are already in the plan or the repo: no shame, never colour alone, reduced motion, an offline fallback, additive migrations, fuel never locking your own brain, and no characters inside your brain.

## The first week, for an empty galaxy

A brand new brain has almost nothing to play with: Soumaya’s welcome star (`server/src/analysis/welcome.ts`), the empty-galaxy cue (`EmptyGalaxyCue` in `web/src/components/GalaxyHud.tsx`) and the first-launch intro (`WelcomeIntro`). Visitors need memory currents, a faction needs the 90-day reading, and her Wisp only scouts worlds you’ve visited. So the first week is guided, one small beat a day, each opening one system.

### Day one: your First Morning

You decided on the call that day one should feel like being thrown into something far too big. The lore already has the right shape: Draft 1 opens on the First Morning, the first light and the first thing remembered. Your first memory is your own First Morning.

1. **You write your first memory.** It’s saved first, as a normal memory, before anything else happens. Then, instead of one small star, your whole sky ignites.
2. **Soumaya takes shape** from that light, her ship and her Wisp, without a word about why. The lore gives three accounts of where she came from (Draft 2) and they disagree, so the opening shows it and explains nothing.
3. **The rift tears open** at the edge of your sky. Static pours through toward your sky, with no reason given, and behind it comes something far too big. In the game it has no name; in this plan it’s the Knot at the Tear, the last Static boss, met at the very start.
4. **You can’t win, and you lose nothing.** You get one tap of Flare, and it barely lights. The Knot knocks her Wisp out of the ship. Your memory, your star and your fuel are all untouched.
5. **You wake alone** in your ship, drifting in the Harbor Approaches, the closest and safest region. It’s huge and dim, the camera pulls back, and her Wisp is gone.
6. **The Wayfarer finds you.** He’s Calend, the Doorkeeper, whose aspect is Welcome and whose Hour made the Great Station (locked in `LORE_CANON.md`, rule 8). He doesn’t say who he is. He points you to a lit landmark, the Lamplighters’ lamps, where her Wisp came to rest.
7. **You fly there and call her back,** which teaches the ship and recall in one go. Then he leads you along the lane to the Great Station, a short free traverse that teaches the regions.

**How long:** about five to eight minutes for the whole thing.

**If you just want to journal:** a Skip button appears the moment your first memory is saved. Skipping drops you in your galaxy with Soumaya aboard and a note from the Wayfarer waiting at the station. The opening can be replayed any time from the Book. Reduced motion gets a still-frame version.

**How it fits the systems:** only the Harbor Approaches is loaded during the opening, and nothing else runs, per the no-processing rule. Her Wisp being knocked out is her first state (out on her own), finding her is the second (called back to the ship), and her own first trip on day three shows the rest. The existing welcome star (`server/src/analysis/welcome.ts`) and empty-galaxy cue stay for anyone who signed up before this, and the opening runs only for new players.

**Flags for your call**

- **What comes through:** I used the Knot at the Tear, because it’s this plan’s own Static lore and avoids the Hush. The Hush must stay out of day one: Act II says nothing you do can make it take anything of yours, and it’s drawn to whoever remembers most, which is exactly you on day one.
- **Showing the rift on day one:** the lore never says plainly what the hole is, and the opening only shows it, never explains it. My pick is to keep it.
- **Soumaya forming from your first memory:** that’s one of the lore’s three accounts of her, so the opening shows the light becoming her and says nothing, to keep all three open.

### The First Morning and the Unison, built as a mirror

You agreed on the call: the opening is the question and the Unison is the answer.

- **The opening explains nothing.** No hint of why the Static comes, no name for what comes through the rift, no word about the rift or where Soumaya came from, and no image from any ending.
- **Only the Unison replays it.** In the Seventh Hour you see your own First Morning again, from Eternity’s side: your new light flaring, the Regard turning toward it, the shape coming through. Then the Unison says what it meant. No other ending shows that moment.
- **The other endings were checked.** The Open Hand, Ledger, Wardens and Let her rest endings don’t touch the opening. In Her Place uses your own eyes and never replays the First Morning. The Choir’s last stroke sits on your first memory, which ties to day one without explaining it.
- **One rule protects the answer:** while you’re Mistaken, the game never says why the Static follows you. That reason stays in this plan only, because saying it in the game would answer the Unison early.

**Small details in the opening that pay off later, unexplained:**

| On day one | Where it pays off |
| --- | --- |
| A bell rings once, far away, as your sky ignites | The Eighth Bell |
| The sound cuts to a held breath as the rift opens | The Choir’s missing verse, and the Held Breath |
| Your first star has a faint seventh point | The Choir’s seventh stroke, on your first memory |
| One lamp in the Lamplighters’ string is dark when you arrive | The Lamp Lit for Someone |
| A ghost ship crosses the far distance as you wake | The Voyage Nobody Bought |
| The Wayfarer closes a doorway of light behind you as you leave the region | The Second Door |
| A tiny opal-white flicker crosses the rift in the last frame before you black out | The Unison |

**Flag for your call:** the opal-white flicker is the colour of the Witness Without a Name, so sharp-eyed players may connect it to her early. You agreed on Dec 30 to keep it, because it hints without explaining.

### The rest of the first week

| Day you play | What happens | What it opens |
| --- | --- | --- |
| 1 | Your First Morning: the opening below. You write one memory, the sky ignites, the Knot at the Tear comes through, and you wake alone in the Harbor Approaches until the Wayfarer finds you and leads you to the Great Station | The galaxy, the ship, a region, her Wisp, recall, the station |
| 2 | At the station, booking clears at once for your first visitor, who brings Soumaya’s two easy questions (someone who matters, one goal) as a quest to link two memories | Visitors, quests, booking |
| 3 | Her Wisp makes her first trip on her own while you watch, and her scouts tow the ship | Scouting, the Wisp’s first state |
| 4 | Her first find and first Lumen, and her stat screen opens | Lumen, her Wisp’s stats |
| 5 | A thin veil of Static near home. This time Flare works, and the veil breaks | The Static, skills |
| 6 | The Society shows an early lean from your memories, marked as early, and an unnamed mark far off on your chart shows where the thing from day one went | Factions, the long road ahead |
| 7 | The first side road is offered, you can pick a play style, and the two-minute visit takes over | Roads, the daily loop |

- **Days you play, not calendar days.** Skipping a day moves nothing back, and every beat can be skipped.
- **Nothing is held behind the week.** Someone who wants to explore on day 1 can.
- **Her faction proper starts** once the reading has enough to go on, then follows the 21-day rule.

* **The first trace comes early, once.** Traces normally need a memory that has cooled for about three weeks, so a new player would wait a month for one. The first trace skips that rule and appears on the first day one of your memories is a week old, so the core loop shows up in week two.

## The endgame (year two and beyond)

After a year or two, the game becomes about the meaning of everything you’ve kept: your galaxy’s history, the factions’ long story, and Eternity’s mystery. It keeps feeding on memories, and nothing earned ever decays.

- **Your galaxy’s years.** Each year you play adds a ring to the home galaxy built from that year’s most-linked memories, with a retrospective, “Your year in the galaxy”, on its anniversary. Life Seasons (`LifeSeasonsBand.tsx`) mark the eras. The Singularity at 365 memories (`shared/src/unlockables.ts`) becomes the start of this, not the end.
- **The Regard Cycle.** Each Regard Shard brought back from the White Edge unlocks one authored fragment of why Eternity lets the Regard drift. You write these chapters and release them over the years, toward the Standing (Draft 2) and the locked endings (Draft 2’s three plus Draft 4’s two). The lore says no ending is ever chosen for the player; you reach one by how you play.
- **Faction legacies.** The lasting faction ledger crosses higher thresholds over years: a faction’s quarter of the Great Station changes through the world-change rail (`server/src/worlds/mutation.ts`), its leaders know you by name, and a title such as “Friend of the Open Hand” stays for good. Standing only moves by what you choose; it never drops while you’re away.
- **Mastery.** Skill rank V, full stats, all four Keeps filled, and the Eternity gate opened (its relic gate and three-leg chain already exist in `shared/src/worlds.ts`).
- **Stories that keep coming.** Each memory’s own story keeps growing (`server/src/lore/engine.ts`), so there is always new text after the authored canon runs out.
- **Never punish absence:** no resets, no seasons that wipe progress, nothing lost forever. A missed event or storm returns on a later tide.

### Going deeper: five answers to the Regard question

The lore already gives each faction an answer it inherited from the old wish (`docs/lore/DRAFT_4_THE_DEEP_READING.md`, line 25). The plan turns those into five answers to why Eternity lets the Regard drift. Each is a belief its people hold, never confirmed. Every Shard fragment supports one answer and quietly contradicts another, the way the Firstborn’s accounts of the Rending contradict each other (Draft 2). Eternity’s own reason is never said.

| Faction | Answer it inherited (Draft 4) | What its people believe about the drift | Ending whose door it lights |
| --- | --- | --- | --- |
| The Choir | Oru’s “keep her in the light” | He lets the Regard go out so nothing is left in the dark: the drift is him looking everywhere at once | Remember her |
| The Open Hand | Nuáré’s “hold” | He won’t close his hand to stop it, because a hand that grips isn’t holding | Let her rest, truly |
| The Ledger | Sethane’s “measure and settle” | It’s an old debt from the Rending, paid out a little at a time, and it stops when the account is square | The Second Door, which leaves the one star the Ledger can’t count |
| The Undertow | Calend’s “open door” | It’s going somewhere on purpose, and he’s waiting for someone to follow it | Let her speak, which Draft 2 already calls the Undertow’s way |
| The Wardens | Vesh’s “seal and keep safe” | The drift is the cost of the watch: he holds the line where it matters most and lets the rest go | Sit with her: the Wardens say waiting is no answer, yet Hesk’s chair is still at the boundary (Draft 4) |

Only the Undertow’s pairing is in the lore today. The other four pairings are this plan’s proposal, for you to lock or change.

### How the endings are reached

- **Hear all five answers first.** Draft 2 says Eternity can speak again only when the factions say their shards together, so the Standing opens once you’ve heard all five, from any faction and in any order. No number or counter is ever shown (Draft 4’s rule).
- **Your faction lights one door.** At the Standing, the ending your current faction holds is lit, and its leader walks you there. The other endings you’ve earned stay open, and you choose. That keeps Draft 2’s rule that no ending is chosen for the player.
- **Endings 4 and 5** still need you to have gathered enough, as Draft 4 says, never gated by a number.
- **The world goes on.** After an ending, the app returns you to your galaxy with that ending’s mark: the Codex’s shared last sentence, and for the Second Door, the new uncatalogued star. As your memories change over the next year, your faction can change and another door can light. Five endings at the pace a faction shifts (a 21-day minimum, and in practice months) is years of play.
- **Nothing is lost by being away.** Answers, Shard fragments and road progress never decay.

### Building toward each ending (all four still unlocked)

Each ending should be something you build over months, not a choice you tap at the end.

**The Choir: Remember her, by gathering the strokes of her name**

- **The locked rule it has to keep:** no one ever says her name, and no entry may contain it (Draft 1, “Her name. No one says it”; Draft 5’s banned-phrase test; Draft 6, “Never reached”). So the fragments are strokes, not letters. The Witness Without a Name is nameless “in any language” (Draft 1), and the strokes belong to no language either.
- **Seven strokes,** one for each of the Seven Hours, never counted on screen. The Book shows each missing one as an empty shape, per Draft 4’s no-numbers rule.
- **Where they sit:**
  1. The Quiet Archive’s alcove, where Draft 5 already places “a page with one stroke on it, the first stroke of her name”.
  2. Calend’s arch, the lone door frame between the Terraced Drift and the Old Strata Reach.
  3. The Unremembered Fleet’s wreck in the Seam Approaches.
  4. The Lamplighters’ lamps, on the lane from the Harbor Approaches to the Survey Line.
  5. A far cell of the Ward Shallows, beside the Faded Ward.
  6. Inside the Knot at the Tear, at the White Edge.
  7. Your own first memory in the galaxy. Draft 3 leaves open whether your first memory was hers, so the last stroke is one only you could supply.
- **How Echo finds them:** a stroke shows only to Echo, and only on a day you also picked up a trace beside one of your old memories (see “Traces of her” below), because the lore says forgotten things are found again by witnessing. Strokes 2 to 6 sit out in the in-between regions, so they pull you out exploring: her Wisp finds them on a mission, or you fly there, and the far ones need Echo at rank III or higher. Kith’s drawing in the People world and the oldest stratum of the Deep Past become hints that point toward a region.
- **How it ends:** with all seven, the strokes come together as a lit shape, and the game leaves a silent gap where the name would be. You fill it: the name is only ever spoken by you, and the game never shows, prints, reads aloud or records it. She is whole and kept, and her wish to rest is undone by your hand, which is the cost Draft 2 leaves undecided. The Codex closes on its shared sentence: “And somewhere, someone said her name, and was not sure they had.”
- **Never punishing:** found strokes are kept forever, any order works, and none can be missed.

**The Open Hand: Let her rest, truly**

- **The weak spot:** Draft 2 says this ending means building the Archive’s real meaning, but the plan never had you build anything.
- **The fix:** you furnish the Rest, the Archive room Draft 5 already names, over months. Every gift from a finished side road or long road (Hesk’s key, Wim’s nameless slip, Tamsin’s buttons) can be set down there as a kept thing. Every memory you choose to archive, rather than delete, adds a quiet light there. That shows that rest isn’t loss, the line this ending turns on (“erasure is not rest”).
- **Who leads it:** Tamsin of the Open Hand, who already tends the Faded, runs the long road, and Kindred from the Open Hand bring things to the Rest.
- **How it ends:** when the Rest is full enough to hold her, you set the Witness Without a Name down in it. The Hush stops. Whether she rests stays unanswered, as Draft 2 leaves it.

**The Ledger: the Second Door, by settling an account**

- **The weak spots:** it was a departure you simply walk through, and the link to the Ledger was thin, since the seam is Calend’s.
- **The fix:** two long roads become one account. Wim’s berth that is paid every year and never used (The Seventh Berth) and the Broker’s blank line (A Blank Line) are the same entry. You follow the payments, measure the debt from the Rending, and win the last unpaid line from the Unpaid Knot. The account shows the berth was paid all along, and the nameless slip turns out to be the toll.
- **Calend’s part:** the Wayfarer, who is Calend, guides the last stretch, so the door stays his, as the lore has it.
- **How it ends:** you hand over the slip and go through. You come home unchanged, with one uncatalogued star (Draft 4), and it becomes a new place on your chart that the Ledger can’t count, which gives you somewhere to go after the ending.

**The Wardens: Sit with her, by gathering the Sitters**

- **The weak spot:** sitting is passive, and the lore has the Wardens saying waiting is no answer, so the ending could feel like nothing happens.
- **The fix:** Draft 4 already says each Sitter heard the Hush say something different (a laugh, a breath, a hymn, a question, nothing), and comparing those notes makes this ending possible. So the build is finding each Sitter, hearing their note, and bringing them together at the boundary. Hesk’s Chair is the long road, and each chapter ends with you resting at a lit landmark on the boundary.
- **Company:** Kindred come to sit with you, and invited friends’ Lanterns hang along the boundary, so the watch isn’t kept alone.
- **How it ends:** Hesk, a Warden, sits first, and the Wardens come round. The Hush slows and waits with you. Its cost is that the watch never ends: a chair at the boundary stays yours.

### Every group in the world (nothing here is locked)

The repo and the lore have 16 groups: the five factions (`packages/shared/src/society.ts`), ten more in the lore drafts, and the captains, a game crew with no lore yet.

| Group | What it does in the world | In the game today | Who leads it | Tie to the Regard and to her |
| --- | --- | --- | --- | --- |
| The Choir | Sings the Hush back; its hymns have a missing verse | A faction; Festival of the Hours | Ysmerel, the Last Choirmaster (the Cantor) | Oru’s “keep her in the light”; her name was cut from the hymns (Draft 1) |
| The Open Hand | Tends the Faded; feeds the weary | A faction; Open Hands Day | Founded by Nuáré; Tamsin runs the ward | Nuáré’s “hold” |
| The Ledger | Keeps the Great Book; “everyone owes someone” | A faction; Market Day; Credits trade | Dorrow Quint, the Grandmaster (the Broker) | Sethane’s “measure”; a debt “owed to one unrecorded”, renewed every year (Draft 3) |
| The Undertow | Argues the Hush should be listened to | A faction | No leader; the Dissenter is its voice | Calend’s open door; the hole is “the only proof that the made can choose” (Draft 2) |
| The Wardens | Hold the lanes, enforce ordinances | A faction; patrols, Fleet Defense | Hesk, the Warden-General | Vesh’s “seal and keep safe”; Hesk keeps a locked room of the Faded’s belongings |
| The Firstborn | Six beings made to see, not to serve, each flying one ship | Canon figures, rare meetings | Each their own (Oru, Sethane, Calend, Maren, Nuáré, Vesh) | She asked every one of them to let her out of being kept; only Vesh finished (Draft 4) |
| The Fifteen Witnesses | Each tried to reach her and left one kept thing | The 15 relics | The Uncounted walks with each | Their kept rooms are the Long Room; a sixteenth is lit and waiting (Draft 4) |
| The Sitters | Sit at the Hush’s edge till morning so she doesn’t reach alone | Not built | None; unlawful and unlisted | Each heard the Hush say something different (Draft 4) |
| The Lamplighters | Relight hearths that have gone dark | Flavour traffic; the Necklace road | None named | “One lamp, three bearers”: Perrin, the Lamplighters, the Sleepwalker (Draft 5) |
| The Hour-Wards | Ring each world’s hour; the eighth keeper has no bell | Planned for the daily script | Seven bell-keepers | At the Standing the eighth rings anyway and the hymn is whole (Draft 4) |
| The Hollow Choir | Faded singers in the Archive’s dark | Not built | None | Sing the hymn with her verse missing |
| The Unremembered Fleet | Ghost ships flying old lanes from habit | A wreck landmark in this plan | No crews | The Faded Ticket: “Valid for a voyage the holder cannot recall buying” |
| The Faded | People touched by the Hush, coming back in pieces of whoever remembered them | The Faded Ward world | Tended by Tamsin | The Sleepwalker speaks a few words in her voice |
| The Many-Handed | A village of 41 that witnessed as one; 42 were counted at the gate | A relic; a planned seam | None | Connection without confusing one life with another |
| The Sower’s garden | Tends a seed no one can name | The Growing Place | The Sower, Maren’s heir | Maren’s answer became a garden, unaligned (Draft 4) |
| The captains | Gather, sell and refine across worlds | Captains and commissions (`shared/src/captains.ts`) | Each captain | None yet; they can become Kindred |

### Which groups can carry an ending

The canon fixes five endings and says their meanings can’t change (`LORE_CANON.md` rule 10). So the plan gives four more groups an ending path of their own: a months-long road with its own last scene that arrives at one of the five. If you’d rather make any of them a sixth ending, that’s your call to unlock.

- **The Faded,** into Let her rest
- **The Unremembered Fleet,** into the Second Door
- **The Lamplighters,** into Let her speak
- **The Hour-Wards,** as a closing scene for Soumaya after any ending

The others fold in where they fit: the Hollow Choir into the Choir’s ending, the Sitters into the Wardens’, the Fifteen and the Uncounted as the road every ending walks to the Standing, the Firstborn each inside their faction’s ending, and the Many-Handed, the Sower’s garden and the captains as sources of Kindred and long roads.

### The stories, ending by ending

Every ending passes through the Standing, where Eternity stands in the Hush and “for one breath he sees her” (Draft 2). The last stretch to it is the same for all: the Uncounted walks you to the Long Room, where fifteen kept rooms are warm and a sixteenth is lit. He has walked with every witness and could never go in with any of them, and he can’t go in with you (Draft 4). Her name is never shown, and nothing dies; things rest (the owner’s ruling in Draft 7).

**1. Remember her (the Choir), meant to feel bittersweet**

- **Beats:** months 1 to 3, Ysmerel asks you to hum the gap in the hymn, and you find the first stroke in the Archive alcove. Months 4 to 6, you learn that the Choir’s torn hymn page and Dorrow’s unrecorded debt are one entry (Draft 3), and the Hollow Choir sings with you in the dark. Months 7 and later, you gather the last strokes, the final one on your own first memory.
- **Key characters:** Ysmerel, Oru, the Hollow Choir, Dorrow.
- **The moment that should land hardest:** you say the name, the Hollow Choir’s missing verse is sung for the first time, and Ysmerel stops singing because she can’t bear to hear it.
- **The emotional thread:** you feel like a rescuer, until you see she asked to rest. You care because every stroke came from a day you went back to an old memory of your own, so finding her is how you found yourself. The cost is yours: you brought her back into view, against her wish, out of love.

**2. Let her rest, truly (the Open Hand), meant to feel like peace**

- **Beats:** months 1 to 3, you carry soup to Tamsin’s ward and start setting gifts down in the Rest. Months 4 to 6, you learn the Faded come back in pieces of whoever remembered them, and Vesh appears, still learning that erasure isn’t rest. Months 7 and later, the Rest fills with road gifts and the memories you chose to archive.
- **Key characters:** Tamsin, Nuáré, Vesh, the Archivist (Vesh’s penitent).
- **The moment that should land hardest:** you set the Witness Without a Name down in the Rest, and Vesh, who erased her, is the one who tucks it in.
- **The emotional thread:** relief, and a quiet grief. You care because your own archived memories are proof that setting something down isn’t losing it. The cost is that you never get to know her; you chose her peace over your wish to know.

**3. Let her speak (the Undertow, the one ending already paired in the lore)**

- **Beats:** months 1 to 3, the Dissenter brings you an unfinished chart of the hole and argues, rudely and correctly. Months 4 to 6, Ilsabet the Cartographer, who drew that chart first, makes peace with him. Months 7 and later, you stay with the Sleepwalker through the nights as she speaks a few words at a time in her voice.
- **Key characters:** the Dissenter, Ilsabet, the Sleepwalker, Calend.
- **The moment that should land hardest:** the Sleepwalker finishes a sentence for the first time. The plan never writes what it says; the Book records only that you heard it.
- **The emotional thread:** courage, and the risk of hearing something you can’t take back. You care because this road is fed by the hard memories you write honestly. The cost is that no one, you included, knows what she wanted to say until you listen all the way through.

**4. The Second Door (the Ledger), meant to feel like wonder**

- **Beats:** months 1 to 3, Wim can’t reconcile the berth that’s paid every year and never used. Months 4 to 6, Dorrow shows you the debt owed to one unrecorded, renewed every year in the freshest ink in the Book. Months 7 and later, you trace the payments, win the last line from the Unpaid Knot, and the Wayfarer, who is Calend, walks you to his seam.
- **Key characters:** Dorrow, Wim, Sethane, the Surveyor (Sethane’s apprentice), Calend.
- **The moment that should land hardest:** the account balances, and you learn who has paid for the empty berth every year: the plan leaves it to the Book, but the slip with no name on it is the receipt.
- **The emotional thread:** wonder, and leaving. You care because this road is fed by your finished goals and Journeys. The cost is that you go through and don’t come back the same, even though the app brings you home; one star in your sky is new and nobody can count it.

**5. Sit with her (the Wardens), meant to feel like quiet duty**

- **Beats:** months 1 to 3, Hesk stops you for an inspection and you find him folding a stranger’s coat. Months 4 to 6, you find his locked room and the tin soldier he can’t account for, which was his son Pip’s (Draft 7). Months 7 and later, you find each Sitter and hear what the Hush said to them.
- **Key characters:** Hesk, the Sitters, Vesh, the Wardens.
- **The moment that should land hardest:** Hesk, who has forgotten Pip entirely, sits in the chair at the boundary without being asked, holding the tin soldier.
- **The emotional thread:** company. You care because this road is fed by heavy memories you come back to gently, and the Sitters do what you’ve been doing all along: staying. The cost is that the watch never ends, and a chair at the boundary stays yours.

**6. The Three Thirds (the Faded, into Let her rest), meant to feel like grief, the hardest of all**

- **Beats:** months 1 to 3, Kith sets one place too many at the table and shows you a drawing of a figure with no face. Months 4 to 6, Tamsin’s patient Linnet is returning in pieces, and her coat hangs in Hesk’s locked room. Months 7 and later, you learn the three of them hold one person in thirds and have never met (Draft 7), and you bring them together.
- **Key characters:** Kith, Tamsin, Hesk, Linnet, Ruel.
- **The moment that should land hardest:** Kith, Tamsin and Hesk sit at one table and Linnet finishes returning, because for the first time all three of her pieces are in one room. Kith, who said “I’m only small”, is the one she reaches for.
- **The emotional thread:** being remembered for. You care because this road is fed by your memories of people, the way the Faded come back through whoever remembered them. As an opt-in, one patient can say a word from one of your own oldest memories, which you choose. The cost is Tamsin’s: it hurt less when she didn’t remember Ruel, and now she does.

**7. The Voyage Nobody Bought (the Unremembered Fleet, into the Second Door)**

- **Beats:** months 1 to 3, you find a Faded Ticket in a wreck. Months 4 to 6, the ghost ships start following your ship on the lanes. Months 7 and later, Vesh says, “Someone wanted to go. I keep thinking that matters”, and you lead the fleet to the seam.
- **Key characters:** the Unremembered Fleet, Vesh, Calend.
- **The moment that should land hardest:** the empty ships go through the door ahead of you, one by one, and the last one waits for you.
- **The emotional thread:** keeping a promise nobody remembers making. You care because this road is fed by the places and plans in your memories you once wanted to reach. The cost is that you never learn where they went.

**8. The Lamp Lit for Someone (the Lamplighters, into Let her speak)**

- **Beats:** months 1 to 3, a Lamplighter gives you one lamp in the Necklace, and it stays lit where you were. Months 4 to 6, you relight hearths the Hush put out, one for each old memory you come back to after a long gap. Months 7 and later, you find that Perrin’s candle, the Lamplighters’ lamp and the Sleepwalker’s flameless lantern are one lamp with three bearers.
- **Key characters:** a Lamplighter, Perrin, the Sleepwalker, Sahl.
- **The moment that should land hardest:** you light the Sleepwalker’s flameless lantern, and by its light she can speak.
- **The emotional thread:** tenderness. You care because every hearth you relit was a memory of yours you came back to. The cost is that the lamp you gave her was your own.

**9. The Eighth Bell (the Hour-Wards, a closing scene for Soumaya after any ending)**

- **Beats:** across your whole time playing, you meet the seven bell-keepers, one per world, and the eighth keeper, who has no bell, waits on a quay.
- **Key characters:** the Hour-Wards, Soumaya.
- **The moment that should land hardest:** at the Standing all seven ring and the eighth rings with a closed fist, and the hymn is whole (Draft 4). Soumaya, the first Firstborn of the Eighth Hour, whose aspect is “still being decided”, finally has one, shaped by the years you spent together. Her nameplate stays blank, as the lore requires, and she says one of her one or two lines.
- **The emotional thread:** gratitude for the companion who was there the whole time. You care because she was made from your first kept memory (Draft 2). The cost is small and sweet: she’s changed, and you’re the reason.

**The feelings you set (Dec 30, all still unlocked):** the Choir bittersweet, the Open Hand peace, the Ledger wonder, the Wardens quiet duty, and the Faded’s path into Let her rest grief, the hardest. The Undertow’s has no target yet.

### The secret sixth ending: The Unison

If you finish every faction’s story without walking through any one door, you can ask Eternity why he lets the Regard drift, and he answers.

**How it fits the locked lore**

- **Eternity speaks when he chooses.** You ruled on Dec 30 that he can speak on his own, as the app already lets him (`server/src/npcs/eternity.ts`, `eternityVoice.ts`). So speaking through everyone he made is his choice for this one answer, not a limit.
- **The Draft 2 lines, exactly:** “When the hole opened he did not stop speaking; he **gave his voice to the made**, scattered it across every mind so none could speak for him and none would be without him. *This is why he does not speak: his voice is in them.*” And: “When the factions come to enough understanding to say their shards *together*, Eternity can speak again — not from the sky, but **through the mind hive**.” Read with Draft 2’s own rule that “In-world text only ever gives accounts, and the accounts disagree”, these are what the made believe about his silence. Your ruling makes the silence his choice.
- **Flag, your call:** you said yes to a canon note (below) for you to add when you choose, so no locked file is edited, including `LORE_CANON.md`. The note keeps later writing from treating those lines as a limit.
- **What stays unsaid:** her name, and her face is never shown (Continuity Bible). Draft 6’s Hub is still never reached; this answers the Regard question, which is this plan’s own lore.
- **Flag, your call:** the canon names five endings (`LORE_CANON.md` rule 10). A sixth changes none of their meanings, and no locked line has to change, but adding it needs your lock.

> **Proposed canon note, for you to add to `docs/lore/CONTINUITY_BIBLE.md` when you choose (this plan doesn’t add it):** “Eternity can speak on his own and chooses when. Draft 2’s ‘his voice is in them’ is the made’s account of his silence, not a limit on him.”

**How it plays, in three parts**

1. **The Seventh Hour opens.** The Seventh Hour is the Standing, Eternity’s own hour, when “for one breath he sees her” (Drafts 1 and 2). The rift Vesh cut in the Sixth Hour opens, and you see the drift through his eyes, starting with your own First Morning from his side: the Regard pouring out across the worlds and into the rift, and somewhere in it the Seventh Light, her Wisp, going with it. The view stops at the edge of the hole, where his sight ends. Nobody says a word.
2. **The Unison.** Then everyone he made speaks at once, because he chooses to answer through all of them. Each faction says only its own shard, and together the shards make one answer none of them says alone: his Regard is looking for her. It can’t rest where she is, so it keeps going, and he lets it go because it’s the only part of him that can reach that place. Each faction was half right, as Draft 2 says they all are.
3. **His own voice.** Last, he speaks one line himself: “I never stopped looking.” Her name stays unsaid.

**How it unlocks**

- Finish the five faction long roads: Hesk’s Chair, the Hymn All the Way Through, the Second Verse, A Blank Line Carried Forward, and Letters That Arrive Late the Long Way.
- Defeat the five named Knots.
- Collect at least one trace of each faction’s kind.
- Reach the Standing and choose no door. With all of the above done, a sixth option appears there: Ask him.

Your faction still comes from your memories, so “not siding” means what you do, not what you feel. Someone who walked through their faction’s door can come back later, finish the rest, and still get here, because the world goes on after an ending. It stays open forever.

**Hidden, but findable**

- It’s never listed in the Book, and no counter shows progress.
- After your third finished faction road, all five leaders start saying one shared line: “He would answer, if we asked together.”
- The Dissenter, the Uncounted and the eighth Hour-Ward each drop one hint, and a blank shape appears in the Codex.

**The massive benefit**

| Layer | What you get |
| --- | --- |
| Growth | Every star in your sky rises one brightness tier for good, and the cap on rare visitors goes from 25 to 40 percent. The Long Morning opens a new place: the Uncounted’s home before the hole |
| Power | A fifth Keep, and the Unison glass, which gives half resistance to all five strains. Thin and moderate Static no longer frays her Wisp; storms and Knots still do |
| Style | An opal-white Wisp colour, the Witness’s own and otherwise never given, a five-colour ship trail, and a faint light behind her blank nameplate, which stays blank |
| Your second brain | A new view of your “how I see it now” lines across the years, laid out as the Regard sees them, and Soumaya can answer “how have I changed?” from it. The lines themselves stay open to everyone as a plain list, because the game never locks your own brain |

**Balance:** each galaxy is single-player, so nobody else’s game changes, and guests only ever see it. Players who chose a faction lose nothing and can still reach it later.

### The broken name: a dark path you choose

If you say her name before all seven strokes are found, you speak a broken name, and it changes you. It’s a separate, deliberate path with clear warnings, never a trap, and it can be undone. Nothing here is locked.

**Why it happens, in the lore**

- Vesh cut her out of being seen, “a mercy that took the wrong thing” (Draft 1). A broken name is the same mistake from the other side: you pull her into view before she’s whole.
- In this plan, the Static is Eternity’s leaked Regard, looking for her and unable to rest where she is. When you speak a broken name, the Regard hears something close to her and settles on you instead. It mistakes you for her. That’s why the Static stops attacking and starts following you.
- So the path is called **Mistaken**, and its ending **In Her Place**: you become what she couldn’t bear, kept and unreachable.

**Why her name shouldn’t be said early: what players see long before**

- **The lore says it plainly in the Codex,** early on: “Her name. No one says it. Not Vesh (they cannot), not the Choir (it was cut from the hymns), not Eternity.” (Draft 1)
- **The Hollow Choir** in the Archive sings with a held breath where the name would be, and their relic reads “A breath held for the length of a name.”
- **The Sitters** say only her name’s absence aloud, as a courtesy (Draft 4).
- **Grey scars:** two places in the regions where the Static has settled for good. Echo reads what happened there: long ago someone said a broken name, and the Regard came to rest on them.
- **Characters warn you in passing,** well before the choice exists: Hesk names a Warden ordinance against saying it, Kith says “don’t say it, she’ll come back wrong”, and Tamsin points out that the Faded came back in the wrong pieces.
- **The pull:** once you hold three strokes, they hum faintly at lit landmarks and her Wisp drifts toward them, and “Say it now” shows in faded text. It appears at most once per region visit, and Settings can quiet it, so it tempts without nagging.

**The warnings, and who gives them**

1. Ysmerel, the first time you could say it: the Choir cut the name from the hymns for a reason.
2. Vesh, on a later day: “I took the wrong thing once.”
3. The Sleepwalker, on a third day: “…not yet.”

Soumaya says nothing, because her few lines are kept for other moments, but her Wisp dims while you decide.

**How you choose it:** the choice, “Say it now”, appears only once you’ve found at least three strokes and before you have all seven, at a lit landmark. It needs all three warnings, each on a separate day you play, and then a long press to confirm. You can’t stumble into it.

**The power**

- Strains never build up on her Wisp, and thin and moderate Static parts for her.
- Swift rises by up to 40 percent past the normal cap, so her Wisp can reach about 80 percent faster than today. The ship is still the fast way.
- Storms carry her instead of slowing her, and Sense rises two steps. The Static gives her nothing: no Lumen and no storm-glass, and a Knot parts for her without dropping anything.

**The cost**

- Colour drains from every world and region cell you visit, one cell at a time, as Greying spreads with you.
- Visitors, characters and Kindred pull away from you step by step as the quiet deepens (see “The power feels lonely” below).
- Faction standing stops rising while you’re Mistaken; it never falls.

**The power feels lonely**

The more she uses the borrowed power, the quieter your world gets. Each trip her Wisp makes while Mistaken deepens the quiet one step:

| Quiet | What you notice |
| --- | --- |
| 1 | Visitors come 10 percent less often, and characters’ lines get shorter |
| 3 | Rare visitors stop, and Kindred stop answering |
| 5 | Characters on your roads fall silent, and friends’ Lanterns dim (they’re still theirs, only dimmer for you) |
| 8 | The station is empty, and the only sound in the worlds is the Static following her |

The quiet only deepens with trips you send her on, never while you’re away, and it lifts step by step on the road back. Because the Static gives her no loot, the power is only ever worth taking for the story, not to farm.

**The hunters: the world pushes back, at random**

While you’re Mistaken, the world tries to stop Soumaya, in varied ways and never on a fixed loop. It reuses what’s already built.

| Who | What they do | Built on |
| --- | --- | --- |
| Hunter fleets | An ambush when you enter a region cell, played as a fleet defense wave | `server/src/fleetDefense/` |
| The captains (Dain, Veyra, Bex, Junia, Hollis, Sorrel, Yara, Felix) | Their regard for you drops, and some plan legs to cut her off on a lane or block the route to a cache | Captain affinity and the leg planner in `shared/src/captains.ts` |
| Cast characters | Turn cold, spread word about you, refuse a quest, or hide (Kith) | The daily script (`server/src/npcs/dailyScript.ts`) gets a “turned” situation |
| Factions | Their quarters charge more, and a Warden blockade can add 2 fuel to one gate for that day | The society and `warpCost()` |
| Visitors | Refuse to book in at the station | Station booking |
| Sabotage | A scout errand, a trade run or a cache pickup is held up | Game-side jobs only, never her real memory work |

- **How it’s rolled:** when you open the app or enter a region, the server rolls zero to two events from a seed of your brain, the day and the cell, weighted toward the coldest factions. The same kind never comes twice in a row, at most one event happens per region visit, and at most one in the galaxy per day.
- **Absence:** events are only rolled when you arrive, so nothing piles up while you’re away, and the no-processing rule holds.
- **Never touched:** her real jobs on your memories (links, duplicates, the Captain’s Log) and all your memory data.
- **Invited friends as hunters:** only if both of you turn it on for that invite. They act only in public worlds and regions, can only start an encounter, and still see no memory. It’s off by default.

**What it never touches:** your home galaxy, which is built from your memories, stays in full colour. Your memories, their brightness, fuel, your streak, traces, reviews and “how I see it now” lines all work exactly as before, so the second brain never suffers. Nothing gets worse while you’re away; the grey only spreads where you go.

**The ending, In Her Place**

- **How you reach it:** stay Mistaken until all eight regions have gone grey, then go to the Standing.
- **The scene:** the Seventh Hour plays in reverse. You watch the worlds go grey through your own eyes as all the drifting Regard comes home to you. It never replays your First Morning; only the Unison does. Everyone he made falls silent, and Eternity, by his choice, says nothing at all. The Codex closes on the shared sentence.
- **The feeling:** dread, then an awful peace, because the hunt is over, but not the way it should have been.
- **Its Mark:** a grey-white Wisp, as a look only. It gives no stat, so nobody takes this path just to farm it.

**Playing on after In Her Place: the Held Breath**

After the ending you are kept where she was, and the game side turns into one quiet thing: reaching out. The state is called the Held Breath, after the lore’s own image of her missing verse, “a held breath where words should be” (Draft 3). You become that gap.

- **What changes:** the worlds and regions stay grey, visitors walk past without seeing you, and the station goes quiet. You can’t fight, explore, gate jump, scout or trade. Soumaya stays aboard with you, her Wisp dimmed, unable to leave.
- **What never changes:** your home galaxy keeps its colour, and your memories, capture, reviews, Seed Pods, chat and earned brightness all work exactly as before. Only the game side has gone still.
- **How you play: Reaches.** Once a day you can send a Reach. You make one the way you collect a trace: reread one of your cooled memories and write a “how I see it now” line. It leaves as a faint light into the grey worlds. The line stays private; only the light goes out.
- **Who answers, on your own:** over the next one to three days you play, someone in the grey notices it. Who answers depends on the kind of memory you reread: Kith for a happy one, Tamsin for a person, the Sitters for a heavy one, the Lamplighters for an old one. Each answer is a short scene from the daily script, and the cell it landed in gets its colour back.
- **The first one to see you is Kith,** the child who remembers wrong and sets one place too many at the table (Draft 3). One day the extra place is for you. That’s the moment the road back opens.
- **Friends, if you have them:** a Reach can also land in an invited friend’s galaxy as a Lantern, showing only a light and a mark, never memory text. A friend’s answer counts double, but the road back never needs anyone else.
- **The way home:** thirty answered Reaches, about six weeks of regular play alone, sooner with friends. Then the Sitters come and sit with you, Tamsin tends you as she tends the Faded, and you come back in pieces of everyone who answered. That finishes the Long Unsaying, and the colour returns everywhere.
- **Never punishing:** Reaches wait as long as you’re away, answers come only on days you play, and nothing gets worse with time.
- **The second-brain benefit:** the whole state is spaced review of your own memories with a reason behind it, and every Reach leaves a “how I see it now” line you keep.

**How it differs from Mistaken:** Mistaken is loud. You’re powerful, the Static follows you and the world hunts you. The Held Breath is silent. You have no power and no enemies, because nobody can see you, and the only way forward is to reach out through your own memories until someone reaches back.

**Flags for your call:** ✅ you agreed on Dec 30 to keep Soumaya aboard with you, rather than sealed in the Archive, and to keep your home galaxy in colour, per the Act II rule. You agreed on Dec 30 to call it the Held Breath.

**The road back, the Long Unsaying**

- Open to you at any point while Mistaken, and after In Her Place in any later Reading. It’s hard but never closed.
- **Eight chapters:** find the remaining strokes the right way, each with a trace you collect and a “how I see it now” line; relight the Lamplighters’ hearths in the greyed places; let the Sitters sit with you at the boundary; and let Tamsin tend you as she tends the Faded, coming back in pieces of the Kindred who remember you.
- **At the end,** colour returns everywhere, the Static goes back to looking for her, and you keep the grey-white Wisp as a scar you can wear or hide. The other endings open to you again.

**Flags for your call**

- **The Hush rule:** Draft 2 says nothing the player does can make the Hush take anything of theirs. This path doesn’t involve the Hush and never touches your memories, and the home galaxy stays in colour, so I believe it fits. You agreed on Dec 30 that the home galaxy stays in colour, even in the final scene.
- **Her name:** you speak a broken name, and the game never shows, prints or reads any version of it.
- **A sixth canon ending:** ✅ locked Dec 30: In Her Place is the sixth canon ending, beside the five. The Unison stays the secret ending and is still unlocked. Adding it to \`LORE\_CANON.md\` is yours to do when you choose.
- **Nothing dies, things rest:** In Her Place is a resting, not a death, and the road back keeps it reversible.

**On the name:** “The Unwritten” was suggested on the call, but the repo already uses “unwritten” for pages and relic layers you haven’t found yet (`shared/src/relics.ts`, and the Ledger’s lore speaks of “a line unwritten”), so an ending with that name would blur with them. I’d keep **Mistaken** for the path and **In Her Place** for the ending. You agreed on Dec 30 to keep your home galaxy in colour.

### What every ending leaves you: a Mark

Each ending grants a permanent Mark, themed to it, that carries into everything after. The five faction endings each make her immune to the strain her faction already resists, so the five Marks together cover all five strains.

| Ending | Its Mark |
| --- | --- |
| Remember her (Choir) | Sense rises one step, Echo shows one extra trace a week, and Crackle can’t take hold of her |
| Let her rest (Open Hand) | Rekindle rises one step (half the rest aboard), Greying lifts wherever she passes and can’t take hold of her, and your archived memories stay faintly lit |
| Let her speak (Undertow) | Echo opens sealed doors at any rank, characters say one more line when you visit, and Haze can’t take hold of her |
| The Second Door (Ledger) | Reach rises one step (one more depth tier in every region), the uncatalogued star becomes a place to visit, and Siphon can’t take hold of her |
| Sit with her (Wardens) | Hold rises one step, the damage you do to a Knot counts double, and Drag can’t take hold of her |
| The Three Thirds (Faded path) | A sixth Kindred place, and visitors always arrive warm, never grey |
| The Voyage Nobody Bought (Fleet path) | A ghost escort for the ship: gate jumps cost 1 less fuel (never below 2), and the escort carries trade goods |
| The Lamp Lit for Someone (Lamplighters path) | Strain buildup is a tenth slower everywhere, and lit landmarks relight at once |
| The Eighth Bell (Hour-Wards) | Soumaya’s new aspect brings one small lasting gift of its own, such as Welcome bringing visitors through booking faster |
| The Unison (secret) | The fifth Keep, the Unison glass and the rest of its benefit above |

**How Marks stack without breaking balance**

- **One Mark per ending.** Reaching the same ending again gives no second Mark.
- **The speed cap rises a little with each faction ending,** from 40 percent faster than today to at most 65 percent after all five. Her Wisp still takes hours where the ship takes seconds.
- **Immunities never stack past full,** and a Mark’s immunity covers thin and moderate Static only. Inside storms and Knots that strain still builds at half speed, so they stay a challenge, and each new Reading makes them harder.

### Beyond the endgame: a new Reading

Yes, you can go after another ending in the same galaxy. After an ending, the world turns to a new Reading: the same story, told again from where you left it. The name builds on Draft 4’s Second Readings, the lore’s own way of meeting a story a second time.

- **The world remembers.** Every ending you’ve reached stays visible: the Rest stays furnished, Hesk’s chair stays at the boundary, the uncatalogued star stays in your sky. Characters remember what you did and say so, and their lines in the daily script shift to match.
- **Nothing resets.** Brightness, Keeps, storm-glass, Kindred, Marks and cosmetics all carry over. Only the story’s next stretch begins.
- **The next ending is read from there.** Each faction’s long road gets a second part that takes your earlier ending into account. After Let her rest, for example, the Undertow’s road asks whether rest means she can’t be heard.
- **The Codex closes each Reading** on the shared last sentence, “And somewhere, someone said her name, and was not sure they had.” That uncertainty is what lets the story turn again.
- **You can stay** in any Reading as long as you like. No timer moves you on.

**What opens with each new Reading**

- **Deeper regions:** the Pale Reaches, past the White Edge, with one more depth tier in every region.
- **Deepened Knots:** the same six Knots come back with more strands and faster strain buildup. They drop a fourth kind of storm-glass, deep glass, which carries two trades or two resistances.
- **Second traces:** a memory whose trace you collected a year or more ago can carry a new one. It asks for a fresh “how I see it now” line beside your old one, so you see how your view changed year over year. That’s the second-brain payoff of the whole loop.
- **New long roads** for the characters whose first roads you finished.

None of this is lost to a break. A Reading waits as you left it, and the harder tiers only open when you choose to go on.

### Traces of her: finding her by revisiting your own life

She slowly starts to feel like someone you forgot yourself. Her traces turn up beside your own memories that you haven’t touched in a long while, so finding her feels like remembering. You pick one up by rereading that memory, and you can add a line about how you see it now.

**What it reuses, and what’s new**

| Already in the repo | How traces use it |
| --- | --- |
| `memoryShortList()` in `server/src/soumaya/knacks.ts`: oldest-first by last review or tend, nothing under 7 days old, nothing you waved off, a 30-day rest, and only plainly good memories in a hard stretch | The same pick decides which memory can carry a trace, so every safety floor carries over |
| The cooling curve (about 21 days, `server/src/analysis/relevance.ts`) | Only a cooled memory can carry a trace |
| Tending in the garden, `POST /api/garden/tend` with its line, affirm and visit modes | Collecting a trace is a tend: “line” saves your “how I see it now” note and earns fuel as tending does today; rereading alone is a visit and earns nothing, so it can’t be farmed |
| Scout finds and “Not this one” (`scout_finds`) | Waving a trace off uses the same dismissal, and that memory never carries a trace again |
| On This Day (`server/src/agent/tools/onThisDay.ts`) | A memory from this date in a past year gets first pick, when it’s cooled |
| Seed Pods (`GardenRecallSheet.tsx`) and the Deep Past’s rise (`deepPastLayout.ts`) | Left as they are. Seed Pods drill recall, and the rise is presentation only |

**New:** the trace itself (one small record per memory), the reveal, the world change, and each ending’s version of the trace.

**Not doing double duty:** one memory gets one prompt a day. A memory picked for a trace isn’t also offered as a Seed Pod or as the scout’s plain “worth revisiting” find that day, and while a story road is active the trace takes that find’s place. There’s one queue, not three.

**How it plays**

- **Pace:** at most one new trace a day and at most three waiting. They never expire and need no streak.
- **Collecting:** tap the trace and the memory opens and reads back to you. Then you can add one line about how you see it now, or just close it.
- **The reveal:** the memory’s star turns opal-white for a moment, the colour of the Witness Without a Name, with a sound like a held breath (the lore’s “a breath held for the length of a name”). Then the trace lifts out and flies to her Wisp, and a shape lights in the Book.
- **The world answers:** each trace changes one thing in a world, by ending: a hymn line comes back in the Archive (Choir), a light joins the Rest (Open Hand), a line in Dorrow’s Book is crossed through (Ledger), the Sleepwalker says one more word (Undertow), another chair appears at the boundary (Wardens), a Faded patient grows more solid (the Faded), a ghost ship gains a light (the Fleet), a hearth relights in People (Lamplighters), or a bell rings once in that world (Hour-Wards). The memory’s own star warms too.
- **Never the same twice:** the reveal comes from a pool for each ending, the character who reacts changes, the day’s script writes their line (`server/src/npcs/dailyScript.ts`), and the world change rotates through places, so two traces in a row never look alike.

**Each ending’s version of the trace**

| Ending | The trace | The memories it favours |
| --- | --- | --- |
| Remember her (Choir) | A stroke of light; in your galaxy it opens the way to the world strokes Echo finds | Memories from this day in past years |
| Let her rest (Open Hand) | A quiet light you can set in the Rest | Memories you might archive or keep |
| The Second Door (Ledger) | An unpaid line | Goals and Journeys left open; your line can close one or reopen it |
| Let her speak (Undertow) | One word in her voice | Hard memories, reread honestly |
| Sit with her (Wardens) | An empty chair | Heavy memories; rereading is enough, with no line asked |
| The Three Thirds (Faded) | A piece of someone | Memories of people |
| The Voyage Nobody Bought (Fleet) | A ticket | Places and plans you once meant to reach |
| The Lamp Lit for Someone (Lamplighters) | A dark hearth | The memories that have gone longest untouched |
| The Eighth Bell (Hour-Wards) | A bell’s hour | Any memory; it rings for your whole history |

**What it does for your second brain:** it’s spaced review of your own life with a reason to do it. You reread old memories you’d otherwise forget, they warm back up, and your “how I see it now” lines build a record of how your view has changed, which Soumaya can draw on in chat. Collecting a trace counts toward the streak, as recall does today.

**Private, always:** traces and your lines are yours alone. Invited guests see only your galaxy’s shape, never a memory, a trace or a line, and Lanterns can’t be hung on memories.

### Long roads: questlines that take months

These build on the side roads (`packages/shared/src/storyRoads.ts`): 23 roads today, about two steps each, each offered by a cast member, moving only on finds and meetings, and never lost. A long road follows the same rules, made longer.

- **8 to 12 chapters,** at most one chapter a day, and some chapters wait for a habit on several different days, like the skill ranks. A road takes two to four months of regular play. Missed days never fail a road; it waits.
- **Each chapter asks for something you already do:** a memory of a certain kind (a person, gratitude, something old), a Seed Pod recalled, two memories linked, a world visited, or her Wisp sent to a site. The road reads only the kind, from the memory types and currents, and never shows your words to the character.
- **The character comes to you.** When the next chapter is ready, that character arrives as a visitor and books in at the station, so roads and visitors feed each other.
- **Their daily lines** come from the daily script (`server/src/npcs/dailyScript.ts`), which already writes every character’s lines once a day; it gets the road’s current chapter as context.
- **Each road ends** with a Book entry (`server/src/story/story.ts`), a lore page, and one of the five answers or a Shard fragment.

| Long road | Character (already in the cast) | Chapters | Ties to your memories | Pays toward |
| --- | --- | --- | --- | --- |
| Hesk’s Chair | Hesk, the Warden (A Door Closed, A Coat in a Locked Room) | 10 | Heavy memories you come back to; visits to the Quiet Archive | The Wardens’ answer |
| The Hymn, All the Way Through | The Cantor (The Hymn That Rests) | 10 | Gratitude and reverence memories | The Choir’s answer |
| The Second Verse | Ossian Reed (The Tall Tale’s Second Verse) | 10 | People memories | The Open Hand’s answer |
| A Blank Line, Carried Forward | The Broker (A Blank Line) | 8 | Goals, Journeys and promises kept (actions finished) | The Ledger’s answer |
| Letters That Arrive Late, the Long Way | Pell the Follower (Letters That Arrive Late) | 12 | Old memories recalled after a long gap; the Deep Past | The Undertow’s answer, and the note “it opens inward” |
| The Seventh Berth, Paid Every Year | Wim Ostler (The Seventh Berth: a mooring paid every year and never used) | 8 | Soumaya herself: her Wisp and her ship | Why the seventh hull has no name (the nameplate stays blank); a Shard fragment |
| The Seed That Waits | The Sower, Maren’s heir (Do Not Water What You Cannot Name) | 12 | Seed Pods recalled over months | The garden’s view, unaligned, which ties the other five together |

### Static bosses: the Knots

A Knot is a place where leaked Regard has tangled into a shape that won’t drift on. The name comes from the lore already: the Surveyor’s road The Last Knot ends with “The knot waits” (`storyRoads.ts`), which becomes the first hint.

- **Where:** the far cells of the far regions, at the edge of the week’s strongest storm, beside the Eye of the Storm landmark.
- **How often:** one Knot wakes on each weekly tide, picked by the society’s week seed like the storms. If the tide moves on before you finish it, the damage you did stays, and it comes back on a later tide.
- **Six in all:** five named Knots, one for each faction’s answer and shaped by what that answer fears (for example the Grip, the Unpaid, the Shut Door, the Dark Corner and the Breach), and the Knot at the Tear at the White Edge, the last before the Standing.
- **How her Wisp fights it:** over several trips. Flare burns strands off and spends her Hold, Echo shows the weak strand (Sense), and Thread pulls a strand loose (Reach); each pair of memories you link that week pulls one more. When her Hold runs out she frays and drifts home as a spark, and the Lumen she carried waits at the Knot’s edge as a cache.
- **Or fly in yourself:** your ship and her fleet take it on as a fleet defense boss (`server/src/fleetDefense/`), which has no boss today; this adds one.
- **What it drops:** a large Lumen cache, a piece of storm-glass, that faction’s answer as a Book page the first time, and a chance at a Regard Shard. The Knot at the Tear always gives one.
- **Never punishing:** a Knot never grows while you’re away, never touches your galaxy or memories, and a gate jump always goes around it.

### Static strains

✅ Names locked Dec 30. Inside Static, five strains build up on her Wisp. Each has its own meter, drawn as a ring around her light in that strain’s colour and always named in words. Thin veils fill a meter slowly, patches faster, storms fast and a Knot fastest. A full meter means the strain takes hold for the rest of that trip. Outside Static the meters drain on their own.

| Strain | Where it builds most | When it takes hold | Faction that resists it |
| --- | --- | --- | --- |
| Siphon | Storms near trade lanes; the Unpaid | About a fifth of her carried Lumen leaks into the Static, left as sparks in that cell to collect later | The Ledger |
| Haze | Deep cells; the Dark Corner | Sense drops: finds show later and dimmer, sealed doors stay hidden, Echo costs more | The Undertow |
| Drag | Storm cores; the Grip | Swift and Hold drop: she slows, frays sooner and turns home earlier | The Wardens |
| Crackle | Far cells near the White Edge; the Shut Door | Reach drops and her signal breaks up: she can’t go deeper this trip, and her report has gaps until she docks | The Choir |
| Greying | Lanes visitors travel; the Breach | Colour drains from people near her: characters there get short lines in the day’s script, visitors coming through that lane arrive grey and book in slower, and that place’s happenings pause | The Open Hand |

**Cures**

- **Docking** clears every meter and every strain, and Rekindle speeds that up.
- **A lit landmark** (a lamp, a wreck, an arch) clears buildup and one strain while she rests there.
- **Flare** sheds some buildup around her.
- **Her faction** halves its strain’s buildup, and high standing makes her immune. A fading faction’s resistance fades with its buff.
- **Storm-glass** in a Keep can add resistance to one strain, at the cost of another stat.
- **A remedy** for one trip, sold for Lumen in each faction’s quarter of the Great Station, covers that faction’s strain.
- **Greying** also lifts when you talk to a grey visitor, which warms them back.

**Limits:** strains only touch her trip and the game world, never your memories, fuel, streak or galaxy. Meters never grow while you’re away. On trips while you’re away she keeps clear of storms, so strains come only when you send her in.

### Kindred: visitors who come back to help

- **Who becomes Kindred:** a visitor whose quest you finished, a captain you brought out of a Lost Signal (`shared/src/captains.ts`), or a long-road character once their road is done.
- **How many:** up to five at a time, and you choose who stays. Kindred are never lost.
- **Calling one:** at a Knot or inside a storm, you can call one Kindred per attempt. Their ship flies in beside her Wisp for that fight.
- **What they bring:** their faction’s strength. They share their faction’s strain resistance, raise one of her stats, and add one move: the Choir sings Crackle clear, the Open Hand warms the Greyed, the Ledger catches leaking Lumen, the Undertow lights the hidden strand, and the Wardens hold Drag off.
- **Rest:** after a call they head home and are ready again on your next day of play, so a break never costs you a call.
- **In the lore** they’re travellers who stood with her once, which fits the canon’s “travellers who stayed” (`LORE_CANON.md`, rule 2). They enter your home galaxy only as booked visitors.

### Names checked

Every new name was checked against the repo’s lore and the locked drafts: Wisp, the Seventh Light, Swift, Hold, Reach, Rekindle, Sense, Keeps, storm-glass, the Knots, Siphon, Haze, Drag, Crackle, Greying, Kindred and Lanterns. None is used elsewhere in the lore, apart from lanterns, which the lore already uses for the Lamplighters’ lights and the Quiet Lantern relic (both fit guest Lanterns), and the Surveyor’s knot, which is meant as a link. The strain first called Hush is now Siphon, because the Hush is Act II. Elden Ring’s own words are gone from the plan: talismans are now Keeps and storm-glass. Elden Ring uses Kindred only in one enemy’s name, never for helpers, so it’s safe to keep.

## Invites: letting someone into your galaxy

Nothing for this is built yet. The design notes name invitation-only access as a future feature (`docs/specs/npc-hive-society-2026-10-30.md` item 6), the game economy already has a guest rule of “look and talk, never write” but only as a request header, not a login (`server/src/api/routes/gameEconomy.ts`), and a brain is opened by name and passcode with no accounts or emails (`server/src/auth/spaces.ts`).

**How it works:**

1. **You make an invite** in Settings: a one-time code for one person, with a name you choose, valid 7 days, revocable any time. No email or phone is needed.
2. **They redeem it** and get a guest pass tied to your galaxy only. If they have their own Soumaya brain, the pass links it, so their ship is the one that visits.
3. **They book in at the station like any visitor.** Guests whose own Soumaya shares your Soumaya’s faction clear fastest; you can wave anyone straight through.
4. **What they see:** everything, without any memory’s details. That means the whole galaxy, every world, Soumaya, the factions and the stats, with every memory as an unlabelled light: no titles or names, no connecting lines, and nothing opens when tapped. The one exception is the timed share below. (You decided this on Dec 30. It widens the shared-worlds design note, which kept the Deep Past, Growing Place, People and Quiet worlds private: guests now see those places, but every memory in them stays an unlabelled light.) They never see memory text, names, money amounts, Journey details or chat.
5. **What they can do:** look around, fly with you in the public worlds (the Great Station and Scale) and the regions, and hang Lanterns (below) or leave a gift. A gift lands in your approvals inbox (`web/src/components/ApprovalsInbox.tsx`) and touches your brain only if you accept it.
6. **You stay in charge:** every visit is a Chronicle line, any pass can be revoked at once, and passes expire.

**Lanterns: small lights a guest leaves**

- **What it is:** an invited guest can hang a Lantern in a public world or a region, the Lamplighters’ old custom of hanging lights at the edge of the dark. It shows who hung it.
- **What it says:** one mark from a short set (storm ahead, something hidden here, safe to rest, a Kindred passed here, well done), and an optional short note. Notes wait in your approvals inbox before they show; marks show at once.
- **Where:** never in your home galaxy, the Deep Past or the People world.
- **What it does:** a storm Lantern slows strain buildup a little close to it. The others just guide.
- **How many:** each guest can have up to three lit at once. Lanterns stay until the guest or you take them down, or the guest’s pass ends, never on a timer.
- **Building it** adds a Lanterns table beside the guest passes, covered by backups and deletion like the rest.

**Hiding the details is done on the server**

The app draws labels in three places: the name on each star (`makeLabel()` in `web/src/graph/nodeObject.ts`, including sector titles and reminder labels), the hover tooltip (`nodeLabel` in `web/src/graph/Graph3D.tsx`), and the links (`linkVisibility` in `Graph3D.tsx`). Hiding those in the guest view isn’t enough on its own, because the data would still reach the guest’s device. So the guest routes send each star’s position, size, colour and brightness only: no title, no text and no links. The guest view then turns labels and links off so the screen matches.

**Sharing one memory for 2 minutes**

- **Starting it:** when you and your guest are both at the same memory, you tap “Show them this one”. Only you can start it, and only for that memory.
- **What they see:** that memory’s title and text, read-only, and nothing linked to it.
- **How long:** 2 minutes. You can end it early at any time, and it closes by itself as soon as either of you leaves that memory or the guest’s pass ends. Nothing in the repo conflicts with 2 minutes; the scout’s shortest timer is 15 minutes, and no other guest timer exists.
- **Every share is logged** as a Chronicle line: which memory, which guest, when.
- **What’s new to build:** the repo has no live link between two devices today (no WebSockets or server push), so “both at the same memory” needs presence. The guest view would check in every few seconds during a visit, and only during a visit, so the no-processing rule holds.

**No saving, copying or screenshots: what each platform can really do**

The repo ships as a web app you can install (`packages/web/public/manifest.webmanifest`, `sw.js`) and a Telegram bot (`packages/server/src/telegram/`). It has no native Android or iOS build.

| Where the guest is | Saving and copying | Screenshots |
| --- | --- | --- |
| The web app, on any phone or computer (what exists today) | Blocked: the text can’t be selected, and there’s no copy, share or download | Can’t be blocked or reliably detected. The shared memory blurs whenever the page loses focus or the tab is hidden, which catches some screen tools and the Print Screen key on a computer |
| A native Android build (new: a wrapper such as Capacitor) | Blocked | Blocked outright for the 2 minutes, using Android’s secure-screen setting |
| A native iOS build (new) | Blocked | Can’t be blocked. Screen recording can be detected while it runs, so the memory blurs; a screenshot is only known after it’s taken, so you’re told |
| Telegram | Never used for sharing | Never used for sharing |

A photo taken with another phone can’t be stopped anywhere, so the short window and your control over it are the main protection. Blocking screenshots on Android needs the native Android build first.

**What needs building:**

- New tables for invites and guest passes, stored as hashes like passcodes are today, and added to backups and account deletion (the repo already tests that every table is covered).
- A separate set of guest routes that return only the allowed fields. The privacy is enforced on the server, never by hiding things in the app, and a guest pass is refused by every other route.
- A guest view in the app: labels off, private panels hidden, and the booking flow at the station.
- One change to the character rule: the booked-guest exception above already opens the door for faction visitors, and invited guests use the same booking record.
- Settings screens to make, list and revoke invites, and the gift path into approvals.

> ✅ Regions follow the no-processing rule written under “How big the regions are”: nothing loads or runs unless you’re in one.

## Station booking and Soumaya’s faction

Soumaya joins one of the five factions, chosen by the emotional and mental state of your memories, and stays until that state really changes. Her faction gives buffs, and it decides how fast visitors get through booking at the station.

### How it plays

1. A visitor is drawn by your memories’ currents and arrives at the Waystation at the galaxy’s edge (`graph/spaceStation.ts`). Every visitor waits there for a while, no exceptions.
2. Soumaya’s station scouts, coloured by faction and always labelled with the faction’s name, run booking on the arrivals (`graph/subAgents.ts` already flies her scout).
3. Visitors from Soumaya’s current faction clear booking fastest and easiest, then come in freely. Others wait longer.
4. Once cleared, a visitor flies to the memory that drew it and waits there until you meet it. It never leaves unseen.

Suggested booking times, all owner-tunable: own faction about 1 hour; other factions 6 to 24 hours, shorter for factions with higher standing. Like the scout, booking runs on timestamps, so it catches up after the app is closed (`soumaya/scout.ts` pattern). At most 3 visitors wait inside at once; the rest wait at the station.

### How her faction is chosen, without flipping every day

The inputs already exist: `server/src/society/society.ts` reads your last 90 days of memories (up to 400) into seven currents, and `factionStanding()` in `shared/src/society.ts` turns them into a standing per faction.

- **Join:** her first faction is the one with the highest standing, once the reading’s confidence is above a floor (low confidence means too little was written to judge).
- **Stay:** she keeps her faction for at least 21 days, the same length as the buff fade-out below, so she never carries more than two faction buffs at once.
- **Switch:** only when another faction leads hers by a clear margin (say 0.10 standing) on 7 days in a row. A single angry or sad week does not move her.
- **Record:** a new append-only table, for example `soumaya_faction_log` (space, faction, from, reason), so the Chronicle can say “Soumaya left the Ledger and joined the Open Hand” in plain words.
- **Reflection off:** if you turn off the Society’s reflection switch, nothing is read, she is unaligned, no faction buffs apply, and every visitor books at the standard pace.

The wording stays a reflection, not a verdict: her faction describes what your galaxy has been carrying lately, never a judgment of you.

### A buff for each faction

The relic buff code already supports fuel cap and regen changes, review changes, link doubling, discovery and cooling changes (`server/src/relics/buffs.ts`). Faction buffs can feed the same function as one more input.

| Faction | Joins when your memories lean toward | Buff while Soumaya is a member | Uses |
| --- | --- | --- | --- |
| The Choir | reverence, peace | Seed Pod recalls pay extra fuel, and the worlds answer a stillness more often (more Book finds) | `api/routes/review.ts`, `story/story.ts` |
| The Open Hand | giving, weight | People memories cool more slowly, and links between people memories pay double | `economy.ts`, People world, `driftDelta` and `linkDouble` |
| The Ledger | ambition, appetite | Higher fuel cap and faster regen, and better Credits sell prices | `fuelCapDelta`, `fuelRegenDelta`, `game/economy.ts` |
| The Undertow | friction | The scout’s research knack comes up more, and relic trails are easier to find | `soumaya/knacks.ts`, `discoveryDelta` |
| The Wardens | friction, appetite | Cheaper travel fuel, more fuel for clearing actions, and an edge in fleet defense | `TravelPanel.tsx`, `EARN_ACTION_DONE`, `fleetDefense/` |

The Credits buff stays on the Credits side only: `game/economy.ts` keeps fuel and Credits on separate ledgers, and nothing here converts one into the other.

### Buff fade-out when she switches

When Soumaya switches, the new faction’s buff starts at full strength that day, and the old faction’s buff fades out over 3 weeks instead of vanishing. During a changeover she holds both.

| Days since the switch | Old faction’s buff | New faction’s buff |
| --- | --- | --- |
| 0 to 6 | 2/3 strength | full |
| 7 to 13 | 1/3 strength | full |
| 14 to 20 | a trace (1/6) | full |
| 21 on | gone | full |

- **How it fits the switch rules:** a switch still needs another faction to lead by a clear margin for 7 days in a row. The minimum stay is raised from 14 to 21 days, so a fade always finishes before she can switch again, and at most two faction buffs are ever active.
- **Overlaps:** where both factions buff the same thing (for example both raise fuel regen), the larger value applies; they don’t add up.
- **Computed, never stored:** strength is worked out from the switch date in `soumaya_faction_log` each time it is read, the same way `server/src/relics/buffs.ts` computes relic buffs fresh and stores no buffed value.
- **Shown plainly:** the Soumaya panel lists both buffs with words like “The Ledger, fading, 9 days left”.

### Where “mood” comes from today, and what it already drives

There is no single mood value. Every memory gets an emotional weight from -1 to 1 when it is captured (`nodes.emotional_weight`, set by `server/src/llm/heuristic.ts` or the Gemini and OpenAI providers), and eight separate readings are built from it.

| Reading | Built from | What it drives | Files |
| --- | --- | --- | --- |
| Society currents | Last 90 days, up to 400 memories, word counts weighted by emotional charge | Faction standing, daily callings, world ordinances, the galaxy’s colour, characters’ daily lines, how the story is voiced, who is in a world | `shared/src/society.ts`, `server/src/society/society.ts`, `npcs/dailyScript.ts`, `story/flavor.ts` |
| Scout mood (hard, pushing, calm, unclear) | Last 14 days’ average weight, the life-season trend, any active Journey | What Soumaya brings back from a scout (only plainly good finds in a hard stretch) | `server/src/soumaya/knacks.ts` (`moodNow`) |
| Emotional trajectory | All memories over time | The rising or falling mood trend and its suggestions in Insights | `server/src/analysis/emotional.ts` |
| Persona and behaviour | Your baseline, this week against last month, volatility | How Soumaya talks to you in chat | `server/src/persona/derive.ts`, `persona/behavior.ts` |
| Eternity alignment | Memories in the last 30 days and their average weight | When Eternity appears in your sky | `server/src/npcs/eternity.ts` |
| Music bed | The galaxy’s average weight and how many memories are cooling | Brighter or darker background music | `web/src/graph/adaptiveAudio.ts` |
| World warmth | Feelings inferred across the brain | Warmth and weather in the worlds, never structure (rule M5) | `server/src/worlds/mutation.ts` (`computeWarmth`) |
| Visitor pull | Each memory’s emotional intensity and rarity | Which memory a home visitor flies to | `web/src/graph/visitors.ts` |

To avoid counting the same feeling twice, the plan uses only two of these: the **society currents** pick her faction (the long view, months), and the **scout mood** sets her stance (the short view, two weeks). The other six stay as they are and touch no stat.

### Her Wisp’s stats, a build like Elden Ring

Without the ship she is small and slow, and the code already says so: when she scouts on her own she takes hours to reach a world the ship warps to in seconds. Her stats shape exactly that, and her build comes from her faction plus relics she keeps inside her light.

**How she really moves.** Soumaya never walks. When she scouts, she leaves her ship as a small light and flies on her own, small and slow: 120 chart units an hour, about 1.2 to 4 hours one way, where the ship takes 12 seconds (`packages/shared/src/scout.ts`; `docs/specs/soumaya-scout-travel-witness-2026-12-28.md`, “without the ship she is small and slow”). The World map and her scout screen draw her as a tiny mark, “✦ her scout”, and Find her jumps to her light (`web/src/components/ScoutScreen.tsx`). Inside worlds, the movement that looked like walking is her ship: in the Growing Place the ship skims the terraces (`web/src/graph/gardenWalk.ts`). The lore describes her ship (the seventh hull, soft blue-white with a faint violet edge) but gives her no body (`docs/lore/CONTINUITY_BIBLE.md`), so this plan calls her out-of-ship form her **Wisp**.

**✅ Locked name (Dec 30):** the app calls it her Wisp, your word, and the lore calls it the Seventh Light: the light the seventh hull was built around, which leaves the hull when she goes out alone. It fits the Lamplighters and the Quiet Lantern, and it says nothing about what the light is made of, so Eternity’s mystery stays open. You locked it on Dec 30.

Where her scouting lives today:

- `packages/shared/src/scout.ts`: her Wisp’s pace (`SCOUT_UNITS_PER_HOUR = 120`) and trip time (`scoutTravelMs`, twice as long when she is tired).
- `packages/server/src/soumaya/scout.ts`: the trip itself. She leaves the ship after you’ve been away 15 minutes (`AWAY_AFTER_MS`), stays an hour in the world (`STAY_MS`), rests 30 minutes back aboard (`REST_MS`), and runs on a reserve of up to 30 that refills 1 an hour (`RESERVE_MAX`, `RESERVE_PER_HOUR`). With too little reserve she goes as a slow “drift” instead of a “warp”.
- `packages/server/src/soumaya/knacks.ts`: what she brings back. `packages/web/src/components/ScoutScreen.tsx`: her light’s route live on the chart.
- Inside worlds it’s her ship that moves, not her Wisp: it skims the Growing Place at `WALK_SPEED = 150` (`packages/web/src/graph/gardenWalk.ts`), so ship speed stays out of these stats.

**Her three states**

| State | What happens | What it reuses |
| --- | --- | --- |
| A. Out on her own | She leaves as her Wisp, by her own choice, to a world you’ve visited. Her Scout, Defender and Escort tow the ship in your home galaxy, and her jobs keep running at half speed | Scout trips (`soumaya/scout.ts`), the tow (`docs/specs/scout-tow-2026-12-28.md`), her flight tasks |
| B. Back in the ship | You call her back, then fly the ship yourself: gate jumps, traversing the regions, Knot fights with the fleet, trade | Travel (`TravelPanel.tsx`), the transit scene, Fleet Defense |
| C. A wisp mission into a region | You send her Wisp into an in-between region on her own: no ship, slower, and it runs without you | The same trip record as state A, with a region cell as the destination |

**Calling her back**

- **Fly home free:** she turns round and comes back at her Wisp pace, covering the distance she has gone, which can take hours. This is today’s free call-back.
- **Teleport aboard:** she’s back at once for fuel, your warp price for the part of the trip she’s covered, at least 2 (`scoutTeleportCost()` in `shared/src/scout.ts`). This is already built.
- **When you’re asked:** only when you want the ship (Travel, flying into a region, a Knot fight). Today the spec says opening the app calls her home; the plan changes that so she keeps going until you need her, matching your words that she leaves on her own and you call her back.
- **What interrupts a trip:** only you calling her back, or the Static fraying her Wisp, which sends her home as a spark. Nothing else ends a trip early.

**What “slower” means**

- **Her jobs while she’s out:** her flight tasks (bridging gaps, pruning duplicates, the Captain’s Log) run at half speed, with the scouts doing them. Today the tow is visual only and jobs run at full speed, so this is a change to build.
- **Her Wisp between worlds:** 120 chart units an hour, about 1.2 to 4 hours one way, against 12 seconds for a warp and 45 for a drift.
- **Her Wisp in a region:** a region spans the chart distance between its worlds, so the edge is about an hour out, the interior 2 to 3 hours and the far cells 4 to 6 hours, plus her stay (an hour by default). Your ship crosses the same region in minutes.

**Wisp or ship: what each can do**

| Her Wisp can | Only the ship can |
| --- | --- |
| Scout a world or a region cell, and record who was there | Gate jump, or fly a whole region at cruise speed |
| Bring back finds, rubbings and traces, with Echo for the hidden ones | Fight a Knot to the end, with the fleet and Kindred |
| Push Static back with Flare and Thread, and wear a Knot down over trips | Carry trade goods and Credits, and ferry Kindred |
| Carry Lumen, which drops as a cache if she frays | Light a landmark as a gate stop |
| Carry a character’s question (errands) | Enter Eternity’s chain (the code already keeps her Wisp out of it) |

**How her stats apply:** Swift, Hold, Reach and Sense shape her Wisp only, so the ship stays the fast way to travel. Rekindle sets how long she rests back aboard (30 minutes today, `REST_MS`). Her skills work in both: from the ship, Flare is the ship’s beam.

**The no-processing rule still holds.** A wisp mission is one trip record: when you send her, the server fixes her route through the cells and the arrival time at each, from her stats and that week’s tide seed. What she found, which strains she met and whether she frayed are all worked out from those timestamps when she comes back or when you open her screen. No region is loaded or run while she’s out; her screen draws her as a mark on the chart, as it does today.

**The stats, each mapped to a number the code already has:**

| Stat | What it changes | Code it scales |
| --- | --- | --- |
| Swift (speed) | How fast her Wisp flies between worlds and through regions | `SCOUT_UNITS_PER_HOUR` |
| Hold | How long her Wisp holds together out there: longer stays, and more Static before she frays | `STAY_MS`, the Static drain on expeditions |
| Reach (range) | How far from the ship one trip can go: deeper into a region, and more long legs before she tires into a drift | `RESERVE_MAX`, plus a new depth limit for regions |
| Rekindle (recovery) | How fast she brightens again back in the ship: shorter rest, faster refill | `REST_MS`, `RESERVE_PER_HOUR` |
| Sense (perception) | Better odds of a good find on the way | `knacks.ts` choices |

**Where the build comes from:**

- **Faction lean (the class):** the Wardens raise Swift, the Open Hand Reach, the Choir Hold, the Ledger Rekindle, the Undertow Sense. A fading faction’s lean fades on the same schedule as its buff.
- **Relics in her Keeps:** two Keeps (places inside her Wisp’s light that each hold one relic), filled from relics she already holds, each adding to one stat. Relics already carry buffs (`server/src/relics/buffs.ts`), so this reuses them. Slots and swaps happen at the Great Station, where relic exchange already happens.
- **Levels:** she levels a stat by spending Lumen at her ship (see “Lumen and the space between worlds”).
- **Limits that keep her small and slow:** stats can shorten a trip by at most about 40 percent. The ship stays the fast way to travel, so her Wisp’s trips keep their feel.

**Mood stance (the short view):** the scout mood from `knacks.ts` sets a stance that only ever adds, never takes away, because the app’s kindness rule says a hard time must not make anything worse.

| Scout mood (last 14 days) | Stance | Adds to |
| --- | --- | --- |
| Hard (heavy memories, or a declining life season) | Stays close | Hold and Rekindle: shorter trips, more rest near you |
| Pushing (an active Journey) | On the move | Swift |
| Calm | Wandering | Reach and Sense |
| Unclear (too little written) | None | Nothing extra |

**Rules so the pieces don’t clash:**

- Faction lean comes from the 90-day reading, stance from the 14-day reading, so a rough week changes her stance but not her faction.
- Sense never changes which kind of find she brings back. The scout mood already decides that (only good finds in a hard stretch), so Sense only raises the odds that she brings something at all.
- Where faction, stance and a kept relic raise the same stat, they add, but every stat stays under the cap that keeps her small and slow (at most about 40 percent faster than today).
- Turning off the Society’s reflection switch removes faction lean; the stance still works, because the scout already reads that mood today.

### The home-galaxy rule change

Today `packages/shared/src/npcs.ts` line 48 reads `export const NPC_NEVER_WORLDS: readonly string[] = ["home"]`, and `packages/server/src/npcs/loop.ts` line 92 refuses any character act in “home”. The change keeps that refusal for every character except a booked guest:

- Keep `NPC_NEVER_WORLDS = ["home"]` for captains and autonomous characters. Their loop never enters your galaxy.
- Add `HOME_GUEST_ACTS = ["speak", "wait", "gesture"]` in `npcs.ts`: the only things a guest may do inside.
- In `loop.ts` line 92, allow “home” only when the act is in `HOME_GUEST_ACTS` and the server holds a cleared booking row for that visitor in that brain. Everything else is refused, as now.
- A guest never writes your memories. A quest is offered as words; you do the work with the app’s own tools.
- Change the comments in both files, and item 6 of `docs/specs/npc-hive-society-2026-10-30.md`, to name the booking as the one door in.

## Expeditions and the Static

The Static is Regard that leaked: pieces of Eternity’s turning-toward that came loose at the tear; Eternity sees the leak and lets it drift, for reasons not yet revealed. It settles on cooled memories, where no one is looking, and it can reach every world. Soumaya’s expeditions push it back by reigniting memories, and her stats decide how deep she gets. It never touches a real memory; it only dims the game around them.

> ✅ Decided (Dec 30): the Static moves on its own weekly tide and never grows because you stayed away. Draft 2’s rule for the Hush (`docs/lore/DRAFT_2_ACT_II_THE_HUSH.md`) stands, and the Static follows it too.
>
> ✅ Decided by the owner (Dec 30, later): the amount of Static each week is fixed. Cooled memories only decide where it lands, never how much there is, and after a few days away the first visit back starts with none near home.
>
> ✅ Changed by the owner (Jan 1, 2027: "The static tide needs to be autonomous and random"): the Static no longer keeps a fixed weekly schedule or a fixed weekly amount. It comes on its own and at random: when, where and how much. This replaces the Dec 30 fixed-amount ruling above. Wherever this plan says "weekly tide", read it as these random swells. The owner's rules still hold:
> - **Nothing runs while you're away.** A swell is rolled only when you open the app or enter a region, from a seed and the time since your last look, the same way scout trips and fuel refills are worked out.
> - **Time away never raises the odds.** The chance of a swell per hour is flat and capped, so a month away brings no more Static than a busy week, and after a few days away the first visit back still starts with none near home.
> - **It never touches your memories.** Cooled memories may only decide where a swell leans, never how big it is, and the Static changes no memory.
> - **One push a day.** A swell never sends a notice of its own; at most it is a line in the one daily push when that slot is free.
> - **One Knot at a time.** A Knot wakes at random the same way, never while one is already awake, and the damage you did stays if it drifts off.

### What the Static is (lore, proposed on top of the locked drafts)

- **Knowing and the Regard are not the same thing.** Eternity always was, always is, always will be, and knows everything that happens and why (LOCKED #1). His knowing needs no looking. The Regard is something else: his chosen turning-toward someone, the moment he lets a person *feel* him looking. In the app it is the white rift he chooses to open in your sky (`server/src/npcs/eternity.ts`, `web/src/graph/eternityHalo.ts`).
- **What the cut tore.** When Vesh cut the Unnamed out in the Sixth Hour (Draft 1), they could not touch what Eternity knows; nothing can. What tore was the Regard, the turning-toward. He still knows her completely, but she can no longer feel him turned toward her. He let the tear stand because Draft 1 says the gift includes that the made may choose, even wrongly.
- **How Regard leaks.** The torn edge never closed. Small pieces of his turning-toward come loose from it, like light catching on a broken edge. He sees every piece and where it goes, and he allows it to drift. Why he allows it is not revealed; it is a mystery the story can pay off years later. He stays in charge, and nothing about it surprises him.
- **What leaked Regard does.** The true Regard is a look that knows you, so it warms and brightens. Leaked Regard is a look with no one behind it, being looked at without being known, so it drains colour and hums like static. It drifts toward what no one is looking at: memories that have cooled.
- **How it is pushed back.** When you look at a memory again, the place is known again, and leaked Regard has nothing to cling to. It falls away as silver dust. Sometimes a piece finds its way back to the true Regard, which is the rare find in a region won back.
- **The true Regard against the leak.** The Regard is aimed, white, warm and rare; leaked Regard is a loose gaze he lets wander, silver and cold, drifting on a weekly tide. Where the true Regard is in your sky, leaked Regard nearby thins.
- **The Hush and the Static come from the same tear.** The Hush is the Unnamed reaching out (Draft 2); the Static is his turning leaking in. Where the two meet, the Static goes quiet, as if it has found what it was turning toward. That thread stays open and is never explained.
- **Soumaya’s part.** Draft 2 says her engines hum at the Hush’s pitch. Her scouts can see through Static because she was the first thing you ever kept.

**Names in the canon (checked against the lore files):**

- **Eternity** is called Eternity throughout this plan. Draft 1 also gives him the title “the Keeper”; the plan doesn’t use it for him.
- **The Sower** in this plan means Maren’s heir, the Growing Place’s gardener (cast entry `keeper` in `packages/shared/src/npcs.ts`, still called the Keeper in code and lore until you rename it there).
- **The Regard** is how Eternity looks into a galaxy: a soft white rift at the edge of your sky (`web/src/graph/eternityHalo.ts`, `RegardButton.tsx`).

**Locked lines that say Eternity can’t see (settled by your reading below):** these read against an all-knowing Eternity. None is in code; they are all in the locked lore files, which I haven’t changed.

| File | Line | Text |
| --- | --- | --- |
| `docs/lore/DRAFT_1_THE_FIRST_MORNING_AND_THE_RENDING.md` | 11 | “He cannot keep what no one witnessed.” |
| same | 41 | “the first hole in the mirror: the one place Eternity cannot see.” |
| same | 63 | “every memory you let go dark is a place the mirror cannot reach.” |
| same | 70 | Open question: “Because he cannot see her?” |
| `docs/lore/DRAFT_2_ACT_II_THE_HUSH.md` | 13 | The Hush “is the first thing in creation that Eternity did not call and cannot see.” |
| same | 34 and 38 | “the place he cannot see”; “the only place in creation Eternity did not call and cannot see” |
| same | 54 | The Standing: “for one breath he sees her.” |
| `docs/lore/DRAFT_3_THE_LONG_LORE.md` | 66 | “the place he cannot see” |
| `docs/lore/DRAFT_4_THE_DEEP_READING.md` | 60 | “what lies behind the gate is the one place he cannot see”; also “He cannot speak as himself” |

> ✅ Your reading (Dec 30): wherever the locked drafts say Eternity “cannot see”, it means his Regard cannot rest there. He still knows. The Standing in Draft 2 is the moment he turns toward her again. The locked files stay as written; this is how the plan reads them.

### How it plays

1. The Static moves on its own, at random (owner, Jan 1): each time you open the app or enter a region, a seed and the time since your last look decide whether a swell has risen and where, so it is a weather of the world, not a clock on you.
2. Where it drifts, it settles on memories that are already cooling (`entropyFrom()` in `shared/src/celestial.ts`, `nodes.last_tended_at`). It never covers more than about a third of a galaxy or a world.
3. A region under Static goes dim in the game only: visitors there stay at the station, relic glow fades, lore pages blur (the Book already treats fading as a cue to recall, `StoryBook.tsx`).
4. Soumaya reignites it: revisit, link, add a line or recall a Seed Pod in that region (`GardenTendSheet.tsx`, `GardenRecallSheet.tsx`, `api/routes/review.ts`). The beacons that already fly to cold memories (`web/src/graph/satellites.ts`) mark where it sits.
5. A region won back returns brighter than before for a while, with a chance of a rare find. Coming back after a break is the best time to play, never a penalty.
6. Nothing earned is removed: no streak, Journey progress, relic, Book light or memory is ever taken.

### Expeditions

An expedition is Soumaya’s Wisp flying into a world or a region to push Static back and find what it hides. It grows out of her scout trips (`server/src/soumaya/scout.ts`). Static frays her light: each stretch inside it drains her Hold, Flare burns a path through, and if she frays out she drifts home as a faint spark.

| Depth | What’s there | Stat that gets her there |
| --- | --- | --- |
| The edge | Open ground and light Static | Swift |
| The interior | Storms of Static, lost finds, Book lights | Hold |
| The far cells | The deepest part of a region, past where a short trip turns back | Reach |
| Sealed doors | Places the Static has closed; a relic trail or a lore thread behind them | Sense |
| Staying to see | Meetings and happenings while she’s there | Hold |

- **Finds:** rubbings and memories from `knacks.ts`, relic stirrings (`relics/stirrings.ts`), Book entries (`story/story.ts`).
- **Timing:** timestamps like today’s scout, so it runs while you’re away and catches up on return.
- **Fleet Defense becomes the big version:** Draft 2 already names Fleet Defense as the Hush’s front (`server/src/fleetDefense/`); a Static storm over a whole lane is a fleet defense, played the way it is today.

### Each world under Static

| World | What the Static does there | Who reacts |
| --- | --- | --- |
| Your galaxy | Dims cooling memories and their region | Soumaya, the waiting visitors |
| Great Station (governed by the Wardens) | Darkens lanes and berths | Hesk declares Tightened Lanes (an ordinance that already exists); Dorrow Quint’s Ledger raises lamp and fuel prices; Wim logs dark berths |
| Growing Place | Groves pale (Draft 2’s “Fading of the Growing Place”) | The Sower (Maren’s heir, the Growing Place’s gardener, not Eternity) tends the last lit grove, as in Draft 2’s Fading of the Growing Place |
| Deep Past | Strata blur, rubbings can’t be read | The Archivist, Vesh’s penitent, won’t speak of it |
| People | Clusters flicker | Kith draws the Static around her faceless woman; Tamsin of the Open Hand keeps those who stood in it |
| Quiet Archive | Never enters: rest is not forgetting (the Rest Seal relic) | Everyone who is afraid comes here |
| Scale | Can’t hold: real things resist it | The Surveyor measures it from here |
| Eternity | The tear it comes from | When Eternity’s Regard is in the sky (`RegardButton.tsx`, `npcs/eternity.ts`), nearby Static thins |

### How each faction answers it

| Faction | Its answer | In the game |
| --- | --- | --- |
| The Choir | Ysmerel believes it is Eternity’s eye closing, and is frightened; they sing it back | Festival of the Hours (existing ordinance) slows the tide in its world |
| The Open Hand | Tend whoever it touched | Characters who stood in it come back faded for a day; their quests are about bringing them back |
| The Ledger | Sell lanterns and insure against it | Static raises Credits prices on dark lanes (`game/economy.ts`) |
| The Undertow | Listen to it: the only honest part of Eternity | Their visitors carry rumours about it through `NpcTalk.tsx` rumour lines; they know things |
| The Wardens | Hold the lanes | Tightened Lanes; their visitors bring fleet defense quests |

Calend, the Doorkeeper, saw it before the gates were built and only ever says that a door keeps out more than weather. Vesh’s Lullaby quiets it for as long as Vesh is there. Characters’ daily lines already take the day’s mood (`npcs/dailyScript.ts`); the Static’s tide can join that brief.

### Visual design brief

- **What it looks like:** a fine silver-white crackle, like glass cracked into hairlines with old-screen snow moving inside the cracks. It creeps in thin branching veins over stars and ground, never as a cloud.
- **Colour:** cold silver and grey-white, with a faint pale-cyan flicker at the edges. It drains colour from what it covers. When pushed back, warm gold light (the house accent) floods in through the cracks.
- **Never:** smoke, fire, black goo, an army, monsters, faces, teeth or gore. It must never look like the Hush (soft grey mist). No real-world religious symbols.
- **Motion:** a slow crawl, a soft flicker, a faint hum; when reignited it shatters into glittering dust that falls away.
- **House style** (from `docs/lore/CONTINUITY_BIBLE.md`): mythic space-fantasy concept art, painterly cinematic realism, indigo-black space with warm gold and pale cyan accents.

### Kling prompts (written only; nothing generated)

1. **Key art (image):** “Mythic space-fantasy concept art, painterly cinematic realism. A glowing spiral galaxy of small warm memory-stars against indigo-black space. Along one outer arm, fine silver-white hairline cracks spread over the stars like shattered glass, with faint old-television snow flickering inside the cracks; the covered stars are drained to grey. Faint pale-cyan flicker at the crack edges. No smoke, no creatures, no faces. Wide shot, 16:9.”
2. **Reignition (image):** “Painterly cinematic space-fantasy. A sleek small ship with a blank rectangular nameplate hovers beside a dimmed grey planet webbed in silver hairline cracks. A beam of warm gold light from the ship touches the planet and the cracks burst into glittering silver dust, colour flooding back from the point of contact. Indigo-black space, warm gold and pale cyan accents. No text, no faces.”
3. **The Station’s dark lane (image):** “Mythic space-fantasy concept art. A vast orbital harbour with lit berths and approach lanes of cyan guide lights. One lane is going dark: silver-white crackle creeping along the lane like frost made of broken glass, guide lights flickering out one by one. Small figures in long coats hang warm lanterns along the edge of the dark. Painterly, cinematic, indigo-black space, warm gold and pale cyan.”
4. **The creep (video, 5 seconds):** “Slow cinematic push-in on a field of warm glowing memory-stars in indigo space. Fine silver-white hairline cracks creep across the stars like glass breaking in slow motion, faint static flickering inside them, colour draining to grey. Quiet, eerie, no smoke, no creatures. Camera drifts gently forward.”
5. **Pushed back (video, 5 seconds):** “A small wisp of soft blue-white light with a faint violet edge and a short glowing tail streaks low over a pale garden terrace webbed in silver static cracks. It flares bright; a pulse of warm gold light ripples outward, the cracks shatter into glittering dust and fall away, and green-gold colour floods back into the trees. Painterly cinematic space-fantasy, gentle and hopeful. No people, no faces.”

For prompt 5, Soumaya is her Wisp, not a figure: a small blue-white light with a faint violet edge, her ship’s colours in `docs/lore/CONTINUITY_BIBLE.md`, so nothing needs checking against a portrait first. One more prompt for her Wisp:

- **The Wisp leaves the ship (video, 5 seconds):** “Painterly cinematic space-fantasy. A sleek small ship with a blank rectangular nameplate, soft blue-white with a faint violet edge, drifts in indigo-black space. A small wisp of the same blue-white light slips out of its hull, hangs for a heartbeat, then streaks away toward a distant glowing planet, leaving a thin fading trail. Calm and quiet, no people, no faces, no text.”

None of these are made in Kling until you say go, since each one spends credits.

## Lumen and the space between worlds

Lumen is Soumaya’s growth: earned by playing, spent at her ship to level her stats, and dropped where the Static beats her. The space between worlds becomes a place you fly through, safe near home and richer further out, while jump gates stay the fast way.

### Three currencies, one job each

| Currency | Its one job | Earned by | Spent on | Where it lives |
| --- | --- | --- | --- | --- |
| Fuel (exists) | Moving the ship | Capture, links, tending, recall, a slow refill | Jump-gate warps, priced by distance; bringing her scout home early | `server/src/economy.ts`, `warpCost()` in `shared/src/worlds.ts` |
| Credits (exists) | Trade | Gathering ore, salvage and data, hauling home, selling or refining | Goods and the market | `server/src/game/economy.ts`, `shared/src/gameEconomy.ts` |
| Lumen (new) | Soumaya’s growth | Clearing Static, finishing visitor quests, coming back from expeditions, a small spark per memory | Levelling her 5 stats at her ship | A new ledger beside the other two |

- **No conversion either way.** `game/economy.ts` already keeps fuel and Credits on separate ledgers with no exchange (its O-1 wall); Lumen gets the same wall, so nothing can be bought with the wrong currency.
- **No buying Lumen.** It only comes from play, like every unlock in the app today (`docs/UNLOCKABLES.md`: earned, not bought).

### Dropping and reclaiming Lumen

1. Lumen she earns on a trip is **carried** until she docks at her ship or the Great Station, where it is **banked** and safe forever.
2. If the Static frays her Wisp on an expedition (her Hold runs out inside it), she drifts home as a faint spark, the slow way, the way a tired scout already drifts back today (`soumaya/scout.ts`). The Lumen she was carrying stays where she fell as a glowing cache.
3. The cache shows on the world chart and her scout screen. Send her back, or fly there yourself, to pick it up.
4. If she is beaten again before she reaches it, that cache is gone. Time never takes it: it waits however long you’re away, so the rule against punishing a break still holds.
5. Banked Lumen is never at risk.

### The space between worlds

Today the chart places every world on one 1000 by 700 map (`WORLD_COORDS` in `shared/src/worlds.ts`); a warp is priced by distance; and between worlds the ship flies a corridor, fast for a warp and slow and plain for a free drift (`web/src/graph/transitScene.ts`, journey ledger in `server/src/repositories/travel.repo.ts`). The plan turns that corridor into places, like Albion Online’s zones between cities.

| Zone | Where on the chart | Static | What’s there |
| --- | --- | --- | --- |
| Near (safe) | Close to home | Little or none | Small Lumen sparks, common ore |
| Middle | Between the main worlds | Patches and the weekly tide | Salvage and data, faction outposts, more Lumen |
| Far (risky) | Toward Eternity, the Siege and the Road to the Seam | Storms | Rare finds, relic trails, the richest Lumen; dropped caches often end up here |

- **Two ways to travel.** A jump gate warp stays the quick way and costs fuel as today. Flying through is the adventurous way: free like a drift, slower, and it passes through the zones, with stops on the way.
- **Send her or fly with her.** You can send her alone, as the scout does now, or fly the ship yourself in the chase view the transit scene already has, stopping where you want.
- **Credits gathering moves out here.** The gathered goods (ore, salvage, data) get their sources in these zones, so trade runs and expeditions share the same map.
- **Static storms over a lane** are fleet defenses (`server/src/fleetDefense/`).

### The Static between worlds: storms in the deep lanes

Inside a galaxy or a world, leaked Regard has something to cling to: cooled memories. Between worlds there are no memories, so it drifts loose and pools into storms in the far lanes.

- **By zone:** near home, thin veils of Static you can fly through freely; in the middle, patches that move with the weekly tide; far out, storms.
- **The weekly tide moves the storms.** The society’s week seed (`shared/src/society.ts`) decides which far lanes hold storms that week. They move on, never grow because you were away, and a missed storm comes back on a later tide.
- **Jump gates go around them.** A warp (`warpCost()` in `shared/src/worlds.ts`) costs fuel as today and passes every storm safely, but you see nothing on the way.
- **Flying through is how you reach them.** It’s free and slower, and you can send her alone or follow in the chase camera (`web/src/graph/transitScene.ts`). Inside a storm her Wisp’s Hold drains, Flare clears a path, and Sense spots what the storm hides.
- **Beaten in a storm:** she drifts home as a faint spark and drops her carried Lumen where she fell, so most dropped caches end up in storms. If you’d rather not wait, bringing her home at once costs fuel, as it already does for the scout (`soumaya/scout.ts`).
- **A storm over a whole lane** is a fleet defense (`server/src/fleetDefense/`).

### The rare finds

Winning a region back pays a little every time; the rarer finds come from storms and from the leaked Regard itself. Each one is built on something the app already has, none of them expires, and the odds never drop because you were away.

| Find | Where it comes from | What it does | How rare | Built on |
| --- | --- | --- | --- | --- |
| Lumen bloom | Every region won back | Extra Lumen | Every time | The Lumen ledger |
| Rekindled star | Every memory you reignite | The memory glows brighter for a week | Every time | Cooling in `shared/src/celestial.ts` |
| Rubbing | Regions won back, storm edges | A clue to a Book entry you haven’t found; you still find it in its world | Uncommon | Her rubbing find in `server/src/soumaya/knacks.ts` |
| Stillglass | Storm edges in the middle and far lanes | A new gathered good that sells for Credits, never for Lumen | Uncommon | Gathered goods in `shared/src/gameEconomy.ts` |
| Storm chapter | A memory whose region you won back | A new chapter in that memory’s own story | Uncommon | `server/src/lore/engine.ts` |
| Silverwake trail | Flying through storms on several different days | A ship trail for the Hangar | Rare, once | `shared/src/unlockables.ts` |
| Relic trail | The still centre of a far-lane storm | A real relic hunt for a copy that is free to find; a relic you find can fill a Keep | Rare | Chart stirrings in `server/src/relics/stirrings.ts` |
| The Eye of the Storm | The still centre of the strongest storm of the week | A one-time meeting with a canon figure (for example Calend at a door, or Vesh’s Lullaby passing) and a Book light | Very rare | `shared/src/happenings.ts`, `NpcTalk.tsx`, `server/src/story/story.ts` |
| Regard Shard | A region won back, when a leaked piece finds its way back to the true Regard | A keepsake in the Codex, one point on a stat of your choice, and the next time Eternity chooses to look in, his rift opens brighter | Very rare, at most one a week | `web/src/components/codex.ts`, `web/src/graph/eternityHalo.ts` |

- **Relics stay scarce.** A relic trail never makes a new copy. It points at one that already exists and is free, the way stirrings work today; if none is free, a storm gives a Rubbing instead.
- **Lore stays the owner’s.** The Eye of the Storm only uses canon figures and Book entries you’ve approved. A storm can become a new way to find an entry only if you add it as one of that entry’s triggers.
- **Why the Shard matters:** each one that returns is a hint at why Eternity lets the Regard drift. The answer stays unrevealed.

### Options from the call (not chosen yet)

Three ideas from the call that can sit beside the table above. Pick any, all, or none.

| Option | How it works | What it adds | Built on |
| --- | --- | --- | --- |
| Slot a Regard Shard on a memory | Instead of a stat point, you bring the Shard home and place it on one memory. That memory lights back up and opens a hidden lore page | Makes the rarest find about your own memories, not only her stats | `lore/engine.ts` for the memory’s chapter, `StoryBook.tsx` for the page |
| Lost Signals | A visitor’s ship stranded inside a storm. Fly in and bring it out, and that visitor becomes an ally for good: they skip station booking, bring better quests, and add to their faction’s lasting ground | A rescue to fly toward, and a friend who remembers you | Visitors and factions from this plan, `captains/affinity.ts`, meetings that already make characters know you (`NpcTalk.tsx`) |
| Storm-glass | Pieces of hardened Static found in storms, set into her Keeps, that trade one stat for another, for example more Swift but less Hold | More build choices beyond relics | The Keeps in this plan (today filled only by relics, `relics/buffs.ts`) |

Keep in mind: a Lost Signal must never be lost because you were away. A stranded ship waits in its storm until you come for it, and if the tide moves the storm, the ship moves with it. A piece of storm-glass may trade one stat for another, but nothing she already has gets weaker without your choice.

### What changes in code

- `shared/src/worlds.ts`: add zones by distance from home on the existing chart, and points of interest between worlds.
- `server/src/repositories/travel.repo.ts`: let a journey carry waypoints, so a flight can stop in a zone; today a journey goes origin to destination.
- `web/src/graph/transitScene.ts`: turn the corridor into flyable zones with Static, caches and resources.
- `web/src/components/WorldMap.tsx` and `ScoutScreen.tsx`: show zones, Static and dropped caches.
- A new Lumen ledger and her ship’s level-up screen, inside the proposed one Soumaya panel (Ship tab).

## Skills: Thread, Flare and Echo

Stats are what Soumaya is; skills are what she does. Each skill is learned from one real habit in the app, so how you use your second brain becomes her moveset. Skills grow only with practice; Lumen grows her stats, and you can’t buy a skill rank with it.

### The three skills

| Skill | What it does on an expedition | Learned from | Code that counts the habit |
| --- | --- | --- | --- |
| Thread | Ties two dim stars together so both light at once. Soumaya offers a pair of cooling memories that seem related; you confirm, and it becomes a real link | Linking memories yourself: in the galaxy, in the tend sheet’s link mode, or by carrying a memory into a Journey’s grove | `POST /api/candidates/link and POST /api/garden/tend (link mode) in server/src/api/routes/`, `GardenTendSheet.tsx` (link), `GardenGroveSheet.tsx` (place), `EARN_LINK` in `server/src/economy.ts` |
| Flare | A burst that pushes the Static back around her for the rest of the trip | Recall on different days: Seed Pods and reviews | `server/src/api/routes/review.ts`, `GardenRecallSheet.tsx`, `server/src/streak.ts` |
| Echo | Reveals what the Static hides: a hidden Book light, a rubbing, a sealed door, or a memory’s lore chapter | Writing in depth: longer reflective entries, answering a question Soumaya asks, daily logs | `server/src/api/routes/ingest.ts`, `server/src/analysis/inquiry.ts`, `lore/engine.ts`, `story/story.ts` |

- **Real where it should be, game where it can be.** Thread’s link is real and needs your tap, because it changes your memories. Flare only changes the game: to win a region for good you still reignite a memory there. Echo reveals story and lore; it never writes anything.
- **Counted fairly.** Practice counts by distinct days, not raw taps, so nobody can grind a rank by spamming links or pasting a wall of text. Thread counts only links you make, not the ones the app makes for you.

### Levelling

- **Five ranks (I to V)** per skill. Each rank asks for the habit on more days: for example 3, 7, 15, 30 and 60 days of linking for Thread I to V.
- **What a rank adds:** Thread offers pairs further apart; Flare clears a wider area and lasts longer; Echo can open sealed doors from rank III and reveal lore chapters from rank IV.
- **Uses per trip:** each skill has a few charges per expedition, refilled when she docks at her ship. Her Rekindle stat refills them faster.

### How skills meet stats, factions and Lumen

| Skill | Stat it scales with | Faction that strengthens it |
| --- | --- | --- |
| Thread | Reach: she links pairs further apart | The Open Hand (most of all for people memories) |
| Flare | Hold: each burst spends some of her light | The Choir |
| Echo | Sense: she sees more of what’s hidden | The Undertow |

The Ledger and the Wardens stay stat factions (fuel, travel, Credits). Lumen never buys a rank, so habits stay the only way to learn a skill.

### Her stat screen in the Soumaya tab

One screen, in the Ship tab of the proposed one Soumaya panel (`docs/design/soumaya-art/soumaya-panel-plan.md` on the `claude/soumaya-second-brain-v1-m4z4hc` branch), opened from her button:

- **Header:** her portrait, her faction, and any faction that’s fading, with days left.
- **Stance:** her mood stance this fortnight, in plain words.
- **Stats:** the five stats, each with its level, what it does in a short line, and a level-up button that shows the Lumen cost.
- **Lumen:** banked and carried, plus any dropped cache and where it is.
- **Skills:** each skill’s rank, charges, and what earns the next rank in words (“link on 4 more days”).
- **Keeps:** her two relic slots, changed at the Great Station.

It follows the app’s own rules: names and marks with every colour, 44-pixel buttons, and reduced motion honoured.

## The map: in-between regions

The plan needs 8 hand-made in-between regions, connected like Elden Ring’s map. Every world opens onto one or two regions, regions link to their neighbours through named passes, and jump gates still go straight from world to world.

### What exists today

| Piece | In code? | Where |
| --- | --- | --- |
| 16 places on the chart: home, the 7 main worlds (Great Station, Growing Place, Deep Past, People, Quiet Archive, Scale, Eternity) and 8 story worlds (Faded Ward, Road to the Seam, the Village, the Unmade Hour, the Siege, the Yard, the Long Morning, the Folded Letter) | Yes | `WORLD_COORDS` in `packages/shared/src/worlds.ts` |
| Jump gates: any chart world to any other, priced by distance; going home is free | Yes | `warpCost()` in `shared/src/worlds.ts`, `server/src/repositories/travel.repo.ts` |
| Gates that must be earned: People, Eternity (a relic gate plus a 3-leg chain through two other worlds), and the 8 story worlds | Yes | `ETERNITY_CHAIN_LEGS`, `STORY_WORLD_GATES` in `shared/src/worlds.ts` |
| The space between: one generic corridor you fly through | Yes, but not places | `web/src/graph/transitScene.ts`, `gateScene.ts` |
| Landmarks along the lanes (the Lamplighters’ lamps, the Unremembered Fleet’s hulks, Brannoch’s mooring) | Proposed only | `docs/specs/worlds-scale-lanes-2026-10-30.md` |
| In-between regions | No, all 8 are new | This plan |

### The 8 regions

| Region | Zone | Connects | Character |
| --- | --- | --- | --- |
| The Harbor Approaches | Near | Home, Great Station, the Yard, People | The Lamplighters’ lamps along busy lanes; safe; first place she scouts |
| The Terraced Drift | Near | Home, Growing Place, the Village, the Unmade Hour | Loose seed-pods and old garden walls drifting in space |
| The Still Water | Near to middle | Home, Quiet Archive, the Long Morning, the Folded Letter | Calm and dim; Static never settles near the Archive |
| The Old Strata Reach | Middle | Growing Place, the Village, Deep Past | Floating layers of rock; rubbings and old roots |
| The Survey Line | Middle | Great Station, Scale | True black sky, real stars; Static can’t hold near Scale |
| The Seam Approaches | Far | Great Station, Road to the Seam, the Siege | Wreck fields of the Unremembered Fleet; storms |
| The Ward Shallows | Far | People, the Faded Ward, Eternity’s chain | Faded lights adrift; stranded ships |
| The White Edge | Far, deepest | Eternity, Scale’s far side | Where the tear is; the strongest storms, Regard Shards |

- **Passes between regions:** each region touches two or three others through one named landmark (a gate arch, a wreck, a lamp), so the whole map can be crossed without a jump gate.
- **Eternity’s chain fits:** its three legs through two other worlds can now be flown through the Harbor Approaches and the Ward Shallows.
- **Her Wisp and your ship:** her Wisp flies a region slowly on her own (hours, as her scout trips take today); your ship crosses whole regions at cruise speed. Jump gates skip them all.
- **Build order:** the Harbor Approaches first (closest, safest, busiest), then one middle and one far region, then the rest. Each uses the lane spec’s rule of more places, not more size, so first-visit downloads stay small.

### Rings or regions? Tested against the chart

I measured every world’s distance from home on the existing chart (`WORLD_COORDS` in `shared/src/worlds.ts`; the same distances set warp prices). Plain rings around home don’t fit it.

| Ring by distance | Chart distance from home | Worlds |
| --- | --- | --- |
| Inner | under 200 | The Yard only |
| Middle | 200 to 350 | Growing Place, the Village, Deep Past, Great Station, the Long Morning, Road to the Seam, People |
| Outer | 350 to 450 | The Siege, the Unmade Hour, the Folded Letter, Faded Ward, Eternity, Scale, Quiet Archive |

- **One world near home.** The inner ring would hold only the Yard.
- **The calm places land in the deep ring.** Quiet Archive is the farthest world (where the Static never settles) and Scale (where it can’t hold) is as far as Eternity, so a “far means risky” ring would put the calmest places in the stormiest band.
- **Fixing that means redrawing the chart.** Moving worlds changes the map and every warp price, which is a bigger change than this plan needs.
- **The worlds already sit in four directions:** east (the Yard, Station, People, Faded Ward, Eternity, Scale, Road to the Seam), north-west (the Village, Deep Past, the Siege), west (Growing Place, the Unmade Hour, Quiet Archive) and south (the Long Morning, the Folded Letter). The 8 regions follow those directions.

**Recommendation: build the 8 regions above, and use rings only as the risk colour inside them.** Each region is calm at its home end and gets riskier toward its far end, Albion style, so the near, middle and far zones still work. Then add **6 hand-made landmarks** at the passes between regions:

1. **The Lamplighters’ lamps:** Harbor Approaches to the Survey Line (from the lane spec).
2. **The Unremembered Fleet’s wreck:** in the Seam Approaches (from the lane spec).
3. **Brannoch’s mooring:** Harbor Approaches to the Ward Shallows (from the lane spec).
4. **Calend’s arch:** a lone door frame between the Terraced Drift and the Old Strata Reach.
5. **The survey frame:** Scale’s gate shape, set at the far end of the Survey Line (from `docs/worlds/recipe-scale.md`).
6. **The Eye of the Storm:** the one landmark that moves, sitting in whichever far region holds the week’s strongest storm.

That is 8 areas and 6 landmarks, against 120 possible world pairs, and it needs no change to the chart or to warp prices.

### How big the regions are, and what fills them

Each region is 10 to 30 times wider than a world and as big as or bigger than your home galaxy, filled with its own planets, moons, wrecks, outposts, storms, characters and relic sites. It stays fast on a phone because only the part you’re in is loaded.

> ✅ Rule (Dec 30): a region does no processing at all unless you are in it, so it never slows what the app already has.

**What the rule means in practice:**

- **Loaded only while you’re inside.** A region’s scene is built when you enter and torn down when you leave, the way each world’s scene already is (the cleanup in `web/src/components/WorldsSurface.tsx`).
- **Freed on exit:** the animation loop is cancelled; every cell’s meshes, geometry, materials and textures are disposed; shader planets, storm and particle effects, character bodies and sky are disposed; audio stops; every timer and event listener is removed; any loading in progress is cancelled; any background worker is ended (none are planned). The renderer itself is kept for the next scene, as worlds do today.
- **No caches left behind.** Region textures don’t go into session-wide caches, or those caches are emptied on exit. Today two such caches stay for the whole session: painted surfaces (`surfaceCache` in `web/src/graph/worldCraft.ts`) and the galaxy’s label and glow textures (`web/src/graph/nodeObject.ts`).
- **Nothing is simulated in the background.** The tide, storm positions, visitor booking, dropped Lumen and who is where are all worked out from saved times and seeds when you enter, the same way fuel refills, scout trips, travel and character whereabouts already work. The server keeps only small records (a cache’s spot, a booking’s start time) and runs no region loop either.
- **Home pauses while you’re out.** The home galaxy already pauses its animation while a world is on screen (`worlds:surface-visible` in `web/src/graph/Graph3D.tsx`); regions use the same signal.
- **Region timers pause when hidden.** Any region timer runs only while the region is on screen and uses the app’s helper that pauses when the tab is hidden (`web/src/lib/visibleInterval.ts`).

**Already running when you can’t see it today (worth fixing separately):** these use plain timers that keep going in a hidden tab, instead of the pause-when-hidden helper.

| What | How often | File |
| --- | --- | --- |
| Soumaya’s fly-by line on the home galaxy | every 45 seconds | `web/src/App.tsx` |
| Fleet panel status | every 1.5 seconds while the panel is open | `web/src/components/FleetPanel.tsx` |
| Society reload | hourly | `web/src/hooks/useSociety.ts` |
| Eternity’s activity check | every 5 minutes | `web/src/hooks/useEternityAutonomy.ts` |
| Tour session check | every 3 seconds while a tour runs | `web/src/hooks/useTours.ts` |
| Travel countdown | every half second while a departure is arming | `web/src/hooks/useTravel.ts` |
| Fleet defense autoplay | while a defense is active | `web/src/hooks/useFleetDefense.ts` |

On the server (not on your phone), the 5-minute autonomy loop and the 60-second tool tick keep running (`server/src/index.ts`); regions add nothing to either.

**How big things are today (measured in the code):**

| Thing | Size in world units | Where |
| --- | --- | --- |
| Soumaya’s ship | 12 | `docs/specs/worlds-scale-lanes-2026-10-30.md` |
| Great Station | about 880 across (wheel radius 210, orbit at 600) | `web/src/graph/stationLayout.ts` |
| Growing Place | about 1,800 across; her ship skims it in about 12 seconds | `web/src/graph/gardenWalk.ts` (`WALK_SPEED = 150`) |
| Scale’s far planets | 650 to 2,000 across, hung 4,400 to 7,600 out; the camera sees 9,000 | `docs/specs/procedural-planets-eve-scale-2026-10-31.md`, `scaleScene.ts` |
| Home galaxy | about 20,000 across (its monuments sit 8,000 to 10,000 out) | `docs/specs/gamification-layer.md` §7 |
| The flight between worlds | a timed 1,100-unit corridor, not a place | `web/src/graph/transitScene.ts` (`TRANSIT_LENGTH`) |

**The limits a region must stay under on a phone**, the same ceilings every world already has: at most 200 draw calls and 750,000 visible triangles, textures at most 1K (2K for a hero object), a cold load under 5 seconds, and at least 50 frames a second on average (`docs/worlds/recipe-scale.md` §4). Today the first visit to home downloads about 22 MB and each world adds 6 to 20 MB.

**Proposed sizes:**

| Region | Across | Crossing by ship, no stops |
| --- | --- | --- |
| Harbor Approaches, Terraced Drift, Still Water (near) | about 20,000 | about 20 seconds |
| Old Strata Reach, Survey Line (middle) | about 35,000 | about 35 seconds |
| Seam Approaches, Ward Shallows (far) | about 50,000 | about a minute |
| The White Edge (deepest) | about 60,000 | over a minute, longer in storms |

Crossing times assume a new cruise speed of about 1,000 units a second inside regions. Stops at planets, wrecks and storms make a real trip several minutes.

**How it stays fast:**

- **Cells:** each region is cut into cells about 5,000 units across. Only the cell you’re in and its neighbours are fully loaded; each cell fits the world budget on its own.
- **Streaming:** a cell’s models load as you approach it, the way worlds already load lazily (`web/src/graph/worldPrefetch.ts`). Aim for about 10 MB for a region’s first visit, then 1 to 3 MB a cell.
- **Three levels of detail:** far things are points of light or flat painted cards; middle distance uses the shader planets, which need no download and stay sharp at any distance (`web/src/graph/proceduralPlanet.ts`); only the site you approach gets full models.
- **Body shells:** planets keep the existing rule that you can fly close but never reach a blurry surface (`web/src/graph/bodyShell.ts`).
- **Moving the centre:** the scene re-centres on her ship as she flies, so positions stay precise tens of thousands of units out.
- **Static as effects, not meshes:** storms are shader and particle layers, which cost little.

**What fills each region:**

| Region | Planets and moons | Sites | Characters and faction | Finds and danger |
| --- | --- | --- | --- | --- |
| Harbor Approaches | 2 planets, a moon with a beacon | The Lamplighters’ lamps, a customs buoy, a trader’s hulk | Wardens patrols, Ledger traders | Ore, Lumen sparks, thin Static |
| Terraced Drift | A garden moon, 2 small worlds | Old terrace walls adrift, a seed vault | The Sower (Maren’s heir) visiting, Open Hand gardeners | Rubbings, seed finds, light Static |
| Still Water | A frozen planet, a still lake world | An abandoned chapel buoy, Calend’s arch at its edge | The Choir on vigil | Storm chapters, Book lights; Static never settles near the Archive |
| Old Strata Reach | Broken rock planets in layers | A sealed dig, an anchor spire | The Archivist, Undertow dissenters | Rubbings, sealed doors for Echo, relic trails |
| Survey Line | 3 real-looking planets, true star field | The survey frame, the Surveyor’s camp | The Surveyor, Ledger survey crews | Data fields; Static can’t hold here |
| Seam Approaches | A dead gas giant and its moons | The Unremembered Fleet’s wreck field | Hesk’s Wardens holding the line | Salvage, storms, Lost Signals, dropped Lumen |
| Ward Shallows | Dim moons of faded light | Brannoch’s mooring, a field hospital | Tamsin and the Open Hand, faded travellers | Stillglass, Lost Signals, the Eternity chain’s legs |
| The White Edge | Pale planets half lost in white | The tear’s outskirts, the Eye of the Storm (when it’s here) | Almost no one; Vesh’s Lullaby sometimes passes | Regard Shards, the strongest storms |

Relic sites in regions would need new placement points for public relics only. Relic placement has its own design rule, which invents no Eternity placement (`PROJECT_STATE.md`, Oct 29), so those points go through that design.

**How it fits the rest of the plan:**

- **Her Wisp:** on her own she flies at her small, slow pace, taking hours to cross a region, as her scout trips take today. Reach decides how deep into a region one trip can go.
- **Your ship:** you cross regions at cruise speed and stop where you like, following in the chase camera.
- **Jump gates:** still skip every region, with fuel priced as today (`warpCost()`). See “Gate jumps or traversing” below.
- **Fuel:** flying inside a region stays free; only gates cost fuel, as now.
- **The weekly tide:** it picks which far cells hold storms that week.
- **Dropped Lumen:** a cache stays in the exact cell where she fell, and shows on the map until you go back.

## Gate jumps or traversing, and loading between regions

Every trip between two worlds is one of two choices, picked on the Travel screen that already offers warp and drift (`web/src/components/TravelPanel.tsx`).

**Gate jump (the quick way)**

- **When it’s open:** to any world that’s open to you today, as warps work now. Story worlds and Eternity keep their relic gates (`STORY_WORLD_GATES` and `eternityGateOpens()` in `packages/shared/src/worlds.ts`).
- **What it costs:** fuel by distance, as today: distance ÷ 45 rounded up, plus 1, at least 2 (`warpCost()`). Home to the Great Station is 8, and the longest leg is under a tenth of the 200 tank. Going home is free, and the arrival bonus still hands back up to half (`warpArrivalBonus()` in `shared/src/economy.ts`).
- **No cooldown and no extra charge.** A cooldown is a timer, and the Hush rule rules out timers that make you wait.
- **What you give up:** the jump skips every region in between, so no finds, Lumen, storms or meetings on the way. The 12-second warp corridor plays as it does today (`TRANSIT_MS` in `TravelPanel.tsx`, `web/src/graph/transitScene.ts`).
- **Lit landmarks become gate stops.** The first time you traverse past a region’s landmark (a lamp, a wreck, an arch), it lights, and from then on you can jump straight to it for the same fuel by distance. Like Elden Ring’s sites of grace, exploring a region once saves the long flight after.

**Traverse (the exploring way)**

- **Free,** like a drift today, and it still earns the drift arrival bonus (`EARN_JOURNEY_DRIFT = 3`).
- **As long as you like:** you fly your ship through the regions at cruise speed, stop at any site, and send her Wisp out to scout there. No clock runs on it.
- **Stop any time:** close the app mid-region and your ship stays parked where you left it, saved as one position. Nothing runs while you’re gone (the no-processing rule), and you pick up from that spot.
- **What it gives:** the region’s finds, Lumen sparks, storms on the week’s tide, visitors, dropped caches, and lit landmarks for later jumps.

**Loading between regions and worlds**

- **Cells near you load ahead.** Inside a region, the cells next to yours load in the background while you fly, so crossing into a new cell has no pause. Cells you’ve left behind are disposed, with the same cleanup `WorldsSurface.tsx` already runs.
- **Region borders use a short passage.** Crossing into the next region goes through its landmark: about 3 seconds in the warp-corridor style, with the region’s name on screen (“Crossing into the Harbor Approaches”), while the old region is torn down and the new one loads. If the new region isn’t ready, the passage keeps flying until it is, so the screen never freezes.
- **Entering a world from a region** uses the world’s arrival gate, the same arrival the transit scene plays today, and the region is torn down as you arrive.
- **Reduced motion** gets the same passage without streaks, as the transit scene already does.
- **Only what you’re in runs.** At any moment one region or one world is loaded and animating, per the no-processing rule above.

## Scout reports that don’t repeat

Her reports feel generic because they’re built from a few fixed sentence templates and she scouts whole worlds, never a particular place. Chat is then told to state only those facts, so the same few lines come back trip after trip.

### Why they repeat (from the code)

- **Sightings:** every line is “\<name> was \<what they’re doing>.” (`witness()` in `server/src/soumaya/scout.ts`), and each character’s doing comes from a set routine, so the same character in the same world gives the same line.
- **Reasons:** a trip has one of three stock reasons, such as “It has been a while since she looked in on X” (`purposes()` in `scout.ts`).
- **Memory finds:** the reason is one of four fixed lines picked by mood, such as “Things have been heavy. This was a good one.” (`WHY` in `server/src/soumaya/knacks.ts`).
- **The report itself:** chat gets these lines with “State only these facts” (`scoutSnapshotLines()` in `scout.ts`). The model only picks among allowed finds and writes nothing you see.
- **No place:** she scouts a whole world, so there’s nothing local to describe.

### The fix

1. **Scout a place, not a world.** Her destination becomes a landmark in a world or a region. Each landmark already has its own authored passage (`shared/src/placeLore.ts`, `web/src/graph/worldPlaces.ts`), and that opens her report.
2. **One headline, then at most two lines.** The headline is the best thing that happened: a find from the rare-finds table, a meeting (`shared/src/happenings.ts`), a storm, or a dropped cache found.
3. **Say what her build did.** For example, “Hold let her stay for the evening meeting”, “Sense caught a rubbing in the wall”, or “Echo opened a sealed door”.
4. **Tie it to your themes, privately.** The week’s currents (`shared/src/society.ts`) choose where she goes and the tone of the words, such as somewhere quiet in a heavy week. Your memory text never appears in a report unless it’s the memory she brought back.
5. **Real reasons for memory finds.** Use the specific link, as the Book link already does (“both mention ...” in `knacks.ts`): the Journey it belongs to, the person in it, or how long since you last looked.
6. **Variety rules:**
   - No opening line repeats within 14 days.
   - The same character doing the same thing is never reported twice in a row.
   - Wording comes from pools per world and time of day, each used up before any line repeats.
   - An empty trip still names its place (“The Lower Rim was empty; the lamps were lit”).
   - The story’s daily flavour (`server/src/story/flavor.ts`) colours the wording.
7. **Optional: let the model write it.** The model writes the report from the recorded facts, and a check rejects any name, place or find that isn’t in the record. The template version stays as the fallback, so it still works offline.

### Why two reports can say the same thing

The code stops the same find from repeating only within its own kind, so one memory can come back through a different door with different wording.

- **One memory, three doors.** A memory she brings back from the Deep Past rests 30 days only as a “memory” find. The Growing Place can bring the same memory back days later as a “plot” going cold, and the Quiet Archive can pair it with a story as a “note” (`readStrata()`, `tendPlots()` and `bookLink()` in `server/src/soumaya/knacks.ts`). Each says it differently, but it’s the same memory.
- **Story pairings repeat their subject.** The note find is blocked only for the exact same story-and-memory pair, so the same memory can return paired with a new story, often on the same shared word.
- **The oldest always comes first.** Memories are picked oldest-untended first, so the same few return every 30 days until you act on them.
- **Chat repeats old finds as new.** Every time chat is asked, it gets the last three trips and up to four finds, all labelled “You brought back” (`scoutSnapshotLines()` in `scout.ts`), with no mark for what you’ve already been told.
- **Same routine, same sentence.** A character’s sighting repeats while their routine does (`witness()` in `scout.ts`).

### Rules that stop near-duplicates

1. **One record of what’s been told.** Every report saves what it was about: the memory ids, story entries, characters, find kind, theme and opening line.
2. **A memory rests everywhere at once.** Once any find uses a memory, it rests 30 days for every kind of find. If it’s been brought back twice and you didn’t act on it, it rests 90 days.
3. **Change the angle every time.** Two reports in a row must differ in at least two of: the find kind, the theme, the place and the character.
4. **No more oldest-first loop.** She picks among the few eligible memories with a daily seed, so the order changes.
5. **Told is told.** Once a find is in a report, chat treats it as already told and stops presenting it as new.
6. **A closeness check before showing.** The draft report is compared with the last 10. The same memory or story entry rejects it outright; word overlap above about half rejects it too, using the word-overlap function the app already has (`tokenJaccard()` in `server/src/agent/userModel.ts`). She then tries her next candidate.
7. **Nothing new beats a repeat.** If every candidate is too close, the report says it was a quiet trip and gives only the place’s own passage.

## Top 3 to build first

1. **Visitors who wait, and bring quests.** A visitor arrives because of what your recent memories are about, belongs to a faction, docks at the memory that drew it, and stays until you meet it. Meeting it offers one quest built from that memory. This turns every memory dump into the reason something happens. It hooks into the home visitors (`packages/web/src/graph/visitors.ts`), the memory currents and factions (`packages/shared/src/society.ts`), the cast (`packages/shared/src/npcs.ts`) and the talk sheet (`packages/web/src/components/NpcTalk.tsx`).
2. **Quests that move faction ground and the lore.** Today faction standing is a reading recomputed each day from your memories. Add a lasting ledger: finishing a visitor’s quest shifts that faction’s ground for good, writes a Chronicle line, and at thresholds opens a lore entry or proposes a world change. This gives years of slow, visible consequence. It hooks into `packages/server/src/society/society.ts`, the Chronicle (`ChronicleFeed.tsx`), the Book (`server/src/story/story.ts`) and the world-change rail (`server/src/worlds/mutation.ts`).
3. **A galaxy that ages and opens new regions.** As memories pile up, the home galaxy grows outer rings and new regions that bring new visitor kinds, factions’ outposts and relic trails. Pilot rank (`packages/web/src/components/rank.ts`) already counts memories; this makes that count open space instead of only changing a title. It hooks into `rank.ts`, the unlock catalog (`packages/shared/src/unlockables.ts`) and the travel gates (`packages/shared/src/worlds.ts`).

The home-galaxy question is settled by your hybrid design, set out under “Station booking and Soumaya’s faction”: every visitor waits at the station first, and visitors from Soumaya’s own faction get in fastest.

## What the app does today

The app is a memory galaxy wrapped in a large, mostly separate game layer: about a dozen systems, each with its own panel and often its own currency.

### Already in the repo?

| Feature | In the repo? | Where |
| --- | --- | --- |
| Factions | Yes. Five factions (The Choir, The Open Hand, The Ledger, The Undertow, The Wardens). Their standing rises and falls each day with seven “currents” read from your recent memories (reverence, giving, ambition, appetite, friction, weight, peace), and each has daily callings. | `packages/shared/src/society.ts`, `packages/server/src/society/society.ts`, `packages/web/src/components/SocietyPanel.tsx`, cast members’ faction in `packages/shared/src/npcs.ts` |
| Lore system | Yes, two of them. Each memory grows its own versioned story, and there is an authored canon with a Book of found lights, voiced narration and side roads. | `packages/server/src/lore/engine.ts`, `packages/shared/src/storyCanon.ts`, `packages/server/src/story/`, `packages/web/src/components/StoryBook.tsx`, `docs/lore/` (drafts 1 to 9, `LORE_CANON.md`) |
| Invite-only access to your galaxy | No code. It is named in the design as a future feature, and the code says nothing is a back door for it. Shared public worlds with other travelers are designed but I found no code for them either. | `docs/specs/npc-hive-society-2026-10-30.md` (item 6), `packages/shared/src/npcs.ts` line 48, `packages/server/src/npcs/loop.ts` line 92, `docs/specs/verbatim-recall-and-shared-worlds-design-note-2026-10-23.md` |
| NPC visitors | Yes, two kinds. Ambient craft drift into your home galaxy, go to a memory by its emotional tone, loiter and then leave. Named characters (8 captains and a wider cast) live and travel in the worlds, and you can talk to them with authored choices. | `packages/web/src/graph/visitors.ts`, `packages/server/src/captains/`, `packages/server/src/npcs/`, `packages/web/src/components/NpcTalk.tsx`, `CaptainsPanel.tsx` |
| Quest or task generation | Partly. Up to 3 daily tending quests (log, warm a cooling memory, revisit an unlinked one), side roads characters give you, relic hunt invitations with time windows, fleet missions, and a “What next?” guide. The Commission Board only routes to existing screens; its offers and rewards were deferred. No quest is generated from what your memories are about. | `packages/web/src/components/quests.ts`, `DailyQuests.tsx`, `packages/server/src/story/roads.ts`, `packages/server/src/relics/stirrings.ts`, `packages/server/src/missions/loop.ts`, `packages/server/src/guide.ts`, `CommissionBoardPanel.tsx` |

### The systems

| System | What it does | Main files |
| --- | --- | --- |
| Galaxy and capture | Write a thought; it is split into typed memories, linked by similarity and shown as stars. Chat answers from your memories. | `packages/server/src/ingestion/`, `packages/web/src/graph/Graph3D.tsx`, `ChatDock.tsx` |
| Fuel and cooling | Fuel is earned by capture, links, finishing actions and recall, and powers Soumaya’s extra work. Untended memories cool and warm again when tended. | `packages/server/src/economy.ts`, `GardenTendSheet.tsx` |
| Streak | Days in a row, counted in your own time zone, with banked “nebula shields” that forgive a missed day. | `packages/server/src/streak.ts`, `StreakEmber.tsx` |
| Rank, badges, cosmetics | 8 pilot ranks by memory count, about 20 badges, ship hulls, trails, music and monuments earned through use. | `rank.ts`, `achievements.ts`, `packages/shared/src/unlockables.ts`, `HangarPanel.tsx` |
| Arrival screens | “While you were away” report and the Observatory home with quests. | `packages/server/src/analysis/awayDigest.ts`, `Observatory.tsx` |
| Growing Place | Each Journey is a grove you walk; tending grows its tree. Seed Pods are spaced-repetition recall played as a garden game. | `GardenGroveSheet.tsx`, `GardenRecallSheet.tsx`, `packages/server/src/analysis/garden.ts` |
| Worlds and travel | Great Station, Scale, Deep Past, Growing Place, People, Quiet Archive and Eternity behind a relic gate. | `packages/shared/src/worlds.ts`, `WorldsSurface.tsx`, `TravelPanel.tsx` |
| Relics | 15 relics found through timed “stirrings”; held relics give buffs; some can be exchanged. | `packages/server/src/relics/`, `CodexPanel.tsx` |
| Soumaya’s scout | While you are away she flies to a world you’ve visited and brings back a find. | `packages/server/src/soumaya/scout.ts`, `knacks.ts`, `ScoutScreen.tsx` |
| Fleet, defense, credits | Missions, defending a release, and a gather-haul-sell Credits economy. | `missions/`, `fleetDefense/`, `packages/server/src/game/economy.ts` |
| Characters and society | Captains with their own plans and market, world events, the Chronicle feed. | `captains/`, `npcs/`, `worlds/worldEvents.ts`, `ChronicleFeed.tsx` |

The design rule across all of it is kindness: nothing can be lost or failed, and most of the story avoids counts and scores.

## What brings people back, and the gaps

The hooks that work today are the “while you were away” report, Soumaya’s scout trips, Seed Pod recall, the streak with shields, and relic stirrings that close after a window. The gaps below are why it still feels like a memory box with a game beside it.

1. **The rewards still point at dumping.** Rank and the big unlocks count memories; the first daily quest is “log a memory”; the streak advances on capture, recall and a few chat paths (`streak.ts` callers in `api/routes/ingest.ts`, `review.ts`, `analysis/inquiry.ts`).
2. **Your memories feed the society, but you never feel it.** The faction currents already read your recent memories, yet the result is a panel you have to open. Nothing arrives, asks or changes because of what you wrote.
3. **Visitors leave.** Home visitors loiter and fly off whether or not you saw them (`visitors.ts`), so they carry no meaning and no reason to open the app.
4. **No lasting consequence.** Faction standing is recomputed each day, so nothing you do builds over months. The authored lore (drafts 1 to 9) is finite; a player who finds it all has no new story.
5. **Islands, not a loop.** Fuel, Credits, relics, Book lights, badges and Hangar items each sit in their own panel. Doing one rarely moves another, and the “What next?” guide offers one step per lane with no payoff that ties them.
6. **Nothing reaches you outside the app.** I found reminders and bill alerts in the push and Telegram code, but no notice for game moments such as a scout’s return or a visitor waiting.
7. **Too much surface.** The repo’s own `HONEST_ASSESSMENT.md` says complexity is the main risk. New loops should live inside existing screens, not add tabs.

## Ideas that fit the galaxy

Every idea keeps the kindness rule (nothing lost, nothing failed) and makes a memory the cause of something in the world.

### The core loop

1. You write memories, in any style, diary included.
2. The server reads their currents (it already does, in `society.ts`; only small numbers leave the server).
3. A visitor from the faction that current favours arrives and docks at the memory that drew it.
4. It waits, glowing, until you meet it. It never leaves unseen.
5. Meeting it offers one quest drawn from that memory.
6. Finishing the quest shifts that faction’s ground, adds a Chronicle line, earns fuel, and can light a Book entry.
7. Over months the galaxy ages and opens regions, which bring new visitor kinds and new quests.

### The ideas

| Idea | What it is | What it hooks into |
| --- | --- | --- |
| Waiting visitors | Arrive from your memories’ currents, belong to a faction, stay until met. A small cap (say 3 waiting) so it never piles up. | `graph/visitors.ts`, `shared/society.ts` (`scoreCurrentsDetailed`), `shared/npcs.ts` cast, `NpcTalk.tsx` |
| Visitor quests | Quest kinds already have routes: recall a pod, tend a cold memory, link two memories, take a Journey step, visit a world, answer a question about this memory. | `quests.ts`, `api/routes/review.ts`, `GardenTendSheet.tsx`, `journeys`, `TravelPanel.tsx`, `story/roads.ts` |
| Lasting faction ground | A new ledger of quest outcomes beside the daily reading. Ground shifts from what you choose to do, never from judging what you wrote. | `society/society.ts`, a new append-only table like `world_change_log` |
| Faction lore chapters | At ground thresholds, a faction opens a lore entry, a road, or proposes a landmark through the change rail. | `story/story.ts`, `story/roads.ts`, `worlds/mutation.ts`, `docs/lore/` |
| Procedural lore for the long run | The per-memory lore engine writes chapters as visitors pass through, so story keeps coming after the authored canon runs out. | `lore/engine.ts` (`evolveLore`), `ObjectLoreCard.tsx` |
| Aging galaxy and new regions | Memory count opens outer rings and regions; each region adds a visitor kind, a faction outpost or a relic trail. | `rank.ts`, `shared/unlockables.ts`, `shared/worlds.ts` |
| “Soumaya asks” | One question a day drawn from your graph (a person not mentioned lately, a stalled Journey, this day last year). Answering is easier than dumping, and suits diary users. | `NoticingCard.tsx`, `analysis/inquiry.ts`, `LifeSeasonsBand.tsx` |
| Scout returns on a clock | Show when she’ll be back and send one notice when she lands with her find. | `soumaya/scout.ts`, `knacks.ts`, `push/service.ts`, `ScoutScreen.tsx` |
| Events you can plan for | World meetings are worked out from the clock, so the app can show tonight’s meetings ahead of time. | `shared/happenings.ts`, `worlds/worldEvents.ts`, `ChronicleFeed.tsx` |
| Retarget streak and rank | Count any act of tending (a quest, a recall, a visit), not only capture, so the game stops asking for more dumps. | `streak.ts` callers, `rank.ts`, `achievements.ts` |
| Partner invite (later) | An invite-only shared constellation for two brains. Needs its own privacy design first. | `auth/spaces.ts`; design only today |

## Build order

Each step is design first, then build, per `docs/AI_ENGINEERING_WORKFLOW.md`, with Gemini implementing under Claude’s direction.

1. **Decide where visitors wait:** settled as the hybrid: station booking for everyone, Soumaya’s faction first. Build Soumaya’s faction (choice, 14-day stay, switch rule, log) and the booked-guest rule change first.
2. **Waiting visitors, slice 1:** visitors chosen from the strongest current, docked at the memory that drew it, waiting until met, at most 3. Meeting one opens `NpcTalk` with one quest from kinds that already have routes.
3. **Faction ground ledger:** a lasting, append-only record of finished quests per faction, shown in the Society panel and Chronicle.
4. **Retarget streak and rank** so quests and recall count as much as capture.
5. **Faction chapters and regions:** thresholds that open lore, roads and outer regions.
6. **Notices:** one push for a waiting visitor or a returned scout, inside the existing daily notice cap.

### Open questions

- Should a faction visitor ever bring a quest from a heavy memory (grief, worry), or only from lighter currents? The scout already holds back in hard stretches (`knacks.ts`).
- How long can a visitor wait before it should gently say goodbye in words, if ever?
- Exact booking times and the switch margin (about 1 hour own faction, 6 to 24 hours others, 0.10 lead for 7 days) need tuning once you play it.
