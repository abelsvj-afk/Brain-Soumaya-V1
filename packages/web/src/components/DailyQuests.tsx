import { useCallback, useEffect, useState } from "react";
import type { DailyQuest, DailyQuests as Quests } from "@brain/shared";
import { answerScoutFind, getQuests, onQuestsChanged } from "../api/quests.js";
import { pushToast } from "./Toasts.js";

const ICON: Record<DailyQuest["kind"], string> = { recall: "🧠", warm: "❄️", scout: "◆", connect: "🪐", memory: "✍️" };

/** A visitor's favour in a card's slot (step 3b): their ask, signed with their name. */
function favourLabel(q: DailyQuest, who: string): string {
  const name = q.name ? `“${q.name}”` : "a memory";
  if (q.done) return `${who}'s favour is kept`;
  switch (q.kind) {
    case "recall":
      return `${who} asked: look back at ${name}`;
    case "warm":
      return `${who} asked: warm ${name}`;
    case "connect":
      return `${who} asked: link ${name} to another memory`;
    default:
      return `${who} asked: write a line about ${name}`;
  }
}

function label(q: DailyQuest): string {
  if (q.askedBy) return favourLabel(q, q.askedBy.name);
  const name = q.name ? `“${q.name}”` : "a memory";
  switch (q.kind) {
    case "recall":
      return q.done ? "Recalled a memory today" : "Recall a memory that's due";
    case "warm":
      return q.done ? `${name} is warm again` : `Warm ${name} before it goes cold`;
    case "connect":
      return q.done ? `${name} is linked` : `Link ${name} to another memory`;
    case "scout":
      return q.done ? "Read what her scout brought back" : `Her scout brought back: ${q.find?.line ?? "something"}`;
    case "memory":
      return q.done ? "Added a memory today" : "Add one quick memory";
  }
}

/**
 * Today's cards, in the Observatory and the Progress tab. The server chooses them, finishes them and pays them
 * (server/src/quests/daily.ts), so every device shows the same three.
 */
export function DailyQuests({
  onFocus,
  onCapture,
  onReview,
  refreshKey,
}: {
  onFocus: (id: number) => void;
  onCapture?: () => void;
  onReview?: () => void;
  /** Change it to read the cards again. */
  refreshKey?: unknown;
}) {
  const [today, setToday] = useState<Quests | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const next = await getQuests();
    setFailed(!next);
    if (next) setToday(next);
  }, []);
  useEffect(() => {
    void load();
    return onQuestsChanged(() => void load());
  }, [load, refreshKey]);

  const answer = async (tripId: string, keep: boolean) => {
    if (busy) return;
    setBusy(true);
    const next = await answerScoutFind(tripId, keep);
    setBusy(false);
    if (next) setToday(next);
    else pushToast("Couldn't save that — try again.", "⚠️", 3500);
  };

  if (!today) {
    return failed ? (
      <span className="obs-questlist">
        <span className="obs-line">Couldn't load today's cards.</span>
        <button className="obs-quest" onClick={() => void load()}>Try again</button>
      </span>
    ) : null;
  }

  const { quests } = today;
  return (
    <>
      <span className="obs-questlist">
        {quests.map((q) => {
          const body = (
            <>
              <span className="obs-quest-ic">{q.done ? "✓" : q.askedBy ? "⚓" : ICON[q.kind]}</span>
              <span className="obs-quest-text">{label(q)}</span>
              {(!q.done || q.paid) && <span className="obs-quest-fuel">+{q.fuel} ⛽</span>}
            </>
          );
          if (q.kind === "scout" && !q.done && q.find) {
            const { tripId, why } = q.find;
            return (
              <span key={q.kind} className="obs-quest obs-quest-find">
                {body}
                <span className="obs-quest-why">{why}</span>
                <button className="obs-chip" disabled={busy} onClick={() => void answer(tripId, true)}>Keep it</button>
                <button className="obs-chip" disabled={busy} onClick={() => void answer(tripId, false)}>Wave it off</button>
              </span>
            );
          }
          return (
            <button
              key={q.askedBy ? `visitor-${q.askedBy.visitorId}` : q.kind}
              className={`obs-quest ${q.done ? "done" : ""}`}
              disabled={q.done}
              onClick={() => {
                if (q.kind === "recall") onReview?.();
                else if (q.askedBy && q.nodeId != null) onFocus(q.nodeId);
                else if (q.kind === "memory") onCapture?.();
                else if (q.nodeId != null) onFocus(q.nodeId);
              }}
            >
              {body}
            </button>
          );
        })}
      </span>
      {quests.length > 0 && quests.every((q) => q.done) && (
        <span className="obs-line obs-quests-done">That's a complete day ✓</span>
      )}
    </>
  );
}
