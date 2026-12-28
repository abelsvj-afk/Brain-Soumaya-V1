# Soumaya mainline repair log — 2026-12-27

A fresh repair branch was created from current `main` to avoid carrying the 108-commit divergence and overlapping Muse work from the older repair branch.

**Branch:** `codex/soumaya-mainline-repairs-2026-12-27` (based on current main at branch creation).

## Applied low-risk correction

- Current-main `packages/server/src/telegram/bot.ts` showed the malformed `/link` usage example using `hunter2`, shorter than the eight-character new-account minimum.
- Replaced it with `hunter222` and added a regression test asserting the malformed-command response contains the valid-length example and does not create a link.
- Commits: `037697b` (source), `3a7a42e` (test).

**Status:** source and test committed; test has NOT been executed. This is not a verified fix.

## Initial security review — subsequent implementation

This section records the original review decision, not the final implementation status. The Telegram private-chat boundary and persistent per-chat `/link` throttling were subsequently implemented on this repair line and are described below. The durable throttle uses SQLite rather than a process-local counter. The one-time web-to-Telegram linking-code flow and broader browser-session redesign remain separate, unimplemented security work because they require expiry, replay protection, recovery, and compatibility design.

The December 26 repair branch remains separate; its `Graph3D.tsx` changes were not brought into this repair line.


## Telegram private-chat isolation — implemented, awaiting execution

The earlier source review confirmed that a group/supergroup update could create a brain link, and the daily digest sweep enumerated all links without knowing the destination type. This was a real privacy boundary defect, not merely a UI issue.

Changes on this branch:

- Telegram update handling now fails closed unless `message.chat.type === "private"`. Group, supergroup, channel, and missing-type updates are ignored without replying or linking.
- `telegram_links` now records `chat_type`; fresh schema defaults to `unknown`.
- Existing installations receive an additive migration that classifies positive Telegram chat IDs as `private` and zero/negative IDs as `unknown`. The migration repeats this reconciliation on every startup, including for rows previously marked `unknown` by an earlier migration.
- Telegram link reads and digest enumeration include only rows explicitly marked `private`. Thus legacy group destinations cannot receive future proactive digests.
- New links are only written as `private` after the handler has validated Telegram's chat type.
- Regression coverage added for group/supergroup rejection, missing chat type, legacy migration, exclusion of unknown links from lookup/digests, and successful private linking.
- Existing Telegram test fixtures were updated to model Telegram's private-chat type.

**Important user impact:** Existing links with positive chat IDs remain usable as private chats. Zero/negative IDs remain `unknown` and are excluded from link reads and proactive digests; those users must establish a new link from a direct private conversation with the bot. The underlying brain data is not changed or deleted.

**Not yet verified:** No test runner, typecheck, or production migration has been executed in this session. The migration is additive and idempotent by column-presence check, but it still requires test execution and a backup-backed staging verification before deployment.

Relevant commits:
- `2d6012c` schema default
- `d09168f` legacy-link migration
- `92de294` private-only repository reads/writes
- `68522d2` incoming update guard
- `4f48787`, `f4fa64c`, `f8f29ea`, `c043af8`, `9da130a`, `cce71b3` test fixture and regression coverage
- `0157441`, `70d9b2d` migration and fail-closed tests

### Remaining Telegram authentication work

The direct `/link name passcode` flow still invokes `SpacesRepo.authOrCreate` from the webhook and still exposes a reusable passcode in Telegram chat history. The persistent per-private-chat attempt ledger described in the following section has since been implemented: reservations are transactionally recorded in SQLite before passcode verification, with bounded retention and retry-after behavior. This closes the per-chat failed-authentication gap, but it does not replace the reusable passcode with a one-time code. That replacement remains separate design work because it must coordinate web-session issuance, expiry, replay protection, and recovery.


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
5. **Backup regression assertions:** updated the backup inventory test for 159 named / 158 included tables and inventory version 12, asserted that `telegram_link_attempts` is in the manifest with a zero-row count, and updated the verifier's expected checked-table count to 158. Corrected the inventory header and current totals while preserving historical v10 totals.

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

## Continuation checkpoint — 2026-12-28

The owner requested that ongoing work be recorded on this repair branch so a second reviewer can monitor the same source of truth.

### Repository handoff
- Active branch: `codex/telegram-repair-doc-sync-2026-12-28`.
- Keep all ongoing repair notes and source changes on this branch.
- Coordinate concurrent edits against the latest branch head; do not overwrite another reviewer's newer commit.
- Do not merge, open a PR, deploy, or change `main` without explicit owner approval.
- Do not add, enable, or run GitHub Actions.

### Additional static review
- Re-read the backup inventory and pinned backup test: current assertions agree on 159 named tables, 158 included, with `telegram_link_attempts` included as may-be-empty.
- Re-read the Telegram link-attempt repository: attempts are keyed by private chat ID, reserved inside a SQLite transaction before password verification, and successful authentication clears the caller's attempt row.
- Re-read the Telegram tests: private chat fixtures are explicit; group/supergroup and missing-chat-type cases remain negative security coverage.
- Re-read the direct repository-link tests: all valid direct `TelegramLinksRepo.link()` calls supply `"private"`.
- Re-read the rate-limit test section: source has normal line breaks and no visible literal escaped-newline corruption in the repaired test block.

### Verification boundary
This is source inspection only. No Vitest, typecheck, build, backup/restore, or database migration execution was performed in this continuation. Do not represent runtime checks as passed. The remaining gate is to execute those checks in an environment with the repository dependencies and SQLite runtime available.

### Remaining security design item
The attempt ledger mitigates repeated private-chat passcode guessing but does not remove the reusable passcode from Telegram chat history. A short-lived, single-use linking code remains a separate authentication design/migration task; do not claim the passcode-exposure issue is fixed.



## Route-family and browser injection checkpoint — 2026-12-28

Inspected current-main route modules: notifications.ts, ingest.ts, telegram.ts, forgetRequests.ts, maintenance.ts, usage.ts, scout.ts, visitors.ts, contact.ts, and words.ts, plus the notification repository, ingestion path, maintenance execution helper, forget-source helper, usage tracker, web Markdown renderer, and boot HTML.

### Tenant-scoping results

- Notifications: all list/update/delete operations are scoped by the repository's spaceId; row mutations include space_id in SQL predicates.
- Ingest: derives tenant from spaceOf(res) and passes it to action and memory capture pipelines and their repositories.
- Words/source views: each route constructs SourcesRepo and NodesRepo with the authenticated space; source IDs from another tenant resolve as missing.
- Scout, visitors, contact, and maintenance: operations receive spaceOf(res); reviewed direct SQL in maintenance includes tenant predicates where it mutates or reads tenant-owned rows.
- Forget requests: routes check the request against the authenticated space before applying. The helper re-reads the approved request and verifies its source belongs to the request's space inside the erasure transaction. No cross-space bypass confirmed in this path.
- Telegram webhook: both the secret path parameter and X-Telegram-Bot-Api-Secret-Token header must match the configured secret before processing.
- Maintenance complete-job rechecks paid-work gates and resolves node targets through space-bound repositories; merging rechecks similarity before applying the merge.

### Deployment-wide usage visibility — design confirmation needed

/api/usage is explicitly deployment-wide in current code comments and architecture. Its GET endpoint returns aggregate input/output tokens, estimated USD cost, configured budget, and remaining headroom to any authenticated space. Mutations require ADMIN_TOKEN and fail closed when it is absent. This is consistent with the documented shared budget design, so it is not classified as a confirmed vulnerability. It is still an information-boundary decision: every valid tenant credential can view deployment spend telemetry. Confirm owner intent; if not intended, restrict GET to admin/owner or expose per-space usage only.

### Browser HTML sink

Search found one production innerHTML sink in packages/web/index.html: the boot-recovery overlay is built by concatenating a fixed HTML string and a reason parameter. Both current call sites pass fixed internal literals, so this inspection did not demonstrate attacker-controlled XSS. Replace it with DOM construction and textContent as a low-risk hardening change to prevent a future caller from introducing untrusted text. MarkdownView.tsx renders real React nodes and only parses https:// links with rel="noopener noreferrer"; no raw-HTML renderer was found in the reviewed web surface. Other innerHTML search hits were tests or documentation.

**Status:** Static inspection only. No source changes, tests, typecheck, build, or runtime checks. No production data accessed. Next: continue the remaining mounted route families and raw SQL/repository paths, inspect document uploads/downloads and other file/URL handling, locate deployment configuration, and confirm the owner decision on shared usage telemetry visibility. No PR, merge, deployment, or GitHub Actions activity.

## Push endpoint and deployment configuration checkpoint — 2026-12-28

Reviewed documents.ts, push.ts, backup.ts, space.ts, persona.ts, instructions.ts, candidates.ts, push/service.ts, push/outbox.ts, PushSubscriptionsRepo, pushClient.ts, Dockerfile, and fly.toml.

### File and route boundaries

- Document uploads are text-only, bounded to 3.5 million characters, and passed to ingestDocument with the authenticated space. Rename/delete/list use a space-bound KnowledgeRepo.
- Instruction profiles use a space-bound repository; embedding updates/deletes are keyed to rows found through that repository.
- Backup status/run endpoints have an explicit owner-space gate in addition to the central space guard.
- Space profile/preferences/passcode/delete routes validate the selected credential; passcode rotation requires the current passcode and brain deletion requires passcode plus exact username confirmation.
- Candidate routes pass the authenticated space into their service functions; deeper SQL review remains pending.

### Potential SSRF / outbound request abuse in web push

POST /api/push/subscribe accepts endpoint with z.string().url().max(2048), then stores it. The send path later passes the stored endpoint directly to web-push.sendNotification. No https-only, hostname allowlist, IP-literal block, private/reserved-address rejection, or DNS-resolution policy is visible in the route or repository. Any authenticated tenant can register a URL; when VAPID is configured and that tenant's push path is triggered, the server attempts an outbound request to it. This is a **potential SSRF / outbound-request abuse surface**, not yet a proven internal-network compromise: exact behavior of the pinned web-push 3.6.7 transport and Fly network reachability must be verified before assigning final severity. Do not rely on browser-originated PushSubscription values as server-side validation, because the API accepts direct requests.

Additional trust boundary: push_subscriptions.endpoint is globally UNIQUE. An upsert conflict overwrites space_id and encryption keys, so a caller who knows another tenant's endpoint can transfer its ownership and break or redirect subsequent delivery. Endpoint secrecy reduces exploitability, but the database design makes endpoint possession authoritative across tenants. Confirm whether cross-account transfer is intentional; otherwise reject an endpoint already owned by another space instead of updating its owner.

### Deployment configuration

fly.toml (read from current main commit) sets primary_region=iad, force_https=true, auto_stop_machines=off, auto_start_machines=true, min_machines_running=1, and one VM shape with 1 shared CPU / 2 GB. Dockerfile uses Node 22, serves the built web app, and stores SQLite at /data/brain.db. The application sets trust proxy to one hop and calls cors() with defaults. The config supports the current one-machine assumption but min_machines_running=1 is not a maximum-machine limit; actual machine count and deployment settings still need confirmation. No assumption that CORS is allowlisted.

### Documentation process correction

A docs-only update to this repair log was briefly committed to main by mistake, then immediately reverted with a follow-up commit. The checkpoint has been appended to the active codex repair branch instead. No source code, production data, PR, merge, or deployment was changed by that correction.

**Status:** Static inspection only. No code changes or tests. Next: continue the remaining route families and inspect service/repository raw SQL scoping; verify the pinned web-push transport and deployment egress before classifying SSRF severity; inspect push ownership transfer semantics and test coverage. No PR, merge, deployment, or GitHub Actions activity.

## G1 game guest actor authorization review — 2026-12-28

Inspected gameEconomy.ts, game/economy.ts, and g1EconomyRoutes.test.ts.

Confirmed behavior: the route's actorOf(req) returns guest only when the request header x-actor-kind is exactly "guest"; every other value, including no header or "owner", becomes owner. The route is behind requireSpace, so a valid x-space-id is still required, but no server-side guest credential, session role, or signed actor claim is checked in this route. The wire test only verifies that a caller voluntarily sending x-actor-kind: guest is refused. It does not test omission, owner spoofing, or a guest with a shared owner space credential.

**Finding SB-035 — guest read-only policy is client-asserted, not authenticated.** If the product grants guests access using the host's x-space-id (or otherwise shares a credential accepted by requireSpace), a guest can omit/change x-actor-kind and the API treats them as owner, bypassing the guest_cannot_mutate checks. No separate guest auth implementation was found in the targeted repository search. This is a confirmed weakness in the claimed authorization boundary, conditional on guest access being offered; if guests never receive a usable space credential, the current route cannot distinguish a guest at all. Owner decision: implement server-verifiable guest sessions/roles with scoped capabilities, or explicitly define shared x-space-id as full owner access and remove the guest read-only guarantee.

The game ledger limit is clamped by GameEconomy.ledger() to 1..1000, so the route's numeric query parsing does not create an unbounded SQL result.

**Status:** Static review only; no test execution and no code changes. Next: continue remaining route modules and inspect the actual guest/session flow before proposing an authorization migration.

## NPC and world route batch — 2026-12-28

Inspected story.ts, captains.ts, npcs.ts, missions.ts, fleetDefense.ts, society.ts, travel.ts, relics.ts, and the RelicHoldingsStore.syncLegacy helper.

- Story book/progress, roads, choices, and notes use space-bound StoryRepo/RoadsRepo/ChoicesRepo. Deployment-wide lore voice overrides are intentionally public-canon configuration; the voice console's read/write endpoints are explicitly owner-space gated.
- Captain/NPC state, chronicle, director settings, meeting reports, stop/resume/reset controls, missions, fleet defense, and society reflection pass the authenticated space into their service/repository layer.
- TravelRepo and relic holdings operations derive the current world from server-side travel state; relic claims validate their server-derived world and do not accept a client-supplied world as authority.
- Relic legacy-sync is a deliberate one-time migration for spaces marked eligible by the pre-ship migration. It accepts a client-provided relic ID list without proof of historical local possession, adds canonical relic holdings/codex claims, and marks the space synced. This is a trust assumption for pre-existing eligible accounts, not a cross-space bypass. The eligibility marker and one-time guard are essential and should remain covered by tests.

**Status:** Static inspection only; no source edits or test execution. No new cross-space defect confirmed in this batch. Next: continue the remaining graph/search/digest/chat/lore/progress/timeline/people/garden/lens/codex routes and trace their underlying SQL/repositories.

## Graph, memory, search, digest, chat, lore, progress, timeline batch — 2026-12-28

Inspected graph.ts, nodes.ts, search.ts, digest.ts, chat.ts, lore.ts, progress.ts, timeline.ts, GraphExportRepo, AttachmentsRepo, and rateLimit middleware.

- Graph overview, incident edges, category views, and export use GraphService/GraphExportRepo constructed with the authenticated space. GraphExportRepo SQL scopes nodes, edges, sources, chunks, corrections, and provenance links by space_id.
- Graph restore rejects an export explicitly belonging to another space, unsupported versions, a target space that is not empty, content-hash mismatches, and inconsistent derived raw text/chunk partitions. The restore helper rebuilds internal references with fresh IDs; source and chunk verification is done before writes and inside transactional restore.
- Node attachment list/create/download/delete uses AttachmentsRepo with the authenticated space. Creation verifies the parent node belongs to that space; download checks both the attachment row's space and its node ID against the path.
- Search, digest, chat/agent, lore, progress, and timeline handlers pass spaceOf(res) to their services/repos. Reviewed digest direct SQL includes space_id; chat's agent principal is derived from the validated space credential.
- The per-route LLM limiters in nodes.ts, digest.ts, and finance.ts pass Number(env) to rateLimit, but rateLimit itself revalidates max through parsePositiveInt and falls back safely on NaN/invalid values. This is not a recurrence of the earlier fail-open limiter bug.

**Status:** Static inspection only. No source edits or tests. No cross-space bypass found in this batch. Next: inspect remaining people/garden/lens/codex/constellation/guide routes and their repositories, then consolidate the audit matrix and classify unresolved items.

## People, garden, lenses, Codex, constellations, guide, tours, world changes — 2026-12-28

Inspected people.ts, garden.ts, lenses.ts, codex.ts, constellations.ts, guide.ts, tours.ts, worldChanges.ts, plus people/garden/constellation helpers, lens evaluator/repository, guide facts builder, ToursRepo, world mutation helpers, and related tests.

### Tenant boundaries reviewed

- People suggestions and dismissals filter by space_id. Person interaction profile queries (reviewed helper) also scope nodes and edges to the same space.
- Garden suggestions use space-bound NodesRepo/EdgesRepo; tend history and idempotency-key lookups filter by space_id. Tend validates both the target node and source plot with the caller's NodesRepo before linking; the transaction keeps node/edge/tend/fuel/log writes atomic.
- Lens list/get/create/update/delete uses LensesRepo with space_id. The query DSL is strict and bounded; evaluation starts with n.space_id = ? and linkedTo/orphan predicates scope edges to n.space_id. Corrupt stored JSON is marked broken rather than silently becoming an empty all-matching query.
- Codex discoveries use a space-bound repository.
- Constellation promotion resolves member IDs through NodesRepo.byIds(spaceId), filters non-member kinds, and creates hub/edges in that space. It cannot promote another space's IDs through the route.
- Guide facts use space-scoped counts for nodes, instructions, Telegram, journeys, finance, lenses, relics, travel, story finds, and roads.
- ToursRepo reads tours, sessions, logs, journeys, and nodes by the constructor's space_id. Session updates also include space_id.
- World-change proposal reads/lists/logs and effect validation scope by space. decideWorldChange/undoWorldChange first fetch the proposal by (id, space_id); subsequent updates by globally unique primary-key id are not independently tenant-qualified. Current callers pass the scoped proposal, so no bypass was demonstrated; qualify those updates in future as defense-in-depth.

### Finding — guide link count missing edge tenant predicate

guideFacts() calculates `links` from a CTE of the caller's live, non-agent nodes, then counts edges with both endpoints in that CTE. The edge query omits `edges.space_id = ?`. In schema.ts, edge foreign keys reference global nodes.id values but do not enforce matching space_id; EdgesRepo.create() inserts an edge with its configured space_id but does not independently verify both endpoint nodes belong to that space. Most inspected callers pre-validate endpoints and no direct public exploit was proven. However, a malformed/foreign edge row joining two IDs in the current space can inflate the guide's link count. This is a confirmed missing tenant predicate and latent integrity-boundary weakness, not yet a demonstrated data-exfiltration path.

Recommended repair: add `edges.space_id = ?` to guideFacts' link count and make EdgesRepo.create() verify that both endpoint IDs belong to its space (or use a safe same-space INSERT ... SELECT guard), with a regression test that inserts an edge row tagged to another space but pointing at two local nodes. A composite tenant-aware FK is a possible later schema hardening, not an assumed quick migration.

Existing guide tests cover normal same-space link counts and agent-note exclusion but do not create a foreign-space edge between local IDs. World-change tests cover apply/undo/retry cases, but tests were not executed in this environment.

**Status:** Static review only. No source changes or tests. Next: inspect all remaining internal EdgesRepo.create/SQL edge writers for untrusted IDs, model/tool arguments, and maintenance inputs; then consolidate the route audit matrix and rank confirmed findings. No PR, merge, deployment, or Actions activity.

## Final mounted-route pass and edge-writer trace — 2026-12-28

Completed targeted inspection of review.ts, journeys.ts, working.ts, investigate.ts, cognitive.ts, and scout.ts.

- Review due/grade handlers use the authenticated space; grade idempotency receipts are keyed by (space_id, attempt_key), and gradeReview receives the same space.
- Journey CRUD uses JourneysRepo constructed with spaceOf(res). Link/unlink refs are delegated to JourneysRepo, whose ref resolution is space-specific; embedding IDs are globally unique row IDs returned from that scoped repo.
- Working-memory list/add/reinforce/promote/edit/dismiss helpers all receive spaceOf(res).
- Investigation helper receives the authenticated space and returns not-found for foreign/missing nodes.
- Cognitive create/edit/profile/evidence/unlink/prune/promote/split/merge handlers pass the authenticated space to their domain functions and GraphService.
- Scout state, travel, witness, stop, recall, and send functions all receive the authenticated space.

### Internal edge creation callsites

Traced EdgesRepo.create callsites in ingestion extraction (label IDs from newly created nodes), associative linking (space-scoped KNN plus NodesRepo.getById), cognitive linking (space-scoped anchor/memory selection), candidate accept/manual link (candidate table scoped; manualLink explicitly checks both nodes), Telegram note mention linking (people query scoped), daily contact (question target persisted in that space), constellation formation (NodesRepo.byIds scoped), and web lookup.

webLookupTool.run does not independently re-check that args.nodeId belongs to tc.spaceId before creating its edge. However, the current tool-router runs only detector-produced invocations; webLookup.detect selects node IDs from the same space, and the optional LLM router can select a candidate index but cannot invent or alter its args. Therefore no current public exploit was demonstrated. Still, the tool should defensively call NodesRepo.getById(nodeId) before performing paid work or creating the edge, and EdgesRepo.create should centrally reject endpoint IDs not owned by its configured space. This protects future callers and malformed persisted state.

### Route audit coverage checkpoint

Every route module mounted in current server.ts has now received at least a first-pass route-level review across this and the earlier checkpoints. This is not yet an exhaustive audit of every helper/repository SQL statement or runtime behavior; those remain the next deeper pass.

### Consolidated unresolved findings

1. Push subscribe accepts arbitrary URLs and later sends to them through web-push — potential SSRF/outbound abuse; exact pinned transport and deployment egress still need verification.
2. Game guest/owner distinction trusts caller-controlled x-actor-kind; conditional authorization flaw if guests can use a shared x-space-id.
3. guideFacts link count omits edges.space_id; edges schema lacks composite tenant endpoint constraints, and EdgesRepo.create does not verify endpoint ownership. Latent cross-space edge-integrity boundary; no public path confirmed in this pass.
4. Telegram /link passcode is sent as reusable command text and may persist in chat history/notifications/backups.
5. Browser stores the space bearer credential in localStorage; XSS would expose it.
6. General rate limiting is per-process/in-memory; safe only under the current single-process assumption, not a horizontal-scale guarantee.
7. cors() uses defaults; an explicit origin policy decision remains outstanding.
8. /api/usage exposes deployment-wide spend telemetry to every authenticated space; design visibility decision needed.
9. Boot recovery uses innerHTML with fixed internal reason strings; not attacker-controlled today, but should be replaced with DOM/textContent.
10. World-change updates by global primary key after a scoped proposal lookup; no current bypass, but adding space_id predicates is straightforward defense-in-depth.

**Status:** Static inspection only. No source edits, tests, typecheck, build, or runtime checks. No PR, merge, deployment, or GitHub Actions activity. Next: deeper SQL audit of the confirmed/latent findings, verify web-push transport/egress and guest session semantics, add focused regression tests, then implement approved repairs on the working branch after reconciling it safely with current main and crew-board ownership.

## Deeper security / SQL checkpoint — 2026-12-28

### Push transport verification (web-push 3.6.7)

The exact package-lock entry pins web-push 3.6.7. Its tagged v3.6.7 source was inspected. `sendNotification` builds a direct Node `https.request()` using the endpoint's parsed hostname, port, and path. It does not implement redirect following. It does not impose a destination hostname/IP policy. A URL accepted by the subscribe route can therefore cause an outbound HTTPS request to an arbitrary host, including a private/reserved address if the deployment can route to it and a TLS service is listening. This confirms a blind outbound SSRF surface at the application/library boundary; it does NOT prove access to any particular internal service or network segment. No live probe was attempted and no response body is exposed to the API caller.

The library's request timeout is optional. Soumaya's default sender calls `webpush.sendNotification(target, payloadJson)` without options, so no timeout is configured at this callsite. The service sends subscriptions sequentially; a hung request can stall later deliveries in that loop. Track separately as an availability hardening item. Push endpoint upsert ownership transfer is explicitly asserted by the existing push.test.ts: another space submitting a known endpoint replaces the owner and keys. Treat this as current designed behavior pending owner decision, not an unverified assumption.

### Guest actor boundary

Current game routes trust `x-actor-kind`: only exact `guest` maps to guest; omitted or any other value maps to owner. `requireSpace` validates only the bearer `x-space-id`. Repository code search found no separate guest credential, guest session, invite token, or role flow. The route test only verifies the voluntary guest header. If a guest is given the owner's space ID, changing/omitting the actor header grants owner treatment. This is a confirmed mismatch between the guest-read-only contract and the server's authentication model, conditional on the owner sharing the bearer credential. No unauthenticated bypass was demonstrated.

### Guide link count and edge writes

Current `packages/server/src/guide.ts` computes links by joining a same-space node-ID CTE to edges but omits `edges.space_id = ?`. Current guide.test.ts tests own-space counts and exclusion of Soumaya's own notes but has no foreign-space edge case. Current EdgesRepo.create() inserts the configured space ID with caller-supplied endpoint IDs and does not verify that both nodes belong to that space. Schema foreign keys reference globally unique nodes.id only, not (space_id,id). The graph API inspected exposes read-side edge pagination but no public create-edge endpoint; internal callsites generally select or validate same-space IDs. Therefore the missing predicate and write invariant are confirmed, but a direct external cross-space write path was not established. Add a guide predicate and central endpoint-ownership validation as a focused repair candidate, with a regression test for a foreign-tagged edge between two local nodes.

The GraphService degree-enrichment query is already correctly scoped with `edges.space_id = ?` in both UNION branches; this is separate from guideFacts and should not be reported as a defect.

### Branch state / execution limits

Current main: `982f9db2eb3dd87911eabfe2f0ded7571ca9000a`. Active Codex repair branch: 13 ahead / 86 behind; merge base `64703b6aa6cf24d20a5a2d0ab2292d5ca6729100`. Branch-only files are the repair log, stale-version g0Backup.test.ts, and a one-line client.ts change. No blind rebase/cherry-pick/push. Static review only: no source edits, tests, typecheck, build, live network probe, PR, merge, deployment, or Actions. Next: continue raw-SQL/outbound URL audit, review existing edge-repair history and lane ownership, then publish a ranked finding register and safe repair plan before any source implementation.


## Raw edge writers and outbound/file/process sweep — 2026-12-28

Additional raw edge INSERT sites were identified in people merge, identity evidence evaluation, idea split/merge, task creation, graph-export restore, and seed. The inspected paths derive endpoints from same-space queries, validate source nodes with (id, space_id), or remap both edge endpoints through graph restore's map of newly inserted nodes. No direct authenticated create-edge route was found: graph API exposes scoped reads/pagination and restore remaps the caller's payload IDs into the current space. GraphService degree enrichment already filters edge rows by space_id in both UNION branches. The guideFacts links aggregate is separate and still omits edges.space_id; guide.test.ts does not currently test a foreign-space edge between local IDs. A central EdgesRepo invariant remains valuable, and a database trigger would cover raw SQL writers too, but would need a migration plus a preflight for existing invalid rows.

A code search for production shell/process execution found no child_process/shell execution in production code; child_process imports appeared in test helpers. No user-controlled sendFile path was found; the SPA fallback serves the fixed built index.html. The server-side raw fetch sites surfaced were Telegram's fixed API host and web-push's subscription endpoint; the latter remains the arbitrary outbound destination. Expected LLM SDK network use is present. No additional path-traversal or shell-injection issue confirmed in this pass.

No source changes or runtime checks. Next: continue the raw SQL multi-tenant read/write audit and route-specific resource-limit review; then publish a ranked findings register distinguishing confirmed defects, conditional design flaws, and defense-in-depth. Any repair needs a clean branch based on current main and a crew-board ownership check; the existing Codex branch is 13 ahead / 86 behind and is not a safe landing branch.


## Cross-space edge consumer trace — 2026-12-28

The broader raw SQL search found more consumers of edge rows that omit tenant scope:

- `graph/traversal.ts`: both multiHopNeighbors and multiHopDirected recursively traverse all edge rows; the API has no spaceId parameter. Production callers include chat GraphRAG, memorySearchTool, GraphService.neighbors, and synthesis candidate selection. The inspected production callers subsequently resolve IDs with a space-bound NodesRepo.byIds(), so foreign node content is filtered before entering the response/context. But a foreign-tagged edge can bridge a path through another tenant and cause a local node to enter the caller's candidate pool. This is cross-tenant influence/retrieval contamination, not demonstrated foreign-content disclosure. Make traversal space-aware.
- `maintenance/agent.ts`: Sector Vibe and Calibration each compute degree from a global UNION of edge endpoints, then join the counts to the current space's nodes. Foreign-tagged edge rows can affect another tenant's job selection/calibration target.
- `persona/derive.ts`: the per-node degree subquery omits edge space matching, so persona hub ranking/connectivity can be influenced by foreign-tagged rows touching local node IDs.
- `lore/engine.ts` neighborLabels: neighbor node rows are filtered to the caller's space, so a foreign label is not returned, but edge rows are not filtered to that space and can influence which local neighbors appear.
- `NodesRepo.delete()`: confirms node ownership, then deletes all edge rows touching its globally unique ID without edge space qualification. If a malformed foreign-space edge points at this local node, the delete also removes that foreign row.

The analogous degree aggregate in `maintenance/researchPriority.ts` is correctly scoped by space_id in both UNION branches. GraphService degree enrichment is also correctly scoped. The guideFacts links aggregate remains unscoped and its test lacks a foreign-edge case.

Repair design should therefore cover all these consumers, not just the guide count: make traversal explicitly space-aware; scope guide/persona/maintenance/lore edge queries; qualify endpoint cleanup; and enforce same-space endpoints for inserted/updated edges. A database trigger can protect raw SQL writers as well as EdgesRepo but needs a migration and preflight of existing rows. No current public edge-create route was found; graph restore remaps endpoints into the current space and inspected internal writers use same-space IDs or explicit validation. No direct public creation path for malformed cross-space edge rows is proven yet.

No source edits or tests run. Next: complete the edge query/writer census, check pre-existing galaxy repair history and lane ownership, then prepare a ranked repair plan and clean main-based branch only after board coordination.


## Important correction — conversational web_lookup is a model-callable writer — 2026-12-28

Earlier notes accurately described the background `runToolRouter()` path as detector-generated, but missed the same tool's second invocation path. Current `agent/loop.ts` exposes `web_lookup` directly to the LLM through `AGENT_TOOLS`. The loop validates the model-provided `{nodeId, query}`, checks the guard, then executes it immediately because registry entry marks it `isWrite: false`. This is not read-only: `webLookupTool.run()` performs a live lookup, spends Fuel, creates a persistent knowledge node, creates an edge to the model-supplied nodeId, and sends a notification. That conflicts with the loop's explicit contract that writes require user confirmation.

The background detector path chooses a node from the same space. The conversational model-call path bypasses detect() and supplies its own numeric nodeId. The run function does not verify that nodeId belongs to tc.spaceId before calling the provider or performing side effects; EdgesRepo.create() does not enforce endpoint ownership either. If the model is induced to use a valid foreign node ID (global integer IDs), this becomes a model-callable, approval-bypassing cross-space edge writer. Reachability is conditional on the web_lookup guard (Research Mode enabled, budget available, Fuel available, and provider capability). No live exploit was attempted.

There is also a partial-write failure: Fuel is spent and the new knowledge node is created before edge insertion. If the supplied ID does not exist, the FK rejects the edge after the charge and node insert, leaving partial side effects/orphaned note. The operation is not transactional.

Correction to the prior checkpoint: "no current public route to create malformed cross-space edges" was too broad. The background router's detector-only path is same-space, but the conversational agent loop is a separate public/model-callable path and exposes arbitrary nodeId to web_lookup. The edge-integrity findings therefore have a concrete writer path, not only a malformed-database scenario.

Repair candidates: classify web_lookup as a write requiring approval, or split a truly read-only lookup from separately approved persistent capture; validate target ownership before network/Fuel/DB side effects; persist node+edge atomically. Add tests for approval gating, foreign node ID rejection, and no partial writes on failure. No source edits or tests run.


## Agent tool side-effect classification — 2026-12-28

Reviewed the full AGENT_TOOLS read/write list and corresponding tool implementations for persistent SQL writes, repository create/update calls, Fuel spends, and notification calls. `web_lookup` is the clear hidden persistent writer among tools marked `isWrite: false`: it spends Fuel, creates a persistent knowledge node, creates an edge, and sends a notification. Its conversational agentLoop path accepts model-provided arguments and executes immediately without approval, bypassing the background detector's same-space node selection. Existing phase1 tests assert web_lookup is in the offered tool set but do not assert it must be approval-gated. No second persistent user-memory writer surfaced among the other inspected conversational read tools. `story_time` is marked read but registry comments explicitly describe its first-view lore chapter persistence as a derived read-through artifact that does not edit the underlying memory; track separately from web_lookup's new persistent memory/edge write. Explicit write tools reminder, taskCreator, captureMemory, and dreamPlayback remain marked approval-gated.

No source changes or tests run.


## P1/P0 candidate — approval sweeper cross-tenant execution — 2026-12-28

Confirmed exact path: `sweepApprovals(tc)` selects stale `tool_approvals` rows globally, without a `space_id` predicate, and calls `executeApproval(tc, approval)` using the caller's ToolContext. `executeApproval` does not verify `approval.space_id === tc.spaceId`; the claim/status updates are keyed by approval id only; and `tool.run(tc, args)` executes using `tc.spaceId`. The `capture_memory` tool persists the stored approval text through `ingestWithContext(..., tc.spaceId, ...)`.

If space B has a stale interrupted `capture_memory` approval (status executing for more than five minutes) and space A invokes `POST /api/world-changes/sweep`, the sweep can execute B's approved text in A's brain and mark B's approval executed. The route is mounted behind `requireSpace`, but is available to any authenticated space; no owner-only gate is present. This is a concrete conditional cross-tenant data disclosure/write. The same flaw is in the background autonomy loop: it calls `sweepApprovals` inside each space iteration, but each call scans all tenants' stale rows and executes them using the current iteration's spaceId. Iteration order can therefore misroute another tenant's approval even without a malicious API caller.

The sweeper's returned expired/retried/failed counts are deployment-wide and returned to the route caller. The stale-pending expiry query is global too; expiry itself is time-based, but a caller can trigger global transitions and see aggregate counts. Existing phase1 tests cover stale recovery only with one space, so this cross-space behavior is untested.

Required repair: scope both stale-pending and stale-executing queries to `tc.spaceId`; reject mismatched approval.space_id in executeApproval before claiming or running; add space_id to claim/status predicates; keep route counts space-local; add a two-space regression using capture_memory proving B's stale approval is not executed in A and is recoverable only in B. No source changes or tests run; no PR/merge/deploy/Actions.
