# HUD story audit (2026-12-31)

**Why.** The owner's rule (2026-12-31): *"every thing in game needs to contribute to the story. all functions and stuff in
the hud all."* This audit lists every surface on the home HUD and asks one question of each: what is it in the story? It
**changes nothing**. Every proposal below waits for the owner's word (Rule #1: no code before the design is approved).

**Lore context the owner added for this audit:** *the alien visitors are hostile, and they don't care about booking or
check-in.* §3 covers them; they are the biggest break found.

**Sources.**

| What | Where |
|---|---|
| The surfaces themselves | `NavRail.tsx`, `ActionRail.tsx`, `ToolsMenu.tsx`, `RightDock.tsx` (tabs), `Observatory.tsx`, `GalaxyHud.tsx`, `NotificationsBar.tsx` and `App.tsx` on `main` (ab9fd115) |
| The story they are measured against | `docs/lore/LORE_CANON.md`, `docs/lore/CONTINUITY_BIBLE.md` and `docs/GAMIFICATION_PLAN_DUET_2026-12-30.md` (the Regard, the Static, Station booking, Kindred, Lumen) |
| King's work | the tie-in register (`docs/lore/scenes/tie-in-register.md`) and the deep pitfall register (`docs/specs/deep-pitfall-audit-register.md`), which already names several of the same naming drifts (DESK-15/16/17/18, PURP-1) |

## 1. The story the HUD sits inside (one paragraph)

You are a **witness**. The galaxy is your remembered life, and **Eternity** keeps it and mirrors it back. **Soumaya** is your
companion and her ship, the seventh hull, with a blank nameplate. Every star is a memory you kept. A memory you stop returning
to cools, and the **Static**, Regard that leaked out with no one behind it, drifts toward cooled places. Looking at a memory
again pushes the Static back. People from the worlds **book in at the Station** at the galaxy's edge, wait for clearance, then
fly to the memory that drew them. **Fuel** moves the ship, **Lumen** grows her, and **Credits** trade. The five factions
(Choir, Open Hand, Ledger, Undertow, Wardens) are answers to the ache left by the Rending.

## 2. How each surface is judged

| Mark | Meaning |
|---|---|
| **Serves** | Already does a story job and speaks the story's words. Leave it. |
| **Reword** | Does a story job but speaks app or engineering words. Change the words, not the feature. |
| **Recast** | Has no story job yet. Give it one, or move it out of the HUD. |
| **Break** | Contradicts the locked lore or the owner's rulings. Fix first. |
| **Tool** | A plain control (camera, search, settings, accessibility). It stays plainly named, so nobody is ever lost; the story lives in what it opens, never in a riddle on the button. |

The working principle for every Reword (owner to confirm, Q5): **story name, plain gloss.** For example, "📜 Set it down in
the Quiet (a letter to your future self)". The button says what it is in the story, and a few plain words say what it does.

## 3. The alien craft: the biggest break

**What ships today.** Small 👽 craft drift into the galaxy (`graph/visitors.ts`). A memory's mood picks one of three kinds:
- a **"Luminous Traveler"** that *"loiters a while to bask"* by warm memories;
- a neutral **"Drifter"**, *"a passer-by"*;
- a **"Void Wanderer"** drawn to heavy memories.

Where they are named and how they read:

| Where | What it says or does | Mark |
|---|---|---|
| HUD chip (`GalaxyHud.tsx`) | "👽 Luminous Traveler — loitering near “X” · +1" | **Break** |
| Identity card (`sceneIdentity.ts`) | "Loitering near …", *"Drawn to warm, bright memories. It loiters a while to bask"* | **Break** |
| Lore card (`objectLore.ts`) | *"A visitor drawn to your most interesting memories … It loiters near …"* | **Break** |
| Browse tab rows and Help | a 👽 **visit count** per memory, *"a passive signal of which parts of your mind attract attention"* | **Break**: a hostile craft's interest is shown as a compliment |
| Focus fan | a "Visitor" target that flies you to one | **Reword** |
| Defender lore (`fleet.ts`, `subAgents.ts`, Legend) | *"intercept hostile drifters that stray too close"*; beacons make one *"flash hostile and bolt"* | **Serves**, and it already contradicts the three rows above |

**So the app tells two stories about the same craft:** basking guests in the chip, the cards and Browse, and hostiles in the
fleet's lore. Your ruling settles it: they are hostile.

**There is a second collision, in the word "visitor".** The step 3 plan uses "visitor" for **people** who book in at the
Station, wait, bring quests, and can become Kindred. If the aliens keep the word "visitor", the HUD will soon call friends and
hostiles by the same name.

**My reading of "they don't care about booking or check-in"** (Q1 confirms it): the aliens **never book in** at the Station.
They slip past it unannounced. They sign nothing and keep nothing: no Book entry, no booking record, no place in check-ins.
Booking and check-in belong to the people of the worlds.

**Proposal A (Break → fix first).**
1. **Name them for what they are.** In the UI the word "visitor" goes to the people who book in. The aliens get their own name
   (Q2): the code and the Legend already say **"drifters"**; "intruders" and "the unbooked" are the other options.
2. **One reading, hostile.**
   - The "Luminous Traveler" and "basks" copy goes.
   - The three kinds stay as kinds of threat, not moods: a scout that watches, a prowler that circles, a heavy raider.
   - Nothing about them reads as warmth, welcome or a compliment to your memory.
3. **The HUD chip becomes a warning.** For example: "👽 An unbooked craft is circling “X”". When the Defender is on it, the
   chip says "· the Defender is on it". The chip keeps its tap, which flies you to the craft.
4. **Browse's 👽 visit count goes.** Showing which memories hostiles circle is not a reward. If a count stays at all, it is
   "times circled", visible only in that memory's details.
5. **They stay outside every gentle system:** no Book entries, no booking, no check-in, no Kindred, no quests, no talk sheet.
6. **Consequence, for now, stays visual.** They circle and the Defender breaks them off, as today. Whether they ever *do*
   anything (drain warmth? pull a star toward the Static?) is new design (Q3), so not in this pass.

I invent no canon for them here. What they are, where they come from, and whether they are tied to the Static or the Rending is
the owner's to say. Until then the copy says only what is seen: unbooked, hostile, circling.

## 4. Every surface

### Top of the screen

| Surface | Today | Story job | Mark | Proposal |
|---|---|---|---|---|
| Title | "{name} · Second Brain" | whose galaxy this is | Reword (low) | Keep the brain's name. "Second Brain" is the product name; story-wise, "{name}'s galaxy" or keep as is (owner's taste). |
| Scout beacon chip | "◆ Aboard with you" | where her scout is | **Serves** | Leave. |
| "✦ The Regard" | turns you to face Eternity's rift | the Regard | **Serves** | Leave. |
| Status line | "300 memories · heuristic mode" | how much you have kept | Reword + Recast | "300 stars kept". "Heuristic mode" is an engineering word; move it to Settings → Diagnostics. |
| Streak ember | "🔥 1 · 🛡×2 · AT RISK TODAY" | that you keep coming back | **Break** (PURP-1, and the plan's "never shaming") | Count best and total days, never "at risk". In the story it is her **hearth kept warm by your returns**, an ember that dims at worst and never goes out. Shields stay. |
| Account chip | "{name} ⏏" | — | Tool | Leave. |

### The fuel gauge, Lumen and the notices

| Surface | Today | Story job | Mark | Proposal |
|---|---|---|---|---|
| Fuel tube | "14 of 200 · 2/job" | moving the ship | **Serves** / Reword | "2/job" is an AI-job price; drop it from the gauge (Settings can show it). |
| "✦ 9 Lumen" | her growth | Lumen | **Serves** | Leave. |
| Low-fuel banner | "Low fuel (14/200). Soumaya will pause background maintenance soon." | her tanks | Reword | "Her tanks are low. She'll rest her deep work until you bring fuel. · Ways to earn". "Background maintenance" is an engineering word. |
| Offline banner | "Offline mode — … add one in Diagnostics for smarter answers." | — | Recast | Not a story moment and not every visit's business. Show it once, then only in Settings → Diagnostics. |
| Lag prompt | "Soumaya noticed some lag — switch to Performance Mode?" | — | Tool | Keep it plain. Her voice is fine here. |
| Notices bubble | "Notices" with a count | messages reaching you | Reword (low) | It now carries Eternity's letters, the Quiet's returns and her notes. Rename it with the Inbox (below) so the two are one name. |

### Left rail

| Surface | Story job | Mark | Proposal |
|---|---|---|---|
| Focus (camera fan: ship, Station, Fleet, Beacon, Visitor, figurines) | fly the camera to a story object | Tool | Leave the button. Inside the fan, "Visitor" becomes the aliens' new name (Proposal A). |
| Views | lenses on the galaxy | Tool | Leave. |
| Search | find a memory | Tool | Leave. |
| Music | sound | Tool | Leave (DESK-11's teachability is a separate issue). |
| Recenter | camera | Tool | Leave. |
| Panels | the dock | Tool | Leave. DESK-23 asks to explain the name; a one-line subtitle "your records" would also give it a story job. |

### Right rail

| Surface | Story job | Mark | Proposal |
|---|---|---|---|
| Tools | the toolbox | Tool | Leave. |
| Settings | — | Tool | Leave. |
| Her face (Chat · her current activity) | talk to Soumaya, her ship, scout and hangar | **Serves** | Leave. |
| 🔭 Briefing | the Observatory: where you look out over your galaxy on arrival | Reword | The same screen is called "Briefing" on the button, "Observatory" in code, Help and the Guide, and "arrival briefing" inside (DESK-15). Pick one name (Q4). The story favours **Observatory**: it is a place, and it matches the 🔭. |
| Zoom ± | camera | Tool | Leave. |
| Add | keep a memory, so a new star | Reword (low) | Button stays "Add". Panel title: "Keep a memory · it becomes a star and links itself". |

### Tools menu

| Item | Story job | Mark | Proposal |
|---|---|---|---|
| What next? | Soumaya's guide in her voice | **Serves** | Leave. DESK-13 says it is buried; a placement question, not a story one. |
| Lenses | saved views | Tool | Leave. |
| Connections | the links between stars | Reword (low) | Gloss: "the threads between your stars". King's **Strands** plan may claim this word; don't rename until it lands. |
| Recall | the core loop: looking back makes memory | Reword | The story job exists but isn't said. Recall is how you **push the Static back** from a cooling star. Gloss: "Recall · warm a cooling star". |
| Timeline | your life in order | Tool / Reword (low) | Leave. (A link to the Deep Past, her buried history, is a later idea, not a rename.) |
| Legend | what the shapes mean | Tool | Leave. Add the aliens' new name and hostile reading to it (Proposal A). |
| World map · Travel | the worlds and the gates | **Serves** | Leave. The two-door redundancy is already logged in the persistent-HUD spec. |
| Society | the factions as a mirror | **Serves** | Leave. |
| The Book | the Sixteenth's Book | **Serves** | Leave. |
| Flashback | a random old memory surfaces | Reword | Gloss: "a memory surfaces". It is the same act as Recall; consider folding it into Recall (Q6). |
| Calm mode | quiet the sky | Tool | Leave (DESK-24 covers its 8% fade). |
| Help | the manual | Tool | Leave. One name for it (DESK-16). |

### Panels (the dock's tabs)

| Tab | Story job | Mark | Proposal |
|---|---|---|---|
| Details | the star you selected | Tool | Leave. |
| Browse | read every memory | Tool / **Break** | Leave the tab. Remove the 👽 visit count (Proposal A). |
| Mind | thoughts in working memory | Reword (low) | Fine as is. |
| Your Words | what you have said, verbatim | **Serves** | Leave. |
| Agenda (renders "Actions") | to-dos | Reword | One name (DESK-18). No story name needed; it is a plain list. |
| Insights (renders "Digest") | what she noticed | Reword | One name (DESK-18). "What she noticed" gives it her voice. |
| Inbox | letters reaching you: Eternity, the Quiet, her notes, your week | Reword | It already carries story letters. Name it **"Letters"** to match how Eternity and the Archivist speak; one name for the rail bubble too. |
| Progress (Codex + Awards) | the Codex, which lives in the Quiet (tie-in register) | Reword | Codex: say it is kept in the Quiet. Awards: app-like; leave until the endgame's Marks land, then fold in. |
| Journeys | the life chapters (Vision 2.0) | **Serves** | Leave. |
| Money | your finances | Tool | Leave plainly named (DESK-17 asks for one of Money / Finance / Wealth). Real money is not given a story mask. |

### The Observatory's cards

| Card | Mark | Note |
|---|---|---|
| Where you are, While you were away, Her question, Her discovery, Your journeys, Jump back in | **Serves** | Already in her voice or the world's. |
| Today's tending, Worth a moment, Your constellations | **Serves** | They are the garden and the sky. |
| The evening feeling, Your week, The Quiet's return, Traces of her | **Serves** | Built this month in story words. |
| Today's agenda, Safe to spend | Tool | Plain on purpose: real tasks and real money. |
| She sees a pattern coming | Reword (low) | "She sees a pattern coming · expected …" is fine; drop the bare date math from the title line. |
| Add a memory | Reword (low) | "Keep a memory · it becomes a star". |

## 5. What I recommend, in order

1. **Proposal A, the aliens.** One hostile reading, a name of their own, no visit count, kept out of booking, check-in and the
   Book. It is the only real contradiction in the lore, and the step 3 visitors would collide with it.
2. **The streak ember stops shaming** (PURP-1 is already in King's register). It becomes her hearth, with no "at risk".
3. **Engineering words leave the HUD:** "heuristic mode", "2/job", "background maintenance", and the offline banner after its
   first showing.
4. **One name each** for the Observatory/Briefing, Inbox/Notices (→ Letters), Agenda/Actions and Insights/Digest. These
   overlap King's DESK-15/18; whoever builds it should take the items on the crew board so the two fixes don't collide.
5. **Story glosses** on Recall ("warm a cooling star"), Add ("it becomes a star") and Flashback.

Everything marked **Tool** stays plainly named.

## 6. Questions for the owner

**Answered 2026-12-31:**
- **Q1:** yes, they skip booking.
- **Q2:** call them **drifters**.
- **Who builds what:** the owner's rule is that light tasks in systems already built can be delegated to King, and new
  systems always stay with Claude. So Proposal A went to King as an exact handoff, `docs/specs/king-drifters-hostile-2026-12-31.md`.

- **Q3 (what drifters do):** "Drifts are also attracted to the static". They are drawn to the Static, which gathers on
  cooled memories. This is added to King's handoff as item 10. Anything beyond the pull stays the owner's canon.
- **Q4:** **Observatory** is the one name. Added to King's handoff as item 11.

Still open: Q5 and Q6.


1. **"Booking/check-in":** is my reading right? Do the aliens never book in at the Station, and stay out of check-ins and the
   Book?
2. **Their name in the UI:** "drifters" (already used in code and the Legend), "intruders", "the unbooked", or yours?
3. **What they do:** for now they only circle and get driven off. Do you want them to *do* harm one day? That would be its own spec.
4. **Observatory or Briefing** as the one name for the arrival screen?
5. **Story name, plain gloss** for every reworded control (§2)?
6. **Flashback:** keep it, or fold it into Recall?
