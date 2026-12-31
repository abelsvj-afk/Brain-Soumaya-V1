# The Strands — giving the lines between memories a lore (PLAN, 2026-12-31)

**Status: PLAN ONLY. Nothing here is canon or approved.** Lore lines are PROPOSED until the owner locks
them in `docs/lore/LORE_CANON.md`. No code until the owner approves this plan and a build spec follows
(per `docs/AI_ENGINEERING_WORKFLOW.md`, Rule #1).

Owner's ask (2026-12-31): make the links between memories carry a lore tie that is "cool and intense,
like Elden Ring" — the owner's own lore — and then do the same for the smaller things already built,
with cutscenes. **Lines first**; the rest is sketched in §7 so the direction is visible.

---

## 1. What already exists (why this is not new lore so much as surfacing it)

- **Draft 5 (locked):** *five ways things connect* — possession, habit, provenance, echo, absence.
  "The relationships are never stated — only evidenced. The player infers; the game never labels."
- **Draft 6 (locked), the Loom:** the story is a spider's web; the **spiral cross-threads are the
  five ways things connect**; *resonance* — touch one strand and its neighbours tremble, never an arrow.
- **Draft 7 (locked):** the seven **Lines of keeping** (teacher → student → heir); *nothing dies,
  things rest*.
- **Draft 9 (proposed):** every body in the skies is *something a witness refused to forget*.
- **LOCKED #5:** the player is the sixteenth witness; the worlds are built from the player's own
  remembered life; Eternity keeps what is remembered and shows it back.
- **Draft 1 (locked):** Vesh, reaching into the Keeper's mirror to cut one person out, **tore the
  first hole in what Eternity can see**. The Hush (pale grey mist, a soft advance) is forgetting.
- **Code:** memory edges carry one of 8 relationship types (`shared/schema.ts`:
  resolves, complicates, is_analogous_to, builds_on, relates_to, contradicts, caused_by, documentation).
  Lines render through `graph/calmLines.ts`, `graph/linkTube.ts`, `Graph3D.tsx` link rules.
- **Neuro north star:** memory is made by *retrieval*, not storage.

The galaxy's lines and the story's web are already the same shape. The plan is to say so — quietly.

## 2. The core idea (PROPOSED for the owner)

**The lines between your memories are Strands of the Mirror.**

When Vesh cut the Unnamed out, the Mirror tore. Since then, whatever a witness *remembers together*
is held together: each strand is a stitch that keeps two kept things from slipping through the hole.
A memory alone can be lost to the Hush. A memory held by strands is hard to take.

- **Making a link = stitching.** The Mirror holds a little tighter.
- **Walking a link** (recalling one memory and then the other, following the line, asking Soumaya
  about both) **re-weaves it** — it brightens. This is the retrieval principle, told as lore.
- **An unwalked strand rests** — it greys, and a little pale mist lies on it. It never breaks and is
  never deleted (*nothing dies, things rest*). Walking it once brings it back.
- **Never stated in the UI.** No tutorial says "links are strands of the Mirror." It is found the
  Elden Ring way: in a strand's description text, a line Soumaya says once, an NPC's aside, a page of
  the Book. Late binding: a line works cold and gets richer once you know more.

## 3. Each kind of line is a different kind of strand (look + lore)

Every kind gets its own **weave** (shape/pattern, not colour alone — accessibility rule), its own
one-line "item description" (Elden Ring style: short, oblique, in-world), and a Draft 5/7 root.

| Edge type (code) | Strand name (proposed) | Lore root | Weave (how it reads at a glance) | Sample description (draft) |
|---|---|---|---|---|
| `builds_on` | **a Line** | Lines of keeping | braided, a slow flow toward the heir | "Teacher to student to heir. What is built on is never alone." |
| `caused_by` | **a Provenance** | provenance chains | beaded, one bead per hop | "Every bead a hand it passed through. Count them; one is always missing." |
| `is_analogous_to` | **an Echo** | echo (*four beats*) | a soft pulse that beats four times | "Two things that share a shape. Sethane measured them and stopped." |
| `contradicts` | **an Account** | one event, many tellers | two-strand twist, two tones | "Both are true. The Ledger keeps one; the Choir hummed the other." |
| `resolves` | **a Latch** | Calend, the Doorkeeper | a strand with one closed knot | "A door shut gently. Calend says some doors are kindest closed." |
| `complicates` | **an Untied Knot** | Sethane's cord, last knot untied | a strand with one loose loop | "She tied every knot but the last. She says it is not finished." |
| `relates_to` | **a Thread** | the Loom's spiral | plain, fine | "Plain thread. Most of the Mirror is held by plain thread." |
| `documentation` | **an Ink Line** | the Ledger, Dorrow's book | dotted, like a written line | "Written down. The Ledger does not forget; it only fails to read." |
| *(no edge)* | **an Absence** | absence | not drawn — see §4.5 | — |

Names and lines are first drafts for the owner to rename, strike or lock. None names the Unnamed,
none places anything above Eternity (banned-phrase rules from Draft 5 §10).

## 4. Moments and cutscenes (the "intense" part)

Three tiers so it never becomes noise. **Tier A is in-engine** (camera + light + one spoken line; cheap,
works offline). **Tier C may use pre-rendered art** (King stills, Kling clips — owner asked before every
clip, with cost and balance, per the 2026-12-30 ruling).

### Tier A — small, frequent (seconds, skippable, once per event)
1. **A strand draws itself.** When a new link forms (ingest or auto-link), the line threads across the
   sky from one body to the other instead of popping in.
2. **Re-weaving.** Walking a resting strand: the mist lifts off it and it brightens down its length.
3. **Resonance.** Touch a memory and its strands tremble once outward (Draft 6 rule 4 — never an arrow).

### Tier B — milestones (a short in-engine cinematic, Soumaya speaks once)
4. **The First Stitch** — your very first link. Camera pulls back; the two bodies; one line from Soumaya.
5. **A Knot of Keeping** — strands close a loop (A→B→C→A). The loop glows as one ring for a moment.
6. **The first of each weave** — the first Echo, first Account, first Latch… each with its own line
   (eight small discoveries, the "item pickup" feeling).
7. **A latent strand surfaces** — when the synthesis digest finds a hidden connection, the strand rises
   out of the dark between two far-apart bodies. This is the signature feature given a moment.

### Tier C — rare, earned (real cutscene; art/clip allowed)
8. **The Mirror holds** — a large share of your memories are held by walked strands. A cutscene of the
   torn Mirror with your galaxy reflected in it, the tear a hair narrower. (Never shows the Unnamed.)
9. **The Hush on the strands** — the first time many strands rest at once, the mist is *seen* lying
   on the web, and Soumaya says the line that gives the threat a face. Gentle, never guilt.

### 4.5 Absence (the Elden Ring touch)
Two heavy memories that clearly belong together but are never linked. The game never says so. At most,
Soumaya once: *"These two have never been in the same place."* Drafted but **owner to decide** whether
it ships at all — it borders on telling.

## 5. Rules this plan keeps

- **Never label, never instruct.** Lore is found, not shown in a tooltip tutorial.
- **Not colour alone:** each weave differs in shape/pattern; colours are a second signal.
- **Reduced motion:** strands still draw, but without travel — they fade in; pulses become a steady glow.
- **Performance:** weaves only render on lit/near strands (the calm-lines budget stays); distant strands
  stay the plain calm line. Cutscenes freeze the sim and cost nothing at rest.
- **Offline first:** all text is authored content in `shared`; no LLM needed. Narration audio optional.
- **Nothing derived is stored** (lore-storage rule). Strand kind comes from the edge type; "walked /
  resting" is derived from existing recall data where possible. Only "this milestone was already seen"
  needs storing — and the existing `story_*` progress tables may already cover it (to check in the spec).
- **Nothing dies, things rest.** A strand never breaks, never disappears for being unwalked.
- **Canon firewall:** strands *voice* the lore; they add no events and change no locked fact.

## 6. Build order (once approved — each step its own spec + gate)

1. **Lore lock** — owner reviews §2–§4 names/lines; Claude writes them into `LORE_CANON.md` as a draft
   for locking. *(No code.)*
2. **Strand content module** in `shared` — kinds, names, descriptions, milestone lines; a consistency
   test (unique ids, banned phrases, every edge type has a strand).
3. **Weaves** — per-kind line look for lit/near strands (web only, inside the calm-lines budget);
   measured on a 1,000-body brain before and after (per "verify before you build").
4. **Strand card** — tap a line → its name + description (the "item description").
5. **Walked / resting** — the derivation, the mist on resting strands, re-weave on walk.
6. **Tier A moments**, then **Tier B**, then **Tier C** (Tier C art only with the owner's yes on cost).

## 7. After the lines: the "small things" (direction only, not planned yet)

The same treatment for features that feel like plumbing today — each gets one quiet lore tie and,
where earned, a moment. To be inventoried and planned after the lines land. Examples of the shape:
Fuel and the streak ember (Nuaré's hearth — an ember carried between hearths), the Observatory
(Sethane's measuring), the scout (the wisp leaving the ship, clip-03 already exists), the delete ritual
(Vesh's mercy — *keeping safe is not erasure*), the weekly recap (the Hours Clock), Lumen (already tied
to the Hold). Each one would get the same table as §3: name, root, look, line, moment.

## 8. Coordination

- `Graph3D.tsx` link rules belong to the calm-lines work (merged) and **traces of her**
  (`claude/traces-of-her-build`, adds a stroke on a star). The weave build must rebase on traces of her
  and leave its stroke alone.
- No database table is proposed, so no backup version is claimed. If the milestone record needs one,
  it is claimed on the crew board first.

## 9. Questions for the owner

1. **The core idea** — are the lines *Strands of the Mirror* (§2)? Or a different root (the Loom
   alone, the Lines of keeping, something new)?
2. **The Hush on resting strands** — yes, gently? Or keep the Hush out of the galaxy entirely?
3. **Names and lines in §3** — keep, rename, or rewrite any.
4. **Absence (§4.5)** — ship it, or leave it unsaid?
5. **Cutscene budget** — in-engine for Tiers A–B; may Tier C use King stills and/or Kling clips?
6. **Who speaks** in the moments — Soumaya only, or sometimes a canon figure (Calend at the first Latch,
   Sethane at the first Untied Knot)?
