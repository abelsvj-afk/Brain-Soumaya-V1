/** Traces of her (docs/specs/traces-of-her-2026-12-30.md). */
import type { MemoryTrace, TraceCollected, TraceKept, TraceLineKept } from "@brain/shared";
import { API, afetch } from "./http.js";

async function ask<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await afetch(`${API}/traces${path}`, init);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Null when they could not be read; the galaxy then shows none. */
export const getTraces = async () => (await ask<{ traces: MemoryTrace[] }>(""))?.traces ?? null;
export const getTracesKept = async () => (await ask<{ kept: TraceKept[] }>("/kept"))?.kept ?? null;
export const collectTrace = (id: number) => ask<TraceCollected>(`/${id}/collect`, { method: "POST" });
export const dismissTrace = async (id: number) => (await ask<{ ok: true }>(`/${id}/dismiss`, { method: "POST" })) !== null;
export const keepTraceLine = (id: number, text: string) =>
  ask<TraceLineKept>(`/${id}/line`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
