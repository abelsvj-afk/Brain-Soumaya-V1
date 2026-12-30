import { durationWords, scoutPhase, type ScoutTrip, type ScoutView } from "@brain/shared";

/** One or two words for the button under her face; null when she is aboard. */
export function scoutActivity(view: ScoutView | null, nowMs: number): "Flying out" | "Scouting" | "Returning" | null {
  if (!view?.out) return null;
  const { phase } = scoutPhase(view.out, nowMs);
  return phase === "out" ? "Flying out" : phase === "there" ? "Scouting" : phase === "back" ? "Returning" : null;
}

/** What to say about her latest trip when the user comes back: what she is doing now, not what she set out to do. */
export function scoutNotice(t: ScoutTrip, nowMs: number): string {
  const { phase, msLeft } = scoutPhase(t, nowMs);
  if (phase === "out") return `Her scout is flying out to ${t.destinationName}.`;
  if (phase === "there") return `Her scout is scouting ${t.destinationName}.`;
  if (phase === "back") return `Her scout is returning from ${t.destinationName}, ${durationWords(msLeft)} left.`;
  return t.reached
    ? `While you were away she went to ${t.destinationName}.`
    : `She turned back ${Math.round(t.progress * 100)}% of the way to ${t.destinationName}.`;
}

/** Where she is, in a few words. */
export function scoutWords(view: ScoutView, nowMs: number): string {
  const t = view.out;
  if (!t) return view.stopped ? "Scouting stopped" : "Aboard with you";
  const p = scoutPhase(t, nowMs);
  if (p.phase === "out") return `${Math.round(p.at * 100)}% of the way to ${t.destinationName}`;
  if (p.phase === "there") return `Watching ${t.destinationName}`;
  if (p.phase === "back") return `Flying home, ${durationWords(p.msLeft)} left`;
  return "Aboard with you";
}

/** The line under her name at the top of her panel: what she is doing, where, and how long is left. Null when aboard. */
export function scoutHeadline(view: ScoutView | null, nowMs: number): string | null {
  const t = view?.out;
  if (!t) return null;
  const { phase, msLeft } = scoutPhase(t, nowMs);
  if (phase === "out") return `Flying out to ${t.destinationName}`;
  if (phase === "there") return `Scouting ${t.destinationName}`;
  if (phase === "back") return `Returning from ${t.destinationName} · ${durationWords(msLeft)} left`;
  return null;
}
