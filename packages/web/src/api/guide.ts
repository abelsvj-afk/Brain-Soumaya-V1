import type { GuideFacts } from "@brain/shared";
import { API, afetch } from "./http.js";

/** What this brain holds, for "What next?". Null when it can't be read: the panel then says so. */
export async function getGuideFacts(): Promise<GuideFacts | null> {
  try {
    const res = await afetch(`${API}/guide`);
    if (!res.ok) return null;
    const d = (await res.json()) as GuideFacts;
    return Array.isArray(d.finds) && Array.isArray(d.roads) ? d : null;
  } catch {
    return null;
  }
}
