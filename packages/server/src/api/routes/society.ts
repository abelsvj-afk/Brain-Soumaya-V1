import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { spaceOf } from "../middleware.js";
import { computeSociety, setReflect } from "../../society/society.js";
import { visitedWorlds } from "../../worlds/worldEvents.js";
import { TravelRepo } from "../../repositories/travel.repo.js";

/**
 * The society's reading of this brain (docs/specs/npc-hive-society-2026-10-30.md). Numbers and words only — never memory text. Optional: PUT /reflect turns the
 * reflection off (a neutral, still-living society; nothing is read) or back on. Validate → delegate → json.
 */
export function societyRoutes(ctx: AppContext): Router {
  const r = Router();

  // Where this brain has been (docs/specs/society-upgrade-2026-12-31.md §3): the panel lists only reached worlds, and a petition (§5) is only valid in one.
  const reading = (spaceId: string) => {
    let currentWorld = "home";
    try {
      currentWorld = new TravelRepo(ctx.handle, spaceId).currentWorld();
    } catch {
      /* travel tables missing on a very old volume: home */
    }
    const reached = [...new Set([...visitedWorlds(ctx.handle, spaceId), currentWorld])].filter((w) => w !== "home");
    // Today's ordinances are the server's word (Slice B): fixed for the day, the same ones that set fares and sightings.
    const read = computeSociety(ctx.handle, spaceId);
    const ordinances = new TravelRepo(ctx.handle, spaceId).ordinances();
    return { ...read, society: { ...read.society, ordinances }, reached, currentWorld, ordinances };
  };

  r.get("/", (_req, res) => {
    res.json(reading(spaceOf(res)));
  });

  const body = z.object({ reflect: z.boolean() });
  r.put("/reflect", (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Expected { reflect: boolean }." });
      return;
    }
    setReflect(ctx.handle, spaceOf(res), parsed.data.reflect);
    res.json(reading(spaceOf(res)));
  });

  return r;
}
