import { describe, it, expect } from "vitest";
import { createDb } from "../db/client.js";
import { BACKUP_INVENTORY_VERSION, INCLUDED_TABLES, TABLE_ADDED_IN } from "../backup/inventory.js";
import { countIncludedTables } from "../backup/manifest.js";

/**
 * Backups already made must stay restorable. A table added later isn't in them, so it needs a TABLE_ADDED_IN entry with a
 * new inventory version. BASELINE is every backed-up table at version 11, as of d25a7c6e. Never add to it.
 */
const BASELINE = new Set(`
access_stats
agent_logs
attachments
backup_attempts
candidate_links
codex_claims
codex_discoveries
consolidation_episodes
consolidation_runs
contradictions
corrections
daily_contact
daily_earn_counts
daily_logs
daily_quests
dismissed_names
edges
enrichment_quota
episode_enrichments
episodes
episodes_fts
fin_account
fin_allocation
fin_asset
fin_asset_snapshot
fin_bill
fin_bill_occurrence
fin_bucket
fin_category_override
fin_expense
fin_goal
fin_goal_link
fin_income
fin_paystub
fin_source
fleet_defense_defenses
fleet_defense_log
fleet_defense_releases
forget_requests
forget_unresolved_flags
game_action_results
game_cargo
game_credits
game_demand
game_dock_state
game_ledger
game_periods
game_resource_nodes
game_storage
garden_tends
inbox_notifications
inquiries
insights
instruction_profiles
intelligence_clarifications
interaction_preferences
journey_link
journey_mission_completions
journeys
knowledge_chunks
knowledge_docs
lenses
link_rejections
lore
lore_voices
mission_fleet_state
mission_log
mission_missions
node_sources
nodes
nodes_fts
notification_cap_claims
notification_outbox
notification_outbox_deliveries
npc_affinity
npc_commissions
npc_day_script
npc_director_state
npc_game_cargo
npc_game_demand
npc_game_ledger
npc_game_nodes
npc_game_periods
npc_gate
npc_gate_decisions
npc_knowledge
npc_log
npc_mismatches
npc_plan_steps
npc_plans
npc_player_barks
npc_player_memory
npc_player_state
npc_relic_holdings
npc_sim_edges
npc_sim_inbox
npc_sim_journey
npc_sim_nodes
npc_state
npc_stirrings
push_outbox
push_subscriptions
relic_claim_attempts
relic_codex_layers
relic_copies
relic_copy_events
relic_exchange_attempts
relic_first_discoveries
relic_gate_opened
relic_holdings
relic_position_samples
relic_returns
relic_seed_effects
relic_stirrings
review_grade_attempts
settings
society_prefs
source_chunks
source_corrections
sources
sources_fts
space_meta
spaces
story_finds
story_flavor_day
story_links
story_notes
story_prefs
story_roads
streak_days
telegram_links
telegram_note_drafts
timeline_chapters
tool_approvals
tour_log
tour_sessions
tours
travel_journey_events
travel_journeys
undertakings
user_model
user_persona
vec_docs
vec_episodes
vec_journeys
vec_nodes
vec_profiles
vec_source_chunks
visitor_stats
w3_recon_progress
w3_recon_semantic_queue
working_memory
world_change_log
world_landmarks
world_paths
world_proposals
`.trim().split("\n"));

/** Entries that already shipped together at version 12. Every later table takes a version of its own. */
const SHIPPED_AT_12 = ["space_progress", "telegram_link_attempts"];

describe("backups made before a table existed", () => {
  it("still pass the restore's table count", () => {
    const { sqlite } = createDb(":memory:");
    sqlite.pragma("foreign_keys = OFF");
    for (const t of INCLUDED_TABLES) if (!BASELINE.has(t)) sqlite.exec(`DROP TABLE IF EXISTS "${t}"`);
    // If this names a table as missing: raise BACKUP_INVENTORY_VERSION and add the table to TABLE_ADDED_IN.
    expect(() => countIncludedTables(sqlite, 11)).not.toThrow();
  });

  it("give every later table its own version, and raise the inventory version to match", () => {
    const later = Object.entries(TABLE_ADDED_IN).filter(([t]) => !SHIPPED_AT_12.includes(t)).map(([, v]) => v);
    for (const v of later) expect(v).toBeGreaterThan(12);
    expect(new Set(later).size).toBe(later.length);
    expect(BACKUP_INVENTORY_VERSION).toBe(Math.max(...Object.values(TABLE_ADDED_IN)));
  });
});
