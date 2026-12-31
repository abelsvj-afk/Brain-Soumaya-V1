/**
 * Soumaya's faction: observing a day, joining, switching, and what her panel shows
 * (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2, §2b, §2c).
 *
 * Observed at most once a brain-local day (the minute tick, or reading her faction). It reads only the society's
 * standings, which already come from the brain's own last 90 days; nothing new is read from memories. The log is
 * append-only: a join, a switch, or one `watch` row a day recording which faction led if not hers.
 */
import {
  FACTIONS, FACTION_GIFTS, decideFaction, fadeDaysLeft, fadeStrength,
  type FactionId, type FactionWatch, type FactionGiftView, type SoumayaFactionView,
} from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { computeSociety, getReflect } from "../society/society.js";
import { NotificationsRepo } from "../repositories/notifications.repo.js";
import { factionDay, factionNow, loggedFaction } from "./factionLog.js";

const nameOf = (id: FactionId) => FACTIONS.find((f) => f.id === id)?.name ?? id;

/** Observe today once. Returns what happened ("none" when today was already observed or nothing changed). */
export function observeSoumayaFaction(h: DbHandle, spaceId: string, nowMs = Date.now()): "join" | "switch" | "stay" | "none" {
  const today = factionDay(h, spaceId, nowMs);
  // Cheap checks first: the minute tick calls this for every brain.
  const seenToday = () =>
    !!h.sqlite.prepare(`SELECT 1 FROM soumaya_faction_log WHERE space_id = ? AND day = ? LIMIT 1`).get(spaceId, today);
  if (seenToday() || !getReflect(h, spaceId)) return "none";
  const { reflect, society } = computeSociety(h, spaceId, nowMs);
  if (!reflect || !society.reflects) return "none";
  return h.sqlite.transaction((): "join" | "switch" | "stay" | "none" => {
    if (seenToday()) return "none";
    const logged = loggedFaction(h, spaceId, nowMs);
    const recent = (
      h.sqlite
        .prepare(
          `SELECT day, challenger, lead FROM soumaya_faction_log
           WHERE space_id = ? AND kind = 'watch' ORDER BY day DESC LIMIT 14`,
        )
        .all(spaceId) as { day: string; challenger: FactionId | null; lead: number | null }[]
    ).map((r): FactionWatch => ({ day: r.day, challenger: r.challenger, lead: r.lead ?? 0 }));
    const d = decideFaction({
      current: logged.current,
      sinceDay: logged.since,
      today,
      standings: society.factions.map((f) => ({ id: f.id, standing: f.standing })),
      confidence: society.confidence,
      recent,
    });
    const insert = h.sqlite.prepare(
      `INSERT OR IGNORE INTO soumaya_faction_log (space_id, day, kind, faction, challenger, lead, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const at = new Date(nowMs).toISOString();
    if (d.kind === "none") return "none";
    if (d.kind === "stay") {
      insert.run(spaceId, today, "watch", logged.current, d.watch.challenger, d.watch.lead, at);
      return "stay";
    }
    insert.run(spaceId, today, d.kind, d.faction, null, null, at);
    const text =
      d.kind === "join"
        ? `Soumaya has taken a place with ${nameOf(d.faction)}. Your memories have been leaning their way. ${FACTION_GIFTS[d.faction].words} while she stands with them.`
        : `Soumaya has left ${nameOf(logged.current!)} and stands with ${nameOf(d.faction)} now. ${nameOf(logged.current!)}'s gift will fade over three weeks.`;
    new NotificationsRepo(h, spaceId).record({ source: "society", text, icon: "⚑", dedupeKey: `faction:${today}` });
    return d.kind;
  })();
}

/** Her panel's view. Observes today first, so opening the panel is enough to keep her up to date. */
export function soumayaFactionView(h: DbHandle, spaceId: string, nowMs = Date.now()): SoumayaFactionView {
  try {
    observeSoumayaFaction(h, spaceId, nowMs);
  } catch (err) {
    console.error("[faction] couldn't observe today", err);
  }
  const { reflect } = computeSociety(h, spaceId, nowMs);
  const f = factionNow(h, spaceId, nowMs);
  if (!f.current || !f.since) return { reflect, faction: null, gifts: [] };
  const gifts: FactionGiftView[] = [{ faction: f.current, name: nameOf(f.current), words: FACTION_GIFTS[f.current].words, fadingDaysLeft: null }];
  if (f.previous && f.previous !== f.current && f.daysSinceSwitch !== null && fadeStrength(f.daysSinceSwitch) > 0)
    gifts.push({ faction: f.previous, name: nameOf(f.previous), words: FACTION_GIFTS[f.previous].words, fadingDaysLeft: fadeDaysLeft(f.daysSinceSwitch) });
  return { reflect, faction: { id: f.current, name: nameOf(f.current), since: f.since }, gifts };
}
