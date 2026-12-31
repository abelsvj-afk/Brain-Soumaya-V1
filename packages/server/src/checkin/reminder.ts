/**
 * The evening check-in reminder (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3.1). OFF by default: the one daily
 * push is shared with reminders. When on, one push at 20:00 local on a day with no check-in yet, through the push outbox,
 * so quiet hours and the shared daily cap apply and it is never sent twice in a day (the outbox dedups per local day).
 */
import { CHECKIN_REMINDER_HOUR } from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { localTime, spaceTimezone } from "../agent/notify/policy.js";
import { dispatchPush, type PushDeliveryOptions } from "../push/outbox.js";
import { checkinToday } from "./checkin.js";

export function getCheckinReminder(h: DbHandle, spaceId: string): boolean {
  const row = h.sqlite.prepare(`SELECT checkin_reminder AS on_ FROM space_meta WHERE space_id = ?`).get(spaceId) as
    | { on_: number }
    | undefined;
  return row?.on_ === 1;
}

export function setCheckinReminder(h: DbHandle, spaceId: string, on: boolean): void {
  h.sqlite.prepare(`INSERT OR IGNORE INTO space_meta (space_id) VALUES (?)`).run(spaceId);
  h.sqlite.prepare(`UPDATE space_meta SET checkin_reminder = ? WHERE space_id = ?`).run(on ? 1 : 0, spaceId);
}

/** Due now: reminder on, 20:00 or later locally, and no check-in kept today. */
export function reminderDue(h: DbHandle, spaceId: string, nowMs: number): boolean {
  if (!getCheckinReminder(h, spaceId)) return false;
  const hour = Number(localTime(new Date(nowMs), spaceTimezone(h.sqlite, spaceId)).slice(0, 2));
  return hour >= CHECKIN_REMINDER_HOUR && checkinToday(h, spaceId, nowMs).mood === null;
}

/** Run from the minute tick. Returns how many brains were asked (sent or stored for later). */
export async function sendCheckinReminders(h: DbHandle, nowMs = Date.now(), opts: PushDeliveryOptions = {}): Promise<number> {
  const spaces = h.sqlite.prepare(`SELECT space_id AS id FROM space_meta WHERE checkin_reminder = 1`).all() as { id: string }[];
  let asked = 0;
  for (const { id } of spaces) {
    try {
      if (!reminderDue(h, id, nowMs)) continue;
      const r = await dispatchPush(
        h,
        id,
        { title: "How did today feel?", body: "One tap in the Observatory, and a line if you like.", url: "/" },
        { tool: "checkin_reminder" },
        { ...opts, now: new Date(nowMs) },
      );
      if (r.sent > 0 || r.deferred) asked += 1;
    } catch (err) {
      console.error("[checkin] reminder failed", err);
    }
  }
  return asked;
}
