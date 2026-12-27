import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { executeJob, setResearchEnabled } from "../maintenance/agent.js";

/**
 * DATA-5 regression: research/synthesize paths APPEND their Deep Dive to a
 * memory's content, but must never overwrite the user's own title (`label`)
 * with the AI-suggested one. The heuristic provider's research() always
 * suggests a different label ("Draft Research: <label>"), so any label write
 * on these paths is directly observable. The suggested title must survive —
 * inside the appended content, not in `label`.
 */
let ctx: AppContext;
let server: Server;
let base: string;
let spaceId: string;

const embeddings = new HashEmbeddingProvider(EMBED_DIM);

beforeAll(async () => {
  ctx = await buildContext({
    dbPath: ":memory:",
    embeddings,
    llm: new HeuristicProvider(),
  });
  const app = createApp(ctx);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const auth = await fetch(`${base}/api/space/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gamerTag: "data5", passcode: "secret123", name: "data5" }),
  });
  spaceId = ((await auth.json()) as { id: string }).id;
});

afterAll(() => {
  server?.close();
  ctx.handle.sqlite.close();
});

/* eslint-disable @typescript-eslint/no-explicit-any */
async function post(path: string, body: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-space-id": spaceId },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function makeMemory(label: string, content: string): Promise<number> {
  const repo = new NodesRepo(ctx.handle, spaceId);
  const n = repo.create(
    { label, type: "daily", content } as never,
    await embeddings.embed(`${label}. ${content}`),
  );
  return n.id;
}

const getNode = (id: number) => new NodesRepo(ctx.handle, spaceId).getById(id);

describe("DATA-5: research/synthesize never overwrite the user's title", () => {
  it("POST /:id/synthesize keeps the user's label and files the suggested title in the content", async () => {
    const id = await makeMemory("My Own Title", "notes I wrote about my boat");
    const { status } = await post(`/api/nodes/${id}/synthesize`, {});
    expect(status).toBe(200);
    const node = getNode(id);
    expect(node?.label).toBe("My Own Title");
    expect(node?.content).toContain("--- Research Deep Dive ---");
    expect(node?.content).toContain("Suggested title: Draft Research: My Own Title");
  });

  it("POST /:id/answer-research keeps the user's label and files the suggested title in the content", async () => {
    const id = await makeMemory("Harbour Plans", "thinking about the harbour trip");
    const { status } = await post(`/api/nodes/${id}/answer-research`, {
      answers: { "When?": "In the spring" },
    });
    expect(status).toBe(200);
    const node = getNode(id);
    expect(node?.label).toBe("Harbour Plans");
    expect(node?.content).toContain("--- Research Deep Dive ---");
    expect(node?.content).toContain("Suggested title: Draft Research: Harbour Plans");
  });

  it("maintenance research job keeps the user's label and files the suggested title in the content", async () => {
    setResearchEnabled(ctx, spaceId, true);
    const id = await makeMemory("Quiet Corner", "a memory the agent will research unattended");
    const detail = await executeJob(ctx, spaceId, { type: "research", targets: [id], description: "" });
    expect(detail).toBeTruthy();
    const node = getNode(id);
    expect(node?.label).toBe("Quiet Corner");
    expect(node?.content).toContain("--- Research Deep Dive ---");
    expect(node?.content).toContain("Suggested title: Draft Research: Quiet Corner");
  });
});
