/**
 * Who she stands with, and the gift that is on (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2, §2b, §2e).
 * A living crest card: the faction's crest moves, motes of its light drift, each gift has a thread of light running
 * to her ship, and a fading gift sits inside an ember ring that burns down with the days. A reflection, never a
 * verdict: it says where her loyalty went, not what kind of person wrote the memories. Shape and name always carry
 * the meaning; colour only washes the card. Everything holds still under reduced motion (index.css).
 */
import { useEffect, useState, type CSSProperties } from "react";
import { FACTIONS, FACTION_MIN_STAY_DAYS, type FactionId, type SoumayaFactionView } from "@brain/shared";
import { getSoumayaFaction } from "../api/faction.js";
import { FactionCrest, FiveListening } from "./FactionCrest.js";

const colorOf = (id: FactionId) => FACTIONS.find((f) => f.id === id)?.color ?? "#b9c0e6";
const taglineOf = (id: FactionId) => FACTIONS.find((f) => f.id === id)?.tagline ?? "";
const SEEN_KEY = "soumaya.factionSeen";

function dayWords(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString(undefined, { day: "numeric", month: "long", timeZone: "UTC" });
}

/** An ember ring around a small crest: the arc left is the days left of the fade. */
function EmberRing({ faction, daysLeft }: { faction: FactionId; daysLeft: number }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const left = Math.max(0, Math.min(1, daysLeft / FACTION_MIN_STAY_DAYS));
  return (
    <span className="faction-ember" style={{ "--fc": colorOf(faction) } as CSSProperties}>
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r={r} className="ember-track" />
        <circle cx="24" cy="24" r={r} className="ember-arc" strokeDasharray={`${c * left} ${c}`} transform="rotate(-90 24 24)" />
      </svg>
      <FactionCrest faction={faction} size={26} />
    </span>
  );
}

export function HerFaction() {
  const [view, setView] = useState<SoumayaFactionView | null | undefined>(undefined);
  const [drawIn, setDrawIn] = useState(false);
  useEffect(() => {
    let alive = true;
    void getSoumayaFaction().then((v) => {
      if (!alive) return;
      setView(v);
      // Taking a place: the crest draws itself in the first time this device sees her with a new faction.
      if (v?.faction) {
        const key = `${v.faction.id}:${v.faction.since}`;
        try {
          if (localStorage.getItem(SEEN_KEY) !== key) {
            setDrawIn(true);
            localStorage.setItem(SEEN_KEY, key);
          }
        } catch {
          /* private mode: no drawing-in, nothing lost */
        }
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  if (view === undefined) return null;
  if (view === null) return <p className="faction-note">Who she stands with couldn't be read just now.</p>;
  if (!view.faction)
    return (
      <section className="her-faction unaligned" aria-label="Who she stands with">
        <span className="faction-motes" aria-hidden="true" />
        <FiveListening size={60} />
        <div className="faction-body">
          <p className="faction-kicker">The five are listening</p>
          <p className="faction-text">
            {view.reflect
              ? "She stands with no faction yet. As your memories lean one way, she will take a place with the people they draw."
              : "She stands with no faction: the Society's reflection is off, so nothing is read from your memories."}
          </p>
        </div>
      </section>
    );

  const f = view.faction;
  const [full, ...fading] = view.gifts;
  return (
    <section
      className={drawIn ? "her-faction oath" : "her-faction"}
      style={{ "--fc": colorOf(f.id) } as CSSProperties}
      aria-label="Who she stands with"
    >
      <span className="faction-motes" aria-hidden="true" />
      <FactionCrest faction={f.id} size={64} drawIn={drawIn} />
      <div className="faction-body">
        <p className="faction-kicker">She stands with</p>
        <p className="faction-name">
          <strong>{f.name}</strong>
        </p>
        <p className="faction-text">
          {taglineOf(f.id)} Since {dayWords(f.since)}.
        </p>
        {full && (
          <p className="faction-gift">
            <span className="gift-thread" aria-hidden="true" />
            <span className="gift-mark" aria-hidden="true">✦</span> {full.words}.
          </p>
        )}
        {fading.map((g) => (
          <div key={g.faction} className="faction-fading">
            <EmberRing faction={g.faction} daysLeft={g.fadingDaysLeft ?? 0} />
            <p className="faction-text">
              {g.name}, fading · {g.fadingDaysLeft} {g.fadingDaysLeft === 1 ? "day" : "days"} left: {g.words.toLowerCase()}.
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
