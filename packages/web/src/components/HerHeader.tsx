import { durationWords, scoutPhase, type ScoutView } from "@brain/shared";
import { useEffect, useState, type ReactNode } from "react";
import { scoutActivity } from "../lib/scoutWords.js";

export type HerTab = "talk" | "ship" | "scout" | "hangar";
export const HER_TABS: { id: HerTab; label: string }[] = [
  { id: "talk", label: "Talk" },
  { id: "ship", label: "Ship" },
  { id: "scout", label: "Scout" },
  { id: "hangar", label: "Hangar" },
];

/** What her panel needs besides the chat. The panes are rendered only when their tab is open. */
export interface HerPanes {
  tab: HerTab;
  onTab: (t: HerTab) => void;
  scoutView: ScoutView | null;
  panes: Record<Exclude<HerTab, "talk">, () => ReactNode>;
}

/** What she is doing now, in words, with how far through the leg she is (0..1, null when aboard). */
export function herStatus(view: ScoutView | null, nowMs: number): { text: string; progress: number | null } {
  const doing = scoutActivity(view, nowMs);
  if (!view?.out || !doing) return { text: "With you", progress: null };
  const p = scoutPhase(view.out, nowMs);
  const leg = p.phase === "out" ? `to ${view.out.destinationName}` : p.phase === "there" ? view.out.destinationName : `${durationWords(p.msLeft)} left`;
  return { text: `${doing} · ${leg}`, progress: p.phase === "back" ? 1 - p.at : p.at };
}

export function HerStatusLine({ view }: { view: ScoutView | null }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);
  const s = herStatus(view, nowMs);
  return (
    <span className="her-status">
      <span role="status">{s.text}</span>
      {s.progress !== null && (
        <span className="her-status-track" aria-hidden="true">
          <i style={{ width: `${Math.round(s.progress * 100)}%` }} />
        </span>
      )}
    </span>
  );
}

export function HerTabs({ tab, onTab }: { tab: HerTab; onTab: (t: HerTab) => void }) {
  return (
    <div className="her-tabs" role="tablist" aria-label="Soumaya">
      {HER_TABS.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => onTab(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
