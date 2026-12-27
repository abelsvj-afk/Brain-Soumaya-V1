import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createDb, type DbHandle } from "../db/client.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import type { AppContext } from "../context.js";
import { UsageTracker } from "../usage.js";
import { ingest } from "../ingestion/pipeline.js";
import { EconomyRepo, FUEL_JOB_COST } from "../economy.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { executeJob, setResearchEnabled } from "../maintenance/agent.js";

/**
 * DATA-9 regression: executeJob used to check the 10-minute agent_logs dedupe
 * at the START but only write the log row (and spend fuel) at the END, after
 * awaited LLM work — two concurrent executions of the same job (browser loop
 * + 24/7 server loop) both passed the check and double-applied. The fix
 * claims the job atomically (dedupe check + fuel spend + claim row in one
 * transaction) before any await. These tests fire two concurrent executions
 * and assert single application.
 */

/** Heuristic provider whose research() is slow enough for two concurrent
 *  executions to overlap, and counts how often the paid work actually ran. */
class SlowResearchProvider extends HeuristicProvider {
  researchCalls = 0;
  async research(
    node: { label: string; content: string },
    userAnswers?: string,
  ): Promise<{ label: string; content: string; questions?: string[] }> {
    this.researchCalls++;
    await new Promise((resolve) => setTimeout(resolve, 50));
    return super.research(node, userAnswers);
  }
}

let handle: DbHandle;
let ctx: AppContext;
let llm: SlowResearchProvider;
const SPACE = "legacy";

beforeEach(() => {
  handle = createDb(":memory:");
  llm = new SlowResearchProvider();
  ctx = {
    handle,
    embeddings: new HashEmbeddingProvider(EMBED_DIM),
    llm,
    usage: new UsageTracker(handle),
  };
  setResearchEnabled(ctx, SPACE, true);
});
afterEach(() => handle.sqlite.close());

async function makeMemory(text: string): Promise<number> {
  return (await ingest(handle, { embeddings: ctx.embeddings, llm }, text, SPACE)).nodes[0]!.id;
}

const diveCount = (id: number) =>
  (new NodesRepo(handle, SPACE).getById(id)?.content.match(/--- Research Deep Dive ---/g) ?? []).length;

describe("DATA-9: concurrent executeJob calls apply a job only once", () => {
  it("two concurrent research executions: one applies, one backs off, fuel spent once", async () => {
    const id = await makeMemory("a memory about tidal pools");
    const econ = new EconomyRepo(handle, SPACE);
    const f0 = econ.get();

    const job = { type: "research" as const, targets: [id], description: "" };
    const [r1, r2] = await Promise.all([executeJob(ctx, SPACE, job), executeJob(ctx, SPACE, { ...job })]);

    // Exactly one execution produced the job's outcome.
    expect([r1, r2].filter((r) => r != null)).toHaveLength(1);
    // The paid LLM work ran once, the Deep Dive was appended once, fuel spent once.
    expect(llm.researchCalls).toBe(1);
    expect(diveCount(id)).toBe(1);
    expect(econ.get()).toBe(f0 - FUEL_JOB_COST);
  });

  it("with fuel for exactly one job, two concurrent executions still apply only once", async () => {
    const id = await makeMemory("a memory about desert rain");
    const econ = new EconomyRepo(handle, SPACE);
    econ.get(); // lazily create the fuel row
    handle.sqlite.prepare(`UPDATE space_meta SET fuel = ? WHERE space_id = ?`).run(FUEL_JOB_COST, SPACE);
    expect(econ.get()).toBe(FUEL_JOB_COST);

    const job = { type: "research" as const, targets: [id], description: "" };
    const [r1, r2] = await Promise.all([executeJob(ctx, SPACE, job), executeJob(ctx, SPACE, { ...job })]);

    expect([r1, r2].filter((r) => r != null)).toHaveLength(1);
    expect(llm.researchCalls).toBe(1);
    expect(diveCount(id)).toBe(1);
    expect(econ.get()).toBe(0);
  });
});
