import { durationWords, scoutPhase, type ScoutView } from "@brain/shared";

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
