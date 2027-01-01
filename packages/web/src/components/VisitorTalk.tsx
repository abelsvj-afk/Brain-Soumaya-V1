/**
 * Meeting a visitor who booked in (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3, design per §2e).
 * A living sheet: their faction's crest moves in the medallion where a portrait will go, motes of its light drift up, and
 * their words arrive one line at a time. Their name, faction and every choice are words; colour only washes the sheet.
 * Under reduced motion everything is still and the words are all there at once (index.css).
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FACTIONS, THANKS_WORDS, type StationVisitorView, type VisitorAnswer } from "@brain/shared";
import { answerStationVisitor, farewellStationVisitor, meetStationVisitor, visitorsChanged } from "../api/stationVisitors.js";
import { tendGardenPlot } from "../api/garden.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { FactionCrest } from "./FactionCrest.js";

const colorOf = (v: StationVisitorView) => FACTIONS.find((f) => f.id === v.faction)?.color ?? "#b9c0e6";

export interface VisitorTalkProps {
  visitor: StationVisitorView;
  onClose: () => void;
  /** Fly to the memory that drew them. */
  onGoTo?: (nodeId: number) => void;
  /** A line was written here: the galaxy should refresh. */
  onWrote?: () => void;
}

export default function VisitorTalk({ visitor: first, onClose, onGoTo, onWrote }: VisitorTalkProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [v, setV] = useState<StationVisitorView>(first);
  const [failed, setFailed] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState("");
  const [lineFailed, setLineFailed] = useState(false);
  useDialogA11y(sheetRef, onClose, true, { initialFocus: "container" });

  // Meeting them is opening the sheet: a cleared visitor turns to you.
  useEffect(() => {
    if (first.state !== "waiting") return;
    let live = true;
    void meetStationVisitor(first.id).then((met) => {
      if (!live) return;
      if (met) {
        setV(met);
        visitorsChanged();
      } else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [first.id, first.state]);

  const answer = async (a: VisitorAnswer) => {
    setBusy(true);
    const next = await answerStationVisitor(v.id, a);
    setBusy(false);
    if (!next) return setFailed(true);
    setV(next);
    visitorsChanged();
    if (a !== "take") onClose();
  };
  // "Write a line about it" is done right here: a line tended onto their memory keeps the favour (server).
  const write = async () => {
    const text = line.trim();
    if (!text || !v.memory) return;
    setBusy(true);
    setLineFailed(false);
    try {
      await tendGardenPlot({ nodeId: v.memory.id, mode: "line", text });
      onWrote?.();
      visitorsChanged();
      setV({ ...v, state: "kept", words: v.words ? { ...v.words, how: null, thanks: THANKS_WORDS[v.faction] } : v.words });
    } catch {
      setLineFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const goodbye = async () => {
    await farewellStationVisitor(v.id);
    visitorsChanged();
    onClose();
  };

  const w = v.words;
  const lines = w ? [w.line, w.drawn, ...(w.thanks ? [w.thanks] : w.favour ? [w.favour] : [])] : [];
  const memory = v.memory;

  return (
    <div className="trace-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheetRef} className="trace-sheet visitor-talk" role="dialog" aria-modal="true" aria-label={`${v.name}, ${v.title}`} tabIndex={-1} style={{ "--fc": colorOf(v) } as CSSProperties}>
        <div className="vt-motes" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => <span key={i} style={{ "--i": i } as CSSProperties} />)}
        </div>
        <div className="vt-head">
          <span className="vt-medallion">
            <span className="vt-ring" aria-hidden="true" />
            <FactionCrest faction={v.faction} size={58} />
          </span>
          <span className="vt-who">
            <span className="vt-kicker">Booked in at the Waystation · {v.factionName}</span>
            <h2>{v.name}</h2>
            <span className="vt-title">{v.title}{v.cool ? " · remembers you sent them away" : v.metBefore ? " · has met you before" : ""}</span>
          </span>
          <button type="button" className="vt-x" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="vt-words" aria-live="polite">
          {!w && !failed && <p className="vt-line vt-wait">They turn toward you…</p>}
          {failed && <p className="vt-line">They couldn't be reached just now. Try again in a moment.</p>}
          {lines.map((l, i) => (
            <p key={`${v.state}-${i}`} className="vt-line" style={{ "--d": i } as CSSProperties}>“{l}”</p>
          ))}
          {w?.how && v.state !== "kept" && <p className="vt-how" style={{ "--d": lines.length } as CSSProperties}>{w.how}</p>}
        </div>

        <div className="vt-actions">
          {v.state === "met" && v.favour && !sure && (
            <>
              <button type="button" className="vt-btn vt-primary" disabled={busy} onClick={() => void answer("take")}>Take it up</button>
              <button type="button" className="vt-btn" disabled={busy} onClick={() => void answer("later")}>Not yet — wait for me</button>
              <button type="button" className="vt-btn vt-quiet" disabled={busy} onClick={() => setSure(true)}>Send them home</button>
            </>
          )}
          {sure && (
            <>
              <p className="vt-how">They'll remember it, and they'll book in slower next time.</p>
              <button type="button" className="vt-btn" disabled={busy} onClick={() => void answer("wave")}>Send them home</button>
              <button type="button" className="vt-btn vt-primary" onClick={() => setSure(false)}>Stay</button>
            </>
          )}
          {v.state === "taken" && v.favour !== "write" && (
            <p className="vt-how vt-taken">You took it up. It shows with today's cards, signed by {v.name}.</p>
          )}
          {v.state === "taken" && v.favour === "write" && (
            <span className="vt-write">
              <label htmlFor={`vt-line-${v.id}`}>A line about “{v.memory?.label}”</label>
              <textarea id={`vt-line-${v.id}`} value={line} maxLength={600} rows={3} onChange={(e) => setLine(e.target.value)} />
              {lineFailed && <span className="vt-how">It couldn't be kept just now. Try again.</span>}
              <button type="button" className="vt-btn vt-primary" disabled={busy || !line.trim()} onClick={() => void write()}>Tell them</button>
            </span>
          )}
          {memory && onGoTo && v.state !== "kept" && w && (
            <button type="button" className="vt-btn" onClick={() => { onGoTo(memory.id); onClose(); }}>Go to “{memory.label}”</button>
          )}
          {v.state === "kept" && <button type="button" className="vt-btn vt-primary" onClick={() => void goodbye()}>Goodbye</button>}
        </div>
      </div>
    </div>
  );
}
