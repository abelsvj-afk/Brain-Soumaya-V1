/**
 * The daily cards: at most three, chosen once per space-local day and kept in `daily_quests`
 * (docs/specs/recall-pay-and-server-quests-2026-12-30.md).
 *
 * Only the user's own act finishes and pays a card: the route that did the work calls `completeQuest`. If the app
 * warmed or linked the memory first, the card reads as done but pays nothing. Nothing here changes a memory.
 */
import { COOLING_ENTROPY, VISITOR_FAVOUR_FUEL, type DailyQuest, type DailyQuests, entropyFrom, type QuestKind } from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { localDay, spaceTimezone } from "../agent/notify/policy.js";
import { dueForReview } from "../analysis/review.js";
import { EARN_QUEST, EconomyRepo, parseStoredMs } from "../economy.js";
import { dismissFind, knackFinds, LIVE } from "../soumaya/knacks.js";
import { StreakRepo, STREAK_DAY_BONUS } from "../streak.js";
import { takenFavours, yieldDailyCard } from "../station/visitors.js";

interface QuestRow {
  quest_type: QuestKind;
  label: string;
  completed: number;
  reward_claimed: number;
  fuel_reward: number;
  target_ref: string | null;
}
interface MemoryRow {
  id: number;
  label: string;
  created_at: string;
  last_tended_at: string | null;
  degree: number;
}

export const questDay = (h: DbHandle, spaceId: string, nowMs = Date.now()): string =>
  localDay(new Date(nowMs), spaceTimezone(h.sqlite, spaceId));

function memories(h: DbHandle, spaceId: string, nowMs: number, id: number | null = null): MemoryRow[] {
  return h.sqlite
    .prepare(
      `SELECT id, label, created_at, last_tended_at, COALESCE(links, 0) AS degree FROM nodes
       LEFT JOIN (SELECT ref, COUNT(*) AS links FROM (
         SELECT source AS ref FROM edges WHERE space_id = @space UNION ALL SELECT target FROM edges WHERE space_id = @space
       ) GROUP BY ref) ON ref = id
       WHERE ${LIVE} AND (kind IS NULL OR kind = 'memory') AND (@id IS NULL OR id = @id)`,
    )
    .all({ space: spaceId, now: new Date(nowMs).toISOString(), id }) as MemoryRow[];
}

const touchedMs = (m: MemoryRow) => parseStoredMs(m.last_tended_at ?? m.created_at);
const entropy = (m: MemoryRow, nowMs: number) => entropyFrom(Math.max(0, nowMs - touchedMs(m)) / 86_400_000, m.degree);

/** Memories that have cooled by the galaxy's own rule (hubs cool slower). */
export const coldMemoryIds = (h: DbHandle, spaceId: string, nowMs: number): Set<number> =>
  new Set(memories(h, spaceId, nowMs).filter((m) => entropy(m, nowMs) >= COOLING_ENTROPY).map((m) => m.id));

function choose(h: DbHandle, spaceId: string, nowMs: number): { kind: QuestKind; ref?: string }[] {
  const out: { kind: QuestKind; ref?: string }[] = [];
  const all = memories(h, spaceId, nowMs);

  if (dueForReview({ handle: h }, spaceId, nowMs, 1).length > 0) out.push({ kind: "recall" });
  else {
    const coldest = all
      .map((m) => ({ id: m.id, cold: entropy(m, nowMs) }))
      .filter((m) => m.cold >= COOLING_ENTROPY)
      .sort((a, b) => b.cold - a.cold || a.id - b.id)[0];
    if (coldest) out.push({ kind: "warm", ref: String(coldest.id) });
  }

  // A find she was already told to keep is not offered again.
  const settled = new Set(
    h.sqlite
      .prepare(`SELECT target_ref FROM daily_quests WHERE space_id = ? AND quest_type = 'scout' AND completed = 1`)
      .pluck()
      .all(spaceId) as string[],
  );
  const find = knackFinds(h, spaceId, nowMs).find((f) => !settled.has(f.tripId));
  if (find) out.push({ kind: "scout", ref: find.tripId });
  else if (all.length > 1) {
    const loose = all.filter((m) => m.degree === 0).sort((a, b) => touchedMs(a) - touchedMs(b) || a.id - b.id)[0];
    if (loose) out.push({ kind: "connect", ref: String(loose.id) });
  }

  out.push({ kind: "memory" });
  return out;
}

const rowsFor = (h: DbHandle, spaceId: string, day: string) =>
  h.sqlite
    .prepare(
      `SELECT quest_type, label, completed, reward_claimed, fuel_reward, target_ref FROM daily_quests
       WHERE space_id = ? AND created_date = ? ORDER BY rowid`,
    )
    .all(spaceId, day) as QuestRow[];

function ensure(h: DbHandle, spaceId: string, day: string, nowMs: number): QuestRow[] {
  const run = h.sqlite.transaction(() => {
    const rows = rowsFor(h, spaceId, day);
    if (rows.length > 0) return rows;
    // The table belongs to a registered brain; internal callers may use one that isn't.
    if (!h.sqlite.prepare(`SELECT 1 FROM spaces WHERE id = ?`).get(spaceId)) return [];
    const insert = h.sqlite.prepare(
      `INSERT INTO daily_quests (id, space_id, quest_type, label, target_count, fuel_reward, created_date, target_ref)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
    );
    for (const q of choose(h, spaceId, nowMs)) {
      insert.run(`${spaceId}:${day}:${q.kind}`, spaceId, q.kind, q.kind, EARN_QUEST, day, q.ref ?? null);
    }
    return rowsFor(h, spaceId, day);
  });
  return run();
}

/** Today's cards. One whose subject is gone is left out. */
export function dailyQuests(h: DbHandle, spaceId: string, nowMs = Date.now()): DailyQuests {
  const day = questDay(h, spaceId, nowMs);
  const quests: DailyQuest[] = [];
  // One signpost (step 3b): each favour in hand takes a card's slot. The yielded card loses its pay, so it can't pay hidden.
  const favours = takenFavours(h, spaceId);
  let dealt = ensure(h, spaceId, day, nowMs);
  const yielded = () => dealt.filter((r) => r.label === "yielded").length;
  if (favours.length > yielded()) {
    for (let i = yielded(); i < favours.length; i++) yieldDailyCard(h, spaceId, nowMs);
    dealt = rowsFor(h, spaceId, day);
  }
  for (const row of dealt) {
    const q: DailyQuest = {
      kind: row.quest_type,
      done: row.completed === 1,
      paid: row.reward_claimed === 1,
      fuel: row.fuel_reward,
    };
    if (q.kind === "warm" || q.kind === "connect") {
      const m = memories(h, spaceId, nowMs, Number(row.target_ref))[0];
      if (!m && !q.done) continue;
      if (m) {
        q.nodeId = m.id;
        q.name = m.label;
        q.done ||= q.kind === "warm" ? entropy(m, nowMs) < COOLING_ENTROPY : m.degree > 0;
      }
    } else if (q.kind === "scout" && !q.done) {
      q.find = knackFinds(h, spaceId, nowMs).find((f) => f.tripId === row.target_ref);
      if (!q.find) continue;
    } else if (q.kind === "recall" && !q.done && dueForReview({ handle: h }, spaceId, nowMs, 1).length === 0) continue;
    // A card that yielded its slot to a visitor's favour is not shown (step 3b, "one signpost").
    if (row.label === "yielded" && !q.done) continue;
    quests.push(q);
  }
  // Taken favours fill the slots that yielded: the card names who asked.
  const kindOf = { recall: "recall", warm: "warm", connect: "connect", write: "memory" } as const;
  for (const f of favours) {
    quests.push({ kind: kindOf[f.favour], done: f.kept, paid: f.kept, fuel: VISITOR_FAVOUR_FUEL, nodeId: f.nodeId, name: f.label, askedBy: { visitorId: f.id, name: f.name } });
  }
  return { day, quests };
}

/**
 * The user did what a card asks. Pays it once and counts the day toward the streak. `refs` are the memories or trip the
 * act touched; a card about something else is left alone. Never throws: a card must not cost anyone their memory.
 */
export function completeQuest(
  h: DbHandle,
  spaceId: string,
  kind: QuestKind,
  refs?: readonly (number | string)[],
  nowMs = Date.now(),
): void {
  try {
    h.sqlite.transaction(() => {
      const day = questDay(h, spaceId, nowMs);
      const row = ensure(h, spaceId, day, nowMs).find((r) => r.quest_type === kind);
      if (!row || row.completed === 1) return;
      if (refs && !refs.some((r) => String(r) === row.target_ref)) return;
      h.sqlite
        .prepare(
          `UPDATE daily_quests SET completed = 1, reward_claimed = 1, current_progress = 1
           WHERE space_id = ? AND created_date = ? AND quest_type = ?`,
        )
        .run(spaceId, day, kind);
      const { advanced } = new StreakRepo(h, spaceId).touch();
      new EconomyRepo(h, spaceId).add(row.fuel_reward + (advanced ? STREAK_DAY_BONUS : 0));
    })();
  } catch (err) {
    console.error(`[quests] couldn't finish the ${kind} card`, err);
  }
}

/** Keep her find or wave it off. False when she has no such find waiting. */
export function answerFind(h: DbHandle, spaceId: string, tripId: string, keep: boolean): boolean {
  if (!knackFinds(h, spaceId, Date.now()).some((f) => f.tripId === tripId)) return false;
  completeQuest(h, spaceId, "scout", [tripId]);
  if (!keep) dismissFind(h, spaceId, tripId);
  return true;
}
