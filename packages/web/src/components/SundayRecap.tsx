/**
 * The Sunday recap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4): a row in the Observatory from Sunday
 * evening, and the sheet it opens. Sections with nothing in them are left out; nothing is scored; reading pays nothing.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CHECKIN_SHAPE,
  recapDayWord,
  recapSectionLines,
  type RecapDay,
  type WeeklyRecap,
} from "@brain/shared";
import { getLatestRecap, getRecapWeek, listRecapWeeks, markRecapSeen } from "../api/recap.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";

const DAY_MS = 86_400_000;
const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "11–17 Jan" for the week starting on a Monday. */
export function weekRange(weekStart: string): string {
  const a = new Date(`${weekStart}T12:00:00Z`);
  const b = new Date(a.getTime() + 6 * DAY_MS);
  const m = (d: Date) => d.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${m(b)}` : `${a.getUTCDate()} ${m(a)} – ${b.getUTCDate()} ${m(b)}`;
}

/** The row: shown while the latest recap is new, or for a day and a half after it was made. */
export function SundayRecapRow({ onFocus, onAnswer }: { onFocus: (id: number) => void; onAnswer: (question: string) => void }) {
  const [recap, setRecap] = useState<WeeklyRecap | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    void getLatestRecap().then((l) => {
      if (live && l?.ready) setRecap(l.recap);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!recap) return null;
  const fresh = !recap.seen || Date.now() - Date.parse(recap.builtAt) < 36 * 3_600_000;
  if (!fresh && !open) return null;
  return (
    <>
      <button type="button" className="obs-card sunday-recap-row" onClick={() => setOpen(true)}>
        <span className="srr-title">🗓️ Your week{recap.seen ? "" : " · new"}</span>
        <span className="srr-sub">{weekRange(recap.weekStart)}: how it felt, what you kept, and one question.</span>
      </button>
      {open ? (
        <SundayRecapSheet
          recap={recap}
          onClose={() => setOpen(false)}
          onSeen={() => setRecap((r) => (r ? { ...r, seen: true } : r))}
          onFocus={(id) => {
            setOpen(false);
            onFocus(id);
          }}
          onAnswer={(q) => {
            setOpen(false);
            onAnswer(q);
          }}
        />
      ) : null}
    </>
  );
}

function DayMark({ d, i }: { d: RecapDay; i: number }) {
  const word = recapDayWord(d);
  const how = d.mood ? (d.chosen ? "you chose" : "read from your memories") : "nothing kept";
  return (
    <li className={`srs-day${d.mood ? (d.chosen ? " chosen" : " read") : " empty"}`} aria-label={`${WEEKDAY[i]}: ${word || "no feeling recorded"} (${how})`}>
      <span className="srs-shape" aria-hidden="true">{d.mood ? CHECKIN_SHAPE[d.mood] : "·"}</span>
      <span className="srs-wd" aria-hidden="true">{WEEKDAY[i]}</span>
      <span className="srs-word" aria-hidden="true">{word}</span>
    </li>
  );
}

export function SundayRecapSheet({
  recap: first,
  onClose,
  onSeen,
  onFocus,
  onAnswer,
}: {
  recap: WeeklyRecap;
  onClose: () => void;
  onSeen?: () => void;
  onFocus: (id: number) => void;
  onAnswer: (question: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogA11y(ref, onClose);
  const [recap, setRecap] = useState(first);
  const [weeks, setWeeks] = useState<{ weekStart: string; seen: boolean }[]>([]);
  useEffect(() => {
    void listRecapWeeks().then(setWeeks);
  }, []);
  useEffect(() => {
    if (recap.seen) return;
    void markRecapSeen(recap.weekStart).then(() => {
      if (recap.weekStart === first.weekStart) onSeen?.();
    });
  }, [recap.weekStart]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = recap.data;
  const lines = recapSectionLines(d);
  const anyFeel = d.feel.days.some((x) => x.mood);
  const choose = async (week: string) => {
    if (week === recap.weekStart) return;
    const r = await getRecapWeek(week);
    if (r) setRecap(r);
  };

  // Portalled to the page: the Observatory panel is a containing block (fixed children would sit inside it) and
  // toasts (z 150) would otherwise cover the close button.
  return createPortal(
    <div className="sunday-recap-scrim" onClick={onClose}>
      <div
        ref={ref}
        className="sunday-recap-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="srs-heading"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="srs-head">
          <h2 id="srs-heading">Your week · {weekRange(recap.weekStart)}</h2>
          <button type="button" className="srs-close" onClick={onClose} aria-label="Close your week">
            ✕ Close
          </button>
        </header>
        <div className="srs-body">
          <p className="srs-opening">{recap.opening}</p>

          {anyFeel ? (
            <section aria-labelledby="srs-feel">
              <h3 id="srs-feel">How the week felt</h3>
              <ol className="srs-days">
                {d.feel.days.map((x, i) => (
                  <DayMark key={x.day} d={x} i={i} />
                ))}
              </ol>
              <p className="srs-key">Filled: you chose it. Outlined: read from that day&rsquo;s memories. A dot: nothing kept.</p>
            </section>
          ) : null}

          <Section id="kept" title="What you kept" lines={lines.kept}>
            {d.kept.standout ? (
              <button type="button" className="srs-link" onClick={() => onFocus(d.kept.standout!.id)}>
                Fly to “{d.kept.standout.label}”
              </button>
            ) : null}
          </Section>
          <Section id="back" title="Looking back" lines={lines.lookingBack} />
          <Section id="moved" title="What moved" lines={lines.moved} />
          <Section id="her" title="Her week" lines={lines.her} />
          <Section id="society" title="How the society leaned" lines={lines.society} />

          {d.question ? (
            <section aria-labelledby="srs-q" className="srs-question">
              <h3 id="srs-q">For the week ahead</h3>
              <p>{d.question.text}</p>
              <button type="button" className="srs-answer" onClick={() => onAnswer(d.question!.text)}>
                Answer it
              </button>
            </section>
          ) : null}

          {weeks.length > 1 ? (
            <label className="srs-weeks">
              Earlier weeks{" "}
              <select value={recap.weekStart} onChange={(e) => void choose(e.target.value)}>
                {weeks.map((w) => (
                  <option key={w.weekStart} value={w.weekStart}>
                    {weekRange(w.weekStart)}
                    {w.seen ? "" : " (new)"}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Section({ id, title, lines, children }: { id: string; title: string; lines: string[]; children?: React.ReactNode }) {
  if (lines.length === 0) return null;
  return (
    <section aria-labelledby={`srs-${id}`}>
      <h3 id={`srs-${id}`}>{title}</h3>
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {children}
    </section>
  );
}
