/**
 * Soumaya's face (docs/specs/soumaya-face-2026-12-30.md). The name is from when she was drawn as an eye;
 * the props are unchanged. Small places get her still portrait. `live` (chat header, HUD) plays the look
 * that matches what she is doing. Her lips never move as speech.
 */
import { useEffect, useState } from "react";
import type { ChatMood } from "@brain/shared";

export type EyeState = "idle" | "listening" | "thinking";
export type Look = "calm" | "thinking" | "ready" | "happy" | "concerned";

/** How long she holds "about to answer" once the reply is in. */
export const READY_MS = 2600;

/** Takes of "about to answer" (same held lips, different head and eye movement), so it never reads as one loop. */
export const READY_TAKES = ["ready", "ready2", "ready3"] as const;
let lastTake = -1;
/** Any take but the one she just used. */
export function nextTake(random = Math.random): (typeof READY_TAKES)[number] {
  const others = READY_TAKES.map((_, i) => i).filter((i) => i !== lastTake);
  lastTake = others[Math.floor(random() * others.length)]!;
  return READY_TAKES[lastTake]!;
}

export function lookFor(state: EyeState, mood: ChatMood): Look {
  if (state === "thinking") return "thinking";
  if (state === "listening") return "calm";
  if (mood === "happy" || mood === "excited" || mood === "warm") return "happy";
  if (mood === "concerned" || mood === "sad") return "concerned";
  return "calm";
}

const stillOnly = (): boolean =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function SoumayaEye({
  state = "idle",
  mood = "neutral",
  size = 30,
  live = false,
}: {
  state?: EyeState;
  mood?: ChatMood;
  size?: number;
  live?: boolean;
}) {
  // Leaving "thinking" shows "ready" briefly before the reply's mood.
  const [was, setWas] = useState(state);
  const [take, setTake] = useState<string | null>(null);
  if (was !== state) {
    setWas(state);
    setTake(was === "thinking" && state === "idle" ? nextTake() : null);
  }
  useEffect(() => {
    if (!take) return;
    const t = window.setTimeout(() => setTake(null), READY_MS);
    return () => window.clearTimeout(t);
  }, [take]);

  const look: Look = take ? "ready" : lookFor(state, mood);
  const clip = take ?? look;

  return (
    <span className={`soumaya-face ${state}`} data-look={look} style={{ width: size, height: size }} aria-hidden="true">
      <img src="/soumaya/still.webp" alt="" width={size} height={size} />
      {live && !stillOnly() && (
        <video
          key={clip}
          src={`/soumaya/${clip}.mp4`}
          autoPlay
          muted
          playsInline
          loop={look !== "ready"}
          disablePictureInPicture
          // A browser that cannot play it leaves the still picture showing.
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
    </span>
  );
}
