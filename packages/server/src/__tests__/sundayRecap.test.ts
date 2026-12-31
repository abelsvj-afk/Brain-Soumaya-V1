/** The Sunday recap — docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4, §7. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { recapSectionLines, recapOpeningTemplate } from "@brain/shared";
import { addDays, latestReadyWeek, recapWeek, weekStartOf, zonedInstant } from "../recap/week.js";
import { ensureRecap, gatherWeek, getRecap, latestRecap, runSundayRecap } from "../recap/recap.js";
import { setCheckin } from "../checkin/checkin.js";
import { setReflect } from "../society/society.js";

const NY = "America/New_York";
const at = (local: string, off = "-05:00") => Date.parse(`${local}${off}`);
const S = "space-r";
let ctx: AppContext;

beforeEach(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
});
afterEach(() => ctx.handle.sqlite.close());

function memory(label: string, atMs: number, w: number | null = null, importance = 0.5): number {
  const r = ctx.handle.sqlite
    .prepare(`INSERT INTO nodes (space_id, label, type, content, emotional_weight, importance, created_at) VALUES (?, ?, 'idea', ?, ?, ?, ?)`)
    .run(S, label, label, w, importance, new Date(atMs).toISOString());
  return Number(r.lastInsertRowid);
}

describe("local weeks", () => {
  it("finds Monday and Sunday 17:00 in the brain's zone, also across a clock change", () => {
    // Wed 13 Jan 2027 → Monday 11 Jan.
    expect(weekStartOf(at("2027-01-13T10:00:00"), NY)).toBe("2027-01-11");
    // Sunday 23:30 in New York is Monday in UTC, but still the same local week.
    expect(weekStartOf(at("2027-01-17T23:30:00"), NY)).toBe("2027-01-11");
    const wk = recapWeek("2027-01-11", NY);
    expect(new Date(wk.readyMs).toISOString()).toBe("2027-01-17T22:00:00.000Z");
    // The spring-forward week (clocks change Sun 14 Mar 2027): Sunday 17:00 is EDT, UTC-4.
    expect(new Date(zonedInstant("2027-03-14", 17, NY)).toISOString()).toBe("2027-03-14T21:00:00.000Z");
    expect(addDays("2027-12-30", 3)).toBe("2028-01-02");
  });
  it("is ready from Sunday 17:00, not before", () => {
    expect(latestReadyWeek(at("2027-01-17T16:59:00"), NY).weekStart).toBe("2027-01-04");
    expect(latestReadyWeek(at("2027-01-17T17:00:00"), NY).weekStart).toBe("2027-01-11");
  });
});

describe("what it gathers", () => {
  it("draws each day from the mood tap when there is one, else from that day's memories, and a blank day stays blank", async () => {
    memory("tough meeting", at("2027-01-11T10:00:00"), -0.6);
    memory("lovely dinner", at("2027-01-12T20:00:00"), 0.6);
    await setCheckin(ctx, S, "steady", undefined, at("2027-01-12T21:00:00"));
    const d = gatherWeek(ctx.handle, S, recapWeek("2027-01-11", NY));
    expect(d.feel.days).toHaveLength(7);
    expect(d.feel.days[0]).toEqual({ day: "2027-01-11", mood: "heavy", chosen: false });
    expect(d.feel.days[1]).toEqual({ day: "2027-01-12", mood: "steady", chosen: true });
    expect(d.feel.days[3]).toEqual({ day: "2027-01-14", mood: null, chosen: false });
    expect(d.feel.phrase).toBeTruthy();
  });

  it("names the standout (never a mood tap) and leaves empty sections out instead of printing zero", async () => {
    const big = memory("Got the job offer", at("2027-01-13T09:00:00"), 0.7, 0.95);
    await setCheckin(ctx, S, "bright", undefined, at("2027-01-13T19:00:00"));
    const d = gatherWeek(ctx.handle, S, recapWeek("2027-01-11", NY));
    expect(d.kept.standout).toEqual({ id: big, label: "Got the job offer" });
    const lines = recapSectionLines(d);
    expect(lines.lookingBack).toEqual([]);
    expect(lines.moved).toEqual([]);
    expect(lines.her).toEqual([]);
    for (const l of Object.values(lines).flat()) expect(l).not.toMatch(/\b0\b/);
  });

  it("counts only this week, in the brain's zone", () => {
    memory("last week", at("2027-01-10T23:00:00"));
    memory("this week", at("2027-01-11T00:30:00"));
    memory("after the recap was ready", at("2027-01-17T18:00:00"));
    expect(gatherWeek(ctx.handle, S, recapWeek("2027-01-11", NY)).kept.count).toBe(1);
  });

  it("leaves the society out when its reflection is switched off", () => {
    for (let i = 0; i < 4; i++) memory(`helped a friend, gave and forgave ${i}`, at("2027-01-12T10:00:00") + i * 3600_000);
    for (let i = 0; i < 4; i++) memory(`worked late on the deal ${i}`, at("2027-01-05T10:00:00") + i * 3600_000);
    setReflect(ctx.handle, S, false);
    expect(gatherWeek(ctx.handle, S, recapWeek("2027-01-11", NY)).society).toBeNull();
  });

  it("an empty week still gets a kind opening", () => {
    const d = gatherWeek(ctx.handle, S, recapWeek("2027-01-11", NY));
    expect(recapOpeningTemplate(d)).toMatch(/quiet|kept|No new/i);
  });
});

describe("built once", () => {
  it("stores one recap per week, and makes at most one model call even when asked twice at once", async () => {
    memory("a thought", at("2027-01-12T10:00:00"));
    const call = vi.fn(async () => "A gentle week, held well.");
    (ctx.llm as unknown as { available: boolean }).available = true;
    (ctx.llm as unknown as { generateDailyLog: unknown }).generateDailyLog = call;
    const now = at("2027-01-17T18:00:00");
    const [a, b] = await Promise.all([ensureRecap(ctx, S, now), ensureRecap(ctx, S, now)]);
    expect(a.weekStart).toBe("2027-01-11");
    expect(b.opening).toBe(a.opening);
    expect(a.opening).toBe("A gentle week, held well.");
    await ensureRecap(ctx, S, now + 3600_000);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("falls back to the offline opening when the model fails", async () => {
    memory("a thought", at("2027-01-12T10:00:00"));
    (ctx.llm as unknown as { available: boolean }).available = true;
    (ctx.llm as unknown as { generateDailyLog: unknown }).generateDailyLog = async () => {
      throw new Error("quota");
    };
    const r = await ensureRecap(ctx, S, at("2027-01-17T18:00:00"));
    expect(r.opening.length).toBeGreaterThan(0);
  });

  it("is not ready for a brain with nothing in it yet", async () => {
    const l = await latestRecap(ctx, S, at("2027-01-17T18:00:00"));
    expect(l.ready).toBe(false);
  });
});

describe("delivery", () => {
  it("does nothing before Sunday 17:00, then puts it in the Inbox once and on Telegram once", async () => {
    memory("a thought", at("2027-01-12T10:00:00"));
    const notify = vi.fn(async () => undefined);
    expect(await runSundayRecap(ctx, S, { notify }, at("2027-01-15T12:00:00"))).toBeNull();
    // Friday: last week's recap is too old to deliver late.
    expect(getRecap(ctx.handle, S, "2027-01-11")).toBeNull();
    expect(await runSundayRecap(ctx, S, { notify }, at("2027-01-17T17:05:00"))).toBe("delivered");
    expect(await runSundayRecap(ctx, S, { notify }, at("2027-01-17T17:06:00"))).toBe("already delivered");
    expect(notify).toHaveBeenCalledTimes(1);
    const inbox = ctx.handle.sqlite.prepare(`SELECT COUNT(*) AS n FROM inbox_notifications WHERE space_id = ? AND source = 'recap'`).get(S) as { n: number };
    expect(inbox.n).toBe(1);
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
      body: JSON.stringify({ gamerTag: "recapper", passcode: "secret123", name: "recap" }),
    });
    spaceId = ((await auth.json()) as { id: string }).id;
  });
  afterAll(() => {
    server?.close();
    rctx.handle.sqlite.close();
  });
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const req = async (method: string, path: string): Promise<{ status: number; body: any }> => {
    const res = await fetch(`${base}${path}`, { method, headers: { "x-space-id": spaceId } });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  it("latest, a week by its Monday, the list, and marking it read", async () => {
    // A memory from long ago, so the latest ready week has something before it.
    rctx.handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES (?, 'old', 'idea', 'old', '2020-01-01T00:00:00.000Z')`)
      .run(spaceId);
    const l = await req("GET", "/api/recap/latest");
    expect(l.status).toBe(200);
    expect(l.body.ready).toBe(true);
    const week = l.body.recap.weekStart as string;
    expect((await req("GET", `/api/recap?week=${week}`)).body.weekStart).toBe(week);
    expect((await req("GET", "/api/recap?week=nope")).status).toBe(400);
    expect((await req("GET", "/api/recap?week=1999-01-04")).status).toBe(404);
    expect((await req("GET", "/api/recap/weeks")).body.weeks[0]).toEqual({ weekStart: week, seen: false });
    expect((await req("POST", `/api/recap/${week}/seen`)).body.ok).toBe(true);
    expect((await req("GET", "/api/recap/weeks")).body.weeks[0].seen).toBe(true);
  });
});
