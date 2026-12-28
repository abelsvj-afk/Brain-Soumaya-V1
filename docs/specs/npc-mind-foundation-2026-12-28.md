# NPC mind: one state model for what they know and what they're trying to do

**Status:** D1–D4 approved by the owner 2026-12-28 (the recommendations below). D5 is open (resolved 2026-12-28: see its row). Part A1 is built (see "A1 as built"; merged in #194).
**Depends on:** King's event layer (`world_events`, Slice 1), which is not pushed yet. The knowledge part reads from it, so
that part waits for its merge. The parts that don't read events can be specified and tested now.
**Related:** `docs/specs/soumaya-scout-travel-witness-2026-12-28.md` (on `claude/soumaya-scout-slice0`). Its review
amendments and pitfall tables K1–K9 apply here too and are not restated.

## Correction to the starting picture (checked against `main` d670dacb)

"NPCs are clockwork" is true for one of the two populations, but not the other.

| Population | Who | What exists today |
|---|---|---|
| **The cast** | 21 people in `NPC_CAST` (`shared/npcs.ts`): Calend, Hesk, Tamsin, the Broker, the silent Station hands… | Pure clockwork. `npcLocation` (2 h slots) and `npcDoing` (30 min) are hashes of id + time. There is no server state, they remember nothing, and their talk is authored choices (`npcDialogue.ts`). |
| **The captains** | 8 player-like NPCs (`dain`, `veyra`, `bex`, `junia`, `hollis`, `sorrel`, `yara`, `felix`; `shared/captains.ts`) | Already have intentions and memory: `npc_plans` / `npc_plan_steps` (versioned plans, expected vs. observed, mismatch links), `npc_player_memory` (a stream with `source` and `experienced` flags, importance, reflection), `npc_knowledge` (claims with provenance and confidence, "may be wrong"), economy, affinity, Director. **All of it is per brain**: each brain runs its own private Veyra. |

So the gap is narrower than "nobody wants or knows anything". The cast knows nothing and wants nothing. The captains want
and know things, but only inside one brain's private simulation, and none of it is in a shared world record.

## Decisions needed before building (owner)

| # | Question | Recommendation |
|---|---|---|
| D1 | Do captains stay as a per-brain simulation, or move into the shared world? | **Keep them per brain for now.** Moving them means re-homing most of the `npc_*` tables and the whole economy. The foundation covers the cast and gives captains and cast **one read door** (`npcMind`), so talk code never cares which kind it is. Revisit after the cast works. |
| D2 | Is cast intention stored shared state, or derived from the clock like their location? | **Derived.** The cast is deterministic and the same for every brain today, and the review amendment ("world events are derived") depends on that. An intention is a pure function of (person, week, cast); its outcome is a pure function of the derived slots. Nothing shared is written except King's event record, which is a record and not the source. This keeps restarts, downtime, backups and multi-tenancy simple: there is no shared mutable row at all. |
| D3 | How far does hearsay travel? | **Two hops, 7 days.** A witness can tell someone they meet, and that person can tell one more. After 7 days it is no longer passed on. Tune from the 30-day simulation. |
| D4 | "What they know about you": trades, questions, **promises**. | Trades and questions have something real behind them. **Promises don't exist anywhere in the code.** Drop them from this slice and design them on their own if wanted, rather than invent a mechanic here. |
| D5 | The "promotion path" that hangs on what they know about you | It isn't written down in any doc on `main` or the scout branch. Point me to it, or it is left as a named hook (`knowsYou` is the input) with no design here. **Resolved 2026-12-28 (owner):** no promotion ladder exists; it was never designed, and the note that called it "owner-plotted" has been corrected. What exists is dialogue unlocking at 1/3/5 meetings and gifts at 3/4/6 (in code: thread steps open at 1 to 5 meetings, 1/3/5 being the most common pattern, in `npcDialogue.ts`; a met person's gift comes at 3, 4 or 6 meetings for the original Station and Quiet Archive givers and at 5 in the newer story worlds, via `npcGifts` in `storyTriggers.ts`). "Knows you" stays a named hook until the owner designs what promotion means and what earns it. |

The sections below assume the recommendations.

## The model

One view per NPC, built on read, never stored as one blob:

```
npcMind(npcId, spaceId, now) = {
  intention:  what they're working toward now     (shared · derived)
  witnessed:  events they were present for        (shared · derived from the event rule)
  passedOn:   events someone told them about      (shared · derived, marked hearsay)
  knowsYou:   what they know about this brain     (per brain · stored)
}
```

Hard separation: the first three are identical for every brain and contain **no brain-derived input**. The last is
per brain only. A shared part never reads a per-brain table, and a test proves it (same clock + two different brains
give byte-identical shared parts).

For captains, `npcMind` maps their existing stores: `npc_plans` → intention, `npc_player_memory` with
`experienced = 1` → witnessed, `experienced = 0` → passedOn, and `npc_knowledge` stays their beliefs. It adds no new
tables for them.

### Naming (avoids two collisions)

- "Heard" already means *thread steps the player has heard* (`TalkContext.heard`, device-side). The hearsay kind is
  called **passed on** in code and UI.
- "Rumours" already means the 8 authored rumour lines. Passed-on knowledge is not a rumour and is never shown as one.

## Part A: knowledge (built first; waits on King's merge for the event reads)

### Witnessed
- A cast member witnessed an event if they are a participant, or if `npcLocation` puts them in that world for that slot.
- Derived through the same rule that produces King's events, so it never disagrees with the record. No table.
- Only **tellable** event kinds count (an allow-list in shared code). Clue events are excluded, because clue fairness
  in the scout spec requires that a clue reaches the player only through its own moment.

### Passed on
- When two cast members meet (a meeting event), each passes on **one** tellable item: the newest thing they witnessed
  that the other didn't, and that is under 7 days old and under 2 hops. The pick is deterministic (event key order), so
  it can be derived again.
- Stored nowhere: it is recomputed from meetings over a bounded window (7 days × slot count). The 30-day simulation
  measures the cost of recomputing it. If it is too slow, a cache keyed by slot is allowed, but it is a cache that can
  be rebuilt, not a source.
- Every passed-on item keeps its chain (`via: [teller]`), so talk can say "Hesk told me", never "I saw".

### Knows you (per brain, the only new table)
`npc_knows_you (space_id, npc_id, kind, fact_key, facts_json, created_at)`, with `UNIQUE(space_id, npc_id, kind, fact_key)`
and insert-or-ignore.

| kind | Written when | Source |
|---|---|---|
| `met` | The app reports a talk opened with this person, page visible ≥ 10 s (same rule as scout amendment 2) | new report endpoint; replaces nothing (meetings stay on the device for thread gating) |
| `asked` | You chose a thread step or "something I should look for?" | same report; stores the step id, never free text |
| ~~`traded`~~ | Dropped when building A1 | Checked: captain commissions run on her own simulated board (`purpose.ts` C5), not with you, and the cast has no trade path. Nothing true to record, so it gets its own design if wanted (like promises) |

`facts_json` holds ids and the world key only. Never memory text, Book answers or relic positions.

### What they may never know (each is a test)
1. Anything from a memory node, chat, Journey or check-in. They read only events and `npc_knows_you`.
2. Relic positions or anchors, clue answers or hints, lore secrets (the forbidden list from the scout spec).
3. Events in worlds this brain hasn't visited, when told to *this* brain. The shared knowledge exists, but the per-brain
   filter applies at talk time (K3).
4. Another brain's `npc_knows_you`. A two-brain test covers it.
5. Anything at all from an NPC who wasn't present and wasn't told. No omniscience: a test picks an event and an
   NPC with no path to it, and asserts that `npcMind` doesn't contain it.

### Talk
- Existing authored lines come first. Knowledge adds one new optional choice, "Seen anything lately?", whose core is a
  hand-written template filled with event facts ("{who} and {who} were at {place}, {outcome}."). Passed-on items use
  the hearsay template ("{teller} says…").
- Manner (the AI lead-in) follows the decided rules: no information, validator plus model check, core shown alone on
  any doubt. Captains keep their existing barks.
- `knowsYou` only changes *which* existing line is offered (they greet you as known, or recall what you asked). It
  never gates a thread step: thread gating stays as it is.

## Part B: intentions drive movement (after A ships)

- `intentionOf(member, weekIndex)` is a deterministic pick from a small authored list per person (`goals` already
  exists on `CastMember`): see a person, reach a place, complete a trade.
- While an intention is active, it **biases** `npcLocation` toward the target world (a raised share, not a takeover).
  The clock schedule is still the texture underneath.
- Outcome: succeeded if the derived slots bring them together or there in the week, failed otherwise. Both outcomes
  become event kinds in King's store, so their lives leave traces, and the next week's pick can read last week's
  outcome.
- **This changes `npcLocation`.** Every derived past event depends on it, so it ships as a **versioned rule**: slots
  before the cut-over use v1, after it v2. King's stored events keep their own copy of the facts (amendment 1), so
  history doesn't shift. It needs King's agreement because K1 derives meetings from this function.
- Silent Station hands get no intentions. They are texture.

## Part C: background traffic at the Station (independent, can go any time)

Unnamed ships with a purpose (dock → trade → depart) as a pure function of slot, rendered by the client. No state, no
events, no talk. A small cap, still under reduced motion (shown as a count in words instead).

## Files (Part A)
- shared: `npcMind.ts` (types, tellable allow-list, witnessed/passed-on derivation, templates), zod for the report body
- server: `db/client.ts` additive table, `repositories/npcKnowsYou.repo.ts`, `npcs/mind.ts` (assembles the view;
  captain mapping), route `POST /api/npcs/:id/seen` + `GET /api/npcs/:id/mind` (only the parts this brain may see)
- table bookkeeping: `backup/inventory.ts` v16, after the scout's 14–15. Owner ruling 2026-12-28: this lands before the
  event layer, so `world_events` renumbers from 13 to 17 and 13 stays unused (K8); also `TABLE_ADDED_IN`, `auth/spaces.ts` `SPACE_SCOPED_TABLES` + `LEGACY_CLAIM_TABLES`, account delete
- web: `NpcTalk.tsx` new choice + report call, `api/client.ts`

## Verification
- Unit: same clock gives the same mind; two brains give identical shared parts; every "never know" rule above.
- Simulate 30 days of the cast: items witnessed per person per day, how far passed-on items reach, repeats in "Seen
  anything lately?", recomputation time per talk. Tune D3 from the numbers.
- For Part B: before/after on the same simulation (share of slots where a person is at their intention's target,
  success rate per week), plus a test that slots before the cut-over derive exactly as today.
- Server suite, `backupOldCopies` guard, typecheck, build. Then a real-browser check of the new talk choice at phone width.
- Backend requirements table from the scout spec applies unchanged (restarts, double reports, privacy, load).

## A1 as built (2026-12-28)

What needs no world events, on `claude/happy-rubin-uffh7y`:
- `shared/npcMind.ts`: the view types, the report schema, who has a mind (the talkable cast + captains), askable keys.
- `npc_knows_you` (backup v16, space-scoped, legacy-claimed, deleted with the brain): `met` once per UTC day, `asked`
  by step id or `look-for`. Insert-or-ignore on the key.
- `GET /api/npcs/:id/mind`, `POST /api/npcs/:id/seen`. The talk panel reports a meeting after 10 visible seconds and each ask.
- Captains: intention = active plan goal; witnessed / passed on = their memory stream split by `experienced`.
  **Outcomes, milestones and summaries are never told:** a find is an outcome, drawn from a fixed relic order per world,
  so telling it would say where a relic lies. A test fails if that filter is removed.
- Cast: lists empty with `eventsAvailable: false` until King's `world_events` lands. Nothing is shown in the UI yet.
- A told captain memory carries no teller name in her store, so `via` stays empty for now rather than guessing.

Next (A2, after `world_events` merges): the cast's witnessed / passed-on derivation, the "Seen anything lately?" choice,
and greeting you as known.
