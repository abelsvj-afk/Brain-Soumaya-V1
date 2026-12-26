import { Router } from "express";
import type { AppContext } from "../../context.js";
import { guideFacts } from "../../guide.js";
import { spaceOf } from "../middleware.js";

/** "What next?" facts (docs/specs/what-next-guide-2026-12-26.md). */
export function guideRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/", (_req, res) => {
    res.json(guideFacts(ctx.handle, spaceOf(res)));
  });
  return r;
}
