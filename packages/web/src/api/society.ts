import type { CurrentKey, FactionGround, FactionId, SocietyDay, Trend } from "@brain/shared";
import { API, afetch } from "./http.js";

/** The society's reading of this brain: numbers and words only (never memory text). Null when the brain is unreachable — callers fall back to a neutral society. */
export interface SocietyReading {
  reflect: boolean;
  society: SocietyDay;
  /** What has risen or eased this week (empty with reflection off or a thin week). Absent on an older server. */
  trend?: Partial<Record<CurrentKey, Trend>>;
  /** Worlds this brain has reached (never "home"). Absent on an older server: the panel then lists only where you are. */
  reached?: string[];
  currentWorld?: string;
  /** Petitions (Slice C). Absent on an older server: no petitions are offered. */
  petitions?: SocietyPetitions;
  /** Faction ground: what you chose to do for each faction (step 3 §4). Absent on an older server: none shown. */
  ground?: FactionGround[];
  /** The Station's market today (Slice D): what the society moved at the stalls, in words with an arrow each. Absent on an older server. */
  market?: SocietyMarket;
}

export interface SocietyMarket {
  world: string;
  lines: { mark: "▲" | "▼" | "✕"; text: string }[];
}

/** One faction backed in one world on a local day; it is in force the next day. */
export interface PetitionView {
  dayKey: string;
  world: string;
  faction: FactionId;
  at: string;
}
export interface SocietyPetitions {
  /** Made today, for tomorrow. */
  today: PetitionView | null;
  /** Made yesterday, in force today. */
  inForce: PetitionView | null;
  /** Factions whose people this brain has met (the server's record): the only ones it may back. */
  canBack: FactionId[];
}

export async function getSociety(): Promise<SocietyReading | null> {
  try {
    const res = await afetch(`${API}/society`);
    if (!res.ok) return null;
    const d = (await res.json()) as SocietyReading;
    return d?.society ? d : null;
  } catch {
    return null;
  }
}

export async function setSocietyReflect(reflect: boolean): Promise<SocietyReading | null> {
  try {
    const res = await afetch(`${API}/society/reflect`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reflect }),
    });
    if (!res.ok) return null;
    const d = (await res.json()) as SocietyReading;
    return d?.society ? d : null;
  } catch {
    return null;
  }
}

/** Back a faction in a world for tomorrow. The new reading, or the server's reason in words when it refused. */
export async function petitionSociety(world: string, faction: FactionId): Promise<{ reading: SocietyReading } | { error: string }> {
  try {
    const res = await afetch(`${API}/society/petition`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ world, faction }),
    });
    const d = (await res.json().catch(() => null)) as (SocietyReading & { error?: string }) | null;
    if (!res.ok || !d?.society) return { error: d?.error ?? "The governors could not be reached. Try again in a moment." };
    return { reading: d };
  } catch {
    return { error: "The governors could not be reached. Try again in a moment." };
  }
}
