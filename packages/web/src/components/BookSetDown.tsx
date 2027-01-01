/**
 * The Book's "Set down" page (docs/specs/time-capsules-2026-12-31.md §8, §9.1): the alcoves where the Archivist keeps what
 * you set down in the Quiet. Each one shows only when it was set down and when it comes back, never a word of it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { capsuleDayWords, capsuleAddDays, capsuleAddYears, type CapsuleListed } from "@brain/shared";
import { CAPSULES_CHANGED, listCapsules, moveCapsule, openCapsuleNow, throwCapsuleAway } from "../api/capsules.js";
import { shouldCalmMotion } from "../graph/motion.js";
import PanelScene from "./PanelScene.js";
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
  // The one who stands at the alcove goes to it when a letter is opened or asked for. `read` is the letter to open once he has.
  const [stir, setStir] = useState<{ read: number | null } | null>(null);
  const section = useRef<HTMLElement>(null);
  const stirFor = (read: number | null) => {
    section.current?.closest(".book-page")?.scrollTo?.({ top: 0, behavior: shouldCalmMotion() ? "auto" : "smooth" });
    setStir({ read });
  };
  const stirred = () => {
    const read = stir?.read ?? null;
    setStir(null);
    if (read !== null) onRead?.(read);
  };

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
    if (kind === "back") stirFor(null);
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
    <section className={`book-setdown${stir ? " is-stirring" : ""}`} aria-label="Set down" ref={section}>
      <PanelScene base="/panels/set-down/alcove" canAct={list.length > 0} acting={stir !== null} onActed={stirred} />
      {stir !== null && stir.read !== null && (
        <button type="button" className="book-btn book-setdown-now" onClick={stirred}>
          Open it now
        </button>
      )}
      <div className="book-setdown-body">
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
              {/* Sealed: a shut door with its blank tag. Come back: the door stands open on a lamp and a folded letter. */}
              <svg className="book-alcove-mark" viewBox="0 0 40 48" width="40" height="48" aria-hidden="true">
                <rect className="alcove-stone" x="1.5" y="1.5" width="37" height="45" rx="3" />
                {c.state === "waiting" ? (
                  <>
                    <rect className="alcove-light" x="10" y="6" width="25" height="36" />
                    <path className="alcove-door" d="M10 6 L4 10 V38 L10 42 Z" />
                    <path className="alcove-letter" d="M15 39 L18 32 H31 L29 39 Z M18 32 L23.5 36 L31 32" />
                  </>
                ) : (
                  <>
                    <rect className="alcove-door" x="6" y="6" width="28" height="36" rx="1" />
                    <path className="alcove-planks" d="M15.5 8 V40 M24.5 8 V40" />
                    <g className="alcove-tag">
                      <path d="M20 21 V25" />
                      <rect x="16" y="25" width="8" height="11" rx="1" />
                    </g>
                  </>
                )}
              </svg>
              <span className="book-alcove-words">
                <strong>{c.kind === "letter" ? "A letter" : "A memory you gave her"}</strong>, set down {capsuleDayWords(c.sealedDay)}.{" "}
                {comesBack(c)}
              </span>
              <span className="book-alcove-acts">
                {c.state === "waiting" && onRead && (
                  <button type="button" className="book-btn" disabled={stir !== null} onClick={() => stirFor(c.id)}>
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
      </div>
    </section>
  );
}
