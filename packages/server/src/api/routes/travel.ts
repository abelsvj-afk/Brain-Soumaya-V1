import { Router, type Response } from "express";
import { turnScoutBack, visitedOpenWorlds } from "../../soumaya/scout.js";
import { settleStatic, staticView } from "../../static/static.js";
import type { AppContext } from "../../context.js";
import { EconomyRepo } from "../../economy.js";
import { TravelRepo, TravelError } from "../../repositories/travel.repo.js";
import { RelicHoldingsStore } from "../../relics/holdings.js";
import { spaceOf } from "../middleware.js";

/**
 * Worlds travel (Phase 2, P2-2): thin routes over TravelRepo — the
 * contract the web travel layer (P2-3) integrates against. Every response
 * returns the full journey view, so a client recovering from a retried
 * request never has to guess state. The server owns all timing: any
 * client-sent timestamps in a body are ignored.
 */
export function travelRoutes(ctx: AppContext): Router {
  const r = Router();
  const repo = (res: Response) => { const spaceId = spaceOf(res); const store = new RelicHoldingsStore(ctx.handle); return new TravelRepo(ctx.handle, spaceId, () => store.gateHoldings(spaceId)); };

  function fail(res: Response, e: unknown): void {
    if (e instanceof TravelError) {
      const status =
        e.code === "ACTIVE_JOURNEY_EXISTS" || e.code === "JOURNEY_NOT_DEPARTED" ? 409 : 400;
      res.status(status).json({ error: e.message, code: e.code });
      return;
    }
    throw e;
  }

  function act(
    res: Response,
    fn: (t: TravelRepo) => ReturnType<TravelRepo["arrive"]>,
  ): void {
    try {
      const journey = fn(repo(res));
      if (!journey) {
        res.status(404).json({ error: "Journey not found." });
        return;
      }
      res.json({ journey });
    } catch (e) {
      fail(res, e);
    }
  }

  r.post("/depart", (req, res) => {
    try {
      const journey = repo(res).depart({
        clientKey: String(req.body?.clientKey ?? ""),
        kind: req.body?.kind,
        destination: String(req.body?.destination ?? ""),
      });
      // You are setting off: her scout turns for home.
      turnScoutBack(ctx.handle, spaceOf(res));
      res.json({ journey });
    } catch (e) {
      fail(res, e);
    }
  });

  r.post("/cancel", (req, res) => act(res, (t) => t.cancel(String(req.body?.journeyId ?? ""))));
  r.post("/turn-back", (req, res) => act(res, (t) => t.turnBack(String(req.body?.journeyId ?? ""))));
  // Arrival is the one act whose response carries more than the
  // journey: the P2-4 bonus outcome the server recorded for it
  // ({ journey, bonus }) — the client displays bonus state only from
  // this sibling, never from its own inference.
  r.post("/arrive", (req, res) => {
    try {
      const t = repo(res);
      const id = String(req.body?.journeyId ?? "");
      const journey = t.arrive(id);
      if (!journey) {
        res.status(404).json({ error: "Journey not found." });
        return;
      }
      // Arriving in a world is a look: the Static there is brought up to now (it never runs while you're away).
      lookAtStatic(spaceOf(res), t);
      res.json({ journey, bonus: t.bonusOutcome(id) });
    } catch (e) {
      fail(res, e);
    }
  });

  // The app opened in the home galaxy but the ledger says "out in a world": write the free way home so the
  // travel panel and the map name the place the traveller actually is. Idempotent; never charges.
  r.post("/recall-home", (_req, res) => {
    res.json(repo(res).recallHome());
  });

  r.get("/state", (req, res) => {
    const spaceId = spaceOf(res);
    const store = new RelicHoldingsStore(ctx.handle); const travel = new TravelRepo(ctx.handle, spaceId, () => store.gateHoldings(spaceId)); const state = travel.getState();
    // Opening the app is a look: the Static is rolled for the hours since the last one, and shown where it lies.
    lookAtStatic(spaceId, travel);
    res.json({ ...state, fuel: new EconomyRepo(ctx.handle, spaceId).toFuel(), static: staticView(ctx.handle, spaceId) });
  });

  /** Bring the Static up to now. A failure leaves the last settled Static in place and never fails the request. */
  function lookAtStatic(spaceId: string, travel: TravelRepo): void {
    try {
      settleStatic(ctx.handle, spaceId, visitedOpenWorlds(ctx.handle, spaceId), travel.currentWorld());
    } catch (err) {
      console.error("[static] could not bring the Static up to now:", err);
    }
  }

  return r;
}
