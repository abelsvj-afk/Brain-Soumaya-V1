/** Lumen and her stats (docs/specs/lumen-and-her-stats-2026-12-31.md). There is no route that buys Lumen or trades it. */
import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { spaceOf } from "../middleware.js";
import { growthView, raiseStat, undoRaise } from "../../soumaya/lumen.js";
import { soumayaFactionView } from "../../soumaya/faction.js";

const RaiseBody = z.object({ fromLevel: z.number().int().min(0).max(100) });
const StatParam = z.string().min(1).max(20);

const REFUSED: Record<string, { status: number; error: string }> = {
  unknown: { status: 404, error: "She has no such stat." },
  "not-yet": { status: 409, error: "This one opens with expeditions." },
  top: { status: 409, error: "Already at its highest level." },
  stale: { status: 409, error: "It changed since you looked." },
  short: { status: 409, error: "Not enough Lumen yet." },
  budget: { status: 409, error: "Every level her light can hold is placed." },
};

export function soumayaGrowthRoutes(ctx: AppContext): Router {
  const r = Router();

  // Who she stands with and the gift that is on (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §2). Reading it observes today.
  r.get("/faction", (_req, res) => {
    res.json(soumayaFactionView(ctx.handle, spaceOf(res)));
  });

  r.get("/growth", (_req, res) => {
    res.json(growthView(ctx.handle, spaceOf(res)));
  });

  r.post("/stats/:stat/raise", (req, res) => {
    const stat = StatParam.safeParse(req.params.stat);
    const body = RaiseBody.safeParse(req.body);
    if (!stat.success || !body.success) {
      res.status(400).json({ error: "Body must be { fromLevel }" });
      return;
    }
    const refused = raiseStat(ctx.handle, spaceOf(res), stat.data, body.data.fromLevel);
    if (refused) {
      const r2 = REFUSED[refused]!;
      res.status(r2.status).json({ error: r2.error, code: refused, growth: growthView(ctx.handle, spaceOf(res)) });
      return;
    }
    res.json(growthView(ctx.handle, spaceOf(res)));
  });

  r.post("/stats/:stat/undo", (req, res) => {
    const stat = StatParam.safeParse(req.params.stat);
    if (!stat.success) {
      res.status(400).json({ error: "Unknown stat" });
      return;
    }
    if (!undoRaise(ctx.handle, spaceOf(res), stat.data)) {
      res.status(409).json({ error: "Too late to undo.", growth: growthView(ctx.handle, spaceOf(res)) });
      return;
    }
    res.json(growthView(ctx.handle, spaceOf(res)));
  });

  return r;
}
