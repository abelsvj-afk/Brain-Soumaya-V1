import { Router } from "express";
import type { AppContext } from "../../context.js";
import { getRecap, latestRecap, listRecapWeeks, markRecapSeen } from "../../recap/recap.js";
import { spaceOf } from "../middleware.js";

const WEEK = /^\d{4}-\d{2}-\d{2}$/;

/** The Sunday recap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4.4). */
export function recapRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/latest", async (_req, res) => {
    res.json(await latestRecap(ctx, spaceOf(res)));
  });
  r.get("/weeks", (_req, res) => {
    res.json({ weeks: listRecapWeeks(ctx.handle, spaceOf(res)) });
  });
  r.get("/", (req, res) => {
    const week = String(req.query.week ?? "");
    if (!WEEK.test(week)) {
      res.status(400).json({ error: "week must be YYYY-MM-DD (that week's Monday)" });
      return;
    }
    const recap = getRecap(ctx.handle, spaceOf(res), week);
    if (!recap) {
      res.status(404).json({ error: "No recap for that week." });
      return;
    }
    res.json(recap);
  });
  r.post("/:week/seen", (req, res) => {
    if (!WEEK.test(req.params.week)) {
      res.status(400).json({ error: "week must be YYYY-MM-DD" });
      return;
    }
    res.json({ ok: markRecapSeen(ctx.handle, spaceOf(res), req.params.week) });
  });
  return r;
}
