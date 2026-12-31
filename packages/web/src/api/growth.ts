/** Lumen and her stats (docs/specs/lumen-and-her-stats-2026-12-31.md). */
import type { GrowthView, SoumayaStat } from "@brain/shared";
import { API, afetch } from "./http.js";

export interface GrowthResult {
  view: GrowthView | null;
  /** The server's reason in words, when it refused. */
  refused: string | null;
}

async function call(path: string, body?: unknown): Promise<GrowthResult> {
  try {
    const res = await afetch(`${API}/soumaya${path}`, body === undefined ? undefined : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as (GrowthView & { error?: string; growth?: GrowthView }) | null;
    if (res.ok) return { view: json, refused: null };
    return { view: json?.growth ?? null, refused: json?.error ?? "That didn't work. Try again." };
  } catch {
    return { view: null, refused: "Couldn't reach the server." };
  }
}

export const getGrowth = () => call("/growth");
export const raiseStat = (stat: SoumayaStat, fromLevel: number) => call(`/stats/${stat}/raise`, { fromLevel });
export const undoStat = (stat: SoumayaStat) => call(`/stats/${stat}/undo`, {});
