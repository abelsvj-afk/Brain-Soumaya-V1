# The Sunday recap and the evening mood tap

**Status:** APPROVED by the owner 2026-12-31 ("That's fine"), with all five picks in §9 as written. Building.
**Date:** 2026-12-31. **Author:** Claude (happy-rubin).
**Source:** build-order step 2 in `docs/GAMIFICATION_PLAN_DUET_2026-12-30.md` ("Traces of her, the Sunday recap, the evening
mood tap, and time capsules as a kind of trace"), the plan's "Folded in from the Spade read" table, and C2 "The Sunday Signal"
in `docs/GAMIFICATION_RETURN_LOOPS_2026-12-30.md`. Traces of her and time capsules belong to the gamification lane's own spec
(crew board, Dec 31 03:46Z); this spec only leaves a place for them in the recap.

## 1. What this is for

- **The evening mood tap.** One tap at the end of the day: how today felt, with an optional line. The plan's gap: "No diary mode
  or mood check-in". It is a normal memory, so everything that already reads feeling (her scout's mood, the society's currents,
  check-ins, the weekly review) sees it with nothing new to read.
- **The Sunday recap.** One look back each week: what you kept, what moved, how it felt, and one question for the week ahead. The
  plan's gap: "No weekly recap". It adds something to look forward to, made only of your own week.

Neither nags, scores you or shames a gap. Skipping one is never counted against you.

## 2. What exists today (read from `main`, Dec 31)

| Thing | Where | What it does now |
| --- | --- | --- |
| Weekly review | `server/src/agent/tools/weeklyReview.ts` | Fires through the tool router at most once in any rolling 7 days (any weekday) when there are 3+ memories. Writes one paragraph (count, a mood phrase, the standout memory); one LLM call when a key is set, else a fixed template. Delivered by `tc.notify` (Telegram + in-app activity log). Nothing to reopen later. |
| Feeling on a memory | `nodes.emotional_weight` (-1..1) | Set at ingestion by the LLM or the heuristic. No way for the user to set it directly. |
| Her mood | `soumaya/knacks.ts` `moodNow` | Average `emotional_weight` of the last 14 days of the user's own memories → hard / pushing / calm / unclear. |
| Society currents | `server/src/society/society.ts` | Reads the last 90 days of memories (word and weight counts) into currents and faction standing. Opt-out switch `society_prefs`. |
| Proactive check-in | `agent/tools/checkin.ts` | Reaches out after a heavy 5-day stretch or a contradiction. Unrelated to an evening check-in. |
| Push | `server/src/push/outbox.ts` | Shares the notification policy with Telegram: quiet hours and one shared daily cap; deferred, never dropped. |
| Daily cards | `server/src/quests/daily.ts`, the Observatory | Three server-side cards a day, each pays 5. |
| Local days | `agent/notify/policy.ts` `localDay`, `spaceTimezone` | Days in the brain's own time zone. |
| Lumen | `server/src/soumaya/lumen.ts` | Pays 1 for the day's first memory (settled from `nodes`). |

Not built yet, so the recap only leaves room for them: traces of her and "how I see it now" lines, time capsules, the Static's
weekly tide, the faction ground ledger, play styles.

## 3. The evening mood tap

### 3.1 When and where

- **From 18:00 in the brain's own time zone until midnight**, once per local day, if today has no check-in yet.
- **Where:** a single row at the top of the Observatory, above the three daily cards ("How did today feel?" and five choices).
  It is not a fourth card: it sits outside the three-card rule because it is one tap, and it disappears once answered. The same
  five choices are also offered in the Add panel all day, as "How today feels" (optional), so a morning person can answer early.
- **No push by default.** The one daily push slot is precious (it is shared with reminders and, later, her Wisp coming home). An
  "Evening check-in reminder" switch in Settings, off by default, sends one push at 20:00 local through the outbox, inside the
  same cap and quiet hours.

### 3.2 The five choices

Each is a shape plus a word (never colour alone), 44 px tall, and maps to a feeling value:

| Shape | Word | `emotional_weight` |
| --- | --- | --- |
| ▼ (low, filled) | Heavy | -0.7 |
| ▽ | Low | -0.35 |
| ◇ | Steady | 0 |
| △ | Good | 0.35 |
| ▲ (filled) | Bright | 0.7 |

After a tap, an optional line field opens: "Anything about today? (optional)" with **Keep** and **Just the tap**. Closing it keeps
the tap. Reduced motion: no pulse on the chosen shape; it gets a heavier outline instead.

### 3.3 What it saves

- **A normal memory**, through the same pipeline as Add (`ingest`), with `tags: ["check-in"]`. Its text is the line if given,
  otherwise "Evening check-in: steady." (the chosen word). The user's tap **sets `emotional_weight`** on that memory, overriding the
  model's guess: the user said how it felt.
- **A tap with no line is a small star.** Importance 0.1 (asteroid tier), so a year of taps does not crowd the galaxy. A line uses
  the normal importance rating. (Open question 1.)
- **One row in a new table** `mood_checkins` (space_id, day, mood, node_id, created_at, updated_at; PK space_id + day). It is how
  "already answered today" and the recap's week are read without scanning tags.
- **Changing your mind** the same evening: tapping another choice updates that row and that memory's `emotional_weight` (and its
  text, if it was the default text). It never creates a second memory and never pays twice.
- **Deleting** the memory deletes the row (and account deletion and backups cover the table, see §6).

### 3.4 What it pays

- It is a memory, so it pays what any capture pays, once: fuel (`EARN` for a memory), the streak, and the day's first-memory Lumen
  if it is the first. Nothing extra. Only one check-in per day exists, so it cannot be farmed.
- It does **not** complete a daily card on its own (cards stay the user's own act of writing, tending or recalling).

### 3.5 Routes

- `GET /api/checkin/today` → `{ day, open: boolean, mood | null, line | null }` (`open` = inside the evening window).
- `PUT /api/checkin/today` `{ mood: "heavy"|"low"|"steady"|"good"|"bright", line?: string (≤ 2,000) }` → creates or updates.
  Validated with zod; 400 on anything else. Space-scoped like every route.

## 4. The Sunday recap

### 4.1 When

- **Ready from Sunday 17:00 in the brain's own time zone**, covering Monday 00:00 to Sunday 17:00 of that week (local).
- Built **lazily**: the first request after 17:00 Sunday builds and stores it (`GET /api/recap/latest`), and the router tick builds it
  too so Telegram and push can send it. Built once per week per brain; later requests read the stored copy.
- **It replaces the rolling weekly review.** `weekly_review`'s `detect()` stops firing on its own (the tool stays callable in chat:
  "how was my week?" still answers, now from this week's recap if one exists). Two weekly messages would compete. (Open question 3.)
- **Delivery:** an Inbox item ("Your week is ready"), the Observatory's top row on Sunday evening and Monday ("✦ Your week", opens
  the recap), Telegram if linked (the same text), and one push at 18:00 Sunday local **only if** push is on, through the outbox, so
  it shares the daily cap and quiet hours (deferred, never dropped). A recap not opened by the next Sunday stays readable in the
  recap's list of past weeks; nothing piles up on screen.

### 4.2 What it says

A sheet with short sections, each in words first. A section with nothing in it is left out, never shown as zero.

1. **How the week felt.** Seven marks, Monday to Sunday, using the check-in shapes (▼▽◇△▲) with the day's word under each. A day
   with no check-in takes the mood of that day's memories (mean `emotional_weight`, the same five bands) and is drawn outlined, so
   chosen and read feelings are told apart by shape, not colour. A day with nothing shows a small dot and no word. Under it, one
   line from the existing `moodPhrase` ("It held both light and weight").
2. **What you kept.** New memories, the one that stands out (highest importance, as today), and the part of the galaxy that grew
   most (the sector, by hub, with the most new memories). Tapping the standout flies to its star.
3. **Looking back.** Recalls kept (`review_grade_attempts`), links you made, gardens tended. When traces ship, this section also
   lists traces collected and the week's "how I see it now" lines (the traces spec adds them; this spec reserves the slot).
4. **What moved.** Journeys with missions done this week, by name; a Journey finished gets a crown line.
5. **Her week.** Scout trips and finds kept, Lumen earned this week, a skill that ranked up, worlds you visited, Book entries
   found (by title, in words, matching the Book's no-numbers rule).
6. **How the society leaned.** The same reader as `computeSociety`, run on this week's memories against the week before: the one
   faction that gained the most ground, in a sentence ("The Open Hand gained ground: you wrote about people a lot this week").
   Never a score, never a verdict on you. Left out when the Society reflection switch is off. When the faction ground ledger and
   the Static's weekly tide exist, they add a line here.
7. **One question for the week ahead.** From the open questions (`analysis/inquiry.ts`) or this week's standout; "Answer" opens Add
   with the question above the box. An answer is an ordinary memory (it pays as capture).

Numbers appear only where they are plainly useful and never in the Book's part (section 5 names entries, it does not count them).

### 4.3 Voice

- **Offline (always works):** a fixed template per section, chosen from 2 to 3 wordings by the week's seed so weeks don't read the
  same.
- **With a cloud key:** **one** LLM call per recap writes the opening paragraph in Soumaya's voice from the same facts (the call
  `weeklyReview` makes today, given the structured week instead of raw memories). The sections stay deterministic. Metered in the
  usage ledger and stopped by the spend budget, falling back to the template.

### 4.4 Storage and routes

- **Table `weekly_recaps`** (space_id, week_start (local Monday, `YYYY-MM-DD`), built_at, data (JSON of the sections), opening (text),
  seen_at; PK space_id + week_start). The JSON is facts the recap shows (labels, ids, words), so reopening an old week reads it as it
  was, even after memories change; a deleted memory's label is shown as "a memory you removed".
- `GET /api/recap/latest` → the latest built recap or `{ ready: false, readyAt }`.
- `GET /api/recap?week=YYYY-MM-DD` and `GET /api/recap/weeks` (the list of past weeks, newest first, 52 at most).
- `POST /api/recap/:week/seen` marks it read (clears the Observatory row and the Inbox highlight).

### 4.5 What it pays

Reading it pays nothing (a reward for reading turns it into a chore). Answering its question is a memory and pays as capture.

## 5. Accessibility, motion, layout

- Every mark is a shape plus a word; every control is 44 px; the recap sheet is a dialog with Escape and ✕ (`useDialogA11y`).
- Reduced motion: no pulse, no fly-in on the week row; the standout's "fly to" cuts instead of flying.
- Checked headless at 412×915, 1440×900 and 915×412 before the PR: the Observatory row does not push the three cards off screen, and
  the recap sheet fits with its own scroll.

## 6. Data rules

- Both tables are space-scoped, created in `schemaSql.ts` (additive, `IF NOT EXISTS`), listed in the account claim and deletion
  lists (`auth/spaces.ts`), and added to `backup/inventory.ts`. Backup versions **23 and 24** will be claimed on the crew board when the
  build starts.
- No memory text leaves the brain except through the one optional LLM call, which already exists for the weekly review.
- Offline fallback for everything.

## 7. Tests (to write with the build)

- Check-in: window by local time zone (17:59 closed, 18:00 open, midnight next day closed); one per day; changing your mind updates
  one memory and pays once; the tap sets `emotional_weight`; a tap-only memory is asteroid-sized; deleting the memory removes the
  row; route validation.
- Recap: built once per week; ready at Sunday 17:00 local, not before; week bounds in a non-UTC zone; empty sections left out; the
  society section left out when reflection is off; the offline template never prints "0"; one LLM call at most and a fallback when
  it fails; `weekly_review` no longer fires on its own but still answers when asked; the push goes through the outbox (cap + quiet
  hours); backup inventory and deletion cover both tables.
- Web: the five choices are labelled in words; the Observatory row appears only in the window; the recap sheet renders each section
  and hides empty ones; reduced motion.

## 8. Order of work

1. Mood tap: table, routes, ingest with the weight override, Observatory row, Add panel choices, tests.
2. Recap: builder (pure, from records), table, routes, offline template, the one LLM call, Inbox/Observatory/Telegram/push delivery,
   the sheet, and retiring `weekly_review`'s own firing. Tests.
3. Headless check at three sizes, then one PR for both (or two, if the owner prefers to look at the mood tap first).

## 9. Open questions for the owner

1. **A tap with no line: a small star, or no star?** I'd make it a small (asteroid) star, so every system that reads feeling sees
   it without new code. The other way is to keep tap-only check-ins off the galaxy and feed the mood readers from the table.
2. **The evening window:** 18:00 to midnight local, with an optional 20:00 reminder push that is off by default. Good?
3. **Replace the rolling weekly review with the Sunday recap?** I'd say yes, so there is one weekly message, not two.
4. **Sunday 17:00** for the recap to be ready, and its push at 18:00 (only if push is on, using the day's one push). Good, or a
   different day or time?
5. **The postcard** (a shareable picture of your week's galaxy, from the Spade read) is left for later. Agree?

## 10. Built (2026-12-31)

All five picks as approved. What was built, and what differs from the text above:

- **Mood tap:** `shared/checkin.ts`, `server/checkin/*`, `/api/checkin/today|reminder`, table `mood_checkins` (backup v23),
  `space_meta.checkin_reminder`. Add's bookkeeping became `captureMemory()` so the check-in is the same capture as Add
  (streak, Fuel), except that it does not finish the day's memory card. Changing your mind the same day updates the same star
  and pays nothing. A check-in whose memory was deleted is gone from the table too.
- **Recap:** `shared/recap.ts`, `server/recap/week.ts` (local weeks, DST-exact), `server/recap/recap.ts`, `/api/recap/*`, table
  `weekly_recaps` (backup v24). Built once per week, lazily or by the minute tick after Sunday 17:00. Concurrent requests share one
  build, so there is never a second model call. The tick delivers it only up to 36 hours late, never a week late.
- **Sections:** "What you kept" leaves the mood taps out of the standout. "The part that grew most" needs at least two of the
  week's new memories linked to the same older one. "Looking back" counts recalls by distinct memory and links from the day's
  link-pay counter (your own links only). The society line names the faction whose standing rose most against the week before.
  It needs at least three memories in each week and is left out when reflection is off.
- **Weekly review:** `detect()` returns nothing. When asked in chat within a week of a recap, it answers from the recap, so the
  two never disagree. Three tests that pinned the old firing were rewritten to pin the new rule.
- **Web:** the "🗓️ Your week" row in the Observatory (while new, or for 36 hours after it is made) opens a sheet portalled to the
  page above toasts. It has ✕ Close, Escape, a tap outside, and "Earlier weeks". Each day's mark is a shape and a word, and says
  in its label whether it was chosen or read. "Answer it" opens Add with the question written in. The Inbox labels the item
  "🗓️ Your week".
- **Checked headless** at 412×915, 1440×900 and 915×412: the row, the sheet, Close reachable, Escape closes it, 0 page errors.
  The first look found the sheet trapped inside the Observatory, with toasts over its Close button; it is now portalled.
