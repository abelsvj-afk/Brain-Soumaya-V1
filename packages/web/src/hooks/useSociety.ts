import { useCallback, useEffect, useRef, useState } from "react";
import { NO_GROUND, societyDay, type CurrentKey, type FactionGround, type FactionId, type SocietyDay, type Trend } from "@brain/shared";
import { getSociety, petitionSociety, setSocietyReflect, type SocietyMarket, type SocietyPetitions, type SocietyReading } from "../api/society.js";

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const NO_PETITIONS: SocietyPetitions = { today: null, inForce: null, canBack: [] };
const fromReading = (r: SocietyReading): SocietyState => ({
  society: r.society,
  reflect: r.reflect,
  loaded: true,
  trend: r.trend ?? {},
  reached: r.reached ?? (r.currentWorld && r.currentWorld !== "home" ? [r.currentWorld] : []),
  currentWorld: r.currentWorld ?? "home",
  petitions: r.petitions ?? NO_PETITIONS,
  ground: r.ground ?? NO_GROUND,
  market: r.market ?? null,
});

export interface SocietyState {
  society: SocietyDay;
  reflect: boolean;
  loaded: boolean;
  trend: Partial<Record<CurrentKey, Trend>>;
  reached: string[];
  currentWorld: string;
  petitions: SocietyPetitions;
  ground: readonly FactionGround[];
  /** The Station's market today, or null before the read lands / on an older server. */
  market: SocietyMarket | null;
}

/**
 * Today's society for this brain (docs/specs/npc-hive-society-2026-10-30.md). Always returns something: until the read lands, or if it fails, a neutral society — the
 * world is alive either way. Re-reads hourly (the server caches for ten minutes). `setReflect` is the opt-out switch.
 */
export function useSociety(enabled: boolean = true): SocietyState & {
  setReflect: (on: boolean) => Promise<void>;
  /** Back a faction in a world for tomorrow; resolves to null on success, else the server's reason in words. */
  petition: (world: string, faction: FactionId) => Promise<string | null>;
} {
  const [state, setState] = useState<SocietyState>(() => ({ society: societyDay(null, localDay()), reflect: true, loaded: false, trend: {}, reached: [], currentWorld: "home", petitions: NO_PETITIONS, ground: NO_GROUND, market: null }));

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const load = useCallback(async () => {
    const r = await getSociety();
    if (!alive.current) return;
    if (r) setState(fromReading(r));
    else setState((s) => ({ ...s, loaded: true }));
  }, []);
  useEffect(() => {
    if (!enabled) return;
    void load();
    const t = window.setInterval(() => void load(), 60 * 60_000);
    return () => window.clearInterval(t);
  }, [enabled, load]);
  const setReflect = useCallback(async (on: boolean) => {
    const r = await setSocietyReflect(on);
    if (r && alive.current) setState(fromReading(r));
  }, []);
  const petition = useCallback(async (world: string, faction: FactionId) => {
    const r = await petitionSociety(world, faction);
    if ("error" in r) return r.error;
    if (alive.current) setState(fromReading(r.reading));
    return null;
  }, []);
  return { ...state, setReflect, petition };
}
