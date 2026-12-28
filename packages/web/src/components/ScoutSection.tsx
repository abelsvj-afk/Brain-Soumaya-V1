import { useEffect, useState } from "react";
import type { ScoutTrip, ScoutView } from "@brain/shared";
import { TRANSIT_MS } from "./TravelPanel.js";
import { getScout, setScoutStopped } from "../api/scout.js";

const when = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const line = (t: ScoutTrip): string =>
  `${when(t.departedAt)} · ${t.destinationName}${t.reached ? "" : ` (called back ${Math.round(t.progress * 100)}% of the way)`} — ${t.reason}`;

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
      <p>
        Without the ship she is small and slow: hours to cross what your ship warps in {TRANSIT_MS.warp / 1000} seconds.
      </p>
      {!view.hasSomewhereToGo && <p>Visit a world first; she only goes where you have been.</p>}
      <button type="button" onClick={() => void setScoutStopped(!view.stopped).then((v) => v && setView(v))}>
        {view.stopped ? "Let her scout" : "Stop her scouting"}
      </button>
      {view.trips.length > 0 ? (
        <ul>
          {view.trips.map((t) => (
            <li key={t.departedAt}>
              {line(t)}
              {t.saw.length > 0 && <div>She saw: {t.saw.slice(0, 6).join(" ")}</div>}
            </li>
          ))}
        </ul>
      ) : (
        <p>No trips yet.</p>
      )}
      <p role={view.lastCheck?.failed ? "alert" : undefined}>
        {!view.lastCheck
          ? "Not checked since the app was last updated."
          : view.lastCheck.failed
            ? `Her last check failed (${when(view.lastCheck.at)}).`
            : `Last checked ${when(view.lastCheck.at)}.`}
      </p>
      {view.together.length > 0 && (
        <>
          <h4>Seen together</h4>
          <ul>
            {Object.entries(
              view.together.reduce<Record<string, string[]>>((by, s) => {
                (by[`${when(s.seenAt)} · ${s.worldName}`] ??= []).push(s.line);
                return by;
              }, {}),
            ).map(([moment, lines]) => (
              <li key={moment}>
                {moment}: {lines.join(" ")}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
