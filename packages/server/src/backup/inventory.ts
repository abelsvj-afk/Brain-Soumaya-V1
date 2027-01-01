/**
 * G0 backup — pinned critical-table inventory (G0 spec §2, G0-03).
 *
 * v1 was pinned by increment B0 against main @ 6c115b4d (PR #133) in
 * `Soumaya-G0-B0-Table-Inventory-2026-10-29.md` (106 named tables,
 * 105 included, 29 MUST-BE-NONEMPTY) and amended to v1.1 by review
 * (bucketed sqlite_master assertion, all-MUST production preflight,
 * three reconciliation tiers).
 *
 * THIS FILE is inventory **v12**. v2 was a version bump under the spec §2
 * mechanism, made by increment B1 at its anchor main @ ea6260d
 * (PR #134). Changes from v1, all MAY-BE-EMPTY additions:
 *  - `relic_copies`, `relic_copy_events` — landed by Relics I-2 between
 *    the B0 pin and the B1 anchor.
 *  - `backup_attempts` — the lifecycle-records table this increment adds
 *    (see db/schemaSql.ts + db/client.ts migrateSchema).
 * Totals at v2: 109 named tables, 108 included, 29 MUST-BE-NONEMPTY,
 * 1 excluded (`tts_audio_cache`, spec §1 cache).
 *
 * v3 (owner-authorized 2026-10-30): 8 tables that landed on main AFTER
 * the B1 anchor — post-anchor schema drift, also present in production —
 * added, all MAY-BE-EMPTY: `society_prefs`, `story_finds`, `story_links`,
 * `story_notes`, `story_roads`, `lore_voices`, `story_prefs`, `story_flavor_day`,
 * `npc_day_script`. Totals at v3: 117 named tables, 116 included,
 * 29 MUST-BE-NONEMPTY, 1 excluded.
 *
 * v4 (owner-authorized 2026-10-30): two corrections, both verified
 * against production read-only (flyctl machine exec, /data/brain.db,
 * app v370, 2026-10-30):
 *  - REMOVED `relic_holdings`, `relic_returns`, `relic_copies`,
 *    `relic_copy_events` — deploy-line-only tables (Relics I-1/I-2)
 *    that exist neither on main nor in production (verified: no such
 *    tables in production at all). Their presence here made the
 *    manifest stage fail with "inventory table missing from database"
 *    on any main-built database — the v3 unknown-table failure had
 *    masked this opposite-direction drift. When the relics increments
 *    land on main, these return via a future inventory version.
 *  - ADDED `daily_quests` (MAY-BE-EMPTY, included) plus its DDL in both
 *    schema locations: production carries the table (3 rows) but
 *    main's schema never created it — legacy residue from the
 *    streaks-and-quests era, so a main-pinned inventory met it in
 *    production as an unrecognized table. The DDL added to
 *    db/schemaSql.ts + db/client.ts mirrors production's ACTUAL
 *    definition (extracted read-only from sqlite_master). The plan doc
 *    (plans/streaks-and-quests-spec.md) disagrees with production —
 *    FK parent (`space_meta` vs `spaces`), NOT NULL flags on the
 *    progress/completion columns, and the index name — production
 *    shape wins.
 * Totals at v4: 114 named tables, 113 included, 29 MUST-BE-NONEMPTY,
 * 1 excluded.
 *
 * v5 (owner-authorized 2026-10-30): the amendment-B preflight open item
 * is RESOLVED and MUST enforcement turns ON. A read-only investigation
 * (2026-10-30) explained all three unexpectedly-empty MUST tables, and
 * all three are reclassified MUST → MAY-BE-EMPTY, each with its cause:
 *  - `fin_expense` (PERMANENT): the brain-side expense pipeline was fed
 *    exactly once, with income only; the owner's real expense data
 *    lives in the Money Tracker artifact's separate store and is never
 *    written here. Zero rows is this table's legitimate state.
 *  - `episodes_fts` + `vec_episodes` (PROVISIONAL): production holds
 *    140 captured episodes, all enrichment_status='pending', because
 *    the enrichment worker (agent/episodic.ts enrichEpisode /
 *    claimEnrichment) has no production caller — the indexes are empty
 *    by construction, not by data loss (vec_nodes = 255 proves the
 *    vector infrastructure works). When the worker is wired and a
 *    backfill populates both indexes, a future inventory version MUST
 *    restore both to MUST-BE-NONEMPTY.
 * The remaining 26 MUST tables are all CONFIRMED NONEMPTY in
 * production, so the wiped-DB guard is now enforced by default on
 * every path (see backup/runner.ts — the pipeline default flipped to
 * enforce in this same change).
 * Totals at v5: 115 named tables, 114 included, 26 MUST-BE-NONEMPTY,
 * 88 MAY-BE-EMPTY, 1 excluded. (The v4 totals line above undercounts
 * named/included by one — `story_roads` joined with the v3 group after
 * that line was drafted; the pinned test's counts have always governed.)
 *
 * v6 (owner-authorized 2026-10-31): the Relics program lands on main.
 * Its union schema creates 12 `relic_*` tables (Relics I-1…I-7 + the
 * canon entry), none of which the v5 census named — and the manifest
 * stage fails loudly by design on any unnamed application table, so
 * backups would have broken the moment the landing deployed (the
 * landing's combined-tree gate caught exactly this: 42 deterministic
 * backup failures). All 12 are added INCLUDED + MAY-BE-EMPTY:
 * `relic_claim_attempts`, `relic_codex_layers`, `relic_copies`,
 * `relic_copy_events`, `relic_exchange_attempts`,
 * `relic_first_discoveries`, `relic_gate_opened`, `relic_holdings`,
 * `relic_position_samples`, `relic_returns`, `relic_seed_effects`,
 * `relic_stirrings`. INCLUDED because exclusion would silently drop
 * the user's whole relic collection from every backup; MAY-BE-EMPTY
 * because a fresh brain legitimately holds zero relic rows. Four of
 * the twelve (`relic_holdings`, `relic_returns`, `relic_copies`,
 * `relic_copy_events`) are the very tables v4 removed as
 * deploy-line-only — they return now that the relics increments have
 * landed, exactly as the v4 note foresaw. The table list was
 * cross-checked mechanically against the union DDL in BOTH schema
 * locations (db/schemaSql.ts + db/client.ts): exactly these 12,
 * none missing, none extra, none misspelled.
 * Totals at v6: 127 named tables, 126 included, 26 MUST-BE-NONEMPTY,
 * 100 MAY-BE-EMPTY, 1 excluded.
 *
 * v7 (owner-authorized 2026-11-01): the NPC-Player Layer L1 lands on
 * main. Its schema creates 3 tables the v6 census does not name —
 * and the manifest stage fails loudly by design on any unnamed
 * application table, so backups would break the moment the landing
 * deployed. All 3 are added INCLUDED + MAY-BE-EMPTY:
 * `npc_player_barks`, `npc_player_memory`, `npc_player_state`.
 * INCLUDED because exclusion would silently drop the captains'
 * state, meeting memory, and barks from every backup; MAY-BE-EMPTY
 * because a fresh brain legitimately holds zero captain rows. The
 * table list was cross-checked mechanically against the union DDL
 * in BOTH schema locations (db/schemaSql.ts + db/client.ts):
 * exactly these 3, none missing, none extra, none misspelled.
 * Totals at v7: 130 named tables, 129 included, 26 MUST-BE-NONEMPTY,
 * 103 MAY-BE-EMPTY, 1 excluded.
 *
 * v8 (owner-authorized 2026-11-01): the civilization program's G1
 * ("The Hold" economy) and P1 (Presence, Galaxy-Wide) land on main.
 * G1's schema creates 9 tables the v7 census does not name — and the
 * manifest stage fails loudly by design on any unnamed application
 * table, so backups would break the moment the landing deployed.
 * All 9 are added INCLUDED + MAY-BE-EMPTY: `game_action_results`,
 * `game_cargo`, `game_credits`, `game_demand`, `game_dock_state`,
 * `game_ledger`, `game_periods`, `game_resource_nodes`, `game_storage`.
 * INCLUDED because exclusion would silently drop the player's
 * Credits balance, cargo/storage, and the append-only economy ledger
 * from every backup; MAY-BE-EMPTY because a fresh brain legitimately
 * holds zero economy rows. The table list was cross-checked
 * mechanically against the union DDL in BOTH schema locations
 * (db/schemaSql.ts + db/client.ts): exactly these 9, none missing,
 * none extra, none misspelled. P1 creates no new tables; it adds
 * COLUMNS to `npc_player_state` (home_anchor_* + leg_*), and the v7
 * entry for that table pins only its name and class — no DDL — so
 * no entry change is owed for P1.
 * Totals at v8: 139 named tables, 138 included, 26 MUST-BE-NONEMPTY,
 * 112 MAY-BE-EMPTY, 1 excluded.
 *
 * v9 (owner-authorized 2026-11-01): the civilization program's P2
 * ("Purpose & the Long Arc") lands on main. Its schema creates 11
 * tables the v8 census does not name — and the manifest stage fails
 * loudly by design on any unnamed application table, so backups
 * would break the moment the landing deployed. All 11 are added
 * INCLUDED + MAY-BE-EMPTY: `npc_plans`, `npc_plan_steps`,
 * `npc_mismatches`, `npc_stirrings`, `npc_sim_nodes`,
 * `npc_sim_edges`, `npc_sim_journey`, `npc_sim_inbox`,
 * `npc_commissions`, `npc_knowledge`, `npc_gate_decisions`.
 * INCLUDED because exclusion would silently drop Veyra's plans,
 * simulated brain, commission board, and gate record from every
 * backup; MAY-BE-EMPTY because a fresh brain legitimately holds
 * zero P2 rows. The table list was cross-checked mechanically
 * against the union DDL in BOTH schema locations
 * (db/schemaSql.ts + db/client.ts): exactly these 11, none missing,
 * none extra, none misspelled. P2 also adds provenance COLUMNS to
 * `npc_player_memory` (origin_log_id, source, experienced — in the
 * fresh-DB DDL in both schema locations, and as PRAGMA-guarded
 * ALTERs in db/client.ts migrateSchema for existing volumes), and
 * the v8 entry for that table pins only its name and class — no
 * DDL — so no entry change is owed for those columns (re-verified
 * for v8: no DDL pin exists anywhere in backup code or its tests).
 * Totals at v9: 150 named tables, 149 included, 26 MUST-BE-NONEMPTY,
 * 123 MAY-BE-EMPTY, 1 excluded.
 *
 * v10 (owner-authorized 2026-11-01): the civilization program's P3
 * ("Economy & the Waking Market") lands on main. Its schema creates 7
 * tables the v9 census does not name — and the manifest stage fails
 * loudly by design on any unnamed application table, so backups
 * would break the moment the landing deployed. All 7 are added
 * INCLUDED + MAY-BE-EMPTY: `npc_game_cargo`, `npc_game_nodes`,
 * `npc_game_periods`, `npc_game_demand`, `npc_game_ledger`,
 * `npc_affinity`, `npc_director_state`. INCLUDED because exclusion
 * would silently drop the captains' shadow-market cargo, ledger,
 * affinity, and Director state from every backup; MAY-BE-EMPTY
 * because a fresh brain legitimately holds zero P3 rows. The table
 * list was cross-checked mechanically against the union DDL in BOTH
 * schema locations (db/schemaSql.ts + db/client.ts): exactly these
 * 7, none missing, none extra, none misspelled. P3 changes ZERO
 * existing tables' columns (verified by DDL diff against main in
 * both schema locations), so no other entry change is owed.
 * Totals at v10: 157 named tables, 156 included, 26 MUST-BE-NONEMPTY,
 * 130 MAY-BE-EMPTY, 1 excluded.
 *
 * v12 (2026-12-27): add `telegram_link_attempts` (MAY-BE-EMPTY), the
 * persistent per-chat Telegram authentication throttle table. It is
 * application state and must be included in every backup.
 * v14 `scout_state`, v15 `scout_trips` (Soumaya's scout): 161 named, 160 included. v13 is unused (it was held for
 * `world_events`, which renumbered to v17 when `npc_knows_you` landed first; owner ruling 2026-12-28).
 * v16 `npc_knows_you` (NPC mind, what an NPC knows about this brain): 162 named, 161 included.
 * v17 `scout_log` (what she witnessed): 163 named, 162 included. `world_events` takes the next free number (18):
 * a version added below one already shipped would make restore refuse older backups.
 * Do not renumber `scout_log`: it reached production as v17 on 2026-12-28 (merge 68e37580), so production backups
 * already carry version 17 without `world_events`. `world_events` must be 18 or later.
 *
 * Totals at v12 (with `space_progress`): 159 named tables, 158 included, 2 MUST-BE-NONEMPTY,
 * 156 MAY-BE-EMPTY, 1 excluded.
 *
 * v18 (2026-12-28): add `world_events` (MAY-BE-EMPTY), the
 * server-authoritative world history (world-events Slice 1). INCLUDED
 * because exclusion would silently drop the world's recorded history
 * from every backup; MAY-BE-EMPTY because a fresh brain legitimately
 * holds zero events. The table enters at v18 — NOT at the v13 slot
 * once reserved for it: that slot was retired unused (King's
 * 2026-12-28 ruling), because recording the table at any version a
 * shipped backup already carries would make restore refuse those
 * backups — production writes v17 backups (scout_log) that do not
 * contain it. At 18 every older backup is excused correctly.
 * Totals at v18: 164 named tables, 163 included, 2 MUST-BE-NONEMPTY,
 * 161 MAY-BE-EMPTY, 1 excluded.
 *
 * Classes (spec §2): "must-be-nonempty" — zero rows in a snapshot means a
 * wiped/corrupt snapshot, reject; "may-be-empty" — count is recorded in
 * the manifest and compared, zero is legitimate; "excluded" — not counted
 * (rebuildable cache). The snapshot is always the whole database file;
 * classes govern manifest counts and verification invariants only.
 *
 * The MUST set encodes THIS brain's functioning state (B0 §5 judgment
 * calls — e.g. the fin_* MUSTs rest on the live Finance Project). The
 * all-29 production preflight (B0 v1.1 amendment B) gates ENFORCEMENT of
 * the MUST invariant, not this list.
 *
 * PREFLIGHT RESULT (B1, 2026-10-30, read-only counts on production
 * /data/brain.db @ app v349): 26 of 29 CONFIRMED NONEMPTY; 3 UNEXPECTEDLY
 * EMPTY — `episodes_fts` (0 while episodes = 133), `vec_episodes` (0),
 * `fin_expense` (0). MUST enforcement therefore stayed OFF in
 * production until those three were resolved — and v5 (above) IS that
 * resolution: all three explained and reclassified with causes, the
 * remaining 26 confirmed nonempty, enforcement now ON by default.
 *
 * v11 (2026-12-26): MUST shrinks from 26 tables to 2 — spaces and
 * nodes. The old list described one brain's habits, not a healthy
 * database: any brain that had never added a pay stub, a bill or a
 * document could not be backed up at all, and deleting the last one
 * would have stopped backups that used to work. The two that remain
 * hold a row in every database with an account, so the wiped-DB guard
 * still fires. A table that empties between backups is logged by
 * service.ts (warnOnEmptiedTables) rather than blocking the backup.
 */
export type BackupTableClass = "must-be-nonempty" | "may-be-empty" | "excluded";

// 13 is unused (never shipped). v31 `static_swells`, v32 `static_knots` (the Static, slice 1; v30 is `faction_ground`). v18 `world_events` (the Worlds event history); v19 `scout_finds` (her knacks); v20 `lumen_ledger`, v21 `soumaya_stats`, v22 `soumaya_habit_days` (Lumen and her stats); v23 `mood_checkins`, v24 `weekly_recaps` (the evening mood tap and the Sunday recap); v25 `memory_traces` (traces of her); v26 `time_capsules` (what you set down in the Quiet); v27 `soumaya_faction_log` (who she stands with); v28 `station_visitors` (who booked in); v29 `society_petitions` (the faction you backed in a world).
export const BACKUP_INVENTORY_VERSION = 32;

/**
 * The inventory version each table first appeared in, for tables added since restore began honouring it. A backup made
 * before then cannot contain the table, and must still restore; the app creates it empty at the next start.
 */
export const TABLE_ADDED_IN: Readonly<Record<string, number>> = { space_progress: 12, telegram_link_attempts: 12, scout_state: 14, scout_trips: 15, npc_knows_you: 16, scout_log: 17, world_events: 18, scout_finds: 19, lumen_ledger: 20, soumaya_stats: 21, soumaya_habit_days: 22, mood_checkins: 23, weekly_recaps: 24, memory_traces: 25, time_capsules: 26, soumaya_faction_log: 27, station_visitors: 28, society_petitions: 29, faction_ground: 30, static_swells: 31, static_knots: 32 };

export const BACKUP_TABLE_INVENTORY: Readonly<Record<string, BackupTableClass>> = {
  // ── Sources & content ──────────────────────────────────────────────
  sources: "may-be-empty",
  source_chunks: "may-be-empty",
  sources_fts: "may-be-empty",
  knowledge_docs: "may-be-empty",
  knowledge_chunks: "may-be-empty",
  source_corrections: "may-be-empty",
  attachments: "may-be-empty",
  // ── Memory core ────────────────────────────────────────────────────
  nodes: "must-be-nonempty",
  edges: "may-be-empty",
  node_sources: "may-be-empty",
  episodes: "may-be-empty",
  episodes_fts: "may-be-empty", // v5 PROVISIONAL: enrichment worker unwired — 140 prod episodes pending, index empty by construction; restore MUST after the backfill
  nodes_fts: "may-be-empty",
  vec_nodes: "may-be-empty",
  vec_episodes: "may-be-empty", // v5 PROVISIONAL: same root cause as episodes_fts — enrichment unwired; restore MUST after the backfill
  vec_docs: "may-be-empty",
  vec_source_chunks: "may-be-empty",
  vec_profiles: "may-be-empty",
  user_model: "may-be-empty",
  daily_logs: "may-be-empty",
  vec_journeys: "may-be-empty",
  candidate_links: "may-be-empty",
  link_rejections: "may-be-empty",
  insights: "may-be-empty",
  contradictions: "may-be-empty",
  corrections: "may-be-empty",
  consolidation_episodes: "may-be-empty",
  consolidation_runs: "may-be-empty",
  episode_enrichments: "may-be-empty",
  enrichment_quota: "may-be-empty",
  access_stats: "may-be-empty",
  w3_recon_progress: "may-be-empty",
  w3_recon_semantic_queue: "may-be-empty",
  working_memory: "may-be-empty",
  forget_requests: "may-be-empty",
  forget_unresolved_flags: "may-be-empty",
  timeline_chapters: "may-be-empty",
  intelligence_clarifications: "may-be-empty",
  inquiries: "may-be-empty",
  // ── People & relationships ─────────────────────────────────────────
  user_persona: "may-be-empty",
  daily_contact: "may-be-empty",
  dismissed_names: "may-be-empty",
  interaction_preferences: "may-be-empty",
  instruction_profiles: "may-be-empty",
  lenses: "may-be-empty",
  telegram_note_drafts: "may-be-empty",
  // ── Travel & economy ───────────────────────────────────────────────
  space_meta: "may-be-empty",
  travel_journeys: "may-be-empty",
  travel_journey_events: "may-be-empty",
  journeys: "may-be-empty",
  journey_link: "may-be-empty",
  journey_mission_completions: "may-be-empty",
  daily_earn_counts: "may-be-empty",
  daily_quests: "may-be-empty", // v4: prod-carried legacy table, DDL reconciled into both schema locations
  streak_days: "may-be-empty",
  undertakings: "may-be-empty",
  // ── Game progress (all MAY-BE-EMPTY: progress state, counted always) ─
  codex_discoveries: "may-be-empty",
  codex_claims: "may-be-empty",
  // CONT-9 (pitfall Part A): the per-space server record for achievement /
  // Codex progress counters + the earned set — INCLUDED because exclusion
  // would silently drop the player's progress on a restore.
  space_progress: "may-be-empty",
  scout_state: "may-be-empty",
  scout_trips: "may-be-empty",
  npc_knows_you: "may-be-empty",
  scout_log: "may-be-empty",
  // World events Slice 1 (entered at v18; the v13 slot once reserved
  // for it was retired unused): the server-authoritative world
  // history — INCLUDED because exclusion would silently drop every
  // recorded event from a restore.
  world_events: "may-be-empty",
  scout_finds: "may-be-empty",
  lumen_ledger: "may-be-empty",
  soumaya_stats: "may-be-empty",
  soumaya_habit_days: "may-be-empty",
  mood_checkins: "may-be-empty",
  weekly_recaps: "may-be-empty",
  memory_traces: "may-be-empty",
  time_capsules: "may-be-empty",
  soumaya_faction_log: "may-be-empty",
  station_visitors: "may-be-empty",
  society_petitions: "may-be-empty",
  static_swells: "may-be-empty",
  static_knots: "may-be-empty",
  faction_ground: "may-be-empty",
  // v6: the Relics program's 12 tables — all INCLUDED + MAY-BE-EMPTY
  // (see the header's v6 note). Four of them (relic_holdings,
  // relic_returns, relic_copies, relic_copy_events) are the tables v4
  // removed as deploy-line-only; they return now that the relics
  // increments have landed on main.
  relic_claim_attempts: "may-be-empty",
  relic_codex_layers: "may-be-empty",
  relic_copies: "may-be-empty",
  relic_copy_events: "may-be-empty",
  relic_exchange_attempts: "may-be-empty",
  relic_first_discoveries: "may-be-empty",
  relic_gate_opened: "may-be-empty",
  relic_holdings: "may-be-empty",
  relic_position_samples: "may-be-empty",
  relic_returns: "may-be-empty",
  relic_seed_effects: "may-be-empty",
  relic_stirrings: "may-be-empty",
  npc_relic_holdings: "may-be-empty",
  npc_state: "may-be-empty",
  npc_gate: "may-be-empty",
  npc_log: "may-be-empty",
  // v7: the NPC-Player Layer's 3 tables — all INCLUDED + MAY-BE-EMPTY
  // (see the header's v7 note).
  npc_player_barks: "may-be-empty",
  npc_player_memory: "may-be-empty",
  npc_player_state: "may-be-empty",
  // v8: G1 "The Hold" economy's 9 tables — all INCLUDED + MAY-BE-EMPTY
  // (see the header's v8 note).
  game_action_results: "may-be-empty",
  game_cargo: "may-be-empty",
  game_credits: "may-be-empty",
  game_demand: "may-be-empty",
  game_dock_state: "may-be-empty",
  game_ledger: "may-be-empty",
  game_periods: "may-be-empty",
  game_resource_nodes: "may-be-empty",
  game_storage: "may-be-empty",
  // v9: P2 "Purpose & the Long Arc"'s 11 tables — all INCLUDED +
  // MAY-BE-EMPTY (see the header's v9 note).
  npc_plans: "may-be-empty",
  npc_plan_steps: "may-be-empty",
  npc_mismatches: "may-be-empty",
  npc_stirrings: "may-be-empty",
  npc_sim_nodes: "may-be-empty",
  npc_sim_edges: "may-be-empty",
  npc_sim_journey: "may-be-empty",
  npc_sim_inbox: "may-be-empty",
  npc_commissions: "may-be-empty",
  npc_knowledge: "may-be-empty",
  npc_gate_decisions: "may-be-empty",
  // v10: P3 "Economy & the Waking Market"'s 7 tables — all INCLUDED +
  // MAY-BE-EMPTY (see the header's v10 note).
  npc_game_cargo: "may-be-empty",
  npc_game_nodes: "may-be-empty",
  npc_game_periods: "may-be-empty",
  npc_game_demand: "may-be-empty",
  npc_game_ledger: "may-be-empty",
  npc_affinity: "may-be-empty",
  npc_director_state: "may-be-empty",
  garden_tends: "may-be-empty",
  review_grade_attempts: "may-be-empty",
  fleet_defense_defenses: "may-be-empty",
  fleet_defense_log: "may-be-empty",
  fleet_defense_releases: "may-be-empty",
  mission_missions: "may-be-empty",
  mission_log: "may-be-empty",
  mission_fleet_state: "may-be-empty",
  tours: "may-be-empty",
  tour_sessions: "may-be-empty",
  tour_log: "may-be-empty",
  world_landmarks: "may-be-empty",
  world_paths: "may-be-empty",
  world_proposals: "may-be-empty",
  world_change_log: "may-be-empty",
  lore: "may-be-empty",
  tool_approvals: "may-be-empty",
  // ── Story / lore / NPC daily state (v3: post-anchor drift on main) ──
  society_prefs: "may-be-empty", // v3
  story_finds: "may-be-empty", // v3
  story_links: "may-be-empty", // v3
  story_notes: "may-be-empty", // v3
  story_roads: "may-be-empty",
  lore_voices: "may-be-empty", // v3
  story_prefs: "may-be-empty", // v3
  story_flavor_day: "may-be-empty", // v3
  npc_day_script: "may-be-empty", // v3
  // ── Finance (the user's real financial data — critical content) ────
  fin_account: "may-be-empty",
  fin_source: "may-be-empty",
  fin_expense: "may-be-empty", // v5: real expense data lives in the Money Tracker artifact store; the brain-side pipeline was fed once (income only) — zero here is legitimate
  fin_income: "may-be-empty",
  fin_bill: "may-be-empty",
  fin_bill_occurrence: "may-be-empty",
  fin_paystub: "may-be-empty",
  fin_asset: "may-be-empty",
  fin_asset_snapshot: "may-be-empty",
  fin_allocation: "may-be-empty",
  fin_bucket: "may-be-empty",
  fin_category_override: "may-be-empty",
  fin_goal: "may-be-empty",
  fin_goal_link: "may-be-empty",
  // ── Configuration ──────────────────────────────────────────────────
  spaces: "must-be-nonempty",
  settings: "may-be-empty",
  telegram_links: "may-be-empty",
  telegram_link_attempts: "may-be-empty",
  push_subscriptions: "may-be-empty",
  // ── Delivery state (all IN per plan ruling — dedup safety) ─────────
  notification_outbox: "may-be-empty",
  notification_outbox_deliveries: "may-be-empty",
  notification_cap_claims: "may-be-empty",
  push_outbox: "may-be-empty",
  inbox_notifications: "may-be-empty",
  // ── Ops & cache ────────────────────────────────────────────────────
  agent_logs: "may-be-empty",
  visitor_stats: "may-be-empty",
  tts_audio_cache: "excluded",
  // ── G0 lifecycle records (v2: added by increment B1 itself) ────────
  backup_attempts: "may-be-empty",
};

export const INCLUDED_TABLES: readonly string[] = Object.entries(BACKUP_TABLE_INVENTORY)
  .filter(([, cls]) => cls !== "excluded")
  .map(([name]) => name);

export const MUST_BE_NONEMPTY_TABLES: readonly string[] = Object.entries(BACKUP_TABLE_INVENTORY)
  .filter(([, cls]) => cls === "must-be-nonempty")
  .map(([name]) => name);

export const EXCLUDED_TABLES: readonly string[] = Object.entries(BACKUP_TABLE_INVENTORY)
  .filter(([, cls]) => cls === "excluded")
  .map(([name]) => name);
