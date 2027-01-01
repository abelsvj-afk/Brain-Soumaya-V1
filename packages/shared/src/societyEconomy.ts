import {
  BASE_PRICES,
  BELT_NODE_YIELD,
  BUYERS,
  GAME_BUYERS,
  SIGNAL_NODE_YIELD,
  buyerById,
  postedPrice,
  type GameBuyerId,
  type GameGood,
} from "./gameEconomy.js";
import { NEUTRAL_CURRENTS, ORDINANCE_BY_ID, faction, type FactionId, type SocietyDay } from "./society.js";

/**
 * Society Slice D (docs/specs/society-upgrade-2026-12-31.md §9): the Station's market, moved by the same factors as the rest of the
 * society. One pure function turns the day's currents, the factions' standing and the Station's ordinance into a few BOUNDED
 * multipliers; the server fixes them once per brain per local day and computes every price from them (G1 I-1: a request never
 * carries a price). A mirror, not a verdict: every number has a bound, and the Exchange never pays below base, so no reading of a
 * galaxy makes the guaranteed route worse than G1.
 */

/** Which faction each buyer answers to (spec §9 table). */
export const BUYER_FACTION: Readonly<Record<GameBuyerId, FactionId>> = {
  "station-exchange": "ledger",
  "station-foundry": "ledger",
  "salvage-yard": "undertow",
  "archive-broker": "choir",
  "fleet-quartermaster": "wardens",
};

/** The bounds the owner approved (2026-12-31). */
export const MARKET_PRICE_MIN = 0.85;
export const MARKET_PRICE_MAX = 1.25;
export const MARKET_CAP_SWING = 0.25;
export const MARKET_YIELD_SWING = 0.2;
/** Market Day at the Station lifts the Ledger's buyers by this much on top of its standing (inside the bound). */
export const MARKET_DAY_LIFT = 0.1;
/**
 * How far from the mean a faction's standing has to be to move its buyers all the way to a bound. Measured over 5,000 random
 * days: the middle half of standings sit within ±0.18 of the mean and 90% within ±0.4, so a clear leader moves its buyers most
 * of the way and an ordinary day moves them a little.
 */
export const STANDING_FULL_SWING = 0.4;
/** How far a current has to be from the neutral world to move a yield all the way to its bound. */
export const CURRENT_FULL_SWING = 0.4;
/** The Station, where all five buyers stand. */
export const MARKET_WORLD = "great-station";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface BuyerDay {
  faction: FactionId;
  /** −1..1: the faction's standing against the others today. */
  lift: number;
  /** Multiplier on the buyer's posted (G1) price, MARKET_PRICE_MIN..MARKET_PRICE_MAX. */
  priceMult: number;
  /** Multiplier on the buyer's daily demand cap, 1 ± MARKET_CAP_SWING. */
  capMult: number;
  /** False when the Station's ordinance shuts the stalls. The Exchange is never shut: a haul is never unsellable. */
  open: boolean;
}

export interface MarketDay {
  dayKey: string;
  /** The Station's ordinance the day was read with. */
  ordinance: string;
  buyers: Record<GameBuyerId, BuyerDay>;
  /** Today's refill for a belt / signal node (wrecks are unchanged). */
  yields: { belt: number; signal: number };
  /** Soumaya's faction gift on sales (the Ledger's, fading when she left it), 0 when none. Outside the market's bounds: it is her gift. */
  sellBonus: number;
}

/** The G1 market exactly: every multiplier 1, every stall open, no gift. Tests that are not about the market run on it. */
export function neutralMarket(dayKey = "", ordinance = "common-day"): MarketDay {
  const buyers = {} as Record<GameBuyerId, BuyerDay>;
  for (const id of GAME_BUYERS) buyers[id] = { faction: BUYER_FACTION[id], lift: 0, priceMult: 1, capMult: 1, open: true };
  return { dayKey, ordinance, buyers, yields: { belt: BELT_NODE_YIELD, signal: SIGNAL_NODE_YIELD }, sellBonus: 0 };
}

/** The day's market from the society and the Station's ordinance id (which already carries a petition's effect, §5). */
export function marketDay(s: Pick<SocietyDay, "dayKey" | "currents" | "factions">, stationOrdinance: string, sellBonus = 0): MarketDay {
  const out = neutralMarket(s.dayKey, stationOrdinance);
  const standings = s.factions.map((f) => f.standing);
  const mean = standings.reduce((a, b) => a + b, 0) / Math.max(1, standings.length);
  const ord = ORDINANCE_BY_ID.get(stationOrdinance);
  const isMarketDay = stationOrdinance === "market-day";
  const stallsShut = !!ord?.effect.stallsShut;
  for (const id of GAME_BUYERS) {
    const f = BUYER_FACTION[id];
    const standing = s.factions.find((x) => x.id === f)?.standing ?? mean;
    const lift = clamp((standing - mean) / STANDING_FULL_SWING, -1, 1);
    // Up to +25% for a leader, down to −15% for the faintest: the bound is lopsided on purpose, so the market leans generous.
    let price = 1 + (lift >= 0 ? (MARKET_PRICE_MAX - 1) * lift : (1 - MARKET_PRICE_MIN) * lift);
    if (isMarketDay && f === "ledger") price += MARKET_DAY_LIFT;
    const buyer = buyerById(id)!;
    out.buyers[id] = {
      faction: f,
      lift,
      priceMult: clamp(price, MARKET_PRICE_MIN, MARKET_PRICE_MAX),
      capMult: 1 + MARKET_CAP_SWING * lift,
      open: buyer.buysAll || !stallsShut,
    };
  }
  const c = s.currents;
  const lean = (k: keyof typeof NEUTRAL_CURRENTS) => clamp((c[k] - NEUTRAL_CURRENTS[k]) / CURRENT_FULL_SWING, -1, 1);
  // Ambition lifts the ore, a heavy season makes the belts a little leaner; reverence lifts the signals.
  const belt = clamp(lean("ambition") - 0.5 * Math.max(0, lean("weight")), -1, 1);
  out.yields = {
    belt: Math.round(BELT_NODE_YIELD * (1 + MARKET_YIELD_SWING * belt)),
    signal: Math.round(SIGNAL_NODE_YIELD * (1 + MARKET_YIELD_SWING * lean("reverence"))),
  };
  out.sellBonus = clamp(sellBonus, 0, 0.5);
  return out;
}

/**
 * Today's price a buyer pays for a good, or null when it does not buy that good (or its stall is shut). The market multiplier, then
 * the Exchange's floor (never below base), then Soumaya's gift. Whole Credits.
 */
export function dayPrice(m: MarketDay, buyerId: GameBuyerId, good: GameGood): number | null {
  const posted = postedPrice(buyerId, good);
  if (posted === null) return null;
  const b = m.buyers[buyerId];
  if (!b.open) return null;
  const market = Math.max(BASE_PRICES[good], Math.round(posted * b.priceMult));
  return Math.round(market * (1 + m.sellBonus));
}

/** Today's premium demand cap (null = unlimited, the Exchange). */
export function dayCap(m: MarketDay, buyerId: GameBuyerId): number | null {
  const cap = buyerById(buyerId)?.dailyDemandCap ?? null;
  return cap === null ? null : Math.max(1, Math.round(cap * m.buyers[buyerId].capMult));
}

/** Arrow + words for the Society's Worlds page (spec §9: shape and words, never colour alone). */
export interface MarketLine {
  mark: "▲" | "▼" | "✕";
  text: string;
}

const lower = (name: string) => name.replace(/^The /, "the ");

/** Lines shown at most: a card, not a ledger. The shut stalls and her gift always come first. */
export const MARKET_LINES_MAX = 3;
/** A buyer's move has to be at least this large to be worth a line. */
export const MARKET_LINE_THRESHOLD = 0.06;

const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const listNames = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** What is different at the Station's stalls today, in words: one line per faction whose buyers moved, then the belts and signals,
 *  the largest moves first, at most MARKET_LINES_MAX. Empty = an ordinary day. */
export function marketLines(m: MarketDay): MarketLine[] {
  const lines: MarketLine[] = [];
  if (GAME_BUYERS.some((id) => !m.buyers[id].open)) {
    lines.push({ mark: "✕", text: "The stalls are shut today. The Station Exchange still buys everything at its usual price." });
  }
  // Her gift is hers, not the market's: named once, so a price above the market's bound is never a mystery.
  if (m.sellBonus > 0) lines.push({ mark: "▲", text: "Soumaya stands with the Ledger: every sale here pays a little more." });
  const moves: { size: number; line: MarketLine }[] = [];
  const byFaction = new Map<FactionId, { mult: number; names: string[] }>();
  for (const buyer of BUYERS) {
    const b = m.buyers[buyer.id];
    if (!b.open || Math.abs(b.priceMult - 1) < MARKET_LINE_THRESHOLD) continue;
    const g = byFaction.get(b.faction) ?? { mult: b.priceMult, names: [] };
    g.names.push(`the ${buyer.name}`);
    byFaction.set(b.faction, g);
  }
  for (const [f, g] of byFaction) {
    const who = cap1(lower(faction(f)?.name ?? f));
    const pay = g.names.length > 1 ? "pay" : "pays";
    if (g.mult > 1) {
      const why = m.ordinance === "market-day" && f === "ledger" ? "It is Market Day" : `${who} stands high`;
      moves.push({ size: g.mult - 1, line: { mark: "▲", text: `${why}: ${listNames(g.names)} ${pay} more today.` } });
    } else {
      moves.push({ size: 1 - g.mult, line: { mark: "▼", text: `${who} is faint here: ${listNames(g.names)} ${pay} a little less today.` } });
    }
  }
  const belt = m.yields.belt / BELT_NODE_YIELD - 1;
  const signal = m.yields.signal / SIGNAL_NODE_YIELD - 1;
  if (Math.abs(belt) >= MARKET_LINE_THRESHOLD) {
    moves.push({ size: Math.abs(belt), line: belt > 0 ? { mark: "▲", text: "The belts run rich today: more ore to mine." } : { mark: "▼", text: "The belts run lean today: less ore to mine." } });
  }
  if (Math.abs(signal) >= MARKET_LINE_THRESHOLD) {
    moves.push({ size: Math.abs(signal), line: signal > 0 ? { mark: "▲", text: "The signals are strong today: more data to gather." } : { mark: "▼", text: "The signals are weak today: less data to gather." } });
  }
  moves.sort((a, b) => b.size - a.size);
  for (const mv of moves) if (lines.length < MARKET_LINES_MAX) lines.push(mv.line);
  return lines;
}
