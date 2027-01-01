/**
 * The Static, slice 1 (docs/specs/static-swells-and-first-knot-2027-01-01.md): swells that rise on their own, at random,
 * and the first Knot.
 *
 * Nothing runs while the user is away. A swell is rolled only when the app asks for the travel state (opening the app, or
 * arriving in a world), from a seed and the hours since the last look (`rollSwells` in shared), so a restart or a late
 * look changes nothing. The odds per hour are flat and only the last day and a half is rolled, so time away never brings
 * more. The Static writes only its own two tables and the Lumen it pays: never a memory, fuel, streak or the travel ledger.
 */
import { randomUUID } from "node:crypto";
import {
  FACTION_FEAR_STRAIN,
  KNOT_DAYS_TO_UNDO,
  KNOT_OF_STRAIN,
  KNOT_REST_MS,
  LUMEN_KNOT_UNDONE,
  LUMEN_SWELL_CLEARED,
  STATIC_CALM_AFTER_MS,
  SWELL_PUSHES_TO_CLEAR,
  WORLD_GOVERNORS,
  knotWakes,
  rollSwells,
  type StaticFlare,
  type StaticKnotView,
  type StaticStrain,
  type StaticSwellView,
  type StaticView,
} from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { localDay, spaceTimezone } from "../agent/notify/policy.js";

const iso = (ms: number): string => new Date(ms).toISOString();

interface SwellRow {
  id: string;
  world: string;
  strain: StaticStrain;
  started_at: string;
  ends_at: string;
  pushes: number;
  state: "open" | "cleared" | "passed";
}

interface KnotRow {
  id: string;
  knot: string;
  world: string;
  strain: StaticStrain;
  swell_id: string;
  woke_at: string;
  days: number;
  last_day: string | null;
  undone_at: string | null;
}

/** The strain a world's swell carries: its governor's fear. An ungoverned world carries the Undertow's. */
export function strainOf(world: string): StaticStrain {
  const gov = WORLD_GOVERNORS[world];
  return gov ? FACTION_FEAR_STRAIN[gov] : "haze";
}

function dayKey(h: DbHandle, spaceId: string, nowMs: number): string {
  try {
    return localDay(new Date(nowMs), spaceTimezone(h.sqlite, spaceId));
  } catch {
    return iso(nowMs).slice(0, 10);
  }
}

const openSwells = (h: DbHandle, spaceId: string): SwellRow[] =>
  h.sqlite.prepare(`SELECT * FROM static_swells WHERE space_id = ? AND state = 'open' ORDER BY started_at, id`).all(spaceId) as SwellRow[];

const awakeKnot = (h: DbHandle, spaceId: string): KnotRow | undefined =>
  h.sqlite.prepare(`SELECT * FROM static_knots WHERE space_id = ? AND undone_at IS NULL ORDER BY woke_at DESC LIMIT 1`).get(spaceId) as
    | KnotRow
    | undefined;

/**
 * Bring the Static up to now for one brain. Call it only where the user is looking: the travel state read (the app
 * opening) and arrival in a world. `worlds` are the worlds a swell may rise in (reached, open, never home).
 */
export function settleStatic(h: DbHandle, spaceId: string, worlds: readonly string[], currentWorld: string, nowMs: number = Date.now()): void {
  h.sqlite
    .transaction(() => {
      h.sqlite.prepare(`INSERT OR IGNORE INTO space_meta (space_id) VALUES (?)`).run(spaceId);
      const meta = h.sqlite.prepare(`SELECT static_settled_at AS at FROM space_meta WHERE space_id = ?`).get(spaceId) as
        | { at: string | null }
        | undefined;
      const lastMs = meta?.at ? Date.parse(meta.at) : nowMs - 60 * 60_000;
      if (nowMs <= lastMs) return;
      const knot = awakeKnot(h, spaceId);

      // Swells whose time is up drift off on their own, unless a Knot holds them. Missing one costs nothing.
      for (const s of openSwells(h, spaceId)) {
        if (Date.parse(s.ends_at) <= nowMs && s.id !== knot?.swell_id) {
          h.sqlite.prepare(`UPDATE static_swells SET state = 'passed' WHERE id = ?`).run(s.id);
        }
      }

      // After a long break, the first look back is calm where you are.
      const calm = nowMs - lastMs >= STATIC_CALM_AFTER_MS;
      if (calm) {
        for (const s of openSwells(h, spaceId)) {
          if (s.world === currentWorld && s.id !== knot?.swell_id) h.sqlite.prepare(`UPDATE static_swells SET state = 'passed' WHERE id = ?`).run(s.id);
        }
      }

      const busy = new Map(openSwells(h, spaceId).map((s) => [s.world, Date.parse(s.ends_at)] as const));
      const eligible = worlds.filter((w) => w !== "home" && w !== "eternity" && !(calm && w === currentWorld));
      const insert = h.sqlite.prepare(
        `INSERT OR IGNORE INTO static_swells (id, space_id, world, strain, started_at, ends_at, pushes, state) VALUES (?, ?, ?, ?, ?, ?, 0, 'open')`,
      );
      let lastKnotMs = (h.sqlite.prepare(`SELECT MAX(woke_at) AS at FROM static_knots WHERE space_id = ?`).get(spaceId) as { at: string | null }).at;
      let knotAwake = !!knot;
      for (const r of rollSwells(spaceId, eligible, lastMs, nowMs, busy)) {
        if (r.endMs <= nowMs) continue; // It came and went unseen: nothing is lost.
        const id = `${spaceId}:${r.world}:${r.startMs}`;
        const strain = strainOf(r.world);
        if (insert.run(id, spaceId, r.world, strain, iso(r.startMs), iso(r.endMs)).changes === 0) continue;
        const rested = !lastKnotMs || r.startMs - Date.parse(lastKnotMs) >= KNOT_REST_MS;
        if (!knotAwake && rested && knotWakes(spaceId, id)) {
          const k = KNOT_OF_STRAIN[strain];
          h.sqlite
            .prepare(`INSERT INTO static_knots (id, space_id, knot, world, strain, swell_id, woke_at, days) VALUES (?, ?, ?, ?, ?, ?, ?, 0)`)
            .run(randomUUID(), spaceId, k.id, r.world, strain, id, iso(r.startMs));
          knotAwake = true;
          lastKnotMs = iso(r.startMs);
        }
      }
      h.sqlite.prepare(`UPDATE space_meta SET static_settled_at = ? WHERE space_id = ?`).run(iso(nowMs), spaceId);
    })
    .immediate();
}

function knotView(k: KnotRow): StaticKnotView {
  return {
    id: k.id,
    knot: k.knot,
    name: KNOT_OF_STRAIN[k.strain]?.name ?? "a Knot",
    world: k.world,
    strain: k.strain,
    wokeAt: k.woke_at,
    days: k.days,
    daysToUndo: KNOT_DAYS_TO_UNDO,
  };
}

/** The Static as it stands. Reads only: call `settleStatic` first where the user is looking. */
export function staticView(h: DbHandle, spaceId: string): StaticView {
  try {
    const knot = awakeKnot(h, spaceId);
    const kv = knot ? knotView(knot) : null;
    const swells: StaticSwellView[] = openSwells(h, spaceId).map((s) => ({
      id: s.id,
      world: s.world,
      strain: s.strain,
      startedAt: s.started_at,
      endsAt: s.ends_at,
      pushes: s.pushes,
      pushesToClear: SWELL_PUSHES_TO_CLEAR,
      heldBy: kv && knot!.swell_id === s.id ? kv : null,
    }));
    return { swells, knot: kv };
  } catch (err) {
    console.error("[static] could not read the Static:", err);
    return { swells: [], knot: null };
  }
}

/** The swell over this world right now, if any. Reads only what was settled; never rolls. */
export function swellOver(h: DbHandle, spaceId: string, world: string, nowMs: number = Date.now()): { strain: StaticStrain } | null {
  try {
    const knot = awakeKnot(h, spaceId);
    const s = openSwells(h, spaceId).find((r) => r.world === world && (Date.parse(r.ends_at) > nowMs || r.id === knot?.swell_id));
    return s ? { strain: s.strain } : null;
  } catch {
    return null;
  }
}

const pay = (h: DbHandle, spaceId: string, reason: string, ref: string, lumen: number, nowMs: number) =>
  h.sqlite
    .prepare(`INSERT OR IGNORE INTO lumen_ledger (space_id, delta, reason, ref, created_at) VALUES (?, ?, ?, ?, ?)`)
    .run(spaceId, lumen, reason, ref, iso(nowMs)).changes > 0
    ? lumen
    : 0;

/**
 * A recall, done while the user is in `world` (Flare). It pushes back the swell there; against a Knot it counts one day of
 * recall, at most one a day. Returns what it did, or null when there is no Static there. The caller holds no transaction.
 */
export function flareStatic(h: DbHandle, spaceId: string, world: string, nowMs: number = Date.now()): StaticFlare | null {
  try {
    return h.sqlite
      .transaction((): StaticFlare | null => {
        const knot = awakeKnot(h, spaceId);
        const swell = openSwells(h, spaceId).find((s) => s.world === world && (Date.parse(s.ends_at) > nowMs || s.id === knot?.swell_id));
        if (!swell) return null;
        if (knot && knot.swell_id === swell.id) {
          const today = dayKey(h, spaceId, nowMs);
          const counted = knot.last_day !== today;
          const days = counted ? knot.days + 1 : knot.days;
          const undone = days >= KNOT_DAYS_TO_UNDO;
          h.sqlite
            .prepare(`UPDATE static_knots SET days = ?, last_day = ?, undone_at = ? WHERE id = ?`)
            .run(days, today, undone ? iso(nowMs) : null, knot.id);
          let lumen = 0;
          if (undone) {
            h.sqlite.prepare(`UPDATE static_swells SET state = 'cleared', pushes = ? WHERE id = ?`).run(SWELL_PUSHES_TO_CLEAR, swell.id);
            lumen = pay(h, spaceId, "static-knot", knot.id, LUMEN_KNOT_UNDONE, nowMs);
          }
          return {
            world,
            knot: { name: KNOT_OF_STRAIN[knot.strain]?.name ?? "a Knot", days, daysToUndo: KNOT_DAYS_TO_UNDO, undone, countedToday: counted },
            lumen,
          };
        }
        const pushes = Math.min(SWELL_PUSHES_TO_CLEAR, swell.pushes + 1);
        const cleared = pushes >= SWELL_PUSHES_TO_CLEAR;
        h.sqlite.prepare(`UPDATE static_swells SET pushes = ?, state = ? WHERE id = ?`).run(pushes, cleared ? "cleared" : "open", swell.id);
        const lumen = cleared ? pay(h, spaceId, "static-swell", swell.id, LUMEN_SWELL_CLEARED, nowMs) : 0;
        return { world, swell: { pushes, pushesToClear: SWELL_PUSHES_TO_CLEAR, cleared }, lumen };
      })
      .immediate();
  } catch (err) {
    console.error("[static] a recall could not reach the Static:", err);
    return null;
  }
}
