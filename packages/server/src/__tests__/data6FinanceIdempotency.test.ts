import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { buildContext, type AppContext } from "../context.js";
import { createApp } from "../api/server.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EMBED_DIM } from "../db/vec.js";
import type { BudgetSummary, FinExpense, FinIncome } from "@brain/shared";

/**
 * DATA-6 regression: POST /api/finance/income and /expense accept an
 * idempotency key. Posting the same payload twice with the same key must
 * yield ONE entry and ONE balance adjustment, and the second response
 * must return the original entry. On the pre-fix code the strict body
 * schema rejects the key outright (400), so every test here fails.
 */

let ctx: AppContext;
let server: Server;
let base: string;
let spaceId: string;

beforeAll(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  const app = createApp(ctx);
  await new Promise<void>((resolve) => { server = app.listen(0, () => resolve()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const auth = await fetch(`${base}/api/space/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gamerTag: "data6", passcode: "secret123", name: "data6" }),
  });
  spaceId = ((await auth.json()) as { id: string }).id;
});
afterAll(() => { server?.close(); ctx.handle.sqlite.close(); });

const H = () => ({ "Content-Type": "application/json", "x-space-id": spaceId });
const post = async (p: string, b: unknown) => {
  const res = await fetch(`${base}${p}`, { method: "POST", headers: H(), body: JSON.stringify(b) });
  return { status: res.status, body: await res.json() };
};
const put = async (p: string, b: unknown) => {
  const res = await fetch(`${base}${p}`, { method: "PUT", headers: H(), body: JSON.stringify(b) });
  return { status: res.status, body: await res.json() };
};
const get = async (p: string) => {
  const res = await fetch(`${base}${p}`, { headers: { "x-space-id": spaceId } });
  return { status: res.status, body: await res.json() };
};
// A few days in the past (UTC) so the entry is settled in the space's own
// timezone too — a UTC "today" can still be tomorrow space-locally, which
// would make the entry scheduled and balance-neutral by design.
const pastDate = () => new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);

describe("DATA-6 finance idempotency", () => {
  it("posting the same income twice with the same key yields one entry + one balance adjustment", async () => {
    await put("/api/finance/account/balance", { cents: 100000 });
    const payload = { date: pastDate(), netCents: 5000, platform: "TestCo", idempotencyKey: "data6-income-key-1" };

    const first = await post("/api/finance/income", payload);
    expect(first.status).toBe(200);
    const firstBody = first.body as { income: FinIncome; budget: BudgetSummary };
    expect(firstBody.budget.balanceCents).toBe(105000);

    const second = await post("/api/finance/income", payload);
    expect(second.status).toBe(200);
    const secondBody = second.body as { income: FinIncome; idempotentReplay?: boolean; budget: BudgetSummary };
    // The re-send returns the ORIGINAL entry, flagged as a replay…
    expect(secondBody.idempotentReplay).toBe(true);
    expect(secondBody.income.id).toBe(firstBody.income.id);
    // …the balance moved exactly once…
    expect(secondBody.budget.balanceCents).toBe(105000);
    // …and exactly one income row exists.
    const list = await get("/api/finance/income");
    expect((list.body as FinIncome[]).filter((r) => r.netCents === 5000 && r.platform === "TestCo")).toHaveLength(1);
  });

  it("posting the same expense twice with the same key yields one entry + one balance adjustment", async () => {
    const summary = await get("/api/finance/summary");
    const startBalance = (summary.body as { budget: BudgetSummary }).budget.balanceCents;
    const payload = { date: pastDate(), amountCents: 2000, category: "food", merchant: "Data6Cafe", idempotencyKey: "data6-expense-key-1" };

    const first = await post("/api/finance/expense", payload);
    expect(first.status).toBe(200);
    const firstBody = first.body as { expense: FinExpense; budget: BudgetSummary };
    expect(firstBody.budget.balanceCents).toBe(startBalance - 2000);

    const second = await post("/api/finance/expense", payload);
    expect(second.status).toBe(200);
    const secondBody = second.body as { expense: FinExpense; idempotentReplay?: boolean; budget: BudgetSummary };
    expect(secondBody.idempotentReplay).toBe(true);
    expect(secondBody.expense.id).toBe(firstBody.expense.id);
    expect(secondBody.budget.balanceCents).toBe(startBalance - 2000);

    const list = await get("/api/finance/expense");
    expect((list.body as FinExpense[]).filter((r) => r.amountCents === 2000 && r.merchant === "Data6Cafe")).toHaveLength(1);
  });

  it("a different key posts a genuinely separate entry (no over-dedupe)", async () => {
    const payload = { date: pastDate(), netCents: 5000, platform: "TestCo", idempotencyKey: "data6-income-key-2" };
    const res = await post("/api/finance/income", payload);
    expect(res.status).toBe(200);
    expect((res.body as { idempotentReplay?: boolean }).idempotentReplay).toBeUndefined();
    const list = await get("/api/finance/income");
    expect((list.body as FinIncome[]).filter((r) => r.netCents === 5000 && r.platform === "TestCo")).toHaveLength(2);
  });
});
