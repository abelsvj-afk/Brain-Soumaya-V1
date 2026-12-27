# "What next?": in-app help for every lane

**Asked for by the owner, 2026-12-26:** real help inside the app on how to reach the information you need to
progress, in any lane. The app is a second brain, a personal agent, a life organiser, a game, a story and a place to
be. Take into account how people find lore and ways forward in Elden Ring and No Man's Sky.

## The gap

The app explains a lot (about 75 Help cards, the Legend, quests, roads, rumours), but it is all reference. Nothing looks at
your brain and says "here is your next step, here is where to do it". Two rules are only learned by being refused or by
luck: how the People world opens, and that the story answers when you park and stay still. Soumaya can't help either:
her context says nothing about how the app works.

## What we borrow

| Game | What it does | Here |
|---|---|---|
| No Man's Sky | A log that always holds a next step for each line you follow; you choose which | One next step per lane, worked out from real state, with a button that goes there |
| No Man's Sky | Tells you plainly how a machine works | Rules are stated plainly, with your real numbers |
| Elden Ring | Grace points a direction, never explains | A story clue names a feeling first; you ask again for the place |
| Elden Ring | People and objects carry the lore | Clues point at a place to be still. They never say what is there or what it opens |

So: **plain answers for rules, clues for secrets.**

## What gets built

1. `shared/src/guide.ts` (pure): six lanes (Remember, Ask Soumaya, Your life, Worlds, The story, Look around). Each
   has a purpose, ordered steps with a "done" test, a line for when they are all done, and short how-to answers.
2. `GET /api/guide`: the facts, read-only and scoped by `space_id`. No LLM, no new table.
3. **What next?** panel: Tools menu, command palette, a button in Help, and a tile in a world's "Notice" group. In a
   world it opens on that world. The how-to answers are searchable.
4. Soumaya: when a message asks how the app works or what to do next, the same guide joins her context, in the app and
   on Telegram. Offline, the guide's own text leads the reply.

## Rules

- Steps are suggestions. No totals for the story, no percentages, no "missed", nothing expires.
- Never name: a hidden story world, Eternity's requirements, or what a clue leads to. A clue says "some finds open a way
  somewhere else" and no more.
- A clue has two parts: a whisper, then (only if asked) where to be still. Its world, its way of noticing and its place
  must match `STORY_TRIGGERS`; a test holds them together.
- A clue is only given for a world the player can already travel to.
- If the facts can't be read, say so and still show the how-to answers.
- No change to the galaxy or any world's visuals. 44px targets, Esc closes, reduced motion respected.

## Found while testing the clues in the real app

- "Fly to" stops 1.35 radii from a place, outside the reach of most hidden spots, and a near miss read the same as an
  empty place. Now a stillness that is close says "Something is close by, but not right here."
- In the Deep Past a tap doesn't fly the ship, so First Light (reach 1.2) could not be reached by flying to it. That
  spot opens a hidden world. Its reach is now 1.45.
- The server lets each world answer once a day, and after a brain's first find in a world a thing mostly speaks in its
  own hour. No screen said so. The guide now does, and doesn't give a clue for a world that has answered today.
- The Ribbon on the Deep Past stair (reach 0.45) can be reached: the ship stops within it at the Anchor Spire, coming from
  First Light. No change made.

## Not in this

King's job 16 (Help cards, the locked People row) and job 10 (first run) are unchanged. The guide does not replace Help.

## Done when

- A new brain sees a sensible first step in every lane, and each button lands on the right screen.
- Meeting a step's condition moves the lane to the next one (tested per step).
- The People numbers equal the gate's own numbers.
- No guide or chat text names a hidden world (tested).
