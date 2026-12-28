import { Router } from "express";
import type { AppContext } from "../../context.js";
import { listEvents, meetingsInProgress, visitedWorlds } from "../../worlds/worldEvents.js";
import { spaceOf } from "../middleware.js";

/**
 * World events read API (Slice 1) — read-only. Scoping rule (amendment
 * 2026-12-28): a brain only ever sees events for worlds it has visited,
 * and nothing here can expose relic positions (events carry place ids
 * from the placeLore registry, never coordinates).
 */
export function worldEventsRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/", (req, res) => {
    const spaceId = spaceOf(res);
    const visited = new Set(visitedWorlds(ctx.handle, spaceId));
    const world = typeof req.query.world === "string" ? req.query.world : undefined;
    if (world && !visited.has(world)) return res.json({ events: [] });
    const num = (v: unknown) => (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
    const events = listEvents(ctx.handle, spaceId, {
      world,
      placeId: typeof req.query.place === "string" ? req.query.place : undefined,
      actor: typeof req.query.actor === "string" ? req.query.actor : undefined,
      kind: typeof req.query.kind === "string" ? req.query.kind : undefined,
      sinceMs: num(req.query.since),
      untilMs: num(req.query.until),
      limit: num(req.query.limit),
    }).filter((e) => e.world !== null && visited.has(e.world));
    return res.json({ events });
  });

  r.get("/meetings/now", (_req, res) => {
    const spaceId = spaceOf(res);
    const visited = new Set(visitedWorlds(ctx.handle, spaceId));
    const meetings = meetingsInProgress(ctx.handle, spaceId, Date.now()).filter(
      (e) => e.world !== null && visited.has(e.world),
    );
    return res.json({ meetings });
  });

  return r;
}
