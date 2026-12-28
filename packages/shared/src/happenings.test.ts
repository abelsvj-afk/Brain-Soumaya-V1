import { describe, expect, it } from "vitest";
import { castIn } from "./npcs.js";
import { placesInWorld } from "./places.js";
import { ACTIVITY_SLOT_MS } from "./societyLife.js";
import { happeningFor, HAPPENING_SLOT_MS } from "./happenings.js";

const T0 = Date.UTC(2026, 11, 28, 0, 0, 0); // a slot boundary

describe("happeningFor — derived, deterministic, clock-pure", () => {
  it("gives the same answer for the same slot, every time", () => {
    for (let i = 0; i < 48; i++) {
      const slot = T0 + i * HAPPENING_SLOT_MS;
      const a = happeningFor("great-station", slot);
      const b = happeningFor("great-station", slot);
      expect(b).toEqual(a);
      if (a) expect(a.key).toBe(`meeting|great-station|${slot}|${a.actors.join("+")}`);
    }
  });

  it("never happens in a personal brain or an empty world", () => {
    for (let i = 0; i < 48; i++) {
      expect(happeningFor("home", T0 + i * HAPPENING_SLOT_MS)).toBeNull();
    }
  });

  it("only ever involves NPCs actually present, with ships, never the controller or Eternity", () => {
    let found = 0;
    for (let i = 0; i < 48 * 7; i++) {
      const slot = T0 + i * HAPPENING_SLOT_MS;
      const h = happeningFor("great-station", slot);
      if (!h) continue;
      found++;
      const present = new Set(castIn("great-station", slot).map((c) => c.id));
      for (const actor of h.actors) {
        expect(present.has(actor)).toBe(true);
        expect(actor).not.toBe("harbor-controller");
        expect(actor).not.toBe("eternity");
      }
      expect(h.actors[0]).not.toBe(h.actors[1]);
      // The record holds facts only — no topic, no lines, no prose.
      expect(Object.keys(h).sort()).toEqual(["actors", "form", "key", "kind", "placeId", "slotStartMs", "world"]);
      if (h.placeId) {
        expect(placesInWorld("great-station").map((p) => p.id)).toContain(h.placeId);
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it("lands near the design rate at the Station over a week (most slots empty)", () => {
    let found = 0;
    const slots = 48 * 7;
    for (let i = 0; i < slots; i++) {
      if (happeningFor("great-station", T0 + i * HAPPENING_SLOT_MS)) found++;
    }
    // ~3–4 a day is the design's rate; bounds are loose on purpose (cast
    // changes shift the exact number) but a broken roll — always or never —
    // must fail here.
    expect(found).toBeGreaterThanOrEqual(7);
    expect(found).toBeLessThanOrEqual(70);
    expect(found).toBeLessThan(slots / 2);
    expect(ACTIVITY_SLOT_MS).toBe(HAPPENING_SLOT_MS);
  });
});
