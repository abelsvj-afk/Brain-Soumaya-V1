/** Who is booking in or waiting (step 3b). Re-read every few minutes, on focus, and whenever an act may have kept a favour. */
import { useCallback, useEffect, useState } from "react";
import type { StationVisitorView } from "@brain/shared";
import { getStationVisitors, VISITORS_CHANGED } from "../api/stationVisitors.js";

const EVERY_MS = 5 * 60_000;

export function useStationVisitors(spaceId: string | null) {
  const [visitors, setVisitors] = useState<StationVisitorView[]>([]);
  const reload = useCallback(async () => {
    if (!spaceId) return setVisitors([]);
    const v = await getStationVisitors();
    if (v) setVisitors(v);
  }, [spaceId]);
  useEffect(() => {
    void reload();
    const t = window.setInterval(() => void reload(), EVERY_MS);
    const on = () => void reload();
    window.addEventListener(VISITORS_CHANGED, on);
    window.addEventListener("focus", on);
    return () => {
      window.clearInterval(t);
      window.removeEventListener(VISITORS_CHANGED, on);
      window.removeEventListener("focus", on);
    };
  }, [reload]);
  return { visitors, reload };
}

/** Words for the Observatory row: who is here, who is still booking in. Null when nobody is. */
export function visitorWords(visitors: readonly StationVisitorView[], nowMs = Date.now()): { title: string; sub: string } | null {
  const waiting = visitors.filter((v) => v.state === "waiting");
  const inside = visitors.filter((v) => v.state === "met" || v.state === "taken");
  const booking = visitors.filter((v) => v.state === "booking");
  const kept = visitors.filter((v) => v.state === "kept");
  if (waiting.length) {
    const v = waiting[0]!;
    const more = waiting.length > 1 ? ` and ${waiting.length - 1} more` : "";
    return { title: `⚓ ${v.name}, ${v.title}${more}, waiting at “${v.memory?.label ?? "a memory"}”`, sub: `Cleared through the Waystation. Go and meet them — they'll wait as long as it takes.` };
  }
  if (kept.length) return { title: `✦ ${kept[0]!.name} wants to thank you`, sub: "Say goodbye before they fly home." };
  if (inside.length) {
    const v = inside[0]!;
    return { title: `⚓ ${v.name} is still at “${v.memory?.label ?? "a memory"}”`, sub: v.state === "taken" ? "You took up their favour. It's done when you do it in the app." : "You met them. They're waiting on your answer." };
  }
  if (booking.length) {
    const v = booking[0]!;
    const h = Math.max(1, Math.round((Date.parse(v.clearedAt) - nowMs) / 3_600_000));
    return { title: `⚓ A ship is booking in at the Waystation`, sub: `Someone of ${v.factionName} heard your galaxy. Her scouts clear them in about ${h} hour${h === 1 ? "" : "s"}.` };
  }
  return null;
}
