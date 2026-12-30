# Recall pay and server quests (step 1 of the gamification plan)

Plan: `docs/GAMIFICATION_PLAN_DUET_2026-12-30.md`, build order 1.

## Why

The game paid for storing and barely paid for looking back: a memory was worth 15 fuel, a recall 3, and a link you made
yourself nothing. The daily cards paid nothing and lived in one browser.

## Pay

| Act | Before | Now | Limit |
|---|---|---|---|
| New memory | 15 | 15 | none |
| Recall (a review that was due) | 3, no limit | 10 | 10 paid a day |
| A link you make yourself (accept a suggestion, or link by hand) | 0 | 4 | 10 paid a day |
| A link the app makes on capture | 2 | 2 | none |
| A daily card | 0 | 5 | once per card |

- Past a limit the act still counts for its schedule and the streak. It just pays nothing.
- A review pays only if the memory was due, so one star can't be graded over and over.
- A link pays only if it is new. Undoing and redoing one is bounded by the daily limit.
- Capture links stay at 2 because raising them would pay more for storing, which is what this step is correcting.
- `RELIC_BASE.reviewEarn` now reads `EARN_REVIEW`, so relics (one more, one less) can't drift from the base again.

**Not here:** a trace with a line (12). Traces arrive in step 2, and the pay goes in with them.

## Daily cards

Up to three a day, chosen once per space-local day and stored in `daily_quests`:

1. **Look back:** `recall` when a memory is due, otherwise `warm` when one is cooling.
2. **Her scout:** `scout` when she has a find you haven't kept or waved off, otherwise `connect` when a memory has no links.
   Step 3 adds the waiting visitor.
3. **One quick memory:** `memory`, always.

Rules:

- **Only the user's own act pays.** Routes report the act (`completeQuest`); nothing is inferred from state. If Soumaya
  or the app has already warmed or linked the target, the card reads as done and pays nothing.
- A card pays once. The fuel, the streak and the completed row commit together.
- Finishing any card advances the streak.
- The cards read memories and never change them. The table stores an id (`target_ref`), never memory text.
- A missed day costs nothing. Yesterday's cards are simply not today's.
- A deleted target drops its card for the day.

`daily_quests` was already in the schema, the backup inventory and account deletion, but unused. It gains one additive
column, `target_ref`. Old rows are ignored because only today's date is read.

### API

- `GET /api/quests` returns `{ day, quests: [{ kind, done, paid, fuel, nodeId?, name?, find? }] }`.
- `POST /api/quests/scout` with `{ tripId, keep }` keeps or waves off the find and completes the card.

## Web

`DailyQuests.tsx` draws the cards in the Observatory and the Progress tab, and reads them again after a capture, recall,
warming or link. The browser-only derivation is removed: one source,
so two devices agree. A failed load says so and offers a retry, like the Observatory's other sources.

## Open for the owner

- The plan gives no fuel amount for a daily card. 5 is a pick: three cards add up to one memory.
- The Lumen spark waits for the Lumen ledger.
- Pilot Rank counting reviews and traces is in the plan but not in build step 1.
