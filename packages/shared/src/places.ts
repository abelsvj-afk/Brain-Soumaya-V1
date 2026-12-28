/**
 * Places registry v1 (world-events Slice 1, as amended 2026-12-28):
 * the registry source is `PLACE_LORE` — its landmark list across all
 * worlds. Each landmark already carries a stable id, its world, and the
 * title the world shows, so the registry derives from it directly and
 * invents nothing: no new places, no new names, no new lore.
 *
 * (The design note's earlier partial list — Station rooms, relic anchors,
 * strata — was superseded by the amendment: placeLore landmarks only.
 * Worlds with no landmarks simply have no registered places in v1, and
 * events there carry the world itself as their location.)
 */
import { PLACE_LORE } from "./placeLore.js";

export interface WorldPlace {
  /** Stable place id — the PLACE_LORE landmark id, unchanged. */
  id: string;
  /** World key the place belongs to (same keys as castIn / WORLD_COORDS). */
  world: string;
  /** Display name exactly as PLACE_LORE words it. */
  name: string;
}

export const WORLD_PLACES: readonly WorldPlace[] = PLACE_LORE.map((lore) => ({
  id: lore.id,
  world: lore.world,
  name: lore.title,
}));

export const placeById = (id: string): WorldPlace | undefined => WORLD_PLACES.find((p) => p.id === id);

/** All registered places in a world (empty when the world has no landmarks). */
export const placesInWorld = (world: string): WorldPlace[] => WORLD_PLACES.filter((p) => p.world === world);
