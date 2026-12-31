# Deep Pitfall Audit — Register

**Ordered by the owner, 2026-12-26:** "a deep ass pitfall check — all the issues, all the problems, everything we can solve." Headline complaints behind it: the app is **slow on every device**, plus continuity issues, purpose issues, clarity issues, missing things, and things that don't do what they're meant to do.

**Tree audited:** `muse/deep-dive-fixes` @ `14f2ee21` (PR #189's fixes + King's jobs 6/9a/10/14/16, merged with main `800f1f25`) — read in a dedicated read-only worktree. **Nothing was changed, pushed, or fixed in this phase.**

**Method:** seven parallel passes (performance, bugs & data safety, broken intent, missing things, desktop clarity, continuity, purpose). Every finding carries file/line evidence or a measured number from the tree as audited. Production was probed read-only with curl (no account). Local-instance timings (FPS, frame times, time-to-interactive on a device) were **not** measured — this phase ran no code; the in-app instruments exist but need a signed-in session. Four findings are marked "suspected — needs repro" (DATA-9, DATA-13, DATA-16, DATA-17): the code path is confirmed, the live collision was not reproduced.

**Per-area detail files:** `~/workspace/worlds-vision/pitfall-audit/area-1-performance.md` … `area-7-purpose.md` (full evidence text lives there; this register is the consolidated, split, ranked version).

## Headline numbers

**85 findings.** By severity: loses data **18** · blocks use **2** · misleads **16** · slows **19** · confuses **28** · cosmetic **2**.

| # | Area | Findings | Worst severity in area | A | B |
|---|---|---|---|---|---|
| 1 | Performance | 10 | slows | 6 | 4 |
| 2 | Bugs & data safety | 17 | loses data ×12 | 13 | 4 |
| 3 | Broken intent | 5 | misleads | 4 | 1 |
| 4 | Missing things | 5 | blocks use | 3 | 2 |
| 5 | Desktop clarity | 24 | blocks use | 18 | 6 |
| 6 | Continuity | 10 | loses data | 7 | 3 |
| 7 | Purpose | 14 | loses data ×5 | 4 | 10 |
| | **Total** | **85** | | **55** | **30** |

**The split:** Part A = **55 unambiguous fixes** (bugs, broken intent, missing wiring, clear clarity defects — one of them, PERF-9, is a checked-and-clear record needing no change). Part B = **30 judgment calls** needing the owner's ruling (purpose/rule changes, anything inventing content or canon).

**The pattern under the numbers:** the single biggest cluster is *automatic processes destroying user content* — merges, fades, expiries and decay sweeps that hard-delete things the user wrote (DATA-1/2/3/4, PURP-1/2/3/4/5, DATA-14). The second cluster is *the same fact computed two ways* (CONT-1/2/9, PURP-6). The third is *desktop is a phone layout with one widened panel* (24 DESK findings; only 4 are absorbed by the in-flight computer-view build).

---

# Part A — Unambiguous fixes (55)

Bugs, broken intent, missing wiring, clear clarity defects. No owner ruling needed; each fix is determined by the evidence.

## A · Area 1 — Performance

### PERF-2: Single 937 KB entry JS bundle; Vite config has no chunking or build tuning at all
- Severity: slows · Class A
- Evidence: measured — entry JS 937,299 bytes uncompressed / 290,651 gzip, ONE file. `packages/web/vite.config.ts` (19 lines) has only the react plugin, a three/webgpu alias, dev proxy — no manualChunks or build tuning. `src/index.css` alone is 333,997 bytes / 8,577 lines, shipping as 217,579 bytes of CSS in one file.
- Consequence: the phone downloads, decompresses, parses and executes ~1 MB of JS before React can boot — seconds of frozen loader on every cold start and every deploy.
- Fix: add manualChunks (vendor/react split), audit non-lazy imports into the entry chunk, split index.css by surface.

### PERF-3: Boot is a serial waterfall — auth, THEN graph, THEN scene
- Severity: slows · Class A
- Evidence: `App.tsx:14` lazy-loads Graph3D (good), panels are lazy (`App.tsx:122-136`, `RightDock.tsx:19-30`). But the graph effect fires only after auth completes (`useEffect(() => { if (space) refresh(); }, [space])`), `refresh` (`App.tsx:1053`) awaits `getGraph()` alone before the galaxy mounts; `api/client.ts` has no response cache or dedupe; nothing prefetches the Graph3D chunk meanwhile.
- Consequence: time-to-galaxy = TTFB + JS parse + auth round trip + graph round trip + three.js chunk + scene build, each waiting for the last — multiple seconds of loader on the measured network.
- Fix: start the Graph3D chunk import in parallel with auth; fire the graph request speculatively alongside.

### PERF-5: At least 10 concurrent pollers; the fastest ticks at the App root every 2.5 s; several ignore tab visibility
- Severity: slows · Class A
- Evidence: 28 non-test `setInterval` hits. Worst: `App.tsx:515` HUD poll 2,500 ms (3 Graph3D getters + JSON.stringify compare + up to 3 root setStates, 24×/min forever); `App.tsx:369` fuel+streak 30 s (2 requests/tick); `App.tsx:1782` money check 60 s; `App.tsx:1242/1246` badge counts 60 s/120 s; `MindSpace.tsx:152` 15 s; `MindPanel.tsx:241` 20 s; `NodeList.tsx:147` 15 s; `SoumayaPanel.tsx:270` 10 s; `WorldsSurface.tsx:1144` 800 ms tick + 30 s NPC interval; `FleetPanel.tsx:34` 1,500 ms. Several App-level pollers show no `document.visibilityState` gate.
- Consequence: the app never idles — pollers compete with scene streaming, root ticks re-render the tree (PERF-4), battery drains in a background tab. "Feels heavy even when I'm not touching it."
- Fix: pause non-critical pollers when the tab is hidden; stretch the HUD poll to 5 s; move HUD/fuel state out of the App root.

### PERF-6: Per-frame allocations remain in Graph3D's follow-camera paths
- **Status: FIXED-BY-CHATGPT (tested, on repair branch — NOT on main)** — ChatGPT's SB-005 cluster-caching commits (`ad1cf312`, `e25b46ba`, `634fe185`) plus its graph hot-path allocation series (~25 commits incl. `126117fe`, `4fefe4b0`, `bc6b39c8`) on `codex/second-brain-deep-repair-2026-12-26` cover this finding's named sites; King's relay testing at `0abfcdb3` passed SB-005 39/39 + hot-path visitor tests 2/2 with typecheck clean. Batch 3 will do the site-by-site diff comparison before treating this as closed, and will flag any uncovered remainder to King instead of editing blind. See pitfall-partA-fix-record.md collision updates #2/#7/#8.
- Severity: slows · Class A
- Evidence: main tick is scratch-disciplined (`Graph3D.tsx:1724-1733`, `:1957-1969`), but follow/ride-along code allocates per frame: `followPos.clone()` (`:2313`), `new THREE.Vector3` (`:2321`, `:2324`, `:2237`, `:2427`), `cam.position.clone()` (`:2361`), ~a dozen more in the ship-follow block (`:3109-3217`).
- Consequence: while following the ship or a visitor — a headline way to use the app — the loop generates steady garbage; GC pauses land mid-flight as visible stutter on phones.
- Fix: hoist follow-path vectors into the existing scratch set so the tick allocates nothing per frame.

### PERF-8: 124 MB of public assets (209 GLBs ≈ 91 MB) all served with max-age=0
- **Status: OPEN (Part A, Batch 3) — split by collision:** the client/service-worker cache side is claimed by ChatGPT's SB-016 (`c94a93f6`, `21da0ed3`, only `packages/web/public/sw.js`; still UNVERIFIED — no tests exist for it). The server-header side (long max-age on public/ media + GLB compression) remains ours for Batch 3, which must not edit sw.js. See pitfall-partA-fix-record.md collision update #2.
- Severity: slows · Class A
- Evidence: `du -sh packages/web/public/` = 124 MB; biggest: `relics/` 46 MB, `interstellar.mp3` 7.6 MB, `ambient-loop.mp3` 5.2 MB, `space_station_3.glb` 3.9 MB, `blackhole.glb` 3.1 MB, `soumaya-ship.glb` 2.3 MB. Production HEAD checks confirm `Cache-Control: public, max-age=0` on these files. Loading is lazy per world and the service worker keeps its own GLB cache (`public/sw.js:128`), but first visits / cleared caches / no-SW contexts pay full price.
- Consequence: entering worlds means multi-MB downloads over a ~1 s-TTFB connection; the ship alone is 2.36 MB.
- Fix: serve `public/` media with a long max-age (version by rename/query on change); compress the largest uncompressed GLBs (the repo already ships `-slim` variants elsewhere).

### PERF-9: PR #149 machinery re-check — perfMonitor and load-gate latch behave as designed (checked and clear)
- Severity: cosmetic · Class A — **no fix needed**
- Evidence: `lib/perfMonitor.ts` arms only via `arm()` after scene-ready/settle (`App.tsx` ~1178), 5 s settle, visible-time-only windows, one-shot, session dismissal. Load-gate latch (`App.tsx:409-414`) is one-way with a 12 s anti-trap fallback (`App.tsx:1213`).
- Consequence: none — this machinery is NOT a slowness source and should not be ripped out in a perf panic.
- Fix: none; leave as is.

## A · Area 2 — Bugs & data safety

### DATA-1: Automatic idea merge hard-deletes the dropped idea's own words
- **Status: FIXED** — commit `217ba3e7` on `fix/pitfall-a1-data-loss`; regression test proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `packages/server/src/analysis/ideas.ts:112-142` — `stepIdeas` (every autonomy tick, `index.ts:524`) merges ideas at cosine ≥ 0.82 (looser than the 0.92/0.96 memory thresholds), folds only incoming `supports` edges, then `repo.delete(dropId)` — a HARD delete (`repositories/nodes.repo.ts:268-295`: node, all edges, insights, attachments, embedding, FTS). The dropped idea's label/content are never combined into the survivor — unlike the manual merge in the same file (`ideas.ts:411-442`), which unions content and soft-deletes.
- Consequence: two distinct-but-similar ideas ("sell the truck" vs "sell the trailer") score ≥0.82 and the weaker one's text vanishes permanently on the next tick. No survivor copy, no undo.
- Fix: make the automatic idea merge use the manual merge's path — union content/aliases, soft-delete the dropped idea.

### DATA-3: Duplicate-people merge hard-deletes the person and everything except 'supports' edges
- **Status: FIXED** — commit `c049b461` on `fix/pitfall-a1-data-loss`; regression test proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `packages/server/src/analysis/people.ts:125-191` — `mergeDuplicatePeople` (autonomy tick, `index.ts:548`) folds ONLY incoming 'supports' edges onto the survivor, then `repo.delete(dropId)` (`people.ts:178`, hard delete incl. attachments, insights, embedding, all other edges). The dropped person's content is never copied; the multi-person merge runs with no transaction, so a mid-merge failure leaves a half-folded state.
- Consequence: a duplicate person entry disappears permanently with its notes, photos, insights and most connections.
- Fix: fold all edges/attachments/insights like mergeMemories does, soft-delete the duplicate, wrap each group merge in one transaction.

### DATA-5: Research/synthesize paths replace the user's own title with the AI's title (three sites)
- **Status: FIXED** — commit `1b352843` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: siblings of the fixed Research Mode issue — content is appended but `label` is overwritten: `api/routes/nodes.ts:222-236` (POST /:id/synthesize), `api/routes/nodes.ts:425-446` (POST /:id/answer-research), `maintenance/agent.ts:586-602` (autonomous research job). The original label is stored nowhere first; FTS/embedding rebuild from the new label, so the user's title is unfindable too.
- Consequence: the name the user gave their memory is silently replaced by a model-generated one — including by the unattended maintenance job.
- Fix: never write `label` on research/synthesize paths; store any suggested title separately.

### DATA-6: Finance income/expense "duplicate" warning still posts the duplicate and moves the balance
- **Status: FIXED** — commit `30718a04` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `api/routes/finance.ts:284-307` — POST /income and /expense compute `findDuplicate(...)` but only return it as a response flag; `createIncomeEntry`/`createExpenseEntry` run unconditionally and adjust the balance in the same transaction. Neither route accepts an idempotency key (contrast `api/routes/ingest.ts:30-33`).
- Consequence: a double-tap or a retried request silently posts the same pay/expense twice and adjusts the budget balance twice; the user is only told afterwards it "looked like" a duplicate.
- Fix: accept an idempotency key on income/expense creation (or refuse/confirm on a duplicate hit) so a re-send returns the original entry.

### DATA-7: Garden tend has no idempotency key and writes in five separate steps
- **Status: FIXED** — commit `323b79e4` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `api/routes/garden.ts:9-15` (TendBody has no client key); `analysis/garden.ts` `tendGardenPlot` — in 'line' mode: await embedding, create node, create edge, tend plot, insert garden_tends record, claim daily fuel, add fuel — no transaction wrapping the sequence.
- Consequence: a retry after a timeout duplicates the user's added line as a second memory and can double-pay fuel (subject to the daily cap); a mid-sequence failure leaves a node with no edge/tend record.
- Fix: add a client-generated tend key with server-side dedupe; wrap the tend's writes in one transaction.

### DATA-8: Graph JSON restore duplicates the whole brain when run twice — no empty-target or version check
- **Status: FIXED** — commit `9e852506` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `repositories/graphExport.repo.ts` `restoreGraph` (POST /api/graph/restore, `api/routes/graph.ts:87-105`) verifies content hashes but never checks the target space is empty, never compares `payload.version`/`payload.spaceId` to the target, and inserts every node/edge with fresh ids (`graphExport.repo.ts:234-275`). The header comment describes "export → wipe → restore" but nothing enforces the wipe.
- Consequence: re-running the same export (double-click, retry, operator error) silently doubles the entire graph — every memory twice — with no clean un-duplicate.
- Fix: refuse restore into a non-empty space (or add an explicit replace mode plus payload space/version check).

### DATA-9: Maintenance job dedupe is check-then-act across awaited LLM work — concurrent identical jobs double-apply (suspected — needs repro)
- **Status: FIXED** — commit `037d7551` on `fix/pitfall-a1-data-loss`; repro confirmed pre-fix (double-apply/double-spend), regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `maintenance/agent.ts:498-515` — `executeJob` checks fuel and a 10-minute agent_logs dedupe at the START, performs awaited LLM work, and only at the end spends fuel (`agent.ts:678`, `spend()` result ignored) and inserts the log row the dedupe reads. Two concurrent complete-job calls (browser loop + 24/7 server loop — the exact overlap the comment at `agent.ts:500-504` describes) both pass the check before either logs.
- Consequence: the same job can run twice at once — duplicated research stacked on a memory, fuel/USD spent twice for one job.
- Fix: claim the job atomically at start (claim row inside a transaction before any await); check `spend()`'s result before paid work.

### DATA-10: The ship reports "Completed" for maintenance jobs that never committed
- **Status: FIXED** — commit `91053a64` on `fix/pitfall-a2-bugs-safety`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 2). PR #192 pending owner's tap.
- Severity: misleads · Class A
- Evidence: `graph/soumaya.ts:1081-1088` — the client fires `completeMaintenanceJob(...).catch(() => {})` and immediately, unconditionally, calls `pushCompleted("maintenance", ...)`; `api/ops.ts:29-42` doesn't check `res.ok` (a 500 body parses as a result with `ok` undefined) and the caller discards the return value.
- Consequence: network failure, a 500, and a server "No-op" all render identically as success — the user is told Soumaya finished work she may never have done, so nobody retries it.
- Fix: await the result, check `res.ok` and the returned `ok` flag, show completion only then (failure state otherwise).

### DATA-11: Debounced slider edits are thrown away if the panel closes within 350 ms
- **Status: FIXED** — commit `c8ff0822` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `components/NodeInspector.tsx:244-271` — importance edits debounce 350 ms in `commitWeight`; the unmount cleanup does `clearTimeout(saveTimer.current)`, discarding a pending save with no flush. Same pattern: `components/JourneysPanel.tsx:324` (unmount clears timer) with the debounced `patchJourney` save at `:356-365`.
- Consequence: drag the slider, immediately tap another memory or close the panel — the value on screen was never sent; the next view shows the old value with no explanation.
- Fix: flush the pending save on unmount instead of clearing the timer.

### DATA-12: Restore safety copies (.pre-restore-*) are never pruned and accumulate full database copies
- **Status: FIXED** — commit `787645fa` on `fix/pitfall-a2-bugs-safety`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 2). PR #192 pending owner's tap.
- Severity: slows · Class A
- Evidence: `backup/restore.ts:447-456` — every successful restore moves the previous database aside as `<db>.pre-restore-<timestamp>`; nothing deletes these (the retention engine prunes only index entries/attempt rows; grep for `pre-restore` finds no cleanup outside restore.ts). Each copy is a full brain.db on the data volume.
- Consequence: repeated restores/drills quietly fill the data volume until the disk fills and the app can't write at all — the same failure shape as the already-fixed old-backup-copies issue, in a different directory.
- Fix: prune .pre-restore-* copies in retention (keep newest 1–2).

### DATA-14: Lore genesis chapters are rewritten in place by the LLM upgrade, despite the "never rewritten" rule
- **Status: FIXED** — commit `7d487400` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `lore/engine.ts:12-13` states "v1 is the genesis (never rewritten)", but `LoreRepo.updateText` (`engine.ts:62-65`) overwrites chapter text in place, and both callers apply it to a chapter that can be the genesis: `api/routes/lore.ts:32-63` (evolve with no history creates v1, then immediately `updateText` when a cloud LLM is present) and `agent/tools/storyTime.ts:167-183`. The heuristic original is kept nowhere.
- Consequence: the first chapter of an object's story — the one design says is permanent — is silently replaced by model prose the first time it's viewed with a cloud key configured.
- Fix: append LLM prose as a new chapter version instead of updateText-ing the genesis (or exempt version 1).

### DATA-15: Knowledge-document and attachment uploads have no dedupe — a retry duplicates the whole payload
- **Status: FIXED** — commit `b39a47ef` on `fix/pitfall-a2-bugs-safety`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 2). PR #192 pending owner's tap.
- Severity: slows · Class A
- Evidence: `api/routes/documents.ts:24-37` — POST /api/documents always ingests fresh; `knowledge/ingest.ts`/`knowledge.repo.ts` contain no content-hash dedupe. Same shape: POST /api/nodes/:id/attachments (`api/routes/nodes.ts:105-132`) inserts a new base64 blob row per call, no idempotency key; the client busy flag stops a double-click in one mount but not a retry after timeout/unmount.
- Consequence: ordinary upload retries duplicate documents (twin chunks polluting companion-knowledge search) and duplicate multi-MB attachment blobs in the database.
- Fix: dedupe uploads by content hash per space (documents: text hash; attachments: byte hash per node); return the existing row on re-send.

### DATA-16: ChatDock's initial history load lacks the array guard its own sibling reader has (suspected — needs repro)
- **Status: FIXED** — commit `c90b993f` on `fix/pitfall-a2-bugs-safety`; repro confirmed pre-fix (non-array stored values throw in render), regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 2). PR #192 pending owner's tap.
- Severity: confuses · Class A
- Evidence: `components/ChatDock.tsx:285-291` — the `useState` initializer does `JSON.parse(localStorage.getItem(chatKey()) || "[]")` cast as ChatMessage[] with only a syntax-error catch; the sibling `readStoredMessages` (`ChatDock.tsx:164-171`) explicitly checks `Array.isArray(parsed)`. A valid-JSON non-array value (corrupt write, older build's shape) makes `messages` a non-array; render paths spread/iterate it (`[...messages].reverse()`, `messages.slice(-60)` at `:365-372`) and throw.
- Consequence: one bad localStorage value can break the chat dock for that brain until storage is manually cleared, instead of degrading to an empty conversation.
- Fix: use `readStoredMessages()` (with its Array.isArray guard) as the initializer.

## A · Area 3 — Broken intent

### INTENT-1: Help says Research Mode has "exactly one switch" — it has two
- Severity: misleads · Class A
- Evidence: promise — `HelpPanel.tsx:207`: Soumaya-specific switches "live in her own tab (🛰️) so there's exactly one switch for each". Reality — `SettingsPanel.tsx:487-494` renders a second Research Mode toggle writing the same `research_enabled` setting (its caption admits "Same switch as in the 🛰️ Soumaya tab").
- Consequence: a user who trusts Help may believe the Settings toggle is a different setting.
- Fix: rewrite the Help card to say Research Mode lives in both Settings and the Soumaya tab as one shared switch.

### INTENT-2: Help presents all three music loops as available — two are rank-locked
- Severity: misleads · Class A
- Evidence: promise — `HelpPanel.tsx:73` describes Deep Space, Slow Tide, Interstellar with a "2/3" chip and double-click skip. Reality — `shared/src/unlockables.ts:36,137,148` gates Slow Tide behind 25 memories and Interstellar behind 100; `App.tsx:843` (`nextMusic`) advances only across unlocked tracks, so a new brain's skip stays on Deep Space and its chip reads 1/1.
- Consequence: new users double-click to skip, nothing changes, and the promised playlist appears broken.
- Fix: add one Help sentence: Slow Tide unlocks at 25 memories, Interstellar at 100; until then only Deep Space plays.

### INTENT-3: Help says "all 11 dock tabs" and never mentions the Your Words tab — there are 12
- Severity: confuses · Class A
- Evidence: promise — `HelpPanel.tsx:142` says "all 11 dock tabs", then names 7 from-the-start + 3 later = 10. Reality — `RightDock.tsx:177` defines 12 tabs, including "Your Words" (`words`), available from the start and mentioned nowhere in the card.
- Consequence: the count is wrong, the list doesn't add up to it, and a whole tab is undiscoverable from the card meant to explain the dock.
- Fix: change "11" to "12" and add Your Words to the from-the-start list.

### INTENT-4: Help says the black hole can be previewed before it's earned — no preview exists until it's equipped
- Severity: misleads · Class A
- Evidence: promise — `HelpPanel.tsx:206`: "You can preview it any time via the focus button even before it's earned." Reality — `HangarPanel.tsx:259-301` renders a locked figurine's button as "Locked"; the focus toggle only renders when a figurine is equipped (`HangarPanel.tsx:346-360`); the HUD focus fan only adds a figurine target when one is equipped (`App.tsx`).
- Consequence: a user hunting for the promised preview finds no button at all until 365 memories, and concludes the feature is missing.
- Fix: delete the preview sentence, or state plainly the black hole appears once earned and equipped.

## A · Area 4 — Missing things

### MISS-3: Seven GLBs ship in `public/` that no code loads (3,367,100 bytes)
- Severity: slows · Class A
- Evidence: per-file grep across `packages/web/src`, `packages/shared/src`, `packages/server/src`, `public/sw.js`, `index.html` — no reference for any of the seven. Six are admitted orphans (`graph/deepPastAssets.ts:13-25`: terrace/rim/stair/lantern GLBs, crystals, route-bead GLB are "GONE from the manifest" — the scene is code-generated); the seventh, `sf-supernova-remnant-slim.glb` (2,624,476 B), was superseded by the rework. Full list in area-4 appendix.
- Consequence: every deploy carries ~3.4 MB of models no scene can display; they bloat storage/asset sweeps and invite future crews to re-wire superseded files by mistake.
- Fix: remove the seven files from `packages/web/public/` (keep sources in the repo outside `public/` if needed).

### MISS-4: Worlds Credits credits models that are not in use, contradicting its own "nothing is credited that isn't in use" rule
- Severity: misleads · Class A
- Evidence: `components/WorldCredits.tsx:1-6` states the rule; line 71 credits "the stratum crystal" — grep finds `crystal` only in that credit line and in `deepPastAssets.ts:20` saying crystals are GONE. Line 105 describes the supernova as the 216,902-point slim file; the shipped scene loads the rework at 54,226 points (`deepPastAssets.ts:82-98`), and the slim file is the MISS-3 orphan.
- Consequence: the one surface whose whole job is honest attribution tells the user two things no longer true about what's on their screen.
- Fix: drop the stratum-crystal mention; update the supernova credit to the 54,226-point rework file actually loaded.

### MISS-5: Tours panel's empty state names a precondition the user cannot act on from the panel
- Severity: confuses · Class A
- Evidence: `components/ToursPanel.tsx:251-255` — with no tours/suggestions/session the panel renders only "No tours yet — when a chapter is finished, Soumaya can suggest one here." No button, link, or pointer to where chapters are finished.
- Consequence: a first-time user opening Guided Tours hits a dead end — the one thing that unlocks the panel is named but not reachable from where they stand.
- Fix: add one action to the empty state that takes the user to the Chronicle / wherever a chapter is finished.

## A · Area 5 — Desktop clarity

### DESK-2: Chat and the dock panel overlap each other on the right side [CV-overlap]
- Severity: blocks use · Class A
- Evidence: `.dock` at desktop is `top:80px; right:24px; width: clamp(440px, 36vw, 600px)` (≈518px at 1440px), `max-height: calc(100vh - 120px)` (`index.css:248-256, 327-332`); `.chatdock` is `position: fixed; right:14px; bottom:80px; width: min(94vw, 380px); height: min(72vh, 560px); z-index: 58` (`index.css:4394-4408`) vs `.panel` z-index 10. Nothing prevents both being open — `panel` and `showChat` are independent state in App.tsx. (Exact covered rows at 900px height: needs live check.)
- Consequence: open chat, then Panels, and the 380×560 chat card sits on the dock's lower-right — bottom content and panel actions are covered and unclickable until chat is closed.
- Fix: when the dock opens on desktop, shift chat left of the dock (mirroring the toast rule at `index.css:333-338`) or close the chat.

### DESK-3: Toasts (z 150) are hidden behind the confirm dialog (300), command palette (320) and photo lightbox (200)
- Severity: misleads · Class A
- Evidence: `.toast-wrap` z-index 150 with a comment claiming it "must outrank EVERY panel/overlay" (`index.css:3103-3111`); but `.confirm-overlay` is z 300 (`index.css:6111`) and `.cmdk-overlay` z 320, explicitly "above the confirm overlay" (`index.css:5553-5556`).
- Consequence: an error/success toast fired by an action inside a confirmation dialog or the command palette (e.g. a failed save) renders behind that overlay — the user sees nothing happen and may repeat a destructive action.
- Fix: raise toasts above 320 or route in-dialog results into the dialog itself; correct the "outranks EVERY" comment.

### DESK-4: Toasts float over the full-screen "What next?" guide (z 120)
- Severity: confuses · Class A
- Evidence: `.guide-overlay` `position: fixed; inset: 0; z-index: 120` (`index.css:8557`) vs `.toast-wrap` z 150 (`index.css:3111`); the shift-beside-dock toast rule doesn't apply to the guide.
- Consequence: unrelated celebrations/errors pop over the guide the user is reading, top-centre of a screen they reasonably think is a self-contained page.
- Fix: pause/buffer toasts while the guide is open, the way App already buffers them behind the Observatory gate (`App.tsx:1565-1574`).

### DESK-6: Dock tab names are 11px and the ambient strip truncates the thing you're viewing
- Severity: slows · Class A
- Evidence: `.dock .tabs .tab-name { font-size: 11px }` at ≥768px (`index.css:292-306`), icon-over-name in a 76px-min grid cell (`index.css:347-360`). `.das-detail` is 11px, `nowrap`, ellipsis (`index.css:367-375`) and carries "N memories · M links · Viewing '<selected label>' · <time>" (`RightDock.tsx:158-175`); full text only in the hover `title`.
- Consequence: at 1440×900 the panel's own navigation and status line are set smaller than body text anywhere else in the panel, and a long memory name in "Viewing …" is cut off with no click to reveal it.
- Fix: raise tab-name/ambient sizes to 12–13px at the desktop breakpoint; let `.das-detail` wrap to two lines.

### DESK-7: World "fallback" captions are dark navy text on dark worlds — near-invisible, including error alerts
- Severity: misleads · Class A
- Evidence: `index.css:7415-7423` and the duplicate rule at `7431-7441` set `.worlds-surface-fallback { color: #1b1b2e; … }` for ALL worlds — a colour written for the white Eternity void (see `.worlds-surface-light`, `index.css:7408-7414`). The class renders the Eternity gesture line, the glimmer `findError` alert (`role="alert"`, `WorldsSurface.tsx` ~3898) and Deep Past stratum/basin labels, while `.worlds-surface` background is `#0b1026` (`index.css:6916-6925`).
- Consequence: on every dark world, "Depth 4 of 9", the First Light basin label and — worst — the "that find didn't go through" error alert render dark-on-near-black: effectively invisible. The user thinks nothing happened.
- Fix: scope the dark colour to `.worlds-surface-light .worlds-surface-fallback` only; give the base class a light colour.

### DESK-8: The worlds dock is a sideways-scrolling row with its scrollbar hidden — mouse users get a fade, not a way to scroll [CV-overlap]
- Severity: slows · Class A
- Evidence: `.worlds-dock` `overflow-x: auto; scrollbar-width: none` + `::-webkit-scrollbar { display: none }`, only an edge mask fade hints scrolling (`index.css` ~7300-7330); tiles `min-width: 4.1rem` plus group labels (`WorldsDock.tsx:33-66`); group captions 0.66rem, tile words 0.7rem.
- Consequence: a world with many controls (Station/Garden) pushes tiles off the right edge; a laptop mouse user has no visible scrollbar and no arrows — only shift-wheel/trackpad users find the rest.
- Fix: show a thin scrollbar (or ‹ › scroll buttons) for the worlds dock at desktop widths; raise caption/word sizes.

### DESK-9: The in-world movement hint teaches phone gestures and never mentions the keyboard
- Severity: confuses · Class A
- Evidence: the look hint renders "Tap the ground to walk · drag to look around · pinch to zoom" / "Drag to look around · pinch or scroll to zoom · double-tap to reset" (`WorldsSurface.tsx:3819-3832`), shown once for 9–12 s then stored as seen forever (`WorldsSurface.tsx:1345-1375`). Full keyboard control exists (`graph/worldKeys.ts:1-17`: arrows/A/D turn, W/S zoom, Shift+arrows tilt, F fly, R reset) but is documented only in one Help article (`HelpPanel.tsx:257`).
- Consequence: a laptop user is told to "pinch" and "double-tap" a screen with no touch, and never learns WASD/arrows/F/R exist unless they search Help for "keyboard".
- Fix: on non-touch devices render a keyboard version of the hint and keep it re-findable in the world bar.

### DESK-10: Saving a chat message is hover-only on desktop, with zero visible cue
- Severity: confuses · Class A
- Evidence: `.chatdock-save` is `opacity: 0` by default, appearing only on `.chatdock-msg:hover` (`index.css:4866-4886`); the `@media (hover: none)` fallback keeps it visible on touch and `:focus-visible` covers keyboard — a mouse user who never precisely hovers a message never sees the 22px save button.
- Consequence: the "save this reply to your galaxy" feature is effectively undiscoverable on the laptop except by accident.
- Fix: show the save button at low opacity (0.55) at rest on hover-capable devices, full opacity on hover.

### DESK-11: The Music button's three gestures (click / double-click / hold) are unteachable from the screen
- Severity: confuses · Class A
- Evidence: `App.tsx` (~3270) Music FAB carries the gestures only in `aria-label`/`title`; the only on-screen caption is "Music" (`.fab-cap`). The explanatory hint renders only inside the already-open song menu.
- Consequence: a desktop user clicks Music, gets play/pause, and has no visible reason to ever double-click or hold it; the song list reads as nonexistent.
- Fix: put the three-gesture line as visible text under the now-playing bar (e.g. a one-time hint on first play).

### DESK-12: HUD captions are 9.5px and the fuel gauge's numbers are 9px — the smallest type in the app is the always-on status layer
- Severity: slows · Class A
- Evidence: `--hud-cap-size: 9.5px` (`index.css:42`) captions every 46px FAB (`.fab-cap`, `index.css:1124`); `.fuel-gauge .fg-meta` is 9px (`index.css:6196`, rendering "of {capacity}" and "{jobCost}/job", `FuelGauge.tsx:129-130`); `.streak-ember .se-label` 8.5px (`index.css:2478`); `.constellation-axis` 8px (`index.css:4747`). No desktop breakpoint scales any of these.
- Consequence: on a 1440×900 laptop the permanent readouts — what each button is, how much fuel a job costs, streak state — are set at 8.5–9.5px.
- Fix: raise `--hud-cap-size` and `.fg-meta` to ≥11px at the desktop breakpoint.

### DESK-13: "What next?" — the app's own guide — is buried as the first item inside the Tools menu, pointed to by nothing
- Severity: confuses · Class A
- Evidence: GuidePanel opens only via ToolsMenu's `onGuide` item (`ToolsMenu.tsx:73`, label "What next?") or from inside Help (`App.tsx:2651-2657`). Job 10's first-run pointer pill points to Tools → *Legend* only (`App.tsx:2521-2531`). Nothing on the galaxy, in the Welcome card (`WelcomeIntro.tsx:58-95`), or in the Observatory names "What next?".
- Consequence: the surface built to answer a lost user's exact question is itself lost — a first-time laptop user must open a menu labelled "Tools" and guess the journeys-icon item is the guide.
- Fix: give "What next?" its own labelled FAB (or add it to the Welcome card and the Legend pointer rotation).

### DESK-14: Tools → Legend is findable only via a one-time pill or by already knowing the Tools menu
- Severity: confuses · Class A
- Evidence: Legend opens from `ToolsMenu.tsx:78` — two clicks deep in a grid whose button caption is just "Tools". Job 10's pointer (`App.tsx:2521-2531`) shows once per brain and is retired permanently by its × or by opening the Legend (`markLegendSeen`, `App.tsx:1635-1645`).
- Consequence: after day one, a desktop user who forgot the pointer has no on-screen trace a Legend exists; the galaxy's colours/shapes/sizes stay unexplained.
- Fix: add "Legend" to the Help manual's first screen and the command palette's top suggestions; re-show the pointer from the Help menu.

### DESK-16: Naming drift — the manual is "Help", "Galaxy Pilot Manual" and "the full manual" in three places
- Severity: confuses · Class A
- Evidence: Tools item label "Help" (`ToolsMenu.tsx:84`); the panel it opens is titled "Galaxy Pilot Manual" (`HelpPanel.tsx:552-560`); the Guide's footer button to the same panel reads "Open the full manual" (`GuidePanel.tsx:147`); WelcomeIntro's link reads "Show me the full map in Help" (`WelcomeIntro.tsx:97-101`).
- Consequence: three names for one document; a user sent to "the full manual" lands on a "Galaxy Pilot Manual" with no confirmation it's the same thing.
- Fix: use one title everywhere — e.g. button "Help", panel heading "Help — Galaxy Pilot Manual".

### DESK-19: The brain's chosen name is honoured in some places and overridden by hardcoded "Soumaya" in others — including the same button
- Severity: misleads · Class A
- Evidence: dynamic — brand `<h1>{space?.name ?? "Soumaya"} · Second Brain</h1>` (`App.tsx:2564`), dock tab replaced by `spaceName` (`RightDock.tsx:313-315`), ChatDock title `{spaceName}` (`ChatDock.tsx:844-846`). Hardcoded — ActionRail chat button `aria-label="Talk to Soumaya"` while its `title` uses the chosen name; toasts "Soumaya noticed…", "Soumaya: {reaction}" (`App.tsx:805, 1098, 1280`); WelcomeIntro bullet 1 hardcodes "**Soumaya** is your personal Life + Financial Operating System" while bullet 2 says "**{companionName}** is who you talk to" (`WelcomeIntro.tsx:63-72`); NoticingCard aria-label "Soumaya noticed something" (`NoticingCard.tsx:209`).
- Consequence: rename your brain and the laptop UI calls it by two names at once — brand and chat header use the new name while toasts, the noticing card and the chat button's accessible name keep saying Soumaya; the Welcome card presents "Soumaya" and the chosen name as if they were two different things.
- Fix: route every user-visible instance through `space.name` ("Soumaya" only as the unset fallback); make the Welcome card's two bullets consistent. (Whether fixed canon names like the fleet's are exempt is CONT-6, a B item.)

### DESK-21: Scroll regions inside scroll regions trap the mouse wheel in the dock
- Severity: slows · Class A
- Evidence: `.dock-content` is the panel's single `overflow-y: auto` region (`index.css:439-443`); nested inside it: `.fin-txn-list` (`max-height: 52vh; overflow-y: auto`, `index.css:5721`), `.fin-draft-list` (46vh, `:5686`), `.ml-hits` (170px, `:1229`), `.voice-list` (260px, `:8405`) — inner scrollers inside Money/Connections/Book panels rendered in the dock.
- Consequence: wheeling down the Money tab stops dead when the cursor crosses the transaction list, scrolls that list alone, then resumes — the user can't tell which region will move, and the panel's lower sections feel unreachable while hovering the list.
- Fix: at the desktop breakpoint, drop the inner max-height caps inside the dock so the panel has one scroll region.

### DESK-22: The worlds bar title truncates, and the toast repositioning rules collide when a world and the dock are both open [CV-overlap]
- Severity: confuses · Class A
- Evidence: `.worlds-surface-bar h3` is `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` with no title/full-text access (`index.css` ~7350). Toast placement is governed by three competing `:has()` rules — beside-the-dock (`index.css:333-338`, desktop only), below-the-world-bar (`index.css:3143`), below-bar-plus-dock (`index.css:3146`) — the world rules set `top`, the dock rule sets `right/max-width`, and both fire when a docked world has the RightDock open. (Whether toasts cover the worlds dock tiles: needs live check.)
- Consequence: a long world name is cut in the bar with no way to read it, and in a world with panels open, toasts land in a position composed from two rules never designed together.
- Fix: give the bar title a `title` attribute/full-name tooltip; write one combined toast rule for world+dock.

### DESK-23: "Panels" is the only name ever given to the dock — no screen explains that the button opens 12 named places
- Severity: confuses · Class A
- Evidence: NavRail's dock button is captioned/aria-labelled only "Panels" (`NavRail.tsx:22-25`, no title); the dock it opens has no heading — its first element is the tab row plus ambient greeting strip (`RightDock.tsx:322-375`). WelcomeIntro (`WelcomeIntro.tsx:58-95`) names Money/Journeys/Mind sections but never says they live behind "Panels".
- Consequence: a first-time desktop user sees a grid-icon button called "Panels" with no hint that Details, Mind, Money, Journeys etc. are inside it; the Welcome card's directions point at tabs they haven't been shown how to reach.
- Fix: add `title="Panels — Details, Mind, Money, Journeys & more"` to the button and name the Panels button in the Welcome card.

### DESK-24: Calm mode fades the brand, notifications and insight chip to 8% opacity — recoverable only by hovering the right spot
- Severity: confuses · Class A
- Evidence: `index.css:6236-6237` — `.focus-mode .brand, .focus-mode .notifications-bar, .focus-mode .self-insight-chip { opacity: 0.08 }`, restored only on `:hover` of those exact elements; the exit is Tools → "Exit calm" (`ToolsMenu.tsx:82`); Help calls the same feature "Deep-space calm mode" (`HelpPanel.tsx:76`) while code/CSS call it focus mode.
- Consequence: a desktop user who turns on Calm mode must guess that ghosted elements return when hovered — at 8% they read as gone, not dimmed — and remember the exit lives in a menu whose item changed its name.
- Fix: raise the calm floor to ~0.25 opacity and add a persistent, labelled "Exit calm" pill while calm mode is on.

## A · Area 6 — Continuity

### CONT-1: Codex completion % is computed two ways — the panel counts field notes, the unlock stats and the Galactic Atlas badge do not
- Severity: misleads · Class A
- Evidence: `CodexPanel.tsx:55-64` appends `fieldNoteEntries(discoveries)` before `codexProgress(entries)` vs `App.tsx:1402-1413` builds the Codex with no field notes for `codexPct` in the unlock stats, and `achievements.ts:7-19` (`codexPctFrom`) also builds it with no field notes — while App's own claim list (`App.tsx:1467`) does append them. (Job 14's found-relics fix itself is verified genuinely fixed in this tree: `achievements.ts:3,17` + `CodexPanel.tsx:6,51` read the same store. This is the next instance, one layer over.)
- Consequence: the Codex panel can show one percentage while rank/unlock gates and the Galactic Atlas badge judge a different one — the badge can fire while the panel shows under 100%, or the panel reads 100% while the gate disagrees.
- Fix: build the Codex entry list in exactly one shared helper (field notes included); panel, unlock stats and `codexPctFrom` all consume it.

### CONT-3: Story Hour — the client decides "something stirs" by the device's clock, the server judges by the brain's configured timezone
- Severity: misleads · Class A
- Evidence: client `hooks/useStoryNotice.ts:24-25,130` calls `pickNoticed(world, how, hourBand(new Date()), ...)` where `shared/src/storyTriggers.ts:11-12` derives the band from `d.getHours()` (device-local) vs server `server/src/story/story.ts:110-118` computes `localHour` from the space's configured timezone and throws 403 "Nothing stirs." when they disagree.
- Consequence: whenever the device's timezone differs from the brain's configured timezone, the client can offer a find the server then refuses — or report nothing stirring during hours the server would have answered.
- Fix: compute the hour band client-side in the brain's configured timezone (the same zone helper the day derivations use).

### CONT-4: Five day-boundary derivations still use the device's local day instead of the brain's configured timezone
- Severity: confuses · Class A
- Evidence: `hooks/useSociety.ts:5,17` (private `localDay` seeds the society day; the server keys society by its configured zone); same pattern at `hooks/useStoryNotice.ts:30` (first-day gate), `graph/gardenGuide.ts:130-133` (garden day key), `components/WorldsSurface.tsx:373` (harvest day key), `lib/soumayaPanel.ts:147-157` (agent logs grouped under device-local Today/Yesterday).
- Consequence: near midnight — or whenever device zone ≠ brain zone — daily garden credit, harvest keys, the society day, the companion's first-day appearance and log day labels roll over at a different moment than the server's day: "today" means two different days in different parts of the app.
- Fix: route all five through the existing space-timezone day helper (guarded by `spaceTzSites.test.ts`).

### CONT-5: A brain stored with the legacy "UTC" timezone shows the device zone in Settings but actually runs on UTC
- Severity: confuses · Class A
- Evidence: `SettingsPanel.tsx:277` maps a stored `"UTC"` to `deviceTimeZone()` for the picker display vs `SettingsPanel.tsx:296` passes the raw stored value to `setSpaceTimeZone(...)`, and `utils/spaceTimezone.ts:79` accepts it as the working zone.
- Consequence: for a legacy brain still storing "UTC", Settings displays one timezone while every day boundary and local-time derivation silently follows UTC — the exact user-facing UTC behavior the standing rule bans, hidden behind a picker that says otherwise.
- Fix: normalize a stored "UTC" to the device zone at load/migration time, not just at display time.

### CONT-8: Seen-sets and recents are keyed globally, so they leak across brains on the same device
- Severity: confuses · Class A
- Evidence: `lib/storyArt.ts:131` `NEW_ART_SEEN_KEY = "book.newArtSeen"`, `components/SearchBox.tsx:36` `RECENTS_KEY = "brain.searchRecents"`, `hooks/useEternityPresence.ts:12` `SHOWN_KEY = "eternity.presence.shown"`, `hooks/useStoryNotice.ts:28` `FIRST_DAY_KEY = "soumaya.story.first-day"` — none includes the brain/space id, unlike the correctly keyed stores (`brain.achv.<spaceId>`, `relics.found.<spaceId>`).
- Consequence: opening new Book art in one brain marks it seen in every brain; one brain's daily presence toast suppresses another's; recent searches and the story first-day gate bleed across brains sharing a device.
- Fix: append the space id to all four keys, following the existing per-brain key pattern.

### CONT-9: Achievement and Codex progress counters exist only in this device's localStorage — progress silently resets across devices
- **Status: FIXED** — commit `13d23a6b` on `fix/pitfall-a1-data-loss` (new per-space server record; localStorage remains the render cache; the commit also registers the new table in the space-deletion, legacy-claim and backup censuses); full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: counters are written only to localStorage — `graph/Graph3D.tsx` (`stat.beacons_deployed.<id>`, `stat.travel_hops.<id>`), `App.tsx:1850` (`stat.memories_tended.<id>`), `api/lenses.ts:42` (`stat.lenses_made.<id>`), `components/SoumayaPanel.tsx:543` (`stat.commissions.<id>`) — and read back by `components/achievements.ts` (earned set at `:486` under `brain.achv.<spaceId>`) and `components/codex.ts:92` (the `stat()` helper feeding Codex Fleet/Phenomena entries).
- Consequence: voyages, beacons, tends, lenses and commissions earned on the phone are invisible on desktop (and vice versa); clearing site data wipes the progress outright — Codex entries and stat-based achievements fall back toward zero even though the activity really happened.
- Fix: back the `stat.*` counters (and the earned set) with a per-brain server record; keep localStorage only as a cache.

### CONT-10: Found relics sync from the server only once per page load — another tab or device stays stale until reload
- Severity: confuses · Class A
- Evidence: `components/relicsFound.ts:91-98` guards `refreshFoundRelicsFromServer` with a module-level `serverSyncedSpaces` set (once per space per page load); `:79-80` refreshes only on the same-tab `brain-relic-found` window event — no `storage`-event listener or refetch path.
- Consequence: a relic found in another tab or on another device mid-session never appears in an already-open tab's Codex/Awards until a full reload — two open views of the same brain disagree about what has been found.
- Fix: re-run the server refresh on window focus / visibility change (or listen for the `storage` event).

## A · Area 7 — Purpose

### PURP-3: Agent-created action items silently expire after 3 days and are hard-deleted
- **Status: FIXED** — commit `cb3bf34b` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `server/src/agent/tools/taskCreator.ts:108` — every agent-created task gets `expiresAt = now + 3 days` (a "3-day soft window" the user never chose or saw); `server/src/index.ts:122-160` — the heartbeat `expireActionItems` calls `NodesRepo.delete` on every expired action; `repositories/nodes.repo.ts:268+` — a hard DELETE of node, edges, insights, attachments, embedding, FTS row. The digest then reports it as "burned up on schedule" (`synthesis/dailyDigest.ts:220`).
- Consequence: a task Soumaya created for the user (via an approved tool call) vanishes completely after 3 days if not completed — no archive, no overdue state, nothing to recover.
- Fix: agent-created tasks get no `expiresAt` (or expiry only flags them overdue, never deletes).

### PURP-5: Telegram note drafts are discarded after 24 h idle
- **Status: FIXED** — commit `0ad1ccff` on `fix/pitfall-a1-data-loss`; regression test proven against pre-fix code (the old discard-pinning test inverted); disclosure copy updated to the no-time-limit truth; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: loses data · Class A
- Evidence: `server/src/telegram/notes.ts:54-55` — `NOTE_IDLE_EXPIRY_MS = 24h`; `notes.ts:78-92` — `expireStaleDraft` removes the draft; `telegram/bot.ts:567-572` — the expiry pass runs on next contact and sends the "discarded" warning.
- Consequence: a note the user dictated into Telegram and didn't finish within a day is thrown away by the clock — content lost through inaction, with the warning arriving only after the loss.
- Fix: never discard a draft for idleness; keep it until the user sends or explicitly clears it.

### PURP-6: Seed relics count as "found" everywhere except the Eternity gate that needs them
- **Status: FIXED** — commit `f8005e62` on `fix/pitfall-a1-data-loss`; regression tests proven against pre-fix code; full batch gate green (see pitfall-partA-fix-record.md, Batch 1). PR pending owner's tap.
- Severity: misleads · Class A
- Evidence: `relics/holdings.ts:270` — `foundIds()` reads only `relic_holdings` rows. `holdings.ts:908-923` — a Seed (Mooring Ring, Dawn Leaf) is consumed on claim and "never lands in foundIds", writing no holdings row. But `holdings.ts:1693` — `state().found` (the player's collection) DOES include seed-effect ids, and `holdings.ts:1722` — Codex views are built from `personalDiscoveryIds` (seeds included). `gateHoldings`/`gateView` (`holdings.ts:272-279`, `1667-1685`) use `foundIds` — seeds excluded.
- Consequence: a player can hold a collection visibly showing Witness + Dawn Leaf + Mooring Ring + a People relic as four found relics, while the gate panel tells them they need "one more relic" — the post-#13 found-counting fix landed in the presentation layer but not the gate. The chain is still completable (7 non-seed discoverable relics exist), so this misleads rather than blocks.
- Fix: build `gateHoldings`/`gateView` (and the grandfather check) from the same found set `state().found` publishes — holdings rows ∪ seed effects.

### PURP-9: Every relic exchange menu carries a Credits option that can never be offered
- Severity: confuses · Class A
- Evidence: `server/src/economy.ts:14-17` — `postedExchangeValue()` unconditionally returns `{ offered: false }`; `components/RelicBlessings.tsx:122-124` — every eligible holding's exchange menu renders "Credits are not offered for exchanges."
- Consequence: a shop option that has never once been available is presented on every exchange, forever — the "shop with nothing to buy" pattern, kept honest only by its own refusal text.
- Fix: stop rendering the Credits option until a posted value exists.

---

# Part B — Judgment calls (30)

These need the owner's ruling: purpose changes, rule changes, or anything inventing content/canon. Each is stated with the decision it needs.

## B · Area 1 — Performance

### PERF-1: Server TTFB is 0.66–1.38 s before a single byte of HTML
- Severity: slows · Class B
- Evidence: measured — GET / TTFB 1.376 s / 0.664 s / 0.806 s over 3 runs (2026-12-26); JS asset TTFB 1.378 s on its run. The HTML is 6,721 bytes, so transfer time is ~0 — the wait is server/edge response time on Railway.
- Consequence: every cold open and navigation starts with ~1 s of dead pause before anything can begin loading, on top of all download and scene-build time. This alone makes the app "feel slow" on every device.
- Decision needed: hosting/infra spend and shape — investigate Railway region/instance and the Express static path, or put a CDN/edge cache in front of the shell.

### PERF-4: App.tsx is a 3,503-line root with 99 useState + 62 useEffect — every poll re-renders the whole tree
- Severity: slows · Class B
- Evidence: `wc -l`: App.tsx 3,503 lines, Graph3D.tsx 4,672, client.ts 1,497. `grep -c useState App.tsx` = 99; `useEffect` = 62. There are NO React context providers in `src` (zero `createContext`/`.Provider` hits outside tests) — all shared state lives in App and flows down as props, so any App-level setState re-renders the entire subtree.
- Consequence: small frequent state changes (fuel gauge, HUD readouts, toasts) re-render everything — a constant background tax on top of the 3D loop that grows with every feature added to App.
- Decision needed: this is an architecture refactor (split state domains into components/contexts below the root) — worth scheduling as its own build, not a drive-by fix.

### PERF-7: Default graphics ceiling is pixelRatio up to 2.0 with bloom on the Quality tier
- Severity: slows · Class B
- Evidence: `graph/graphicsConfig.ts:77-79` — tiers: performance fpsCap 30 / balanced 45 / quality 60 with bloom ON; `:186-192` — pixelRatio resolves to `Math.min(2, dpr)` on the high path. Mitigations are real (render-rate cap genuinely caps, `graph/renderRateCap.ts`; pixelRatio only re-applied on change; an adaptive controller steps down) — but only after lag is already felt.
- Consequence: on a high-DPR phone at 2× rendering with bloom, the GPU fills ~4× the pixels of a 1× render every frame — the single biggest lever on frame time and heat.
- Decision needed: picture quality vs smoothness as the DEFAULT posture — cap the auto starting pixelRatio at 1.5 and let the controller step UP on proven headroom, or keep the current look-first default.

### PERF-10: WorldsSurface is a second 3,500-line surface with its own rAF loop and an unconditional 800 ms full-matrix tick
- Severity: slows · Class B
- Evidence: `components/WorldsSurface.tsx` runs its own rAF loop (`:3351-3359`), an 800 ms interval recomputing inspectables with `sceneHandleRef.current?.group.updateMatrixWorld(true)` — a full subtree matrix update every tick (`:1135-1144`) — and holds 66 useStates. Graph3D's tick does pause while a world covers the galaxy, so the loops don't double-render.
- Consequence: inside a world (where story time happens), the surface pays a recurring full-scene matrix recompute whether or not anything moved; weak devices inherit the same "heavy" feel as the galaxy.
- Decision needed: fold into the PERF-4 architecture call — gate the tick on actual movement (position-delta check, the pattern Graph3D already uses) as part of that work, or as a standalone.

## B · Area 2 — Bugs & data safety

### DATA-2: Automatic idea "fade" hard-deletes an unsupported idea after 30 days
- Severity: loses data · Class B
- Evidence: `analysis/ideas.ts:58-64,163-164` — when `supports === 0` and stale > FADE_ARCHIVE_DAYS (30 days since last tended/created, `ideas.ts:79-87`), the code calls `repo.delete(idea.id)` (hard delete) even though the constant and comments call this state "archive"; nodes have a real archived status used elsewhere. Runs unattended every autonomy tick.
- Consequence: an idea the user simply hasn't touched for a month is permanently erased instead of resting in an archive they could revisit.
- Decision needed: archive (status change) instead of hard-delete — or the owner's explicit ruling that 30-day unattended ideas may be destroyed.

### DATA-4: Unacted intentions are hard-deleted after 10 days
- Severity: loses data · Class B
- Evidence: `analysis/drives.ts:20,54-84` — `stepDrives` (autonomy tick) calls `repo.delete(it.id)` (hard delete) for any `kind='intention'` node older than INTENTION_TTL_DAYS = 10 days with zero 'supports' edges. The only trace left is an agent_logs row quoting the label; the body is gone.
- Consequence: a plan the user wrote down and didn't act on within 10 days is permanently erased by the background loop, not archived or surfaced for a decision.
- Decision needed: expire intentions to an archived/resting state (or ask first via a proposal) instead of hard-deleting.

### DATA-13: Backup restore never checks schema/inventory version compatibility (suspected — needs repro)
- Severity: misleads · Class B
- Evidence: `backup/manifest.ts:29-31` records `schemaVersion` and `inventoryVersion` in every manifest, and restore preflight surfaces them (`backup/restore.ts:546-588`), but `verifySnapshotFile` (`manifest.ts:196-275`) and `runRestore` never compare them against the running code's supported versions before the atomic swap. A backup from a NEWER schema passes all checks and is installed under older code.
- Consequence: a restore can install a database the current build doesn't understand; the failure shows up later as broken reads/migrations instead of a clear stop at restore time.
- Decision needed: which older/newer versions are acceptable — then compare manifest versions against the supported range in runRestore and fail at the "verify" stage outside it.

### DATA-17: Chunk-error auto-reload discards any unpersisted in-progress form input (suspected — needs repro)
- Severity: loses data · Class B
- Evidence: `lib/chunkReload.ts:84-108` — on a chunk-load failure the app force-reloads the whole page (once per 3 min guard). Only some surfaces persist drafts continuously (IngestPanel's capture draft, ChatDock's sent history); in-progress unsent input elsewhere — ChatDock's composer text, FinancePanel's forms, NodeInspector's text edits — lives only in React state and is destroyed by the reload with no warning.
- Consequence: a deploy shipping while the user is mid-typing in a form silently erases what they typed when the stale-chunk reload fires.
- Decision needed: persist composer/form drafts like IngestPanel does (localStorage, cleared on send/save), or defer the forced reload while a dirty form is open — a trade-off between stale-shell recovery and draft safety.

## B · Area 3 — Broken intent

### INTENT-5: Eternity's gate quietly stays open for pre-rule brains and the owner — the UI states the new rule as universal
- Severity: confuses · Class B
- Evidence: the stated rule — `lib/routeBoard.ts:108`: Eternity "opens only for those carrying the Witness and two other relics, one of them found among your People," with no exceptions. The reality — `relics/holdings.ts:332-345` (`keepGatesOpenFromBeforePeopleRule`) permanently records the gate as opened for any brain that satisfied the old rule before the People-relic requirement existed, and `auth/owner.ts:1-30` exempts the deployment owner's brain(s) from the People gate, Eternity's relic gate, and its three-leg chain entirely. Neither exception appears in any user-facing gate text.
- Consequence: two brains can stand at the same gate with different outcomes and no visible reason — one sees it open without the People relic the text demands, another is refused despite a friend's screenshot showing it open.
- Decision needed: add an honest line to the gate text ("brains that opened this gate before the People rule keep it open") or drop the grandfather pass so the stated rule is the only rule. (The owner exemption is a separate, quieter question inside the same finding.)

## B · Area 4 — Missing things

### MISS-1: Telegram linking tells the user to "message the bot" but never names the bot
- Severity: blocks use · Class B
- Evidence: `HelpPanel.tsx:185` ("Link a Telegram chat to your brain from the Soumaya tab … you can /log memories"); `SoumayaPanel.tsx:750-776` — the whole Telegram box says "Message the bot, then connect this brain with your login:" and gives only the template `/link <name> <passcode>`. Grep for `t.me`, a bot username, or `@…Bot` across `packages/web/src` and `packages/server/src` (non-test) returns nothing; the server only knows `TELEGRAM_BOT_TOKEN` (`server/src/index.ts:106-112`), never a public bot name.
- Consequence: a user reading only the app cannot find the bot to message — the linking flow's first step has no address, so Telegram logging/digest is unreachable from the app alone.
- Decision needed: the bot's public username is a fact only the owner can supply/confirm — then show it (and the t.me link) in the Soumaya Telegram box and the Help card, sourced from one server-supplied config value.

### MISS-2: 44 of 137 Story Book entries have no art — the entire five later arcs are text-only
- Severity: confuses · Class B
- Evidence: `shared/src/storyCanon.ts:35` defines 137 entries; `lib/storyArt.ts` wires 93. The 44 without art are exactly the fold (8), long (10), yard (9), siege (9) and unmade (8) groups — all findable, with live triggers (`shared/src/storyTriggers.ts:162,173,184,195,206`). `StoryBook.tsx:254` renders art only when `STORY_ART[sel.id]` exists, so these found entries silently render with no image and no explanation. (All 93 existing `public/lore/` images ARE wired — the old "30 generated, 6 wired" gap is closed; the gap is on the entry side.)
- Consequence: a player who reaches the Folded Letter / Long Morning / Yard / Siege / Unmade Hour arcs gets a visibly poorer Book page than the first 93 finds, with nothing saying art was never made for these — it reads as art that failed to load.
- Decision needed: commission/wire art for the 44 entries (an art run, with the owner's canon picks — earlier picks for some of these are still owed), or approve a deliberate no-art treatment for those arcs in the Book.

## B · Area 5 — Desktop clarity

### DESK-1: Only one desktop breakpoint exists — everything except the dock is phone-shaped at 1440×900 [CV-overlap]
- Severity: slows · Class B
- Evidence: `index.css:327` is the sole `@media (min-width: 1024px)` rule in 8,577 lines, and it only widens the RightDock and repositions toasts. `.chatdock` stays `width: min(94vw, 380px)` (`index.css:4394-4408`), `.obs-stack` 440px (`:3633`), `.welcome-card` 420px (`:4649-4660`), `.legend-card` 460px (`:4609`), `.settings-card` 440px (`:4902-4903`), `.ingest` 340px (`:228-232`), `.search` 440px (`:188-197`).
- Consequence: on the laptop the user reads a 440px phone column in the middle of a 1440px screen for the Observatory, Welcome, Legend and Settings, and types chat in a 380px phone card, while ~1,000px of galaxy sits unused on either side.
- Decision needed: this is the computer-view build's home turf — rule on how far it goes (desktop widths / two-column layouts for chat/Observatory/Legend/Settings) so the in-flight build absorbs it deliberately rather than by accident.

### DESK-5: "All 12 tabs visible" is only true after the first memory — a new brain sees 9
- Severity: confuses · Class B
- Evidence: `RightDock.tsx:139-156` — `visibleTabIds` gates `insights`, `awards` and `hangar` on `hasRealMemory`; `RightDock.tsx:313-319` filters TABS through it. (Help's stale "11 tabs" text is INTENT-3, Part A.)
- Consequence: a first-time laptop user opening Panels sees 9 tabs, not the 12 the desktop fix advertised; Insights/Progress/Hangar silently appear later with no announcement, so the panel layout changes under them between visits.
- Decision needed: show all 12 tabs on desktop with a "needs a memory first" note on the gated three, or announce a tab when it is revealed.

### DESK-15: Naming drift — the same home screen is "Observatory", "Briefing", "Observatory home" and "Welcome"
- Severity: confuses · Class B
- Evidence: component `Observatory` with `aria-label="Observatory home"` (`Observatory.tsx:464`) and a second branch labelled `aria-label="Welcome"` (`:445`); the FAB caption reads "Briefing" while its aria-label says "Open the Observatory home" and title says "Observatory — your daily briefing" (ActionRail.tsx, fab-observatory); ToolsMenu's phone-only entry also calls it "Briefing" (`ToolsMenu.tsx:65`).
- Consequence: a user told to "open the Observatory" looks for a button that says Observatory; the button they can see says Briefing. Help/Guide text using either name mismatches half the UI.
- Decision needed: pick one name (the visible caption is the natural candidate) and use it for aria-labels, titles and Help references.

### DESK-17: Naming drift — Money / Finance / Wealth are used interchangeably, and Wealth is both a section and a separate full screen
- Severity: confuses · Class B
- Evidence: dock tab "Money" (`RightDock.tsx:190`); its panel header is "💵 Money" inside `FinancePanel` (`FinancePanel.tsx:141`) with an expand button "Expand Money to full-screen" (`:144`) opening `FinanceFullscreen` (`aria-label="Money"`, `FinanceFullscreen.tsx:18`); inside the Money tab, a collapsed section "🧭 Wealth" (`FinancePanel.tsx:250-276`) opens `WealthPanel`, while a separate `WealthFullscreen` (`aria-label="Wealth"`) exists as its own overlay.
- Consequence: a desktop user can't tell whether "Wealth" is part of Money, its own place, or a different feature from "Finance" — the same data wears three names depending on which door they took.
- Decision needed: decide the user-facing pair (e.g. tab "Money", section "Wealth") and rename the Finance fullscreen's visible/aria titles to match; drop "Finance" from user-visible strings.

### DESK-18: Naming drift — Agenda tab renders "Actions", Insights tab renders the "Digest", Recall opens a "Review"
- Severity: confuses · Class B
- Evidence: tab "Agenda" (`RightDock.tsx:183`) renders `ActionsPanel` ("Actions only" filter, `ActionsPanel.tsx:342`; toasts say "Agenda Zero", `:171`); tab "Insights" (`RightDock.tsx:186`) renders `DigestPanel` (search placeholder "Search Insights…" but data/actions are the Daily Digest, `DigestPanel.tsx:422, 599`); Tools item "Recall" (`ToolsMenu.tsx:74`) opens `ReviewPanel`, titled on screen "Recall session" (`ReviewPanel.tsx:181-187`).
- Consequence: instructions, toasts and Help that use one of each pair send the user hunting for a tab or button with the other name; on desktop all three pairs are visible in one session.
- Decision needed: align each pair on the tab/menu name (Agenda, Insights, Recall) in panel headers, filters and placeholders — or rename the tabs; one name per feature either way.

### DESK-20: First run on desktop is still two stacked full-screen takeovers in phone-width cards, in sequence
- Severity: slows · Class B
- Evidence: WelcomeIntro (z 70, card 420px, `index.css:4640-4660`) is gated to appear before the Observatory (`App.tsx:1521-1547`); the Observatory (z 55, stack 440px, `index.css:3620-3650`) then appears once per app open after the fly-in; only after both settle does the Legend pointer pill appear (`App.tsx:1616-1635`). Welcome cannot be dismissed by clicking the backdrop (`WelcomeIntro.tsx:36-44`) — only "Let's go →" or Escape.
- Consequence: a new laptop user's first minute is: read a 420px card covering the galaxy → dismiss → get a second 440px full-screen overlay covering the galaxy → dismiss → finally see the app, at which point a third pill appears. Job 10 stopped them stacking simultaneously; the desktop first-run is still modal-after-modal. (Total time-to-galaxy: needs live check.)
- Decision needed: on desktop, dock the Welcome card to one side (galaxy visible beside it) and skip the Observatory takeover on the very first run — its content is reachable from the Briefing FAB — or keep the sequence as the designed welcome.

## B · Area 6 — Continuity

### CONT-2: The "memories" count has three different definitions on screen at the same time
- Severity: misleads · Class B
- Evidence: header count `App.tsx:1016` uses `view.nodes.length` (every node, including action nodes and constellation hubs), rendered at `App.tsx:2569` vs Observatory (`App.tsx:3367`) passes `memories` filtered to `kind !== "action"` (hubs still counted) vs Pilot Rank / flyby (`App.tsx:1290`, `:1034`, `:1491`) counts only `kind !== "action" && kind !== "moc"`.
- Consequence: the same galaxy shows three different "N memories" numbers depending on which surface the user is looking at, and none is labelled as counting differently.
- Decision needed: pick one canonical definition of a memory (the Pilot Rank filter is the strictest candidate) and use it for every on-screen count.

### CONT-6: Fleet roster, Codex, and station lore hardcode "Soumaya" / "Waystation Soumaya-Prime" and ignore a renamed brain
- Severity: confuses · Class B
- Evidence: `graph/fleet.ts:20` ship unit name `"Soumaya"` and `:27` station `"Waystation Soumaya-Prime"`, repeated at `components/codex.ts:289` and `graph/objectLore.ts:249` vs `App.helpers.ts:376` where the focus fan caption uses the brain's own name (`spaceName ?? "Soumaya"`). (The ship nameplate rule itself is respected: no place paints a name onto the hull.)
- Consequence: after the user renames their brain, some surfaces greet the new name while the Fleet roster, Codex fleet entries and station lore still say Soumaya / Soumaya-Prime — two identities in one app.
- Decision needed: are these the persona's fixed canon names or the brain's chosen name? If the latter, feed all four sites from the same space-name source as the fan caption. (DESK-19 in Part A covers the plain-UI instances, which are unambiguous.)

### CONT-7: Chat history lives only in this device's localStorage but is presented as a shared history she also sees
- Severity: misleads · Class B
- Evidence: `components/ChatDock.tsx:106` stores history under the localStorage key `brain.chat.<spaceId>` on this device only vs the component's own description (`ChatDock.tsx:216`) of a "full back-and-forth history that SHE ALSO SEES" — and each send builds the context she receives from this device's stored messages.
- Consequence: open the same brain on a second device and the conversation starts empty; she has no memory of anything said on the first device, and nothing anywhere tells the user the history is per-device.
- Decision needed: sync chat history server-side per brain, or label the dock honestly as this-device history.

## B · Area 7 — Purpose

### PURP-1: The daily streak breaks — and the HUD warns "at risk" with a flickering flame
- Severity: loses data · Class B
- Evidence: `server/src/streak.ts:160-168` — `getBase` returns `current: alive ? r.streak : 0`; alive only if tended today/yesterday, or one missed day with a shield banked. `streak.ts:195-221` — a gap of 2+ days (or 1 day with no shield) restarts the count at 1 on the next tend. `components/StreakEmber.tsx:22,27` renders "at risk today" and the title "tend your brain today to keep it alive!"; `index.css:2481` — the at-risk flame flickers.
- Consequence: a player who skips two days loses their current streak number — progress lost purely through inaction/time, with a pressure warning and a flickering alarm shown beforehand. Mitigations exist (best is kept forever; unlockables read max(current, best) so no unlock is ever lost; shields forgive one day), but the streak itself is a streak-breaking mechanic and the ember is a shame/pressure surface — both named in the never-punish ban.
- Decision needed: make the streak cumulative (days tended, never resetting) or freeze the current count when lapsed, and drop the "at risk" warning/flicker — or rule the mitigated streak acceptable as-is.

### PURP-2: Working-memory thoughts decay to zero and are deleted by the sweep
- Severity: loses data · Class B
- Evidence: `server/src/analysis/workingMemory.ts:36-37` — effective strength = `strength − 0.008 × hours since reinforced`, clamped at 0 (a manual thought at 0.62 is gone in ~3 days). `workingMemory.ts:76-86` — `listThoughts` omits evaporated motes. `workingMemory.ts:176-186` — `sweepWorkingMemory` runs `DELETE FROM working_memory WHERE … EFFECTIVE <= 0`. `shared/src/cognitiveTuning.ts:11-12` restates the same decay rate.
- Consequence: thoughts the user deliberately typed into the Mind space (source "manual" — they even earn fuel on creation) silently disappear after a few days unless the user returns to reinforce each one. User content lost through inaction — a decay mechanic with hard deletion behind it, however "ephemeral by design" the module header frames it.
- Decision needed: stop deleting unreinforced thoughts (keep them listed at minimum strength), or promote/archive them instead of evaporating them — or rule the ephemerality intended.

### PURP-4: User-captured action items expire and are hard-deleted (default 24 h)
- Severity: loses data · Class B
- Evidence: `api/routes/ingest.ts:74` — an action capture's `expiresAt = now + (ttlHours ?? 24) hours`. The capture UI does disclose it ("Action item added (expires in 24h)", a TTL select — `IngestPanel.tsx:209,461`) and the Agenda counts it down. Deletion path is the same heartbeat hard-delete as PURP-3.
- Consequence: unlike PURP-3 this expiry is disclosed and user-set at capture, so it is a chosen deadline — but the consequence of the deadline passing is total deletion of the item and everything attached, which is exactly the "expiration" the never-punish rule bans anywhere. An overdue state would carry the same information without the loss.
- Decision needed: on expiry, move the item to an overdue/kept state instead of deleting it (keep the TTL as a due date) — or rule disclosed self-set expiry acceptable.

### PURP-7: Five relics sit in worlds that are open, yet can never be found — two advertise "live" blessings
- Severity: misleads · Class B
- Evidence: `shared/src/relics.ts` — `discoverable: false` on star-hanger, sunward-compass, unnumbered-fragment (world "scale") and stillness-seal, unopened-fold (world "quiet-archive"), with stale lore ("Its world has not opened"). But `travel.repo.ts:76` — `TRAVEL_WORLD_KEYS` includes both "scale" and "quiet-archive": the worlds are visitable today, and `RELIC_ANCHOR_POINTS` (`relics.ts:582+`) has anchors only for great-station, growing-place, deep-past and people, so no claim can ever issue in Scale or the Archive. `RELIC_BLESSINGS` marks stillness-seal and unopened-fold `status: "live"` — the Seal promising +0.5 fuel/hr forever, the Fold +2 discovery earnings — gifts no player can ever receive. All 15 relics are in `RELIC_CODEX_KEYS` (`relics.ts:360`), so those five Codex entries can never be completed either. (Job 14's Codex hint for them — "Not placed in the worlds yet" — is truthful; the contradiction is between the visitable worlds, the "live" blessings and the catalog.)
- Consequence: a player travelling to Scale or the Quiet Archive finds worlds with relic lore, Codex slots, and (for two) live advertised blessings that are permanently unobtainable; the Folded Letter and Long Morning story gates survive only via their alternate entry sets. The catalog promises 15 relics; 10 exist.
- Decision needed: place the five (anchors + `discoverable: true`) or mark them honestly as not-yet-in-the-worlds in the Codex and blessings list. (Placing them touches the relic anchor registry the relics lane owns.)

### PURP-8: The player Credits economy is a full backend with no player surface and no sink outside its own loop
- Severity: confuses · Class B
- Evidence: `shared/src/gameEconomy.ts` — a complete Credits economy (goods, buyers, premium demand caps, recipes). `/api/game` routes (gather/sell/refine/dock/ledger) are mounted (`api/routes/gameEconomy.ts`, `api/server.ts`). A search of `packages/web/src` finds zero consumers — no panel, no client call. The only Credits sink is the refinery fee (`gameEconomy.ts:174-175` — R-1: 5 Credits, R-2: 8 Credits), which produces goods whose only use is being sold for more Credits. A second, separate Credits ledger exists for NPC captains (`shared/src/captains.ts:593`, start 120), and the Captains panel shows the player those NPC balances and savings goals (`CaptainsPanel.tsx:116-133`) — numbers that gate nothing and buy nothing for the player.
- Consequence: "Credits" exist in three places (a player ledger nobody can reach, NPC ledgers the player can only watch, and the dead exchange option in PURP-9) while Fuel is the currency the player actually uses. Anyone who finds the Credits surfaces meets a currency that can only be spent to earn more of itself.
- Decision needed: ship a player surface with a real sink (e.g. the G3 fittings the module defers to), or retire/hide the player ledger until it has one.

### PURP-10: At zero fuel, Soumaya's deep work stops entirely — fuel gates access, not just speed
- Severity: slows · Class B
- Evidence: `maintenance/agent.ts:60-61,498,678` — "research" and "sector_vibe" jobs refuse to run below `FUEL_JOB_COST` (2) and spend it when they run; `server/src/index.ts:445-503` — background inquiry/research spends 2 / 0.25 fuel per job. `SoumayaPanel.tsx` states it plainly: "Out of fuel — Research Mode research paused." Free upkeep continues and passive regen (3.5/hr to the 50 ceiling) refills a job's price in ~35 minutes, so the pause is temporary — but while it lasts, a whole capability (autonomous research/charting) is off, not merely slower.
- Consequence: this sits on the line of the owner's "fuel buys speed/spectacle, never access" rule: fuel is functioning as an access key to Research Mode's deep work, with the tank as the only key.
- Decision needed: if the rule is absolute, let research run at zero fuel at a slower cadence instead of not at all; if the throttle is intended, say so in the rule.

### PURP-11: "Cooling" memories — dimming stars, "going cold" copy, and a quest/achievement built on neglect
- Severity: misleads · Class B
- Evidence: `shared/src/celestial.ts:340` — entropy "ramps up with days" since a memory was tended, driving dimming. `synthesis/dailyDigest.ts:219-222` — the digest reports memories "going cold — drop by to warm them". `components/quests.ts:194` — a daily quest is literally "Warm a cooling memory". `components/achievements.ts:170` — an achievement requires "10+ memories and none gone cold". `shared/src/guide.ts:131` — the guide explains dimming as "Nobody has been back to them for a while."
- Consequence: nothing is deleted by entropy — it is display/recall ordering only — but the app's own language frames not visiting a memory as neglect with a visible decay state, and ties a quest and an achievement to keeping every memory "warm". That is the shame side of the never-punish ban (pressure through framing) even where the loss side is absent.
- Decision needed: reframe cooling as neutral age ("resting", "quiet") with no quest/achievement conditioned on having zero cold memories — or rule the framing acceptable.

### PURP-12: Fleet missions fly for 15–60 minutes and produce nothing but a log line
- Severity: confuses · Class B
- Evidence: `shared/src/missions.ts:14-30` — missions are free; the charting kind (whose reward would have been faster warps) was cut, and the keeping kind was cut. `server/src/missions/loop.ts:30,127,234` — a completed mission writes no cargo, no progress, no reward: the "journey" kind logs an arrival line; "scouting" logs already-verified facts. `FleetMissionsPanel.tsx:114-115` — the panel itself has to reassure: "missions are free, so fuel never gates a dispatch."
- Consequence: a whole dispatch surface (fleet size, duration, destination, recall) whose outcome changes nothing anywhere in the app — it duplicates travel's spectacle with NPC hulls and gives the player a decision with no consequence in either direction.
- Decision needed: give missions an effect that connects somewhere (a scouting report that surfaces something new, a keepsake, a Book entry) or fold the surface into ambient traffic.

### PURP-13: Daily quests pay nothing and reset daily — a second signpost duplicating the first
- Severity: confuses · Class B
- Evidence: `components/DailyQuests.tsx:1-17` — "Today's tending" derives 3 quests (focus a memory, capture, open Insights) persisted only as per-day state; no fuel or other reward is attached anywhere in quests.ts/DailyQuests.tsx. The same signpost job is done by the Observatory arrival screen (same quest list, per the header comment) and by the Station board's four kinds.
- Consequence: three surfaces all answer "what do I do next" (Observatory quests, Progress daily quests, Station board), and the daily one adds a midnight reset of its done-ticks — the mildest form of a daily-pressure loop, with no payoff distinguishing it from the other two.
- Decision needed: keep one signpost surface, or attach the quests to the existing earn paths so completing one is visibly the same act the board already points at.

### PURP-14: Relic stirrings expire after 7 days — a timed window on a hint
- Severity: cosmetic · Class B
- Evidence: `shared/src/relics.ts:552` — `RELIC_STIRRING_WINDOW_MS = 7 days`. `relics/stirrings.ts:84-98` — open stirrings are flipped to state "expired", resolved_reason "window-ended", evaluated lazily at read.
- Consequence: the relic itself stays findable by scan/claim without a stirring, and new stirrings issue over time, so nothing permanent is lost — but a named opportunity in the player's stirring list visibly lapses by the clock, an expiration mechanic in miniature.
- Decision needed: let a stirring stay open until acted on or replaced, and drop the "expired" state — or rule the window acceptable.

---

# Measured performance baselines (production, 2026-12-26)

Probed read-only with curl against `https://soumaya-production.up.railway.app` (no account). Raw outputs: `/tmp/perf-audit/`; full table in area-1.

| Request | Status | TTFB | Total | Wire size | Uncompressed |
|---|---|---|---|---|---|
| GET / (3 runs) | 200 | **0.664 s / 0.806 s / 1.376 s** | ≈TTFB | 6,721 B | 6,721 B |
| GET /assets/index-*.js | 200 | 1.378 s | 1.660 s | 290,651 B (gzip) | **937,299 B** |
| GET /assets/index-*.css | 200 | 0.864 s | 0.924 s | 40,903 B (gzip) | 217,579 B |
| GET /manifest.webmanifest | 200 | 1.143 s | 1.204 s | 426 B | 853 B |
| GET /icon-192.png | 200 | 0.978 s | 1.089 s | 73,289 B | 73,289 B |
| HEAD /soumaya-ship.glb | 200 | — | — | — | 2,364,720 B |
| HEAD /ambient-loop.mp3 | 200 | — | — | — | 5,377,462 B |

- **Initial page weight (HTML + entry JS + CSS — the only assets the entry page references): 338,275 bytes on the wire (gzip), 1,161,599 bytes uncompressed; 3 render requests.** No preload/modulepreload hints. No GLB, lore image, or audio is loaded eagerly by `/` (verified in HTML and code) — large media is lazy per world.
- **TTFB spread 0.664–1.376 s (2.1×, median 0.806 s).** The HTML is 6.7 KB, so the wait is origin response time, not bandwidth — PERF-1.
- gzip IS served for JS/CSS; no Brotli observed. Hashed JS/CSS get 1-year immutable caching (good). **Everything in `public/` is served `Cache-Control: public, max-age=0`** — PERF-8.
- `public/` on disk: **124 MB total; 209 GLBs ≈ 91 MB** (`relics/` alone 46 MB); music ≈ 17 MB.
- **Not measured (needs a signed-in session / a running local instance, both out of scope for this read-only phase):** FPS and frame-time percentiles, time-to-interactive on a real device, per-world load times, panel-open latency, authenticated `/api/*` response times. The in-app instruments exist (`graph/perfStats.ts`, `components/PerfHUD.tsx`).

---

# Worst offenders, ranked

Ranked by severity first (loses data > blocks use > misleads > slows > confuses), then by silence/automaticity and blast radius.

1. **DATA-1** (loses data, A) — Automatic idea merge hard-deletes the dropped idea's own words, every autonomy tick, at a loose 0.82 similarity bar. Silent and permanent.
2. **PURP-3** (loses data, A) — Agent-created action items get a 3-day expiry the user never chose and are hard-deleted by the heartbeat. No archive, no overdue state.
3. **DATA-3** (loses data, A) — Duplicate-people merge hard-deletes the person — notes, photos, insights, most edges — with no transaction; the careful mergeMemories path exists in the same codebase and wasn't used.
4. **DATA-6** (loses data, A) — Finance income/expense detects a duplicate, posts it anyway, and adjusts the real balance twice. A double-tap doubles money figures.
5. **CONT-9** (loses data, A) — Achievement/Codex progress counters live only in one device's localStorage: invisible on the other device, wiped by a site-data clear.
6. **PURP-2** (loses data, B) — Thoughts the user typed decay at 0.008/hr and are DELETE-swept after ~3 days unless reinforced. User content lost purely through inaction.
7. **PURP-1** (loses data, B) — The streak breaks after a 2+ day gap and the HUD ember flickers "at risk today / keep it alive!" — the never-punish ban's two named mechanics (streak-breaking + shame pressure) in one surface, partly mitigated.
8. **DATA-5** (loses data, A) — Research/synthesize overwrites the user's own memory title with the AI's, in three places, one of them an unattended job. The fixed #3 bug's direct siblings.
9. **DATA-8** (loses data, A) — Graph restore run twice duplicates the entire brain — every memory twice — with no empty-target check and no clean undo.
10. **MISS-1** (blocks use, B) — Telegram linking's first step ("message the bot") has no bot address anywhere in the app. The whole feature is unreachable from the app alone.
11. **DESK-2** (blocks use, A, CV-overlap) — On desktop, the chat card and the dock panel can be open at once and the chat covers the dock's lower-right content and actions.
12. **DATA-14** (loses data, A) — Lore genesis chapters — "never rewritten" by the code's own rule — are overwritten in place by the LLM upgrade the first time they're viewed with a cloud key.
13. **PERF-2** (slows, A) — One 937 KB entry JS bundle (291 KB gzip) plus 218 KB CSS, no chunk tuning: seconds of parse/execute on a phone before React boots, every cold start and every deploy. With **PERF-1** (~1 s origin TTFB before byte one, B) this is the measured core of "slow on every device."
14. **DESK-7** (misleads, A) — World fallback captions — including the glimmer claim-failure `role="alert"` — render dark-navy on near-black worlds: error messages the user cannot see.
15. **PURP-6** (misleads, A) — Seed relics show as "found" in the collection and Codex but don't count at the Eternity gate that asks for them; the gate tells the player they need "one more relic" while their own collection disagrees.

---

# Appendix — Fuel economy as found (post-#15), condensed

Full table with sources: area-7 appendix. Verdict of the pass: **the economy is coherent** — no soft-lock, farming closed.

- **Prices:** warps priced ⌈distance/45⌉+1 (min 2) by chart distance; from home: Yard 5, Growing Place 7, Great Station / Deep Past / Village / Long Morning 8, People / Road to the Seam 9, Faded Ward / Unmade Hour / Siege / Folded Letter 10, Quiet Archive / Scale 11; dearest pair anywhere 19. Warp home = 0; drift anywhere = 0; recall-home on session open = 0 and instant. LLM job 2; background inquiry 0.25; commission (warm the cold belt) 25; relic scan widen 1 (pulse still fires free if unpaid); fleet missions and fleet defense 0.
- **Earn:** passive regen 3.5/hr up to ceiling 50 (balances above 50 never taken); capture +15 (+2/link); first tend of a day +2; complete an action item +3; Mind entry +6 (≤10 paid/day); thought +2 (≤10/day); Codex/relic discovery +4; review graded +3; warp arrival refund min(5, ⌊charged/2⌋), 0 on free warps; drift arrival bonus +3 (≥30 s, ≤2/day). Start 25, tank cap 200 (225 with Harbor Nail).
- **Farming check:** every round trip nets a loss of at least half; the only positive free-travel earn is the drift bonus, capped +6/day. No loop nets positive. One captured memory (+15) covers any single warp from home; the regen ceiling (50) covers the dearest Eternity chain several times over — and the whole chain can always be drifted for 0.
- **One stale artifact:** the `Fuel` payload still exposes the legacy flat `warpCost: 10` (`server/src/economy.ts:164`) though player warps are priced 2–19 by distance; the route board and world map correctly use `warpCost()`. Any surface still labelling a warp "10" from that field is quoting a dead price (folded into PURP-8's area; fix with the economy cleanup).

---

# Checked and verified honest (no finding — do not re-audit)

- **People gate numbers match exactly everywhere** (shared constants 3 people / 2 memories each / 1 shared across UI text, guide, and server enforcement) — INTENT pass.
- **Job 14's "Not placed in the worlds yet" Codex hint is true for all five unplaced relics** — INTENT pass. (PURP-7 is about the worlds/blessings/catalog contradicting each other, not the hint.)
- **Fuel economics quoted in Help and the FuelEarnSheet match server constants after #15** (regen ceiling 50, warp refund ≤ half, all earn amounts) — INTENT pass.
- **Streak shields match Help** (cap 2, one back per completed 7-day run, a shield bridges exactly one missed day) — INTENT pass. (PURP-1 is about the streak mechanic itself, not its description.)
- **Story Book "Listen" is honest** (button only when narration isn't off and the entry has words; wordless entries say so) and narration-mode labels match actual speech behavior — INTENT pass.
- **No "coming soon" dead-end buttons, no empty/console.log-only handlers, no TODO/FIXME on user paths** — INTENT + MISS passes.
- **All 93 `public/lore/` images are wired**; the old 30-generated/6-wired gap is closed — MISS pass.
- **`blackhole.glb` IS placed** in this tree (Singularity figurine/scenery unlock); only a stale developer comment in `scaleAssets.ts` still calls it unplaced — MISS pass.
- **Every client API base path has a mounted server router** — no front-door/404 pairs — MISS pass.
- **A fresh space seeds only one clearly-labelled welcome memory** ("The first light") — no fake company/fleet/sample data presented as the user's own — MISS pass.
- **Travel can never strand anyone**: drift is free to every charted world, warp home costs 0, recall-home on session open is free and instant — PURP pass.
- **Fleet Defense is never-punish by construction** (losing costs nothing, data never deleted) — PURP pass.
- **The Eternity progression chain has no dead link**: People-gate mechanics exist and are server-enforced, both People-world relics are placed/discoverable, every story-gate Book entry has a live trigger, and the grandfather pass is correctly ordered after the legacy migrations — PURP pass. (INTENT-5 and PURP-6 are about the gate's *honesty/counting*, not its completability.)
- **Job 14's Codex/Atlas found-relics fix is genuinely in this tree** (both read the same store) — CONT pass. CONT-1 is the next instance of the class, one layer over.
- **PR #149's perfMonitor and load-gate latch behave as designed** — PERF-9.
- **Narration/voice/SFX settings keys are single and consistent** (one read/write key each); date-only UTC anchoring in the code is a documented correct technique and never renders a user-facing "UTC" label — CONT pass. (CONT-5 is the one legacy-zone exception.)

---

*End of register. 85 findings: Part A 55 (PERF-9 needs no change), Part B 30. Per-area evidence files: `~/workspace/worlds-vision/pitfall-audit/area-1-performance.md`, `area-2-data-safety.md`, `area-3-broken-intent.md`, `area-4-missing.md`, `area-5-desktop-clarity.md`, `area-6-continuity.md`, `area-7-purpose.md`.*
