import { Router } from "express";
import { z } from "zod";
import { CHECKIN_LINE_MAX, CHECKIN_MOODS } from "@brain/shared";
import type { AppContext } from "../../context.js";
import { checkinToday, setCheckin } from "../../checkin/checkin.js";
import { getCheckinReminder, setCheckinReminder } from "../../checkin/reminder.js";
import { spaceOf } from "../middleware.js";

const Body = z.object({
  mood: z.enum(CHECKIN_MOODS),
  line: z.string().max(CHECKIN_LINE_MAX).optional(),
});

/** The evening mood tap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3.5). */
export function checkinRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/today", (_req, res) => {
    res.json(checkinToday(ctx.handle, spaceOf(res)));
  });
  r.put("/today", async (req, res) => {
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { mood: heavy|low|steady|good|bright, line?: string }" });
      return;
    }
    res.json(await setCheckin(ctx, spaceOf(res), parsed.data.mood, parsed.data.line));
  });
  r.get("/reminder", (_req, res) => {
    res.json({ on: getCheckinReminder(ctx.handle, spaceOf(res)) });
  });
  r.put("/reminder", (req, res) => {
    const parsed = z.object({ on: z.boolean() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { on: boolean }" });
      return;
    }
    setCheckinReminder(ctx.handle, spaceOf(res), parsed.data.on);
    res.json({ on: parsed.data.on });
  });
  return r;
}
