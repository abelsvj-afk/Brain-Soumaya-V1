/**
 * Visitors who book in at the Station (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3).
 *
 * One choosing a brain-local day, from 06:00, while fewer than three are inside or booking: a faction weighted by how much
 * it is felt (the society's standings), one of its Small Lives not met lately, and the memory whose words pull hardest at
 * that faction. They book in at the Waystation for a while (shorter for Soumaya's own faction), then wait at the memory
 * until met. Nobody expires. A heavy memory draws a quiet visit that asks nothing. Only the user's own act keeps a favour:
 * the routes that recall, warm, link or capture call `keepVisitorFavour`. Everything is worked out from timestamps on read.
 */
import {
  CURRENT_LEXICON, FACTIONS, SMALL_LIVES, SMALL_LIFE_BY_ID, VISITOR_ARRIVAL_HOUR, VISITOR_CAP, VISITOR_FAVOUR_FUEL,
  VISITOR_GENTLE_FUEL, VISITOR_HEAVY_WEIGHT, VISITOR_REST_DAYS, COOLING_ENTROPY, COOL_WORDS, DRAWN_WORDS, FAVOUR_HOW,
  FAVOUR_WORDS, GENTLE_WORDS, THANKS_WORDS, bookingHours, entropyFrom, favourFor, fillMemory, hash01,
  type CurrentKey, type FactionId, type FavourKind, type StationVisitorView, type VisitorAnswer, type VisitorState,
} from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { localDay, localTime, spaceTimezone } from "../agent/notify/policy.js";
import { dueForReview } from "../analysis/review.js";
import { EconomyRepo, parseStoredMs } from "../economy.js";
import { LIVE } from "../soumaya/knacks.js";
import { computeSociety } from "../society/society.js";
import { factionNow } from "../soumaya/factionLog.js";
import { NotificationsRepo } from "../repositories/notifications.repo.js";
import { dispatchPush, type PushDeliveryOptions } from "../push/outbox.js";
import { recordGround } from "./ground.js";

const DAY = 86_400_000;
const ACTIVE: readonly VisitorState[] = ["booking", "waiting", "met", "taken"];

interface Row {
  id: number;
  visitor: string;
  faction: FactionId;
  node_id: number;
  gentle: number;
  favour: FavourKind | null;
  arrived_at: string;
  cleared_at: string;
  state: VisitorState;
  met_at: string | null;
  kept_at: string | null;
}

const nameOfFaction = (id: FactionId) => FACTIONS.find((f) => f.id === id)?.name ?? id;
const dayOf = (h: DbHandle, spaceId: string, nowMs: number) => localDay(new Date(nowMs), spaceTimezone(h.sqlite, spaceId));

/** What this person remembers of you: met before, waved off (and not won back since). Kept in npc_knows_you, kind 'visit'. */
function knows(h: DbHandle, spaceId: string, visitor: string, thisVisit?: number): { metBefore: boolean; cool: boolean } {
  try {
    const facts = h.sqlite
      .prepare(`SELECT fact_key FROM npc_knows_you WHERE space_id = ? AND npc_id = ? AND kind = 'visit'`)
      .pluck()
      .all(spaceId, visitor) as string[];
    const waved = facts.filter((f) => f.startsWith("waved:")).length;
    const kept = facts.filter((f) => f.startsWith("kept:")).length;
    // A changed mind is earned (King's ruling): each wave-off needs a kept favour after it to be undone.
    // "Met before" means an earlier visit: this visit's own meeting doesn't count.
    return { metBefore: facts.some((f) => f.startsWith("met:") && f !== `met:${thisVisit}`), cool: waved > kept };
  } catch {
    return { metBefore: false, cool: false };
  }
}
function remember(h: DbHandle, spaceId: string, visitor: string, fact: string, nowMs: number): void {
  h.sqlite
    .prepare(`INSERT OR IGNORE INTO npc_knows_you (space_id, npc_id, kind, fact_key, created_at) VALUES (?, ?, 'visit', ?, ?)`)
    .run(spaceId, visitor, fact, new Date(nowMs).toISOString());
}

interface Candidate {
  id: number;
  label: string;
  content: string;
  weight: number | null;
  degree: number;
  touched: string;
}

function candidates(h: DbHandle, spaceId: string, nowMs: number): Candidate[] {
  return h.sqlite
    .prepare(
      `SELECT id, label, content, emotional_weight AS weight, COALESCE(links, 0) AS degree,
              COALESCE(last_tended_at, created_at) AS touched FROM nodes
       LEFT JOIN (SELECT ref, COUNT(*) AS links FROM (
         SELECT source AS ref FROM edges WHERE space_id = @space UNION ALL SELECT target FROM edges WHERE space_id = @space
       ) GROUP BY ref) ON ref = id
       WHERE ${LIVE} AND (kind IS NULL OR kind = 'memory') AND created_at >= @since
       ORDER BY created_at DESC LIMIT 400`,
    )
    .all({ space: spaceId, now: new Date(nowMs).toISOString(), since: new Date(nowMs - 90 * DAY).toISOString() }) as Candidate[];
}

/** How hard a memory's words pull at a faction: lexicon hits on the currents that lift it. */
function pull(faction: FactionId, m: Candidate): number {
  const f = FACTIONS.find((x) => x.id === faction);
  if (!f) return 0;
  const text = `${m.label} ${m.content}`.toLowerCase();
  let s = 0;
  for (const [k, lift] of Object.entries(f.lift) as [CurrentKey, number][]) {
    if (lift <= 0) continue;
    for (const stem of CURRENT_LEXICON[k]) if (text.includes(stem)) s += lift;
  }
  return s;
}

/** The day's one choosing (spec §3 "How one arrives"). Returns the new row's id, or null when nobody comes today. */
export function chooseArrival(h: DbHandle, spaceId: string, nowMs = Date.now()): number | null {
  const tz = spaceTimezone(h.sqlite, spaceId);
  const today = localDay(new Date(nowMs), tz);
  if (Number(localTime(new Date(nowMs), tz).slice(0, 2)) < VISITOR_ARRIVAL_HOUR) return null;
  if (!h.sqlite.prepare(`SELECT 1 FROM spaces WHERE id = ?`).get(spaceId)) return null;
  return h.sqlite.transaction((): number | null => {
    if (h.sqlite.prepare(`SELECT 1 FROM station_visitors WHERE space_id = ? AND day = ?`).get(spaceId, today)) return null;
    const active = h.sqlite
      .prepare(`SELECT visitor, node_id FROM station_visitors WHERE space_id = ? AND state IN ('booking','waiting','met','taken')`)
      .all(spaceId) as { visitor: string; node_id: number }[];
    if (active.length >= VISITOR_CAP) return null;
    const pool = candidates(h, spaceId, nowMs).filter((m) => !active.some((a) => a.node_id === m.id));
    if (pool.length === 0) return null;

    // Which faction: weighted by how much each is felt today, seeded by the day (the same answer however often it is read).
    const { society } = computeSociety(h, spaceId, nowMs);
    const standings = society.factions;
    const total = standings.reduce((a, f) => a + f.standing, 0);
    let r = hash01(`${spaceId}|${today}|faction`) * total;
    let faction: FactionId = standings[0]!.id;
    for (const f of standings) {
      r -= f.standing;
      if (r <= 0) {
        faction = f.id;
        break;
      }
    }
    // Who: someone of that faction not inside now and not met in the last week (else anyone not inside).
    const restSince = new Date(nowMs - VISITOR_REST_DAYS * DAY).toISOString();
    const rested = new Set(
      h.sqlite
        .prepare(`SELECT visitor FROM station_visitors WHERE space_id = ? AND met_at IS NOT NULL AND met_at >= ?`)
        .pluck()
        .all(spaceId, restSince) as string[],
    );
    const free = (v: (typeof SMALL_LIVES)[number]) => !active.some((a) => a.visitor === v.id) && !rested.has(v.id);
    let people = SMALL_LIVES.filter((v) => v.faction === faction && free(v));
    if (people.length === 0) people = SMALL_LIVES.filter(free);
    if (people.length === 0) return null;
    const person = people[Math.floor(hash01(`${spaceId}|${today}|who`) * people.length)]!;
    faction = person.faction;

    // What drew them: the memory whose words pull hardest at their faction; ties go to the newest.
    const memory = [...pool].sort((a, b) => pull(faction, b) - pull(faction, a))[0]!;
    const gentle = memory.weight !== null && memory.weight <= VISITOR_HEAVY_WEIGHT;
    const due = new Set(dueForReview({ handle: h }, spaceId, nowMs, 200).map((d) => d.id));
    const cold = entropyFrom(Math.max(0, nowMs - parseStoredMs(memory.touched)) / DAY, memory.degree) >= COOLING_ENTROPY;
    const favour = gentle ? null : favourFor({ due: due.has(memory.id), cold, degree: memory.degree });

    const her = factionNow(h, spaceId, nowMs).current;
    const standing = standings.find((f) => f.id === faction)?.standing ?? 0.3;
    const hours = bookingHours(faction, her, standing, knows(h, spaceId, person.id).cool);
    const res = h.sqlite
      .prepare(
        `INSERT INTO station_visitors (space_id, day, visitor, faction, node_id, gentle, favour, arrived_at, cleared_at, state)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'booking')`,
      )
      .run(spaceId, today, person.id, faction, memory.id, gentle ? 1 : 0, favour, new Date(nowMs).toISOString(), new Date(nowMs + hours * 3_600_000).toISOString());
    return Number(res.lastInsertRowid);
  })();
}

/** Booking ends by the clock; nothing else moves a visitor but the user. */
function settleBooking(h: DbHandle, spaceId: string, nowMs: number): void {
  h.sqlite
    .prepare(`UPDATE station_visitors SET state = 'waiting' WHERE space_id = ? AND state = 'booking' AND cleared_at <= ?`)
    .run(spaceId, new Date(nowMs).toISOString());
}

function view(h: DbHandle, spaceId: string, r: Row): StationVisitorView {
  const person = SMALL_LIFE_BY_ID.get(r.visitor);
  const memory = h.sqlite.prepare(`SELECT id, label FROM nodes WHERE id = ? AND space_id = ? AND deleted_at IS NULL`).get(r.node_id, spaceId) as
    | { id: number; label: string }
    | undefined;
  const k = knows(h, spaceId, r.visitor, r.id);
  const met = r.state !== "booking" && r.state !== "waiting";
  const name = memory?.label ?? "a memory";
  return {
    id: r.id,
    visitor: r.visitor,
    name: person?.name ?? r.visitor,
    title: person?.title ?? "",
    faction: r.faction,
    factionName: nameOfFaction(r.faction),
    state: r.state,
    clearedAt: r.cleared_at,
    memory: memory ?? null,
    gentle: r.gentle === 1,
    metBefore: k.metBefore,
    cool: k.cool,
    favour: r.favour,
    words: met
      ? {
          line: k.cool ? `${COOL_WORDS[r.faction]} ${person?.line ?? ""}`.trim() : (person?.line ?? ""),
          drawn: fillMemory(DRAWN_WORDS[r.faction], name),
          favour: r.gentle ? GENTLE_WORDS : r.favour ? fillMemory(FAVOUR_WORDS[r.favour], name) : null,
          how: r.favour && !r.gentle ? FAVOUR_HOW[r.favour] : null,
          thanks: r.state === "kept" ? THANKS_WORDS[r.faction] : null,
        }
      : null,
  };
}

const COLS = `id, visitor, faction, node_id, gentle, favour, arrived_at, cleared_at, state, met_at, kept_at`;

/** Everyone booking or inside, plus anyone whose favour was kept today (so their thanks can be heard). */
export function listVisitors(h: DbHandle, spaceId: string, nowMs = Date.now()): StationVisitorView[] {
  try {
    chooseArrival(h, spaceId, nowMs);
  } catch (err) {
    console.error("[visitors] couldn't choose today's arrival", err);
  }
  settleBooking(h, spaceId, nowMs);
  const since = new Date(nowMs - DAY).toISOString();
  const rows = h.sqlite
    .prepare(
      `SELECT ${COLS} FROM station_visitors WHERE space_id = ?
         AND (state IN ('booking','waiting','met','taken') OR (state = 'kept' AND kept_at >= ?))
       ORDER BY arrived_at`,
    )
    .all(spaceId, since) as Row[];
  return rows.map((r) => view(h, spaceId, r));
}

function rowOf(h: DbHandle, spaceId: string, id: number): Row | undefined {
  return h.sqlite.prepare(`SELECT ${COLS} FROM station_visitors WHERE space_id = ? AND id = ?`).get(spaceId, id) as Row | undefined;
}

export type VisitorRefusal = "unknown" | "booking" | "gone" | "not-met";

/** Meet a cleared visitor. A quiet visit is kept by the meeting itself (and pays its small amount once). */
export function meetVisitor(h: DbHandle, spaceId: string, id: number, nowMs = Date.now()): StationVisitorView | VisitorRefusal {
  settleBooking(h, spaceId, nowMs);
  return h.sqlite.transaction((): StationVisitorView | VisitorRefusal => {
    const r = rowOf(h, spaceId, id);
    if (!r) return "unknown";
    if (r.state === "booking") return "booking";
    if (r.state === "home") return "gone";
    if (r.state === "waiting") {
      const at = new Date(nowMs).toISOString();
      const next: VisitorState = r.gentle ? "kept" : "met";
      h.sqlite.prepare(`UPDATE station_visitors SET state = ?, met_at = ?, kept_at = ? WHERE id = ?`).run(next, at, r.gentle ? at : null, id);
      remember(h, spaceId, r.visitor, `met:${id}`, nowMs);
      if (r.gentle) new EconomyRepo(h, spaceId).add(VISITOR_GENTLE_FUEL);
    }
    return view(h, spaceId, rowOf(h, spaceId, id)!);
  })();
}

/** Take the favour up, leave it for now, or wave them off (remembered: they come back cooler). */
export function answerVisitor(h: DbHandle, spaceId: string, id: number, answer: VisitorAnswer, nowMs = Date.now()): StationVisitorView | VisitorRefusal {
  return h.sqlite.transaction((): StationVisitorView | VisitorRefusal => {
    const r = rowOf(h, spaceId, id);
    if (!r) return "unknown";
    if (r.state === "booking" || r.state === "waiting") return "not-met";
    if (r.state === "home" || r.state === "kept") return "gone";
    if (answer === "take" && r.state === "met" && r.favour) {
      // The card it replaces yields when today's cards are next read (quests/daily.ts), so a day not yet dealt is covered too.
      h.sqlite.prepare(`UPDATE station_visitors SET state = 'taken' WHERE id = ?`).run(id);
    } else if (answer === "wave") {
      h.sqlite.prepare(`UPDATE station_visitors SET state = 'home' WHERE id = ?`).run(id);
      remember(h, spaceId, r.visitor, `waved:${id}`, nowMs);
    }
    // "later": they keep waiting, with no mark.
    return view(h, spaceId, rowOf(h, spaceId, id)!);
  })();
}

/** After their thanks: they fly home. */
export function farewellVisitor(h: DbHandle, spaceId: string, id: number): boolean {
  return h.sqlite.prepare(`UPDATE station_visitors SET state = 'home' WHERE space_id = ? AND id = ? AND state = 'kept'`).run(spaceId, id).changes > 0;
}

/**
 * One signpost, not two (spec §3, Q6): a taken favour takes one of today's three card slots. The last unfinished card
 * yields its place and its pay (so a hidden card can never pay); the favour shows in its place.
 */
export function yieldDailyCard(h: DbHandle, spaceId: string, nowMs: number): void {
  const day = dayOf(h, spaceId, nowMs);
  const row = h.sqlite
    .prepare(
      `SELECT rowid FROM daily_quests WHERE space_id = ? AND created_date = ? AND completed = 0 AND fuel_reward > 0
       ORDER BY rowid DESC LIMIT 1`,
    )
    .get(spaceId, day) as { rowid: number } | undefined;
  if (row) h.sqlite.prepare(`UPDATE daily_quests SET fuel_reward = 0, label = 'yielded' WHERE rowid = ?`).run(row.rowid);
}

/** Today's taken favours, for the daily cards (newest first). */
export function takenFavours(h: DbHandle, spaceId: string): { id: number; name: string; favour: FavourKind; nodeId: number; label: string; kept: boolean }[] {
  try {
    const rows = h.sqlite
      .prepare(
        `SELECT v.id, v.visitor, v.favour, v.node_id, v.state, n.label FROM station_visitors v
         JOIN nodes n ON n.id = v.node_id AND n.space_id = v.space_id
         WHERE v.space_id = ? AND v.favour IS NOT NULL AND v.gentle = 0
           AND (v.state = 'taken' OR (v.state IN ('kept','home') AND v.kept_at IS NOT NULL AND v.kept_at >= ?))
         ORDER BY v.id DESC`,
      )
      .all(spaceId, new Date(Date.now() - DAY).toISOString()) as { id: number; visitor: string; favour: FavourKind; node_id: number; state: VisitorState; label: string }[];
    return rows.map((r) => ({ id: r.id, name: SMALL_LIFE_BY_ID.get(r.visitor)?.name ?? r.visitor, favour: r.favour, nodeId: r.node_id, label: r.label, kept: r.state !== "taken" }));
  } catch {
    return [];
  }
}

/**
 * The user did one of the app's jobs on these memories. Keeps every taken favour of that kind at one of them: pays once,
 * remembers it (a kept favour wins back a waved-off visitor), and leaves a letter. Never throws.
 */
export function keepVisitorFavour(h: DbHandle, spaceId: string, kind: FavourKind, refs: readonly (number | string)[], nowMs = Date.now()): number {
  try {
    const ids = refs.map(Number).filter((n) => Number.isFinite(n));
    if (ids.length === 0) return 0;
    return h.sqlite.transaction((): number => {
      const rows = h.sqlite
        .prepare(`SELECT ${COLS} FROM station_visitors WHERE space_id = ? AND state = 'taken' AND favour = ?`)
        .all(spaceId, kind) as Row[];
      let kept = 0;
      for (const r of rows.filter((x) => ids.includes(x.node_id))) {
        const done = h.sqlite
          .prepare(`UPDATE station_visitors SET state = 'kept', kept_at = ? WHERE id = ? AND state = 'taken'`)
          .run(new Date(nowMs).toISOString(), r.id).changes;
        if (!done) continue;
        kept++;
        // The faction's ground in this galaxy grows, for good (§4). Same transaction, so a kept favour and its ground never part.
        recordGround(h, spaceId, r.faction, "favour", String(r.id), nowMs);
        new EconomyRepo(h, spaceId).add(VISITOR_FAVOUR_FUEL);
        remember(h, spaceId, r.visitor, `kept:${r.id}`, nowMs);
        const who = SMALL_LIFE_BY_ID.get(r.visitor);
        new NotificationsRepo(h, spaceId).record({
          source: "society",
          text: `${who?.name ?? "Your visitor"} ${who?.title ?? ""} thanks you. ${THANKS_WORDS[r.faction]}`.replace(/\s+/g, " "),
          icon: "✦",
          dedupeKey: `visitor-kept:${r.id}`,
        });
      }
      return kept;
    })();
  } catch (err) {
    console.error(`[visitors] couldn't keep a ${kind} favour`, err);
    return 0;
  }
}

/** The memories a new memory is linked to (for "write a line about it"). */
export function neighboursOf(h: DbHandle, spaceId: string, nodeId: number): number[] {
  return h.sqlite
    .prepare(`SELECT target FROM edges WHERE space_id = ? AND source = ? UNION SELECT source FROM edges WHERE space_id = ? AND target = ?`)
    .pluck()
    .all(spaceId, nodeId, spaceId, nodeId) as number[];
}

/** Minute tick: settle booking and tell the user once when someone is cleared (the Inbox always; a push inside the cap). */
export async function runVisitorArrivals(h: DbHandle, spaceId: string, push: PushDeliveryOptions = {}, nowMs = Date.now()): Promise<void> {
  chooseArrival(h, spaceId, nowMs);
  settleBooking(h, spaceId, nowMs);
  const untold = h.sqlite
    .prepare(`SELECT id, visitor FROM station_visitors WHERE space_id = ? AND state = 'waiting' AND told = 0`)
    .all(spaceId) as { id: number; visitor: string }[];
  for (const v of untold) {
    h.sqlite.prepare(`UPDATE station_visitors SET told = 1 WHERE id = ?`).run(v.id);
    const who = SMALL_LIFE_BY_ID.get(v.visitor);
    const name = who ? `${who.name}, ${who.title},` : "Someone";
    new NotificationsRepo(h, spaceId).record({
      source: "society",
      text: `${name} has booked in at the Waystation and is waiting at one of your memories.`,
      icon: "⚓",
      dedupeKey: `visitor:${v.id}`,
    });
    try {
      await dispatchPush(
        h,
        spaceId,
        { title: "Someone is waiting", body: `${who?.name ?? "A visitor"} has booked in and is waiting for you.`, url: "/" },
        { tool: "station_visitor", occurrenceId: `visitor:${v.id}` },
        { ...push, now: new Date(nowMs) },
      );
    } catch {
      /* push is best-effort; the Inbox has it */
    }
  }
}

export { ACTIVE as VISITOR_ACTIVE_STATES };
