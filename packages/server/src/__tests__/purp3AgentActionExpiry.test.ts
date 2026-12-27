import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import type { AppContext } from "../context.js";
import type { ToolContext } from "../agent/tools/types.js";
import { taskCreatorTool } from "../agent/tools/taskCreator.js";
import { expireActionItems } from "../maintenance/actionExpiry.js";

/**
 * PURP-3 regression: agent-created action items must never silently
 * expire and be hard-deleted.
 *
 * Pre-fix behaviour (fails this suite):
 * - taskCreator stamped every agent task with expiresAt = now + 3 days,
 *   a deadline the user never chose;
 * - the heartbeat sweep then hard-deleted every due action item,
 *   agent-created ones included.
 *
 * The fix: (a) taskCreator sets no expiresAt; (b) the sweep excludes
 * agent-created rows — identifiable by nodes.origin = 'agent', which
 * taskCreator stamps on every task (user captures leave origin NULL) —
 * so pre-fix agent rows that still carry an expiry survive too.
 * User-captured items (origin NULL) keep their existing sweep behaviour
 * here on purpose: their expiry is PURP-4, a Part B ruling, untouched.
 */

let handle: DbHandle;
let ctx: AppContext;
let tc: ToolContext;
const SPACE = "purp3-space";
const NOW = Date.now();

beforeEach(() => {
  handle = createDb(":memory:");
  ctx = {
    handle,
    embeddings: new HashEmbeddingProvider(EMBED_DIM),
    llm: new HeuristicProvider(),
    usage: undefined as never,
  };
  tc = { ctx, spaceId: SPACE, now: NOW, notify: async () => {} };
});
afterEach(() => handle.sqlite.close());

function seedMemory(label: string): number {
  const r = handle.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content) VALUES (?, ?, 'memory', ?)`)
    .run(SPACE, label, `content of ${label}`);
  return Number(r.lastInsertRowid);
}

interface ActionRow { id: number; expires_at: string | null; origin: string | null }
const actionRows = (): ActionRow[] =>
  handle.sqlite
    .prepare(`SELECT id, expires_at, origin FROM nodes WHERE space_id = ? AND kind = 'action'`)
    .all(SPACE) as ActionRow[];

describe("PURP-3 — agent-created action items never expire away", () => {
  it("an agent-created task carries no expiresAt and is stamped origin='agent'", async () => {
    const nodeId = seedMemory("dentist");
    const res = await taskCreatorTool.run(tc, { nodeId, label: "call dentist" });
    expect(res.ok).toBe(true);
    const rows = actionRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.expires_at).toBeNull();
    expect(rows[0]!.origin).toBe("agent");
  });

  it("a pre-fix agent task still carrying a past expiry survives the sweep; a user-captured due item is still swept (PURP-4 untouched)", async () => {
    const nodeId = seedMemory("dentist");
    const res = await taskCreatorTool.run(tc, { nodeId, label: "call dentist" });
    expect(res.ok).toBe(true);
    const agentAction = actionRows()[0]!;
    // Simulate the pre-fix row: agent origin + an expiry already past.
    const past = new Date(NOW - 60_000).toISOString();
    handle.sqlite.prepare(`UPDATE nodes SET expires_at = ? WHERE id = ?`).run(past, agentAction.id);
    // A user-captured action (no origin stamp) with the same past expiry.
    handle.sqlite
      .prepare(
        `INSERT INTO nodes (space_id, label, type, content, kind, expires_at) VALUES (?, 'user capture', 'daily', 'user capture', 'action', ?)`,
      )
      .run(SPACE, past);

    expireActionItems(handle);

    const remaining = actionRows();
    expect(remaining.map((r) => r.id)).toEqual([agentAction.id]);
  });
});
