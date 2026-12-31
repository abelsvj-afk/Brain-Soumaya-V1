import { useEffect, useRef, useState } from "react";
import { getDueReviewsResult, gradePick, gradeReviewDetailed, type DueReview, type GradeResult } from "../api/client.js";
import { pickVerdict, RecallChoices } from "./RecallChoices.js";
import { pushToast } from "./Toasts.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";

/**
 * Active recall (NEURO_ALIGNMENT #1) — "memory is made by retrieval, not storage".
 * Soumaya surfaces memories that have decayed to their spaced-repetition point and asks you
 * to RECALL them before revealing: pick the right one from three, or self-grade when no fair clue
 * exists. SM-2 reschedules server-side.
 *
 * Two UX fixes (user feedback): it now EXPLAINS itself (what it is, why, what happens after
 * you grade) and it's FINITE — a short session with a gentle DAILY CAP, so it never feels like
 * an endless wall of 20-more-instantly. Closure > completeness.
 */

const SESSION_SIZE = 7; // one sitting
const DAILY_CAP = 15; // enough for a day; the rest keep for tomorrow

/**
 * IM-113: the daily cap keys on the LOCAL day, not the UTC day (PR #74 made
 * streaks/daily-logs space-local; Recall's cap was the one surface missed —
 * `toISOString().slice(0,10)` resets at UTC midnight, so an evening user in
 * the Americas was capped/uncapped against the wrong day).
 *
 * The helper itself now lives in utils/localDay.ts — the one canonical web
 * home every panel shares (owner rule 2026-10-21) — and is re-exported here
 * so existing imports keep working.
 */
import { spaceLocalDay } from "../utils/localDay.js";
import { getSpaceTimeZone, useSpaceTimeZone } from "../utils/spaceTimezone.js";
export { spaceLocalDay };
/** The daily recall-cap key. Its day is the SPACE's configured local day
 *  (audit-2 item 2 — utils/spaceTimezone.ts; device zone only as the
 *  pre-load fallback). Exported so the key's zone is testable. */
export function todayKey(now: Date = new Date(), timeZone: string = getSpaceTimeZone()): string {
  return `review.doneToday.${spaceLocalDay(now, timeZone)}`;
}
const doneToday = (): number => {
  try { return parseInt(localStorage.getItem(todayKey()) || "0", 10) || 0; } catch { return 0; }
};
const bumpToday = () => {
  try { localStorage.setItem(todayKey(), String(doneToday() + 1)); } catch { /* ignore */ }
};
/** One new `review.doneToday.YYYY-MM-DD` key got written every day, forever,
 *  with nothing ever removing an old one — a slow, permanent localStorage leak.
 *  Only today's key is ever read; anything older is dead weight. */
const pruneOldDoneTodayKeys = () => {
  try {
    const keep = todayKey();
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("review.doneToday.") && k !== keep) localStorage.removeItem(k);
    }
  } catch { /* ignore */ }
};

export function ReviewPanel({ onClose, onFocus }: { onClose: () => void; onFocus?: (id: number) => void }) {
  // Audit-2 item 2: the recall-cap key follows the SPACE's configured
  // timezone; when that zone loads, the effect below re-runs so the cap
  // is checked against the correct day's key.
  const spaceTimeZone = useSpaceTimeZone();
  const [due, setDue] = useState<DueReview[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  // Batch G (REG-199): the session resumes from the day's graded set — reopening
  // after a label jump restarts at card 1 no longer. `doneAtStart` is how many
  // reviews today already happened before this mount (localStorage, space-local
  // day — the same key the daily cap reads); `done` counts from there, so the
  // progress line reads "4 of 7" instead of restarting at "1 of 7".
  // `sessionDone` counts only this sitting's grades, for the complete screen.
  const [doneAtStart] = useState(() => doneToday());
  const [done, setDone] = useState(doneAtStart);
  const [sessionDone, setSessionDone] = useState(0);
  const [why, setWhy] = useState(false);
  const [cappedForToday, setCappedForToday] = useState(false);
  const [grading, setGrading] = useState(false);
  // Batch G (REG-195): a failed due-list fetch is an error state, never the
  // "nothing due / fresh" empty state. The empty state renders only on a
  // confirmed empty list.
  const [loadError, setLoadError] = useState(false);
  // REG-197 (RC-04): one idempotency key per grade attempt (one card, one
  // tap-series). Minted on the first grade tap for a card and reused for
  // every retry of that card, so a retry of a grade the server committed but
  // the client never heard replays the committed outcome instead of grading,
  // paying, and rescheduling twice. Discarded once the card advances, so the
  // next genuine grade of the same memory mints a fresh key and applies.
  const attemptKeysRef = useRef<Map<number, string>>(new Map());
  const attemptKeyFor = (id: number): string => {
    let k = attemptKeysRef.current.get(id);
    if (!k) {
      k = `${id}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      attemptKeysRef.current.set(id, k);
    }
    return k;
  };
  // IM-114: after a grade, when this memory comes back ("next review in ~N
  // days") — the reschedule used to be invisible, so grading felt consequence-free.
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  /** A pick has been answered and its memory is on show; Next moves on. Null = still asking. */
  const [answered, setAnswered] = useState<boolean | null>(null);

  /** Load the due list with the strict fetch: failure is an error state, never []. */
  const reload = () => {
    pruneOldDoneTodayKeys();
    const already = doneToday();
    setLoadError(false);
    if (already >= DAILY_CAP) { setCappedForToday(true); setDue([]); return; }
    const room = Math.min(SESSION_SIZE, DAILY_CAP - already);
    setDue(null);
    void getDueReviewsResult()
      .then((r) => {
        if (r.ok) setDue(r.reviews.slice(0, room));
        else setLoadError(true);
      })
      .catch(() => setLoadError(true));
  };

  useEffect(() => {
    reload();
    // Re-run when the space's configured timezone arrives: the cap key's
    // day (todayKey) is derived from it, not the device zone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceTimeZone]);

  const current = due && idx < due.length ? due[idx] : null;

  const grade = (remembered: boolean) =>
    submit((id, key) => gradeReviewDetailed(id, remembered, key), () => setIdx((i) => i + 1));
  const answer = (pickedId: number | null) =>
    submit((id, key) => gradePick(id, pickedId, key), (r) => setAnswered(r.remembered ?? pickedId === current?.id));

  const submit = async (send: (id: number, key: string) => Promise<GradeResult>, then: (r: GradeResult) => void) => {
    if (!current || grading) return; // rapid double-tap used to grade the same card twice
    setGrading(true);
    try {
      // IM-112: gradeReview never throws for HTTP failures — it returns false.
      // Honour that: a failed grade must NOT advance the session, bump the
      // daily count, or earn the streak nudge. It gets the same toast + retry
      // posture as a thrown error (previously unreachable for HTTP failures).
      const result = await send(current.id, attemptKeyFor(current.id));
      if (!result.ok) {
        pushToast("Couldn't save that — try again.", "⚠️", 3500);
        return;
      }
      // REG-200 (RC-07): name the reward the grade paid, in the earn sheet's
      // terms — the fuel and any streak advance — alongside the reschedule, so
      // the reward is visible at the moment it is paid instead of moving the
      // HUD numbers silently behind the overlay. A replayed retry (REG-197)
      // reports the same reward as the first attempt; it is counted once here
      // because the lost first response was never counted.
      let schedule: string;
      if (typeof result.nextIntervalDays === "number") {
        const n = result.nextIntervalDays;
        schedule = n <= 0 ? "Next review tomorrow." : n === 1 ? "Next review in ~1 day." : `Next review in ~${n} days.`;
      } else if (result.nextReviewAt) {
        const days = Math.max(0, Math.round((Date.parse(result.nextReviewAt) - Date.now()) / 86_400_000));
        schedule = days <= 1 ? "Next review in ~1 day." : `Next review in ~${days} days.`;
      } else {
        schedule = "";
      }
      const rewardBits: string[] = [];
      if (typeof result.fuelEarned === "number" && result.fuelEarned > 0) rewardBits.push(`+${result.fuelEarned} ⛽`);
      if (result.streakAdvanced) rewardBits.push("streak kept alive");
      const parts = [...(schedule ? [schedule] : []), ...rewardBits];
      setLastFeedback(parts.length > 0 ? parts.join(" · ") : null);
      attemptKeysRef.current.delete(current.id);
      bumpToday();
      // A recall earns Fuel + keeps the streak alive — nudge the HUD to refresh.
      window.dispatchEvent(new Event("brain-memory-added"));
      setDone((n) => n + 1);
      setSessionDone((n) => n + 1);
      setRevealed(false);
      then(result);
    } catch {
      // Leave the card exactly as it was (still revealed, same index) so the
      // user can just retry — this used to be an unhandled rejection that
      // silently ate the grade with no feedback at all.
      pushToast("Couldn't save that — try again.", "⚠️", 3500);
    } finally {
      setGrading(false);
    }
  };

  const cardRef = useRef<HTMLDivElement>(null);
  useDialogA11y(cardRef, onClose);

  return (
    <div className="review-overlay" role="dialog" aria-label="Recall session" onClick={onClose}>
      <div className="review-card" ref={cardRef} onClick={(e) => e.stopPropagation()}>
        <button className="rv-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rv-head">
          <span className="rv-glyph">🧠</span>
          <div>
            <div className="rv-title">Recall session</div>
            <div className="rv-sub">
              A quick memory workout — try to remember before you reveal.{" "}
              <button className="rv-why" onClick={() => setWhy((v) => !v)}>{why ? "Hide" : "What's this?"}</button>
            </div>
          </div>
        </div>

        {why && (
          <div className="rv-explain">
            <p><strong>Why:</strong> you remember things by <em>retrieving</em> them, not re-reading them. Recalling an old memory strengthens it — so it sticks.</p>
            <p><strong>How it works:</strong> you get a clue and pick which memory it belongs to. If nothing comes back, tap "Show me". When a memory gives no fair clue, you say for yourself whether you remembered.</p>
            <p><strong>Afterwards:</strong> a memory you found brightens and comes back later; one you missed comes back sooner, so it doesn't slip away. It's rescheduled for you automatically — you never track it.</p>
            <p><strong>The red dot</strong> is just how many memories are ready to revisit. You don't have to clear them all — a short session is the whole point.</p>
          </div>
        )}

        {due === null && !loadError && <div className="rv-empty">Finding memories ready to revisit…</div>}

        {loadError && (
          <div className="rv-empty" role="alert">
            <p>Couldn't check what's due — Soumaya didn't answer.</p>
            <p className="rv-empty-sub">Your reviews are still there; this is a connection problem, not an empty list.</p>
            <button className="rv-btn primary" onClick={() => reload()}>Try again</button>
          </div>
        )}

        {cappedForToday && (
          <div className="rv-empty">
            <p>You've done your reviews for today — nice work. 🌟</p>
            <p className="rv-empty-sub">The rest will keep. Come back tomorrow.</p>
            <button className="rv-btn primary" onClick={onClose}>Done</button>
          </div>
        )}

        {!cappedForToday && due && due.length === 0 && (
          <div className="rv-empty">
            <p>Nothing due right now — your memories are fresh. 🌟</p>
            <p className="rv-empty-sub">Soumaya will resurface them as they gently fade.</p>
            <button className="rv-btn primary" onClick={onClose}>Done</button>
          </div>
        )}

        {!cappedForToday && due && due.length > 0 && !current && (
          <div className="rv-empty">
            <p>Session complete — you revisited {sessionDone} memor{sessionDone === 1 ? "y" : "ies"}. ✨</p>
            {lastFeedback && <p className="rv-feedback" role="status">{lastFeedback}</p>}
            <p className="rv-empty-sub">That's a good session. Come back later for the next few.</p>
            <button className="rv-btn primary" onClick={onClose}>Done</button>
          </div>
        )}

        {current && (
          <div className="rv-body" aria-live="polite">
            <div className="rv-progress">{answered === null ? done + 1 : done} of {due!.length + doneAtStart} this session</div>
            {lastFeedback && (idx > 0 || answered !== null) && <div className="rv-feedback" role="status">{lastFeedback}</div>}
            <div className="rv-prompt">
              {answered !== null ? pickVerdict(answered) : current.pick ? "Which memory is this?" : "Do you remember this one?"}
            </div>
            {/* IM-114: strength + review count were fetched but never shown —
                they are the context that makes a grade feel consequential. */}
            <div className="rv-meta" data-testid="rv-meta">
              Strength {Math.round(current.strength * 100)}% · reviewed {current.reviewCount}×
            </div>
            {current.pick && answered === null ? (
              <RecallChoices key={current.id} pick={current.pick} busy={grading} onPick={(id) => void answer(id)} />
            ) : (
              <>
            <button className="rv-label" onClick={() => current && onFocus?.(current.id)} title="Find it in the galaxy">
              {current.label}
            </button>
            {answered !== null ? (
              <>
                {current.content && <div className="rv-content">{current.content}</div>}
                <button className="rv-btn reveal" autoFocus onClick={() => { setAnswered(null); setIdx((i) => i + 1); }}>
                  {idx + 1 < due!.length ? "Next" : "Finish"}
                </button>
              </>
            ) : !revealed ? (
              <button className="rv-btn reveal" onClick={() => setRevealed(true)}>Reveal &amp; rate my recall</button>
            ) : (
              <>
                {/* IM-111: Reveal must actually reveal — the memory's own content,
                    so the grade below is a judgement about a shown memory. */}
                {current.content && <div className="rv-content">{current.content}</div>}
                <div className="rv-grade">
                  <button className="rv-btn forgot" disabled={grading} onClick={() => void grade(false)}>Forgot</button>
                  <button className="rv-btn primary" disabled={grading} onClick={() => void grade(true)}>I remembered</button>
                </div>
              </>
            )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
