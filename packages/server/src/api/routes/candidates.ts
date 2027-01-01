import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import {
  listCandidates,
  countCandidates,
  acceptCandidate,
  dismissCandidate,
  restoreCandidate,
  manualLink,
  type MadeLink,
  declutterGraph,
} from "../../analysis/candidates.js";
import { spaceOf } from "../middleware.js";
import { noteOwnLink } from "../../soumaya/lumen.js";
import { claimDailyEarn, EARN_LINK_MADE, EARN_LINK_MADE_DAILY_CAP, EconomyRepo } from "../../economy.js";
import { completeQuest, questDay } from "../../quests/daily.js";
import { keepVisitorFavour, neighboursOf } from "../../station/visitors.js";

const LinkBody = z.object({ source: z.number().int(), target: z.number().int() });

/**
 * Suggested Connections — the review queue that keeps YOU in control of linking.
 * Withheld / pruned links wait here; connect or dismiss each, or link two memories
 * yourself. Thin routes: validate → delegate to analysis/candidates → json.
 */
export function candidateRoutes(ctx: AppContext): Router {
  const r = Router();

  /** Make the link and pay for it together. A pair that was already linked pays nothing. */
  const linkAndPay = (spaceId: string, link: () => MadeLink | null) =>
    ctx.handle.sqlite.transaction(() => {
      const made = link();
      if (!made) return null;
      const { a, b, created } = made;
      let fuelEarned = 0;
      if (created) {
        if (claimDailyEarn(ctx.handle, spaceId, questDay(ctx.handle, spaceId), "link", EARN_LINK_MADE_DAILY_CAP)) {
          fuelEarned = EARN_LINK_MADE;
          new EconomyRepo(ctx.handle, spaceId).add(fuelEarned);
        }
        completeQuest(ctx.handle, spaceId, "connect", [a, b]);
        keepVisitorFavour(ctx.handle, spaceId, "connect", [a, b]);
      }
      return { pair: { a, b }, fuelEarned };
    })();

  // GET /api/candidates -> pending suggestions (strongest first) + the count.
  r.get("/", (_req, res) => {
    const spaceId = spaceOf(res);
    res.json({ candidates: listCandidates(ctx.handle, spaceId), count: countCandidates(ctx.handle, spaceId) });
  });

  // POST /api/candidates/link { source, target } -> connect two memories yourself.
  r.post("/link", (req, res) => {
    const parsed = LinkBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Body must be { source, target }", issues: parsed.error.issues });
      return;
    }
    const spaceId = spaceOf(res);
    const made = linkAndPay(spaceId, () => manualLink(ctx.handle, spaceId, parsed.data.source, parsed.data.target));
    if (!made) {
      res.status(400).json({ error: "Invalid pair (unknown memory or same node)" });
      return;
    }
    noteOwnLink(ctx.handle, spaceOf(res)); // Thread: a day you linked memories yourself.
    res.json({ ok: true, ...made });
  });

  // POST /api/candidates/prune -> declutter: sever bogus anchor (person/…) links AND
  // move the weakest associative links into the review queue (restorable).
  // Batch G (REG-203): the response separates wrong-link removals from cap trims.
  r.post("/prune", (_req, res) => {
    const { anchorPruned, wrongPruned, capTrimmed, weakPruned } = declutterGraph(ctx, spaceOf(res));
    res.json({ pruned: anchorPruned + weakPruned, anchorPruned, wrongPruned, capTrimmed, weakPruned });
  });

  // POST /api/candidates/:id/accept -> connect it (creates the edge).
  r.post("/:id/accept", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const spaceId = spaceOf(res);
    const made = linkAndPay(spaceId, () => acceptCandidate(ctx.handle, spaceId, id));
    if (!made) {
      res.status(404).json({ error: "Not found or already resolved" });
      return;
    }
    noteOwnLink(ctx.handle, spaceOf(res)); // Accepting a suggested link is your choice too.
    res.json({ ok: true, ...made });
  });

  // POST /api/candidates/:id/restore -> undo an accept/dismiss (IM-120).
  r.post("/:id/restore", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    if (!restoreCandidate(ctx.handle, spaceOf(res), id)) {
      res.status(404).json({ error: "Not found or already pending" });
      return;
    }
    res.json({ ok: true });
  });

  // POST /api/candidates/:id/dismiss -> not a real connection; never suggest it again.
  r.post("/:id/dismiss", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    if (!dismissCandidate(ctx.handle, spaceOf(res), id)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ ok: true });
  });

  return r;
}
