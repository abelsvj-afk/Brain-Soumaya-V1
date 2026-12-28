import { useEffect, useState } from "react";
import type { ScoutTrip, ScoutView } from "@brain/shared";
import { getScout, setScoutStopped } from "../api/scout.js";

const when = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const line = (t: ScoutTrip): string =>
  `${when(t.departedAt)} · ${t.destinationName}${t.reached ? "" : " (called back on the way)"} — ${t.reason}`;

export default function ScoutSection() {
  const [view, setView] = useState<ScoutView | null>(null);
  useEffect(() => {
    let alive = true;
    void getScout().then((v) => alive && setView(v));
    return () => {
      alive = false;
    };
  }, []);
  if (!view) return null;
  return (
    <section className="settings-section scout-section">
      <h3>✦ Her scouting</h3>
      <p>
        While you are away she can slip out as a small scout to a world you have visited, and come back when you do. It
        never uses your fuel or moves your ship.
      </p>
      {!view.hasSomewhereToGo && <p>Visit a world first; she only goes where you have been.</p>}
      <button type="button" onClick={() => void setScoutStopped(!view.stopped).then((v) => v && setView(v))}>
        {view.stopped ? "Let her scout" : "Stop her scouting"}
      </button>
      {view.trips.length > 0 ? (
        <ul>
          {view.trips.map((t) => (
            <li key={t.departedAt}>{line(t)}</li>
          ))}
        </ul>
      ) : (
        <p>No trips yet.</p>
      )}
    </section>
  );
}
