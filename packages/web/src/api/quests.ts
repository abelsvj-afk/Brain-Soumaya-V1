import type { DailyQuests } from "@brain/shared";
import { API, afetch } from "./http.js";

const CHANGED = "brain-quests-changed";
/** Call after work that can finish a card, so the ones on screen read again. */
export const questsChanged = () => void window.dispatchEvent(new Event(CHANGED));
/** Runs `load` whenever the cards may have changed. Returns the unsubscribe. */
export function onQuestsChanged(load: () => void): () => void {
  const events = [CHANGED, "brain-memory-added"];
  for (const e of events) window.addEventListener(e, load);
  return () => {
    for (const e of events) window.removeEventListener(e, load);
  };
}

/** Today's cards, or null when they couldn't be read. */
async function call(path: string, init?: RequestInit): Promise<DailyQuests | null> {
  try {
    const res = await afetch(`${API}/quests${path}`, init);
    const body = res.ok ? ((await res.json()) as DailyQuests) : null;
    return Array.isArray(body?.quests) ? body : null;
  } catch {
    return null;
  }
}

export const getQuests = () => call("");
export const answerScoutFind = (tripId: string, keep: boolean) =>
  call("/scout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tripId, keep }),
  });
