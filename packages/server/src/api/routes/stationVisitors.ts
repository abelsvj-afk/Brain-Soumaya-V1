/**
 * Visitors who book in at the Station (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3). Thin: validate, delegate.
 * Kept apart from `/api/visitors`, which is the drifters' visit count: the two never share a route or a word.
 */
import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { spaceOf } from "../middleware.js";
import { answerVisitor, farewellVisitor, listVisitors, meetVisitor, type VisitorRefusal } from "../../station/visitors.js";

const Id = z.coerce.number().int().positive();
const Answer = z.object({ answer: z.enum(["take", "later", "wave"]) });
const REFUSED: Record<VisitorRefusal, { status: number; error: string }> = {
  unknown: { status: 404, error: "No such visitor." },
  booking: { status: 409, error: "They are still booking in at the Waystation." },
  gone: { status: 409, error: "They have gone home." },
  "not-met": { status: 409, error: "Meet them first." },
};

export function stationVisitorRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/", (_req, res) => {
    res.json({ visitors: listVisitors(ctx.handle, spaceOf(res)) });
  });
  r.post("/:id/meet", (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "Bad id" });
    const out = meetVisitor(ctx.handle, spaceOf(res), id.data);
    if (typeof out === "string") return void res.status(REFUSED[out].status).json({ error: REFUSED[out].error, code: out });
    res.json({ visitor: out });
  });
  r.post("/:id/answer", (req, res) => {
    const id = Id.safeParse(req.params.id);
    const body = Answer.safeParse(req.body);
    if (!id.success || !body.success) return void res.status(400).json({ error: "Body must be { answer: take | later | wave }" });
    const out = answerVisitor(ctx.handle, spaceOf(res), id.data, body.data.answer);
    if (typeof out === "string") return void res.status(REFUSED[out].status).json({ error: REFUSED[out].error, code: out });
    res.json({ visitor: out });
  });
  r.post("/:id/farewell", (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "Bad id" });
    res.json({ ok: farewellVisitor(ctx.handle, spaceOf(res), id.data) });
  });
  return r;
}
