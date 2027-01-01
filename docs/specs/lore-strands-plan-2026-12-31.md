# The Strands: the lines between memories, given their lore (SPEC, rev 2, 2026-12-31)

**Status:** the owner ruled all six questions on 2026-12-31 (full text:
`docs/specs/tending-strands-rulings-2026-12-31.md`, King). This rev 2 folds every ruling in, adds the owed
**asset list with four specs per piece** (the production rule), renames one collision, and adds the guardrails
from the deep pitfall audit (`docs/specs/deep-pitfall-audit-register.md`). Rev 1 (the plan with its questions)
is in this file's git history.

**What is LOCKED (owner):** the lines are Strands of the Mirror (Q1); the Hush is seen on resting strands (Q2);
the eight names, their description lines and weaves, and the first-of-each-weave moments (Q3); Absence is
replaced by *surface → list → fly the line* (Q4); Tier C may use King stills and/or Kling clips, either
generator, quality decides (Q5); everybody can speak (Q6).
**Ruled later the same day:** who speaks at each first strand (§4.4). **Still OPEN:** the rename in §4.3 (B5);
the length and interaction numbers in §5 (Claude's proposal, owner may change any).

---

## 1. The idea (LOCKED Q1)

**The lines between your memories are Strands of the Mirror.** When Vesh cut the Unnamed out, the Mirror tore.
Since then, whatever a witness *remembers together* is held together. Each strand is a stitch that keeps two kept
things from slipping through the hole. A memory alone sits nearer the hole; a memory held by strands stays bright. Nothing is ever taken: the Hush never takes anything of yours (Draft 2's hard rule, *nothing dies, things rest*).

- **Making a link** is a stitch.
- **Walking a link** (flying the line, or tending both memories) **re-weaves it**: it brightens. This is the
  retrieval principle (`docs/NEURO_ALIGNMENT.md`) told as lore.
- **An unwalked strand rests.** It greys, and the Hush's pale mist lies on it (LOCKED Q2). It never breaks and
  is never deleted (*nothing dies, things rest*). One walk brings it back.
- **Never explained in the UI.** It is found the Elden Ring way: in a strand's description, a line in a scene,
  an NPC's aside, a page of the Book. Late binding: a line works cold and gets richer once you know more.

## 2. The eight strands (LOCKED Q3: names, lines and weaves kept as written)

| Edge type (code) | Strand | Lore root | Weave (shape first, colour second) | Description |
|---|---|---|---|---|
| `builds_on` | **a Line** | Lines of keeping | braided, a slow flow toward the heir | "Teacher to student to heir. What is built on is never alone." |
| `caused_by` | **a Provenance** | provenance chains | beaded, one bead per hop | "Every bead a hand it passed through. Count them; one is always missing." |
| `is_analogous_to` | **an Echo** | echo (*four beats*) | a soft pulse that beats four times | "Two things that share a shape. Sethane measured them and stopped." |
| `contradicts` | **an Account** | one event, many tellers | two-strand twist, two tones | "Both are true. The Ledger keeps one; the Choir hummed the other." |
| `resolves` | **a Latch** | Calend, the Doorkeeper | a strand with one closed knot | "A door shut gently. Calend says some doors are kindest closed." |
| `complicates` | **an Untied Knot** | Sethane's cord, last knot untied | a strand with one loose loop | "She tied every knot but the last. She says it is not finished." |
| `relates_to` | **a Thread** | the Loom's spiral | plain, fine | "Plain thread. Most of the Mirror is held by plain thread." |
| `documentation` | **an Ink Line** | the Ledger, Dorrow's book | dotted, like a written line | "Written down. The Ledger does not forget; it only fails to read." |

Code home: `packages/shared/src/strands.ts` (built with this rev; see §8). The two structural edge types
(`summarizes`: constellation hub → member; `supports`: memory → goal/identity anchor) are not among the eight and
read as **a Thread** until the owner names them (OPEN, small). A brand-new edge type fails the test until it is
given a strand or listed as structural.

**Look rule against King's Knots** (`docs/lore/scenes/knots-script.md`): the Knots are *silver-white crackle with
old-screen snow*, the Static. A strand's knot or loop (Latch, Untied Knot) is **soft, warm and fibrous, never
crackle, never silver snow**, so a player never mistakes their own strand for a Static boss. Likewise, the Hush
on strands is **pale grey mist** (Continuity Bible §4), never Static crackle.

## 3. Walked and resting (derived, never stored)

- A strand's **rest** comes from its two memories' "days since tended", using the same `entropyFrom` curve the
  stars already use (`shared/celestial.ts`). It takes the *more rested* end, with hub resistance from the
  *less connected* end. **Resting** starts at rest ≥ 0.7. Pure function: `strandRest()` in `shared/strands.ts`.
- **Walking** = flying the line (§4.3 B7, and any strand the player chooses to fly), or tending both ends. Both
  already stamp "tended" on each memory, so nothing new is stored.
- Wording is **neutral**: "resting", "quiet", never "cold", "dying" or "neglected". No quest or achievement may
  ever require zero resting strands (pitfall PURP-11).

## 4. The moments

### 4.1 Tier A: small, frequent, in-engine (no generated asset beyond the weave + mist)
- **A1 A strand draws itself:** a new link threads across the sky from one body to the other.
- **A2 Re-weaving:** walking a resting strand lifts the mist off it and it brightens down its length.
- **A3 Resonance:** touch a memory and its strands tremble once outward (Draft 6 rule 4: never an arrow).

### 4.2 Tier B: milestones, in-engine cinematics
- **B4 The First Stitch:** your very first strand.
- **B5 A Circle of Keeping:** strands close a loop (A→B→C→A); the loop glows as one ring.
- **B6 The first of each weave:** eight small discoveries, the item-pickup feeling.
- **B7 A latent strand surfaces:** see §4.3; this is LOCKED Q4's centre.

### 4.3 Q4 (LOCKED): surface → list → fly the line (replaces the old "Absence")
The silent "Absence" idea is dead. It contradicted her core purpose: she was built to find exactly these
unlinked pairs. Now:
1. In her tending she finds a **latent pair** (her latent job, **hunting wide**; the maybes surface too).
2. The pair **surfaces** (B7): a faint, unfinished strand rises out of the dark between the two bodies.
3. It lands on **a designed list in her Soumaya tab**: new memories she has placed, plus dumped-but-unconnected
   ones. Each entry **shows her reason** for the pair.
4. The player chooses it, auto-flies to the first memory, and **flies the line**. The flight is the walking.
   The walking forms the strand.
5. On arrival her **insight/research is delivered**: the chat pulses (her signal), she tells you in conversation.
6. Rejected or ignored maybes **rest** and are never deleted or pushed. A new memory that strengthens a pair can
   wake it again.
7. **Heavy pairs never surface as a card.** The hold and nudge rules govern them. Her "reason" for a heavy pair
   is never stated straight.

The rename **B5 "Knot of Keeping" → "Circle of Keeping"** is Claude's (it collided with King's Knots). It is not
one of the eight locked names, so it is safe, but it is the owner's to confirm.

### 4.4 Tier C: rare, earned cutscenes (LOCKED Q5: King stills and/or Kling clips)
- **C8 The Mirror holds:** the torn Mirror with your galaxy reflected in it, the tear a hair narrower.
  The Unnamed is never shown.
- **C9 The Hush on the strands:** the first time many strands rest at once, the mist is *seen* lying on the web.
  It is a reveal, never a penalty; nothing is lost.

**Who speaks when (RULED, owner via King, 2026-12-31; full text in the rulings spec):** at the first forming of
each kind (B6): **Latch → Calend; Untied Knot → Sethane; Echo → Sethane; Provenance → Ossian; Account → the
Ledger's keeper voice; Line, Thread, Ink Line → nobody** (the plain strands form in silence). The cast and narration
are already wired (`npcDialogue.ts`, `story/narration.ts`, per-role ElevenLabs voices). The lines themselves are
written in the narration pass, not here. Other moments (B4, B5, B7, C8, C9) stay on-screen text until ruled.

## 5. Asset list and the four specs per piece (production rule, owner 2026-12-31)

Each piece has: **(1) clean asset** (generated clean first, the Regard way), **(2) animation layer** over it,
**(3) length**, **(4) interaction** (it plays like a game, not a movie). Who does it: clean assets are King's;
the animation layer is Claude's build lane (division settled when the build starts, per the owner).
**Reduced motion** (all pieces): motion becomes a fade or a steady glow; nothing travels or pulses.

### 5.1 Generated assets (King)

| Piece | (1) Clean asset | (2) Animation layer | (3) Length | (4) Interaction |
|---|---|---|---|---|
| **W1–W8, the eight weaves** | One design sheet per weave: the strand straight on black, side view + close detail, a **tileable segment** so it can repeat along any length. Soft, fibrous, warm; never Static crackle. | Claude turns each into a tube texture/profile on `linkTube`: **draw-on** (A1), **brighten-on-walk** (A2), **tremble-on-touch** (A3), and the weave's own idle motion (the Echo's four beats, the Line's slow flow; the others still). | Idle is looped (Echo: one 4-beat cycle ≈ 2.4 s, then 3 s rest). Draw-on 0.9–1.6 s (scales with distance). Brighten 1.2 s. Tremble 0.6 s. | Tap a strand → its **strand card** (name + description). Hold a strand → it hums (A3) and both ends light. A strand is drawn with its weave only when it is lit or near (the calm-lines budget); far strands stay the plain calm line. |
| **H1, the Hush mist on strands** | One clean reference sheet: pale grey mist lying along a single thin strand, soft advance, no smoke or fire, no crackle. | Mist sprites laid along resting strands, drifting slowly; a **lift** when re-woven. | Drift loops every ≈ 8 s. Lift 1.2 s (rides A2). | The mist **parts around her ship** as you fly the line through it. Tapping a resting strand's card offers "Fly the line". |
| **C8, The Mirror holds** | 2–4 clean stills: the torn Mirror, your galaxy reflected, the tear a hair narrower. No Unnamed, no player ship in pre-made art. | One clip from the still (Kling or King's tool, per-clip OK + cost + balance first), with **edit handles** head and tail, ending still visibly closing. | **≈ 14 s** cut (not a flat 5 s): ≈ 2 s head handle, 10 s motion, 2 s tail. | **Earned**, played when it triggers (§6). **Hold to slow** it. It **match-cuts into the live galaxy**: the last frame dissolves into your real sky with your real ship (the "your own ship" promise is kept in-engine). Saved to the Book for replay. |
| **C9, The Hush on the strands** | 1–2 clean stills: pale mist lying on a web of strands, the threads still whole beneath. | One clip, edit handles, ending with the mist still settling (a process that continues). | **≈ 12 s** (2 s + 8 s + 2 s). | Earned (§6). It ends on the live galaxy with the camera on your most-rested strand and **"Fly the line" offered**. That is the answer to the mist, and it is optional. Book-saved. |

### 5.2 In-engine moments (no generated asset; camera, light, the weaves and the mist)

| Moment | (2) Animation | (3) Length | (4) Interaction |
|---|---|---|---|
| **A1 draw-on** | the strand threads from source to target | 0.9–1.6 s | Plays when both bodies are in view; otherwise it waits until they are (at most 3 queued, the rest appear plain). Tap mid-draw → strand card. |
| **A2 re-weave** | mist lifts and the strand brightens end to end | 1.2 s | It happens *as you fly it*: the brightening follows her ship down the line. |
| **A3 resonance** | strands tremble outward from the touched memory, nearest first | 0.6 s | The touch itself. Hold → the tremble repeats along the longest strand. |
| **B4 First Stitch** | camera eases back to frame both bodies; the strand draws, stopping just short | 6–8 s, skippable | **Hold to tie** (≈ 1.5 s): the player finishes the last stretch themselves. Earned once per brain. |
| **B5 Circle of Keeping** | camera frames the loop; the ring glows once round | 4–5 s, skippable | **Trace the circle** (swipe/drag around it) to light it; it lights by itself after 5 s if you don't. |
| **B6 first of each weave** ×8 | close-up on the strand in its weave; its card unfolds like an item pickup | 3–4 s each | **Drag to turn** the strand close-up, then **tap to keep**: it goes to the Book's Strands page. |
| **B7 a latent strand surfaces** | a faint, unfinished strand rises from the dark between two far bodies | 4–6 s | It lands on her list. **Fly the line:** auto-flight to memory A, then along the line to B (8–20 s by distance). The player can **steer a little, boost or stop**. The strand forms at arrival, then the insight comes through the chat signal. |

## 6. Triggers (all per brain; "seen" lives on the server)

- **A1–A3:** on the event, every time (cheap). A1 skips a strand created more than 60 s before it came into view.
- **B4:** the brain's first ever strand.
- **B5:** the first time a new strand closes a loop of 3–6 memories.
- **B6:** the first strand of each kind.
- **B7:** each surfaced pair (her tending decides; hunt wide, but never more than a calm few at once).
- **C8:** at least 30 memories, and 60% of them held by at least one awake strand.
- **C9:** at least 20 strands, and 12 or more resting at once, the first time.
- Every B/C moment is earned **once**. The "seen" record is `space_progress.earned` under `strand.*` ids
  (`strand.first-stitch`, `strand.first.<kind>`, `strand.circle`, `strand.mirror-holds`, `strand.hush-seen`).
  This is the CONT-9 per-brain server record: union merge, the first timestamp wins, cached in localStorage.
  **No new table, no backup version.**

## 7. Guardrails (rules + pitfall-audit lessons)

1. **A strand never breaks.** Pitfall DATA-1 and DATA-3: the automatic idea merge and duplicate-people merge
   hard-delete edges. Fixed on `fix/pitfall-a1-data-loss` (PR pending the owner's tap). **The strands promise
   depends on that landing**; until it does, an auto-merge can silently break strands. Any future edge-removing
   path must fold edges onto the survivor instead.
2. **Neutral words** (PURP-11): resting, quiet. No guilt copy, no "warm them" quest.
3. **Per-brain, server-backed "seen"** (CONT-8, CONT-9): never a global localStorage key.
4. **Space-scoped strand queries:** every edge read adds `edges.space_id = ?` (the Codex lane's guideFacts finding).
5. **Performance** (PERF-4, PERF-6): no new App-level state or pollers; no per-frame allocation in the weave or
   mist code; weaves only on lit/near strands; cutscenes pause the galaxy tick. Measure on a 1,000-body brain,
   before and after.
6. **Accessibility:** weaves differ by shape; reduced motion is honoured in every piece.
7. **Offline first:** all strand text is authored content in `shared`; no LLM needed.
8. **Hold rule:** strand text is generic per kind and **never quotes a memory**. Heavy pairs never surface.
9. **Canon firewall:** strands voice the lore; they add no events and change no locked fact. No line names the
   Unnamed or places anything above Eternity.
10. **The player's ship:** pre-made art never shows it; in-engine moments always render the current ship.

## 8. Build order and status

| # | Step | Status / blocked on |
|---|---|---|
| 1 | Lore lock: §2 names/lines | **DONE** (owner, Q3) |
| 2 | Strand content module `shared/src/strands.ts` + consistency test (every edge type has a strand; locked names and lines exact; ids; banned phrases; `strandRest`; earned ids) | **BUILT with this rev** |
| 3 | Weaves on lit/near strands (W1–W8) | **BUILT** (PR #239, `claude/strand-weaves`): one shared shader (`web/src/graph/strandWeave.ts`) after King's picks. Woven: the **selected** memory's strands (7–12 px on screen), or with nothing selected the Calm **full** lines near where you look (5–8 px); never at the whole-galaxy view. Latch knot and Untied loop sit ~⅔ along (a line's last stretch is inside the body, measured). Idle: the Line flows toward the heir, the Echo beats four times then rests. Help → "Strands of the Mirror" explains each pattern once the brain has found it (`strandsFound`) |
| 4 | Strand card (tap a line → name + description) | **BUILT** on `claude/strand-card`: tap a drawn line, or the strand chip beside each link in a memory's Connected list; glyph stand-ins until W1–W8 |
| 5 | Resting + mist (H1) | **BUILT** (PR #239): on woven strands, the Hush gathers from rest 0.55 and is full by 0.85 (resting = 0.7): pale grey, the weave still readable; **its banks are King's H1 art** (`public/strands/hush-mist.webp`: the sheet's main view, cropped above the detail panels, greyscale, made seamless) drifting along the strand (~8 s), and per owner (2026-12-31: "the mist needs to be hovering, fogging around the lines themselves") a **fog layer** hangs around each resting woven strand, a soft shell of the same art reaching ~30 px out on screen, behind the weave so every pattern and pulse stays crisp; walking the strand lifts it over 1.2 s, all in the shader. Reduced motion: still mist, instant lift. Plain (unwoven) lines carry no mist (the line budget). The mist parting around her ship belongs to A2, not built |
| 6 | A1–A3 | **A2 BUILT** (`claude/strand-fly-the-line`, spec `strands-fly-the-line-2027-01-01.md`): the Hush parts around her ship wherever she passes; a resting strand's card offers **Fly the line**, she flies down the strand itself, the mist stays lifted and the strand brightens behind her, and on arrival both memories are tended so the lift clears the rest. Only the player's ask tends. **A1 BUILT** (`claude/strand-draw-on`, spec `strands-draw-on-2027-01-01.md`): a new strand threads itself from its first memory in 0.9–1.6 s by length, woven, a bright tip leading, once both memories are in view (≤ 3 wait, the rest plain; gives up after 60 s; reduced motion: plain). **A3 BUILT** (`claude/strand-resonance`, spec `strands-resonance-2027-01-01.md`): tap a memory and its woven strands shiver once outward from it, shortest first, settled within 0.6 s (never a travelling bump; reduced motion: none). Hold-to-repeat later |
| 7 | B4–B6 | after 4; who-speaks interview |
| 8 | B7 + the Soumaya-tab list + fly-the-line | the owner's **tending improvement** (interview series; research doctrine). Needs its own spec. |
| 9 | C8, C9 | King stills → clip (owner OK + credits per clip) |

## 9. Coordination

- `Graph3D.tsx` link rules: calm lines (merged) and **traces of her** (`claude/traces-of-her-build`, a stroke on a
  star). Steps 3–6 rebase on traces of her and leave its stroke alone.
- The Book's Strands page touches the Book redesign lane (`claude/cool-johnson-zde5se`). Coordinate on the board
  before building it.
- B7 / the list / delivery sit inside the owner's tending-improvement work (King's interview series feeds it).
- No table, so no backup version claimed.

## 10. Claims (from the rulings, scene scripts and pitfall register, 2026-12-31)

Claimed by this lane (Claude, upbeat-knuth), and posted on the crew board:
- **The Strands build:** the content module (done), the strand card, the animation layer over King's clean weave
  and mist assets (the owner's read: Claude layers animation), the resting/mist derivation and look, and the
  in-engine moments A1–A3, B4–B6, plus B7's surfacing and fly-the-line flight.
- **The "your own ship" rule in strand scenes:** every in-engine strand moment renders the player's current ship,
  and C8/C9 match-cut into the live galaxy (ship-canon ruling: "BUILD LANE (Claude)").
- **The ElevenLabs NPC-voice fault:** the rulings give it to the owner to settle with Claude. Claimed for
  diagnosis; nothing is changed without the owner.
- **C8/C9 clips, if Claude generates them:** Kling only through Claude's lane, with the owner's per-clip OK and the
  cost and balance stated first.

Not claimed (other lanes): King's clean assets (W1–W8, H1, C8/C9 stills), King's interview series, the pitfall
Part A batches and the DATA-1/DATA-3 fix PR, the Book redesign, traces of her. The tending-improvement build (the
research doctrine, the Soumaya-tab list's contents) waits for its own spec after the interviews and is not claimed yet.
