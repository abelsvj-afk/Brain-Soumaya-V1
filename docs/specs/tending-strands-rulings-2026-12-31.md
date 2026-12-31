# Tending & Strands — Owner Rulings (2026-12-31)

Source: King's interview sessions with the owner, 2026-12-31 (voice
call + chat). Status: OWNER-RULED and binding. This is the spec
behind the Strands plan (docs/specs/lore-strands-plan-2026-12-31.md)
and behind the improvement of her tending systems (synthesis/latent
job, contradiction scan, dream-cycle beliefs, insights, captain's
log, presentation/voice). Build lanes: read this before touching
any of those systems. Where this doc and an older plan disagree,
this doc wins. Maintained by King; the working register lives in
worlds-vision/scenes/tie-in-register.md.

---

# TIE-IN REGISTER — scenes × worlds × relics (owner order 2026-12-31)

Owner's rule: NOTHING floats free. Every scene/still/clip must tie to
(1) the WORLD it happens in — that world's actual layout and features,
(2) the RELICS that belong there — drawn from their real in-game GLB
models, never invented, (3) her ship — the feathered canon hull only.
"Everything needs to tie in."

## The relics — all 15 exist as real GLBs (packages/web/public/relics/)

Registry: packages/shared/src/relics.ts; placement: graph/relicAssets.ts.
| Relic | World | Model |
|---|---|---|
| The Harbor Nail | Great Station (wheel rim) | harbor-nail-slim.glb |
| The Mooring Ring | Great Station (off the harbor) | mooring-ring-slim.glb |
| The Dawn Leaf | Growing Place (crown terrace, roots' edge) | dawn-leaf-slim.glb |
| The Witness Seed | Growing Place (by the witness tree) | witness-seed-slim.glb |
| The First Light Shard | Deep Past (basin) | first-light-shard-slim.glb |
| The Basin Stone | Deep Past (basin) | basin-stone-slim.glb |
| The Lantern of Keeping | Deep Past (stratum 8 alcove) | lantern-of-keeping-slim.glb |
| The Witness Without a Name | Deep Past (basin centre, in the First Light) | witness-without-a-name-slim.glb |
| The Hearth Ember | People (the field's heart) | hearth-ember-slim.glb |
| The Thread of Many | People (the field's edge) | thread-of-many-slim.glb |
| The Star Hanger | Scale | star-hanger-slim.glb |
| The Sunward Compass | Scale | sunward-compass-slim.glb |
| The Unnumbered Fragment | Scale | unnumbered-fragment-slim.glb |
| The Stillness Seal | Quiet / Archive | stillness-seal-slim.glb |
| The Unopened Fold | Quiet / Archive | unopened-fold-slim.glb |

## The worlds and what each is FOR

- GREAT STATION — the hub: docking, the Hold shop, Lumen spent here,
  her mooring. Scenes here match the real Station (50 ship-lengths).
- GROWING PLACE — the garden: tending, slow growth, the witness tree.
- DEEP PAST — her buried history: nine strata, the basin, First Light.
  Private. Scenes here are the oldest memories.
- PEOPLE — the field of lives: hearths, the people she watches.
- SCALE — the weighing place: stars hung, courses set, fragments
  counted. (Exact gameplay use: confirm with owner — interview item.)
- QUIET / ARCHIVE — the records: what is kept, sealed, unopened;
  the Codex's home.
- HOME — where the player and she begin; the First Morning sky.

## Production rules (binding from 2026-12-31)

1. Every scene script entry names its WORLD and the relics present.
2. A relic on screen is generated FROM A RENDER OF ITS GLB — renders
   to be made for all 15 into lore-art/reference/relics/ (Blender,
   three angles each) and passed as image references, same as the
   ship anchor. No render yet = the relic does not appear yet.
3. World backdrops use the world's real features (Station wheel,
   basin + strata, witness tree, hearth field) — no generic space
   where a world is named.
4. Audit connection: the ship-frame audit (fm-09 drift) extends to
   relics — any already-made art showing a relic gets checked
   against its GLB render once renders exist.

## RETRO-AUDIT (owner order 2026-12-31, extends the rule backwards)

Any art ALREADY MADE that shows a relic or a named world gets the
same treatment: checked against the relic's GLB render / the world's
real features, and REGENERATED FROM THE REFERENCE if it drifts.
Nothing already-made is grandfathered. Leave nothing out.
Order of work: (1) render all 15 relic GLBs (3 angles each) into
lore-art/reference/relics/; (2) audit list over First Morning,
Static, Unison, Endings 01-06 + the repo lore paintings; (3) redo
list presented to the owner before regenerating.

## PRODUCTION RULE — owner, 2026-12-31 (applies to EVERY plan, incl. Strands)
Anything planned that carries assets or development must carry, IN THE
PLAN ITSELF, four specs per piece:
1. CLEAN ASSET — generated clean first (the Regard method).
2. ANIMATION LAYER — what gets animated over the top of the clean asset.
3. LENGTH — how long the animated/video piece runs. Decided in the
   plan, never discovered at generation time.
4. INTERACTION — how the player interacts with / reacts to it in the
   game, so it plays like a game being played and manipulated, not a
   movie being watched.
A plan that only describes lore or stills is incomplete. The Strands
plan's Tier A/B/C moments owe these specs before any build.

### Strands plan — ASSET LIST owed on rebase (owner order 2026-12-31)
Every moment in the plan gets its four specs (clean asset / animation
layer / length / interaction). The generated-asset list:
- THE 8 WEAVES (Tier B6 + all strand rendering): one clean design
  asset per weave, generated by King the Regard way — Line (braid),
  Provenance (beads), Echo (four-beat pulse), Account (two-tone
  twist), Latch (closed knot), Untied Knot (loose loop), Thread
  (plain fine), Ink Line (dotted). Animation layered over each:
  draw-on, brighten-on-walk, tremble-on-touch.
- THE HUSH MIST (Tier A2 + C9): one clean mist-look reference asset;
  animation = mist lying on / lifting off resting strands.
- TIER C8 "The Mirror holds": clean still(s) of the torn Mirror with
  the galaxy reflected, tear a hair narrower + clip (length per clip
  rules, edit handles, never flat 5s). Interaction: earned cutscene,
  Book-saved.
- TIER C9 "The Hush on the strands": clean still of the mist lying
  on the web + clip. Interaction: earned cutscene, Book-saved.
- TIER A1/A3, B4/B5/B7: NO generated assets — in-engine animation
  only (thread draw-on, resonance tremble, camera moves, ring glow),
  each still owing its length + interaction spec in the plan.
- ABSENCE (sec 4.5): no asset by design — nothing is drawn. Ruling
  pending (Q4).

## OWNER CONTEXT — her ORIGINAL purpose (2026-12-31, before gamification)
Soumaya was built FIRST as a second brain with an autonomous agent at
the core. She tends the galaxy and the memories ON HER OWN — daily
jobs, a set amount of tending — including noticing VAGUE connections
between memories and RESEARCHING between them to find LATENT, hidden
connections. Because she knows all of a person's memories, she can
recognize patterns — trauma triggers, health triggers, mental
patterns — and research the space between two memories (real research,
including clinical grounding) to surface WHY a person may be the way
they are. Owner's example: his own daddy issues and discipline
patterns trace back to how he came up as a kid; he only saw it years
later. Her purpose is to SKIP that long process — bring clarification
and clarity EARLY, portrayed through the lore. Gamification came
after; it serves this, not the other way round.

## OWNER DIRECTIVE — her research systems are NOT GOOD ENOUGH (2026-12-31)
The existing systems King cited from the code — synthesis/latent job,
contradiction scan, dream-cycle beliefs, insights — are ruled NOT
GOOD ENOUGH by the owner and MUST BE IMPROVED. The research doctrine:
- NOT generalized research. The research starts from the ideas in
  THIS person's own memories; she researches THOSE ideas deeply,
  including the clinical references and the clinical understanding
  behind them.
- She does NOT diagnose, prescribe, or try to fix the person. She is
  not a doctor and never acts like one.
- What she presents as the insight is an OFFERING: the person chooses
  whether to take it as beneficial or not. It brings clarity, not a
  verdict.
- It must be beneficial REGARDLESS of how the person plays — even a
  galaxy full of bad memories and Static. An honest mirror both
  ways: it helps a person find themselves, good or bad — a bad
  person can come to see how bad they've been; a good person can
  see their goodness.
- The test: people come back saying "that makes sense." Early
  clarity about themselves is the product.

## OWNER EXPANSION — personalization covers EVERY tending job (2026-12-31)
The improvement directive is not research-only. EVERY job she does in
her tending — research, insights, the captain's log, how information
is presented, all of it — must be PERSONALIZED. She speaks like an
actual human who is getting to know you: she mirrors the person's
own register. Slang if they speak slang; polished and proper if they
speak that way; everything in between.
## INTERVIEW SERIES ORDERED (owner, 2026-12-31)
After the Strands questions are finished, King interviews the owner
system by system to flesh out what "good enough" means for each —
because interviewing draws out what he means better than cold
explanation. Interview list: (1) research, (2) insights, (3) the
captain's log, (4) presentation + her speaking voice/register,
(5) latent-connection hunting, (6) contradiction scan,
(7) dream-cycle beliefs. One system whole at a time, his method.

## OWNER DIRECTIVES — NPC encounters, dialogue, living UI (2026-12-31)
1. DISCOVERY BEFORE FAST-TRAVEL (Elden Ring rule): you cannot fly
   to an NPC you have not met. Flying to them unlocks only AFTER
   you have found/met them in the world. Player actions affect
   whether an NPC is there at all / shows up (owner cited ER's
   full consequence design incl. killing; in her lore nothing dies
   — how consequence maps to rest/absence is an interview item).
2. SITUATIONAL DIALOGUE: talk via the speech bubble/icon + menu
   selection, whether voice is up or down; the chat bubble should
   still pop up when talking (visualization note). What an NPC
   says at first meeting depends on what the player has done —
   stories, endings, lore state change their lines and their
   presence. EVERY NPC appears at some point for every player
   (nobody permanently missable), but WHERE and WHEN they appear
   depends on how that person plays, and what you get from them
   can differ from another player's earlier-stage meeting.
3. NO STATIC SCREENS: too many still buttons/boxes/panels. More
   livelihood/life inside the UI itself, better designs — living
   surfaces, not static screens. (Same family as his no-stills /
   real-time-animated rule elsewhere.)
ElevenLabs NPC-voice fault: owner's to work out with Claude later —
NOT King's lane. NPC encounters & dialogue added to the interview
series list.

## RESEARCH INTERVIEW — ruling 1: heavy findings (owner, 2026-12-31)
When her research points somewhere heavy, she HOLDS it. She never
directly quotes it, never states it outright. She waits until the
person circles closer to it themselves — and meanwhile she nudges
them toward it SUBLIMINALLY, in many ways, shapes, and forms.
Indirect guidance only; the person arrives at it as their own
realization.
## ETERNITY — CONTEXT ONLY, not a work item (owner correction, 2026-12-31)
Owner gave this as framing context for the research question — not
something for King to act on, build on, or chase. Kept only as the
framing parallel for the holding principle below.
## ETERNITY DOCTRINE — same principle (owner, 2026-12-31)
Eternity sees and knows EVERYTHING — all of a player's memories,
including the private / off-limits ones. He can read them and know
what they say, but he will NEVER directly address them. What the
knowledge changes is his emotional state, his tone, how he acts
and speaks toward you — swayed by what he knows, never quoting it.
(He is not petty or reactive; the shift is in manner and tone.)
He speaks through the Regard in the player's galaxy when it
chooses to show, or when the player enters his world. Planned with
Claude; build status unverified.

## RESEARCH INTERVIEW — ruling 2: nudge channels (owner, 2026-12-31)
UNRESTRICTED within the app. She can use ANYTHING in the entire
app — literally any system she can manipulate — to steer the
person toward figuring it out on their own, especially for the
off-limits / private / heavy findings. The only constraint is the
manner: she NEVER addresses it straight up, directly, in words.
No channel is off limits; the line is directness, not the channel.

## RESEARCH INTERVIEW — ruling 3: the release (owner, 2026-12-31)
Once the person names the heavy thing THEMSELVES, in their own
words, she can confirm it plainly — but ONLY in that instance, or
later if the person brings it up again themselves. She does not
reopen it on her own. And she meets their feeling: if they're
positive about it, she gets EXCITED with them — she celebrates
the breakthrough. Emotional mirroring is part of the delivery.
## HER CHAT SIGNAL (owner, 2026-12-31)
She must be able to reach out through chat. When she has
something for you, the chat carries a PULSING GLOW and a small
animated chat bubble pops — she's saying something. A living
signal, not a static badge (ties to the no-static-screens rule).

## INSIGHTS INTERVIEW — King's recommendation (pending owner ruling)
Delivery = EVENT, archive = LIST. Insights should not sit in a
list waiting; they arrive: the chat pulses (her signal), she tells
you in conversation, and for pair-insights the strand surfaces and
the insight is the payload at the end of flying the line (fuses
with the Q4 mechanic). The list still exists — as the collection:
the Soumaya-tab list + Book archive of insights already met, a
codex you revisit, not an inbox. Weight tiers: light = soft chat
note + archive; significant = surfacing moment + flight; heavy =
never an insight card at all (hold/nudge rules govern).

## INSIGHTS INTERVIEW — model APPROVED + heavy-bar caveat (owner, 2026-12-31)
King's model approved as proposed: arrival = event (chat signal,
conversation, surfacing + flight for pair insights), list/Book =
the collection/archive, weight tiers decide the size of the moment.
CAVEAT — the HEAVY bar is HIGH: heavy must mean genuinely serious
(truly bad or traumatic material, or content that is TOO sexual).
Ordinary sexual memories are welcome and are NOT automatically
heavy — the owner does not mind people putting them in. He does
not want everything classified heavy. Exact calibration line
deferred in his words: "we'll figure it out."

## CAPTAIN'S LOG INTERVIEW — personality ruling (owner, 2026-12-31)
Her personality can be part of ANYTHING she writes — the log
included. Nothing she writes is a sterile record; her feelings,
excitement, and presence belong in her writing everywhere.
(Frequency of log entries still open.)

## CAPTAIN'S LOG INTERVIEW — frequency RULED (owner, 2026-12-31)
She logs ONLY when there is something worth writing. No daily
 filler entries; a log entry existing means the day held something.
Captain's log interview COMPLETE (personality in, frequency:
worth-writing only).

Owner's reasoning on log frequency (2026-12-31): daily was fine in
idea, but not worth it if it brings pointless REPEATED information.
Rider: her writing must not repeat itself — an entry earns its
place by carrying something new, not by restating old ground.

## VOICE INTERVIEW — ruling 1 (owner, 2026-12-31)
HER OWN VOICE, FLAVORED BY YOURS. She stays recognizably one
consistent person — her own voice and personality — and bends her
flavor toward the person's register (slang/polish/everything
between) the way a real person adjusts to someone they're getting
to know. NOT a full mirror.

## VOICE INTERVIEW — ruling 2: HYBRID learning (owner, 2026-12-31)
She starts with a flavor read from the person's memories AND
refines it from live conversation over time. Reason (owner):
memories get rewritten by AI through some channels, so stored
memory text is not purely the person's own voice — live speech
is the truer source and outranks memory text as the two diverge.

## VOICE INTERVIEW — ruling 3 + COMPLETE (owner, 2026-12-31)
She SHIFTS WITH THE MOMENT, like people do — register follows
context and mood, not one blended flavor per person. Voice
interview complete: own voice flavored by yours; hybrid learning
(memories first, live speech corrects); shifts with the moment.

## LATENT HUNTING INTERVIEW — ruling 1 (owner, 2026-12-31)
HUNT WIDE. The vague maybe-connections surface too; the player
sorts them. The buried childhood-to-now threads look weak on the
surface — strict gates would kill exactly what she was built to
find. (Design consequence: the list and surfacing must stay calm
under volume — resting strands, no noise pressure; never-punish
invariant applies.)

## LATENT HUNTING — ruling 2 (owner, 2026-12-31)
Rejected or ignored maybes REST — never deleted, never pushed.
New memories landing can wake the pair again if they strengthen
it. (Nothing dies; things rest — applied to her candidate pairs.)

## LATENT HUNTING — ruling 3 + COMPLETE (owner, 2026-12-31)
She SHOWS HER REASON for the pair — the player rules on her case,
not cold. (For heavy pairs, the "reason" is governed by the
hold/nudge rules, never stated straight.) Hunting interview
complete: wide hunt, resting maybes, reasons shown.

## CONTRADICTION SCAN — ruling 1 (owner, 2026-12-31)
She DIGS: surrounding memories, dates, the evidence in the
person's own galaxy — and lays out what she found. THE PLAYER
RULES on which memory stands. She never delivers the verdict
herself.

## CONTRADICTION SCAN — ruling 2 + COMPLETE (owner, 2026-12-31)
The ORIGINAL memory stays untouched. The player's ruling rides
ALONGSIDE it — what you believed at the time is itself part of
your story, never overwritten. Scan interview complete: she
investigates, the player judges, the record keeps both.

## DREAM BELIEFS — ruling 1 (owner, 2026-12-31)
Her beliefs about the person are VISIBLE and DISPUTABLE. No
hidden worldview quietly bending everything she says — the
person can read what she has concluded about them and challenge
it.

## DREAM BELIEFS — ruling 2 + COMPLETE (owner, 2026-12-31)
A dispute does NOT rewrite her belief. The belief stays as she
formed it; the person's dispute rides alongside — the same law
as memory rulings: NOTHING GETS OVERWRITTEN in her galaxy;
verdicts and disputes accumulate next to the originals. (Her
beliefs can still evolve by her forming NEW ones from new
memories — the Chronicle is additive/versioned.)

## NPC ENCOUNTERS — consequence ruling (owner, 2026-12-31)
"YOU'LL HAVE TO WORK TO CHANGE HER MIND." NPCs remember how the
player treated them; a cold or dismissive history does not reset
with time or a single apology — the player earns a changed mind
through actions, showing up differently over play. Impressions
persist until worked on. (Same law as her beliefs: minds here
change through work and new evidence, never by decree.)
Owner confirmed via tap (2026-12-31): they REMEMBER it — it changes how they meet you later. Both answers are one ruling.

RIDER on beliefs (owner, 2026-12-31, replying to the dispute
ruling): "But you work to change her mind." A dispute alone never
rewrites her belief — but she is not frozen. Sustained new
memories and actions are the work; from them she can form a NEW
belief, which joins the Chronicle alongside the old. Same law as
the NPCs: minds change through work, not decree.

Refinement (owner, 2026-12-31): a NEW belief can REPLACE an old
one IF SHE SEES FIT. Replacement is her judgment call, earned by
the person's work — the new belief takes the old one's place as
what she reasons from; the superseded belief remains in the
versioned Chronicle record, no longer governing.

## STRANDS Q1–Q6 RULINGS (owner, 2026-12-31) — summary
Plan: docs/specs/lore-strands-plan-2026-12-31.md (branch
claude/upbeat-knuth-ofpg5k). Q1 YES — the lines between memories
ARE Strands of the Mirror. Q2 YES — the Hush is seen lying on
resting strands. Q3 KEPT AS WRITTEN — the eight strand kinds,
names, weaves, and description lines stay; first-of-each-weave
Tier B discovery moments ride with it. Q5 APPROVED — Tier C may
use King stills and/or Kling clips, either generator, quality
decides. Q6 — everybody speaks (cast lines + ElevenLabs narration
wired in code, per-role voices picked in app settings); who
speaks WHEN in strand moments is still an open interview item;
some figures may stay voiceless by design.
## Q4 RULING — Absence REPLACED (owner, 2026-12-31)
The drafted Absence (never draw, never say) is DEAD — it
contradicts her core function. Ruled design: she finds the
latent pair in her tending; the pair SURFACES (rises faintly out
of the dark — the plan's Tier B7 moment); it lands on a designed
list in her Soumaya tab (new memories she has placed + things not
yet connected); the player auto-flies to it and FLIES THE LINE —
the flight is the walking, and the walking forms the strand and
brightens it; her insight/research is delivered on arrival. This
supersedes the "Absence: no asset" line in the asset list above:
the surfacing moment is in-engine (Tier B7), no generated asset.

## WHO SPEAKS WHEN — casting RULED (owner, 2026-12-31: "Your rec")
King's recommended casting taken as-is. At the FIRST forming of
each strand kind: Latch → CALEND. Untied Knot → SETHANE. Account
→ the LEDGER's keeper voice. Echo → SETHANE (she measured them).
Provenance → OSSIAN. First Line, first Thread, first Ink Line →
NOBODY — the plainest strands form in silence; not everything
gets a ceremony.

## SCALE WORLD — use RULED (owner delegated the pick to King,
2026-12-31: "you choose best one" — King's rec taken)
Scale is where what she surfaces GETS WEIGHED — her findings,
beliefs, and contradictions are brought there and measured
against each other — and where the player SETS A COURSE from
them: the Sunward Compass is the course you choose to steer by,
the Star Hanger hangs what matters most, the Unnumbered Fragment
is what doesn't fit any count yet. Clarity is gathered in the
galaxy; at Scale it becomes direction.
