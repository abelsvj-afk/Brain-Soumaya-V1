import { API, afetch } from "../api/http.js";

/**
 * CONT-9: server backing for achievement/Codex progress.
 *
 * The `stat.*` counters, the earned-achievement set (`brain.achv.<spaceId>`)
 * and the seen-types set used to live ONLY in this device's localStorage —
 * progress made on the phone was invisible on desktop, and clearing site
 * data wiped it. Now localStorage is a CACHE: reads stay synchronous off
 * it (render never waits on the network), writes go write-through to the
 * per-space server record (`/api/progress`), and `hydrateProgress` merges
 * the server record into the cache on load.
 *
 * Merge rule (counters only grow, achievements are only ever earned):
 * counters take the per-key MAX, the earned set unions (a known unlock
 * timestamp wins over `null`; the first known timestamp is never
 * rewritten), typesSeen unions — so neither device's progress is lost.
 */
export interface ProgressSnapshot {
  counters: Record<string, number>;
  earned: Record<string, string | null>;
  typesSeen: string[];
}

/** The counter names written across the app (the `<name>` in `stat.<name>.<spaceId>`). */
export const STAT_COUNTERS = [
  "beacons_deployed",
  "travel_hops",
  "memories_tended",
  "lenses_made",
  "commissions",
] as const;

const statKey = (name: string, spaceId: string) => `stat.${name}.${spaceId}`;
const achvKeyFor = (spaceId: string) => `brain.achv.${spaceId}`;
const typesSeenKey = (spaceId: string) => `stat.types_seen.${spaceId}`;

function parseEarned(raw: string | null): Record<string, string | null> {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (Array.isArray(v)) {
      const out: Record<string, string | null> = {};
      for (const id of v) if (typeof id === "string") out[id] = null;
      return out;
    }
    if (v && typeof v === "object") {
      const out: Record<string, string | null> = {};
      for (const [id, at] of Object.entries(v as Record<string, unknown>)) {
        out[id] = typeof at === "string" ? at : null;
      }
      return out;
    }
  } catch { /* fall through */ }
  return {};
}

/** Read the local cache as a snapshot (synchronous — the render read path). */
export function readLocalProgress(spaceId: string): ProgressSnapshot {
  const counters: Record<string, number> = {};
  let earned: Record<string, string | null> = {};
  let typesSeen: string[] = [];
  try {
    for (const name of STAT_COUNTERS) {
      const v = parseInt(localStorage.getItem(statKey(name, spaceId)) || "0", 10);
      if (v > 0) counters[name] = v;
    }
    earned = parseEarned(localStorage.getItem(achvKeyFor(spaceId)));
    const seen: unknown = JSON.parse(localStorage.getItem(typesSeenKey(spaceId)) || "[]");
    if (Array.isArray(seen)) typesSeen = seen.filter((t): t is string => typeof t === "string");
  } catch { /* storage unavailable — empty snapshot */ }
  return { counters, earned, typesSeen };
}

/** Pure merge under the CONT-9 rule (mirrors the server's mergeProgress). */
export function mergeProgressSnapshots(a: ProgressSnapshot, b: ProgressSnapshot): ProgressSnapshot {
  const counters: Record<string, number> = { ...a.counters };
  for (const [k, v] of Object.entries(b.counters)) {
    if (typeof v === "number" && Number.isFinite(v)) counters[k] = Math.max(counters[k] ?? 0, v);
  }
  const earned: Record<string, string | null> = { ...a.earned };
  for (const [id, at] of Object.entries(b.earned)) {
    if (!(id in earned)) earned[id] = at ?? null;
    else if (earned[id] === null && at) earned[id] = at;
  }
  return { counters, earned, typesSeen: [...new Set([...a.typesSeen, ...b.typesSeen])] };
}

/** Write a snapshot into the local cache (only positive counters are stored). */
export function writeLocalProgress(spaceId: string, snap: ProgressSnapshot): void {
  try {
    for (const name of STAT_COUNTERS) {
      const v = snap.counters[name] ?? 0;
      if (v > 0) localStorage.setItem(statKey(name, spaceId), String(v));
    }
    localStorage.setItem(achvKeyFor(spaceId), JSON.stringify(snap.earned));
    localStorage.setItem(typesSeenKey(spaceId), JSON.stringify(snap.typesSeen));
  } catch { /* storage unavailable — server copy still holds the progress */ }
}

async function fetchServerProgress(): Promise<ProgressSnapshot | null> {
  try {
    const res = await afetch(`${API}/progress`);
    if (!res.ok) return null;
    const d: unknown = await res.json().catch(() => null);
    if (!d || typeof d !== "object") return null;
    const o = d as Record<string, unknown>;
    const snap: ProgressSnapshot = { counters: {}, earned: {}, typesSeen: [] };
    if (o.counters && typeof o.counters === "object") {
      for (const [k, v] of Object.entries(o.counters as Record<string, unknown>)) {
        if (typeof v === "number" && Number.isFinite(v) && v >= 0) snap.counters[k] = Math.floor(v);
      }
    }
    if (o.earned && typeof o.earned === "object") {
      for (const [id, at] of Object.entries(o.earned as Record<string, unknown>)) {
        snap.earned[id] = typeof at === "string" ? at : null;
      }
    }
    if (Array.isArray(o.typesSeen)) snap.typesSeen = o.typesSeen.filter((t): t is string => typeof t === "string");
    return snap;
  } catch {
    return null;
  }
}

/**
 * Write-through sync: send the local snapshot; the server merges it
 * (max/union) with progress from other devices and returns the merged
 * result, which replaces the cache. Fire-and-forget safe — every failure
 * leaves the local cache exactly as it was.
 */
export async function pushProgress(spaceId: string): Promise<void> {
  try {
    const res = await afetch(`${API}/progress`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(readLocalProgress(spaceId)),
    });
    if (!res.ok) return;
    const merged = (await res.json().catch(() => null)) as ProgressSnapshot | null;
    if (merged && typeof merged === "object") {
      writeLocalProgress(spaceId, mergeProgressSnapshots(readLocalProgress(spaceId), merged));
    }
  } catch { /* offline — the cache keeps the progress until the next sync */ }
}

const hydratedSpaces = new Set<string>();

/**
 * Hydrate the local cache from the server record once per space per page
 * load: fetch, merge into the cache (max/union), then push the merged
 * result back so the server also learns this device's local-only progress.
 */
export async function hydrateProgress(spaceId: string): Promise<void> {
  if (hydratedSpaces.has(spaceId)) return;
  hydratedSpaces.add(spaceId);
  const server = await fetchServerProgress();
  if (server) writeLocalProgress(spaceId, mergeProgressSnapshots(readLocalProgress(spaceId), server));
  await pushProgress(spaceId);
}

/**
 * The one shared counter increment (CONT-9 write path): bump the local
 * cache synchronously (readers/render see it immediately), then write
 * through to the server record in the background.
 */
export function incrementStat(name: string, spaceId: string, by = 1): number {
  let next = by;
  try {
    next = (parseInt(localStorage.getItem(statKey(name, spaceId)) || "0", 10) || 0) + by;
    localStorage.setItem(statKey(name, spaceId), String(next));
  } catch { /* storage unavailable — the server push below still carries it */ }
  void pushProgress(spaceId);
  return next;
}

/** Record newly seen memory types locally + write-through (CONT-9). */
export function recordTypesSeen(spaceId: string, types: Iterable<string>): void {
  try {
    const seen = new Set<string>(JSON.parse(localStorage.getItem(typesSeenKey(spaceId)) || "[]") as string[]);
    let changed = false;
    for (const t of types) if (t && !seen.has(t)) { seen.add(t); changed = true; }
    if (!changed) return;
    localStorage.setItem(typesSeenKey(spaceId), JSON.stringify([...seen]));
  } catch { return; }
  void pushProgress(spaceId);
}
