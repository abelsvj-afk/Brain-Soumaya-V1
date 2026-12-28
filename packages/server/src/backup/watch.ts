/**
 * Says so when backups stop. Reads only the local attempt record, so it
 * works while the off-volume store is the thing that's broken.
 */
import type { DbHandle } from "../db/client.js";
import { GOOD_ATTEMPT_SQL } from "./service.js";
import { localDay, DEFAULT_PREFS, type NotifyMeta } from "../agent/notify/policy.js";

/** One day, plus room for the 25-hour autumn day and an hourly retry. */
export const ALERT_AFTER_MS = 26 * 60 * 60_000;

/** The warning to send, or null when backups are current (or never attempted). */
export function backupAlert(handle: DbHandle, now: Date = new Date()): string | null {
  const row = handle.sqlite
    .prepare(
      `SELECT MIN(created_at) AS first, MAX(CASE WHEN ${GOOD_ATTEMPT_SQL} THEN created_at END) AS good FROM backup_attempts`,
    )
    .get() as { first: string | null; good: string | null };
  const since = row.good ?? row.first;
  if (since === null) return null;
  const age = now.getTime() - Date.parse(since);
  if (age <= ALERT_AFTER_MS) return null;
  return (
    `⚠️ Backups have not succeeded for ${Math.floor(age / 3_600_000)} hours. ` +
    `Open Settings → Backups and tap "Back up now".`
  );
}

/** Send the warning to each owner brain, at most once a day each. */
export async function notifyIfBackupsStopped(
  handle: DbHandle,
  ownerIds: string[],
  notify: (spaceId: string, text: string, meta: NotifyMeta) => Promise<void>,
  now: Date = new Date(),
): Promise<void> {
  const text = backupAlert(handle, now);
  if (!text) return;
  console.error(`[backup] ${text}`);
  const occurrenceId = `backup-stale:${localDay(now, DEFAULT_PREFS.timezone)}`;
  for (const id of ownerIds) {
    try {
      await notify(id, text, { tool: "backup_watch", occurrenceId });
    } catch (err) {
      console.warn("[backup] could not deliver the stale-backup notice:", err instanceof Error ? err.message : err);
    }
  }
}
