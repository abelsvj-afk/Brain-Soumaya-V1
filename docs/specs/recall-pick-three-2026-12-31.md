# Recall: pick the right memory from three

Status: **approved by the owner 2026-12-30 and built on `claude/recall-pick-three`; merging waits for the owner's OK.** Follows step 1 of the gamification plan.

## Why
A recall card shows a memory's title and asks "do you remember this?". Nothing checks the answer, and a forgotten memory
pays the same 10 fuel as a remembered one. Picking from three makes you search your memory before you see the answer.

## What the player sees
1. A clue about one memory that is due, with its title hidden.
2. Three titles, all real memories of yours, and **Show me** for when nothing comes back.
3. The full memory, whichever you chose, then when it returns and what it paid.

A right pick says it held. A miss or Show me says "Seen again. It'll come back a little sooner." No streak breaks, nothing
dims, and the words "wrong" and "failed" never appear.

## The clue (built on the server, no AI call)
The first of these that works:

1. **Its own words.** A line from the memory with every word of its title blanked out. Needs at least three
   meaningful words left, because many titles are most of the memory. (Written as four; measuring sample memories showed
   four turned away good clues.)
2. **Its surroundings.** When you kept it, plus a linked person or Journey: "Kept in early June, linked to Dad." Used only
   if neither other choice fits it too.
3. **Neither works, or you have fewer than three usable memories:** today's card, unchanged.

## The other two choices
- Real memories from the same brain, of the same type where possible. Never invented, never deleted ones.
- Close enough to make you think, but never a near-copy or one the clue also fits.
- Strongly emotional memories are never used as filler. They come up only when they are due themselves.
- Fixed per card, so reopening it doesn't reshuffle the choices.

## Pay and schedule
| Result | Fuel now | Fuel after | Next review |
|---|---|---|---|
| Right pick | 10 | 10 | Further out, as "I remembered" does now |
| Miss, or Show me | 10 | 3 | Tomorrow, as "Forgot" does now |
| Old-style card, either answer | 10 | 10 | As now |

- The ten paid recalls a day cover all of these. The daily card finishes on any of them.
- The old-style card keeps equal pay on purpose: paying less for "Forgot" there would reward a dishonest answer.
- A lucky guess (one in three) counts as remembered. Show me pays the same as a miss, so guessing is still worth more fuel;
  the cost of a lucky guess is only that one memory returns later than it should.

## Where it changes
- `server/src/analysis/recallPick.ts` (new): clue and choices.
- `server/src/api/routes/review.ts`: `/due` adds an optional `pick`; `POST /:id` accepts `pickedId` (or null for Show me)
  and the server decides whether it was right. `remembered` still works, so an app that hasn't updated keeps working.
- `ReviewPanel.tsx` and `GardenRecallSheet.tsx`: one shared choice component in both. "Not today" stays in the garden.
- `GUIDE_TOPICS` and the fuel sheet wording, in the same commit.
- No new table or column. Memory text is only read; the review schedule is written exactly as it is today.

## Done when
- Tests: the title never appears in its clue, choices never cross brains, the fallback works, each pay row, and a retry never
  pays twice.
- A script over sample memories reports how often each kind of clue is used. If the old-style card shows up too often, the
  clue rules get fixed before merging.
- Checked at phone and laptop size, by keyboard, and with reduced motion. Right and missed are told apart by words, not
  only colour.

## Not in this change
Typed answers, AI-written clues, and recall through Telegram.
