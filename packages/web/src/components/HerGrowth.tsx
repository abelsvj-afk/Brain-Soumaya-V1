/**
 * Her stat screen: Lumen, her five stats and her three skills (docs/specs/lumen-and-her-stats-2026-12-31.md §6).
 * Every value is in words as well as marks; Raise is one tap (Lumen is earned, never bought) with a short Undo.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { SKILL_NAMES, STAT_ABOUT, STAT_MAX_LEVEL, STAT_NAMES, rankName, type GrowthView, type SoumayaStat } from "@brain/shared";
import { getGrowth, raiseStat, undoStat } from "../api/growth.js";
import { LUMEN_CHANGED } from "../hooks/useLumen.js";

/** Tell the HUD readout what her Lumen is now. */
const announce = (lumen: number) => window.dispatchEvent(new CustomEvent(LUMEN_CHANGED, { detail: lumen }));

/** The Undo shows this long (the server keeps the window open a little longer). */
const UNDO_SHOWN_MS = 5000;

function Pips({ level }: { level: number }) {
  return (
    <span className="growth-pips" aria-hidden="true">
      {Array.from({ length: STAT_MAX_LEVEL }, (_, i) => (
        <span key={i} className={i < level ? "on" : ""}>{i < level ? "◆" : "◇"}</span>
      ))}
    </span>
  );
}

export function HerGrowth() {
  const [view, setView] = useState<GrowthView | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<SoumayaStat | null>(null);
  const [raised, setRaised] = useState<SoumayaStat | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void getGrowth().then((r) => {
      if (!alive) return;
      if (r.view) setView(r.view);
      else setFailed(true);
    });
    return () => {
      alive = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  const raise = useCallback(async (stat: SoumayaStat, fromLevel: number) => {
    setBusy(true);
    setNote(null);
    const r = await raiseStat(stat, fromLevel);
    setBusy(false);
    if (r.view) {
      setView(r.view);
      announce(r.view.lumen);
    }
    if (r.refused) {
      setNote(r.refused);
      return;
    }
    setRaised(stat);
    setUndo(stat);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setUndo(null);
      setRaised(null);
    }, UNDO_SHOWN_MS);
  }, []);

  const takeBack = useCallback(async (stat: SoumayaStat) => {
    window.clearTimeout(timer.current);
    setUndo(null);
    setRaised(null);
    const r = await undoStat(stat);
    if (r.view) {
      setView(r.view);
      announce(r.view.lumen);
    }
    setNote(r.refused ? r.refused : `${STAT_NAMES[stat]} is back where it was.`);
  }, []);

  if (failed) return <p className="growth-note">Her growth couldn't be loaded. Try again in a moment.</p>;
  if (!view) return <p className="growth-note">Reading her light…</p>;

  return (
    <div className="her-growth">
      <p className="growth-lumen">
        <span className="growth-lumen-mark" aria-hidden="true">✦</span> <strong>{view.lumen}</strong> Lumen
      </p>
      <p className="growth-how">
        She gathers Lumen from your first memory each day, from each trip she comes home from (more when she brings something
        back), and from streaks of 7, 30, 100 and 365 days. It can't be bought, and it never fades.
      </p>
      <p className="growth-how growth-budget">
        <strong>
          {view.budget.used} of {view.budget.total}
        </strong>{" "}
        levels placed. Her light holds {view.budget.total} in all, so raising one stat means leaving another low. A level
        placed stays.
      </p>
      <ul className="growth-stats">
        {view.stats.map((s) => {
          const full = view.budget.used >= view.budget.total;
          const reason = !s.raisable
            ? "Opens with expeditions"
            : s.nextCost === null
              ? "At its highest level"
              : full
                ? `All ${view.budget.total} levels are placed`
                : view.lumen < s.nextCost
                  ? `Needs ${s.nextCost - view.lumen} more Lumen`
                  : null;
          return (
            <li key={s.stat} className={raised === s.stat ? "growth-stat raised" : "growth-stat"}>
              <div className="growth-stat-head">
                <strong>{STAT_NAMES[s.stat]}</strong>
                <span className="growth-level">
                  Level {s.level} of {STAT_MAX_LEVEL} <Pips level={s.level} />
                </span>
              </div>
              <p className="growth-about">{STAT_ABOUT[s.stat]}</p>
              <p className="growth-effect">{s.effect}</p>
              <div className="growth-actions">
                {undo === s.stat ? (
                  <button type="button" className="growth-undo" onClick={() => void takeBack(s.stat)}>
                    Undo
                  </button>
                ) : (
                  <button
                    type="button"
                    className="growth-raise"
                    disabled={busy || reason !== null}
                    aria-describedby={reason ? `growth-why-${s.stat}` : undefined}
                    onClick={() => void raise(s.stat, s.level)}
                  >
                    {s.nextCost === null || !s.raisable ? "Raise" : `Raise · ${s.nextCost} Lumen`}
                  </button>
                )}
                {reason && undo !== s.stat && (
                  <span id={`growth-why-${s.stat}`} className="growth-why">
                    {reason}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {note && (
        <p className="growth-note" role="status">
          {note}
        </p>
      )}
      <h4 className="growth-skills-title">Her skills</h4>
      <p className="growth-how">Learned from your habits, one day at a time. Lumen never buys a rank.</p>
      <ul className="growth-skills">
        {view.skills.map((k) => (
          <li key={k.skill}>
            <strong>{SKILL_NAMES[k.skill]}</strong> · {rankName(k.rank)} · {k.days} {k.days === 1 ? "day" : "days"}
            <span className="growth-next">{k.next}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
