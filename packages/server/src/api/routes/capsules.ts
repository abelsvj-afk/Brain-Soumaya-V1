import { Router } from "express";
import { z } from "zod";
import { CAPSULE_BODY_MAX, CAPSULE_REFUSAL_WORDS, TRACE_LINE_MAX } from "@brain/shared";
import type { AppContext } from "../../context.js";
import {
  capsulesWaiting,
  keepCapsuleLine,
  listCapsules,
  capsuleToday,
  moveCapsule,
  openCapsuleNow,
  readCapsule,
  sealCapsule,
  throwCapsuleAway,
} from "../../capsules/capsules.js";
import { spaceOf } from "../middleware.js";

const Id = z.coerce.number().int().positive();
const When = z.union([
  z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(),
  z.object({ journeyId: z.number().int().positive() }).strict(),
]);
const Seal = z
  .object({
    when: When,
    text: z.string().trim().min(1).max(CAPSULE_BODY_MAX).optional(),
    nodeId: z.number().int().positive().optional(),
  })
  .refine((b) => (b.text === undefined) !== (b.nodeId === undefined), "Give either text (a letter) or nodeId (a memory), not both");
const Line = z.object({ text: z.string().trim().min(1).max(TRACE_LINE_MAX) });

/** Time capsules: what you set down in the Quiet (docs/specs/time-capsules-2026-12-31.md §5). */
export function capsuleRoutes(ctx: AppContext): Router {
  const r = Router();
  // The Book's "Set down" page: dates only.
  r.get("/", (_req, res) => {
    res.json({ capsules: listCapsules(ctx.handle, spaceOf(res)), today: capsuleToday(ctx.handle, spaceOf(res)) });
  });
  // What has come back and waits to be read.
  r.get("/waiting", (_req, res) => {
    res.json({ waiting: capsulesWaiting(ctx.handle, spaceOf(res)) });
  });
  r.post("/", (req, res) => {
    const body = Seal.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Body must be { when: { day } | { journeyId }, text | nodeId }" });
    const out = sealCapsule(ctx.handle, spaceOf(res), body.data);
    if (!out.ok) return void res.status(409).json({ error: CAPSULE_REFUSAL_WORDS[out.refusal], refusal: out.refusal });
    res.json(out);
  });
  r.patch("/:id", (req, res) => {
    const id = Id.safeParse(req.params.id);
    const body = z.object({ when: When }).safeParse(req.body);
    if (!id.success || !body.success) return void res.status(400).json({ error: "Body must be { when: { day } | { journeyId } }" });
    const out = moveCapsule(ctx.handle, spaceOf(res), id.data, body.data.when);
    if (out === null) return void res.status(404).json({ error: "not found" });
    if (out !== true) return void res.status(409).json({ error: CAPSULE_REFUSAL_WORDS[out], refusal: out });
    res.json({ ok: true });
  });
  r.post("/:id/open-now", (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "bad id" });
    if (!openCapsuleNow(ctx.handle, spaceOf(res), id.data)) return void res.status(404).json({ error: "not found" });
    res.json({ ok: true });
  });
  r.post("/:id/read", async (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "bad id" });
    const out = await readCapsule(ctx, spaceOf(res), id.data);
    if (!out) return void res.status(404).json({ error: "not found" });
    res.json(out);
  });
  r.post("/:id/line", async (req, res) => {
    const id = Id.safeParse(req.params.id);
    const body = Line.safeParse(req.body);
    if (!id.success || !body.success) return void res.status(400).json({ error: `Body must be { text } of 1 to ${TRACE_LINE_MAX} characters` });
    const out = await keepCapsuleLine(ctx, spaceOf(res), id.data, body.data.text);
    if (!out) return void res.status(404).json({ error: "not found" });
    res.json(out);
  });
  r.delete("/:id", (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "bad id" });
    if (!throwCapsuleAway(ctx.handle, spaceOf(res), id.data)) return void res.status(404).json({ error: "not found" });
    res.json({ ok: true });
  });
  return r;
}
