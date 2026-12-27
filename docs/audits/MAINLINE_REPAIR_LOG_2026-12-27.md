# Soumaya mainline repair log — 2026-12-27

A fresh repair branch was created from current `main` to avoid carrying the 108-commit divergence and overlapping Muse work from the older repair branch.

**Branch:** `codex/soumaya-mainline-repairs-2026-12-27` (based on current main at branch creation).

## Applied low-risk correction

- Current-main `packages/server/src/telegram/bot.ts` showed the malformed `/link` usage example using `hunter2`, shorter than the eight-character new-account minimum.
- Replaced it with `hunter222` and added a regression test asserting the malformed-command response contains the valid-length example and does not create a link.
- Commits: `037697b` (source), `3a7a42e` (test).

**Status:** source and test committed; test has NOT been executed. This is not a verified fix.

## Security work deliberately not rushed

The Telegram private-chat restriction is not a safe one-line change: the existing link table has no chat-type column, and proactive digests enumerate every stored link. Rejecting group updates alone would not stop scheduled messages from being sent to pre-existing group links. A safe repair needs a coordinated migration/review of existing links and digest recipients.

Likewise, replacing direct passcode authentication with durable rate limiting or one-time link codes requires a cross-instance design, expiry, replay protection, recovery, and abuse tests. These are retained as security work, not patched with process-local counters.

The older repair branch remains separate and is not merged into this mainline repair branch.


## Telegram private-chat isolation — implemented, awaiting execution

The earlier source review confirmed that a group/supergroup update could create a brain link, and the daily digest sweep enumerated all links without knowing the destination type. This was a real privacy boundary defect, not merely a UI issue.

Changes on this branch:

- Telegram update handling now fails closed unless `message.chat.type === "private"`. Group, supergroup, channel, and missing-type updates are ignored without replying or linking.
- `telegram_links` now records `chat_type`; fresh schema defaults to `unknown`.
- Existing installations receive an additive migration that marks all pre-existing links `unknown`. They are not presumed private.
- Telegram link reads and digest enumeration include only rows explicitly marked `private`. Thus legacy group destinations cannot receive future proactive digests.
- New links are only written as `private` after the handler has validated Telegram's chat type.
- Regression coverage added for group/supergroup rejection, missing chat type, legacy migration, exclusion of unknown links from lookup/digests, and successful private linking.
- Existing Telegram test fixtures were updated to model Telegram's private-chat type.

**Important user impact:** Existing Telegram links will need to be re-linked by sending `/link` in a direct private conversation with the bot. Their old links are intentionally not trusted. The underlying brain data is not changed or deleted.

**Not yet verified:** No test runner, typecheck, or production migration has been executed in this session. The migration is additive and idempotent by column-presence check, but it still requires test execution and a backup-backed staging verification before deployment.

Relevant commits:
- `2d6012c` schema default
- `d09168f` legacy-link migration
- `92de294` private-only repository reads/writes
- `68522d2` incoming update guard
- `4f48787`, `f4fa64c`, `f8f29ea`, `c043af8`, `9da130a`, `cce71b3` test fixture and regression coverage
- `0157441`, `70d9b2d` migration and fail-closed tests

### Remaining Telegram authentication work

The direct `/link name passcode` flow still invokes `SpacesRepo.authOrCreate` from the webhook. The general API/IP limiter is not a durable per-chat/per-account failed-authentication policy. The next safe step is a persistent, transactionally updated attempt ledger with bounded retention and explicit retry-after behavior; avoid process-local Maps because the service may run multiple instances. The one-time-code replacement remains a separate design because it must coordinate web-session issuance, expiry, replay protection, and recovery.


## Persistent Telegram /link throttling — implemented, awaiting execution

- Added `telegram_link_attempts`, keyed by Telegram private chat ID (the caller), not by the requested brain. This prevents cycling usernames to evade the per-caller limit and avoids locking another user's brain.
- Attempts are reserved atomically in SQLite **before** passcode verification/scrypt work, so concurrent requests share the same counter across processes using the database.
- Policy: five attempts in a 15-minute window; the fifth is allowed but starts a 30-minute cooldown for subsequent attempts. Successful authentication clears the caller's counter.
- Stale attempt rows older than 24 hours are removed during reservation; an index supports bounded cleanup.
- A blocked caller receives a retry-after estimate. The counter is not cleared by a failed passcode.
- Added tests for the threshold, cooldown, successful-auth reset, rolling-window reset, and stale-row cleanup.

Relevant commits:
- `dc138b7` persistent attempt guard
- `a3b50e0`, `211b8c9` database table and cleanup index
- `4cb7359` webhook integration
- `f1e3c69` stale-row retention
- `39836ca`, `e23dadc` throttling regression coverage

**Verification remains outstanding:** no Vitest run, TypeScript check, or deployment migration has been executed. The existing general API limiter remains an additional outer control; this new limiter is scoped to private Telegram callers. It does not replace the planned one-time web-to-Telegram linking flow, and it does not remove the passcode text from Telegram's message history.


Persistent throttle implementation details:
- The limiter is applied to every syntactically valid private-chat `/link` attempt before calling `authOrCreate`; malformed usage does not consume an authentication attempt.
- A successful login/registration clears the caller's attempt row. Wrong credentials and curated registration errors retain the attempt.
- The reservation transaction writes before the expensive password verification, serializing concurrent reservations through SQLite.
- Regression tests exercise the exact 30-minute retry duration. Test execution is still pending.
- Commits: `dc138b7`, `a3b50e0`, `211b8c9`, `4cb7359`, `f1e3c69`, `39836ca`, `e23dadc`, `d95a865`, `4002138`.
