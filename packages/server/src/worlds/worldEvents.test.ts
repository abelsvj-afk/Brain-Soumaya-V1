import { describe, expect, it } from "vitest";
import { HAPPENING_SLOT_MS, happeningFor } from "@brain/shared";
import { createDb, type DbHandle } from "../db/client.js";
import {
  listEvents,
  meetingsInProgress,
  recordHappening,
  runWorldEventsTick,
  visitedWorlds,
} from "./worldEvents.js";

const SPACE = "space-events-test";
const T0 = Date.UTC(2026, 11, 28, 0, 0, 0);

function freshHandle(): DbHandle {
  const handle = createDb(":memory:");
  handle.sqlite
    .prepare(`INSERT INTO spaces (id, name, gamer_tag, passcode_hash, passcode_salt) VALUES (?, 'Test Brain', ?, 'x', 'y')`)
    .run(SPACE, SPACE);
  return handle;
}

/** First Station slot at/after T0 where the derivation finds a meeting. */
function firstMeetingSlot(): number {
  for (let i = 0; i < 48 * 7; i++) {
    const slot = T0 + i * HAPPENING_SLOT_MS;
    if (happeningFor("great-station", slot)) return slot;
  }
  throw new Error("no meeting slot found in a week — derivation or test is broken");
}

describe("world events store", () => {
  it("records a happening once — a restart re-observing the slot cannot duplicate it", () => {
    const handle = freshHandle();
    const slot = firstMeetingSlot();
    const h = happeningFor("great-station", slot)!;
    expect(recordHappening(handle, SPACE, h)).toBe(true);
    expect(recordHappening(handle, SPACE, h)).toBe(false);
    // Even a conflicting payload under the same deterministic key is ignored:
    // the first record stands (append-only, never rewritten).
    expect(recordHappening(handle, SPACE, { ...h, form: h.form === "trade" ? "discuss" : "trade" })).toBe(false);
    const events = listEvents(handle, SPACE, {});
    expect(events).toHaveLength(1);
    expect(events[0]!.actors).toEqual([...h.actors]);
    expect(events[0]!.payload).toEqual({ form: h.form });
    expect(events[0]!.atMs).toBe(slot);
  });

  it("the tick records only the slot it observes — and is idempotent within it", () => {
    const handle = freshHandle();
    const slot = firstMeetingSlot();
    const now = slot + 5 * 60_000; // five minutes into the slot
    expect(runWorldEventsTick(handle, SPACE, now)).toBeGreaterThanOrEqual(1);
    const afterFirst = listEvents(handle, SPACE, {});
    expect(afterFirst.length).toBeGreaterThanOrEqual(1);
    expect(runWorldEventsTick(handle, SPACE, now)).toBe(0);
    expect(listEvents(handle, SPACE, {})).toHaveLength(afterFirst.length);
    // Meetings in progress = exactly the recorded meetings of this slot.
    const nowMeetings = meetingsInProgress(handle, SPACE, now);
    expect(nowMeetings.map((e) => e.id).sort()).toEqual(
      afterFirst.filter((e) => e.atMs === slot).map((e) => e.id).sort(),
    );
    // A tick in an unobserved later slot adds nothing about THIS slot, and
    // downtime leaves a gap: no rows exist for slots nobody observed.
    const later = slot + 3 * HAPPENING_SLOT_MS;
    runWorldEventsTick(handle, SPACE, later);
    expect(listEvents(handle, SPACE, { sinceMs: slot + HAPPENING_SLOT_MS, untilMs: later })).toHaveLength(0);
  });

  it("filters by world, place and actor", () => {
    const handle = freshHandle();
    const slot = firstMeetingSlot();
    runWorldEventsTick(handle, SPACE, slot + 60_000);
    const all = listEvents(handle, SPACE, {});
    expect(all.length).toBeGreaterThanOrEqual(1);
    const one = all[0]!;
    expect(listEvents(handle, SPACE, { world: one.world! })).toEqual(all.filter((e) => e.world === one.world));
    expect(listEvents(handle, SPACE, { actor: one.actors[0]! })).toEqual(
      all.filter((e) => e.actors.includes(one.actors[0]!)),
    );
    if (one.placeId) {
      expect(listEvents(handle, SPACE, { placeId: one.placeId })).toEqual(all.filter((e) => e.placeId === one.placeId));
    }
    expect(listEvents(handle, SPACE, { world: "no-such-world" })).toEqual([]);
  });

  it("brain-independence: two brains with different memories record the identical event (amendment #2)", () => {
    const slot = firstMeetingSlot();
    const now = slot + 5 * 60_000;
    const a = freshHandle();
    const b = freshHandle();
    // Brain B carries memories A does not — enough of them, worded strongly
    // enough, that B's society (currents, belief tide) genuinely differs
    // from A's. If any viewer-dependent input ever leaks into the
    // derivation, the two histories diverge and this test fails.
    const cols = ["space_id", "label", "type", "content", "emotional_weight", "created_at"];
    const ins = b.sqlite.prepare(
      `INSERT INTO nodes (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
    );
    const texts = [
      "I gave away everything I owned and forgave every debt; giving is the whole of the law and I keep giving.",
      "Faith and prayer at dawn, reverence for Eternity, worship and devotion — my belief only deepens.",
      "Ambition: the price of fuel, the lane that pays best, the risk worth taking, profit, ambition, ambition.",
      "Friction and quarrel: the ordinance, who closes the lane, the argument about what the quarrel is really about.",
    ];
    texts.forEach((t, i) =>
      ins.run(SPACE, `memory-${i}`, "memory", t, 0.9, new Date(now - 86_400_000).toISOString()),
    );
    runWorldEventsTick(a, SPACE, now);
    runWorldEventsTick(b, SPACE, now);
    const shape = (h: DbHandle) =>
      listEvents(h, SPACE, {}).map((e) => ({
        kind: e.kind,
        world: e.world,
        placeId: e.placeId,
        actors: e.actors,
        payload: e.payload,
        atMs: e.atMs,
      }));
    const fromA = shape(a);
    expect(fromA.length).toBeGreaterThanOrEqual(1);
    expect(shape(b)).toEqual(fromA);
  });

  it("visited worlds come from arrived journeys only", () => {
    const handle = freshHandle();
    const ins = handle.sqlite.prepare(
      `INSERT INTO travel_journeys (id, space_id, client_key, kind, origin, destination, state, cancel_deadline)
       VALUES (?, ?, ?, 'warp', 'home', ?, ?, '2027-01-01')`,
    );
    ins.run("j1", SPACE, "k1", "great-station", "arrived");
    ins.run("j2", SPACE, "k2", "deep-past", "cancelled");
    ins.run("j3", SPACE, "k3", "deep-past", "in_transit");
    expect(visitedWorlds(handle, SPACE)).toEqual(["great-station"]);
  });
});
