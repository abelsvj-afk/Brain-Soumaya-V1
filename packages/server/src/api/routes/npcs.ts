import { Router, type Response } from "express";
import type { AppContext } from "../../context.js";
import { KnowsYouReportSchema, NPC_DEFINITIONS, NPC_QUESTION_KINDS, type NpcQuestionKind } from "@brain/shared";
import { spaceOf } from "../middleware.js";
import { askNpc, getNpcState, NpcError, resumeNpc, runNpcTick, stopNpc } from "../../npcs/loop.js";
import { NpcRepo } from "../../npcs/repo.js";
import { MindError, npcMind, reportKnowsYou } from "../../npcs/mind.js";
import { eternityPresence } from "../../npcs/eternityPresence.js";
import { getDayScript, publicScript } from "../../npcs/dailyScript.js";
import { createEternityVoice, type EternalVoice } from "../../npcs/eternityVoiceProvider.js";

/**
 * NPC autonomy (Wave 2): thin routes over the loop in npcs/loop.ts.
 * The server owns every outcome — the loop runs lazily here, on read,
 * never on a timer. GET /:id runs one autonomous tick (throttled) and
 * returns the state; POST /:id/ask answers a question from live state.
 * The client renders what the server returns and decides nothing.
 */
export function npcsRoutes(ctx: AppContext): Router {
  const r = Router();

  function fail(res: Response, e: unknown): void {
    if (e instanceof NpcError) {
      const status =
        e.code === "UNKNOWN_NPC"
          ? 404
          : e.code === "NPC_BUDGET_EXHAUSTED"
            ? 429
            : e.code === "NPC_STOPPED"
              ? 409
              : 403;
      res.status(status).json({ error: e.message, code: e.code });
      return;
    }
    throw e;
  }

  r.get("/", (req, res) => {
    try {
      const spaceId = spaceOf(res);
      const nowMs = Date.now();
      const npcs = NPC_DEFINITIONS.map((d) => getNpcState(ctx.handle, spaceId, d.id, nowMs));
      res.json({ npcs });
    } catch (e) {
      fail(res, e);
    }
  });

  // The day's NPC lines (npcs/dailyScript.ts): ONE batched model call per brain per local day, cached — this read is free after the first.
  // Only the encounter lines are exposed; Eternity's wake/visitation words are his to deliver. Never throws: offline lines on any failure.
  let voice: Promise<EternalVoice | null> | null = null;
  r.get("/script", async (_req, res) => {
    const spaceId = spaceOf(res);
    voice ??= createEternityVoice(ctx).catch(() => null);
    const script = await getDayScript(ctx.handle, spaceId, await voice);
    res.json({ script: publicScript(script) });
  });

  // Eternity's presence across the app (phase 2d/2e) — read-only, never a tick.
  r.get("/eternity/presence", (_req, res) => {
    res.json({ presence: eternityPresence(ctx, spaceOf(res)) });
  });

  // An NPC's mind (docs/specs/npc-mind-foundation-2026-12-28.md): read-only, never a tick. Only this brain's part of
  // what they know about you is ever returned.
  r.get("/:id/mind", (req, res) => {
    try {
      res.json({ mind: npcMind(ctx.handle, spaceOf(res), String(req.params.id ?? "")) });
    } catch (e) {
      if (e instanceof MindError) {
        res.status(e.httpStatus).json({ error: e.message, code: e.code });
        return;
      }
      throw e;
    }
  });

  // The app reports a meeting (talk on screen, page visible, ≥ KNOWS_YOU_MIN_VISIBLE_MS) or an ask. Ids only.
  r.post("/:id/seen", (req, res) => {
    const parsed = KnowsYouReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Report { kind: 'met' } or { kind: 'asked', key }.", code: "INVALID_REPORT" });
      return;
    }
    try {
      const recorded = reportKnowsYou(ctx.handle, spaceOf(res), String(req.params.id ?? ""), parsed.data, Date.now());
      res.json({ recorded });
    } catch (e) {
      if (e instanceof MindError) {
        res.status(e.httpStatus).json({ error: e.message, code: e.code });
        return;
      }
      throw e;
    }
  });

  r.get("/:id", (req, res) => {
    try {
      const spaceId = spaceOf(res);
      const id = String(req.params.id ?? "");
      // One lazy autonomous tick on read — throttled inside the loop,
      // so a refresh storm never becomes a tick storm.
      runNpcTick(ctx.handle, spaceId, id);
      res.json({ npc: getNpcState(ctx.handle, spaceId, id) });
    } catch (e) {
      fail(res, e);
    }
  });

  r.post("/:id/ask", (req, res) => {
    try {
      const spaceId = spaceOf(res);
      const id = String(req.params.id ?? "");
      const question = req.body?.question as NpcQuestionKind | undefined;
      if (!question || !NPC_QUESTION_KINDS.includes(question)) {
        res.status(400).json({
          error: "Ask about routes, arrivals, traffic, fuel, or the gate — those are the questions the controller answers.",
          code: "INVALID_QUESTION",
        });
        return;
      }
      const result = askNpc(ctx.handle, spaceId, id, question);
      res.json({ npc: getNpcState(ctx.handle, spaceId, id), answer: result.entry?.act ?? null });
    } catch (e) {
      fail(res, e);
    }
  });

  r.post("/:id/stop", (req, res) => {
    try {
      const spaceId = spaceOf(res);
      const id = String(req.params.id ?? "");
      res.json({ npc: stopNpc(ctx.handle, spaceId, id) });
    } catch (e) {
      fail(res, e);
    }
  });

  // Eternity phase 2c: the owner turns his messages (app inbox + Telegram) off or on. Body { muted: boolean }.
  r.post("/:id/contact", (req, res) => {
    try {
      const spaceId = spaceOf(res);
      const id = String(req.params.id ?? "");
      const muted = req.body?.muted;
      if (id !== "eternity" || typeof muted !== "boolean") {
        res.status(400).json({ error: "Only Eternity writes to you; send { muted: true | false }.", code: "INVALID_CONTACT" });
        return;
      }
      new NpcRepo(ctx.handle, spaceId).setContactMuted("eternity", muted);
      res.json({ npc: getNpcState(ctx.handle, spaceId, id) });
    } catch (e) {
      fail(res, e);
    }
  });

  r.post("/:id/resume", (req, res) => {
    try {
      const spaceId = spaceOf(res);
      const id = String(req.params.id ?? "");
      res.json({ npc: resumeNpc(ctx.handle, spaceId, id) });
    } catch (e) {
      fail(res, e);
    }
  });

  return r;
}
