import { describe, expect, it } from "vitest";
import { PLACE_LORE } from "./placeLore.js";
import { WORLD_PLACES, placeById, placesInWorld } from "./places.js";

describe("places registry v1 (derived from PLACE_LORE only)", () => {
  it("mirrors the landmark list exactly — nothing invented, nothing dropped", () => {
    expect(WORLD_PLACES.length).toBe(PLACE_LORE.length);
    expect(WORLD_PLACES.map((p) => p.id).sort()).toEqual(PLACE_LORE.map((l) => l.id).sort());
    for (const lore of PLACE_LORE) {
      const place = placeById(lore.id);
      expect(place).toBeDefined();
      expect(place!.world).toBe(lore.world);
      expect(place!.name).toBe(lore.title);
    }
  });

  it("has unique ids", () => {
    expect(new Set(WORLD_PLACES.map((p) => p.id)).size).toBe(WORLD_PLACES.length);
  });

  it("partitions by world", () => {
    const worlds = new Set(PLACE_LORE.map((l) => l.world));
    for (const w of worlds) {
      expect(placesInWorld(w).length).toBe(PLACE_LORE.filter((l) => l.world === w).length);
    }
    expect(placesInWorld("no-such-world")).toEqual([]);
    expect(placeById("no-such-place")).toBeUndefined();
  });
});
