import { Router } from "express";
import { z } from "zod";
import { TRACE_LINE_MAX } from "@brain/shared";
import type { AppContext } from "../../context.js";
import { collectTrace, dismissTrace, keepTraceLine, tracesKept, tracesWaiting } from "../../traces/traces.js";
import { spaceOf } from "../middleware.js";

const Id = z.coerce.number().int().positive();
const Line = z.object({ text: z.string().trim().min(1).max(TRACE_LINE_MAX) });

/** Traces of her (docs/specs/traces-of-her-2026-12-30.md). */
export function traceRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/", (_req, res) => {
    res.json({ traces: tracesWaiting(ctx.handle, spaceOf(res)) });
  });
  r.get("/kept", (_req, res) => {
    res.json({ kept: tracesKept(ctx.handle, spaceOf(res)) });
  });
  r.post("/:id/collect", async (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "bad id" });
    const out = await collectTrace(ctx, spaceOf(res), id.data);
    if (!out) return void res.status(404).json({ error: "not found" });
    res.json(out);
  });
  r.post("/:id/line", async (req, res) => {
    const id = Id.safeParse(req.params.id);
    const body = Line.safeParse(req.body);
    if (!id.success || !body.success) return void res.status(400).json({ error: `Body must be { text } of 1 to ${TRACE_LINE_MAX} characters` });
    const out = await keepTraceLine(ctx, spaceOf(res), id.data, body.data.text);
    if (!out) return void res.status(404).json({ error: "not found" });
    res.json(out);
  });
  r.post("/:id/dismiss", (req, res) => {
    const id = Id.safeParse(req.params.id);
    if (!id.success) return void res.status(400).json({ error: "bad id" });
    if (!dismissTrace(ctx.handle, spaceOf(res), id.data)) return void res.status(404).json({ error: "not found" });
    res.json({ ok: true });
  });
  return r;
}
