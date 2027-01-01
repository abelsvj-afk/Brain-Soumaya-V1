/** Visitors who book in at the Station (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3). Null on any failure. */
import type { StationVisitorView, VisitorAnswer } from "@brain/shared";
import { API, afetch } from "./http.js";

export const VISITORS_CHANGED = "station:visitors-changed";
export const visitorsChanged = () => window.dispatchEvent(new Event(VISITORS_CHANGED));

export async function getStationVisitors(): Promise<StationVisitorView[] | null> {
  try {
    const res = await afetch(`${API}/station/visitors`);
    return res.ok ? (((await res.json()) as { visitors: StationVisitorView[] }).visitors) : null;
  } catch {
    return null;
  }
}

async function post(path: string, body?: unknown): Promise<StationVisitorView | null> {
  try {
    const res = await afetch(`${API}/station/visitors/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    return res.ok ? (((await res.json()) as { visitor: StationVisitorView }).visitor) : null;
  } catch {
    return null;
  }
}

export const meetStationVisitor = (id: number) => post(`${id}/meet`);
export const answerStationVisitor = (id: number, answer: VisitorAnswer) => post(`${id}/answer`, { answer });
export async function farewellStationVisitor(id: number): Promise<boolean> {
  try {
    return (await afetch(`${API}/station/visitors/${id}/farewell`, { method: "POST" })).ok;
  } catch {
    return false;
  }
}
