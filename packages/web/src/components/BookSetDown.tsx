/**
 * The Book's "Set down" page (docs/specs/time-capsules-2026-12-31.md §8, §9.1): the alcoves where the Archivist keeps what
 * you set down in the Quiet. Each one shows only when it was set down and when it comes back, never a word of it.
 */
import { useCallback, useEffect, useState } from "react";
import { capsuleDayWords, capsuleAddDays, capsuleAddYears, type CapsuleListed } from "@brain/shared";
import { CAPSULES_CHANGED, listCapsules, moveCapsule, openCapsuleNow, throwCapsuleAway } from "../api/capsules.js";
import { deviceToday } from "./QuietSeal.js";

type Confirm = { id: number; act: "back" | "away"; step: 1 | 2 } | null;

function comesBack(c: CapsuleListed): string {
  if (c.state === "waiting") return "It has come back.";
  if (c.journey) return `Comes back when you finish “${c.journey.title}”.`;
  if (c.opensDay) return `Comes back on ${capsuleDayWords(c.opensDay)}.`;
  return "Comes back when its Journey ends.";
}

export default function BookSetDown({ onRead }: { onRead?: (id: number) => void }) {
  const [list, setList] = useState<CapsuleListed[] | null>(null);
  const [brainToday, setBrainToday] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [moving, setMoving] = useState<{ id: number; day: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(() => {
    void listCapsules().then((l) => {
      setList(l?.capsules ?? []);
      if (l?.today) setBrainToday(l.today);
    });
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(CAPSULES_CHANGED, load);
    return () => window.removeEventListener(CAPSULES_CHANGED, load);
  }, [load]);

  const act = async (id: number, kind: "back" | "away") => {
    const r = kind === "back" ? await openCapsuleNow(id) : await throwCapsuleAway(id);
    setConfirm(null);
    if (!r.ok) return setNote(r.error);
    setNote(kind === "back" ? "She has brought it back. It's waiting for you to read." : "It is gone, unread. Nobody will ever read it now.");
    window.dispatchEvent(new Event(CAPSULES_CHANGED));
  };

  const move = async () => {
    if (!moving) return;
    const r = await moveCapsule(moving.id, { day: moving.day });
    if (!r.ok) return setNote(r.error);
    setMoving(null);
    setNote(`She'll bring it back on ${capsuleDayWords(moving.day)}.`);
    window.dispatchEvent(new Event(CAPSULES_CHANGED));
  };

  if (list === null) return null;
  const today = brainToday ?? deviceToday();
  return (
    <section className="book-setdown" aria-label="Set down">
      <h3>Set down</h3>
      <p className="book-setdown-say">
        “What is set aside is not forgotten — only kept.” The Archivist keeps what you set down in the Quiet, and she never reads
        it.
      </p>
      {list.length === 0 ? (
        <p className="book-hint">Nothing is set down yet. In Add, choose “Set it down in the Quiet” to write to your future self.</p>
      ) : (
        <ul>
          {list.map((c) => (
            <li key={c.id} className={`book-alcove is-${c.state}`}>
              <span className="book-alcove-mark" aria-hidden="true">
                {c.state === "waiting" ? "◠" : "◉"}
              </span>
              <span className="book-alcove-words">
                <strong>{c.kind === "letter" ? "A letter" : "A memory you gave her"}</strong>, set down {capsuleDayWords(c.sealedDay)}.{" "}
                {comesBack(c)}
              </span>
              <span className="book-alcove-acts">
                {c.state === "waiting" && onRead && (
                  <button type="button" className="book-btn" onClick={() => onRead(c.id)}>
                    Read it
                  </button>
                )}
                {c.state === "sealed" && (
                  <>
                    <button type="button" className="book-btn" onClick={() => setConfirm({ id: c.id, act: "back", step: 1 })}>
                      Ask for it back
                    </button>
                    {!c.journey && (
                      <button type="button" className="book-btn" onClick={() => setMoving({ id: c.id, day: c.opensDay ?? capsuleAddDays(today, 1) })}>
                        Change the day
                      </button>
                    )}
                  </>
                )}
                {c.kind === "letter" && (
                  <button type="button" className="book-btn book-btn-quiet" onClick={() => setConfirm({ id: c.id, act: "away", step: 1 })}>
                    Take it back unread
                  </button>
                )}
              </span>
              {moving?.id === c.id && (
                <span className="book-alcove-move">
                  <input
                    type="date"
                    aria-label="The new day it comes back"
                    min={capsuleAddDays(today, 1)}
                    max={capsuleAddYears(today, 10)}
                    value={moving.day}
                    onChange={(e) => setMoving({ id: c.id, day: e.target.value })}
                  />
                  <button type="button" className="book-btn" onClick={() => void move()}>
                    Keep this day
                  </button>
                  <button type="button" className="book-btn book-btn-quiet" onClick={() => setMoving(null)}>
                    Cancel
                  </button>
                </span>
              )}
              {confirm?.id === c.id && (
                <span className="book-alcove-confirm" role="alertdialog" aria-label="Are you sure?">
                  <span>
                    {confirm.act === "back"
                      ? confirm.step === 1
                        ? "Ask for it back before its day?"
                        : "Sure? You set it down to wait."
                      : confirm.step === 1
                        ? "Take it back unread? It will be gone for good."
                        : "Sure? Nobody, not you, will ever read it."}
                  </span>
                  <button
                    type="button"
                    className="book-btn"
                    onClick={() => (confirm.step === 1 ? setConfirm({ ...confirm, step: 2 }) : void act(c.id, confirm.act))}
                  >
                    {confirm.step === 1 ? "Yes" : confirm.act === "back" ? "Bring it back" : "Take it back unread"}
                  </button>
                  <button type="button" className="book-btn book-btn-quiet" onClick={() => setConfirm(null)}>
                    No
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {note && (
        <p className="book-said" role="status">
          {note}
        </p>
      )}
    </section>
  );
}
