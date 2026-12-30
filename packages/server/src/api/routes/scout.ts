/** Soumaya's scout: where she is, the app's "I'm here", and the stop switch. */
import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { spaceOf } from "../middleware.js";
import { completeQuest } from "../../quests/daily.js";
import { dismissFind } from "../../soumaya/knacks.js";
import { scoutView, sendErrand, sendScout, setScoutStopped, teleportScout, turnScoutBack, userSeen, witnessTogether } from "../../soumaya/scout.js";

const StopBody = z.object({ stopped: z.boolean() });
const RecallBody = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("fly") }),
  z.object({ mode: z.literal("teleport"), maxFuel: z.number().int().min(0).max(1000) }),
]);
const SendBody = z.object({ destination: z.string().min(1).max(40) });
const DismissBody = z.object({ tripId: z.string().min(1).max(64) });
const ErrandBody = z.object({ id: z.string().min(1).max(40) });
const HereBody = z.object({ world: z.string().min(1).max(40) });

export function scoutRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/", (_req, res) => {
    res.json(scoutView(ctx.handle, spaceOf(res)));
  });

  r.post("/seen", (_req, res) => {
    res.json({ returned: userSeen(ctx.handle, spaceOf(res)) });
  });

  r.post("/recall", (req, res) => {
    const parsed = RecallBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Body must be { mode: "fly" } or { mode: "teleport", maxFuel }' });
      return;
    }
    let refused: "aboard" | "price" | "fuel" | null = null;
    if (parsed.data.mode === "fly") turnScoutBack(ctx.handle, spaceOf(res));
    else {
      const done = teleportScout(ctx.handle, spaceOf(res), parsed.data.maxFuel);
      if (!done.ok) refused = done.why;
    }
    res.json({ view: scoutView(ctx.handle, spaceOf(res)), refused });
  });

  r.post("/send", (req, res) => {
    const parsed = SendBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { destination: string }" });
      return;
    }
    const refused = sendScout(ctx.handle, spaceOf(res), parsed.data.destination);
    res.json({ view: scoutView(ctx.handle, spaceOf(res)), refused });
  });

  r.post("/errand", (req, res) => {
    const parsed = ErrandBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { id: string }" });
      return;
    }
    const refused = sendErrand(ctx.handle, spaceOf(res), parsed.data.id);
    res.json({ view: scoutView(ctx.handle, spaceOf(res)), refused });
  });

  r.post("/here", (req, res) => {
    const parsed = HereBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { world: string }" });
      return;
    }
    res.json({ recorded: witnessTogether(ctx.handle, spaceOf(res), parsed.data.world) });
  });

  r.post("/dismiss", (req, res) => {
    const parsed = DismissBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { tripId: string }" });
      return;
    }
    dismissFind(ctx.handle, spaceOf(res), parsed.data.tripId);
    completeQuest(ctx.handle, spaceOf(res), "scout", [parsed.data.tripId]);
    res.json(scoutView(ctx.handle, spaceOf(res)));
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
