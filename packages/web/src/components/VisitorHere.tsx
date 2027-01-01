/**
 * In a memory's details: someone who booked in is waiting at it (step 3b). One plain line and a Meet button; the faction's
 * crest turns beside the name. Opening the meeting is the app's job (App listens for OPEN_VISITOR), so no prop is drilled.
 */
import type { CSSProperties } from "react";
import { FACTIONS } from "@brain/shared";
import { useStationVisitors } from "../hooks/useStationVisitors.js";
import { FactionCrest } from "./FactionCrest.js";

export const OPEN_VISITOR = "station:open-visitor";

export function VisitorHere({ nodeId, spaceId }: { nodeId: number; spaceId: string | null }) {
  const { visitors } = useStationVisitors(spaceId);
  const v = visitors.find((x) => x.memory?.id === nodeId && x.state !== "booking" && x.state !== "home");
  if (!v) return null;
  const color = FACTIONS.find((f) => f.id === v.faction)?.color ?? "#b9c0e6";
  const words =
    v.state === "waiting" ? `${v.name}, ${v.title}, is waiting here` : v.state === "kept" ? `${v.name} wants to thank you` : `${v.name} is still here`;
  return (
    <button
      type="button"
      className="visitor-here"
      style={{ "--fc": color } as CSSProperties}
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_VISITOR, { detail: v.id }))}
    >
      <FactionCrest faction={v.faction} size={28} />
      <span>{words}</span>
      <span className="vh-go">{v.state === "waiting" ? "Meet" : "Talk"}</span>
    </button>
  );
}
