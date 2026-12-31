/**
 * Who she stands with, and the gift that is on (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2, §2b).
 * A reflection, never a verdict: it says where her loyalty went, not what kind of person wrote the memories.
 * Each faction is named in words with its sigil; colour is never the only mark.
 */
import { useEffect, useState } from "react";
import type { SoumayaFactionView } from "@brain/shared";
import { getSoumayaFaction } from "../api/faction.js";

const SIGIL: Record<string, string> = { choir: "♪", "open-hand": "✋", ledger: "⚖", undertow: "≋", wardens: "⛨" };

function dayWords(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString(undefined, { day: "numeric", month: "long", timeZone: "UTC" });
}

export function HerFaction() {
  const [view, setView] = useState<SoumayaFactionView | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void getSoumayaFaction().then((v) => alive && setView(v));
    return () => {
      alive = false;
    };
  }, []);
  if (view === undefined) return null;
  if (view === null) return <p className="faction-note">Who she stands with couldn't be read just now.</p>;
  if (!view.reflect)
    return <p className="faction-note">She stands with no faction: the Society's reflection is off, so nothing is read from your memories.</p>;
  if (!view.faction)
    return (
      <p className="faction-note">
        She stands with no faction yet. As your memories lean one way, she will take a place with the people they draw.
      </p>
    );
  return (
    <section className="her-faction" aria-label="Who she stands with">
      <p className="faction-line">
        <span className="faction-sigil" aria-hidden="true">{SIGIL[view.faction.id] ?? "⚑"}</span> She stands with{" "}
        <strong>{view.faction.name}</strong>, since {dayWords(view.faction.since)}.
      </p>
      <ul className="faction-gifts">
        {view.gifts.map((g) => (
          <li key={g.faction} className={g.fadingDaysLeft === null ? "faction-gift" : "faction-gift fading"}>
            <span aria-hidden="true">{SIGIL[g.faction] ?? "⚑"}</span>{" "}
            {g.fadingDaysLeft === null ? (
              <>{g.words}.</>
            ) : (
              <>
                {g.name}, fading · {g.fadingDaysLeft} {g.fadingDaysLeft === 1 ? "day" : "days"} left: {g.words.toLowerCase()}.
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
