import { useEffect, useState } from "react";
import { CHECKIN_LINE_MAX, CHECKIN_MOODS, CHECKIN_SHAPE, CHECKIN_WORD, type CheckinKept, type CheckinMood, type CheckinToday } from "@brain/shared";
import { getCheckinToday, putCheckin } from "../api/checkin.js";

/**
 * The evening mood tap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3). Five feelings, each a shape and a
 * word. In the Observatory it shows only in the evening window and only until answered; in the Add panel (`always`) it
 * is there all day. A tap is kept at once; the optional line comes after and can be skipped.
 */
export function EveningCheckin({ always = false, onKept }: { always?: boolean; onKept?: (kept: CheckinKept) => void }) {
  const [today, setToday] = useState<CheckinToday | null>(null);
  const [chosen, setChosen] = useState<CheckinMood | null>(null);
  const [asking, setAsking] = useState(false);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Answered before this screen opened: the Observatory row stays away (it disappears once answered). */
  const [answeredBefore, setAnsweredBefore] = useState(false);

  useEffect(() => {
    let alive = true;
    void getCheckinToday().then((t) => {
      if (!alive || !t) return;
      setToday(t);
      setChosen(t.mood);
      setAnsweredBefore(t.mood !== null);
    });
    return () => {
      alive = false;
    };
  }, []);

  // In the Observatory, outside the evening or already answered before it opened: nothing. Answered here: the kept line stays.
  if (!today) return null;
  if (!always && (!today.open || answeredBefore)) return null;

  async function keep(mood: CheckinMood, withLine?: string) {
    setBusy(true);
    setFailed(false);
    const t = await putCheckin(mood, withLine);
    setBusy(false);
    if (!t) {
      setFailed(true);
      return;
    }
    setToday(t);
    setChosen(t.mood);
    onKept?.(t);
  }

  function tap(mood: CheckinMood) {
    setChosen(mood);
    setAsking(true);
    void keep(mood);
  }

  return (
    <section className={`evening-checkin${always ? " compact" : ""}`} aria-label="How today feels">
      <span className="ec-title">{always ? "How today feels (optional)" : "How did today feel?"}</span>
      <div className="ec-moods" role="group" aria-label="Choose how today felt">
        {CHECKIN_MOODS.map((m) => (
          <button
            key={m}
            type="button"
            className={`ec-mood${chosen === m ? " chosen" : ""}`}
            aria-pressed={chosen === m}
            disabled={busy}
            onClick={() => tap(m)}
          >
            <span className="ec-shape" aria-hidden="true">
              {CHECKIN_SHAPE[m]}
            </span>
            <span className="ec-word">{CHECKIN_WORD[m]}</span>
          </button>
        ))}
      </div>
      {asking && chosen && (
        <form
          className="ec-line"
          onSubmit={(e) => {
            e.preventDefault();
            void keep(chosen, line.trim() || undefined).then(() => setAsking(false));
          }}
        >
          <label className="ec-line-label">
            Anything about today? (optional)
            <input
              type="text"
              value={line}
              maxLength={CHECKIN_LINE_MAX}
              onChange={(e) => setLine(e.target.value)}
              placeholder="One line is enough"
            />
          </label>
          <div className="ec-line-actions">
            <button type="submit" className="ec-keep" disabled={busy || !line.trim()}>
              Keep
            </button>
            <button type="button" className="ec-skip" onClick={() => setAsking(false)}>
              Just the tap
            </button>
          </div>
        </form>
      )}
      {failed && <span className="ec-note" role="alert">Couldn't keep that. Try again.</span>}
      {!asking && !failed && today.mood && (
        <span className="ec-note" role="status">
          Kept: {CHECKIN_WORD[today.mood]}. You can change it until midnight.
        </span>
      )}
    </section>
  );
}
