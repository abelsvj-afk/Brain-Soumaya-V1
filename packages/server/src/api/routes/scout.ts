/** Soumaya's scout: where she is, the app's "I'm here", and the stop switch. */
import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { spaceOf } from "../middleware.js";
import { scoutView, setScoutStopped, userSeen, witnessTogether } from "../../soumaya/scout.js";

const StopBody = z.object({ stopped: z.boolean() });
const HereBody = z.object({ world: z.string().min(1).max(40) });

export function scoutRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/", (_req, res) => {
    res.json(scoutView(ctx.handle, spaceOf(res)));
  });

  r.post("/seen", (_req, res) => {
    res.json({ returned: userSeen(ctx.handle, spaceOf(res)) });
  });

  r.post("/here", (req, res) => {
    const parsed = HereBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { world: string }" });
      return;
    }
    res.json({ recorded: witnessTogether(ctx.handle, spaceOf(res), parsed.data.world) });
  });

  r.post("/stop", (req, res) => {
    const parsed = StopBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { stopped: boolean }" });
      return;
    }
    setScoutStopped(ctx.handle, spaceOf(res), parsed.data.stopped);
    res.json(scoutView(ctx.handle, spaceOf(res)));
  });

  return r;
}
