import { describe, expect, it } from "vitest";
import { BASE_PRICES, BELT_NODE_YIELD, BUYERS, GAME_BUYERS, GAME_GOODS, SIGNAL_NODE_YIELD, postedPrice } from "./gameEconomy.js";
import { CURRENT_KEYS, ORDINANCES, societyDay, type Currents } from "./society.js";
import { MARKET_CAP_SWING, MARKET_PRICE_MAX, MARKET_PRICE_MIN, MARKET_YIELD_SWING, dayCap, dayPrice, marketDay, marketLines, neutralMarket } from "./societyEconomy.js";

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const randomCurrents = (): Currents => Object.fromEntries(CURRENT_KEYS.map((k) => [k, rnd()])) as Currents;
const days = () => Array.from({ length: 2000 }, (_, i) => ({ s: societyDay(randomCurrents(), `2027-01-${String((i % 28) + 1).padStart(2, "0")}`), ord: ORDINANCES[i % ORDINANCES.length]!.id }));

describe("the Station's market, moved by the society (Slice D)", () => {
  it("keeps every multiplier and yield inside the owner's bounds", () => {
    for (const { s, ord } of days()) {
      const m = marketDay(s, ord);
      for (const id of GAME_BUYERS) {
        const b = m.buyers[id];
        expect(b.priceMult).toBeGreaterThanOrEqual(MARKET_PRICE_MIN);
        expect(b.priceMult).toBeLessThanOrEqual(MARKET_PRICE_MAX);
        expect(Math.abs(b.capMult - 1)).toBeLessThanOrEqual(MARKET_CAP_SWING + 1e-9);
      }
      expect(Math.abs(m.yields.belt / BELT_NODE_YIELD - 1)).toBeLessThanOrEqual(MARKET_YIELD_SWING + 0.03);
      expect(Math.abs(m.yields.signal / SIGNAL_NODE_YIELD - 1)).toBeLessThanOrEqual(MARKET_YIELD_SWING + 0.04);
    }
  });

  it("never lets the Exchange pay below base, and never shuts it", () => {
    for (const { s, ord } of days()) {
      const m = marketDay(s, ord);
      for (const g of GAME_GOODS) expect(dayPrice(m, "station-exchange", g)).toBeGreaterThanOrEqual(BASE_PRICES[g]);
    }
    const fast = marketDay(societyDay(null, "2027-01-01"), "fast-day");
    for (const g of GAME_GOODS) expect(dayPrice(fast, "station-exchange", g)).not.toBeNull();
    for (const b of BUYERS.filter((x) => !x.buysAll)) for (const g of b.premiumGoods) expect(dayPrice(fast, b.id, g)).toBeNull();
    expect(marketLines(fast)[0]!.mark).toBe("✕");
  });

  it("is the G1 market exactly when neutral", () => {
    const m = neutralMarket();
    for (const b of BUYERS) {
      for (const g of GAME_GOODS) expect(dayPrice(m, b.id, g)).toBe(postedPrice(b.id, g));
      expect(dayCap(m, b.id)).toBe(b.dailyDemandCap);
    }
    expect(m.yields).toEqual({ belt: BELT_NODE_YIELD, signal: SIGNAL_NODE_YIELD });
    expect(marketLines(m)).toEqual([]);
  });

  it("lifts the Ledger's buyers on Market Day, and a leading faction's buyers pay more", () => {
    const s = societyDay({ ...societyDay(null, "x").currents, ambition: 0.9, appetite: 0.6 }, "2027-01-02");
    const common = marketDay(s, "common-day");
    const market = marketDay(s, "market-day");
    expect(market.buyers["station-foundry"].priceMult).toBeGreaterThan(common.buyers["station-foundry"].priceMult - 1e-9);
    expect(market.buyers["archive-broker"].priceMult).toBe(common.buyers["archive-broker"].priceMult);
    const top = [...s.factions].sort((a, b) => b.standing - a.standing)[0]!.id;
    for (const id of GAME_BUYERS) if (common.buyers[id].faction === top) expect(common.buyers[id].priceMult).toBeGreaterThan(1);
  });

  it("adds Soumaya's gift on top, after the floor", () => {
    const m = { ...neutralMarket(), sellBonus: 0.1 };
    expect(dayPrice(m, "station-exchange", "circuit")).toBe(66);
    expect(dayPrice(m, "station-foundry", "ore")).toBe(7);
    expect(marketLines(m)[0]!.text).toMatch(/Soumaya stands with the Ledger/);
  });
});
