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
