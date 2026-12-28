import type { DbHandle } from "../db/client.js";
import {
  MIND_LIST_LIMIT,
  MIND_NAMES,
  MIND_READ_WINDOW_MS,
  castMindOf,
  tellLine,
  type CastMindItem,
  type MeetingFact,
  TELLABLE_CAPTAIN_MEMORY,
  isAskableKey,
  mindKindOf,
  type CaptainId,
  type CaptainMemoryEntry,
  type KnowsYouReport,
  type MindItem,
  type NpcMindView,
} from "@brain/shared";
import { NpcKnowsYouRepo } from "../repositories/npcKnowsYou.repo.js";
import { CaptainRepo } from "../captains/repo.js";
import { captainPlanView } from "../captains/purpose.js";
import { listEvents, visitedWorlds, type WorldEvent } from "../worlds/worldEvents.js";

/**
 * The read door onto an NPC's mind (docs/specs/npc-mind-foundation-2026-12-28.md, Part A1). Read-only except
 * `reportKnowsYou`, which writes only `npc_knows_you`. Captains map onto their existing stores; the cast's world lists
 * come from the stored world-events record (A2), read as it is.
 */
export class MindError extends Error {
  constructor(
    public code: "UNKNOWN_NPC" | "INVALID_ASK",
    public httpStatus: number,
    message: string,
  ) {
    super(message);
  }
}

function toItem(m: CaptainMemoryEntry): MindItem {
  // A told memory names no teller in the captain store (`source` is free words like "told"), so `via` stays empty
  // rather than guessing a name. Lived memories never carry one.
  return { text: m.text, at: m.createdAt, via: [] };
}

/**
 * The meetings this brain's record holds for the read window, exactly as stored: downtime is a gap and stays one (owner
 * ruling 2026-12-28), so no one can tell of a meeting the history doesn't hold. The store caps a read at 500 rows, far
 * above the ~13 a day the cast makes; past it the oldest rows drop, which only loses look-back, never invents anything.
 */
function meetingsOnRecord(h: DbHandle, spaceId: string, nowMs: number): MeetingFact[] {
  return listEvents(h, spaceId, { kind: "meeting", sinceMs: nowMs - MIND_READ_WINDOW_MS, untilMs: nowMs + 1, limit: 500 })
    .filter((e): e is WorldEvent & { world: string } => e.world !== null && e.actors.length === 2)
    .map((e) => {
      const actors = [...e.actors].sort() as [string, string];
      // The record's own identity (happeningFor's key), rebuilt from its parts so two brains holding the same meeting
      // order it the same way; a row id would differ between brains.
      return { key: `meeting|${e.world}|${e.atMs}|${actors.join("+")}`, atMs: e.atMs, world: e.world, placeId: e.placeId, actors, form: e.payload.form === "trade" ? "trade" : "discuss" };
    });
}

export function npcMind(h: DbHandle, spaceId: string, npcId: string, nowMs: number = Date.now()): NpcMindView {
  const kind = mindKindOf(npcId);
  if (!kind) throw new MindError("UNKNOWN_NPC", 404, `There's no one called "${npcId}" to know.`);
  const knowsYou = new NpcKnowsYouRepo(h, spaceId).of(npcId, MIND_LIST_LIMIT * 5);
  if (kind === "cast") {
    const { witnessed, passedOn } = castMindOf(meetingsOnRecord(h, spaceId, nowMs), npcId, nowMs);
    // Passing happens in the world whether or not you've been there; telling is limited to worlds you've visited (K3).
    const visited = new Set(visitedWorlds(h, spaceId));
    const tell = (items: CastMindItem[]): MindItem[] =>
      items
        .filter((i) => visited.has(i.fact.world))
        .slice(0, MIND_LIST_LIMIT)
        .map((i) => ({ text: tellLine(npcId, i, MIND_NAMES), at: new Date(i.fact.atMs).toISOString(), via: i.via }));
    return { npcId, kind, intention: null, witnessed: tell(witnessed), passedOn: tell(passedOn), knowsYou, eventsAvailable: true };
  }
  const id = npcId as CaptainId;
  const tellable = new CaptainRepo(h, spaceId)
    .memory(id)
    .filter((m) => TELLABLE_CAPTAIN_MEMORY.includes(m.kind))
    .reverse();
  const plan = captainPlanView(h, spaceId, id);
  return {
    npcId,
    kind,
    intention: plan && plan.state === "active" ? plan.goalText : null,
    witnessed: tellable.filter((m) => m.experienced).slice(0, MIND_LIST_LIMIT).map(toItem),
    passedOn: tellable.filter((m) => !m.experienced).slice(0, MIND_LIST_LIMIT).map(toItem),
    knowsYou,
    eventsAvailable: true,
  };
}

/** The app's report that you met someone or asked them something. Returns whether it was new. */
export function reportKnowsYou(h: DbHandle, spaceId: string, npcId: string, report: KnowsYouReport, nowMs: number): boolean {
  if (!mindKindOf(npcId)) throw new MindError("UNKNOWN_NPC", 404, `There's no one called "${npcId}" to meet.`);
  const repo = new NpcKnowsYouRepo(h, spaceId);
  if (report.kind === "met") return repo.record(npcId, "met", new Date(nowMs).toISOString().slice(0, 10), nowMs);
  const key = report.key ?? "";
  if (!isAskableKey(npcId, key)) throw new MindError("INVALID_ASK", 400, "That isn't something they can be asked.");
  return repo.record(npcId, "asked", key, nowMs);
}
