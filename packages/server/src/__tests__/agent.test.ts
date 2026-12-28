import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import type { AppContext } from "../context.js";
import { GraphService } from "../graph/service.js";
import { UsageTracker } from "../usage.js";
import { ingest } from "../ingestion/pipeline.js";
import { EconomyRepo } from "../economy.js";
import { selectJob, executeJob, researchEnabled, setResearchEnabled, requestMaintenance } from "../maintenance/agent.js";
import { settings } from "../db/schema.js";

let handle: DbHandle;
let ctx: AppContext;

beforeEach(() => {
  handle = createDb(":memory:");
  ctx = {
    handle,
    embeddings: new HashEmbeddingProvider(EMBED_DIM),
    llm: new HeuristicProvider(),
    usage: new UsageTracker(handle),
  };
});
afterEach(() => handle.sqlite.close());

const setResearch = (on: boolean) =>
  handle.db.insert(settings).values({ key: "research_enabled", value: String(on) }).run();

describe("maintenance agent (server-side autonomy core)", () => {
  it("with Research Mode OFF, only ever selects FREE jobs (never LLM-backed)", async () => {
    await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "a thought about the ocean");
    await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "a thought about the deep sea");
    setResearch(false);
    // Paid / cloud-LLM jobs that must never run with Research Mode off. (The genesis
    // daily_log is free — it uses the offline heuristic — so it's allowed.)
    const paidTypes = new Set(["synthesis", "merging", "research", "sector_vibe"]);
    for (let i = 0; i < 8; i++) {
      const job = await selectJob(ctx, "legacy");
      expect(job).not.toBeNull();
      expect(paidTypes.has(job!.type)).toBe(false);
    }
  });

  it("researchEnabled is per-space, falling back to the legacy global setting", () => {
    expect(researchEnabled(ctx, "legacy")).toBe(false);
    setResearch(true); // legacy global row → spaces with no explicit flag inherit it
    expect(researchEnabled(ctx, "legacy")).toBe(true);
    // A per-space flag overrides the global one — and only for that space.
    setResearchEnabled(ctx, "brain-a", false);
    expect(researchEnabled(ctx, "brain-a")).toBe(false);
    expect(researchEnabled(ctx, "legacy")).toBe(true);
    setResearchEnabled(ctx, "brain-a", true);
    expect(researchEnabled(ctx, "brain-a")).toBe(true);
  });

  it("executeJob: synthesis is free, research burns fuel (same gating as the route)", async () => {
    const a = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "fuel alpha memory")).nodes[0]!.id;
    const b = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "fuel beta memory")).nodes[0]!.id;
    const econ = new EconomyRepo(handle, "legacy");
    setResearch(true); // paid jobs require Research Mode (executeJob now re-checks the gate)

    const f0 = econ.get();
    const synDetail = await executeJob(ctx, "legacy", { type: "synthesis", targets: [a, b], description: "" });
    expect(synDetail).toBeTruthy();
    expect(econ.get()).toBe(f0); // core duty — no fuel spent

    const resDetail = await executeJob(ctx, "legacy", { type: "research", targets: [a], description: "" });
    expect(resDetail).toBeTruthy();
    expect(econ.get()).toBeLessThan(f0); // expansion — fuel spent
  });

  it("executeJob returns null (no-op) for a missing target instead of throwing", async () => {
    setResearch(true);
    const detail = await executeJob(ctx, "legacy", { type: "synthesis", targets: [9991, 9992], description: "" });
    expect(detail).toBeNull();
  });

  it("executeJob refuses paid jobs when Research Mode is OFF (complete-job can't bypass the gate)", async () => {
    const a = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "gate alpha")).nodes[0]!.id;
    const b = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "gate beta")).nodes[0]!.id;
    const econ = new EconomyRepo(handle, "legacy");
    const f0 = econ.get();
    // Research Mode off (default): paid jobs must be no-ops and spend nothing.
    expect(await executeJob(ctx, "legacy", { type: "synthesis", targets: [a, b], description: "" })).toBeNull();
    expect(await executeJob(ctx, "legacy", { type: "research", targets: [a], description: "" })).toBeNull();
    expect(econ.get()).toBe(f0);
    // A free core duty (patrol) still runs regardless of Research Mode.
    expect(await executeJob(ctx, "legacy", { type: "patrol", targets: [a], description: "" })).toBeTruthy();
  });

  it("selectJob returns null for an empty brain", async () => {
    expect(await selectJob(ctx, "legacy")).toBeNull();
  });

  it("prioritizes a user-requested node on the next round", async () => {
    const id = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "tend me please", "reqspace")).nodes[0]!.id;
    handle.sqlite.prepare(`INSERT INTO daily_logs (space_id, content, date) VALUES ('reqspace','seed','2000-01-01')`).run();
    requestMaintenance("reqspace", id);
    const job = await selectJob(ctx, "reqspace");
    expect(job).not.toBeNull();
    expect(job!.targets).toContain(id); // her next job is the one you asked for
  });

  it("claims a job so concurrent pollers don't double-run it (idempotency)", async () => {
    const a = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "claim alpha", "claimspace")).nodes[0]!.id;
    const b = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "claim beta", "claimspace")).nodes[0]!.id;
    // A weak edge makes "pruning" the deterministic free job (no Research Mode needed).
    handle.sqlite
      .prepare(`INSERT INTO edges (space_id, source, target, relationship, weight) VALUES ('claimspace', ?, ?, 'relates_to', 0.1)`)
      .run(a, b);
    // Pre-seed a daily log so the genesis-log job doesn't take priority.
    handle.sqlite
      .prepare(`INSERT INTO daily_logs (space_id, content, date) VALUES ('claimspace', 'seed', '2000-01-01')`)
      .run();
    const first = await selectJob(ctx, "claimspace");
    expect(first!.type).toBe("pruning");
    // A second poll within the claim window gets a harmless patrol, not the same job.
    const second = await selectJob(ctx, "claimspace");
    expect(second!.type).toBe("patrol");
  });

  it("ignores malformed cross-space edges for pruning and harmonization", async () => {
    const spaceId = "edge-harmonization";
    const local = Number(
      handle.sqlite
        .prepare(`INSERT INTO nodes (space_id, label, type, content, importance, emotional_weight) VALUES (?, 'local', 'daily', 'local', 0.5, -0.8)`)
        .run(spaceId).lastInsertRowid,
    );
    const foreign = Number(
      handle.sqlite
        .prepare(`INSERT INTO nodes (space_id, label, type, content, importance, emotional_weight) VALUES ('foreign-space', 'foreign', 'daily', 'foreign', 0.5, 0.8)`)
        .run().lastInsertRowid,
    );
    handle.sqlite.exec("DROP TRIGGER IF EXISTS edges_same_space_insert_guard; DROP TRIGGER IF EXISTS edges_same_space_update_guard;");
    handle.sqlite
      .prepare(`INSERT INTO edges (space_id, source, target, relationship, weight) VALUES (?, ?, ?, 'relates_to', 1)`)
      .run(spaceId, local, foreign);
    handle.sqlite
      .prepare(`INSERT INTO daily_logs (space_id, content, date) VALUES (?, 'seed', '2000-01-01')`)
      .run(spaceId);

    const job = await selectJob(ctx, spaceId);
    expect(job).not.toBeNull();
    expect(job!.type).not.toBe("harmonization");
    expect(job!.type).not.toBe("pruning");
  });

  it("does not count foreign endpoints toward sector-vibe or calibration degree", async () => {
    const seedSpace = (spaceId: string, research: boolean) => {
      const local = Number(
        handle.sqlite
          .prepare(`INSERT INTO nodes (space_id, label, type, content, importance, emotional_weight) VALUES (?, 'local', 'daily', 'local', 0.3, 0)`)
          .run(spaceId).lastInsertRowid,
      );
      handle.sqlite.exec("DROP TRIGGER IF EXISTS edges_same_space_insert_guard; DROP TRIGGER IF EXISTS edges_same_space_update_guard;");
      for (let i = 0; i < 6; i++) {
        const foreign = Number(
          handle.sqlite
            .prepare(`INSERT INTO nodes (space_id, label, type, content, importance, emotional_weight) VALUES (?, ?, 'daily', ?, 0.5, 0)`)
            .run(`foreign-${spaceId}`, `foreign-${i}`, `foreign-${i}`).lastInsertRowid,
        );
        handle.sqlite
          .prepare(`INSERT INTO edges (space_id, source, target, relationship, weight) VALUES (?, ?, ?, 'relates_to', 1)`)
          .run(spaceId, local, foreign);
      }
      handle.sqlite
        .prepare(`INSERT INTO daily_logs (space_id, content, date) VALUES (?, 'seed', '2000-01-01')`)
        .run(spaceId);
      if (research) {
        setResearchEnabled(ctx, spaceId, true);
        new EconomyRepo(handle, spaceId).get();
      }
    };

    seedSpace("edge-calibration", false);
    seedSpace("edge-sector", true);
    const calibration = await selectJob(ctx, "edge-calibration");
    const sector = await selectJob(ctx, "edge-sector");
    expect(calibration?.type).not.toBe("calibration");
    expect(sector?.type).not.toBe("sector_vibe");
  });

  it("attaches an explainable rationale to every job and persists it to the log", async () => {
    const a = (await ingest(handle, { embeddings: ctx.embeddings, llm: ctx.llm }, "rationale alpha")).nodes[0]!.id;

    const job = await selectJob(ctx, "legacy"); // research OFF → a free job, still explained
    expect(job).not.toBeNull();
    expect(job!.rationale?.objective).toBeTruthy();
    expect(job!.rationale?.why).toBeTruthy();
    expect(job!.rationale?.benefit).toBeTruthy();

    await executeJob(ctx, "legacy", { type: "patrol", targets: [a] });
    const log = handle.sqlite
      .prepare(`SELECT result FROM agent_logs WHERE space_id = ? ORDER BY id DESC LIMIT 1`)
      .get("legacy") as { result: string | null };
    expect(log?.result).toBeTruthy();
    const parsed = JSON.parse(log!.result!);
    expect(parsed.objective).toBeTruthy();
    expect(parsed.benefit).toBeTruthy();
  });
});
