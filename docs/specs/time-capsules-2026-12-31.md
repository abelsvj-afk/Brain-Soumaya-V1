# Time capsules (step 2 of the gamification plan, fourth slice)

Status: **proposed 2026-12-31, waiting on the owner. Nothing is built until approved.**

Sources:
- "No time capsules" and "Where the two differ" in `GAMIFICATION_PLAN_DUET_2026-12-30.md`: a capsule is a kind of trace,
  so there is one way to meet an old memory, not two.
- `docs/specs/traces-of-her-2026-12-30.md`: it names capsules as the fourth slice, after "a private setting on memories".

Depends on: traces of her being merged. Capsules reuse its reading sheet and its Observatory line. That build is on
`claude/traces-of-her-build` in another session.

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

## 7. Needs the owner

1. **Not a memory until read (§2).** My pick. The other way, a hidden memory, means a filter in 211 places, so I'd avoid it.
2. **"Send this forward" (§4):** build it in this slice, without hiding the memory? My pick: yes.
3. **The limits:** 7 days to 10 years, 50 sealed, 3 a day, opening at 06:00 local. My picks.
4. **Pay:** nothing to seal, a trace line's pay for a line after reading, no capture pay when it becomes a memory. My pick.
5. **Soumaya mentions it once on the day,** in her own voice, without its words. My pick: yes.
6. **Throwing one away:** gone for good, with no reading first. My pick: yes, since a letter you choose not to read is yours to
   decide.
