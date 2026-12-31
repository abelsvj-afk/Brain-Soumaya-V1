import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { answerFind, dailyQuests } from "../../quests/daily.js";
import { spaceOf } from "../middleware.js";

const ScoutBody = z.object({ tripId: z.string().min(1).max(64), keep: z.boolean() });

/** Today's cards. The rest finish themselves when the user does the work. */
export function questsRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/", (_req, res) => {
    res.json(dailyQuests(ctx.handle, spaceOf(res)));
  });

  r.post("/scout", (req, res) => {
    const parsed = ScoutBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { tripId: string, keep: boolean }" });
      return;
    }
    if (!answerFind(ctx.handle, spaceOf(res), parsed.data.tripId, parsed.data.keep)) {
      res.status(404).json({ error: "She has no such find waiting" });
      return;
    }
    res.json(dailyQuests(ctx.handle, spaceOf(res)));
  });

  return r;
}
