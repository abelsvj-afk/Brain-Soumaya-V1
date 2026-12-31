/** Who Soumaya stands with (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2). Null when it couldn't be read. */
import type { SoumayaFactionView } from "@brain/shared";
import { API, afetch } from "./http.js";

export async function getSoumayaFaction(): Promise<SoumayaFactionView | null> {
  try {
    const res = await afetch(`${API}/soumaya/faction`);
    return res.ok ? ((await res.json()) as SoumayaFactionView) : null;
  } catch {
    return null;
  }
}
