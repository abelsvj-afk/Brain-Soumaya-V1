import type { ScoutTrip, ScoutView } from "@brain/shared";
import { API, afetch } from "./http.js";

async function call<T>(path: string, body?: unknown): Promise<T | null> {
  try {
    const res = await afetch(`${API}/scout${path}`, body === undefined ? undefined : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const getScout = () => call<ScoutView>("");
export const sendScoutErrand = (id: string) =>
  call<{ view: ScoutView; refused: "out" | "stopped" | "closed" | "elsewhere" | null }>("/errand", { id });
export const dismissScoutFind = (tripId: string) => call<ScoutView>("/dismiss", { tripId });
export const reportScoutSeen = () => call<{ returned: ScoutTrip | null }>("/seen", {});
export const setScoutStopped = (stopped: boolean) => call<ScoutView>("/stop", { stopped });
export const reportScoutHere = (world: string) => call<{ recorded: boolean }>("/here", { world });
export interface RecallResult {
  view: ScoutView;
  refused: "aboard" | "price" | "fuel" | null;
}
export const recallScout = (body: { mode: "fly" } | { mode: "teleport"; maxFuel: number }) =>
  call<RecallResult>("/recall", body);
export const sendScout = (destination: string) =>
  call<{ view: ScoutView; refused: "out" | "stopped" | "closed" | null }>("/send", { destination });
