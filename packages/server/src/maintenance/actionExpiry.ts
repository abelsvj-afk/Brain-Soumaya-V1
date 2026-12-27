import type { DbHandle } from "../db/client.js";
import { NodesRepo } from "../repositories/nodes.repo.js";

/**
 * The heartbeat's action-item expiry sweep (moved out of index.ts so it
 * is testable; index.ts owns only the timers).
 *
 * PURP-3 scope line: this sweep hard-deletes due action items, which is
 * the PURP-4 behaviour for USER-captured items (their expiry is chosen
 * and disclosed at capture; whether it should delete at all is a Part B
 * ruling — untouched here). AGENT-created items are different: their old
 * 3-day expiry was never chosen or seen by the user, so they must never
 * be swept. They are identifiable in the data model by the nodes.origin
 * column — taskCreator stamps origin = 'agent' on every task it creates
 * (user captures leave origin NULL) — so the due query excludes them,
 * including pre-fix rows that still carry an expires_at.
 */
export function expireActionItems(handle: DbHandle): void {
  // Sweep every brain: find due action items across all spaces, then expire each
  // within its own space (so the log + deletion stay correctly scoped).
  const due = handle.sqlite
    .prepare(
      `SELECT id, label, space_id AS spaceId FROM nodes
       WHERE kind = 'action' AND deleted_at IS NULL AND expires_at <= ?
         AND (origin IS NULL OR origin != 'agent')`,
    )
    .all(new Date().toISOString()) as { id: number; label: string; spaceId: string }[];
  if (due.length === 0) return;

  const bySpace = new Map<string, { id: number; label: string }[]>();
  for (const d of due) {
    if (!bySpace.has(d.spaceId)) bySpace.set(d.spaceId, []);
    bySpace.get(d.spaceId)!.push({ id: d.id, label: d.label });
  }

  for (const [spaceId, items] of bySpace) {
    const summary = items.map((d) => d.label).join("; ");
    try {
      handle.sqlite
        .prepare(
          `INSERT INTO agent_logs (space_id, action, description, targets) VALUES (?, ?, ?, ?)`,
        )
        .run(
          spaceId,
          "action_expired",
          `Action items timed out: ${summary}`,
          JSON.stringify(items.map((d) => d.id)),
        );
    } catch {
      /* logging is best-effort */
    }
    const repo = new NodesRepo(handle, spaceId);
    for (const d of items) repo.delete(d.id);
  }
  console.log(`[soumaya] expired ${due.length} action item(s) across ${bySpace.size} brain(s)`);
}
