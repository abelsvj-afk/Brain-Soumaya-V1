/** The evening mood tap — docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3, §7. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { CHECKIN_TAP_IMPORTANCE, CHECKIN_WEIGHT } from "@brain/shared";
import { checkinOpen, checkinToday, checkinsBetween, setCheckin } from "../checkin/checkin.js";
import { EconomyRepo } from "../economy.js";

// The default brain time zone is America/New_York (UTC-5 in January).
const at = (local: string) => Date.parse(`${local}-05:00`);
const S = "space-a";
let ctx: AppContext;

beforeEach(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
});
afterEach(() => ctx.handle.sqlite.close());

const node = (id: number | undefined) =>
  ctx.handle.sqlite.prepare(`SELECT emotional_weight AS w, importance, content, deleted_at FROM nodes WHERE id = ?`).get(id) as {
    w: number;
    importance: number;
    content: string;
    deleted_at: string | null;
  };
const memoryCount = () =>
  (ctx.handle.sqlite.prepare(`SELECT COUNT(*) AS n FROM nodes WHERE space_id = ? AND deleted_at IS NULL`).get(S) as { n: number }).n;

describe("the evening window", () => {
  it("opens at 18:00 local and closes at midnight, in the brain's own zone", () => {
    const tz = "America/New_York";
    expect(checkinOpen(at("2027-01-12T17:59:00"), tz)).toBe(false);
    expect(checkinOpen(at("2027-01-12T18:00:00"), tz)).toBe(true);
    expect(checkinOpen(at("2027-01-12T23:59:00"), tz)).toBe(true);
    expect(checkinOpen(at("2027-01-13T00:00:00"), tz)).toBe(false);
  });
  it("reports today's local day, not the UTC one", () => {
    // 23:30 in New York is already the next day in UTC.
    expect(checkinToday(ctx.handle, S, at("2027-01-12T23:30:00")).day).toBe("2027-01-12");
  });
});

describe("a check-in", () => {
  it("is a memory whose feeling the tap sets, and a tap alone is a small star", async () => {
    const r = await setCheckin(ctx, S, "heavy", undefined, at("2027-01-12T19:00:00"));
    expect(r.created).toBe(true);
    expect(r.nodeIds.length).toBeGreaterThan(0);
    const n = node(r.nodeIds[0]);
    expect(n.w).toBe(CHECKIN_WEIGHT.heavy);
    expect(n.importance).toBe(CHECKIN_TAP_IMPORTANCE);
    expect(n.content).toBe("Evening check-in: heavy.");
    expect(checkinToday(ctx.handle, S, at("2027-01-12T20:00:00")).mood).toBe("heavy");
  });

  it("with a line keeps the line and its normal size", async () => {
    const r = await setCheckin(ctx, S, "bright", "Finished the bridge with Ana, felt like flying", at("2027-01-12T19:00:00"));
    const n = node(r.nodeIds[0]);
    expect(n.w).toBe(CHECKIN_WEIGHT.bright);
    expect(n.importance).not.toBe(CHECKIN_TAP_IMPORTANCE);
  });

  it("changing your mind updates the same memory and pays once", async () => {
    const econ = new EconomyRepo(ctx.handle, S);
    const first = await setCheckin(ctx, S, "low", undefined, at("2027-01-12T19:00:00"));
    const fuel = econ.toFuel().fuel;
    const count = memoryCount();
    const again = await setCheckin(ctx, S, "good", undefined, at("2027-01-12T21:00:00"));
    expect(again.created).toBe(false);
    expect(again.fuelEarned).toBe(0);
    expect(again.nodeIds).toEqual(first.nodeIds);
    expect(memoryCount()).toBe(count);
    expect(econ.toFuel().fuel).toBe(fuel);
    expect(node(first.nodeIds[0]).w).toBe(CHECKIN_WEIGHT.good);
    expect(node(first.nodeIds[0]).content).toBe("Evening check-in: good.");
    expect(first.fuelEarned).toBeGreaterThan(0);
  });

  it("a line added later replaces the default text and keeps the size normal from then on", async () => {
    const first = await setCheckin(ctx, S, "steady", undefined, at("2027-01-12T19:00:00"));
    await setCheckin(ctx, S, "steady", "Quiet day, read by the window", at("2027-01-12T19:05:00"));
    expect(node(first.nodeIds[0]).content).toBe("Quiet day, read by the window");
    const after = await setCheckin(ctx, S, "good", undefined, at("2027-01-12T19:10:00"));
    expect(after.line).toBe("Quiet day, read by the window");
    expect(node(first.nodeIds[0]).content).toBe("Quiet day, read by the window");
  });

  it("is a new memory the next local day", async () => {
    const a = await setCheckin(ctx, S, "low", undefined, at("2027-01-12T19:00:00"));
    const b = await setCheckin(ctx, S, "low", undefined, at("2027-01-13T19:00:00"));
    expect(b.created).toBe(true);
    expect(b.nodeIds[0]).not.toBe(a.nodeIds[0]);
  });

  it("is gone when its memory is deleted", async () => {
    const r = await setCheckin(ctx, S, "low", undefined, at("2027-01-12T19:00:00"));
    ctx.handle.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(new Date().toISOString(), r.nodeIds[0]);
    expect(checkinToday(ctx.handle, S, at("2027-01-12T20:00:00")).mood).toBeNull();
    expect(checkinsBetween(ctx.handle, S, "2027-01-11", "2027-01-17").size).toBe(0);
    const again = await setCheckin(ctx, S, "good", undefined, at("2027-01-12T20:30:00"));
    expect(again.created).toBe(true);
  });
});

describe("routes", () => {
  let rctx: AppContext;
  let server: Server;
  let base: string;
  let spaceId: string;
  beforeAll(async () => {
    rctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
    await new Promise<void>((r) => {
      server = createApp(rctx).listen(0, () => r());
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const auth = await fetch(`${base}/api/space/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gamerTag: "moodtap", passcode: "secret123", name: "mood" }),
    });
    spaceId = ((await auth.json()) as { id: string }).id;
  });
  afterAll(() => {
    server?.close();
    rctx.handle.sqlite.close();
  });
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const req = async (method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", "x-space-id": spaceId },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  it("read today, record a tap, refuse anything that is not one of the five", async () => {
    const t = await req("GET", "/api/checkin/today");
    expect(t.status).toBe(200);
    expect(t.body.mood).toBeNull();
    const put = await req("PUT", "/api/checkin/today", { mood: "good", line: "Nice walk" });
    expect(put.status).toBe(200);
    expect(put.body.mood).toBe("good");
    expect((await req("GET", "/api/checkin/today")).body.mood).toBe("good");
    expect((await req("PUT", "/api/checkin/today", { mood: "ecstatic" })).status).toBe(400);
    expect((await req("PUT", "/api/checkin/today", { mood: "good", line: "x".repeat(2001) })).status).toBe(400);
  });

  it("does not finish the daily memory card, which a plain Add still does", async () => {
    const card = () =>
      rctx.handle.sqlite
        .prepare(`SELECT completed FROM daily_quests WHERE space_id = ? AND quest_type = 'memory'`)
        .get(spaceId) as { completed: number } | undefined;
    // The check-in above happened; the card (if dealt today) is still open.
    expect(card()?.completed ?? 0).toBe(0);
    await req("POST", "/api/ingest", { text: "Coffee with Ana by the river" });
    if (card()) expect(card()!.completed).toBe(1);
  });
});

describe("the evening reminder", () => {
  it("is off by default, and when on is due from 20:00 local only on a day with no check-in", async () => {
    const { getCheckinReminder, reminderDue, setCheckinReminder, sendCheckinReminders } = await import("../checkin/reminder.js");
    expect(getCheckinReminder(ctx.handle, S)).toBe(false);
    expect(reminderDue(ctx.handle, S, at("2027-01-12T20:30:00"))).toBe(false);
    setCheckinReminder(ctx.handle, S, true);
    expect(reminderDue(ctx.handle, S, at("2027-01-12T19:59:00"))).toBe(false);
    expect(reminderDue(ctx.handle, S, at("2027-01-12T20:00:00"))).toBe(true);
    await setCheckin(ctx, S, "good", undefined, at("2027-01-12T20:10:00"));
    expect(reminderDue(ctx.handle, S, at("2027-01-12T20:30:00"))).toBe(false);
    // With no push configured it sends nothing and stores nothing (the outbox's own rule).
    expect(await sendCheckinReminders(ctx.handle, at("2027-01-13T20:30:00"), { config: null })).toBe(0);
  });
});
