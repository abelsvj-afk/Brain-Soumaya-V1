import { Router } from "express";
import type { AppContext } from "../../context.js";
import { ProgressRepo, sanitizeProgress } from "../../repositories/progress.repo.js";
import { spaceOf } from "../middleware.js";

/**
 * CONT-9: per-space server record for achievement/Codex progress counters,
 * the earned-achievement set, and seen memory types. The client keeps
 * localStorage as its synchronous cache; GET hydrates that cache and PUT
 * writes through — the server merges with max/union semantics (see
 * progress.repo.ts) so no device's progress can erase another's, and
 * returns the merged snapshot for the client to adopt.
 */
export function progressRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/", (_req, res) => {
    res.json(new ProgressRepo(ctx.handle, spaceOf(res)).get());
  });
  r.put("/", (req, res) => {
    const merged = new ProgressRepo(ctx.handle, spaceOf(res)).merge(sanitizeProgress(req.body));
    res.json(merged);
  });
  return r;
}
