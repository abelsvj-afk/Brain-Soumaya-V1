/**
 * Reading a memory that carries a trace of her (docs/specs/traces-of-her-2026-12-30.md). The light lifts because you read:
 * `progress` comes from the scroll position (or, when the memory fits on screen, from a calm reading pace) and `tracePose`
 * turns it into the picture and the sound. It never runs backwards and never runs ahead.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EARN_TRACE_LINE, TRACE_LINE_MAX, type MemoryTrace } from "@brain/shared";
import { collectTrace, dismissTrace, keepTraceLine } from "../api/traces.js";
import { capsulesChanged, keepCapsuleLine, readCapsule } from "../api/capsules.js";
import { shouldCalmMotion } from "../graph/motion.js";
import { playSfx, startBreath, type Breath } from "../graph/sfx.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { readingMs, scrollProgress, tracePose } from "../lib/tracePose.js";

type Phase = "reading" | "sending" | "failed" | "home";

/**
 * The same sheet reads what comes back from the Quiet (docs/specs/time-capsules-2026-12-31.md §1, §8): the Archivist's
 * plain wax seal instead of her stroke, and it loosens as you read in just the same way.
 */
const SAY_QUIET: Record<Phase, string> = {
  reading: "The Archivist kept this for you, unread. Her seal loosens as you read.",
  sending: "The Archivist kept this for you, unread. Her seal loosens as you read.",
  failed: "The seal couldn't come away just now. It will wait.",
  home: "It was kept. Now it's a memory again.",
};

const SAY: Record<Phase, string> = {
  reading: "Something of hers is resting here. It lifts as you read.",
  sending: "Something of hers is resting here. It lifts as you read.",
  failed: "It couldn't get home just now. It has settled back, and it will wait.",
  home: "It went home with you.",
};

export default function TraceSheet({
  trace,
  kind = "trace",
  onClose,
  onHome,
  onGone,
  onLineKept,
}: {
  trace: MemoryTrace;
  /** "capsule": something set down in the Quiet has come back; `trace.id` is the capsule's id. */
  kind?: "trace" | "capsule";
  onClose: () => void;
  /** Collected: the star behind this sheet can flash and warm. */
  onHome: (nodeId: number) => void;
  /** Waved off for good. */
  onGone: () => void;
  onLineKept: () => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const breath = useRef<Breath | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<Phase>("reading");
  const [line, setLine] = useState("");
  const [lineState, setLineState] = useState<"open" | "busy" | "failed" | "kept">("open");
  const [paid, setPaid] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const calm = shouldCalmMotion();
  useDialogA11y(sheetRef, onClose, true, { initialFocus: "container" });

  const read = useCallback((p: number) => setProgress((was) => Math.max(was, p)), []);

  // A memory that fits on screen has nothing to scroll: a calm pace stands in, and only while the page is being shown.
  useLayoutEffect(() => {
    if (phase !== "reading") return;
    const el = textRef.current!;
    const ms = readingMs(trace.content);
    let raf = 0;
    let last = 0;
    const step = (t: number) => {
      if (scrollProgress(el) === null && last) setProgress((p) => Math.min(1, p + Math.min(500, t - last) / ms));
      last = t;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, trace.content]);

  useEffect(() => {
    breath.current = startBreath();
    return () => breath.current?.stop();
  }, []);
  useEffect(() => {
    breath.current?.set(phase === "reading" ? tracePose(progress).breath : 0);
  }, [progress, phase]);

  const send = useCallback(async () => {
    setPhase("sending");
    const r = kind === "capsule" ? await readCapsule(trace.id) : await collectTrace(trace.id);
    if (!r) {
      setPhase("failed");
      return;
    }
    setPhase("home");
    playSfx("find");
    if (kind === "capsule") capsulesChanged();
    onHome(r.nodeId);
  }, [trace.id, kind, onHome]);

  useEffect(() => {
    if (phase === "reading" && progress >= 1) void send();
  }, [phase, progress, send]);

  const keep = async () => {
    const text = line.trim();
    if (!text) return;
    setLineState("busy");
    const r = kind === "capsule" ? await keepCapsuleLine(trace.id, text) : await keepTraceLine(trace.id, text);
    if (!r) {
      setLineState("failed");
      return;
    }
    setPaid(r.fuelEarned);
    setLineState("kept");
    onLineKept();
  };

  const wave = async () => {
    if (await dismissTrace(trace.id)) onGone();
    else setNote("That didn't go through. Try again.");
  };

  const pose = tracePose(phase === "failed" ? 0 : progress);
  const home = phase === "home";
  // Reduced motion: it fades from the memory and appears beside her light, and nothing travels.
  const strokeStyle = calm
    ? { opacity: home ? 1 : 1 - pose.lift * 0.8, transform: home ? "translate(214px, -28px) scale(0.55)" : "none" }
    : { transform: home ? "translate(214px, -28px) rotate(0deg) scale(0.55)" : `translate(0px, ${-pose.lift * 40}px) rotate(${pose.lean}deg)` };

  return createPortal(
    <div className="trace-scrim" onClick={onClose}>
      <div ref={sheetRef} className="trace-sheet" role="dialog" aria-modal="true" aria-labelledby="trace-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <header className="trace-head">
          <h2 id="trace-title">{trace.label}</h2>
          <button type="button" className="srs-close" onClick={onClose} aria-label="Close this memory">
            ✕ Close
          </button>
        </header>
        <svg className={`trace-stage is-${phase}${calm ? " is-calm" : ""}`} viewBox="0 0 320 88" aria-hidden="true" data-progress={progress.toFixed(3)}>
          <defs>
            <radialGradient id="trace-glow-star">
              <stop offset="0" stopColor="#fffaf0" stopOpacity="1" />
              <stop offset="0.35" stopColor="#ffe9c9" stopOpacity="0.45" />
              <stop offset="1" stopColor="#cfd8ff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="trace-glow-her">
              <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
              <stop offset="0.4" stopColor="#bfe9ff" stopOpacity="0.35" />
              <stop offset="1" stopColor="#bfe9ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className="trace-warm" cx="52" cy="62" r="30" style={{ opacity: 0.2 + pose.star * 0.8 }} />
          <circle className="trace-star" cx="52" cy="62" r="6" />
          <circle className="trace-her-halo" cx="266" cy="28" r="26" />
          <circle className="trace-her" cx="266" cy="28" r="4" />
          <g className="trace-stroke" style={strokeStyle}>
            {kind === "capsule" ? (
              // Her seal: a plain disc of wax, round and unmarked, as she gives it (obj.fold-wax).
              <circle className="trace-seal" cx="53" cy="56" r="9" />
            ) : (
              <path d="M44 66 C48 54 58 60 62 46" />
            )}
          </g>
        </svg>
        <p className="trace-say" role="status">
          {(kind === "capsule" ? SAY_QUIET : SAY)[phase]}
        </p>
        <div
          ref={textRef}
          className="trace-text"
          tabIndex={0}
          role="region"
          aria-label="The memory"
          onScroll={(e) => {
            const p = scrollProgress(e.currentTarget);
            if (p !== null && phase === "reading") read(p);
          }}
        >
          <time dateTime={trace.createdAt}>
            {new Date(trace.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
          </time>
          <p>{trace.content || trace.label}</p>
        </div>
        <footer className="trace-foot">
          {phase === "failed" && (
            <button type="button" className="trace-main" onClick={() => void send()}>
              Try again
            </button>
          )}
          {(phase === "reading" || phase === "sending") && (
            <>
              <button type="button" className="trace-main" disabled={phase === "sending"} onClick={() => read(1)}>
                I've read it
              </button>
              {kind === "trace" && (
                <button type="button" className="trace-quiet" disabled={phase === "sending"} onClick={() => void wave()}>
                  Not this one
                </button>
              )}
            </>
          )}
          {home && lineState !== "kept" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void keep();
              }}
            >
              <label>
                How do you see it now? (optional)
                <textarea rows={2} maxLength={TRACE_LINE_MAX} value={line} disabled={lineState === "busy"} onChange={(e) => setLine(e.target.value)} />
              </label>
              <button type="submit" className="trace-main" disabled={!line.trim() || lineState === "busy"}>
                Keep this line · +{EARN_TRACE_LINE} fuel
              </button>
            </form>
          )}
          {lineState === "failed" && <p role="alert">That line didn't save. It's still here, so try again.</p>}
          {lineState === "kept" && <p role="status">Kept beside the memory.{paid > 0 ? ` +${paid} fuel.` : ""}</p>}
          {note && <p role="alert">{note}</p>}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
