import type { KnowsYouReport, NpcMindView, NpcQuestionKind, NpcState } from "@brain/shared";
import { API, afetch } from "./http.js";

/**
 * NPC autonomy client (Wave 2) — a thin binding over the server loop.
 * The server owns every outcome: the tick, the answer, the budgets,
 * the kill switch. This module transports requests and returns the
 * server's state verbatim; it computes nothing about NPC behavior.
 * Errors arrive from the server in plain language and are surfaced
 * as-is, with their code preserved for UI logic.
 */

export class NpcClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "NpcClientError";
  }
}

export interface NpcAskResult {
  npc: NpcState;
  /** The controller's spoken answer, or null when it said nothing. */
  answer: string | null;
}

interface NpcsListResponse {
  npcs?: NpcState[];
  error?: string;
  code?: string;
}

interface NpcResponse {
  npc?: NpcState;
  answer?: string | null;
  error?: string;
  code?: string;
}

function errFrom(status: number, data: NpcResponse | null): NpcClientError {
  if (status === 404) {
    return new NpcClientError("NOT_FOUND", "That NPC couldn't be found.");
  }
  return new NpcClientError(
    data?.code ?? "NPC_REQUEST_FAILED",
    data?.error ?? "That didn't go through — please try again.",
  );
}

/** The roster with state, or null when the brain is unreachable. */
export async function getNpcs(): Promise<NpcState[] | null> {
  try {
    const res = await afetch(`${API}/npcs`);
    if (!res.ok) return null;
    const d = (await res.json()) as NpcsListResponse;
    return Array.isArray(d?.npcs) ? d.npcs : null;
  } catch {
    return null;
  }
}

/**
 * One NPC's state — reading it runs one lazy autonomous tick on the
 * server (throttled there), so a refresh storm never becomes a tick
 * storm. Null when the brain is unreachable.
 */
export async function getNpc(id: string): Promise<NpcState | null> {
  try {
    const res = await afetch(`${API}/npcs/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const d = (await res.json()) as NpcResponse;
    return d?.npc ?? null;
  } catch {
    return null;
  }
}

/** Ask the controller a question. Returns its spoken answer. */
export async function askNpc(id: string, question: NpcQuestionKind): Promise<NpcAskResult> {
  const res = await afetch(`${API}/npcs/${encodeURIComponent(id)}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  const data = (await res.json().catch(() => null)) as NpcResponse | null;
  if (!res.ok || !data?.npc) throw errFrom(res.status, data);
  return { npc: data.npc, answer: data.answer ?? null };
}

/** Stop an NPC (the kill switch). A stopped NPC does nothing. */
export async function stopNpc(id: string): Promise<NpcState> {
  const res = await afetch(`${API}/npcs/${encodeURIComponent(id)}/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const data = (await res.json().catch(() => null)) as NpcResponse | null;
  if (!res.ok || !data?.npc) throw errFrom(res.status, data);
  return data.npc;
}

/** Resume a stopped NPC. */
export async function resumeNpc(id: string): Promise<NpcState> {
  const res = await afetch(`${API}/npcs/${encodeURIComponent(id)}/resume`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const data = (await res.json().catch(() => null)) as NpcResponse | null;
  if (!res.ok || !data?.npc) throw errFrom(res.status, data);
  return data.npc;
}

/** Eternity phase 2c: turn his messages (app inbox + Telegram) off or on. */
export async function setNpcContactMuted(id: string, muted: boolean): Promise<NpcState> {
  const res = await afetch(`${API}/npcs/${encodeURIComponent(id)}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ muted }),
  });
  const data = (await res.json().catch(() => null)) as NpcResponse | null;
  if (!res.ok || !data?.npc) throw errFrom(res.status, data);
  return data.npc;
}

/** Eternity's presence today (phase 2d/2e) — read-only; null when the brain is unreachable. */
export async function getEternityPresence(): Promise<import("@brain/shared").EternityPresence | null> {
  try {
    const res = await afetch(`${API}/npcs/eternity/presence`);
    if (!res.ok) return null;
    const d = (await res.json()) as { presence?: import("@brain/shared").EternityPresence };
    return d?.presence ?? null;
  } catch {
    return null;
  }
}

/** Today's NPC lines (one batched model call per brain per day, cached server-side). Encounter situations only; null when unreachable. */
export async function getNpcScript(): Promise<import("@brain/shared").NpcDayScript | null> {
  try {
    const res = await afetch(`${API}/npcs/script`);
    if (!res.ok) return null;
    const d = (await res.json()) as { script?: import("@brain/shared").NpcDayScript };
    return d?.script ?? null;
  } catch {
    return null;
  }
}

/**
 * Tell the server you met someone or asked them something (docs/specs/npc-mind-foundation-2026-12-28.md). Ids only.
 * Fire-and-forget: talk never waits on it and never fails because of it; a repeat is ignored server-side.
 */
export function reportNpcSeen(id: string, report: KnowsYouReport): void {
  try {
    void afetch(`${API}/npcs/${encodeURIComponent(id)}/seen`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
    }).catch(() => undefined);
  } catch {
    // No network layer at all (an old browser, a test): nothing to record, and talk goes on.
  }
}

/**
 * What a person knows (npc-mind A2): the meetings they were at or heard of, and what they know of you. Null on any
 * failure: talk then simply has nothing extra to say, and no choice appears for it.
 */
export async function getNpcMind(id: string): Promise<NpcMindView | null> {
  try {
    const res = await afetch(`${API}/npcs/${encodeURIComponent(id)}/mind`);
    if (!res.ok) return null;
    const d = (await res.json()) as { mind?: NpcMindView };
    return d?.mind && Array.isArray(d.mind.witnessed) && Array.isArray(d.mind.passedOn) ? d.mind : null;
  } catch {
    return null;
  }
}
