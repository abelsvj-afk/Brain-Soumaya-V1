import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { EconomyRepo, EARN_MIND } from "../economy.js";
import { tendGardenPlot } from "../analysis/garden.js";

/**
 * DATA-7 regression: POST /api/garden/tend accepts a client-generated
 * idempotency key. Tending twice with the same key must yield ONE new
 * memory, ONE tend record, and ONE fuel payment; the second response
 * replays the original result. On the pre-fix code the key is ignored
 * (stripped by the body schema), so the second tend duplicates all three.
 */

let ctx: AppContext;
let server: Server;
let base: string;
let spaceId: string;

beforeAll(async () => {
  ctx = await buildContext({
    dbPath: ":memory:",
    embeddings: new HashEmbeddingProvider(EMBED_DIM),
    llm: new HeuristicProvider(),
  });
  const app = createApp(ctx);
  await new Promise<void>((resolve) => { server = app.listen(0, () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const auth = await fetch(`${base}/api/space/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gamerTag: "data7", passcode: "secret123", name: "data7" }),
  });
  spaceId = ((await auth.json()) as { id: string }).id;
});

afterAll(() => { server?.close(); ctx.handle.sqlite.close(); });

const headers = () => ({ "Content-Type": "application/json", "x-space-id": spaceId });

async function createNode(label: string): Promise<number> {
  const res = await fetch(`${base}/api/ingest`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ text: label }),
  });
  const body = (await res.json()) as { nodes?: { id: number }[] };
  expect(res.status, JSON.stringify(body)).toBe(200);
  return body.nodes![0]!.id;
}

async function tend(body: Record<string, unknown>) {
  const res = await fetch(`${base}/api/garden/tend`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

async function getGraph() {
  const res = await fetch(`${base}/api/graph`, { headers: headers() });
  return (await res.json()) as {
    nodes: { id: number; content: string }[];
    links: { id: number; source: number; target: number }[];
  };
}

async function getTends() {
  const res = await fetch(`${base}/api/garden/tends`, { headers: headers() });
  const body = (await res.json()) as { tends: { id: number; nodeId: number; kind: string }[] };
  return body.tends;
}

describe("DATA-7 garden tend idempotency", () => {
  it("tending twice with the same key yields one memory + one tend record + one fuel payment", async () => {
    const plot = await createNode("The plot for the data seven tend test");
    const fuelBefore = new EconomyRepo(ctx.handle, spaceId).get();
    const payload = { nodeId: plot, mode: "line", text: "A line that must only be planted once.", idempotencyKey: "data7-tend-key-1" };

    const first = await tend(payload);
    expect(first.status).toBe(200);
    expect(first.body.fuelEarned).toBe(EARN_MIND);
    const firstNewNodeId = first.body.newNodeId as number;
    expect(firstNewNodeId).toBeGreaterThan(0);

    const second = await tend(payload);
    expect(second.status).toBe(200);
    // The retry replays the original result…
    expect(second.body.idempotentReplay).toBe(true);
    expect(second.body.newNodeId).toBe(firstNewNodeId);
    expect(second.body.tend).toEqual(first.body.tend);
    expect(second.body.fuelEarned).toBe(0);

    // …exactly one new memory holds the line…
    const graph = await getGraph();
    expect(graph.nodes.filter((n) => n.content === "A line that must only be planted once.")).toHaveLength(1);
    // …exactly one tend record exists for the plot…
    const tends = await getTends();
    expect(tends.filter((t) => t.nodeId === plot && t.kind === "line")).toHaveLength(1);
    // …and fuel was paid exactly once.
    expect(new EconomyRepo(ctx.handle, spaceId).get()).toBe(fuelBefore + EARN_MIND);
  });

  it("the replayed tend is the stored row, not a re-stamped one (createdAt cannot drift)", async () => {
    // The flake this pins: the first response once stamped createdAt from
    // the JS clock AFTER the INSERT while the replay read the row SQLite
    // stamped — equal only when no millisecond ticked in between. Freezing
    // the JS clock far from SQLite's makes any JS-side stamp differ every
    // time instead of 1 run in ~75. Only Date is faked; SQLite is untouched.
    const plot = await createNode("A plot for the frozen clock replay test");
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2001-01-01T00:00:00.000Z") });
    try {
      const input = { nodeId: plot, mode: "affirm" as const, changed: true, idempotencyKey: "data7-tend-key-clock" };
      const first = await tendGardenPlot(ctx, spaceId, input);
      const replay = await tendGardenPlot(ctx, spaceId, input);
      expect(first.ok && replay.ok).toBe(true);
      if (!first.ok || !replay.ok) return;
      expect(replay.idempotentReplay).toBe(true);
      expect(replay.tend).toEqual(first.tend);
      const row = ctx.handle.sqlite
        .prepare(`SELECT created_at AS createdAt FROM garden_tends WHERE id = ?`)
        .get(first.tend.id) as { createdAt: string };
      expect(first.tend.createdAt).toBe(row.createdAt);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a different key performs a genuinely separate tend (no over-dedupe)", async () => {
    const plot = await createNode("Another plot for a second distinct tend");
    const payload = { nodeId: plot, mode: "line", text: "A second distinct line for this plot.", idempotencyKey: "data7-tend-key-2" };
    const res = await tend(payload);
    expect(res.status).toBe(200);
    expect(res.body.idempotentReplay).toBeUndefined();
    const graph = await getGraph();
    expect(graph.nodes.filter((n) => n.content === "A second distinct line for this plot.")).toHaveLength(1);
  });
});
