/**
 * Bootstrap schema (CREATE TABLE IF NOT EXISTS …) for a fresh DB. Extracted from
 * client.ts (Post-MVP D4) so the ~270-line SQL string doesn't dwarf the DB logic.
 * Additive/idempotent migrations for existing volumes stay in client.ts (migrateSchema).
 *
 * Timestamp defaults are the canonical ISO-Z form —
 * DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) — never CURRENT_TIMESTAMP
 * (whose space-separated shape mixed formats within single columns; date/time
 * accuracy audit gap #7). New tables must follow the same form.
 */
export const BOOTSTRAP_SQL = `
    CREATE TABLE IF NOT EXISTS nodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      label TEXT NOT NULL,
      type TEXT NOT NULL,
      content TEXT NOT NULL,
      emotional_weight REAL,
      importance REAL,
      occurred_at TEXT,
      remind_at TEXT,
      tags TEXT,
      research_questions TEXT,
      research_answers TEXT,
      progress REAL,
      aliases TEXT,
      idempotency_key TEXT,
      fired_by_approval INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      -- W1 temporal truth (wisdom layer): bitemporal columns.
      -- valid_from/valid_to: when the fact was true in the real world (NULL = unknown).
      -- recorded_at: when the system recorded the row (immutable; backstop default).
      -- superseded_at/superseded_by/supersede_reason: transaction-time supersession pointer.
      valid_from TEXT,
      valid_to TEXT,
      recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      superseded_at TEXT,
      superseded_by INTEGER,
      supersede_reason TEXT
    );
    -- W1: append-only correction events. Corrections are events, not row mutations —
    -- a mutable flag on the row would corrupt historical as-of queries. The "never
    -- true" status is DERIVED from this table, never stored on the node row.
    CREATE TABLE IF NOT EXISTS corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      node_id INTEGER NOT NULL,
      correction_type TEXT NOT NULL,
      corrected_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      corrected_by TEXT NOT NULL,
      reason TEXT,
      superseding_node_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_corrections_node ON corrections(node_id);
    CREATE INDEX IF NOT EXISTS idx_corrections_space_time ON corrections(space_id, corrected_at);
    CREATE TABLE IF NOT EXISTS edges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      source INTEGER NOT NULL REFERENCES nodes(id),
      target INTEGER NOT NULL REFERENCES nodes(id),
      relationship TEXT NOT NULL,
      weight REAL NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS edges_source_idx ON edges(source);
    CREATE INDEX IF NOT EXISTS edges_target_idx ON edges(target);
    CREATE TABLE IF NOT EXISTS insights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      node_a INTEGER NOT NULL REFERENCES nodes(id),
      node_b INTEGER NOT NULL REFERENCES nodes(id),
      text TEXT NOT NULL,
      score REAL NOT NULL DEFAULT 0,
      kind TEXT NOT NULL DEFAULT 'synthesis',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS agent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      agent TEXT NOT NULL DEFAULT 'soumaya',
      action TEXT NOT NULL,
      description TEXT NOT NULL,
      targets TEXT NOT NULL,
      result TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- Phase 1 agent loop: operational approval state machine. Mutable by
    -- design; every transition appends an immutable row to agent_logs.
    CREATE TABLE IF NOT EXISTS tool_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      principal TEXT NOT NULL,
      tool TEXT NOT NULL,
      args_json TEXT NOT NULL,
      args_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      expires_at TEXT NOT NULL,
      decided_at TEXT,
      execution_attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      execution_log_id INTEGER
    );
    CREATE INDEX IF NOT EXISTS tool_approvals_space_idx ON tool_approvals(space_id, status);
    CREATE INDEX IF NOT EXISTS tool_approvals_principal_idx ON tool_approvals(principal, status);
    -- Phase 4 (§17 rail): world-change proposals + append-only transition log.
    -- Proposals are the mutable operational state (pending -> approved /
    -- rejected / deferred / applied / undone); the log is append-only and is
    -- never UPDATED or DELETED — undo appends a compensating entry.
    CREATE TABLE IF NOT EXISTS world_proposals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      target_kind TEXT,
      target_id TEXT,
      title TEXT NOT NULL,
      reason TEXT NOT NULL,
      evidence_json TEXT NOT NULL DEFAULT '[]',
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      dedup_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      decided_at TEXT,
      decided_by TEXT,
      applied_log_id INTEGER,
      UNIQUE(space_id, dedup_key)
    );
    CREATE INDEX IF NOT EXISTS world_proposals_space_idx ON world_proposals(space_id, status);
    CREATE TABLE IF NOT EXISTS world_change_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      proposal_id INTEGER,
      kind TEXT NOT NULL,
      summary TEXT NOT NULL,
      reason TEXT NOT NULL,
      evidence_json TEXT NOT NULL DEFAULT '[]',
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      supersedes_log_id INTEGER,
      undone_by_log_id INTEGER
    );
    CREATE INDEX IF NOT EXISTS world_change_log_space_idx ON world_change_log(space_id, applied_at);
    -- Phase 4: applied world state — landmarks and paths the owner approved
    -- through the rail. The garden renders these; proposals alone render only
    -- as provisional previews, never as finished structure.
    CREATE TABLE IF NOT EXISTS world_landmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      journey_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      created_log_id INTEGER NOT NULL,
      UNIQUE(space_id, journey_id)
    );
    CREATE TABLE IF NOT EXISTS world_paths (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      edge_id INTEGER NOT NULL,
      source_id INTEGER NOT NULL,
      target_id INTEGER NOT NULL,
      created_log_id INTEGER NOT NULL,
      UNIQUE(space_id, edge_id)
    );
    -- NOTE: nodes_idem_idx is created in migrateSchema (db/client.ts), NOT here.
    -- The idempotency_key column is added via ALTER on existing databases, and
    -- BOOTSTRAP_SQL runs before migrateSchema — creating the index here crashes
    -- on databases that predate the column (SqliteError: no such column).
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS daily_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      content TEXT NOT NULL,
      date TEXT NOT NULL DEFAULT CURRENT_DATE,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS spaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      gamer_tag TEXT NOT NULL UNIQUE,
      passcode_hash TEXT NOT NULL,
      passcode_salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS space_meta (
      space_id TEXT PRIMARY KEY,
      fuel REAL NOT NULL DEFAULT 25,
      streak INTEGER NOT NULL DEFAULT 0,
      streak_best INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      last_seen_at TEXT,
      research_enabled TEXT,
      checkin_reminder INTEGER NOT NULL DEFAULT 0,
      traces_seen_at TEXT,
      traces_hold_day TEXT,
      static_settled_at TEXT,
      relic_scarcity_off TEXT,
      relic_legacy_synced INTEGER NOT NULL DEFAULT 0,
      relic_legacy_eligible INTEGER NOT NULL DEFAULT 0,
      last_dream_date TEXT,
      timeline_backfilled INTEGER NOT NULL DEFAULT 0,
      streak_shields INTEGER NOT NULL DEFAULT 2,
      soul TEXT,
      grounded_insight INTEGER NOT NULL DEFAULT 1,
      timezone TEXT NOT NULL DEFAULT 'America/New_York',
      quiet_start TEXT NOT NULL DEFAULT '21:00',
      quiet_end TEXT NOT NULL DEFAULT '04:30',
      digest_time TEXT NOT NULL DEFAULT '06:00',
      daily_proactive_cap INTEGER NOT NULL DEFAULT 5,
      w1_cascade_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- Telegram: bind a chat to a brain so messages route to the right space and
    -- proactive digests know where to push. One chat → one brain (re-/link swaps).
    CREATE TABLE IF NOT EXISTS telegram_links (
      chat_id INTEGER PRIMARY KEY,
      space_id TEXT NOT NULL,
      space_name TEXT NOT NULL,
      chat_type TEXT NOT NULL DEFAULT 'unknown' CHECK (chat_type IN ('private','unknown')),
      last_digest_date TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- Telegram /link authentication attempts are global to the private caller,
    -- not a brain's data. Reservation happens before scrypt to serialize abuse
    -- control across server instances sharing this SQLite database.
    CREATE TABLE IF NOT EXISTS telegram_link_attempts (
      chat_id INTEGER PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
      window_started_at_ms INTEGER NOT NULL,
      blocked_until_ms INTEGER,
      updated_at_ms INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS telegram_link_attempts_updated_idx
      ON telegram_link_attempts(updated_at_ms);
    -- Telegram TTS (Phase D) / ADR-018 D2: synthesized voice-note audio, cached
    -- by a hash of (voice, model, prosody, normalized text) so an unchanged reply
    -- is free while cached — replays are free even after a restart, and cached
    -- replies still play when the provider quota is exhausted. (An evicted
    -- entry re-synthesizes and re-bills; see telegram/ttsCache.ts.) Space-owned
    -- per ADR-018 D2: every row belongs to the space whose context produced it;
    -- legacy unowned rows are purged by migration, never reassigned.
    CREATE TABLE IF NOT EXISTS tts_audio_cache (
      space_id TEXT NOT NULL,
      cache_key TEXT NOT NULL,
      audio BLOB NOT NULL,
      content_type TEXT NOT NULL,
      filename TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, cache_key)
    );
    CREATE INDEX IF NOT EXISTS tts_audio_cache_space_created_idx ON tts_audio_cache(space_id, created_at);
    -- Telegram open-ended notes (parity Phase 3): the DURABLE draft behind the
    -- /note → append-verbatim → /done flow. One open draft per (space, chat);
    -- text is the accumulated verbatim note (parts joined by one newline),
    -- stored in the DB — never an in-memory map — so a dictated note survives
    -- a server restart/redeploy. Identical DDL runs in migrateSchema
    -- (db/client.ts); keep the two in sync.
    CREATE TABLE IF NOT EXISTS telegram_note_drafts (
      space_id TEXT NOT NULL,
      chat_id INTEGER NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      part_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, chat_id)
    );
    CREATE INDEX IF NOT EXISTS telegram_note_drafts_space_idx ON telegram_note_drafts(space_id);
    -- Append-only, versioned lore per object (memory/ship/station/beacon).
    CREATE TABLE IF NOT EXISTS lore (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      subject_type TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      text TEXT NOT NULL,
      trigger TEXT NOT NULL DEFAULT 'genesis',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS lore_subject_idx
      ON lore(space_id, subject_type, subject_id, version);
    -- AI Companion: Layer-2 instruction profiles, knowledge docs + chunks, About-Me.
    CREATE TABLE IF NOT EXISTS instruction_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL,
      body TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      mode TEXT NOT NULL DEFAULT 'always',
      priority INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS instruction_profiles_space_idx ON instruction_profiles(space_id);
    CREATE TABLE IF NOT EXISTS knowledge_docs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL,
      mime TEXT NOT NULL DEFAULT 'text/plain',
      char_count INTEGER NOT NULL DEFAULT 0,
      content_hash TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS knowledge_docs_space_idx ON knowledge_docs(space_id);
    CREATE TABLE IF NOT EXISTS knowledge_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      doc_id INTEGER NOT NULL REFERENCES knowledge_docs(id),
      ordinal INTEGER NOT NULL,
      content TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS knowledge_chunks_doc_idx ON knowledge_chunks(doc_id);
    CREATE TABLE IF NOT EXISTS attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      node_id INTEGER NOT NULL REFERENCES nodes(id),
      filename TEXT NOT NULL,
      mime TEXT NOT NULL DEFAULT 'application/octet-stream',
      size INTEGER NOT NULL DEFAULT 0,
      data TEXT NOT NULL,
      content_hash TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS attachments_node_idx ON attachments(node_id);
    CREATE TABLE IF NOT EXISTS codex_claims (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      reward_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, reward_key)
    );

    -- Relic Buffs v2: holdings + returns. Same DDL runs in the other established place.
    CREATE TABLE IF NOT EXISTS relic_holdings (
      space_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      found_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      test_only INTEGER NOT NULL DEFAULT 0,
      held INTEGER NOT NULL DEFAULT 0,
      held_at TEXT,
      anchor_key TEXT NOT NULL DEFAULT '',
      copy_id TEXT,
      location TEXT NOT NULL DEFAULT 'carried' CHECK (location IN ('carried','station')),
      PRIMARY KEY (space_id, relic_id)
    );
    CREATE TABLE IF NOT EXISTS relic_returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      reason TEXT NOT NULL CHECK (reason IN ('release','brain-deleted')),
      from_anchor TEXT,
      to_anchor TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- Relics I-2: physical copies + their append-only event chains. One
    -- chain per copy is both its provenance and its placement history
    -- (approved design §2.1/R3-4). Same DDL runs in the other established place.
    CREATE TABLE IF NOT EXISTS relic_copies (
      copy_id TEXT PRIMARY KEY,
      relic_id TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('placed','held','return-pool','consumed')),
      world TEXT,
      anchor_key TEXT,
      holder_kind TEXT CHECK (holder_kind IN ('space','npc')),
      holder_id TEXT,
      holder_space_id TEXT,
      scope_space_id TEXT,
      test_only INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS relic_copies_relic_state_idx ON relic_copies(relic_id, state);
    CREATE INDEX IF NOT EXISTS relic_copies_holder_idx ON relic_copies(holder_space_id, holder_kind);
    CREATE TABLE IF NOT EXISTS relic_copy_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      copy_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('genesis','placed','claimed','exchanged','returned','consumed','brain-deleted')),
      space_id TEXT,
      world TEXT,
      anchor_key TEXT,
      detail TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS relic_copy_events_copy_idx ON relic_copy_events(copy_id, id);
    -- Relics I-3 (fix (a)): gate permanence recorded at SET COMPLETION —
    -- the moment a space's found set completes B-01 — mirroring npc_gate
    -- one subsystem over. TravelRepo reads this record first; the
    -- arrived-journey derivation remains as the legacy fallback.
    CREATE TABLE IF NOT EXISTS relic_gate_opened (
      space_id TEXT PRIMARY KEY,
      opened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- Relics I-4 (§4.7/§4.4): claim-time sampling + claim receipts.
    -- Samples are validation evidence stamped by the SERVER on receipt
    -- (client clocks are never consulted); attempts are the
    -- review_grade_attempts receipt pattern for claims — a replay
    -- returns the recorded outcome and re-executes nothing. The layer
    -- table's L1 rows are written at a validated in-radius sample
    -- (source='arrival'); first discoveries are written inside the
    -- claim transaction, first writer wins. Same DDL runs in
    -- the other established place.
    CREATE TABLE IF NOT EXISTS relic_position_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      world TEXT NOT NULL,
      x REAL NOT NULL, y REAL NOT NULL, z REAL NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('scan','claim-start','claim-end')),
      received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS relic_samples_space_world_idx
      ON relic_position_samples(space_id, world, id);
    CREATE TABLE IF NOT EXISTS relic_claim_attempts (
      space_id TEXT NOT NULL,
      attempt_key TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      copy_id TEXT,
      outcome TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, attempt_key)
    );
    CREATE TABLE IF NOT EXISTS relic_codex_layers (
      space_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      layer TEXT NOT NULL CHECK (layer IN ('L0','L1','L3')),
      thread_id TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL CHECK (source IN ('stirring','arrival','discovery','exchange')),
      unlocked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, relic_id, layer, thread_id)
    );
    CREATE TABLE IF NOT EXISTS relic_first_discoveries (
      scope TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      copy_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      world TEXT NOT NULL, anchor_key TEXT NOT NULL,
      discovered_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (scope, relic_id)
    );
    -- Relics I-5 (§4.6): stirrings — the hunt's invitations. A stirring
    -- promises ONE specific placed copy (copy_id — the copy it binds
    -- at issuance); its states are the honest endings (claimed when
    -- its relic is claimed, quiet when the pool empties beneath it,
    -- expired when its window ends), and expiry is evaluated inside
    -- serialized transactions and at read time — no background
    -- sweeper. The partial unique index enforces one OPEN stirring
    -- per (space, relic) at the database level. Same DDL runs in
    -- the other established place.
    CREATE TABLE IF NOT EXISTS relic_stirrings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      copy_id TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('ambient','chart')),
      chart_exchange_id INTEGER,
      issued_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      open_until TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','claimed','quiet','expired')),
      resolved_at TEXT,
      resolved_reason TEXT
    );
    CREATE INDEX IF NOT EXISTS relic_stirrings_open_idx ON relic_stirrings(relic_id, state, open_until);
    CREATE UNIQUE INDEX IF NOT EXISTS relic_stirrings_one_open_idx
      ON relic_stirrings(space_id, relic_id) WHERE state = 'open';
    -- Relics I-6 (§4.5, §4.9): Seed effects + exchange receipts. A
    -- seed's permanent effect is recorded exactly once per space —
    -- the primary key IS the idempotency (a duplicate seed inserts
    -- nothing and is consumed without effect, R3-3). An exchange
    -- receipt records one atomic exchange, so a replayed attempt key
    -- answers with the same committed outcome and grants nothing
    -- twice. Same DDL runs in the other established place.
    CREATE TABLE IF NOT EXISTS relic_seed_effects (
      space_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      copy_id TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, relic_id)
    );
    CREATE TABLE IF NOT EXISTS relic_exchange_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      attempt_key TEXT NOT NULL,
      copy_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      option TEXT NOT NULL CHECK (option IN ('lore','credits','chart')),
      chart_target_relic_id TEXT,
      outcome TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      UNIQUE (space_id, attempt_key)
    );
    -- REG-197 (RC-04): one receipt per grade attempt, so a retry of the same
    -- attempt replays the committed outcome instead of re-grading, re-paying,
    -- and re-running SM-2. Same DDL runs in db/client.ts migrateSchema().
    CREATE TABLE IF NOT EXISTS review_grade_attempts (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      attempt_key TEXT NOT NULL,
      node_id INTEGER NOT NULL,
      remembered INTEGER NOT NULL,
      next_review_at TEXT NOT NULL,
      next_interval_days INTEGER NOT NULL,
      fuel_earned INTEGER NOT NULL,
      streak_advanced INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, attempt_key)
    );
    -- REG-051 (PG-08): per-day paid-earn counts (space-local day, one row per
    -- kind). The count survives dismiss/delete — the earned rows don't — so
    -- this is what bounds the thought add/dismiss and Mind create/delete
    -- cycles server-side. Same DDL runs in db/client.ts migrateSchema().
    CREATE TABLE IF NOT EXISTS daily_earn_counts (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      day TEXT NOT NULL,
      kind TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, day, kind)
    );
    -- Verb 1 (Tend a plot): one row per tend act in the Growing Place.
    -- kind is line | link | affirm | visit. target_node_id is the node a
    -- line created (line) or the memory linked to (link); edge_id is the
    -- edge a line/link created or reused; changed is the affirm judgment
    -- (1 = changed since, 0 = still true, NULL for other kinds). The row
    -- is the durable history behind the garden's warm glow and lit paths;
    -- the node's own last_tended_at is what the cold/dormant signals read.
    -- Same DDL runs in db/client.ts migrateSchema().
    CREATE TABLE IF NOT EXISTS garden_tends (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      node_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      target_node_id INTEGER,
      edge_id INTEGER,
      changed INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_garden_tends_space_node ON garden_tends (space_id, node_id, created_at);
    -- Undertakings (Level 2): a multi-day arc Soumaya commits to, so her autonomy
    -- has narrative ("Day 3 of 5 — Warming the cold belt") instead of 5-min ticks.
    CREATE TABLE IF NOT EXISTS undertakings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      total INTEGER NOT NULL DEFAULT 1,
      done INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      ends_at TEXT
    );
    CREATE INDEX IF NOT EXISTS undertakings_space_idx ON undertakings(space_id, status);
    -- Streak day history (IM-64): one row per space-local day the brain was tended,
    -- recorded by StreakRepo.touch() so the Soumaya tab's consistency view can be
    -- built on real streak data instead of the agent-log feed. Additive only.
    CREATE TABLE IF NOT EXISTS streak_days (
      space_id TEXT NOT NULL,
      day TEXT NOT NULL,
      PRIMARY KEY (space_id, day)
    );
    -- The Daily Contact: her one question/discovery per brain per day, persisted
    -- so it stays stable across reloads; answered flips when the user replies.
    CREATE TABLE IF NOT EXISTS daily_contact (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      date TEXT NOT NULL,
      payload TEXT NOT NULL,
      answered INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, date)
    );
    CREATE TABLE IF NOT EXISTS user_persona (
      space_id TEXT PRIMARY KEY,
      body TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- Visitor activity: aggregated visits per memory + craft type.
    CREATE TABLE IF NOT EXISTS visitor_stats (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      node_id INTEGER NOT NULL,
      visitor_type TEXT NOT NULL,
      visits INTEGER NOT NULL DEFAULT 0,
      last_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, node_id, visitor_type)
    );
    CREATE INDEX IF NOT EXISTS visitor_stats_space_idx ON visitor_stats(space_id);
    -- Working Memory (Cognitive Layer Phase 2): the ephemeral "mind space" — what
    -- you're thinking NOW. Thought-motes decay unless reinforced; survivors are
    -- consolidated into the permanent galaxy (a real node) and the mote is removed.
    -- Deliberately SEPARATE from the nodes table so working memory never pollutes
    -- the galaxy until promoted (short-term to long-term consolidation).
    CREATE TABLE IF NOT EXISTS working_memory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      text TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      strength REAL NOT NULL DEFAULT 0.6,
      reinforce_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      reinforced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS working_memory_space_idx ON working_memory(space_id);
    -- Inquiries (the proactive-intelligence layer): connections Soumaya NOTICES on
    -- her own — a new memory that bridges two people/goals, sits near an existing
    -- anchor, or joins an emerging theme — surfaced as a question for you to answer.
    -- Answering ingests + links, so her noticing literally grows the graph.
    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      question TEXT NOT NULL,
      kind TEXT NOT NULL,
      node_ids TEXT NOT NULL DEFAULT '[]',
      signature TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS inquiries_space_idx ON inquiries(space_id, status);
    CREATE UNIQUE INDEX IF NOT EXISTS inquiries_sig_idx ON inquiries(space_id, signature);
    -- User-rejected connections: when you tell Soumaya two things DON'T relate, the
    -- pair is recorded here (canonical a<b) so she never re-links or re-asks about it.
    CREATE TABLE IF NOT EXISTS link_rejections (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      a INTEGER NOT NULL,
      b INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, a, b)
    );
    -- Candidate connections: links Soumaya WITHHELD (below the auto-link confidence bar)
    -- or PRUNED (weak existing links removed to declutter) go here instead of vanishing,
    -- so YOU review each one and choose to connect it yourself or dismiss it. Canonical
    -- a<b; unique per pair so a suggestion never duplicates.
    CREATE TABLE IF NOT EXISTS candidate_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      a INTEGER NOT NULL,
      b INTEGER NOT NULL,
      reason TEXT,
      score REAL NOT NULL DEFAULT 0,
      origin TEXT NOT NULL DEFAULT 'withheld',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS candidate_links_pair_idx ON candidate_links(space_id, a, b);
    CREATE INDEX IF NOT EXISTS candidate_links_status_idx ON candidate_links(space_id, status);
    -- Names you told Soumaya are NOT a person ("not a person" dismiss on a people
    -- suggestion). Keyed by the normalised (lowercased) name so it never resurfaces
    -- as a suggestion again, no matter how often you mention it.
    CREATE TABLE IF NOT EXISTS dismissed_names (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, name)
    );
    -- The Chronicle: chapters of your life on the 3D flowing-river timeline. Soumaya
    -- writes one when there's REAL change (~1-3x/month); you can add your own. Each
    -- carries the memories that drove it (photo-bearing preferred) so they can glow as
    -- bubbles on the ribbon. See docs/TIMELINE_DESIGN.md.
    CREATE TABLE IF NOT EXISTS timeline_chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      theme TEXT NOT NULL DEFAULT '',
      trend TEXT NOT NULL DEFAULT 'neutral',
      score REAL NOT NULL DEFAULT 0,
      period_start TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      period_end TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      memory_ids TEXT NOT NULL DEFAULT '[]',
      photo_ids TEXT NOT NULL DEFAULT '[]',
      threads TEXT NOT NULL DEFAULT '[]',
      origin TEXT NOT NULL DEFAULT 'auto',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS timeline_chapters_space_idx ON timeline_chapters(space_id, period_end);

    CREATE TABLE IF NOT EXISTS lenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL,
      query TEXT NOT NULL DEFAULT '{}',
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS lenses_space_idx ON lenses(space_id, pinned DESC, id DESC);

    CREATE TABLE IF NOT EXISTS codex_discoveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      key TEXT NOT NULL,
      title TEXT NOT NULL,
      lore TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '✦',
      focus_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS codex_disc_key ON codex_discoveries(space_id, key);

    -- CONT-9: per-space server record backing the client's achievement/Codex
    -- progress counters (stat.*), the earned-achievement set, and seen memory
    -- types. One row per space; the three payloads are JSON merged with
    -- max/union semantics in repositories/progress.repo.ts. localStorage
    -- stays the client's render cache — this is the durable copy.
    -- Soumaya's scout (docs/specs/soumaya-scout-travel-witness-2026-12-28.md): her own
    -- whereabouts and reserve. Never the user's ship, Fuel or travel ledger.
    CREATE TABLE IF NOT EXISTS scout_state (
      space_id TEXT PRIMARY KEY,
      stopped INTEGER NOT NULL DEFAULT 0,
      reserve REAL NOT NULL DEFAULT 30,
      reserve_at TEXT NOT NULL,
      seen_at TEXT
    );
    CREATE TABLE IF NOT EXISTS scout_trips (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      destination TEXT NOT NULL,
      reason_key TEXT NOT NULL,
      reason TEXT NOT NULL,
      kind TEXT NOT NULL,
      cost INTEGER NOT NULL DEFAULT 0,
      departed_at TEXT NOT NULL,
      arrives_at TEXT NOT NULL,
      leaves_at TEXT NOT NULL,
      ended_at TEXT,
      outcome TEXT,
      turned_at TEXT,                       -- called back to fly home on her own from this moment
      static_strain TEXT                    -- sent into a swell of the Static: the strain she met (docs/specs/static-swells-and-first-knot-2027-01-01.md)
    );
    CREATE INDEX IF NOT EXISTS scout_trips_space ON scout_trips (space_id, departed_at);
    CREATE UNIQUE INDEX IF NOT EXISTS scout_trips_one_out ON scout_trips (space_id) WHERE ended_at IS NULL;
    -- What an NPC knows about THIS brain (docs/specs/npc-mind-foundation-2026-12-28.md): meetings and asks only, by id.
    -- Never memory text. One row per (npc, kind, key): a repeat report is ignored, so a retry can't double-count.
    CREATE TABLE IF NOT EXISTS npc_knows_you (
      space_id TEXT NOT NULL,
      npc_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      fact_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (space_id, npc_id, kind, fact_key)
    );
    -- What she witnessed: her own trips ('scout') or alongside the user ('together'). Facts in her
    -- words, never memory nodes. One row per character per half hour, so a repeat tick adds nothing.
    CREATE TABLE IF NOT EXISTS scout_log (
      space_id TEXT NOT NULL,
      source TEXT NOT NULL,
      trip_id TEXT NOT NULL DEFAULT '',
      world TEXT NOT NULL,
      npc_id TEXT NOT NULL,
      slot INTEGER NOT NULL,
      line TEXT NOT NULL,
      seen_at TEXT NOT NULL,
      PRIMARY KEY (space_id, source, world, npc_id, slot)
    );

    -- What her reading of the strata brought back: one per trip. A memory is its id only,
    -- so nothing of the user's is copied here.
    CREATE TABLE IF NOT EXISTS scout_finds (
      space_id TEXT NOT NULL,
      trip_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      ref TEXT NOT NULL,
      why TEXT NOT NULL,
      found_at TEXT NOT NULL,
      dismissed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, trip_id)
    );

    -- Lumen and her stats (docs/specs/lumen-and-her-stats-2026-12-31.md). Lumen is its own ledger: no exchange with fuel
    -- or Credits, never bought. (space_id, reason, ref) makes every earning pay once: one day, one trip, one milestone.
    CREATE TABLE IF NOT EXISTS lumen_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      ref TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      UNIQUE (space_id, reason, ref)
    );
    CREATE INDEX IF NOT EXISTS idx_lumen_ledger_space ON lumen_ledger (space_id, created_at);
    CREATE TABLE IF NOT EXISTS soumaya_stats (
      space_id TEXT NOT NULL,
      stat TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, stat)
    );
    -- Days a habit was done that no other table can tell apart (a link you made yourself looks like any other edge).
    CREATE TABLE IF NOT EXISTS soumaya_habit_days (
      space_id TEXT NOT NULL,
      habit TEXT NOT NULL,
      day TEXT NOT NULL,
      PRIMARY KEY (space_id, habit, day)
    );
    -- The evening mood tap and the Sunday recap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md).
    -- One check-in per local day; node_ids are the memory it saved (JSON array), updated in place when you change your mind.
    CREATE TABLE IF NOT EXISTS mood_checkins (
      space_id TEXT NOT NULL,
      day TEXT NOT NULL,
      mood TEXT NOT NULL,
      line TEXT,
      node_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, day)
    );
    -- One recap per local week (week_start = that week's Monday). data is the facts it showed, so an old week reads as it was.
    CREATE TABLE IF NOT EXISTS weekly_recaps (
      space_id TEXT NOT NULL,
      week_start TEXT NOT NULL,
      built_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      data TEXT NOT NULL,
      opening TEXT NOT NULL,
      seen_at TEXT,
      PRIMARY KEY (space_id, week_start)
    );

    -- Traces of her (docs/specs/traces-of-her-2026-12-30.md): one per memory, one new per local day. state is
    -- waiting | collected | dismissed; line_node_id is the memory the user's "how I see it now" line became.
    CREATE TABLE IF NOT EXISTS memory_traces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      node_id INTEGER NOT NULL,
      day TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'waiting',
      created_at TEXT NOT NULL,
      collected_at TEXT,
      collected_day TEXT,
      line_node_id INTEGER,
      UNIQUE (space_id, node_id),
      UNIQUE (space_id, day)
    );

    -- Time capsules (docs/specs/time-capsules-2026-12-31.md): what you set down in the Quiet. A letter's body lives ONLY
    -- here and is never a memory until it has been read (memory_id is the memory it became); a sent-forward capsule carries
    -- node_id instead. opens_day is a local day, or null when it waits for journey_id to be marked done.
    -- state: sealed | waiting | read. Throwing one away deletes the row.
    -- Soumaya's faction (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2c): append-only. A 'join' or 'switch'
    -- row names who she stands with from that day; one 'watch' row a day records which faction led if not hers.
    -- Petitions (docs/specs/society-upgrade-2026-12-31.md §5): the one faction a brain backed in one reached world on a local
    -- day; it favours that faction's kind ordinance there the NEXT day. One row per brain per day, never changed.
    CREATE TABLE IF NOT EXISTS society_petitions (
      space_id TEXT NOT NULL,
      day_key TEXT NOT NULL,
      world TEXT NOT NULL,
      faction TEXT NOT NULL,
      at TEXT NOT NULL,
      PRIMARY KEY (space_id, day_key)
    );
    CREATE TABLE IF NOT EXISTS soumaya_faction_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      day TEXT NOT NULL,
      kind TEXT NOT NULL,
      faction TEXT,
      challenger TEXT,
      lead REAL,
      created_at TEXT NOT NULL,
      UNIQUE (space_id, day, kind)
    );

    -- Visitors who book in at the Station (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3): one row a visit.
    CREATE TABLE IF NOT EXISTS station_visitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      day TEXT NOT NULL,
      visitor TEXT NOT NULL,
      faction TEXT NOT NULL,
      node_id INTEGER NOT NULL,
      gentle INTEGER NOT NULL DEFAULT 0,
      favour TEXT,
      arrived_at TEXT NOT NULL,
      cleared_at TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'booking',
      met_at TEXT,
      kept_at TEXT,
      told INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS station_visitors_space_idx ON station_visitors(space_id, state);

    -- The Static, slice 1 (docs/specs/static-swells-and-first-knot-2027-01-01.md): a swell over one reached world, rolled
    -- only when the user looks. 'open' until it drifts off ('passed') or recall pushes it back ('cleared').
    CREATE TABLE IF NOT EXISTS static_swells (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      world TEXT NOT NULL,
      strain TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      pushes INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'open'
    );
    CREATE INDEX IF NOT EXISTS static_swells_space_idx ON static_swells(space_id, state);
    -- A Knot: wakes with a swell and holds it in place until days of recall in its world undo it. One awake at a time.
    CREATE TABLE IF NOT EXISTS static_knots (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      knot TEXT NOT NULL,
      world TEXT NOT NULL,
      strain TEXT NOT NULL,
      swell_id TEXT NOT NULL,
      woke_at TEXT NOT NULL,
      days INTEGER NOT NULL DEFAULT 0,
      last_day TEXT,
      undone_at TEXT
    );
    CREATE INDEX IF NOT EXISTS static_knots_space_idx ON static_knots(space_id, undone_at);
    -- Faction ground (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §4): append-only, one row per thing you chose to do
    -- for a faction. Never updated, never trimmed; (space_id, source, ref) is unique so a retry can never count twice.
    CREATE TABLE IF NOT EXISTS faction_ground (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      faction TEXT NOT NULL,
      source TEXT NOT NULL,
      ref TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 1,
      at TEXT NOT NULL,
      UNIQUE (space_id, source, ref)
    );
    CREATE INDEX IF NOT EXISTS faction_ground_space_idx ON faction_ground(space_id, faction);

    CREATE TABLE IF NOT EXISTS time_capsules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      body TEXT,
      node_id INTEGER,
      journey_id INTEGER,
      sealed_at TEXT NOT NULL,
      sealed_day TEXT NOT NULL,
      opens_day TEXT,
      state TEXT NOT NULL DEFAULT 'sealed',
      opened_at TEXT,
      read_at TEXT,
      memory_id INTEGER,
      line_id INTEGER,
      told INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS time_capsules_space_idx ON time_capsules(space_id, state);

    CREATE TABLE IF NOT EXISTS space_progress (
      space_id TEXT PRIMARY KEY,
      counters TEXT NOT NULL DEFAULT '{}',
      earned TEXT NOT NULL DEFAULT '{}',
      types_seen TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    -- World events (Slice 1, 2026-12-28): the server-authoritative world
    -- history. Append-only by contract — the repo exposes inserts and reads
    -- only; a correction is a new event, never a rewrite. dedupe_key makes
    -- the autonomy-tick producer idempotent across restarts.
    CREATE TABLE IF NOT EXISTS world_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      place_id TEXT,
      world TEXT,
      actors TEXT NOT NULL DEFAULT '[]',
      payload TEXT NOT NULL DEFAULT '{}',
      at_ms INTEGER NOT NULL,
      dedupe_key TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS world_events_dedupe ON world_events(space_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS world_events_space_at ON world_events(space_id, at_ms);
    CREATE INDEX IF NOT EXISTS world_events_place ON world_events(space_id, place_id, at_ms);

    -- Server-backed Inbox notifications (IM-74). One row per real away-event
    -- (digest delivered, insight created, discovery charted, bill-risk warning).
    -- Retention (Q7 interim default): rows persist until the user clears them;
    -- the repository drops only the oldest past a high disclosed cap.
    CREATE TABLE IF NOT EXISTS inbox_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      source TEXT NOT NULL,
      text TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '🔔',
      priority TEXT NOT NULL DEFAULT 'normal',
      dedupe_key TEXT,
      seen_at TEXT,
      snoozed_until TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS inbox_notifications_space_idx ON inbox_notifications(space_id, id);
    CREATE UNIQUE INDEX IF NOT EXISTS inbox_notifications_dedupe_idx ON inbox_notifications(space_id, dedupe_key);

    -- Financial OS (Stage 1a). Money is INTEGER cents. Every table space-scoped.
    CREATE TABLE IF NOT EXISTS fin_account (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL DEFAULT 'Cash',
      currency TEXT NOT NULL DEFAULT 'USD',
      balance_cents INTEGER NOT NULL DEFAULT 0,
      buffer_cents INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_account_space_idx ON fin_account(space_id);

    CREATE TABLE IF NOT EXISTS fin_source (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      kind TEXT NOT NULL DEFAULT 'manual',
      blob_ref TEXT,
      mime TEXT,
      extraction_json TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_source_space_idx ON fin_source(space_id, id DESC);

    CREATE TABLE IF NOT EXISTS fin_income (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      source_id INTEGER,
      date TEXT NOT NULL,
      gross_cents INTEGER,
      net_cents INTEGER NOT NULL DEFAULT 0,
      tax_cents INTEGER,
      hours REAL,
      platform TEXT,
      confidence REAL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_income_space_idx ON fin_income(space_id, date DESC);

    CREATE TABLE IF NOT EXISTS fin_expense (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      source_id INTEGER,
      date TEXT NOT NULL,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      merchant TEXT,
      category TEXT NOT NULL DEFAULT 'misc',
      direction TEXT NOT NULL DEFAULT 'out',
      confidence REAL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_expense_space_idx ON fin_expense(space_id, date DESC);

    CREATE TABLE IF NOT EXISTS fin_bill (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      frequency TEXT NOT NULL DEFAULT 'monthly',
      anchor_date TEXT NOT NULL,
      every_days INTEGER,
      autopay INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'bills',
      grace_days INTEGER,
      late_fee_cents INTEGER,
      payee TEXT,
      account_last4 TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_bill_space_idx ON fin_bill(space_id, active);

    CREATE TABLE IF NOT EXISTS fin_bill_occurrence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      bill_id INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'upcoming',
      paid_expense_id INTEGER,
      paid_at TEXT
    );
    CREATE INDEX IF NOT EXISTS fin_occ_space_idx ON fin_bill_occurrence(space_id, due_date);
    CREATE UNIQUE INDEX IF NOT EXISTS fin_occ_unique ON fin_bill_occurrence(space_id, bill_id, due_date);

    CREATE TABLE IF NOT EXISTS fin_category_override (
      space_id TEXT NOT NULL DEFAULT 'legacy',
      payee TEXT NOT NULL,
      category TEXT NOT NULL,
      PRIMARY KEY (space_id, payee)
    );

    CREATE TABLE IF NOT EXISTS fin_goal_link (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      node_id INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'savings',
      target_cents INTEGER,
      target_date TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_goal_link_space_idx ON fin_goal_link(space_id);

    -- Wealth (docs/specs/wealth-goals-allocation.md): intention layered on top of Money's
    -- reality. A Bucket owns no money — it's a grouping. A Goal's current amount is always
    -- SUM(fin_allocation.amount_cents) computed on read, never stored here or anywhere else,
    -- so the ledger can never drift from the number it backs. fin_goal_link (above) is
    -- deliberately NOT reused for this — its node_id NOT NULL shape doesn't fit "optional."
    CREATE TABLE IF NOT EXISTS fin_bucket (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_bucket_space_idx ON fin_bucket(space_id, archived);

    CREATE TABLE IF NOT EXISTS fin_goal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      bucket_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      target_cents INTEGER,
      target_date TEXT,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      -- Life Vision (docs/specs/life-vision.md): optional one-to-many link to the
      -- life_vision node this Goal helps fund. Nullable, no SQL FK (matches bucket_id's
      -- own style here) — validated at the application layer only. Never cascades:
      -- archiving the Vision node does not touch this Goal, and vice versa.
      vision_node_id INTEGER
    );
    CREATE INDEX IF NOT EXISTS fin_goal_space_idx ON fin_goal(space_id, archived);
    CREATE INDEX IF NOT EXISTS fin_goal_bucket_idx ON fin_goal(bucket_id);
    -- fin_goal_vision_idx is created in migrateSchema (db/client.ts), not here: on a
    -- pre-existing volume this CREATE TABLE is a no-op, so an index on vision_node_id
    -- created unconditionally at this point would fail before the column is added.

    CREATE TABLE IF NOT EXISTS fin_allocation (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      goal_id INTEGER NOT NULL,
      amount_cents INTEGER NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_allocation_space_idx ON fin_allocation(space_id);
    CREATE INDEX IF NOT EXISTS fin_allocation_goal_idx ON fin_allocation(goal_id);

    -- Pay stubs (docs/specs/paystub-ingestion.md): a richer record than a plain fin_income
    -- row — the itemized extraction + the original document, viewable again later. Always
    -- produces exactly one fin_income row (income_id); no SQL FK (matches this table
    -- family's bucket_id/goal_id convention — application-layer validation only).
    CREATE TABLE IF NOT EXISTS fin_paystub (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      income_id INTEGER,
      employer TEXT,
      pay_date TEXT,
      period_start TEXT,
      period_end TEXT,
      gross_cents INTEGER,
      net_cents INTEGER NOT NULL,
      hours REAL,
      hourly_rate_cents INTEGER,
      earnings_json TEXT,
      deductions_json TEXT,
      ytd_gross_cents INTEGER,
      ytd_net_cents INTEGER,
      source_filename TEXT,
      source_mime TEXT,
      source_data TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_paystub_space_idx ON fin_paystub(space_id, created_at DESC);

    -- Income & Net Worth Growth Trend (docs/specs/income-net-worth-trend.md): a manually
    -- tracked savings/investment/retirement "asset", deliberately separate from fin_account
    -- (the single spendable cash balance, untouched by this feature) and from Wealth's
    -- Buckets/Goals (which never represent a real balance). Archiving preserves history —
    -- a snapshot's contribution to past Net Worth points stays intact after archive.
    CREATE TABLE IF NOT EXISTS fin_asset (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      kind TEXT NOT NULL DEFAULT 'other',
      label TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_asset_space_idx ON fin_asset(space_id, archived);

    CREATE TABLE IF NOT EXISTS fin_asset_snapshot (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      asset_id INTEGER NOT NULL,
      amount_cents INTEGER NOT NULL,
      as_of TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS fin_asset_snapshot_space_idx ON fin_asset_snapshot(space_id, as_of DESC);
    CREATE INDEX IF NOT EXISTS fin_asset_snapshot_asset_idx ON fin_asset_snapshot(asset_id, as_of DESC);

    -- Journeys (Vision 2.0): a life chapter everything can belong to. We LINK, never copy.
    CREATE TABLE IF NOT EXISTS journeys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      color TEXT,
      icon TEXT,
      progress REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS journeys_space_idx ON journeys(space_id, status);

    CREATE TABLE IF NOT EXISTS journey_link (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      journey_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      ref_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS journey_link_space_idx ON journey_link(space_id, journey_id);
    CREATE UNIQUE INDEX IF NOT EXISTS journey_link_unique ON journey_link(space_id, journey_id, kind, ref_id);

    -- Living Galaxy (IM-140): a durable record that a journey-linked mission
    -- (an action node) was completed, so Journey progress can be auto-credited
    -- from completed missions even after the action node itself is deleted.
    CREATE TABLE IF NOT EXISTS journey_mission_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      journey_id INTEGER NOT NULL,
      task_ref_id INTEGER NOT NULL,
      completed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS journey_mission_completions_unique
      ON journey_mission_completions(space_id, journey_id, task_ref_id);

    -- Maya Intelligence — clarification lifecycle (docs/specs/maya-intelligence-architecture.md,
    -- Part I2). The ONE piece of intelligence-originated persistence this feature introduces —
    -- explicitly justified: without durable state, "Maya remembers she asked and remembers the
    -- answer" is impossible. Tracks the QUESTION lifecycle only; the actual confirmed knowledge,
    -- once resolved, is a real nodes row (origin='user') linked back via a 'resolves' edge —
    -- never duplicated here. evidence_json is the originating claim's ProvenanceRef[] so a later
    -- answer can be matched back to what was actually asked about.
    CREATE TABLE IF NOT EXISTS intelligence_clarifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      claim_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      question TEXT NOT NULL,
      evidence_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pending',
      answer_text TEXT,
      confirmed_statement TEXT,
      confirmed_node_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      resolved_at TEXT
    );
    CREATE INDEX IF NOT EXISTS intelligence_clarifications_space_idx ON intelligence_clarifications(space_id, status, created_at DESC);

    -- Maya Longitudinal Intelligence, Phase H (docs/specs/maya-longitudinal-intelligence.md,
    -- Section 14) — LEARNED (observed) interaction/communication preferences, deliberately kept
    -- separate from BOTH nodes (a preference is never a fact about the user's life) and
    -- instruction_profiles (which are user-AUTHORED and explicit; these are OBSERVED from
    -- repeated evidence). One row per (space_id, signal): value is the current best-evidenced
    -- reading, confidence/evidence_count grow with repeated CONSISTENT evidence and reset
    -- toward a fresh, weak baseline the moment new evidence conflicts with the stored value —
    -- never an instant flip, never treated as more certain than the evidence supports.
    CREATE TABLE IF NOT EXISTS interaction_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      signal TEXT NOT NULL,
      value TEXT NOT NULL,
      confidence REAL NOT NULL DEFAULT 0,
      evidence_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS interaction_preferences_unique ON interaction_preferences(space_id, signal);

    -- === VERBATIM_RECALL_V1 ===
    -- Verbatim-Recall V1 Source Layer (design note Rev 1-3, sections
    -- 18.2-18.3 govern the fields; 12A/12B/15 for discipline). Additive
    -- only: sources are truth, nodes are derived. raw_bytes is
    -- authoritative; raw_text is its deterministic UTF-8 decode (NULL +
    -- encoding='binary' when the bytes are not valid UTF-8). Write-once
    -- fields (raw_text, kind, speaker, occurred_at, content_hash,
    -- byte_length) have NO repository update path. Identical DDL also
    -- runs in db/client.ts migrateSchema() for existing volumes.
    -- Fix round 2 (audit P1: direct-capture recovery): sources carry
    -- capture_intent + capture_params (see the CREATE TABLE below) so
    -- boot recovery routes to the right handler. The CREATE TABLE text
    -- must stay byte-identical to the migrateSchema() copy in
    -- db/client.ts (the 18.4.1 agreement test compares them) — keep
    -- commentary OUTSIDE the statement, never inside it.
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      citation_class TEXT NOT NULL DEFAULT 'verbatim_typed',
      title TEXT,
      raw_bytes BLOB NOT NULL,
      raw_text TEXT,
      encoding TEXT NOT NULL DEFAULT 'utf8',
      content_hash TEXT NOT NULL,
      byte_length INTEGER NOT NULL,
      speaker TEXT NOT NULL DEFAULT 'owner',
      occurred_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      idempotency_key TEXT,
      audio_ref TEXT,
      processing_status TEXT NOT NULL DEFAULT 'preserved',
      processing_attempts INTEGER NOT NULL DEFAULT 0,
      processing_lease_owner TEXT,
      processing_lease_expires_at TEXT,
      extraction_hash TEXT,
      capture_intent TEXT NOT NULL DEFAULT 'extract',
      capture_params TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sources_space_occurred
      ON sources(space_id, occurred_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sources_space_idempotency
      ON sources(space_id, idempotency_key);
    CREATE TABLE IF NOT EXISTS source_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      source_id INTEGER NOT NULL,
      ordinal INTEGER NOT NULL,
      text TEXT NOT NULL,
      start_offset INTEGER NOT NULL,
      end_offset INTEGER NOT NULL,
      start_ms INTEGER,
      end_ms INTEGER,
      indexed_vec INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_source_chunks_space_source_ordinal
      ON source_chunks(space_id, source_id, ordinal);
    CREATE TABLE IF NOT EXISTS node_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      node_id INTEGER NOT NULL,
      source_id INTEGER NOT NULL,
      chunk_id INTEGER,
      role TEXT NOT NULL DEFAULT 'origin',
      active INTEGER NOT NULL DEFAULT 1,
      superseded_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      UNIQUE (node_id, chunk_id, role)
    );
    CREATE INDEX IF NOT EXISTS idx_node_sources_node
      ON node_sources(node_id, active);
    CREATE INDEX IF NOT EXISTS idx_node_sources_source
      ON node_sources(source_id, active);
    CREATE TABLE IF NOT EXISTS source_corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      source_id INTEGER NOT NULL,
      chunk_id INTEGER,
      start_offset INTEGER NOT NULL,
      end_offset INTEGER NOT NULL,
      corrected_text TEXT NOT NULL,
      reason TEXT,
      corrected_by TEXT,
      seq INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      UNIQUE (source_id, seq)
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS sources_fts USING fts5(text);
-- INSERT INTO packages/server/src/db/schemaSql.ts BOOTSTRAP_SQL
-- AFTER line 633 (the interaction_preferences_unique index), BEFORE line 634 (the closing ';').
--
-- W2 episodic memory + user model (wisdom layer). Design doc §3.2, §3.3, §3.7, §3.5, §4.2.
-- Columns, CHECK constraints, defaults, and indexes copied from the design DDL;
-- IF NOT EXISTS added per repo convention (design §8.1 uses it for the migration path).

    -- W2 episodic memory (wisdom layer): immutable episode captures (Tulving-style).
    -- Capture columns are immutable — no UPDATE path exists in code except
    -- applyForgetRequest() (§3.7), which may only write the fixed tombstone
    -- constant under an approved user forget request.
    CREATE TABLE IF NOT EXISTS episodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',

      -- What happened (template-generated at capture, NEVER modified after)
      kind TEXT NOT NULL CHECK (kind IN (
        'conversation','agent_action','job_run','digest_sent',
        'proactive_msg','correction','milestone','session'
      )),
      summary TEXT NOT NULL,           -- 1-2 sentence template narrative, first-person as the user

      -- Time (W1 temporal conventions: canonical ISO 8601 UTC)
      occurred_at TEXT NOT NULL,       -- when it happened in the world
      recorded_at TEXT NOT NULL,       -- when the system recorded it (immutable, cf. W1)

      -- Correction linkage (append-only pattern, cf. W1 corrections table)
      corrects_episode_id INTEGER,     -- NULL normally; set when this episode corrects a misrecorded one

      -- Enrichment lifecycle pointer (B6, B2 Rev 3)
      enrichment_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (enrichment_status IN ('pending','processing','completed','failed_retryable','failed_permanent')),
      enrichment_attempts INTEGER NOT NULL DEFAULT 0,
      enrichment_lease TEXT,           -- ISO timestamp: worker claim expiry (NULL = unclaimed)
      enrichment_fence TEXT,           -- fencing token (random hex per claim); stale workers
                                       -- cannot commit after reclaim (B2, Rev 3)
      enriched_at TEXT,                -- when enrichment completed (NULL until completed)

      -- Forget handling (B2, §3.7)
      forgotten_at TEXT,               -- NULL normally; set when a user forget request redacts this episode

      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_episodes_space_time ON episodes(space_id, occurred_at);
    CREATE INDEX IF NOT EXISTS idx_episodes_kind ON episodes(space_id, kind);
    CREATE INDEX IF NOT EXISTS idx_episodes_corrects ON episodes(corrects_episode_id);
    CREATE INDEX IF NOT EXISTS idx_episodes_enrichment ON episodes(enrichment_status, enrichment_lease)
      WHERE enrichment_status IN ('pending','failed_retryable');

    -- W2: versioned interpretation of an episode. Re-enrichment creates a new
    -- version and supersedes the old — never mutates in place (B1, Rev 3).
    -- References are application-enforced, not SQL FKs (§8.5).
    CREATE TABLE IF NOT EXISTS episode_enrichments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      episode_id INTEGER NOT NULL,     -- application-enforced reference → episodes.id (§8.5)
      space_id TEXT NOT NULL DEFAULT 'legacy',
      version INTEGER NOT NULL,        -- 1, 2, 3... (re-enrichment creates a new version)

      -- Interpretive content (ALL of this is interpretation, not capture)
      detail TEXT,                     -- 2-4 sentences of texture; NULL = not_reported
      emotion TEXT CHECK (emotion IN (
        'anxious','relieved','proud','frustrated','hopeful','overwhelmed',
        'grateful','lonely','determined','ashamed','content','angry',
        'sad','excited','neutral'
      )),                              -- NULL = not_reported (valid, never forced)
      emotional_weight REAL CHECK (emotional_weight IS NULL OR (emotional_weight >= -1 AND emotional_weight <= 1)),
      importance REAL NOT NULL DEFAULT 0.5 CHECK (importance >= 0 AND importance <= 1),

      -- Structured extraction
      participants TEXT NOT NULL DEFAULT '[]',  -- JSON array, validated shape (§3.8)
      place TEXT,                      -- free text; NULL = not_reported

      -- Provenance: which source records this interpretation was distilled from
      source_node_ids TEXT NOT NULL DEFAULT '[]',  -- JSON array of node ids, validated (§3.8)
      source_transcript_ref TEXT,      -- opaque pointer; NULL if unavailable

      -- Field-level provenance labels (B5, B7 Rev 3) — JSON object mapping field → label.
      -- Labels: 'direct_quote' | 'explicit' | 'inferred' | 'generated' | 'not_reported'.
      field_provenance TEXT NOT NULL DEFAULT '{}',

      -- Retrieval
      embedding BLOB,                  -- sqlite-vec embedding of summary + detail (NULL until computed)

      -- Version lifecycle
      superseded_by INTEGER,           -- application-enforced reference → episode_enrichments.id (newer version); NULL = current (§8.5)
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

      UNIQUE (episode_id, version)
    );
    CREATE INDEX IF NOT EXISTS idx_enrichments_episode ON episode_enrichments(episode_id, version);
    CREATE INDEX IF NOT EXISTS idx_enrichments_current ON episode_enrichments(episode_id) WHERE superseded_by IS NULL;

    -- W2 user model: first-order theory of mind — what the system believes about
    -- the user, with evidence and confidence. Entries supersede (invalid_at +
    -- replaced_by); they are never deleted except under the forget contract (§3.7).
    -- confidence = P(user currently holds this mental state | evidence) — NOT
    -- P(content is objectively true). Truth-tracking is explicitly out of scope.
    CREATE TABLE IF NOT EXISTS user_model (
      id INTEGER PRIMARY KEY AUTOINCREMENT,  -- stable identity (B4)
      space_id TEXT NOT NULL DEFAULT 'legacy',
      slot TEXT NOT NULL CHECK (slot IN (
        'belief','desire','intention','emotion_state','knowledge','constraint'
      )),
      -- One proposition per row (B4, gap 12). Content is a single atomic claim.
      content TEXT NOT NULL,

      -- Confidence semantics (B8): P(user currently holds this mental state | evidence).
      confidence REAL NOT NULL CHECK (confidence >= 0 AND confidence <= 1),

      -- Evidence quality (B8): computed 0..1 from evidence count, independence, recency.
      evidence_strength REAL NOT NULL DEFAULT 0 CHECK (evidence_strength >= 0 AND evidence_strength <= 1),

      -- JSON array of {type: 'episode'|'node'|'correction'|'enrichment', id: N}.
      -- Validated by validateEvidenceRefs() (§3.8). Non-empty required (INV-EV-1).
      evidence_ids TEXT NOT NULL DEFAULT '[]',

      -- Topic labels (B2, Rev 4): JSON array of controlled topic labels from the
      -- §6.2 vocabulary. '[]' = topic uncertain (read widens rather than narrows).
      topic_labels TEXT NOT NULL DEFAULT '[]',

      valid_at TEXT NOT NULL,          -- when this entry became the model's belief (canonical ISO UTC)
      invalid_at TEXT,                 -- when superseded (NULL = current). Cf. W1 bi-temporal pattern.
      invalid_reason TEXT CHECK (invalid_reason IN (
        'superseded','corrected_false_belief','evidence_withdrawn','expired','user_override',
        'stated_conflict','evidence_forgotten'
      )),
      replaced_by INTEGER,             -- application-enforced reference → user_model.id (the superseding entry); NULL if none (B4, B6 Rev 3; §8.5)

      origin TEXT NOT NULL CHECK (origin IN ('stated','inferred','consolidated')),

      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

      UNIQUE (space_id, slot, content, valid_at)  -- same belief held at different times = distinct rows
    );
    CREATE INDEX IF NOT EXISTS idx_user_model_current ON user_model(space_id, slot) WHERE invalid_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_user_model_origin ON user_model(space_id, origin);
    CREATE INDEX IF NOT EXISTS idx_user_model_replaced ON user_model(replaced_by);

    -- W2 forget / deletion contract (B2): user-authorized forget requests. An
    -- explicit user request overrides the append-only default; no model-driven
    -- deletion exists anywhere else (INV-DEL-1).
    CREATE TABLE IF NOT EXISTS forget_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      requested_by TEXT NOT NULL DEFAULT 'user' CHECK (requested_by = 'user'),
      -- What to forget: one of these selectors must be set at creation
      target_episode_id INTEGER,       -- specific episode
      target_node_id INTEGER,          -- specific node (propagates to derived records)
      target_query TEXT,               -- free-text description; B4 Rev 4: set to NULL
                                       -- at approval time. Never retained after scope
                                       -- confirmation (content-free audit).
      -- Durable scope representation (B5 Rev 3, B4 Rev 4): resolved at approval time.
      -- Capture-time matching uses these, never re-interprets target_query.
      scope_episode_ids TEXT NOT NULL DEFAULT '[]',  -- JSON array of episode ids in scope
      scope_node_ids TEXT NOT NULL DEFAULT '[]',     -- JSON array of node ids in scope
      -- B4 Rev 4: scope_topics replaces scope_keywords. Controlled topic labels
      -- (same vocabulary as §6.2) — coarse enough to be content-free, specific
      -- enough for capture-time matching.
      scope_topics TEXT NOT NULL DEFAULT '[]',       -- JSON array of controlled topic labels
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','approved','applied','rejected')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      applied_at TEXT
    );

    -- Review surface for flagged forget rows (design note
    -- unresolved-flag-review-surface-design-2026-10-25.md section 1):
    -- one row per quoting row left in place by policy, per forget
    -- act. Written by the apply path in the same transaction
    -- as the erasure, immediately after the unresolved array is
    -- built — a failed apply rolls the flags back with the erasure,
    -- so a flag can never name a forget that did not happen. No FK
    -- (repo convention, cf. D1); no backfill (pre-surface applies
    -- never persisted their lists and the forgotten text is gone).
    -- The CREATE TABLE text must stay byte-identical to the
    -- migrateSchema() copy in db/client.ts — keep commentary OUTSIDE
    -- the statement, never inside it.
    CREATE TABLE IF NOT EXISTS forget_unresolved_flags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      request_id INTEGER NOT NULL,
      source_id INTEGER NOT NULL,
      table_name TEXT NOT NULL CHECK (table_name IN ('user_model', 'instruction_profiles')),
      row_id INTEGER NOT NULL,
      policy_reason TEXT NOT NULL CHECK (policy_reason IN ('stated_user_model', 'instruction_profile')),
      status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'reviewed', 'resolved_deleted', 'dismissed')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      reviewed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_forget_unresolved_flags_space
      ON forget_unresolved_flags(space_id, status);

    -- W2 enrichment quota ledger (B4, Rev 3): atomic check-and-increment
    -- reservation for the daily enrichment cap. quota_date is YYYY-MM-DD in the
    -- SPACE's local timezone, computed by spaceLocalDate() — never SQLite
    -- date('now') (B7 Rev 4). space_meta.episode_enrich_daily_cap (default 20)
    -- is the tunable; this ledger is the enforcement mechanism and source of truth.
    CREATE TABLE IF NOT EXISTS enrichment_quota (
      space_id TEXT NOT NULL,
      quota_date TEXT NOT NULL,       -- YYYY-MM-DD in the SPACE's local timezone (B7 Rev 4)
      claimed INTEGER NOT NULL DEFAULT 0 CHECK (claimed >= 0),
      PRIMARY KEY (space_id, quota_date)
    );

    -- W2 episode keyword search: separate FTS5 table over the capture summary +
    -- the current enrichment's detail (same pattern as node FTS). rowid = episode id.
    -- Sync is EXPLICIT (manual upsert/delete from the episode write path —
    -- helpers belong in db/fts.ts mirroring ftsUpsert/ftsDelete; NO triggers,
    -- keeps WAL behavior simple). Redacted (forgotten) episodes are removed
    -- from FTS (§3.7).
    CREATE VIRTUAL TABLE IF NOT EXISTS episodes_fts USING fts5(summary, detail);

    -- W3 consolidation (wisdom layer): nightly sleep/consolidation job state.
    -- Design: docs/wisdom/w3-design.md (Revision 11, §§5.1, 7.2, 8.2–8.6).
    -- Identical DDL runs in db/client.ts migrateSchema() (the W2 pattern:
    -- T-C55 pins bootstrap-vs-migration equivalence). New COLUMNS on existing
    -- tables (space_meta W3 knobs, episodes.lineage_key, user_model.review_flag,
    -- inquiries.contradiction_id) are migrateSchema-only — never added here.
    CREATE TABLE IF NOT EXISTS consolidation_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      window_date TEXT NOT NULL,
      fence TEXT NOT NULL,
      started_at TEXT NOT NULL,
      completed_at TEXT,
      status TEXT NOT NULL DEFAULT 'running'
        CHECK (status IN ('running','completed','failed','aborted_budget')),
      lease_expires_at TEXT NOT NULL,
      items_processed INTEGER NOT NULL DEFAULT 0,
      llm_calls INTEGER NOT NULL DEFAULT 0,
      contradictions_resolved INTEGER NOT NULL DEFAULT 0,
      consolidations_written INTEGER NOT NULL DEFAULT 0,
      stated_integrity_hash TEXT,
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      UNIQUE (space_id, window_date)
    );
    CREATE INDEX IF NOT EXISTS idx_consolidation_runs_space
      ON consolidation_runs(space_id, started_at DESC);

    CREATE TABLE IF NOT EXISTS consolidation_episodes (
      space_id TEXT NOT NULL,
      episode_id INTEGER NOT NULL,
      outcome TEXT NOT NULL
        CHECK (outcome IN ('consolidated','strengthened','skipped_covered','skipped_low_importance','abstained',
                           'failed_terminal','failed_retryable')),
      resulting_entry_id INTEGER,
      evidence_group_set TEXT NOT NULL,
      evidence_fingerprint TEXT NOT NULL,
      last_run_id INTEGER NOT NULL,
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, episode_id)
    );

    CREATE TABLE IF NOT EXISTS contradictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      domain TEXT NOT NULL CHECK (domain IN ('nodes','user_model')),
      old_kind TEXT NOT NULL CHECK (old_kind IN ('node','user_model_entry')),
      old_id INTEGER NOT NULL,
      new_kind TEXT NOT NULL CHECK (new_kind IN ('node','user_model_entry','episode')),
      new_id INTEGER NOT NULL,
      category TEXT NOT NULL
        CHECK (category IN ('factual_update','false_belief','preference_change','state_transition','duplicate_claim')),
      reported_by TEXT NOT NULL CHECK (reported_by IN ('temporal_propose','knowledge_check','consolidation','sweep','user','reconciliation')),
      report_ref TEXT,
      reopens_id INTEGER,
      state TEXT NOT NULL DEFAULT 'pending'
        CHECK (state IN ('pending','claimed','resolved','unresolved','moot','stated_conflict')),
      attempts INTEGER NOT NULL DEFAULT 0,
      claimed_by_run INTEGER,
      claim_fence TEXT,
      lease_expires_at TEXT,
      resolution TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      resolved_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_contradictions_pair
      ON contradictions(space_id, domain, old_kind, old_id, new_kind, new_id)
      WHERE state IN ('pending','claimed');
    CREATE UNIQUE INDEX IF NOT EXISTS idx_contradictions_pair_ref
      ON contradictions(space_id, domain, old_kind, old_id, new_kind, new_id, report_ref);

    CREATE TABLE IF NOT EXISTS access_stats (
      entity_type TEXT NOT NULL CHECK (entity_type IN ('episode','user_model_entry','node')),
      entity_id INTEGER NOT NULL,
      last_accessed_at TEXT NOT NULL,
      access_count INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (entity_type, entity_id)
    );

    CREATE TABLE IF NOT EXISTS w3_recon_progress (
      space_id TEXT PRIMARY KEY,
      cursor_valid_at TEXT,
      cursor_id INTEGER,
      partial_valid_at TEXT,
      partial_id INTEGER,
      partial_stated_overlap REAL,
      partial_stated_id INTEGER,
      partial_stated_version INTEGER,
      last_pass_completed_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS w3_recon_semantic_queue (
      space_id TEXT NOT NULL,
      consolidated_id INTEGER NOT NULL,
      stated_id INTEGER NOT NULL,
      similarity REAL NOT NULL,
      queued_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, consolidated_id, stated_id)
    );

    -- Web push (Immersion Round 3, CL3): one row per browser PushSubscription.
    -- endpoint is globally UNIQUE (a subscription belongs to exactly one push
    -- service endpoint); re-subscribing upserts keys + owning space. Dead
    -- endpoints (send returns 404/410) are pruned by the send path. Identical
    -- DDL runs in db/client.ts migrateSchema() for existing volumes.
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL DEFAULT 'legacy',
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS push_subscriptions_space_idx ON push_subscriptions(space_id);

    -- Web push policy deferral (Immersion Round 3 follow-up, owner decision
    -- 2026-10-21): pushes the Phase-2 notification policy defers (quiet
    -- hours / daily cap) wait here and are drained by the router tick —
    -- deferred, never dropped. Lifecycle mirrors notification_outbox
    -- (pending -> sending -> sent/failed/dropped/ambiguous) on its own rows
    -- so the Telegram outbox and its accounting stay untouched. Identical
    -- DDL runs in db/client.ts migrateSchema() for existing volumes.
    CREATE TABLE IF NOT EXISTS push_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      push_key TEXT NOT NULL UNIQUE,
      space_id TEXT NOT NULL,
      tool TEXT NOT NULL,
      occurrence_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '/',
      status TEXT NOT NULL DEFAULT 'pending',
      is_urgent INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      deliver_after TEXT NOT NULL,
      cap_day TEXT,
      send_started_at TEXT,
      claimed_by TEXT,
      claimed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS push_outbox_pending_idx ON push_outbox(status, deliver_after);

    -- ADR-018: shared atomic delivery ledger — the sole cap-counting authority
    -- for proactive notifications across Telegram + web push. Identical DDL
    -- runs in db/client.ts migrateSchema() for existing volumes.
    CREATE TABLE IF NOT EXISTS notification_cap_claims (
      space_id TEXT NOT NULL,
      local_day TEXT NOT NULL CHECK (local_day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
      channel TEXT NOT NULL CHECK (channel IN ('telegram', 'push')),
      delivery_key TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('reserved', 'sent', 'ambiguous', 'released')),
      cap_exempt INTEGER NOT NULL DEFAULT 0 CHECK (cap_exempt IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, channel, delivery_key, local_day)
    );
    CREATE INDEX IF NOT EXISTS notification_cap_claims_count_idx
      ON notification_cap_claims(space_id, local_day, state, cap_exempt);

    -- H-2 (REG-191): per-chat delivery outcomes for the Telegram outbox —
    -- one row per (outbox row, chat), so a retry re-attempts only the chats
    -- still pending instead of re-delivering to chats that already accepted.
    -- Identical DDL runs in db/client.ts migrateSchema() for existing
    -- volumes. No new columns on notification_outbox; no drizzle entry
    -- (raw-SQL table, like notification_cap_claims).
    CREATE TABLE IF NOT EXISTS notification_outbox_deliveries (
      outbox_id INTEGER NOT NULL,
      chat_id INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'ambiguous', 'skipped')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      PRIMARY KEY (outbox_id, chat_id)
    );

    -- Worlds travel (Phase 2, P2-2): the travel journey ledger. Events are
    -- append-only — every state transition writes exactly one, in the same
    -- transaction as the transition. The current world is DERIVED from
    -- travel_journeys, never stored as a pointer. (The older journeys
    -- tables are life chapters — unrelated.) Identical DDL also runs in
    -- db/client.ts migrateSchema() for existing volumes.
    CREATE TABLE IF NOT EXISTS travel_journeys (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      client_key TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('warp','drift')),
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('arming','in_transit','returning','arrived','returned','cancelled')),
      fuel_charged REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      cancel_deadline TEXT NOT NULL,
      departed_at TEXT,
      arrived_at TEXT,
      ended_at TEXT,
      bonus_credited_at TEXT,
      bonus_amount REAL NOT NULL DEFAULT 0,
      bonus_reason TEXT,
      UNIQUE (space_id, client_key)
    );
    CREATE INDEX IF NOT EXISTS idx_travel_journeys_space_created
      ON travel_journeys(space_id, created_at);
    -- At most one ACTIVE journey per space, enforced by the database itself:
    -- the (space_id, client_key) uniqueness stops duplicate keys, this stops
    -- competing journeys under different keys.
    CREATE UNIQUE INDEX IF NOT EXISTS travel_journeys_one_active
      ON travel_journeys (space_id) WHERE state IN ('arming','in_transit','returning');
    CREATE TABLE IF NOT EXISTS travel_journey_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      journey_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('departure_armed','departed','cancelled','turned_back','arrived','returned')),
      detail TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_travel_events_journey
      ON travel_journey_events(journey_id);

    -- NPC autonomy (Wave 2): the autonomy loop's own tables. The log is
    -- append-only — every act and every non-act, with its cause in plain
    -- language, so anyone can ask "why did it do that?" and get an
    -- answer. Holdings live in a SEPARATE pool from any player relic
    -- pool (note §3): an NPC can never consume, hold, or lock away a
    -- copy a player could otherwise find. npc_state carries the kill
    -- switch (stopped), the tick throttle, the last welcomed arrival,
    -- and the last explore day — the NPC remembers nothing between
    -- visits beyond what this row needs to run the loop (note §3).
    -- Identical DDL also runs in db/client.ts migrateSchema() for
    -- existing volumes. kind carries no SQL CHECK: the allow-list is
    -- enforced in TypeScript (NpcRepo.appendLog validates against
    -- NPC_ACT_KINDS), and a CHECK would need a migration every time
    -- the roster claims a new kind.
    CREATE TABLE IF NOT EXISTS npc_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      act TEXT NOT NULL,
      cause TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_log_space_npc_created
      ON npc_log(space_id, npc_id, created_at);
    CREATE TABLE IF NOT EXISTS npc_state (
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      stopped INTEGER NOT NULL DEFAULT 0,
      last_tick_at TEXT,
      last_welcome_journey_id TEXT,
      last_explore_day TEXT,
      PRIMARY KEY (space_id, npc_id)
    );
    CREATE TABLE IF NOT EXISTS society_prefs (
      space_id TEXT PRIMARY KEY,
      reflect INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS story_finds (
      space_id TEXT NOT NULL,
      entry_id TEXT NOT NULL,
      found_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      source TEXT NOT NULL,
      last_recalled_at TEXT,
      recall_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, entry_id)
    );
    CREATE TABLE IF NOT EXISTS story_links (
      space_id TEXT NOT NULL,
      a TEXT NOT NULL,
      b TEXT NOT NULL,
      linked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, a, b)
    );
    CREATE TABLE IF NOT EXISTS story_notes (
      space_id TEXT NOT NULL,
      entry_id TEXT NOT NULL,
      note TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, entry_id)
    );
    CREATE TABLE IF NOT EXISTS story_roads (
      space_id TEXT NOT NULL,
      road_id TEXT NOT NULL,
      state TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, road_id)
    );
    CREATE TABLE IF NOT EXISTS lore_voices (
      role TEXT PRIMARY KEY,
      voice_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS story_prefs (
      space_id TEXT PRIMARY KEY,
      flavor_on INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS story_flavor_day (
      space_id TEXT NOT NULL,
      day_key TEXT NOT NULL,
      lean TEXT NOT NULL,
      computed_at TEXT NOT NULL,
      PRIMARY KEY (space_id, day_key)
    );
    CREATE TABLE IF NOT EXISTS npc_day_script (
      space_id TEXT NOT NULL,
      day_key TEXT NOT NULL,
      source TEXT NOT NULL,
      script TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      next_retry_at TEXT,
      PRIMARY KEY (space_id, day_key)
    );
    CREATE TABLE IF NOT EXISTS npc_relic_holdings (
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      relic_id TEXT NOT NULL,
      found_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      found_in_world TEXT NOT NULL,
      PRIMARY KEY (space_id, npc_id, relic_id)
    );
    CREATE TABLE IF NOT EXISTS npc_gate (
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      opened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, npc_id)
    );

    -- NPC-Player Layer (L1 — Presence): the captains' own tables.
    -- npc_player_state carries a captain's life: home/current world
    -- (fields, not hardcodes), the live session, its own fuel and
    -- credits ledgers, the kill switch, and last_advanced_at — the
    -- lazy fast-forward cursor (design §3). npc_player_memory is the
    -- captain's OWN memory stream (design §6) — its meetings and
    -- observations, never the player's brain. npc_player_barks
    -- stores spoken lines with their source (design §13: always
    -- 'template' until a separately-authorized source exists).
    -- All three are per-space rows and die with the brain
    -- (SPACE_SCOPED_TABLES). NOTE for the main-landing lane: these
    -- three tables are owed a backup-census amendment when this
    -- increment lands to main (see the L1 build record §0.1).
    CREATE TABLE IF NOT EXISTS npc_player_state (
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      home_world TEXT NOT NULL,
      home_anchor_kind TEXT NOT NULL DEFAULT 'berth',
      home_anchor_label TEXT NOT NULL DEFAULT '',
      current_world TEXT,
      session_key TEXT,
      session_world TEXT,
      session_started_at TEXT,
      session_ends_at TEXT,
      last_meeting_visit_key TEXT,
      last_greet_visit_key TEXT,
      fuel REAL NOT NULL DEFAULT 60,
      credits REAL NOT NULL DEFAULT 120,
      stopped INTEGER NOT NULL DEFAULT 0,
      last_advanced_at TEXT,
      leg_from TEXT,
      leg_to TEXT,
      leg_kind TEXT,
      leg_departed_step TEXT,
      leg_arrives_step TEXT,
      leg_steps INTEGER,
      leg_visit_key TEXT,
      PRIMARY KEY (space_id, npc_id)
    );
    CREATE TABLE IF NOT EXISTS npc_player_memory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      text TEXT NOT NULL,
      importance INTEGER NOT NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      origin_log_id INTEGER,
      source TEXT NOT NULL DEFAULT 'firsthand',
      experienced INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_player_memory_space_npc
      ON npc_player_memory(space_id, npc_id, id);
    CREATE TABLE IF NOT EXISTS npc_player_barks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      day_key TEXT NOT NULL,
      context TEXT NOT NULL,
      text TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'template',
      based_on TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_player_barks_space_npc_day
      ON npc_player_barks(space_id, npc_id, day_key);

    -- NPC-Player Layer P2 (Purpose & the Long Arc): the seeker's
    -- own stores — plans (immutable version chains), mismatches,
    -- her NPC stirring record (C13 — a SEPARATE record from the
    -- player's relic_stirrings, which captains never write), her
    -- simulated brain (C4 — no path to any real brain), her
    -- simulated commission board (C5), her knowledge store (C14),
    -- and her gate decision records (C9, beside the npc_gate
    -- permanence). Every table is captain-namespaced and
    -- space-scoped (SPACE_SCOPED_TABLES): brain erasure erases
    -- this layer with it. NOTE for the main-landing lane: these
    -- eleven tables are owed a G0 backup-census amendment when
    -- this increment lands to main (P2 build record, census flag).
    CREATE TABLE IF NOT EXISTS npc_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      goal_id TEXT NOT NULL,
      goal_text TEXT NOT NULL,
      version INTEGER NOT NULL,
      supersedes_id INTEGER,
      mismatch_id INTEGER,
      state TEXT NOT NULL DEFAULT 'active',
      created_log_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_plans_space_npc
      ON npc_plans(space_id, npc_id, goal_id, version);
    CREATE TABLE IF NOT EXISTS npc_plan_steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      step_index INTEGER NOT NULL,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      params TEXT NOT NULL DEFAULT '{}',
      expected TEXT NOT NULL,
      observed TEXT,
      observed_log_id INTEGER,
      state TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_plan_steps_plan
      ON npc_plan_steps(plan_id, step_index);
    CREATE TABLE IF NOT EXISTS npc_mismatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      plan_id INTEGER NOT NULL,
      step_id INTEGER NOT NULL,
      expected TEXT NOT NULL,
      observed TEXT NOT NULL,
      expected_log_id INTEGER,
      observed_log_id INTEGER,
      cause TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS npc_stirrings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      world TEXT NOT NULL,
      source_log_id INTEGER,
      state TEXT NOT NULL DEFAULT 'active',
      outcome TEXT,
      relic_id TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      resolved_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_npc_stirrings_space_npc
      ON npc_stirrings(space_id, npc_id, state);
    CREATE TABLE IF NOT EXISTS npc_sim_nodes (
      id TEXT NOT NULL,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      theme TEXT NOT NULL,
      title TEXT NOT NULL,
      points_to TEXT NOT NULL,
      age_days INTEGER NOT NULL DEFAULT 0,
      due INTEGER NOT NULL DEFAULT 0,
      reviews INTEGER NOT NULL DEFAULT 0,
      resurfaces INTEGER NOT NULL DEFAULT 0,
      tended INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, npc_id, id)
    );
    CREATE TABLE IF NOT EXISTS npc_sim_edges (
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      a TEXT NOT NULL,
      b TEXT NOT NULL,
      PRIMARY KEY (space_id, npc_id, a, b)
    );
    CREATE TABLE IF NOT EXISTS npc_sim_journey (
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      step_index INTEGER NOT NULL DEFAULT 0,
      progress INTEGER NOT NULL DEFAULT 0,
      steps TEXT NOT NULL DEFAULT '[]',
      PRIMARY KEY (space_id, npc_id)
    );
    CREATE TABLE IF NOT EXISTS npc_sim_inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      text TEXT NOT NULL,
      processed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS npc_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'offered',
      steps TEXT NOT NULL DEFAULT '[]',
      current_step INTEGER NOT NULL DEFAULT 0,
      payment INTEGER NOT NULL DEFAULT 0,
      created_log_id INTEGER,
      completed_log_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_commissions_space_npc
      ON npc_commissions(space_id, npc_id, state);
    CREATE TABLE IF NOT EXISTS npc_knowledge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      claim TEXT NOT NULL,
      provenance TEXT NOT NULL,
      confidence TEXT NOT NULL,
      origin_log_id INTEGER,
      superseded_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS npc_gate_decisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      npc_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      decision TEXT NOT NULL,
      holding_ids TEXT NOT NULL DEFAULT '[]',
      missing TEXT,
      log_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    -- Guided tours (Wave 2, N7): a saved Chronicle route with a voice.
    -- tours is the read model (the route + its stops, snapshotted at
    -- creation); tour_log is the §17 rail — append-only, one entry per
    -- structural change (created / renamed / deleted / restored), and
    -- undo is a compensating entry (restored), never a rewrite. The row
    -- and its log entry commit in ONE transaction, the travel pattern.
    -- tour_sessions is playback state: a position, not progress — no
    -- counts of done stops, no percentages, no score. A session ends
    -- free whenever the traveler steps off, or when the route runs out.
    -- Identical DDL also runs in db/client.ts migrateSchema() for
    -- existing volumes.
    CREATE TABLE IF NOT EXISTS tours (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      journey_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      stops TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_tours_space_created
      ON tours(space_id, created_at);
    CREATE TABLE IF NOT EXISTS tour_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tour_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_tour_log_tour_created
      ON tour_log(tour_id, created_at);
    CREATE TABLE IF NOT EXISTS tour_sessions (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      tour_id TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('playing','ended')),
      ended_reason TEXT CHECK (ended_reason IN ('left','last-stop')),
      current_stop_index INTEGER NOT NULL DEFAULT 0,
      pending_leg_journey_id TEXT,
      pending_leg_target INTEGER,
      leg_attempt INTEGER NOT NULL DEFAULT 0,
      skipped_note TEXT,
      started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      ended_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_tour_sessions_space_updated
      ON tour_sessions(space_id, updated_at);
    -- Fleet defense (Wave 2): the releases the user marked, the
    -- defenses flown against them, and the append-only log. The
    -- log is append-only — every offer, summoning, tick, win, and
    -- loss, with its cause in plain language. Identical DDL also
    -- runs in db/client.ts migrateSchema() for existing volumes.
    -- kind/size/status carry no SQL CHECK: the allow-lists are
    -- enforced in TypeScript (defense.ts validateOffer + the
    -- engine), and a CHECK would need a migration every time the
    -- vocabulary grows. node_id is a pointer only — this module
    -- never writes to the nodes table.
    CREATE TABLE IF NOT EXISTS fleet_defense_releases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      size TEXT NOT NULL,
      label TEXT NOT NULL,
      node_id INTEGER,
      status TEXT NOT NULL DEFAULT 'offered',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_fleet_defense_releases_space_status
      ON fleet_defense_releases(space_id, status, created_at);
    CREATE TABLE IF NOT EXISTS fleet_defense_defenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      release_id INTEGER NOT NULL,
      space_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      invaders_json TEXT NOT NULL,
      tick_count INTEGER NOT NULL DEFAULT 0,
      last_mode TEXT,
      last_line TEXT,
      outcome_line TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_fleet_defense_defenses_space_status
      ON fleet_defense_defenses(space_id, status, created_at);
    CREATE TABLE IF NOT EXISTS fleet_defense_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      defense_id INTEGER,
      release_id INTEGER,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_fleet_defense_log_space_created
      ON fleet_defense_log(space_id, created_at);

    -- Fleets on automated missions: the mission ledger, the log, and
    -- the fleet stop flag. The log is append-only — every dispatch,
    -- arrival, work step, return, failure, and recall, with its cause
    -- in plain language. A mission never writes to a brain: the only
    -- writes are these tables. Identical DDL also runs in
    -- db/client.ts migrateSchema() for existing volumes. kind/state
    -- carry no SQL CHECK: the allow-list is enforced in TypeScript
    -- (dispatchMission validates the kind, claimTransition guards
    -- the state), and a CHECK would need a migration every time a
    -- kind is added. Missions are free: fuel_cost is always 0 today
    -- (see futureFuelCost in shared/missions.ts for the pricing hook).
    CREATE TABLE IF NOT EXISTS mission_missions (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      client_key TEXT NOT NULL,
      kind TEXT NOT NULL,
      destination TEXT NOT NULL,
      origin TEXT NOT NULL DEFAULT 'home',
      fleet_size INTEGER NOT NULL,
      ships TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      fuel_cost REAL NOT NULL,
      state TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      departed_at TEXT,
      arrive_at TEXT,
      depart_back_at TEXT,
      complete_at TEXT,
      completed_at TEXT,
      outcome TEXT,
      report TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mission_missions_space_client_key
      ON mission_missions(space_id, client_key);
    CREATE INDEX IF NOT EXISTS idx_mission_missions_space_state
      ON mission_missions(space_id, state, created_at);
    CREATE TABLE IF NOT EXISTS mission_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mission_id TEXT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      act TEXT NOT NULL,
      cause TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_mission_log_space_created
      ON mission_log(space_id, created_at);
    CREATE TABLE IF NOT EXISTS mission_fleet_state (
      space_id TEXT PRIMARY KEY,
      stopped INTEGER NOT NULL DEFAULT 0
    );
    -- G0 backup lifecycle records (increment B1). One row per backup
    -- ATTEMPT; state is plain TEXT so later increments (B2+) extend the
    -- lifecycle (uploaded → verified_stored → promoted) without a
    -- migration. A row with state 'failed' is an attempt record, never
    -- a backup. DDL identical in db/client.ts migrateSchema.
    -- Increment B2 adds three bookkeeping columns (tier / pinned /
    -- promoted_at) for the off-volume lifecycle + retention; existing
    -- volumes gain them via the guarded ALTERs in migrateSchema.
    -- Increment B3 adds two more (trigger / offvolume_outcome) for the
    -- scheduler + status surface, via the same guarded ALTERs.
    CREATE TABLE IF NOT EXISTS backup_attempts (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      state TEXT NOT NULL DEFAULT 'created',
      failure_stage TEXT,
      failure_detail TEXT,
      snapshot_path TEXT,
      snapshot_sha256 TEXT,
      snapshot_bytes INTEGER,
      manifest_json TEXT,
      finished_at TEXT,
      tier TEXT NOT NULL DEFAULT 'daily',
      pinned INTEGER NOT NULL DEFAULT 0,
      promoted_at TEXT,
      trigger TEXT NOT NULL DEFAULT 'manual',
      offvolume_outcome TEXT
    );
    -- daily_quests reconciliation (G0 inventory v4, 2026-10-30):
    -- production carries this table (3 rows) from the streaks-and-quests
    -- era, but main's schema never created it, so a main-pinned backup
    -- inventory met it in production as an unrecognized table. The DDL
    -- below mirrors production's ACTUAL definition (extracted read-only
    -- from sqlite_master, 2026-10-30); the plan doc
    -- (plans/streaks-and-quests-spec.md) disagrees with production —
    -- FK parent (space_meta vs spaces), NOT NULL flags, index name —
    -- and production wins. DDL identical in db/client.ts migrateSchema.
    CREATE TABLE IF NOT EXISTS daily_quests (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
      quest_type TEXT NOT NULL,
      label TEXT NOT NULL,
      current_progress INTEGER NOT NULL DEFAULT 0,
      target_count INTEGER NOT NULL,
      fuel_reward REAL NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      reward_claimed INTEGER NOT NULL DEFAULT 0,
      created_date TEXT NOT NULL,
      target_ref TEXT                       -- the memory or scout trip the card is about, by id only
    );
    CREATE INDEX IF NOT EXISTS daily_quests_space_date_idx ON daily_quests(space_id, created_date);
    -- G1 "The Hold" economy (requirements v0.2.1, signed off 2026-10-29):
    -- the Credits ledger and goods state for the civilization program.
    -- Credits are a SEPARATE ledger beside Fuel (O-1): no table here
    -- references fuel, and no code path converts between the two. Every
    -- table is per-space (space_id in every key) and dies with the brain
    -- (all nine are listed in SPACE_SCOPED_TABLES, auth/spaces.ts).
    -- BACKUP CENSUS: the G0 backup census lives on main
    -- (packages/server/src/backup/inventory.ts), which this branch does
    -- not carry; at the main landing these nine tables must be added to
    -- that census as INCLUDED + MAY-BE-EMPTY with a version bump, exactly
    -- as the 12 relic_* tables were in the v6 amendment — a table missing
    -- from the census fails production backups loudly by design.
    -- Same DDL runs in db/client.ts migrateSchema().
    CREATE TABLE IF NOT EXISTS game_credits (
      space_id TEXT PRIMARY KEY,
      balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS game_cargo (
      space_id TEXT NOT NULL,
      good_id TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0),
      PRIMARY KEY (space_id, good_id)
    );
    CREATE TABLE IF NOT EXISTS game_storage (
      space_id TEXT NOT NULL,
      good_id TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0),
      PRIMARY KEY (space_id, good_id)
    );
    -- Append-only transaction ledger (architecture I-9): game data only,
    -- never memory content; corrections are compensating entries, never
    -- edits or deletes. qty_delta is the signed goods movement in the
    -- named location pair's terms (see game/economy.ts per-kind notes);
    -- credits_delta is the signed Credits movement; balance_after is the
    -- Credits balance the transaction committed.
    CREATE TABLE IF NOT EXISTS game_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      good_id TEXT,
      qty_delta INTEGER NOT NULL DEFAULT 0,
      credits_delta INTEGER NOT NULL DEFAULT 0,
      balance_after INTEGER NOT NULL,
      buyer_id TEXT,
      unit_price INTEGER,
      recipe_id TEXT,
      node_id TEXT,
      idempotency_key TEXT,
      actor_kind TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_game_ledger_space_created ON game_ledger (space_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_game_ledger_space_kind ON game_ledger (space_id, kind, created_at);
    -- Idempotency result records (architecture I-3): the committed result
    -- stored under (space, action, key) inside the same transaction that
    -- committed the action; a retry returns THIS, never a re-run.
    CREATE TABLE IF NOT EXISTS game_action_results (
      space_id TEXT NOT NULL,
      action TEXT NOT NULL,
      idempotency_key TEXT NOT NULL,
      args_hash TEXT NOT NULL,
      result_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, action, idempotency_key)
    );
    -- Resource nodes (§7): per-space world supply. period_start_ms is the
    -- demand/supply period the node's current remaining belongs to;
    -- renewable kinds refill to capacity when a new period opens, wreck
    -- rows are replaced by a fresh set (rotation touches ONLY uncollected
    -- supply — holdings in cargo/storage are never touched, I-10).
    CREATE TABLE IF NOT EXISTS game_resource_nodes (
      space_id TEXT NOT NULL,
      node_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('belt','signal','wreck')),
      good_id TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK (capacity >= 0),
      remaining INTEGER NOT NULL CHECK (remaining >= 0),
      period_start_ms INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (space_id, node_id)
    );
    -- Demand/supply periods (§5/R2): when a period opens, its start/end
    -- instants are computed from the space's timezone THEN in effect and
    -- STORED here. A later timezone change never reopens, extends, or
    -- shortens the active period; it applies from the next period onward.
    CREATE TABLE IF NOT EXISTS game_periods (
      space_id TEXT NOT NULL,
      period_start_ms INTEGER NOT NULL,
      period_end_ms INTEGER NOT NULL,
      local_date TEXT NOT NULL,
      timezone TEXT NOT NULL,
      PRIMARY KEY (space_id, period_start_ms)
    );
    -- Premium demand consumption (§5/R2): per (space, period, buyer,
    -- good) — the exact tracking tuple the requirements name.
    CREATE TABLE IF NOT EXISTS game_demand (
      space_id TEXT NOT NULL,
      period_start_ms INTEGER NOT NULL,
      buyer_id TEXT NOT NULL,
      good_id TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
      PRIMARY KEY (space_id, period_start_ms, buyer_id, good_id)
    );
    -- Dock state: station services (sell, refine, cargo↔storage) require
    -- the ship docked at the Great Station (§3/§4/§5, G1-AC-07).
    CREATE TABLE IF NOT EXISTS game_dock_state (
      space_id TEXT PRIMARY KEY,
      docked INTEGER NOT NULL DEFAULT 0 CHECK (docked IN (0,1)),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    -- P3 (Economy & the Waking Market): the NPC-side economy instance —
    -- five tables keyed (space, captain) or (space) alone, written ONLY
    -- by the captains' NPC economy service inside the advance
    -- transaction. The player's nine game tables are untouched by it:
    -- two disjoint instances sharing G1's constants and postedPrice().
    CREATE TABLE IF NOT EXISTS npc_game_cargo (
      space_id TEXT NOT NULL,
      npc_id TEXT NOT NULL,
      good_id TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0),
      PRIMARY KEY (space_id, npc_id, good_id)
    );
    CREATE TABLE IF NOT EXISTS npc_game_nodes (
      space_id TEXT NOT NULL,
      node_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      good_id TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK (capacity >= 0),
      remaining INTEGER NOT NULL CHECK (remaining >= 0),
      period_start_ms INTEGER NOT NULL,
      PRIMARY KEY (space_id, node_id)
    );
    CREATE TABLE IF NOT EXISTS npc_game_periods (
      space_id TEXT NOT NULL,
      period_start_ms INTEGER NOT NULL,
      period_end_ms INTEGER NOT NULL,
      PRIMARY KEY (space_id, period_start_ms)
    );
    CREATE TABLE IF NOT EXISTS npc_game_demand (
      space_id TEXT NOT NULL,
      period_start_ms INTEGER NOT NULL,
      buyer_id TEXT NOT NULL,
      good_id TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
      rush_allowance INTEGER NOT NULL DEFAULT 0 CHECK (rush_allowance >= 0),
      PRIMARY KEY (space_id, period_start_ms, buyer_id, good_id)
    );
    CREATE TABLE IF NOT EXISTS npc_game_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id TEXT NOT NULL,
      npc_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      good_id TEXT,
      qty_delta INTEGER NOT NULL DEFAULT 0,
      credits_delta INTEGER NOT NULL DEFAULT 0,
      balance_after INTEGER NOT NULL,
      buyer_id TEXT,
      unit_price INTEGER,
      recipe_id TEXT,
      node_id TEXT,
      step_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_npc_game_ledger_space_npc
      ON npc_game_ledger(space_id, npc_id, id);
    -- P3: captain<->captain trait affinity (R7) — one row per canonical
    -- pair, value capped in service, cooling toward zero per local day.
    CREATE TABLE IF NOT EXISTS npc_affinity (
      space_id TEXT NOT NULL,
      captain_a TEXT NOT NULL,
      captain_b TEXT NOT NULL,
      value REAL NOT NULL DEFAULT 0,
      last_encounter_day TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (space_id, captain_a, captain_b),
      CHECK (captain_a < captain_b)
    );
    -- P3: Director-lite state (R14) — one row per space: the owner
    -- switch (default ON), the last incident, the per-day count, and
    -- the live lane closure (R10), if any.
    CREATE TABLE IF NOT EXISTS npc_director_state (
      space_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
      last_incident_at_ms INTEGER,
      incidents_day TEXT,
      incidents_today INTEGER NOT NULL DEFAULT 0,
      closed_from TEXT,
      closed_to TEXT,
      closed_day TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
`;
