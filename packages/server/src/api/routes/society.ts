import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { spaceOf } from "../middleware.js";
import { computeSociety, setReflect } from "../../society/society.js";
import { PetitionError, metFactions, petition, petitionsNow } from "../../society/petitions.js";
import { marketLines } from "@brain/shared";
import { marketFor } from "../../society/market.js";
import { visitedWorlds } from "../../worlds/worldEvents.js";
import { TravelRepo } from "../../repositories/travel.repo.js";
import { groundTotals } from "../../station/ground.js";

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
    // Petitions (Slice C): today's (for tomorrow), yesterday's (in force today), and which factions you may back.
    const p = petitionsNow(ctx.handle, spaceId);
    const petitions = { today: p.today, inForce: p.inForce, canBack: [...metFactions(ctx.handle, spaceId)] };
    // The Station's market today (Slice D), in words with an arrow each: what the society has moved at the stalls.
    const market = { world: "great-station", lines: marketLines(marketFor(ctx.handle, spaceId)) };
    // Faction ground (step 3 §4): what you chose to do for each faction, ever. Read even with reflection off: it records acts, not memories.
    const ground = groundTotals(ctx.handle, spaceId);
    return { ...read, society: { ...read.society, ordinances }, reached, currentWorld, ordinances, petitions, market, ground };
  };

  r.get("/", (_req, res) => {
    res.json(reading(spaceOf(res)));
  });

  r.get("/ground", (_req, res) => {
    res.json({ ground: groundTotals(ctx.handle, spaceOf(res)) });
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

  const petitionBody = z.object({ world: z.string().min(1).max(64), faction: z.string().min(1).max(32) });
  r.put("/petition", (req, res) => {
    const parsed = petitionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Expected { world, faction }.", code: "INVALID_PETITION" });
      return;
    }
    const spaceId = spaceOf(res);
    try {
      petition(ctx.handle, spaceId, parsed.data.world, parsed.data.faction, reading(spaceId).reached);
      res.json(reading(spaceId));
    } catch (e) {
      if (e instanceof PetitionError) {
        res.status(e.httpStatus).json({ error: e.message, code: e.code });
        return;
      }
      throw e;
    }
  });

  return r;
}
