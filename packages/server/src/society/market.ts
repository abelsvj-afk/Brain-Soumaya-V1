import { MARKET_WORLD, marketDay, neutralMarket, type MarketDay } from "@brain/shared";
import type { DbHandle } from "../db/client.js";
import { spaceTimezone } from "../agent/notify/policy.js";
import { localDateKey } from "../npcs/repo.js";
import { factionGiftNow } from "../soumaya/factionLog.js";
import { computeSociety, getReflect, worldOrdinances } from "./society.js";

/**
 * Each brain's Station market, fixed for its local day (Slice D, spec §9), like its ordinances: the first reading of the day sets
 * it, so a memory added at noon cannot move a price between the guide showing it and a sale paying it. Held in memory; after a
 * restart the day is read once more from the same memories and ordinance.
 */
const dayMarkets = new Map<string, { key: string; market: MarketDay }>();
let marketOverride: MarketDay | null = null;

/** Tests only: pin every brain's market (the server's test setup pins the G1 market, so the Hold's tests keep their numbers). */
export function setMarketForTests(m: MarketDay | null): void {
  marketOverride = m;
  dayMarkets.clear();
}

export function marketFor(h: DbHandle, spaceId: string, nowMs: number = Date.now()): MarketDay {
  if (marketOverride) return marketOverride;
  const dayKey = localDateKey(spaceTimezone(h.sqlite, spaceId), nowMs);
  let ordinance = "common-day";
  try {
    ordinance = worldOrdinances(h, spaceId, nowMs)[MARKET_WORLD] ?? "common-day";
  } catch {
    /* the common day */
  }
  // Same day, same ordinance, same reflection switch: the fixed market. Switching reflection reads the day again, as it does for
  // the ordinances, so reflection off always gives the neutral world's prices.
  const key = `${dayKey}|${ordinance}|${getReflect(h, spaceId) ? 1 : 0}`;
  const hit = dayMarkets.get(spaceId);
  if (hit && hit.key === key) return hit.market;
  let m: MarketDay;
  try {
    const { society } = computeSociety(h, spaceId, nowMs);
    m = marketDay(society, ordinance, factionGiftNow(h, spaceId, nowMs).creditsSellBonus);
  } catch {
    m = neutralMarket(dayKey, ordinance); // a market that cannot be read is the G1 market, never a closed one
  }
  dayMarkets.set(spaceId, { key, market: m });
  return m;
}
