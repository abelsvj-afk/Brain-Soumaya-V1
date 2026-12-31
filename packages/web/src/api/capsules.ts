/** Time capsules: what you set down in the Quiet (docs/specs/time-capsules-2026-12-31.md). */
import type { CapsuleListed, CapsuleRead, CapsuleSealBody, CapsuleSealed, CapsuleWaiting, CapsuleWhen, TraceLineKept } from "@brain/shared";
import { API, afetch } from "./http.js";

type Answer<T> = { ok: true; value: T } | { ok: false; error: string };

async function ask<T>(path: string, init?: RequestInit): Promise<Answer<T>> {
  try {
    const res = await afetch(`${API}/capsules${path}`, init);
    if (res.ok) return { ok: true, value: (await res.json()) as T };
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, error: res.status === 409 && body?.error ? body.error : "That didn't go through. Try again." };
  } catch {
    return { ok: false, error: "That didn't go through. Try again." };
  }
}

const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Null when they could not be read. */
/** What she holds, and the brain's own today (its time zone, not this device's), which every date choice counts from. */
export const listCapsules = async () => {
  const r = await ask<{ capsules: CapsuleListed[]; today?: string }>("");
  return r.ok ? { capsules: r.value.capsules, today: r.value.today ?? null } : null;
};
export const capsulesWaiting = async () => {
  const r = await ask<{ waiting: CapsuleWaiting[] }>("/waiting");
  return r.ok ? r.value.waiting : null;
};
export const sealCapsule = (body: CapsuleSealBody) => ask<CapsuleSealed>("", json("POST", body));
export const moveCapsule = (id: number, when: CapsuleWhen) => ask<{ ok: true }>(`/${id}`, json("PATCH", { when }));
export const openCapsuleNow = (id: number) => ask<{ ok: true }>(`/${id}/open-now`, { method: "POST" });
export const throwCapsuleAway = (id: number) => ask<{ ok: true }>(`/${id}`, { method: "DELETE" });
export const readCapsule = async (id: number) => {
  const r = await ask<CapsuleRead>(`/${id}/read`, { method: "POST" });
  return r.ok ? r.value : null;
};
export const keepCapsuleLine = async (id: number, text: string) => {
  const r = await ask<TraceLineKept>(`/${id}/line`, json("POST", { text }));
  return r.ok ? r.value : null;
};

/** Anything that changes what is set down tells the rest of the app (the Observatory line, the Book page) to look again. */
export const CAPSULES_CHANGED = "soumaya:capsules-changed";
export const capsulesChanged = () => window.dispatchEvent(new Event(CAPSULES_CHANGED));
