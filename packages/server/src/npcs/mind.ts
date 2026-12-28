import type { DbHandle } from "../db/client.js";
import {
  MIND_LIST_LIMIT,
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

/**
 * The read door onto an NPC's mind (docs/specs/npc-mind-foundation-2026-12-28.md, Part A1). Read-only except
 * `reportKnowsYou`, which writes only `npc_knows_you`. Captains map onto their existing stores; the cast's world lists
 * wait for the event layer and say so through `eventsAvailable` rather than inventing anything.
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

export function npcMind(h: DbHandle, spaceId: string, npcId: string): NpcMindView {
  const kind = mindKindOf(npcId);
  if (!kind) throw new MindError("UNKNOWN_NPC", 404, `There's no one called "${npcId}" to know.`);
  const knowsYou = new NpcKnowsYouRepo(h, spaceId).of(npcId, MIND_LIST_LIMIT * 5);
  if (kind === "cast") {
    return { npcId, kind, intention: null, witnessed: [], passedOn: [], knowsYou, eventsAvailable: false };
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
