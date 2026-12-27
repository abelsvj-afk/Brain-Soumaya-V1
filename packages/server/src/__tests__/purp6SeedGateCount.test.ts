import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { RelicHoldingsStore } from "../relics/holdings.js";
import { useScarceRelics } from "./scarceRelics.js";

useScarceRelics();

/**
 * PURP-6 regression: Seed relics count as "found" in the player's
 * collection (state().found, built from holdings rows ∪ seed effects)
 * but the Eternity gate used to read holdings rows only — so a player
 * whose third gate relic was a Seed was told they still needed "one
 * more relic" while their collection showed it found.
 *
 * The fix builds gateHoldings / gateView / the permanence recorder /
 * the grandfather check from the same published found set state()
 * publishes (RelicHoldingsStore.publishedFoundIds). Claim/consume
 * semantics are untouched: the Seed below is still consumed on claim
 * and never lands in the Hold.
 */

let handle: DbHandle;
beforeEach(() => { handle = createDb(":memory:"); });
afterEach(() => { handle.sqlite.close(); delete process.env.RELIC_OWNER_SPACE_IDS; });

const store = () => new RelicHoldingsStore(handle);

describe("PURP-6 — the gate counts the same found set the collection publishes", () => {
  it("Witness + a People relic + a consumed Seed reaches the gate threshold", () => {
    const s = store();
    expect(s.claimFind("s1", "witness-without-a-name", "deep-past").ok).toBe(true);
    expect(s.claimFind("s1", "hearth-ember", "people").ok).toBe(true);
    // The Dawn Leaf is a Seed: consumed on claim, no holdings row.
    expect(s.claimFind("s1", "dawn-leaf", "growing-place").ok).toBe(true);
    expect(s.foundIds("s1")).not.toContain("dawn-leaf");

    // The collection the player sees: all three found.
    const published = s.state("s1").found;
    expect(published).toContain("witness-without-a-name");
    expect(published).toContain("hearth-ember");
    expect(published).toContain("dawn-leaf");

    // The gate must judge that same set: two "other" relics, one of
    // them from the People world — threshold met, gate open.
    const gate = s.gateHoldings("s1");
    expect(gate.witnessWithoutName).toBe(true);
    expect(gate.otherRelicCount).toBe(2);
    expect(gate.peopleRelic).toBe(true);

    const view = s.gateView("s1");
    expect(view.open).toBe(true);
    expect(view.missingPlain).toBe("The way to Eternity's world is open to you.");

    // And the published-set helper the gate now reads IS state().found.
    expect([...s.publishedFoundIds("s1")].sort()).toEqual([...published].sort());
  });

  it("a Seed alone does not fake the rest of the set (no Witness, no gate)", () => {
    const s = store();
    expect(s.claimFind("s2", "dawn-leaf", "growing-place").ok).toBe(true);
    expect(s.claimFind("s2", "hearth-ember", "people").ok).toBe(true);
    const gate = s.gateHoldings("s2");
    expect(gate.witnessWithoutName).toBe(false);
    expect(gate.otherRelicCount).toBe(2);
    expect(s.gateView("s2").open).toBe(false);
  });
});
