# Traces of her (step 2 of the gamification plan, first slice)

Status: **approved by the owner 2026-12-31 as written; built on `claude/traces-of-her-build`.** From "Traces of her" in
`GAMIFICATION_PLAN_DUET_2026-12-30.md` (branch `claude/gamification-plan-main`) and the owner's rulings on the crew board.

Step 2 ships in four slices, each its own branch and OK: **traces (this one)**, the evening mood tap, the Sunday recap (it
reports the first two), then time capsules (which need a private setting on memories first).

## What the player sees
1. An old memory you haven't touched in a while carries a small opal stroke of light: on its star, and as one line in the
   Observatory ("Something of hers is resting beside an old memory").
2. You tap it. The memory opens and you read it. **The trace lifts as you read**: it loosens as the text opens, rises as you
   go down the page, and comes free when you reach the end.
3. It flies to her Wisp, the star flashes opal-white and warms, and a mark lights in the Book.
4. You can add one line about how you see it now, or just close it.

## Rules
- At most one new trace a day, and three waiting. They never expire, dim or nag, and sending no notice is part of the rule.
- Never on the first visit after three or more days away: a returning player isn't handed a task.
- "Not this one" sends it away, and that memory never carries a trace again.
- Reading earns nothing. A line pays 12 fuel, once per trace, inside the ten paid Mind entries a day.
- Collecting one keeps the streak alive, as recall does.
- The memory's own text is never changed. Your line is a new memory linked to the old one, as garden tending does today.
- Nothing shown to the player prints her name, and nothing counts traces for you.

## Which memory
`memoryShortList()` in `soumaya/knacks.ts` picks, so its limits carry over: nothing recent, nothing waved off, and only plainly
good memories in a hard stretch. On top of that:
- It must be cold by the galaxy's own cooling rule.
- A memory from this date in a past year goes first.
- One memory gets one prompt a day: not one on today's cards or among her scout's finds, and a memory carrying a trace sits out of
  Recall for that day. (Corrected while building: this first said "not one that is due for recall", but a memory never put on a
  recall schedule counts as due after two days, so almost no old memory would ever have qualified.)
- None fits, no trace that day.

## Tying the animation to the reading (owner: "really important")
- One number from 0 to 1 drives the trace, the star and the sound. It comes from how far you have read, never from a timer
  playing by itself. Stop reading and the trace waits; scroll back and it stays where it was.
- A memory short enough to fit on screen has nothing to scroll, so there the number follows a calm reading pace (about four
  words a second, between 2 and 8 seconds), with an **I've read it** button to finish sooner. The button is there for long memories too, for anyone reading by ear.
- Closing early loses nothing: the trace settles back and waits.
- The server records it only at the end. If that call fails, the trace stays, and trying again can't pay twice.
- Reduced motion: no flight. The trace fades from the memory and appears with her Wisp. A line of text says so either way.

## Build
- Table `memory_traces`: brain, memory, day, state (waiting, collected, dismissed), collected date, id of your line. One row
  per memory; one new per brain-local day. Additive, in the backup list and account deletion. Backup version: next free on
  the board (23 today), claimed when building starts.
- `server/src/traces/traces.ts` and `GET /api/traces`, `POST /api/traces/:id/collect`, `POST /api/traces/:id/dismiss`.
- `EARN_TRACE_LINE = 12` in `shared/src/economy.ts`. The line itself goes through the existing garden tend code.
- Web: a reading sheet, a drawing for the stroke, one Observatory line. Uses the existing "find" sound.
- One look for now. Each ending's own version, and the change it makes in a world, come with the endings in step 6.
- `GUIDE_TOPICS` gains "What is the light on my old memory?".

## Done when
- Tests: one a day, three waiting, the return rule, never the same memory in two prompts, a retry never pays twice, and
  nothing crosses brains.
- The animation is checked frame by frame against scroll position, not judged by eye alone, with both motion settings.
- Looked at on phone and laptop sizes.

## Needs the owner
1. **Three days away** as the point where traces hold off for one visit. My pick.
2. **12 fuel for a line** is the plan's figure; garden tending pays 6 for the same act. I'd keep 12 for traces only.
