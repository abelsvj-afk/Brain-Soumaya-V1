/**
 * Time capsules (docs/specs/time-capsules-2026-12-31.md): what you set down in the Quiet, kept unread by the Archivist until
 * its day. The one rule that keeps it private (§2): a letter's words live only in `time_capsules`, never in `nodes`, so not
 * one of the many readers of memories (graph, search, vectors, chat, recall, her scout, the recap…) can see it. It becomes a
 * memory through the normal capture only once it has been read. A sent-forward memory stays where it is; only its return is
 * scheduled.
 */
import {
  CAPSULE_MAX_KEPT,
  CAPSULE_MAX_PER_DAY,
  CAPSULE_OPENS_HOUR,
  CAPSULE_TAG,
  EARN_TRACE_LINE,
  capsuleAddDays,
  capsuleAddYears,
  capsuleDayProblem,
  capsuleDayWords,
  type CapsuleListed,
  type CapsuleRead,
  type CapsuleRefusal,
  type CapsuleSealBody,
  type CapsuleSealed,
  type CapsuleWaiting,
  type CapsuleWhen,
  type TraceLineKept,
} from "@brain/shared";
import { localDay, localTime, spaceTimezone } from "../agent/notify/policy.js";
import { tendGardenPlot } from "../analysis/garden.js";
import { captureMemory } from "../api/routes/ingest.js";
import type { AppContext } from "../context.js";
import type { DbHandle } from "../db/client.js";
import { EconomyRepo } from "../economy.js";
import { dispatchPush, type PushDeliveryOptions } from "../push/outbox.js";
import { NotificationsRepo } from "../repositories/notifications.repo.js";
import { STREAK_DAY_BONUS, StreakRepo } from "../streak.js";

interface Row {
  id: number;
  kind: "letter" | "forward";
  body: string | null;
  node_id: number | null;
  journey_id: number | null;
  sealed_at: string;
  sealed_day: string;
  opens_day: string | null;
  state: "sealed" | "waiting" | "read";
  opened_at: string | null;
  memory_id: number | null;
  line_id: number | null;
  told: number;
}

/** The brain's own day, in its time zone (the register's CONT-4: never the device's). */
export const capsuleToday = (h: DbHandle, spaceId: string, nowMs = Date.now()) => today(h, spaceId, nowMs);
const today = (h: DbHandle, spaceId: string, nowMs: number) => localDay(new Date(nowMs), spaceTimezone(h.sqlite, spaceId));

const liveNode = (h: DbHandle, spaceId: string, id: number) =>
  !!h.sqlite.prepare(`SELECT 1 FROM nodes WHERE id = ? AND space_id = ? AND deleted_at IS NULL`).get(id, spaceId);

/** The journey as the capsule sees it: missing, done, or still under way. */
function journeyState(h: DbHandle, spaceId: string, id: number): { title: string; done: boolean } | null {
  const j = h.sqlite.prepare(`SELECT title, status FROM journeys WHERE id = ? AND space_id = ?`).get(id, spaceId) as
    | { title: string; status: string }
    | undefined;
  return j ? { title: j.title, done: j.status === "done" } : null;
}

/** Null when `when` is allowed from `day`; otherwise the refusal. `earliest` is how soon a date may be (7 days to seal, 1 to move). */
function whenProblem(h: DbHandle, spaceId: string, when: CapsuleWhen, day: string, earliest: number): CapsuleRefusal | null {
  if ("journeyId" in when) {
    const j = journeyState(h, spaceId, when.journeyId);
    return !j || j.done ? "no-such-journey" : null;
  }
  if (earliest === 1) {
    if (when.day < capsuleAddDays(day, 1)) return "too-soon";
    if (when.day > capsuleAddYears(day, 10)) return "too-far";
    return null;
  }
  return capsuleDayProblem(when.day, day);
}

/** Set something down. A letter keeps the streak alive, as writing does; sealing pays nothing else (§3). */
export function sealCapsule(h: DbHandle, spaceId: string, body: CapsuleSealBody, nowMs = Date.now()): CapsuleSealed | { ok: false; refusal: CapsuleRefusal } {
  const day = today(h, spaceId, nowMs);
  const kind = body.nodeId !== undefined ? "forward" : "letter";
  const refuse = (refusal: CapsuleRefusal) => ({ ok: false as const, refusal });
  const problem = whenProblem(h, spaceId, body.when, day, 7);
  if (problem) return refuse(problem);
  return h.sqlite
    .transaction(() => {
      const kept = h.sqlite.prepare(`SELECT COUNT(*) FROM time_capsules WHERE space_id = ? AND state = 'sealed'`).pluck().get(spaceId) as number;
      if (kept >= CAPSULE_MAX_KEPT) return refuse("too-many");
      const todays = h.sqlite.prepare(`SELECT COUNT(*) FROM time_capsules WHERE space_id = ? AND sealed_day = ?`).pluck().get(spaceId, day) as number;
      if (todays >= CAPSULE_MAX_PER_DAY) return refuse("too-many-today");
      if (kind === "forward") {
        if (!liveNode(h, spaceId, body.nodeId!)) return refuse("no-such-memory");
        const held = h.sqlite
          .prepare(`SELECT 1 FROM time_capsules WHERE space_id = ? AND node_id = ? AND state IN ('sealed', 'waiting')`)
          .get(spaceId, body.nodeId);
        if (held) return refuse("already-forward");
      }
      const opensDay = "day" in body.when ? body.when.day : null;
      const journeyId = "journeyId" in body.when ? body.when.journeyId : null;
      const id = Number(
        h.sqlite
          .prepare(
            `INSERT INTO time_capsules (space_id, kind, body, node_id, journey_id, sealed_at, sealed_day, opens_day)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(spaceId, kind, kind === "letter" ? body.text!.trim() : null, body.nodeId ?? null, journeyId, new Date(nowMs).toISOString(), day, opensDay)
          .lastInsertRowid,
      );
      let advanced = false;
      if (kind === "letter") {
        advanced = new StreakRepo(h, spaceId).touch().advanced;
        if (advanced) new EconomyRepo(h, spaceId).add(STREAK_DAY_BONUS);
      }
      return { ok: true as const, id, opensDay, fuelEarned: advanced ? STREAK_DAY_BONUS : 0, streakAdvanced: advanced };
    })
    .immediate();
}

/** The Book's "Set down" page: dates only, never a word (§1, §9.1). */
export function listCapsules(h: DbHandle, spaceId: string, nowMs = Date.now()): CapsuleListed[] {
  releaseDue(h, spaceId, nowMs);
  const rows = h.sqlite
    .prepare(`SELECT * FROM time_capsules WHERE space_id = ? AND state IN ('sealed', 'waiting') ORDER BY COALESCE(opens_day, '9999'), id`)
    .all(spaceId) as Row[];
  return rows.map((r) => {
    const j = r.journey_id !== null ? journeyState(h, spaceId, r.journey_id) : null;
    return {
      id: r.id,
      kind: r.kind,
      state: r.state as "sealed" | "waiting",
      sealedDay: r.sealed_day,
      opensDay: r.opens_day,
      journey: r.journey_id !== null && j ? { id: r.journey_id, title: j.title } : null,
    };
  });
}

const find = (h: DbHandle, spaceId: string, id: number) =>
  h.sqlite.prepare(`SELECT * FROM time_capsules WHERE space_id = ? AND id = ?`).get(spaceId, id) as Row | undefined;

/** Move its day (or tie it to a Journey). Only while sealed; never sooner than tomorrow. */
export function moveCapsule(h: DbHandle, spaceId: string, id: number, when: CapsuleWhen, nowMs = Date.now()): true | CapsuleRefusal | null {
  const row = find(h, spaceId, id);
  if (!row || row.state !== "sealed") return null;
  const problem = whenProblem(h, spaceId, when, today(h, spaceId, nowMs), 1);
  if (problem) return problem;
  h.sqlite
    .prepare(`UPDATE time_capsules SET opens_day = ?, journey_id = ? WHERE id = ? AND space_id = ? AND state = 'sealed'`)
    .run("day" in when ? when.day : null, "journeyId" in when ? when.journeyId : null, id, spaceId);
  return true;
}

/** "Ask for it back": it comes back now, without its push. */
export function openCapsuleNow(h: DbHandle, spaceId: string, id: number, nowMs = Date.now()): boolean {
  return (
    h.sqlite
      .prepare(`UPDATE time_capsules SET state = 'waiting', opened_at = ?, told = 1 WHERE id = ? AND space_id = ? AND state = 'sealed'`)
      .run(new Date(nowMs).toISOString(), id, spaceId).changes === 1
  );
}

/** "Take it back unread": the row (and a letter's words) are deleted for good. A memory sent forward is untouched. */
export function throwCapsuleAway(h: DbHandle, spaceId: string, id: number): boolean {
  return h.sqlite.prepare(`DELETE FROM time_capsules WHERE id = ? AND space_id = ? AND state IN ('sealed', 'waiting')`).run(id, spaceId).changes === 1;
}

/** Is `row`'s day here (from 06:00 local), or its Journey done or gone? */
function isDue(h: DbHandle, spaceId: string, row: Row, day: string, hour: number): boolean {
  if (row.journey_id !== null) {
    const j = journeyState(h, spaceId, row.journey_id);
    return !j || j.done; // a deleted Journey must not lose the letter (§9.2): it comes back that day
  }
  if (!row.opens_day) return false;
  return day > row.opens_day || (day === row.opens_day && hour >= CAPSULE_OPENS_HOUR);
}

/** Turn every due sealed capsule into a waiting one. Returns those that just came back. Safe to call on every read. */
export function releaseDue(h: DbHandle, spaceId: string, nowMs = Date.now()): number[] {
  const tz = spaceTimezone(h.sqlite, spaceId);
  const now = new Date(nowMs);
  const day = localDay(now, tz);
  const hour = Number(localTime(now, tz).slice(0, 2));
  const rows = h.sqlite.prepare(`SELECT * FROM time_capsules WHERE space_id = ? AND state = 'sealed'`).all(spaceId) as Row[];
  const out: number[] = [];
  const set = h.sqlite.prepare(`UPDATE time_capsules SET state = 'waiting', opened_at = ? WHERE id = ? AND state = 'sealed'`);
  for (const r of rows) {
    // A memory sent forward that has since been deleted has nothing to bring back.
    if (r.kind === "forward" && (r.node_id === null || !liveNode(h, spaceId, r.node_id))) {
      h.sqlite.prepare(`DELETE FROM time_capsules WHERE id = ?`).run(r.id);
      continue;
    }
    if (isDue(h, spaceId, r, day, hour) && set.run(now.toISOString(), r.id).changes === 1) out.push(r.id);
  }
  return out;
}

/** What has come back and waits to be read, for the reading sheet and the Observatory. */
export function capsulesWaiting(h: DbHandle, spaceId: string, nowMs = Date.now()): CapsuleWaiting[] {
  releaseDue(h, spaceId, nowMs);
  const rows = h.sqlite.prepare(`SELECT * FROM time_capsules WHERE space_id = ? AND state = 'waiting' ORDER BY opened_at, id`).all(spaceId) as Row[];
  const out: CapsuleWaiting[] = [];
  for (const r of rows) {
    if (r.kind === "letter") {
      out.push({
        id: r.id,
        kind: "letter",
        sealedDay: r.sealed_day,
        label: `What you set down on ${capsuleDayWords(r.sealed_day)}`,
        content: r.body ?? "",
        createdAt: r.sealed_at,
        nodeId: null,
      });
      continue;
    }
    const n = h.sqlite
      .prepare(`SELECT label, content, COALESCE(occurred_at, created_at) AS at FROM nodes WHERE id = ? AND space_id = ? AND deleted_at IS NULL`)
      .get(r.node_id, spaceId) as { label: string; content: string; at: string } | undefined;
    if (!n) {
      h.sqlite.prepare(`DELETE FROM time_capsules WHERE id = ?`).run(r.id);
      continue;
    }
    out.push({ id: r.id, kind: "forward", sealedDay: r.sealed_day, label: n.label, content: n.content, createdAt: n.at, nodeId: r.node_id });
  }
  return out;
}

const reading = new Map<string, Promise<CapsuleRead | null>>();

/**
 * Read to the end. A letter becomes a memory (dated the day it was written, no capture pay: §3); a sent-forward memory is
 * visited (it warms). Safe to repeat: a second call returns the same memory and makes nothing new.
 */
export function readCapsule(ctx: AppContext, spaceId: string, id: number): Promise<CapsuleRead | null> {
  const key = `${spaceId}:${id}`;
  const running = reading.get(key);
  if (running) return running;
  const p = (async (): Promise<CapsuleRead | null> => {
    const h = ctx.handle;
    const row = find(h, spaceId, id);
    if (!row || row.state === "sealed") return null;
    if (row.state === "read" && row.memory_id !== null) return { ok: true, nodeId: row.memory_id };
    let nodeId: number;
    if (row.kind === "letter") {
      const out = await captureMemory(ctx, spaceId, row.body ?? "", {
        occurredAt: row.sealed_at,
        tags: [CAPSULE_TAG],
        idempotencyKey: `capsule:${spaceId}:${id}`,
        countsForCard: false,
        pays: false,
      });
      const first = (out.nodes as { id: number }[])[0];
      if (!first) return null;
      nodeId = first.id;
    } else {
      if (row.node_id === null || !liveNode(h, spaceId, row.node_id)) return null;
      nodeId = row.node_id;
      await tendGardenPlot(ctx, spaceId, { nodeId, mode: "visit", idempotencyKey: `capsule:${id}` });
    }
    // The words now live in the memory; the capsule keeps none (it is read, and its body would only be a second copy).
    h.sqlite
      .prepare(`UPDATE time_capsules SET state = 'read', read_at = ?, memory_id = ?, body = NULL WHERE id = ? AND space_id = ?`)
      .run(new Date().toISOString(), nodeId, id, spaceId);
    return { ok: true, nodeId };
  })().finally(() => reading.delete(key));
  reading.set(key, p);
  return p;
}

/** "How do you see it now?": one line, kept as its own memory beside it, paid as a trace line. */
export async function keepCapsuleLine(ctx: AppContext, spaceId: string, id: number, text: string): Promise<TraceLineKept | null> {
  const h = ctx.handle;
  const row = find(h, spaceId, id);
  if (!row || row.state !== "read" || row.memory_id === null) return null;
  if (row.line_id !== null) return { ok: true, newNodeId: row.line_id, fuelEarned: 0 };
  const r = await tendGardenPlot(ctx, spaceId, { nodeId: row.memory_id, mode: "line", text, idempotencyKey: `capsule-line:${id}`, earn: EARN_TRACE_LINE });
  if (!r.ok) return null;
  h.sqlite.prepare(`UPDATE time_capsules SET line_id = ? WHERE id = ? AND space_id = ? AND line_id IS NULL`).run(r.newNodeId ?? null, id, spaceId);
  return { ok: true, newNodeId: r.newNodeId ?? null, fuelEarned: r.fuelEarned };
}

/** For Soumaya's context (§3, §8): what came back today, by date only. She never sees a word. */
export function capsulesBackToday(h: DbHandle, spaceId: string, nowMs = Date.now()): { sealedDay: string }[] {
  const day = today(h, spaceId, nowMs);
  const tz = spaceTimezone(h.sqlite, spaceId);
  const rows = h.sqlite
    .prepare(`SELECT sealed_day, opened_at FROM time_capsules WHERE space_id = ? AND state = 'waiting' AND opened_at IS NOT NULL`)
    .all(spaceId) as { sealed_day: string; opened_at: string }[];
  return rows.filter((r) => localDay(new Date(r.opened_at), tz) === day).map((r) => ({ sealedDay: r.sealed_day }));
}

/** How many are kept, and the soonest day one comes back, for Soumaya: never a word of any. */
export function capsulesKeptSummary(h: DbHandle, spaceId: string): { kept: number; next: string | null } {
  const r = h.sqlite
    .prepare(`SELECT COUNT(*) AS c, MIN(opens_day) AS next FROM time_capsules WHERE space_id = ? AND state = 'sealed'`)
    .get(spaceId) as { c: number; next: string | null };
  return { kept: r.c, next: r.next };
}

/** The Sunday recap's line: what came back that week, by the day it was set down. */
export function capsulesReadBetween(h: DbHandle, spaceId: string, fromIso: string, toIso: string): string[] {
  return (
    h.sqlite
      .prepare(`SELECT sealed_day FROM time_capsules WHERE space_id = ? AND opened_at >= ? AND opened_at < ? ORDER BY opened_at`)
      .pluck()
      .all(spaceId, fromIso, toIso) as string[]
  );
}

/**
 * Run from the minute tick: bring back what is due, then tell the user once per capsule (the Inbox always; a push if push is
 * on, inside the one-a-day push slot and quiet hours). Neither ever carries a word of it.
 */
export async function runCapsuleReturns(h: DbHandle, spaceId: string, push: PushDeliveryOptions = {}, nowMs = Date.now()): Promise<number> {
  releaseDue(h, spaceId, nowMs);
  const untold = h.sqlite
    .prepare(`SELECT id, sealed_day, kind FROM time_capsules WHERE space_id = ? AND state = 'waiting' AND told = 0`)
    .all(spaceId) as { id: number; sealed_day: string; kind: string }[];
  for (const c of untold) {
    h.sqlite.prepare(`UPDATE time_capsules SET told = 1 WHERE id = ?`).run(c.id);
    const text =
      c.kind === "letter"
        ? `The Archivist has brought back what you set down on ${capsuleDayWords(c.sealed_day)}.`
        : "The Archivist brought back the memory you gave her, as you asked.";
    new NotificationsRepo(h, spaceId).record({ source: "quiet", text, icon: "📜", dedupeKey: `quiet:${c.id}` });
    try {
      await dispatchPush(
        h,
        spaceId,
        { title: "Something has come back", body: "Something you set down in the Quiet has come back.", url: "/" },
        { tool: "capsule_return", occurrenceId: `capsule:${c.id}` },
        { ...push, now: new Date(nowMs) },
      );
    } catch {
      /* push is best-effort; the Inbox has it */
    }
  }
  return untold.length;
}
