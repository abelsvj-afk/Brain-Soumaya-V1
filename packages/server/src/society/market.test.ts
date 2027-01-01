import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BASE_PRICES, dayPrice, marketDay, neutralMarket, societyDay, type GameBuyerId, type GameGood } from "@brain/shared";
import { createDb, type DbHandle } from "../db/client.js";
import { GameEconomy } from "../game/economy.js";
import { marketFor, setMarketForTests } from "./market.js";
import { resetSocietyCache, setOrdinancesForTests, setReflect } from "./society.js";

/** Society Slice D (docs/specs/society-upgrade-2026-12-31.md §9): the Station's market moved by the society, server authority. */
let h: DbHandle;
const SPACE = "market-brain";
const NOW = Date.parse("2027-01-06T15:00:00Z");
let seq = 0;
const k = () => `k-${++seq}`;

function memory(text: string, atMs = NOW - 3_600_000) {
  const at = new Date(atMs).toISOString();
  h.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, created_at) VALUES (?, ?, 'daily', ?, 0.2, ?)`)
    .run(SPACE, text.slice(0, 30), text, at);
}

function guidePrice(e: GameEconomy, buyer: GameBuyerId, good: GameGood): number | undefined {
  return e.buyersGuide().entries.find((x) => x.buyerId === buyer && x.good === good)?.unitPrice;
}

beforeEach(() => {
  h = createDb(":memory:");
  resetSocietyCache();
  setMarketForTests(null);
  setOrdinancesForTests({ "great-station": "common-day" });
  // An ambitious season: goals, launches, revenue (the Ledger's currents).
  for (let i = 0; i < 12; i++) memory(`Plan the launch, grow revenue, ship the business goal ${i}`, NOW - i * 86_400_000);
});
afterEach(() => {
  h.sqlite.close();
  setMarketForTests(neutralMarket());
  setOrdinancesForTests({});
  resetSocietyCache();
});

describe("the Station's market, moved by the society", () => {
  it("pays on a sale exactly the price the guide posted, and the Exchange never below base", () => {
    const e = new GameEconomy(h, SPACE, { now: () => NOW });
    const m = marketFor(h, SPACE, NOW);
    expect(m.buyers["station-foundry"].lift).toBeGreaterThan(0); // the Ledger stands high in an ambitious season
    const posted = guidePrice(e, "station-foundry", "ore")!;
    expect(posted).toBe(dayPrice(m, "station-foundry", "ore"));
    const belt = e.getState().nodes.find((n) => n.kind === "belt")!;
    expect(belt.remaining).toBe(m.yields.belt); // today's refill is the market's yield
    const g = e.gather({ nodeId: belt.nodeId, idempotencyKey: k() });
    expect(g.ok).toBe(true);
    e.dock();
    const sale = e.sell({ buyerId: "station-foundry", good: "ore", qty: 2, idempotencyKey: k() });
    expect(sale.ok && sale.unitPrice).toBe(posted);
    for (const good of ["ore", "salvage", "data", "component", "circuit"] as const) {
      expect(guidePrice(e, "station-exchange", good)!).toBeGreaterThanOrEqual(BASE_PRICES[good]);
    }
  });

  it("holds the day's prices fixed when a memory lands at noon", () => {
    const before = marketFor(h, SPACE, NOW);
    for (let i = 0; i < 20; i++) memory(`Grief, lonely, tired and sad ${i}`, NOW - 60_000);
    resetSocietyCache(); // even with the society read again, the market keeps its word for the day
    setOrdinancesForTests({ "great-station": "common-day" });
    expect(marketFor(h, SPACE, NOW + 3_600_000)).toBe(before);
  });

  it("gives the neutral day's prices with reflection off", () => {
    setReflect(h, SPACE, false);
    const m = marketFor(h, SPACE, NOW);
    expect(m.buyers).toEqual(marketDay(societyDay(null, m.dayKey), "common-day").buyers);
  });

  it("shuts the specialist stalls on a Day of Fasting, never the Exchange", () => {
    setOrdinancesForTests({ "great-station": "fast-day" });
    const e = new GameEconomy(h, SPACE, { now: () => NOW });
    const belt = e.getState().nodes.find((n) => n.kind === "belt")!;
    e.gather({ nodeId: belt.nodeId, idempotencyKey: k() });
    e.dock();
    const shut = e.sell({ buyerId: "station-foundry", good: "ore", qty: 1, idempotencyKey: k() });
    expect(!shut.ok && shut.error).toBe("stall_shut");
    expect(guidePrice(e, "station-foundry", "ore")).toBeUndefined();
    const floor = e.sell({ buyerId: "station-exchange", good: "ore", qty: 1, idempotencyKey: k() });
    expect(floor.ok).toBe(true);
  });

  it("never reaches another brain", () => {
    const other = marketFor(h, "quiet-brain", NOW);
    expect(other.buyers["station-foundry"].lift).not.toBe(marketFor(h, SPACE, NOW).buyers["station-foundry"].lift);
  });
});
