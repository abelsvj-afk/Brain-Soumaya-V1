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


## Credential and session-model review — residual security finding

The next authentication review inspected the live login and request path rather than designing a Telegram code flow in isolation:

- `POST /api/space/auth` returns the raw space ID.
- The browser stores that ID in `localStorage` as `brain.spaceId` and attaches it as the `x-space-id` bearer credential on API requests.
- `requireSpace` accepts the ID whenever it resolves to a space row. There is no expiry, server-side session record, device session, or revocation check in this path.
- Passcode changes update only the scrypt hash and salt. The existing space ID remains valid; the source comment explicitly records this residual.
- Telegram's current `/link <name> <passcode>` sends the reusable login passcode through Telegram chat history. The bot's instruction to delete the message is not a security control and cannot guarantee removal from notifications, synced clients, or retained chat history.

**Finding SB-031 — P1: long-lived bearer credential has no revocation/expiry boundary.** Anyone who obtains a space ID can call every API route protected by `requireSpace` until the space is deleted. Browser localStorage also makes the credential accessible to any successful same-origin script execution. Changing the passcode does not invalidate a previously copied ID. This is not evidence that an attacker has obtained a credential; it is a weakness in the credential lifecycle.

**Finding SB-032 — P1: Telegram linking exposes a reusable passcode.** The direct `/link name passcode` path sends the same secret used for web login through a third-party chat system. The current delete-message reminder does not undo exposure.

**Safe remediation direction (not yet implemented):**

1. Replace the raw space ID with revocable, scoped sessions. Store only a hash of each session token server-side; include creation/last-use/expiry/revocation metadata and a per-space session listing/revoke path.
2. Keep the existing space ID valid only as a migration credential during a deliberately bounded compatibility period; do not silently invalidate all current devices without a recovery path.
3. Make passcode rotation revoke all sessions except the current explicitly confirmed session, or offer a clear “sign out other devices” action.
4. Add a web-authenticated, short-lived, cryptographically random Telegram link code. Store only its hash, bind it to one space, consume it atomically exactly once, expire it quickly, and rate-limit issuance and redemption. Telegram should receive only this one-time code, never the reusable passcode.
5. Define recovery, unlink/relink, multi-device, and brain-deletion behavior before migrating the existing Telegram link flow.

**Why no quick code patch was made:** the current API has no durable browser session model, and the UI's auth callback stores the raw space ID. Adding only a Telegram code endpoint would leave the primary bearer-credential problem untouched and could create a second authentication mechanism with unclear recovery semantics. This is a cross-cutting auth migration; it needs an explicit compatibility plan and dedicated tests before implementation.

Evidence reviewed on this branch:
- `packages/server/src/api/routes/space.ts` — auth response and passcode-change route.
- `packages/server/src/auth/spaces.ts` — scrypt verification and passcode rotation preserving the space ID.
- `packages/server/src/api/middleware.ts` — `requireSpace` accepts the raw ID as bearer credential.
- `packages/web/src/api/http.ts` — `brain.spaceId` localStorage storage and automatic `x-space-id` header.
- `packages/web/src/components/LoginScreen.tsx` — login obtains the credential through `authSpace`.
- `packages/server/src/telegram/bot.ts` — direct reusable passcode linking and deletion reminder.

No tests were run for this review. No production data or credentials were accessed.


## Rate-limit configuration hardening — SB-033

A focused API middleware review found a fail-open configuration edge case:

- The limiter previously converted `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, and `LLM_RATE_LIMIT_MAX` with raw `Number(...)`.
- A malformed nonnumeric override becomes `NaN`. Since every comparison such as `count > NaN` is false, the limiter would silently stop enforcing its ceiling.
- This affected the general API limiter and the tighter authentication/LLM ceilings. It required a bad deployment setting to trigger; no evidence was found that the live environment currently contains one.

**Fix committed:** introduced `parsePositiveInt`, which accepts only positive safe whole numbers and otherwise falls back to the boundary's established safe default. Applied it to the general limiter, auth limiter, LLM limiter, and limiter window. Added regression assertions for nonnumeric, zero, fractional, valid string, valid number, and NaN inputs.

Commits:
- `651b4ff` middleware parser and fail-safe limiter defaults
- `5e2a967` auth/LLM environment override validation
- `7332725` regression tests

**Verification:** tests were added but not executed. No typecheck/build was run. The limiter remains process-local and therefore is not a distributed rate limiter; that separate scaling limitation remains open.

- Follow-up source inspection caught and corrected an over-escaped digit pattern in the new parser before closing this chunk; the final source uses the intended decimal-digit check. Correction commit: `f238f33`.


## First-brain legacy ownership census — SB-034

The first account registration transaction transfers pre-multitenancy rows whose `space_id` is `legacy` to the first brain. The explicit transfer list had fallen behind the schema: **17 tables** still declared `space_id DEFAULT 'legacy'` but were absent from the transfer list. Affected tables included corrections, episodes and episode enrichment, user model, push subscriptions, inbox notifications, and several newer activity/continuity tables.

Impact: on a database where the first brain had not yet been registered, rows inserted into those tables using their schema default could remain attached to `legacy` after the original data was claimed. That can make records appear missing from the owner's brain and leave orphaned legacy rows. This finding does not establish that production currently has such orphaned rows.

**Fix committed:** added all 17 omitted legacy-default tables to the first-brain claim transaction and renamed/exported the list as `LEGACY_CLAIM_TABLES` to make its purpose explicit. Added a schema-driven regression test that checks every table's actual SQLite `space_id` default against the transfer list. This prevents future schema additions from silently escaping the census.

Commits:
- `ae09940` add omitted legacy-default tables to first-brain claim
- `d4ed635` add schema-driven regression test

**Verification:** the regression test was added but not run. No live database migration or production data mutation was performed. Tables whose `space_id` is required with no legacy default were not automatically added; those require separate evidence that historical rows can legitimately use the legacy owner.


## Owner-prioritized repair pass — 2026-12-27

Work was paused on new audit findings to correct four issues identified during review.

1. **Backup manifest inventory:** added `telegram_link_attempts` as an included `may-be-empty` application-state table and advanced the pinned inventory to v12. Without this entry, the strict manifest census rejects backups because the new throttle table exists in the database but is absent from the inventory.
2. **Legacy Telegram link migration:** existing positive `chat_id` values are classified as `private`; zero/negative IDs remain `unknown`. The reconciliation runs on every startup and rewrites every row from its ID: positive IDs become `private`; zero/negative IDs become `unknown`. This also repairs databases that already ran the earlier fail-closed migration and corrects any incorrectly classified non-positive row. Regression coverage checks positive, zero, negative, and previously migrated rows.
3. **Rate-limit test syntax:** replaced literal escaped `\\n` sequences in `healthRateLimit.test.ts` with actual source line breaks.
4. **Telegram test fixtures:** updated valid Telegram test updates to include `chat.type: "private"`, and updated every direct `TelegramLinksRepo.link()` test call to pass `"private"`. The two intentional negative security fixtures remain negative: one sends a group/supergroup type, and one omits `chat.type` to verify fail-closed behavior.
5. **Backup regression assertions:** updated the backup inventory test for 158 named / 157 included tables and inventory version 12, asserted that `telegram_link_attempts` is in the manifest with a zero-row count, and updated the verifier's expected checked-table count to 157. Corrected the inventory header and current totals while preserving historical v10 totals.

The December 26 repair branch was not merged or cherry-picked. In particular, no `Graph3D.tsx` changes were brought across; the reported hook-order violation remains excluded from this branch.

**Verification status:** source and regression tests are committed, but Vitest, typecheck, build, backup-manifest execution, and a database migration run have NOT been executed in this environment. Do not treat these repairs as runtime-verified or deploy them solely on the basis of source inspection.

Relevant repair commits include:
- `98b0c64` backup inventory v12
- `e77f0a8`, `6533b09`, `24a589b` backup inventory/manifest regression assertions
- `1b2bbc2`, `9e90e5c`, `838fd87` inventory documentation/version totals
- `1e7ab26`, `eef1170`, `7b377bb`, `3169ee4` legacy Telegram-link migration
- `df4866a`, `3c2a33e` rate-limit test line-break repair
- `21d85c1`, `b6d0ec2`, `0242d3e`, `22687b6` migration regression coverage
- `839d257`, `718ca3e`, `43c3978`, `2299ad7`, `ba5f489`, `6d6d38f`, `5ef0c8a` Telegram test fixture corrections


## Approval recovery tenant-isolation repair — 2026-12-28

Implemented on `codex/approval-sweep-tenant-fix-2026-12-28` from main base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`.

- `1570fcc` — scope approval recovery to its originating space.
- `01b323b` — bind denial transition to the approval's space.
- `e914992` — add two-space recovery regression test.

The sweeper now filters stale pending and stale executing rows by `tc.spaceId`; terminal-row pruning is space-local. `executeApproval` rejects an approval whose `space_id` differs from the supplied ToolContext before claiming it. Claim, retry, success, failure, confirm, deny, expiry, and sweep-recovery state updates include space predicates. The regression test creates a stale capture_memory approval and an expired pending approval in tenant B, verifies tenant A's sweep cannot execute or expire either one, then verifies tenant B can recover and expire its own rows without copying the private text into A.

Static diff review completed, including SQL placeholder/argument alignment. **No tests, typecheck, or build were executed** because no executable local clone/runtime was available. Do not mark verified or gate-green. Main advanced four commits to `4f0ea1b029cd8639ef8c6d565387b4b324f19d2f` after this branch was created; compare shows no overlapping paths with the two changed files. Branch is 3 ahead / 4 behind; no rebase/merge attempted. No PR, merge, deployment, Actions, or backup inventory changes.

Next: separately address web_lookup's read/write misclassification and target ownership check, then complete the edge-query scoping and push SSRF repairs. Reread crew board and compare main before the next branch update.


## Web lookup approval and edge write-boundary repair — 2026-12-28

Implemented on `codex/approval-sweep-tenant-fix-2026-12-28`:

- `af377b7` — EdgesRepo.create() now requires positive safe-integer IDs and verifies both live endpoints belong to the repository space before inserting.
- `5f1516a` — celestial regression now asserts repository rejection, then injects a deliberately malformed legacy row via raw SQL to retain the graph-read isolation test.
- `6096f04` — conversational AGENT_TOOLS marks `web_lookup` as a write, so the agent loop requests owner approval. The background detector/router path is unchanged for explicit lookup memories.
- `8752229` / `9b77e3c` — webLookupTool validates a positive safe-integer node ID and verifies target ownership before the provider call; revalidates after network/embedding awaits; debits Fuel and writes note+edge in one SQLite transaction; returns a controlled failure if persistence rolls back.
- `decd519` / `5198953` — tests cover write classification, foreign target rejection before provider/Fuel/DB work, and rollback of Fuel/note if edge persistence fails.

Static diff reviewed. All inspected production EdgesRepo callers use same-space IDs or explicit validation; the only intentionally malformed repository fixture was moved to raw SQL. **No tests, typecheck, or build executed** because there is no executable local clone/runtime available in this session. Do not mark gate-green. Current main is `4f0ea1b029cd8639ef8c6d565387b4b324f19d2f`; its four commits since our branch base modify scout/auth/backup files and do not overlap the seven changed paths. Branch is 11 ahead / 4 behind; no rebase/merge attempted. No PR/merge/deploy/main/Actions/backup change.

Next: scope all remaining edge consumers (multi-hop traversal, guide, persona, maintenance, lore, endpoint cleanup) and then finish push SSRF hardening. Reread board and compare refs before any further update.


## 2026-12-28 — Cross-space graph-edge integrity hardening

### Root cause and impact
The `edges` table's foreign keys prove only that `source` and `target` node IDs exist globally. They do not enforce that both nodes share the edge row's `space_id`. The earlier web-lookup path accepted a model-selected node ID and could therefore persist a malformed row (edge tagged to space A but pointing to a node in space B). Filtering only `edges.space_id` was insufficient: malformed rows could leak foreign labels/content into agent context and person/identity evidence, or contaminate degree, orphan, maintenance, and recommendation calculations.

### Changes on `codex/approval-sweep-tenant-fix-2026-12-28`
- Added idempotent SQLite BEFORE INSERT and BEFORE UPDATE triggers in `bootstrapSchema()` in `packages/server/src/db/client.ts`. Both require source and target node rows to have `space_id = NEW.space_id`. The trigger runs on every database bootstrap, including existing volumes. No new table, migration version, or backup inventory claim.
- Strengthened `EdgesRepo.create()` (prior chunk) and now `exists()`, `all()`, `within()`, and paged edge reads to require same-space endpoints.
- Changed multi-hop traversal API to accept an explicit `spaceId`; recursive CTEs validate both endpoints. Updated chat, memory search, graph service, synthesis, and tests.
- Added endpoint ownership checks to GraphService degree/insight enrichment, guide link counts, persona degree, lore neighbors, game-session neighbors, entity lookup, prepare-me context, people interaction profiles/summaries, identity evidence, inquiry suggestions, lens linked-to/orphan predicates, cognitive support/degree calculations, idea backers/merge paths, constellation membership, candidate pruning, travel links, entity timelines, chart discovery, brain stats, digest evidence, task-creator lookups, maintenance/research-priority/sector-vibe context, API node neighbors, and world-path validation.
- Hardened merge/erase behavior: people/idea/dedup merge paths discard malformed rows touching the merged-away node before rewiring; `NodesRepo.delete()` and `forgetSource()` clear every edge referencing the globally unique node ID before physical deletion.
- Added regression coverage for raw trigger INSERT/UPDATE rejection, malformed legacy edge filtering in repository/GraphService reads, multi-hop traversal, game/entity lookup, guide, persona, people profile, identity evidence, lenses, and maintenance calculations. Legacy-corruption fixtures drop the guard only in isolated in-memory test DBs after the trigger assertion.

### Verification and limits
- Source and test edits were reviewed through GitHub file reads and commit/compare metadata.
- Tests, typecheck, build, migration/bootstrap runtime, and live-database scan have NOT been run. The earlier local clone attempt failed because the environment could not resolve GitHub; no GitHub Actions were used.
- Triggers prevent new malformed rows but do not retroactively delete existing rows. Read paths now filter them; selected merge/erase paths clean them. A production data scan/cleanup still needs an approved runtime or maintenance path.
- Current branch comparison: 104 ahead / 8 behind main, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. Main changed `schemaSql.ts`; the trigger DDL was moved to `db/client.ts` bootstrap to avoid that conflict. No rebase/merge/PR/deploy/main write.

### Next
1. Finish a last raw-edge SQL census for any remaining readers/writers outside the reviewed modules.
2. Continue the separate push-subscription outbound URL/SSRF assessment and guest-role authorization review.
3. Run focused regression tests, full Jest suite, lint, typecheck, and build when a verified execution environment is available. Preserve no-Actions policy.


## 2026-12-28 — Push SSRF hardening, subscription ownership, and guest-role finding

### Push endpoint SSRF hardening
- Confirmed `web-push@3.6.7` is pinned in `package-lock.json`. Inspected its tagged `src/web-push-lib.js`: `sendNotification` constructs a Node HTTPS request, passes the supplied `https.Agent`, and does not implement redirect following.
- Added `packages/server/src/push/endpoint.ts`:
  - Require HTTPS and standard port 443; reject credentials, fragments, IP literals, and local/special-use hostname suffixes.
  - Resolve all A/AAAA answers; reject if any answer is not a public address or its reported family disagrees with `isIP`.
  - Reject private, loopback, link-local, carrier-grade NAT, multicast, reserved, benchmarking, and documentation IPv4 ranges; reject non-global IPv6 and special-use/documentation/transition ranges.
  - Pin the HTTPS Agent's DNS lookup to one vetted address while preserving hostname-based TLS verification; refuse any lookup for a different hostname.
- `push/service.ts` now validates/resolves/pins at send time (not just subscription time), passes the pinned Agent to web-push, and uses a 10-second socket timeout. This closes the time-of-check/time-of-use DNS-rebinding gap.
- `push/routes.ts` and `PushSubscriptionsRepo.upsert` also enforce the synchronous URL policy, so unsafe endpoints cannot be stored through the public route or repository API.
- Added `push/endpoint.test.ts` coverage for URL policy, reserved/private IPs, mixed DNS answer rejection, and DNS pinning; expanded push route/service tests for private-IP rejection.

### Cross-space push endpoint ownership
- The endpoint column is globally unique, but prior `ON CONFLICT(endpoint)` behavior allowed any authenticated space that knew another space's endpoint to replace its keys and transfer ownership.
- Changed the conflict update to apply only when `push_subscriptions.space_id = excluded.space_id`. Cross-space attempts now throw `PushEndpointOwnershipError`; the route maps this to HTTP 409 without exposing endpoint-owner details.
- Removed the repository's unscoped delete option. Dead-endpoint cleanup deletes only when both endpoint and current space match. It increments the prune count only if the row was actually deleted, protecting against reassignment races and avoiding false prune counts.
- Added repository and route regression tests for ownership conflict and preservation of the original owner's keys. Updated the send-race test to simulate a trusted concurrent reassignment directly in the test database and prove scoped cleanup leaves the new owner's row intact.

### Guest actor authorization — unresolved owner decision
- Repository search confirms `x-actor-kind` is consumed only by `packages/server/src/api/routes/gameEconomy.ts`; no server-issued guest credential, guest-session, invitation, or share-token issuance path was found.
- `requireSpace` authenticates only the `x-space-id` bearer token. A holder of that token can omit or change `x-actor-kind` and is treated as owner. Therefore the current guest read-only check is not an authorization boundary.
- Do not implement a speculative guest-token design without a product contract. Owner decision required: (A) add server-issued, revocable, scoped, expiring guest sessions with explicit issuance UX and tests; or (B) define that anyone possessing the space bearer token is owner-equivalent and remove the guest read-only promise.

### Verification and integration limits
- Source changes reviewed via GitHub connector; tagged web-push 3.6.7 implementation inspected. The repository is not mounted in the local execution environment. No Vitest, lint, typecheck, build, database bootstrap, or live DNS/send tests have been executed.
- Latest branch comparison: 127 ahead / 15 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. No rebase, merge, PR, main write, deployment, or Actions.
- Next: final consistency review of push changes/tests, finish the raw-edge SQL census, then arrange a verified test/integration path while preserving branch governance.


## 2026-12-28 — Final raw-edge SQL census and bootstrap-order correction

### Census results
- Re-read remaining direct SQL edge readers/writers across graph, maintenance, analysis, agent tools, API routes, repositories, and deletion paths.
- Confirmed same-space endpoint predicates on graph degree/overview/export, recursive traversal, game sessions, entity lookup, chart discovery, guide, persona, lore, maintenance/research priority, travel, people/identity/constellation, candidates, ideas, lenses/orphan, daily contact/digest, task creation, and graph statistics.
- Graph export selects only edge rows whose two endpoint IDs are in the caller's live node set; restore separately validates exported graph integrity.
- People/ideas/dedup merge flows remove malformed cross-space rows touching the merged node before rewiring. `NodesRepo.delete()` and `forgetSource()` clear edges by globally unique node ID before physical deletion.
- Added missing endpoint-space joins to the web-lookup dedup query and cognitive anchor-pruning query. Added deleted-node filtering to `EdgesRepo.exists/all/within` for consistency with paged reads.
- No remaining confirmed cross-space read leak found in this focused SQL census. This is not a proof of all application behavior; test and runtime verification remain necessary.

### Bootstrap compatibility correction
- The edge guard initially lived inside `bootstrapSchema()`, before `migrateSchema()`. SQLite allows a trigger body to reference a missing column at creation time but fails when the trigger fires against an old table shape. Reproduced this behavior with SQLite.
- Moved trigger creation to exported `installEdgeGuards()`, called by `createDb()` immediately AFTER `migrateSchema()`. The guard now safely references `nodes.deleted_at` and requires both endpoints to be same-space, live nodes. This supersedes the earlier log statement that the trigger was installed inside `bootstrapSchema()`.
- Extended the pre-existing-volume migration test to assert that the `deleted_at` column exists and the insert guard is installed after startup migration.

### Verification and outstanding risks
- Source and test files reviewed through GitHub connector; SQLite trigger-order behavior reproduced independently with an in-memory SQLite database.
- No Vitest, full suite, lint, typecheck, build, full application startup, or live DB scan has been run. The repo is not mounted in the local execution environment.
- Legacy malformed edges are filtered by the reviewed reads and cleaned in selected merge/delete paths, but there is no deployment-wide cleanup yet.
- Guest actor auth remains an owner decision (see prior section). Push SSRF and endpoint ownership fixes are authored but not executed.
- Current branch comparison: 134 ahead / 15 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. No rebase, merge, PR, main write, deployment, or GitHub Actions.


## 2026-12-28 — Additional push, world-proposal, and browser hardening

- Made push subscription upsert atomic across the endpoint-conflict statement and owner re-read using a SQLite transaction. Cross-space conflicts still roll back and leave the original subscription untouched.
- Bounded repository-level push endpoint strings to trimmed URLs of at most 2,048 characters, matching the route schema; added endpoint test cases for whitespace and overlength values.
- Replaced the remaining production `innerHTML` sink in `packages/web/index.html` boot-recovery UI with explicit DOM node creation and `textContent`. The dynamic recovery reason can no longer be parsed as markup. Follow-up GitHub file read confirmed the file has no `innerHTML` reference.
- Added `space_id` predicates to all world-proposal status transitions (reject, defer, approve, fail, apply, undo), even though each path already scoped its initial read. Added a regression test proving another space cannot decide a private proposal.
- Adjusted the pinned HTTPS agent callback type to use structural DNS callback types rather than relying on an unexported Node `LookupFunction` type alias; this reduces typecheck risk with the pinned Node 25 typings.
- No tests/typecheck/lint/build were run. Current branch compare: 143 ahead / 15 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. No rebase, merge, PR, main write, deployment, or Actions.


## 2026-12-28 — First-brain registration race and bootstrap exposure

### Race correction
- `SpacesRepo.authOrCreate()` previously computed `isFirst = this.count() === 0` before its SQLite transaction. Two concurrent registrations could both observe zero spaces and both take the first-brain path, bypassing reserved-name checks and racing the one-time legacy-table claim.
- Moved the second gamerTag lookup, first-space count, new-account validation, insert, and legacy claim into a single `BEGIN IMMEDIATE` transaction (`transaction().immediate()`). Existing-account login remains a fast path; the gamerTag is rechecked after acquiring the write lock so a concurrent registration of the same tag resolves to login-or-wrong-passcode rather than duplicate insertion.
- This makes first-brain selection and legacy claim serialization atomic. It does not require a new table or backup inventory change.

### Separate unresolved bootstrap exposure
- The first account remains publicly creatable. HTTP `POST /api/space/auth` is open (IP rate-limited), and Telegram `/link <name> <passcode>` calls the same `authOrCreate()` and creates a new brain when the name does not exist. Telegram's failed-attempt guard clears on success, so it is not a first-account/invitation gate.
- If a migrated deployment has zero rows in `spaces` while legacy rows remain under `DEFAULT_SPACE`, any person who reaches either registration path first can create the first brain and claim the legacy data. `OWNER_SPACE_IDS` cannot protect this initial step because it requires the new space ID to already exist.
- Owner decision required: introduce a one-time bootstrap secret / invite-only first-owner flow, or explicitly accept open first registration and the legacy-claim race-to-first-user risk. Do not invent a new secret contract or silently lock out first-run users without approval.

### Verification and branch state
- Source review confirms the HTTP route and Telegram `/link` both call `authOrCreate()`; `OWNER_SPACE_IDS` is only a progression exemption after account creation.
- No tests/typecheck/lint/build run. Latest branch comparison: 145 ahead / 18 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. No rebase, merge, PR, main write, deployment, or Actions.


## 2026-12-28 — Authentication input-boundary consistency

- Added repository-level input validation in `SpacesRepo.authOrCreate()`: gamerTag and brain name must each be 2–40 characters, and passcodes must be 4–100 characters. The existing-account login floor remains four characters for compatibility; new accounts still require eight. This mirrors the HTTP Zod contract and prevents Telegram `/link` from bypassing those bounds.
- Added Telegram regression tests for a 41-character username and a 101-character passcode.
- The separate first-brain bootstrap exposure remains unresolved: public HTTP auth and Telegram `/link` both permit new account creation when a name is new; if `spaces` is empty while legacy rows remain, the first successful registrant can claim them. Owner decision required for a one-time bootstrap secret/invite gate.
- No tests/typecheck/lint/build run. Current branch comparison: 148 ahead / 18 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. No rebase, merge, PR, main write, deployment, or Actions.


## 2026-12-28 — Mainline overlap inspection (integration blocker)

Compared `main` and `codex/approval-sweep-tenant-fix-2026-12-28` from merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. Main has 31 changed paths since the base; the repair branch has 66. Three paths overlap:
1. `packages/server/src/auth/spaces.ts`: main adds `RelicHoldingsStore` cleanup to brain deletion; this branch contains first-registration serialization and Telegram input validation but predates that cleanup. A naive branch merge could remove relic-holdings cleanup.
2. `packages/server/src/agent/tools/registry.ts`: main adds `searchSightingsTool` to the agent registry; this branch predates it. A naive branch merge could remove the new scout-search capability.
3. `packages/server/src/agent/__tests__/phase1.test.ts`: main adds the corresponding `searchSightings` tests and expects 29 approved tools; this branch adds edge-isolation/web-lookup tests and currently expects 28 tools. The two test sets need a deliberate combined reconciliation.

Do not merge or rebase as-is. Before integration, port main's RelicHoldingsStore deletion cleanup and searchSightings registry/test changes into the repair branch while preserving the new auth and edge-isolation tests, then re-run the complete suite. Current compare: 149 ahead / 18 behind main, same merge base. No PR, main write, merge, deployment, or Actions.


## 2026-12-28 — Case-insensitive username integrity

- `getByGamerTag()` uses `lower(gamer_tag)`, but the schema's `UNIQUE(gamer_tag)` uses SQLite's default case-sensitive collation. `updateProfile()` previously checked for a case-insensitive collision and then updated outside a transaction, allowing two concurrent profile updates to create case-only duplicate login names.
- Wrapped profile lookup, case-insensitive duplicate check, validation, and update in a SQLite `BEGIN IMMEDIATE` transaction.
- Added post-migration triggers `spaces_gamer_tag_nocase_insert_guard` and `spaces_gamer_tag_nocase_update_guard` to enforce case-insensitive uniqueness for direct SQL writers as well as the repository. They are installed after `migrateSchema()`, alongside the graph guards, so legacy schemas are migrated before trigger creation.
- Added tests for repository collision rejection, direct SQL INSERT/UPDATE rejection, and installation of the auth guard on a legacy-shaped database.
- Registration already uses `BEGIN IMMEDIATE` from the prior chunk, serializing first-space selection and rechecking same-tag registration under the lock.
- Existing case-only duplicates in a production database, if any, are not repaired by these triggers and require a read-only data scan before rollout. No live DB scan or tests/typecheck/lint/build have been run.
- Current branch compare: 154 ahead / 18 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. No rebase, merge, PR, main write, deployment, or Actions.


### Latest branch-status correction — 2026-12-28 6:30 AM ET
The latest compare is 155 ahead / 18 behind `main`, merge base `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. This ahead count includes prior branch history; it is not a count of new findings or fixes in this audit. The three overlapping mainline files remain `auth/spaces.ts`, `agent/tools/registry.ts`, and `agent/__tests__/phase1.test.ts`. No tests/typecheck/lint/build, PR, merge, main write, deployment, or Actions.
