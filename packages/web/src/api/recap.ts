/** The Sunday recap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4). */
import type { RecapLatest, WeeklyRecap } from "@brain/shared";
import { API, afetch } from "./http.js";

export async function getLatestRecap(): Promise<RecapLatest | null> {
  try {
    const res = await afetch(`${API}/recap/latest`);
    return res.ok ? ((await res.json()) as RecapLatest) : null;
  } catch {
    return null;
  }
}

export async function getRecapWeek(week: string): Promise<WeeklyRecap | null> {
  try {
    const res = await afetch(`${API}/recap?week=${encodeURIComponent(week)}`);
    return res.ok ? ((await res.json()) as WeeklyRecap) : null;
  } catch {
    return null;
  }
}

export async function listRecapWeeks(): Promise<{ weekStart: string; seen: boolean }[]> {
  try {
    const res = await afetch(`${API}/recap/weeks`);
    return res.ok ? ((await res.json()) as { weeks: { weekStart: string; seen: boolean }[] }).weeks : [];
  } catch {
    return [];
  }
}

export async function markRecapSeen(week: string): Promise<void> {
  try {
    await afetch(`${API}/recap/${encodeURIComponent(week)}/seen`, { method: "POST" });
  } catch {
    /* it will show as new once more; harmless */
  }
}
