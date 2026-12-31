/**
 * "Set it down in the Quiet" (docs/specs/time-capsules-2026-12-31.md §1, §8): the choice in Add that turns what you wrote
 * into a letter the Archivist keeps unread until its day, instead of a memory now. Only the WHEN lives here; Add sends it.
 */
import { useEffect, useState } from "react";
import { capsuleDayWords, capsuleQuickDays, capsuleWindow, type CapsuleWhen, type Journey } from "@brain/shared";
import { getJourneys } from "../api/journeys.js";
import { listCapsules } from "../api/capsules.js";

/** Today on this device, as YYYY-MM-DD (the server checks again in the brain's own time zone). */
export function deviceToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** The words for when something comes back, for the confirmation and the Book. */
export function whenWords(when: CapsuleWhen, journeyTitle?: string | null): string {
  if ("day" in when) return `until ${capsuleDayWords(when.day)}`;
  return journeyTitle ? `until you finish “${journeyTitle}”` : "until you finish that Journey";
}

/** "on 4 July 2027" / "when you finish “X”", for when something given forward comes back. */
export function backWords(when: CapsuleWhen, journeyTitle?: string | null): string {
  if ("day" in when) return `on ${capsuleDayWords(when.day)}`;
  return journeyTitle ? `when you finish “${journeyTitle}”` : "when you finish that Journey";
}

type Pick = "month" | "half" | "year" | "date" | "journey";

export function QuietSeal({
  value,
  onChange,
  forward = false,
}: {
  value: CapsuleWhen | null;
  onChange: (when: CapsuleWhen | null, journeyTitle?: string) => void;
  /** A memory given forward stays in view meanwhile, so the promise of secrecy is not made for it. */
  forward?: boolean;
}) {
  // The brain's own day once the server says it; the device's until then (they differ only near midnight or abroad).
  const [today, setToday] = useState(deviceToday);
  useEffect(() => {
    let alive = true;
    void listCapsules().then((r) => {
      if (alive && r?.today) setToday(r.today);
    });
    return () => {
      alive = false;
    };
  }, []);
  const quick = capsuleQuickDays(today);
  const { min, max } = capsuleWindow(today);
  const [pick, setPick] = useState<Pick>("year");
  const [date, setDate] = useState(min);
  // A date still on its first default follows the brain's own window once that arrives.
  useEffect(() => {
    setDate((d) => (d < min ? min : d > max ? max : d));
  }, [min, max]);
  const [journeys, setJourneys] = useState<Journey[] | null>(null);
  const [journeyId, setJourneyId] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void getJourneys().then((js) => {
      if (alive) setJourneys((js ?? []).filter((j) => j.status !== "done"));
    });
    return () => {
      alive = false;
    };
  }, []);

  // Whatever is picked is sent up at once, so Add always knows the answer (or that there isn't one yet).
  useEffect(() => {
    if (pick === "date") onChange(date >= min && date <= max ? { day: date } : null);
    else if (pick === "journey") {
      const j = journeys?.find((x) => x.id === journeyId);
      onChange(j ? { journeyId: j.id } : null, j?.title);
    } else onChange({ day: quick.find((q) => q.key === pick)!.day });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick, date, journeyId, journeys]);

  return (
    <fieldset className="quiet-seal">
      <legend>When should it come back?</legend>
      <p className="quiet-seal-say">
        {forward
          ? "The Archivist will bring this memory back to you on its day. It stays in your galaxy meanwhile."
          : "The Archivist keeps what is set down with her, and she never reads it. Nobody will, until it comes back, not even Soumaya."}
      </p>
      <div className="quiet-seal-choices">
        {quick.map((q) => (
          <label key={q.key}>
            <input type="radio" name="quiet-when" checked={pick === q.key} onChange={() => setPick(q.key)} />
            {q.label}
          </label>
        ))}
        <label>
          <input type="radio" name="quiet-when" checked={pick === "date"} onChange={() => setPick("date")} />
          On a date I choose
        </label>
        {pick === "date" && (
          <input type="date" aria-label="The day it comes back" min={min} max={max} value={date} onChange={(e) => setDate(e.target.value)} />
        )}
        {journeys && journeys.length > 0 && (
          <label>
            <input type="radio" name="quiet-when" checked={pick === "journey"} onChange={() => setPick("journey")} />
            When I finish a Journey
          </label>
        )}
        {pick === "journey" && journeys && (
          <select aria-label="Which Journey" value={journeyId ?? ""} onChange={(e) => setJourneyId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Choose a Journey…</option>
            {journeys.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {value && "day" in value && <p className="quiet-seal-when">It comes back on {capsuleDayWords(value.day)}.</p>}
    </fieldset>
  );
}
