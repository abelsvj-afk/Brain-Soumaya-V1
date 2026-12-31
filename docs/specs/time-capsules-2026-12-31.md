# Time capsules (step 2 of the gamification plan, fourth slice)

Status: **approved by the owner 2026-12-31 (all six picks, then the four story changes in §9); built on
`claude/happy-rubin-uffh7y`.** §10 says what was built and what was left for later.

Sources:
- "No time capsules" and "Where the two differ" in `GAMIFICATION_PLAN_DUET_2026-12-30.md`: a capsule is a kind of trace,
  so there is one way to meet an old memory, not two.
- `docs/specs/traces-of-her-2026-12-30.md`: it names capsules as the fourth slice, after "a private setting on memories".

Depends on: traces of her being merged. Capsules reuse its reading sheet and its Observatory line. That build is on
`claude/traces-of-her-build` in another session.

## 0. Why someone would use it

A letter to your future self is old and well loved because it does things a normal note can't:
- **Keep a promise.** "By next winter I want to have…" Opening it is the check: did I?
- **Mark a hard stretch.** Written in the middle of it, read once you're through: proof you got there.
- **Send hope forward.** Something you want to hear on a day you can't see yet, such as a birthday, an anniversary or the first
  day of a new job.
- **Ask a question you can only answer later.** "Was it worth moving?" The line after reading ("How do you see it now?") is
  the answer, kept beside the question.
- **See yourself change.** The real reward is reading who you were. That is the product's own aim, *memory is made by
  retrieval*: a capsule is spaced recall stretched over months or years.

So every choice in the build should serve one of these:
- The date choices should include the dates people really mean: a year from today, a date you pick (a birthday, an anniversary), and "when
  this Journey ends".
- The moment of opening should be quiet and personal, never a reward pop-up.
- The line afterwards should be easy, because it is half the value.

## 1. What the player sees

1. **Sealing.**
   - In Add, under the text box, there is a choice: **Seal it for later**.
   - Then you pick when it opens: *In a month · In six months · In a year · This day next year · Pick a date*.
   - The button changes to **Seal**. The panel closes with "Sealed until 4 July 2027. You won't see it until then."
2. **While sealed.**
   - The text is gone from view. It is not in the galaxy, search, chat, recall, her scout, the recap or anything else.
   - Settings → **Sealed letters** lists each one by date only: "Sealed 31 Dec 2026 · opens 4 Jul 2027". There is no text and
     no first line.
   - Each one has **Open it now** (asks twice) and **Throw it away** (asks twice, then it is gone).
3. **The day it opens.**
   - From that local morning it waits as a trace with its own look: a small closed seal of opal light, not her stroke.
   - It also gets its own line in the Observatory: "A letter you sealed on 31 Dec 2026 has opened."
   - It never expires and never nags, the same as a trace.
4. **Reading it.**
   - It uses the traces reading sheet. The seal loosens as you read, driven by how far you have read, the same as a trace.
   - At the end it becomes a real memory, dated the day you wrote it, and its star appears in the galaxy.
   - You can add one line about how you see it now. That line pays like a trace line.

## 2. The design choice that makes it safe: a sealed letter is not a memory yet

The traces spec said capsules need "a private setting on memories first". I measured what that would mean:
- The server reads the nodes table in **211 places across 85 files**: graph, search, the vector search, chat retrieval,
  synthesis, recall, her scout, the society currents, the recap, Telegram, the tools and more.
- A "sealed" flag would have to be honoured in every one of them. Every new feature after that would have to remember it as
  well. One miss and the letter leaks early, for example a chat answer quoting it or a link line drawn to it.

**So a sealed letter is not stored in `nodes` at all.**
- It lives in its own table, `time_capsules`, with no embedding and no edges.
- Nothing that reads memories can see it, now or in the future, because it isn't one.
- It becomes a memory only at the moment you finish reading it, through the normal `captureMemory()` path. That one call
  extracts, embeds, links, applies importance and mass, the same as any capture. Offline it uses the heuristic fallback.

This also means no change to any existing query.

## 3. Rules

- **Opening window:** at least 7 days ahead, at most 10 years. The date is a day in the brain's time zone (`spaceTimezone`).
  The letter waits from 06:00 local that day.
- **How many:** at most 50 sealed at once, and at most 3 sealed a day, so it can't be used as a second inbox.
- **Text limit:** the same as a normal memory in Add.
- **No peeking:** there is no way to read it while sealed. **Open it now** is the only way in. It asks twice, then opens it
  as a trace at once.
- **Moving the date:** allowed, later or earlier, but never sooner than tomorrow. It asks once.
- **Traces pace:** a capsule does **not** use the one-new-trace-a-day slot, and it does not count toward the three waiting.
  It comes on its own day whatever else is waiting. The "away for three days" hold does not apply to it.
- **Pay:**
  - Sealing pays nothing, so sealing filler doesn't earn.
  - Sealing does keep the streak alive, as writing a memory does.
  - When the letter becomes a memory it does **not** also pay the 15 for a capture, so it is never paid twice.
  - A line after reading pays like a trace line (12 if traces keep the owner's figure), inside the same daily cap.
- **Soumaya:**
  - While a letter is sealed she knows only that one exists and when it opens, never its words.
  - She may mention it in her own voice on the day, at most once ("You left yourself something for today").
  - The text never goes to the model until it has become a memory.
- **Push:** if push is on, one notice on the day ("A letter you sealed has opened"). It shares the one-a-day push slot and
  quiet hours (`dispatchPush`). It never shows any of the letter's words.
- **The Sunday recap:** in "kept" a letter that opened that week shows as "A letter from 31 Dec 2026 opened". Only the
  date shows, never the letter's text, because the recap can be sent to Telegram. Its title shows once it is a memory, as
  for any kept memory.
- **Never shaming:** a letter never "expires" or "goes stale". It can wait unread for years. Nothing counts your letters
  for you, beyond the date list in Settings.

## 4. "Send this forward" (an existing memory)

The plan says "seal a memory to a date". That could also mean taking a memory you already have and sending it forward.
- **What I'd build:** on a memory's own card, **Send this forward** picks a date. On that day the memory comes back as a
  capsule-style trace, "You asked to see this again today", and you read it in the same sheet.
- **What it does not do:** hide the memory until then. It stays in the galaxy and everywhere else. Hiding a memory you
  already have would bring back the 211-place problem in §2.
- It uses the same table with a `node_id` instead of text, and the same limits.

## 5. Build

**Server:**
- Table `time_capsules`, one row per letter:
  - `id`, `space_id`
  - `body` (null for a sent-forward memory), `node_id` (null for a letter)
  - `sealed_at`, `opens_day`
  - `state`: sealed, waiting, read or thrown away
  - `opened_at`, `read_at`
  - `memory_id`: the memory it became
  - `line_id`: your line
- The table is additive (`schemaSql` + `migrateSchema`), goes in the backup list and is removed on account deletion. Its
  backup version is the next free one on the crew board (v26 today), claimed when the build starts.
- The letter's body is in your own data export: it is your writing.
- `server/src/capsules/capsules.ts`:
  - seal, list (dates only), move, open now, throw away.
  - `due()` for the traces list.
  - `read()`: turns the letter into a memory with `captureMemory(…, { occurredAt: sealed_at, tags: ["capsule"],
    countsForCard: false })`. The streak was already counted on the sealing day.
  - `read()` is idempotent: a retried read never makes two memories or pays twice.
- Routes:
  - `POST /api/capsules` (seal)
  - `GET /api/capsules` (the date list)
  - `PATCH /api/capsules/:id` (move)
  - `POST /api/capsules/:id/open-now`
  - `POST /api/capsules/:id/read`
  - `DELETE /api/capsules/:id`
  - Each one validates with zod and is scoped by `space_id`.
- `GET /api/traces` gains the day's due capsules as their own kind, so the web has one list.
- The minute tick turns sealed into waiting at 06:00 local and sends the push.

**Shared:**
- Capsule constants (7 days, 10 years, 50, 3 a day, 06:00).
- Types, and the opening-date helper, shared so server and web agree.

**Web:**
- The Add panel choice.
- The Settings list.
- The seal's look on the traces sheet (shape + words, never colour alone; under reduced motion the seal fades open with no
  flight).
- The Observatory line.
- `GUIDE_TOPICS` gains "How do sealed letters work?".

## 6. Done when

- Tests:
  - a sealed letter never appears in `/api/graph`, search, chat context, recall, scout or the recap;
  - it opens on its local day across a time-zone change and summer time;
  - open now / move / throw away;
  - limits;
  - a retried read makes one memory and pays once;
  - nothing crosses brains;
  - account deletion removes it.
- The reading sheet's seal is checked frame by frame against scroll, with both motion settings.
- Looked at on phone and laptop sizes: Add, Settings, the sheet, the Observatory line.

## 7. Needs the owner (answered 2026-12-31: all six approved)

1. **Not a memory until read (§2).** My pick. The other way, a hidden memory, means a filter in 211 places, so I'd avoid it.
2. **"Send this forward" (§4):** build it in this slice, without hiding the memory? My pick: yes.
3. **The limits:** 7 days to 10 years, 50 sealed, 3 a day, opening at 06:00 local. My picks.
4. **Pay:** nothing to seal, a trace line's pay for a line after reading, no capture pay when it becomes a memory. My pick.
5. **Soumaya mentions it once on the day,** in her own voice, without its words. My pick: yes.
6. **Throwing one away:** gone for good, with no reading first. My pick: yes, since a letter you choose not to read is yours to
   decide.

## 8. What it is in the story

The lore already has this exact act, so a capsule should be *that*, not an app feature with a fantasy skin.
- **The Quiet** (the Archive) is "a place where a thing can be set down without being erased. Rest is not erasure."
  (`DRAFT_1`).
- **The Archivist** "sorts what people set down and refuses to read any of it." Her line is "What is set aside is not
  forgotten — only kept." (`DRAFT_3`, `npcs.ts`).
- **The Folded Letter** is the permission to keep something without opening it (`LORE_CANON.md`). **Bennu, the Sealed
  Sample**, is its echo in the sky (`DRAFT_9`).

**So a sealed letter is something you set down in the Quiet, and the Archivist keeps it unread until its day.**
- The privacy rule (§2: nothing can read it) is her rule in the story. She has never read anything set down with her.
- Her refusal to read is why Soumaya doesn't know the words either.

| Where | Plain app words (approved) | Story words (proposed) |
| --- | --- | --- |
| Add | Seal it for later | **Set it down in the Quiet** |
| After sealing | "Sealed until 4 July 2027. You won't see it until then." | "The Archivist has it. She won't read it, and neither will you, until 4 July 2027." |
| The list | Settings → Sealed letters | **The Book → "Set down"**, a page of alcoves, each one shown only by its date (see §9.1) |
| Opening early | Open it now | **Ask for it back** |
| Throwing away | Throw it away | **Take it back unread**, which ends it for good. The words say plainly that it is gone, because this one really is erased, unlike rest in the lore. |
| The seal | A closed seal of opal light | **Her wax seal**: a plain disc. If you hold the Disc of Smooth Wax from the Folded Letter road, it carries your press. |
| Observatory | "A letter you sealed on … has opened." | "The Archivist has brought back what you set down on 31 Dec 2026." |
| Reading sheet | The seal loosens as you read | The same, then "It was kept. Now it's a memory again." |
| Soumaya on the day | "You left yourself something for today" | "The Archivist came by. She has something of yours." |
| The Sunday recap | "A letter from 31 Dec 2026 opened" | "The Archivist returned what you set down on 31 Dec 2026" |
| Push | "A letter you sealed has opened" | "Something you set down in the Quiet has come back" |
| Send this forward | "You asked to see this again today" | **Give it to the Archivist for a while**. On the day: "She brought it back, as you asked." |

**It also gives the Quiet world something real to hold.**
- In Quiet/Archive, each letter you have set down is one small lit alcove along the threshold: no label, no count, no date.
- On its day the alcove stands open and empty, like the Archivist's own open alcove (`sight.open-alcove`).
- This is presentation only, read from the same table, and never shows a word. It is optional (§9.3).

## 9. What this changes in the approved spec (needs the owner's OK)

1. **The list moves from Settings to the Book**, as a "Set down" page. Settings is outside the story, and the Book is where
   the lore keeps what is yours. It is the same list: dates only.
2. **A third kind of date: "When this Journey ends".** The letter opens on the day you mark that Journey done (Vision 2.0:
   everything belongs to a Journey). If the Journey is deleted, the letter opens that day instead of being lost. (The app stores no birthday, so a
   birthday is just a date you pick.)
3. **Alcoves in the Quiet** (above). It can be left for later without harm.
4. **The words** in the table above replace the plain ones everywhere.

Nothing about the rules, privacy, limits or pay changes.

## 10. Built (2026-12-31)

- **Server:**
  - `capsules/capsules.ts` and `/api/capsules`: seal, list, waiting, move, open-now, read, line, delete.
  - Table `time_capsules`, backup v26, account deletion.
  - The minute tick brings things back (Inbox source "quiet", and a push).
  - Soumaya's context: only on a day something came back, and only its date.
  - The recap's "kept" line.
  - `captureMemory(…, { pays: false })`, so a read letter pays nothing twice.
- **Web:**
  - Add's "Set it down in the Quiet" (`QuietSeal.tsx`).
  - A memory's "Give it to the Archivist for a while" (`GiveToArchivist.tsx`, in `NodeInspector`).
  - The Book's "Set down" page (`BookSetDown.tsx`).
  - The traces sheet reads capsules with her wax seal (`TraceSheet kind="capsule"`).
  - One Observatory line, a guide topic, and the Inbox label.
- **Tests:**
  - `timeCapsules.test.ts` (15). It includes a scan of every table for the letter's words: found nowhere until read, then
    found in the memory. That second check proves the scan works.
  - `TimeCapsules.test.tsx` (4).
- **Not built (§9.3, left for later as the spec allows):** the alcoves in the Quiet/Archive world.
- **Dropped, on purpose:** "In a year" and "This day next year" were the same date, so there is one choice, "This day next
  year".
- **Day boundaries:** every date choice counts from the brain's own today, which the server sends with the list (King's
  deep pitfall register, CONT-4: never the device's day). The device's day is used only until that answer arrives.
- **Owner's living-UI directive (2026-12-31, "no static screens"):** the Set down page is still a plain list. Making it a
  living surface belongs with the Quiet alcoves (§9.3). Under the 2026-12-31 production rule, that work's plan must give the four specs
  per asset (clean asset, animation layer, length, interaction) before anything is built.


## 11. Art list (2026-12-31): animate what exists

Status: **#2 made and kept by the owner (2026-12-31); the rest proposed.** The loop is on the Book's Set down page (`PanelScene.tsx`), files in `packages/web/public/panels/set-down/`.
- Owner, same day: the cards are dark glass so the painting shows through, and the figure moves when a letter is opened or asked for back
  (`alcove-act`, 4.3 s): he walks to the alcove and rests a hand on the still-folded letter. A second clip the owner said yes to
  (kling-video-v2_5, 10 s, 720p, 30 credits, started from the loop's own first frame; seconds 1 to 7.5 used, at 1.5 times the speed). The
  letter opens when he has moved, on "Open it now", or at once under reduced motion.
- Kept clip: `docs/lore/art/panels/set-down/alcove-loop.webm` (0.5 MB) / `.mp4` (0.5 MB), still `alcove-still.webp`. 1280×720, 5.9 s.
- Made with kling-video-v2_5, 10 s, 720p, no sound, 30 credits (9 left after). Only seconds 2 to 5 are used, played forward then back: the letter tips flat before that, and the
  second half filled with smoke and moved the figure's cloak.
- Owner's rules, same day: stills are always King's, Kling is for video only. And **major scenes need real movement and cinematic
  action**; a quiet loop like this one is for page backgrounds only.
The owner's rule: where art or a relic already exists, animate that art (as the Regard was made) instead of making new pieces.
Files below are the full-size originals in `docs/lore/art/`, matched by comparing pixels with the copy shown in the Book.

| # | Piece | Mark | Clean asset | Animation | Length | Interaction |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Her seal** (Add, and the reading sheet) | **NEW picture, brief below** | King's seal, cut out on a clear background, in three states | In code over the cut-outs, no clip: it must follow the reading position exactly, which a playing clip can't | Press: about 1.5 s. Loosening: as long as you read | Press to set down. It loosens as you scroll, and holds when you stop |
| 2 | **The wall of alcoves** (the Book's "Set down" page) | **Animate the existing art** | `sight-open-alcove-v2.png` (2048×1152, in the Book as `sight.open-alcove`) | One Kling image-to-video loop: the lamp in the open alcove breathes, mist drifts, blank tags stir. The hooded figure and every closed door stay still | 10 s, seamless; the painting is the still under reduced motion | Your set-down dates sit over it; tapping one opens its choices |
| 3 | **Codex background** (already asked of King: "the Quiet Archive's alcoves") | **Reuse #2** | same clip, darker wash | none extra | same | none, a background |
| 4 | **Lit alcoves in the Quiet world** (§9.3) | **Built in code**, using #2 as the look | none to generate | lamp glow in code; steady under reduced motion | continuous | Fly to one; on its day it stands open |

**Not used, on purpose**
- **The Disc of Smooth Wax** (`obj-fold-wax-v1.png`): the owner says it is not it (2026-12-31). Nothing is animated from it, and it
  is not the seal. It stays in the Book until King's replacement is picked.
- **The Unopened Fold** (`relic-unopened-fold-v1.png`) and **Still Folded** (`sight-fold-letter-v2.png`): the lore never opens that
  letter. Showing it open for a capsule would answer a question the story keeps closed.
- **A Shelf of Kept Letters** (`sight.fold-shelf`): several of its thumb presses read as small footprints with toes. Worth a repaint before
  it is used anywhere bigger.

**Cost:** one clip (#2). The Regard's 10 s clip cost 30 credits, so about the same is likely, but the real price is only known at
the time. The balance read on 2026-12-31 is 39, which covers one try. The phone version is a crop of the same clip, not a second one.

**Brief for King, #1, the Archivist's seal**
- What it is in the story: she gives you a plain seal and "will not ask which". It is smooth and unmarked. It keeps a thing closed without
  anyone having read it.
- Why the last ones miss (Claude's reading, not the owner's words): a big flat disc held up in a glove reads as a coin, a biscuit or a
  button, and the glove is the subject. It should read as a seal at a glance, on the letter it closes.
- Paint: a small pool of wax pressed over the fold of plain blank paper, uneven at the rim, softly lit by one lamp, unmarked. The Book's painted
  look. No hand, no figure, no writing, no symbol, no initials.
- Four takes to choose from, 1:1, at least 1536 px.
- Then, from the picked take, clean cut-outs on a clear background, same light and same framing: (a) whole, (b) one edge lifted, (c) come away
  in one piece, not broken. Coming away whole matters: nothing is damaged by waiting.
- The same picked take, painted as a scene, replaces the Book's Disc of Smooth Wax picture. The entry's words do not change.
