# Backup hardening (owner: "yes fix all", 2026-12-28)

No schema change, no inventory version change.

| # | Problem | Fix | Proof |
|---|---|---|---|
| 1 | A failed restore swap deletes the original database or its WAL (reproduced) | Roll back only what was actually moved; remove target files only if the new one was installed | Fault at each step keeps both files |
| 2 | A failed nightly backup waits a day | If the slot has no good attempt, retry hourly, at most 4 attempts per slot | Decision and scheduler tests |
| 3 | Nobody is told backups stopped | Hourly check; notice to the owner's linked Telegram once a day, and a warning when the owner opens the app, if the last good backup is over 26h old | Tests with fresh, stale and no history |
| 4 | A deploy migrates the database with no fresh copy | At boot, before any migration, a new commit takes a local snapshot (kept: 2). Never blocks boot; skipped if disk is short | Tests; real boot |
| 5 | A snapshot cut off by a crash stays on disk | Cleanup removes unfinished files from unfinished attempts; a complete database is left alone | Test |

Limit of 4: the snapshot sits on the same volume. It protects against a bad migration, not against losing the volume.
