# Second Brain — Deep Audit & Repair Register

**Started:** 2026-12-26  
**Repository:** `abelsvj-afk/Brain-Soumaya-V1`  
**Audit baseline:** `main` at `800f1f259c02878baeb610d54ade177ea28051ee`  
**Working branch:** `codex/second-brain-deep-repair-2026-12-26`  
**Status:** Active; source inspection underway; no production deployment authorized.

## Operating rules

1. Work in small, independently reviewable repair units.
2. For each completed bug, add or update a regression test, run the relevant test/typecheck/build gates, document the result, then make a separate commit and push that commit to this working branch.
3. Never mark a test as passed unless it was actually executed against the commit being reported.
4. Do not deploy, merge to production, change the default branch, or alter production secrets/data as part of this work. Deployment remains a separate owner action.
5. Preserve existing product behavior unless a documented product decision authorizes a change. For broad architecture changes, write the design and acceptance criteria before implementation.
6. Keep a finding open if its evidence is incomplete, its fix is not independently tested, or its live behavior cannot be verified.
7. Prefer root-cause fixes over cosmetic workarounds. Keep data, memories, conversations, and user identity safe during migrations.

## Baseline and repository control

- GitHub reports the repository default branch as `claude/soumaya-second-brain-v1-m4z4hc`, while the latest inspected product merge is on `main` (`800f1f2`, PR #189).
- The repository instructions identify `main` as the intended mainline and say every PR must target `main`; this conflicts with the GitHub default-branch metadata.
- The repository contains a Fly deployment workflow and historical Fly deployment instructions, while the December 26 handoff and current owner-stated instructions identify Railway as production. The exact live deploy path must be reconciled before any deploy-related changes.
- The repository's own instructions say to run `npm test` and `npm run typecheck` before committing. This audit must not claim those checks passed unless run.
- No production deployment or merge is part of this repair branch.

## Findings register

Severity: **P0** = data/security/release blocker; **P1** = major correctness, continuity, or performance; **P2** = important UX/maintainability; **P3** = polish/documentation.

Status: **CONFIRMED-SOURCE** means directly visible in the inspected source/docs, not necessarily reproduced in production. **NEEDS-RUNTIME** means instrumentation, a real browser, production configuration, or operational evidence is still required.

| ID | Severity | Area | Finding / evidence | Status | Planned acceptance |
|---|---|---|---|---|---|
| SB-001 | P1 | Branch governance | GitHub default branch metadata points to the legacy Claude branch, while repository instructions identify `main` as the mainline and PR base. | CONFIRMED-SOURCE | One documented canonical branch; branch metadata and protection aligned by owner; all repair PRs target main. |
| SB-002 | P1 | Deployment governance | Railway is identified as current production in the Dec 26 handoff/owner instructions, but Fly workflow and historical Fly instructions remain and contradict current deployment docs. | CONFIRMED-SOURCE | One verified production provider, deploy source, rollback path, and truthful docs; obsolete automation disabled/removed only after owner confirmation. |
| SB-003 | P0 | Disaster recovery | Existing restore evidence is a Fly scratch-app drill; a Railway production restore drill is not evidenced. Backup code supports local-only operation if off-volume R2 is not configured. | NEEDS-RUNTIME | Verify actual remote backup status and perform a documented isolated restore drill on the current hosting platform. |
| SB-004 | P1 | Graph rendering | Bounded detailed-link rendering is feature-flagged off by default (`?boundedLinks=1`); the default path retains unbounded detailed link construction. | CONFIRMED-SOURCE | Default rendering has bounded detail plus simplified/aggregated fallback; full graph relationships remain retrievable. |
| SB-005 | P1 | Graph performance | Full-list cluster filtering and repeated temporary vectors in visitor, Soumaya, satellite, sub-agent, hazard-snapshot, and camera-follow paths were confirmed. Those inspected paths now use cached nodes, pooled/scratch vectors, and reusable snapshots; remaining graph actors and runtime behavior still need review. | PARTIALLY-IMPLEMENTED / NEEDS-PROFILE | No avoidable hot-path allocations per frame; profile all graph actors/camera modes on representative devices and verify motion parity. |
| SB-006 | P1 | Performance telemetry | Adaptive quality decisions do not fully account for presented-frame gaps; existing forensic notes distinguish render submission from actual frame cadence. | CONFIRMED-SOURCE / NEEDS-RUNTIME | Controller reacts to user-visible frame pacing and CPU/GPU pressure; telemetry validated with controlled stalls. |
| SB-007 | P1 | Desktop graphics | Quality configuration can use up to 2x device pixel ratio and bloom without a global pixel-count/viewport budget. | CONFIRMED-SOURCE | Resolution-aware pixel budget and sensible desktop defaults; benchmark common laptop resolutions. |
| SB-008 | P1 | Chat latency / prompt growth | The shared companion-context builder previously materialized every live node and built unbounded hub/action lists on each turn. | IMPLEMENTED-UNVERIFIED | Exact SQL aggregates plus deterministic top-8 hub/action examples; preserve exact totals and disclose truncation. Run server tests, golden prompt, large-space test, query-plan/performance checks. |
| SB-009 | P1 | Conversation continuity | Browser ChatDock history is localStorage-per-brain; server does not persist full browser conversation threads. | CONFIRMED-SOURCE | Authenticated server-persisted threads shared across devices, with export/retention and migration behavior defined. |
| SB-010 | P1 | Telegram continuity | Telegram keeps a short recent history in process memory; it is lost on restart. Webhook acknowledgment/background processing creates a potential acknowledged-but-unprocessed loss window. | CONFIRMED-SOURCE / NEEDS-RUNTIME | Durable per-brain threads and idempotent update processing; retries/restarts do not lose or duplicate messages. |
| SB-011 | P1 | Authentication | Space ID is a bearer credential; passcode change does not rotate/revoke it. | CONFIRMED-SOURCE | Explicit session/token model, revocation/rotation, expiry, and migration plan; preserve safe access during rollout. |
| SB-012 | P1 | Background jobs | Job claims/maintenance queues are process-local, creating multi-instance duplication/loss risks. | CONFIRMED-SOURCE | Durable database-backed claims, leases, retries, idempotency, and multi-instance tests. |
| SB-013 | P1 | Identity / persona | Product documentation distinguishes the fixed product/system name “Soumaya” from the per-space companion display name (space.name), but runtime soul/persona text still hard-codes Soumaya; the per-space soul override changes style, not identity. | CONFIRMED-SOURCE | Explicitly separate product identity, per-space companion display name, and persona style; inject the chosen companion name consistently into chat, UI, Telegram, and proactive messages without changing the product name or confusing it with the brain/space label. |
| SB-014 | P1 | AI honesty | Runtime persona language implied exhaustive memory access; the answer prompt and golden fixture now state that memory/document retrieval is partial and telemetry is not live tab access. Other prompts, tool descriptions, and channel-specific responses still need review. | PARTIALLY-IMPLEMENTED / NEEDS-CHANNEL-REVIEW | Prompts state capability boundaries; answers distinguish retrieved facts, inferred facts, and unknowns across web chat, agent, Telegram, and proactive messages. |
| SB-015 | P2 | Registration UX | LoginScreen advertised and enabled 4-character passcodes for sign-up, while SpacesRepo requires 8 characters for new brains. | IMPLEMENTED-UNVERIFIED | Sign-up UI enforces 8 characters with matching copy; existing-account login retains legacy 4-character compatibility; regression tests cover both. |
| SB-016 | P2 | PWA storage | Service-worker asset cache lacked explicit eviction/size policy for large models/audio. | IMPLEMENTED-UNVERIFIED | Versioned bounded cache with quota-aware cleanup; offline behavior remains correct. |
| SB-017 | P2 | API security | Security middleware does not currently emit an explicit Content-Security-Policy header. | CONFIRMED-SOURCE | CSP designed around actual app requirements, tested in report-only then enforced mode without breaking features. |
| SB-018 | P2 | Build/runtime | Dockerfile appears to copy the whole repository and installed dependencies into runtime rather than a minimal production image. | CONFIRMED-SOURCE | Reproducible multi-stage/minimal image; runtime smoke test and image-size comparison. |
| SB-019 | P2 | Component architecture | `Graph3D.tsx` (~4,673 lines) and `App.tsx` (~3,472 lines) exceed maintainability guidance and mix multiple responsibilities. | CONFIRMED-SOURCE | Incremental extraction with behavior-preserving tests; no wholesale rewrite. |
| SB-020 | P2 | Onboarding / discoverability | Dec 26 handoff lists five UX items: Great Station organization, Escape handling, first-run popup sequencing, Codex completion semantics, People gate/Help explanation. Escape, Codex completion, first-run proactive arrival sequencing, and People-world gate guidance now have source changes/tests. Great Station organization still needs precise reproduction and acceptance review. | PARTIALLY-IMPLEMENTED / NEEDS-UX-REVIEW | All five have reproducible cases, owner-approved behavior, regression coverage, and desktop/mobile acceptance. |
| SB-021 | P2 | Quality gates | Root scripts provide tests/typecheck/build, but no lint script; main has no verified push CI run for the latest merge. | CONFIRMED-SOURCE / NEEDS-RUNTIME | Required CI checks run on PRs to main; lint/static analysis added only after selecting/configuring the intended toolchain. |
| SB-022 | P2 | Product coherence | Product specifications and runtime/UI contracts diverge in identity, capabilities, onboarding, and help. | CONFIRMED-SOURCE | Traceability matrix maps each product promise to UI, API, runtime behavior, and tests. |
| SB-023 | P1 | Graphics settings | Auto mode replaces saved settings with a detected preset and silently drops the explicit Battery Saver preference. | IMPLEMENTED-UNVERIFIED | Auto quality selection preserves Battery Saver; adaptive rung cannot override its FPS, DPR, bloom, or scenery limits. |
| SB-025 | P2 | Codex completion | Completion % counted relics in Scale and Quiet/Archive even though the registry explicitly marks those worlds undiscoverable until they ship, making 100% impossible with current content. | IMPLEMENTED-UNVERIFIED | Keep deferred relics visible but exclude them from completion denominator and category completion totals; when those worlds ship and relics become discoverable, they automatically count. |
| SB-026 | P1 | Research Mode / cloud spend | The `daily_log` maintenance job was excluded from `PAID_JOBS` as a free core duty, but its execution called `ctx.llm.generateDailyLog()` directly. With a cloud provider configured, that could spend tokens while Research Mode was OFF or the USD usage budget was exhausted, contrary to the code comment and test contract that daily-log genesis uses the offline heuristic. | IMPLEMENTED-UNVERIFIED | Cloud phrasing is allowed only when the space has Research Mode enabled, the USD usage budget is not over limit, and a cloud provider is available. Otherwise daily log always uses deterministic offline generation. Regression tests prove Research Mode OFF and exhausted-budget states do not call the cloud provider. Verify focused test, full suite, typecheck, and build.
| SB-030 | P1 | Telegram privacy boundary | `/link` accepts any Telegram chat type. `TelegramUpdate.message.chat` models only `id`, and the handler does not reject group/supergroup chats before binding the chat ID to a private brain. A group member could therefore expose private-brain responses and proactive digests to everyone in that group. | CONFIRMED-SOURCE | Private-chat-only linking and command handling; existing group links assessed and safely migrated/revoked; regression tests prove group updates cannot bind or access a brain. |
| SB-027 | P1 | Telegram authentication throttling | `/link` calls `SpacesRepo.authOrCreate()` directly inside the Telegram webhook. The dedicated `/api/space/auth` 10/minute limiter does not cover it; webhook traffic only passes through the generic per-IP API limiter. There is no per-chat/per-account failed-passcode throttle or durable lockout. | CONFIRMED-SOURCE | Add a durable, privacy-conscious attempt throttle for Telegram linking (per chat and normalized account identifier), with bounded lockout/backoff, safe responses, multi-instance behavior, and tests; do not rely on the shared webhook IP limit. |
| SB-028 | P1 | Telegram credential exposure | The documented `/link <name> <passcode>` flow asks the user to send their reusable brain passcode as a Telegram message. The bot tells them to delete it afterward, but deletion cannot guarantee removal from Telegram clients, notifications, backups, or chat exports. | CONFIRMED-SOURCE | Replace reusable passcode transmission with a short-lived, single-use link authorization generated after authenticated web sign-in; never log/store raw passcodes in Telegram updates or bot replies; document revocation and expiry. |
| SB-029 | P2 | Telegram link guidance | The malformed `/link` usage response showed `/link soumaya hunter2`, a 7-character example rejected by the new-brain 8-character minimum. | IMPLEMENTED-UNVERIFIED | Usage response explains the 8-character minimum and has a regression test. Verify Telegram tests and full package gates.
| SB-024 | P2 | Dialog keyboard behavior | Dialogs listen for Escape during capture, so a nested editor cannot consume Escape first; inline thought editing therefore closes its parent dialog instead of only cancelling the edit. | IMPLEMENTED-UNVERIFIED | Dialog Escape handling runs after child handlers; a child can prevent the default to keep the dialog open; regression test covers this. |

## Repair sequence

### Track A — Protect release and data
- Reconcile canonical branch and production provider with the owner.
- Verify database persistence, volumes, R2/off-volume backups, retention, and restore procedure.
- Establish CI checks on pull requests to `main`.
- No deployment until owner explicitly authorizes it.

### Track B — Remove latency at its sources
- Capture baseline timings: first load, graph-ready, interaction latency, frame pacing, chat first-token/complete latency, API timings, memory growth.
- Profile representative small/medium/large brains on laptop and phone.
- Fix per-frame work and allocations.
- Make graph detail budgeting default-on with a simplified fallback.
- Bound server context and optimize graph/memory retrieval.
- Add performance budgets and regression tests.

### Track C — Preserve continuity
- Design persistent conversation/thread schema and browser/Telegram shared API.
- Add durable Telegram webhook inbox/outbox and idempotency.
- Replace process-local background job state with database-backed leases.
- Design session revocation/rotation without stranding existing users.

### Track D — Make product behavior truthful and coherent
- Centralize companion identity and runtime capabilities.
- Correct AI claims about memory and tool access.
- Fix registration passcode validation.
- Resolve onboarding/help/navigation issues against product specs.

### Track E — Harden and simplify
- Add PWA cache quota/eviction.
- Design CSP and security headers.
- Build a minimal runtime image.
- Extract large components incrementally.
- Expand route, accessibility, keyboard, and browser regression coverage.

## Verification protocol for every repair

For each repair unit:
1. Record finding ID(s), expected behavior, affected paths, and risk.
2. Add a regression test before/with the code change.
3. Run the narrow test, affected package tests, `npm run typecheck`, and `npm run build` as appropriate.
4. Run the full `npm test` and `npm run typecheck` before a batch is declared complete.
5. Record exact command, exit code, commit SHA, and any skipped/runtime-only verification here.
6. Commit each completed bug separately and push to this working branch.
7. Keep changes unmerged and undeployed pending review and the owner's separate release action.

## Current execution log

- 2026-12-26: Created working branch from audited `main` baseline `800f1f259c02878baeb610d54ade177ea28051ee`.
- 2026-12-26: Recorded initial source-level findings SB-001 through SB-022. Documentation commit: `42721557ef7d65d3fb42d4dcd4d024a2c884dfe2`.
- 2026-12-26: Attempted to obtain a local working copy to run the required test/typecheck/build gates; the execution container could not resolve `github.com`, so repository checkout and test execution are currently unavailable. No code has been changed or represented as verified. The registration passcode mismatch (SB-015) is the first isolated repair queued; implementation is held until a test-capable execution environment is available, rather than committing an untested fix.

- 2026-12-26: Owner explicitly authorized ChatGPT to act as implementer for this repair and approved the SB-015 technical spec. The exact UI mismatch is confirmed in `packages/web/src/components/LoginScreen.tsx`: the passcode input advertises a 4-character minimum and the submit button enables at 4 characters in both modes. Server source `packages/server/src/auth/spaces.ts` exports `NEW_PASSCODE_MIN_LENGTH = 8` and rejects shorter passcodes only on the new-account path; existing account login remains compatible with the legacy 4-character floor. Planned implementation remains limited to mode-specific UI minimum, copy, disabled-state validation, and focused Vitest regression coverage.
- 2026-12-26: Owner asked that the approved repair be made directly in the repository. Implemented SB-015 through GitHub's repository contents API on the repair branch. `packages/web/src/components/LoginScreen.tsx` now uses an 8-character minimum, matching the server, only in sign-up mode; existing-account login keeps the legacy 4-character minimum. The placeholder, native `minLength`, and submit-button disabled condition all follow the selected mode. Code commit: `9ac20582704ceddd66257c351d3ebf3de93e8474`.
- 2026-12-26: Added `packages/web/src/components/LoginScreen.test.tsx` with regression coverage for legacy login, new registration, and switching between modes. Test commit: `d2e8d0313ea97bc15a6b7b08c982a58c7282d910`. A follow-up test-only correction replaced an unconfigured jest-dom matcher with the native button `disabled` property: `d35781ca2a6647924a137bcb64f92ecfcf757983`.
- 2026-12-26: Verification remains outstanding. The execution container cannot resolve `github.com`, so it cannot check out the branch or run Node/npm commands locally. The latest checked commit has no GitHub status checks or workflow runs; the repository's available workflow is not a test runner. Do not mark SB-015 as verified/closed until the focused Vitest test, `npm test`, `npm run typecheck`, and `npm run build` have actually run against the final branch head. No merge or deployment was performed.


### SB-004 — detailed-link budget: follow-up source trace (2026-12-26)

The current branch still confirms the default-path gap; this is not a stale finding:

- `packages/web/src/graph/renderModel.ts` defines a hard detailed-link budget of 150 and a deterministic selector, but `isBoundedLinksEnabled()` reads a persisted opt-in and defaults to `false`.
- `packages/web/src/graph/Graph3D.tsx` reads that flag once at mount. `recomputeDetailedLinks()` clears the selected-link set to `null` when the flag is off; `linkVisibility` treats `null` as the legacy path and therefore does not apply the 150-link ceiling.
- When opted in, links outside the detailed set are rejected by `linkVisibility` before their detailed objects are created. The source explicitly confirms there is no Simplified-tier fallback in this phase: excluded relationships disappear from the rendered scene, although the underlying graph data remains.
- The selection pass is event-driven rather than per-frame, which is the correct constraint to preserve. The main unresolved product/performance decision is therefore not whether to move the ranking into the animation loop; it is how to make the default scene bounded without making the rest of the user's relationships visually undiscoverable.

**Repair gate:** do not simply flip the feature flag to on. That would silently hide all but the selected 150 detailed links on dense graphs and may change the meaning of the galaxy. The next implementation needs an approved representation contract for over-budget links (for example, lightweight simplified lines or density/cluster aggregation), including selection/focus promotion, zoom behavior, accessibility/discoverability, and a clear rule for when the full relationship set is inspectable. Then add pure selection/representation tests and a browser-level large-graph acceptance test. No SB-004 code change is authorized or committed in this follow-up.

**Evidence paths:** `packages/web/src/graph/renderModel.ts` (default flag, selector, budget); `packages/web/src/graph/Graph3D.tsx` (lines around 300, 3740–3790, and 4550–4580); `packages/web/src/graph/graph3dHelpers.ts` (existing LOD behavior). Latest inspected blob SHAs: `renderModel.ts` = `aee4733a311642c22cf0fb5edd331d9af50f6823`; `Graph3D.tsx` = `63348860a3f4bbcfd137c977c65bbb6ec5b92f03`; `graph3dHelpers.ts` = `25ecfc49d55633bc5ce05c37bf56c82f3f302d14`.



### SB-005 — cluster/lens frame-loop trace (2026-12-26)

The primary hot-path issue is reproduced directly in source structure:

- Inside Graph3D's animation-frame callback, the code reads `clusterRef.current` and, whenever a cluster is active, runs `dataRef.current.nodes.filter(...)` to construct a new `workNodes` array.
- That array is passed to both `satellites.update(...)` and `subAgents.update(...)` on every frame. The no-cluster path reuses the original node array and does not allocate this filtered array.
- The work set changes only when graph data or the active cluster/lens changes, so the repeated full-list filtering and array allocation are not required to preserve correctness. A precomputed/ref-held work set rebuilt on those state transitions is the likely root-cause remedy.
- Separate per-frame allocations also exist in the visitor hazard mapping (`new THREE.Vector3()` per active visitor) and should be measured/handled as a distinct subfinding rather than mixed into the cluster-filter fix.

**Repair gate:** a narrow SB-005a implementation can cache the cluster-filtered work-node array and rebuild it only when nodes or cluster membership changes, while preserving the current behavior that Soumaya/fleet work is restricted to visible lens members. Add tests for no-cluster identity, cluster membership, graph-data replacement, and cluster transitions. Before coding, trace the lifecycle of `dataRef` and `clusterRef` updates so the cache cannot become stale; then profile large and small graphs. The visitor-vector allocation remains a separately measured follow-up. No SB-005 code change is authorized or committed in this follow-up.

**Evidence path:** `packages/web/src/graph/Graph3D.tsx`, animation-frame section around lines 2175–2245. Latest inspected blob SHA: `63348860a3f4bbcfd137c977c65bbb6ec5b92f03`.


### SB-008 — per-turn memory scan and prompt growth (2026-12-26)

The shared context builder confirms both database and prompt-size costs:

- Every `buildCompanionContext()` call constructs a `NodesRepo` and calls `nodesRepo.all()`. That repository method selects every live, non-archived, non-deleted, non-superseded node for the space and materializes each row as a full `GraphNode`.
- The builder then traverses that full array multiple times to derive the total, all high-importance hubs, all type counts, and every action-kind node.
- The resulting hub and action lists are interpolated without a cap into the system telemetry prompt. Thus the issue is not only a full-table read on every turn; the prompt itself grows with the number of matching memories/tasks.
- This shared builder is used by both web GraphRAG and the agent loop, so a change affects both channels. Existing golden tests intentionally pin the assembled prompt byte-for-byte, and parity tests assert the exact total-count line. Any optimization must preserve those semantics where possible or deliberately update the golden contract with owner approval.
- The existing `retrievedIds` option bounds some intelligence/emotional snapshots, but it does not bound this telemetry scan/list construction.

**Repair gate:** design a bounded telemetry contract before changing prompts. Preserve an exact total and type counts via SQL aggregates; cap hub/action examples with deterministic ordering and explicit “showing X of Y” totals; avoid loading complete node bodies for telemetry. Confirm whether task counts/status and hub ordering should match current `NodesRepo.all()` semantics. Add tests with large seeded spaces proving prompt-size ceilings, exact aggregate counts, stable top-K ordering, and parity between web and Telegram/agent contexts. Update the golden fixture only as part of the approved behavior change. No SB-008 code change is authorized or committed in this follow-up.

**Evidence paths:** `packages/server/src/chat/companionContext.ts` (shared builder, current full scan and prompt assembly); `packages/server/src/chat/__tests__/companionContext.test.ts` (byte-identical golden and channel parity tests); `packages/server/src/repositories/nodes.repo.ts` (`all()` implementation). Latest inspected blob SHAs: `companionContext.ts` = `11845952e20e51d63e03837a3b0a3267590a05e0`; `companionContext.test.ts` = `a8c4e632160fd2b9c4599043092b98a2fdc5dc2f`; `nodes.repo.ts` = `337182a91e7d6863e6641fa76f58d4449c2455b4`.


### SB-005a — cached cluster work-node set implemented (2026-12-26)

A narrow code repair is now committed:

- Added pure `selectWorkNodes()` to `graph3dHelpers.ts`.
- Added tests for no-cluster identity, the existing empty-cluster behavior, cluster filtering/order, and graph replacement.
- `Graph3D.tsx` now stores the derived work-node array in a ref and rebuilds it when graph data or cluster state changes. The animation callback reads that ref instead of allocating/filtering the full node array every frame.
- The visitor hazard-vector allocation noted in the earlier trace is intentionally not included in this isolated change.

Commits:
- `ad1cf31234c87b065946bee8ec967bca6ef9f69d` — helper
- `634fe185660246b9826d9ceef5ffd60c12d30430` — regression tests
- `e25b46ba5fd9ff660e99bc997db45883f54c7503` — Graph3D integration

**Status: IMPLEMENTED — NOT VERIFIED.** The repository environment still cannot execute Vitest/typecheck/build. No runtime profiling has been performed, so performance impact is structurally addressed but not measured. Do not close SB-005 until the tests, typecheck, large-graph profile, and lens-transition acceptance checks pass.


### SB-006 — presentation-cadence telemetry and adaptive-controller gap (2026-12-26)

Current source confirms the measurement exists but is not part of the adaptive decision:

- `perfStats.ts` records three independent series: Graph3D tick work, renderer submission duration, and wall-clock gaps between actual renderer submissions (`present`). The snapshot exposes p50/p95/p99 for all three.
- `Graph3D.tsx` currently feeds the adaptive controller only `tick.p95 + render.p95` as `workMs`; `present.p95` is not used by the controller.
- A naive comparison of `present.p95` with the configured frame budget would falsely punish devices whose physical display refresh rate is below the selected FPS cap. A safe fix must separate the display's sustainable baseline cadence from missed/late frames and account for the render-rate cap's intentional skips.
- The current instrumentation counts gaps above 25ms as dropped frames, but that fixed threshold also misclassifies intentional 30-FPS pacing as dropped frames.

**Repair plan:** add an explicit cadence-quality signal that is normalized against the device's measured baseline and configured cap, and feed that into the adaptive controller only when the signal distinguishes involuntary missed frames from intentional cap pacing. Add tests for 30/45/60-FPS caps, 30-Hz displays, intentional skipped frames, and sustained jank. Do not use raw `present.p95` as a work duration or lower quality based on a device's native refresh ceiling. No SB-006 code change in this pass.

### SB-007 — global drawing-buffer pixel budget (2026-12-26)

Current `graphicsConfig.ts` caps pixel ratio by quality tier (up to 2x) and device DPR, but the cap is independent of viewport area. Thus a large viewport can still allocate a much larger drawing buffer than a small phone at the same DPR. `adaptiveController.ts` can lower DPR by rung, but it also has no explicit pixel-count ceiling.

**Repair plan:** introduce a single documented maximum drawing-buffer pixel budget, resolve the effective DPR from viewport area and device DPR, and ensure adaptive-rung updates cannot exceed that ceiling. Cover tiny phones, high-DPR tablets, desktop windows, resize changes, battery saver, and explicit render-quality settings. Select the ceiling from the existing device evidence/graphics design constraints rather than an unmeasured arbitrary constant; profile memory and GPU behavior before closure. No SB-007 code change in this pass.

**Evidence paths:** `packages/web/src/graph/perfStats.ts` (independent present ring and snapshot); `packages/web/src/graph/Graph3D.tsx` (adaptive sampling); `packages/web/src/graph/adaptiveController.ts` (work-only sample contract); `packages/web/src/graph/graphicsConfig.ts` (DPR/tier resolution).


### SB-016 — persistent PWA cache ceilings implemented (2026-12-26)

The service worker now bounds its persistent large-asset and narration caches:

- Heavy model/decoder cache: maximum 12 entries and estimated 160 MiB, using response `Content-Length` where available and a conservative 40 MiB fallback per unknown-size entry.
- Narration cache: maximum 80 entries and estimated 48 MiB, using a 2 MiB fallback for unknown-size clips.
- Oldest entries are evicted first when either the entry or byte ceiling is exceeded.
- Narration clips now use their own named cache, so the narration eviction policy cannot accidentally evict model assets (and vice versa).
- The service-worker activation cleanup preserves both persistent caches while still removing obsolete build-stamped app caches.

Commits:
- `c94a93f60ce5fded6c67d6f32bcddb99c132a809` — cache bounds
- `21da0ed36c4b1354273c1755c2b894fa7990d30d` — separate narration cache

**Status: IMPLEMENTED — NOT VERIFIED.** No service-worker/browser test harness was executed. Validate offline model loading, cache eviction order, cache quota failures, revalidation, narration isolation, and upgrade/activation behavior before closing SB-016.


### SB-009 / SB-010 — continuity and webhook delivery: deeper source trace (2026-12-26)

**SB-009 — browser conversation persistence**
- `ChatDock.tsx` explicitly stores its conversation under a per-brain `localStorage` key (`brain.chat.<space>`). The browser owns the authoritative full transcript; it is not a server thread.
- `POST /api/chat` and `POST /api/chat/agent` accept a bounded, caller-supplied `history` array (maximum 16 turns; each text maximum 4,000 characters). The routes pass that history into the model call but do not write the transcript to durable storage.
- The current relational schema inventory contains no conversation/thread/message table. The existing `episodes` and memory nodes are not equivalent: they are derived memory artifacts, not a faithful ordered transcript and must not be repurposed as one.
- Consequence: another device/browser cannot recover the same conversation from the server. Clearing browser storage or changing devices loses the transcript. This is a continuity limitation, not evidence that long-term memory nodes were lost.
- **Do not implement a quick transcript table yet.** The transcript can contain highly private personal data and the current `x-space-id` is a bearer credential. A safe design must specify per-space ownership, access checks on every read/write/delete, retention and user-controlled deletion, export, maximum transcript size, pagination, concurrent-device ordering, migration from localStorage, and whether Telegram and web share one thread or maintain separate channel threads. It must also specify whether attachments, citations, tool calls, approvals, and generated content are persisted; extracted attachment text should not be silently copied into long-term transcript storage.
- Acceptance proposal: server thread API with stable thread/message IDs, deterministic ordering under concurrent sends, bounded recent-context retrieval, explicit retention/deletion semantics, safe one-time local migration that does not duplicate messages, and tests proving one space cannot read another space's thread. Preserve local-only operation as a supported fallback only if the product explicitly chooses it.

**SB-010 — Telegram inbound delivery and short-term history**
- `TelegramHistoryTurn[]` is held in a module-level `Map` keyed by `spaceId + chatId`; only the latest 10 exchanges are retained, and each side is truncated to 1,000 characters. The source comments explicitly acknowledge it is lost on process restart.
- The webhook route verifies both the secret URL segment and Telegram's secret-token header, then sends HTTP 200 **before** calling `handleTelegramUpdate` asynchronously. A later processing failure is only logged. Telegram therefore sees the update as acknowledged and will not retry it; a process crash or handler failure after the 200 can lose the inbound update.
- The current `TelegramUpdate` shape only models `message`; it does not declare or persist Telegram's `update_id`. No durable inbox, uniqueness constraint, processing lease, or completion state is visible in this path. Existing outbound notification outbox support does not solve inbound webhook durability.
- `/unlink` clears the process-local history by chat ID, but there is no durable conversation record to delete today. A future persistent implementation must scope records to both the linked brain and Telegram chat, and unlink must revoke access and apply the documented retention/deletion policy without accidentally deleting another brain's data.
- **Do not simply move the current Map into SQLite and call the finding fixed.** Durable transcript storage and durable inbound delivery are separate concerns. The safe design needs: (1) persist the raw, validated update keyed by Telegram `update_id` before returning success; (2) uniqueness/idempotency for duplicate webhook deliveries; (3) a durable worker claim with lease/retry/recovery after crash; (4) explicit states for accepted, processing, completed, and terminal failure; (5) bounded retry/dead-letter visibility; (6) deterministic handling of per-chat ordering; and (7) idempotent side effects so a retry cannot duplicate memory capture, approvals, rewards, or outbound replies.
- The current handler's direct side effects (commands, note appends, ingestion, agent approvals, and outbound replies) make a blanket retry unsafe. Before implementing the inbox, map each command's side effects and introduce idempotency at the side-effect boundary. A database transaction cannot atomically include Telegram's external send; use an outbox for replies and document the unavoidable ambiguous-send case.
- Acceptance proposal: tests simulate duplicate update IDs, two updates arriving out of order, worker crash after claim, crash after side effect but before completion, retry after timeout, unlink while queued, and multi-instance workers. Verify each update's durable state and side effects exactly once where technically achievable; represent outbound delivery as at-least-once/ambiguous rather than promising impossible exactly-once delivery.

**Decision for this pass:** SB-009 and SB-010 remain open. This source trace confirms the architectural gaps but does not authorize a schema migration or production behavior change. The next implementation unit should be a reviewed design/ADR covering transcript privacy and Telegram inbox idempotency together, while keeping their storage/lifecycle contracts distinct.


### SB-011 / SB-017 — authentication and response-header security: deeper source trace (2026-12-26)

**SB-011 — bearer credential and passcode rotation**
- `SpacesRepo` documents the random 128-bit space ID as the client bearer key. The API's `requireSpace` middleware trusts the `x-space-id` header when that ID resolves to an existing space; possession is sufficient for access.
- `changePasscode()` verifies the current passcode and replaces the scrypt hash/salt, but intentionally leaves the space ID unchanged. Its source comment explicitly records that existing devices continue to work and that a leaked ID is not revoked by changing the passcode.
- This is a known credential-model limitation, not a missing passcode check. The current model has no independently revocable session token layer in the inspected middleware path.
- **No in-place token rotation is safe yet.** Existing clients persist the space ID and use it as their API credential; Telegram and other integrations may also rely on the same identity. Rotating it without a migration and recovery protocol can strand legitimate devices, while keeping old IDs valid defeats revocation.
- Design requirements before implementation: introduce versioned sessions/credentials with server-side revocation and expiry; retain a deliberate migration window for existing clients; provide a recovery path if all sessions are revoked; inventory web, PWA/offline queue, Telegram linking, push, and background integrations; define logout-all and per-device logout; ensure secrets never enter logs/URLs; rate-limit session issuance and revocation; test concurrent rotation and stale clients. A passcode change should have an explicit policy (retain current sessions or revoke all) and communicate that policy to the user.
- **Status remains open / design required.** The source confirms the limitation, but no production credential migration is made in this pass.

**SB-017 — Content Security Policy**
- The shared `securityHeaders()` middleware currently sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `X-DNS-Prefetch-Control: off`; it does not set either `Content-Security-Policy` or `Content-Security-Policy-Report-Only`.
- The middleware is installed globally by `createApp()`, so it is the natural central point for a policy, but the policy itself cannot be safely guessed from the header list alone. The app uses a Vite-built frontend, external AI/provider APIs, WebGL assets/workers, and browser voice/network features; overly strict `script-src`, `connect-src`, `worker-src`, `img-src`, or `media-src` directives could break real functionality.
- Safe sequence: inventory actual production origins and runtime resource loads; generate a restrictive candidate with explicit nonce/hash strategy if inline scripts exist; deploy report-only separately from enforcement; collect and classify violations without logging sensitive query strings or user content; add automated header and browser smoke tests; only then consider enforcement after owner review.
- Do not add a permissive policy such as `default-src *` or `unsafe-inline` as a cosmetic checkbox, and do not switch to enforcement without browser acceptance evidence. No CSP code change is made in this pass.

**Decision for this pass:** SB-011 remains design-gated due credential migration risk. SB-017 remains design- and runtime-gated because the allowed-origin/resource inventory and report-only evidence are not yet available.


### SB-012 — background job claims and maintenance queue: deeper source trace (2026-12-26)

- `maintenance/agent.ts` has a module-level `issuedJobs: Map<string, number>` for non-patrol job claims, with a 20-second TTL. Its own comment says this is safe only because browser and server loops currently hit the same single process; multiple instances would need a database claim.
- The same module's user-requested priority queue is a module-level `requestedJobs: Map<string, number[]>`. The source describes requests as best-effort and naturally drained. A restart loses queued requests.
- `index.ts` uses a process-local `running` boolean to prevent overlapping autonomy ticks and a process-local rotating space cursor. The cursor reset is explicitly considered harmless for fair batch rotation, but the running guard is not a cross-instance lock.
- This is not one uniform failure mode. The rotating cursor is scheduling fairness state that can safely reset; the requested-maintenance queue represents user intent and can be lost; the 20-second issued-job map is a duplicate-suppression mechanism that fails across instances and expires independently of job completion. Treating all three as one generic persistent queue would overbuild the system and could change autonomy behavior.
- Existing durable mechanisms are already present for other work classes (for example, notification outbox, push outbox, tool approvals, and source-processing leases). Reuse their proven lease/idempotency patterns where the semantics match; do not replace them or conflate their lifecycle with maintenance jobs.
- **Design required before implementation:** inventory every producer and consumer of `requestMaintenance`, `withClaim`, and `selectJob/executeJob`; classify each job as disposable, retryable, or user-requested; define claim ownership, lease expiry, heartbeat/renewal, completion/failure, and idempotency for each side effect; decide whether deployment is actually multi-instance on the target host; and specify what the UI reports when a user-requested maintenance item is queued, running, failed, or lost.
- Acceptance proposal: two independent worker instances cannot claim the same non-idempotent job; expired leases recover after worker death; a requested maintenance item survives restart or is explicitly surfaced as not retained; job execution retries do not duplicate logs, rewards, memory merges, or outbound sends; and fairness remains bounded as tenant count grows.
- **Status remains open.** Source confirms process-local state and its stated single-instance assumption, but deployment topology and the production impact of losing a requested queue item still need operational evidence. No code change made.


### SB-014 — AI capability honesty: first source corrections (2026-12-26)

- Corrected `packages/server/src/chat/companionContext.ts` so the telemetry heading no longer claims awareness of all tabs/pages or full access. It now explicitly describes the data as a partial, potentially stale per-turn snapshot and instructs the model not to claim exhaustive inspection.
- Corrected `soul.md` so Soumaya no longer claims to have read everything the owner has ever entrusted to the brain. Recall is explicitly limited to memories, search results, and context actually available in the current turn; the truthful-recall value now warns that relevance samples are not exhaustive.
- Corrected `identity.md` to remove the same exhaustive-memory implication.
- These are targeted source corrections, not a complete SB-014 closure: other prompt templates, tool descriptions, generated persona copy, and channel-specific responses still need a systematic capability-claim review. Tests and runtime behavior remain unverified because the test runner is unavailable in this environment.
- Implementation commits: `fdab65d87f4e0929d68340b9f6cdc60cc38bd39c` (telemetry), `b88e32290f1de17cee7735d073d79a7c658fb8e6` (identity), `a1773f1e3f08e45970d40e4cf4e474d1f28c8f2e` and `423a7c61089096f3f46560d4ef7e2c89bc7f5432` (soul).
- **Status: partially implemented; not verified; keep open.**


### SB-013 — product identity versus per-space companion name: source trace (2026-12-26)

The initial finding was directionally correct but imprecise about where the name lives. The source and product spec establish three separate concepts:

- `space.name` is passed by `App.tsx` to `WelcomeIntro` as `companionName`; the welcome copy explicitly says this is the name the owner gave the companion. `CompanionPanel` also receives a `spaceName` display prop and uses it when telling the owner who to talk to.
- The product name remains **Soumaya**. `docs/specs/product-coherence.md` explicitly says Soumaya is the product/system name and the companion is referred to by the owner's chosen name. `WelcomeIntro` uses “Soumaya” for the product and `companionName` for the conversational companion.
- The runtime identity layer (`identity.ts`) loads the shared `soul.md`; its per-space `space_meta.soul` override is freeform style/character guidance (“how Soumaya should sound”), not a companion-name field. The shared soul and identity docs still identify the runtime persona as Soumaya.
- Runtime reach is broader than one chat screen: `chat/graphrag.ts` passes `soulTextFor()` into the LLM answer path; `agent/loop.ts` also loads the same per-space soul before composing the tool-using system prompt; Telegram messages route through the agent/chat paths. `communication/context.ts` bundles the same soul text for proactive communication consumers. These paths currently receive the soul text, not a separate typed companion-name field.
- UI surfaces already use the space name in multiple places (including the welcome card, chat/action labels, companion panel, and Telegram link/digest presentation). This means the visible name and model self-identification can diverge even when the UI itself looks consistent.
- Therefore the mismatch is not that the product should be renamed per space. It is that the UI can address the companion by the owner's chosen `space.name` while the runtime prompt/persona still speaks as Soumaya. The current audit must preserve the product/companion distinction and must not silently treat a style override as an identity setting.

**Repair gate:** define a single identity contract with distinct `productName` (fixed “Soumaya”) and `companionName` (per-space chosen display name, currently represented by `space.name`). Trace every runtime prompt and channel before implementation: GraphRAG chat, agent loop, Telegram, proactive notifications, generated prose, UI labels, and default/fallback behavior for legacy spaces. Ensure that user-supplied names are treated as display identity only, not as instructions or a security boundary. Add tests proving two spaces can have different companion names while both retain the Soumaya product identity, and that an empty/legacy name falls back consistently. No identity code change is made in this trace because the full injection path and cross-channel contract have not yet been established.

**Evidence paths:** `packages/web/src/components/WelcomeIntro.tsx`; `packages/web/src/App.tsx`; `packages/web/src/components/CompanionPanel.tsx`; `packages/server/src/identity.ts`; `packages/server/src/auth/spaces.ts`; `docs/specs/product-coherence.md`. This corrects the wording of the initial finding without closing it.

### SB-018 / SB-021 — production image and lint-gate feasibility trace (2026-12-26)

**SB-018 — Docker runtime image:** the current Dockerfile's runtime command is `npx tsx packages/server/src/index.ts`. The server package declares `tsx` and TypeScript as development dependencies, and the runtime executes TypeScript source directly. The server also imports `@brain/shared`, whose package currently exports TypeScript source. Therefore, simply pruning development dependencies or copying only a compiled `dist/` directory would break startup. A safe image reduction needs a deliberate server build/output strategy (including shared-package compilation and native SQLite module compatibility), followed by a runtime smoke test and image-size comparison. No Dockerfile change is made until that build contract exists.

**SB-021 — lint gate:** root `package.json` exposes tests, typecheck, and web build scripts, but no lint script. The inspected root and web/server package manifests contain no ESLint dependency or lint command; conventional root ESLint config paths are absent. Adding a `lint` script that invokes an undeclared tool would create a broken gate, not improve quality. The next safe step is to choose the static-analysis tool and configuration as an explicit repository decision, then add it with pinned dependencies and a clean baseline. The user has separately prohibited GitHub Actions, so this audit does not add or modify Actions workflows. No lint or CI success is claimed.

**Status:** both findings remain open. The evidence narrows the work required; it does not justify a cosmetic configuration change.

### SB-008 — bounded companion telemetry implemented (2026-12-26)

**Source change:** `packages/server/src/chat/companionContext.ts` no longer calls `NodesRepo.all()` for per-turn telemetry. It now:
- obtains exact live/current memory totals using SQL `COUNT(*)`;
- obtains exact per-type totals using SQL `GROUP BY`;
- retrieves at most eight high-importance hub examples and eight action examples using deterministic SQL ordering;
- obtains exact total hub/action counts separately and marks example lists as truncated when more than eight exist;
- avoids materializing GraphNode content, tags, aliases, and other unused columns for this telemetry block.

The filters intentionally match the previous live graph semantics: current space, not deleted, not archived, and not superseded. Both web chat and agent/Telegram paths share this builder, so the optimization applies to both without splitting parity.

**Regression coverage added:** `packages/server/src/chat/__tests__/companionContext.test.ts` adds a large-space case asserting exact aggregate totals, top-eight truncation, and exclusion of lower-ranked examples. Existing byte-for-byte golden prompt coverage remains in place; for spaces with eight or fewer examples, the headings remain unchanged.

**Commits:** `28e592e` (SQL aggregates and bounded examples), `d646389` (preserve small-space prompt format), `9af7197` (large-space regression test).

**Status:** IMPLEMENTED — NOT VERIFIED. No test runner or database performance harness was available in this session. The golden test, new large-space regression, full server suite, and SQLite query-plan behavior still need to run. No deployment or merge.


### SB-023 — preserve Battery Saver in Auto graphics mode (2026-12-26)

- **Root cause:** `resolveGraphics()` replaced all saved fields with the detected Auto preset. That reset `batterySaver` to the preset's default `false`, so the later Battery Saver limits never ran in Auto mode even when the user had explicitly enabled the setting.
- **Fix:** Auto mode still chooses its device-detected quality preset, but now carries the saved Battery Saver preference into the resolved settings. The existing safety limits continue to apply after adaptive-rung resolution: bloom off, render pixel ratio capped at 1, FPS capped at 30, and heavy scenery off (unless the explicit scenery override is on, which remains the existing documented override contract).
- **Regression tests:** added coverage for Auto mode with Battery Saver on, Auto mode with an adaptive rung requesting higher quality, and Auto mode with Battery Saver off.
- **Status: IMPLEMENTED — NOT VERIFIED.** Tests were added but could not be run in this environment. The browser settings flow and device behavior still require runtime verification.


### SB-024 — allow nested controls to consume Escape (2026-12-26)

- **Root cause:** `useDialogA11y()` registered its document keydown listener in capture phase and closed the dialog for every Escape. That ran before a nested control's own key handler. In MindPanel, Escape was intended to cancel inline thought editing, but the parent dialog could close first.
- **Fix:** the shared dialog handler now listens in the normal bubble phase and ignores Escape when a child has called `preventDefault()`. MindPanel's inline editor now prevents default and stops propagation when Escape cancels the edit. Tab trapping remains in the dialog handler.
- **Regression test:** dispatches Escape from a nested input that consumes the key and asserts the parent dialog stays open. Existing Escape-close and Tab-trap tests remain in place.
- **Status: IMPLEMENTED — NOT VERIFIED.** Test execution and browser-level keyboard/focus verification remain outstanding.


### SB-025 — make Codex completion achievable with shipped content (2026-12-26)

- **Root cause:** `codexProgress()` counted every registry relic in its denominator. The shared relic registry explicitly marks Scale and Quiet/Archive relics `discoverable: false` because those worlds do not exist in the app yet. Those entries remain visible in the Codex, but no user can find them; they therefore permanently prevented 100% completion.
- **Fix:** Codex entries now carry `countsTowardCompletion`. Relics inherit this from the registry's `discoverable` flag. Deferred relics remain visible as locked entries but are excluded from the overall and relic-category completion denominator. When their world is shipped and the registry flips `discoverable` to true, they automatically re-enter the completion target.
- **Regression test:** builds the current Codex, simulates every currently eligible entry being discovered, and asserts completion reaches 100% while deferred relics remain undiscovered and excluded.
- **Status: IMPLEMENTED — NOT VERIFIED.** Test execution and a browser check of the Codex panel/achievement/unlock gate remain outstanding.


### SB-005 — remove visitor movement vector allocations (2026-12-26)

- **Earlier fix retained:** active cluster/lens work-node selection is cached and no longer filters the full memory list inside the animation frame loop.
- **New source finding:** `visitors.ts` created a fresh target-position vector, direction vectors, an arrival offset vector, and cloned vectors while moving each active visitor on every frame. This contradicted the rendering architecture's stated allocation-free visitor-update contract.
- **Fix:** `makeVisitors()` now owns reusable target, wanted-position, and direction scratch vectors. The per-frame update mutates/reuses those vectors for arrival, loiter, and departure; the arrival offset is applied as scalar coordinates rather than allocating a new vector. The scratch vectors do not escape the synchronous update loop.
- **Commit:** `5fae51a` (scratch-vector reuse), `94da011` (remove remaining arrival-offset allocation).
- **Status: IMPLEMENTED — NOT VERIFIED / NOT PROFILED.** No test runner or browser profiler was available. Verify visitor arrival/loiter/flee/departure behavior and compare allocation/GC traces on representative mobile and desktop devices. This does not close the broader Graph3D hot-path allocation review; Soumaya's motion and other per-frame subsystems still require inspection.


### SB-005 — extend allocation-free animation work (2026-12-26)

Additional hot-path fixes on the repair branch:

- `visitors.ts`: visitor target, wanted-position, and direction vectors are reused through the animation update; arrival offsets are applied as scalar coordinates. `getActive()` now reuses its result array and per-slot records rather than filtering/mapping and allocating records on every read.
- `Graph3D.tsx`: visitor hazard world positions are written into a reusable vector array instead of allocating one `Vector3` per active visitor each tick. The same active-visitor snapshot is reused for the count/follow check later in that tick. Memory-follow delta and camera-basis vectors are reused.
- `soumaya.ts`: docking, distress, orbit, placement, removal, task-label positioning, and engine-plume movement now use reusable scratch vectors. The plume's rotated exhaust offset is reset before each quaternion transform so rotation does not accumulate across frames. The one-time initial plume position remains a one-time allocation; curve-following still uses the existing Three.js curve helpers, whose tangent implementation may allocate internally.
- `Graph3D.tsx`: ship/station/figurine camera-follow modes now reuse position, direction, camera, target, and panel-offset vectors; the camera tween receives a value object rather than a scratch-vector reference.

- `satellites.ts`: beacon movement and beam/impact placement reuse scratch vectors and one color scratch. Active-beacon records, the beaconed-ID set, and active position snapshots are reused; position vectors come from a preallocated pool sized to the fixed beacon count.
- `subAgents.ts`: escort, defender/scout, and tender movement reuse aim/direction vectors instead of constructing target and direction vectors every frame. The followable fleet-craft list and its records are reused when the camera is following a fleet unit. The now-unused per-node vector conversion helper was removed from both satellite and sub-agent modules.
- `Graph3D.tsx`: visitor and beacon hazard context objects are now stable across ticks as well as their arrays/vectors; no per-frame context object is created while handing positions between visitors and defenders. The visitor snapshot is refreshed after visitor movement so count/follow checks preserve their previous same-tick semantics.
- Added `visitors.test.ts` coverage for stable active-visitor snapshot identity and continued movement toward the target.

**Commits:** `5fae51a`, `94da011`, `bc6b39c`, `d032f78`, `f0b1117`, `d9c94f5`, `126117f`, `4fefe4b`, `629dd6a`, `a488652`, `d426da9`, `df48888`, `f343df4`, `50d55fb`, `f2cde10`, `17a8ffb`, `dd28d02`, `be18eb7`, `649d609`, `338379d`, `3a6fbdb`.

**Status: IMPLEMENTED IN THESE PATHS — NOT VERIFIED / NOT PROFILED.** The new visitor regression test and existing graph suites have not been executed. Other graph actors (including satellite/sub-agent snapshots), Three.js curve internals, and all device-specific GC/frame-time behavior remain to be inspected/profiled; do not mark SB-005 closed from source edits alone.


### SB-020 — prevent proactive arrival from interrupting first-run onboarding (2026-12-26)

**Confirmed defect:** the autonomous Soumaya-hail effect described itself as waiting until the Observatory settles, but its actual gate checked only that a space existed and data had loaded. Its seven-second timer could therefore fire while the first-run Welcome card, Observatory, Legend, a dock panel, or Chat was still active. That contradicted the existing one-surface-at-a-time onboarding policy and could make the ship/message compete with the welcome sequence.

**Fix:** introduced the pure `canScheduleAutonomousHail` predicate and gated the timer on space readiness, loaded data, closed Welcome/Observatory/Legend, settled Observatory state, no open dock panel, and closed Chat. The effect now clears/restarts its timer as those surfaces change. Added regression coverage for each gate and the fully settled state.

**Commits:** `264c857`, `2892820`, `2db14fc`.

**Status: PARTIALLY IMPLEMENTED — NOT VERIFIED.** Vitest/typecheck/build and first-run browser acceptance have not been run. Great Station organization remains unresolved pending precise reproduction and product-behavior confirmation; do not treat the broader SB-020 finding as closed.


### SB-020 — explain the People-world gate in Help (2026-12-26)

**Confirmed gap:** the route board hides the People world until the server reports `peopleGateOpen`, but the Help manual did not explain why that destination might be absent or what the user could do to open it.

**Verified server rule:** at least 3 people; each person must be connected by graph edges to at least 2 other (non-person) graph entries; and at least 1 non-person graph entry must be connected to 2 different people. The server evaluates this against the space's own graph. The configured deployment owner space(s) are exempt from progression gates on their own brain only when their IDs are listed in `OWNER_SPACE_IDS`; unset means no exemptions. The route board remains server-authoritative.

**Fix:** added a searchable Help card titled “Why the People world may be locked,” with the exact unlock requirements and a one-tap “Open Mind to add people” action. Added a HelpPanel regression test for the explanation and navigation action. Corrected the stale `CLAUDE.md` statement claiming no owner bypass exists, documenting the actual `OWNER_SPACE_IDS` behavior and threshold.

**Commits:** `64e99dc` (Help copy), `80fa8d2` (initial regression test), `7fb79b5` (copy accuracy), `c94d8a2` (regression wording), `c8de7ce` (linking guidance), `d90df92` (owner-gate documentation), `3bf9c0c` (exact gate terminology).

**Status: IMPLEMENTED — NOT VERIFIED.** Tests, typecheck, and build remain unrun. The separate Great Station organization finding remains open.
- 2026-12-26: Continued SB-014 channel review. The primary GraphRAG answer prompt still claimed the companion knew the user's entire mind and whole life; corrected it to state that only retrieved memories/documents/summaries and conversation context are available, retrieval may be partial, and missing information must be acknowledged. Updated the golden prompt fixture's corresponding claims and telemetry heading to match the bounded, non-live-tab telemetry contract already implemented in `companionContext.ts`. Commits: prompt `3b267ee2628f593a20952d32059f57d4f16f1d63`; golden fixture `785880ed1ed0d8868b42dad0a1762c7efc95c6e0`; audit update `8e2706e4e7ce5a4ce9555a97a03b6870d5b6e851`. Reviewed the shared agent loop and proactive communication-context entry points; they use the shared companion-context builder, but channel-specific delivery and tool descriptions remain to be checked. No tests/typecheck/build could be run in this environment; the golden test remains unverified.

## Progress snapshot — 2026-12-26

- Total tracked findings: **30** (SB-001 through SB-030).
- Fully closed with executed verification: **0**. No finding is marked closed because the repository test/build/runtime checks have not been executed in this environment.
- Implemented source fixes awaiting verification: **8** (SB-008, SB-015, SB-016, SB-023, SB-024, SB-025, SB-026, SB-029).
- Partially implemented, with material work still open: **3** (SB-005, SB-014, SB-020).
- Not yet implemented / awaiting design, owner decision, or runtime evidence: **19** (SB-001–004, SB-006–007, SB-009–013, SB-017–019, SB-021–022, SB-027–028, SB-030).

These are audit findings, not necessarily nine separate coding tasks: several findings require owner decisions, production evidence, cross-channel design, or browser/device verification rather than a quick source edit. Counts change only when a finding is verified and its acceptance criteria are met.


### SB-026 — enforce Research Mode for daily-log cloud generation (2026-12-26)

**Confirmed defect:** `daily_log` is intentionally excluded from the paid-job set and described as a free core duty that uses the offline heuristic. However, `executeJob()` called `ctx.llm.generateDailyLog()` unconditionally. A configured cloud provider could therefore receive a daily-log request even while Research Mode was disabled. This contradicted the maintenance agent's own comment and the existing test contract.

**Fix:** the job now calls the cloud provider only when both Research Mode is enabled for that space and the provider is available. Otherwise it instantiates the deterministic `HeuristicProvider` for the local daily log. When cloud generation is allowed, the job now uses `buildCommunicationContext()`, passing Soumaya's soul in its dedicated argument slot and incorporating the already-evidence-gated communication preferences and gentle-tone signal alongside the existing user persona.

**Regression test:** `packages/server/src/__tests__/agent.test.ts` simulates an available cloud provider and separately verifies that neither Research Mode OFF nor an exhausted USD budget calls its `generateDailyLog` method; both cases still write a local daily log.

**Commits:** implementation `58af4225c37b4a216bdccad1cc0bd708d0868cfb` and USD-budget gate `e3e72719e3c4407bbf133198d2fd4d712e7077fa`; regression tests `6ded89180e8dd5b6500f6fc4b7e966c944d1c5db` and `33530b8a890a947bffb439e2f2e71de8352b5f0f`.

**Status: IMPLEMENTED — NOT VERIFIED.** Tests, typecheck, and build remain unrun in this environment. The fix is committed to the repair branch only; no merge or deployment.

### SB-027 — Telegram /link is outside the dedicated authentication limiter (2026-12-26)

**Confirmed source path:** `/api/space/auth` is mounted with `AUTH_RATE_LIMIT_MAX` (default 10/minute), but Telegram linking authenticates by calling `SpacesRepo.authOrCreate()` directly from `handleTelegramUpdate()`. The webhook route is mounted separately and only receives the generic API per-IP limiter (default 300/minute). No per-chat or per-account failed-passcode throttle was found. Multiple Telegram chats can share the webhook source IP, and the per-space auth limiter is bypassed entirely.

**Required design:** durable per-chat and normalized-account attempt accounting, bounded backoff/lockout, privacy-safe responses, retention/cleanup, and multi-instance correctness. Must not create an easy denial-of-service vector against a victim's account. Do not add a process-local-only throttle and call it complete. No code change made pending the durable design.

### SB-028 — Telegram /link transmits a reusable passcode in chat (2026-12-26)

**Confirmed source path:** Help instructs the user to send `/link <name> <passcode>` using the same credentials as the web app. The handler passes the raw command argument into `authOrCreate()`. Its success message asks the user to delete the command afterward, but that does not guarantee removal from Telegram notifications, synchronized clients, exports, or backups.

**Required design:** replace reusable passcode entry with a short-lived, single-use linking code generated from an already-authenticated web session. The code should be scoped to one brain and one linking action, expire quickly, be stored hashed, be consumed atomically, and be revocable. Do not log or echo the raw code. No code change made pending the authentication/session design and owner approval.

### SB-029 — Telegram /link usage example contradicted passcode policy (2026-12-26)

**Fix:** removed the invalid 7-character `hunter2` example from the malformed-command response and replaced it with a direct statement that new passcodes must be at least 8 characters. Added a regression test in `packages/server/src/__tests__/telegram.test.ts`.

**Commits:** source `f0418259bac8798669659a43402f9556dd5a9607`; test `edd60c17592b7e6742fcc269f66351e8daac1fe4`.

**Status: IMPLEMENTED — NOT VERIFIED.** No tests, typecheck, or build were run in this environment.

### SB-030 — Telegram group chats can be linked to a private brain (2026-12-26)

**Confirmed source path:** `TelegramUpdate.message.chat` contains only an `id`; the handler does not inspect Telegram's `chat.type`. The `/link` command calls `TelegramLinksRepo.link(chatId, spaceId, spaceName)` for any chat ID, and subsequent messages in that chat are routed to the linked brain. The same link table is also used for proactive daily digests. Telegram group and supergroup chat IDs therefore pass through the same path as private chats.

**Impact:** a user can accidentally link a private brain to a group chat. Replies containing retrieved memories, personal information, and proactive digests may then be visible to group members. The current success/help text does not warn about group exposure.

**Required repair:** require Telegram `chat.type === "private"` for linking and for all brain-scoped commands; reject group/supergroup/channel updates before reading or writing brain data. Review existing non-private rows in `telegram_links` and provide a safe unlink/migration path rather than silently changing ownership. Add tests for group, supergroup, channel, and private updates. This should be coordinated with SB-028's one-time-link-code design; no production link records or behavior were changed in this audit pass.

**Status: CONFIRMED-SOURCE — NOT IMPLEMENTED.** Private-only linking is also an explicit acceptance requirement in the Telegram linking design draft. Owner review is required before changing any existing group-link behavior.


## Mainline reconciliation — 2026-12-27 (read-only verification)

The repository's live mainline moved after this repair branch's base. This note records current-main evidence so the audit does not mistake an older repair-branch snapshot for the current product.

- Repository metadata still reports default branch `claude/soumaya-second-brain-v1-m4z4hc` at `185eb0bfc54a4c7698d19f90247579e0ab3deef7`. The canonical development branch is `main`, now at `d25a7c6e917b6ad32af4f2d34500155d28fe51c2`.
- PR #189 merged as `800f1f259c02878baeb610d54ade177ea28051ee`. PR #190 then merged the five Muse-owned deep-dive jobs (Great Station, Escape behavior, first-run onboarding, Codex completion, and People/Help) through `99fead15bef698c7d5e34af0ec2dcfcb0e41c4a3`; merge commit is `d25a7c6e917b6ad32af4f2d34500155d28fe51c2`. Therefore the earlier SB-020 statement that Great Station remained untouched is stale for current main. The merged PR reports web/server/shared tests, typecheck, build, and headless Chromium checks at laptop and phone sizes as passing. This audit has not independently rerun those checks.
- Current main contains only `.github/workflows/fly-deploy.yml`. Its push trigger still targets the old `claude/soumaya-second-brain-v1-m4z4hc` branch and its deploy job targets Fly. It does not provide a CI/deploy workflow for current `main`.
- `DEPLOYMENT.md` still describes Fly as current and contains contradictory historical deployment instructions. `CLAUDE.md` begins by saying Railway is current and that merge to main deploys, but later sections still describe Fly as current, old Fly deployment commands, and old-branch workflow behavior. These files do not provide one internally consistent release runbook.
- GitHub status on current main commit `d25a7c6` reports a successful Railway deployment context (`Soumaya - soumaya`). Its check-runs also show a failed Cloudflare Workers Builds check and a Fly.io check still in progress at the time inspected. The merged PR body separately reports its code gate green and says the Cloudflare failure predates the PR. Do not conflate these separate signals: Railway status is positive deployment evidence; Cloudflare/Fly checks are not proof that Railway failed or that Fly is production.
- The most recent GitHub Actions run returned by the repository API is still a failed Fly Deploy run on the old default branch, commit `185eb0b`, dated 2026-11-02. No Actions run for the current main merge was observed in the queried recent run page.

**Audit consequence:** SB-001 and SB-002 remain open because the GitHub default-branch setting and repository release documentation/workflow are still inconsistent, even though current main has a successful Railway deployment status. Do not change the default branch, delete the old workflow, or alter deployment configuration without owner approval and confirmation of Railway's actual production/recovery settings.

**Branch divergence warning:** the repair branch is based on `800f1f2`; current main is `d25a7c6`. GitHub compare reports the repair branch as 108 commits ahead and 2 behind, with a merge base of `800f1f2`. Its changes overlap files touched by PR #190. Do not open a PR from this branch or merge it as-is. Reconcile the repair commits onto a fresh branch from current main, preserving the newer Muse fixes, before any PR is considered.


## Telegram and API boundary recheck against current main — 2026-12-27

Reviewed the current `main` versions (not just this repair branch):

- `packages/server/src/telegram/bot.ts` at `22942bd47a491634eac5dfa2b13650ea613a3ed4` still parses `/link <name> <passcode>` and calls `SpacesRepo.authOrCreate()` directly. It still contains the invalid short example `/link soumaya hunter2`; the SB-029 correction exists only on the repair branch and has not reached main.
- The current-main Telegram update type/handler does not read Telegram `chat.type`. Group/supergroup messages therefore still reach the same link and brain-routing path. SB-030 is confirmed on current main, not merely an old-branch artifact.
- The direct `authOrCreate()` call remains outside the dedicated `/api/space/auth` limiter. The Telegram webhook only has the general API/IP limiter at its mount. SB-027 remains confirmed on current main.
- The raw passcode command remains the linking mechanism, and the success message only asks the user to delete it afterward. SB-028 remains confirmed on current main.
- Positive control: `api/server.ts` mounts the brain-specific data routers behind `requireSpace`; the public top-level exceptions are health, login/space routes, and the secret-protected Telegram webhook. This is a useful tenant-boundary control, but it does not fix the Telegram authentication and chat-privacy issues above.

**Release implication:** the fixes committed on `codex/second-brain-deep-repair-2026-12-26` are not on current `main`. In particular, SB-029 is corrected in the repair branch but current main still serves the old example. Do not describe repair-branch commits as live production fixes.
