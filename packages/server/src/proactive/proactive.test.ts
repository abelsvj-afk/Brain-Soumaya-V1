import { describe, it, expect, vi, beforeEach } from "vitest";
import { createDb } from "../db/client.js";
import { runProactiveVoice } from "./proactive.js";
import type { LlmProvider } from "../llm/adapter.js";

function makeLlm(answer: string): LlmProvider {
  return {
    answer: vi.fn().mockResolvedValue({ answer }),
    generateDailyLog: vi.fn(),
    eternalVoice: vi.fn(),
    npcDayScript: vi.fn(),
    planJob: vi.fn(),
    distill: vi.fn(),
    consolidate: vi.fn(),
    route: vi.fn(),
    callWithTools: vi.fn(),
  } as unknown as LlmProvider;
}

// 8am UTC is inside the 07:00–10:00 UTC window.
const MORNING_UTC = new Date("2026-01-01T08:30:00Z").getTime();
// 2am UTC is outside it.
const NIGHT_UTC = new Date("2026-01-01T02:00:00Z").getTime();

describe("runProactiveVoice", () => {
  let h: ReturnType<typeof createDb>;

  beforeEach(() => {
    h = createDb(":memory:");
    // Seed a space and set timezone to UTC so times are predictable.
    h.sqlite.prepare(`INSERT OR IGNORE INTO spaces (id, name, passcode_hash) VALUES (?, ?, ?)`).run("test-space", "Test", "hash");
    // Set timezone to UTC so run-window checks are predictable in tests.
    h.sqlite.prepare(`INSERT OR IGNORE INTO space_meta (space_id, timezone) VALUES (?, ?)`).run("test-space", "UTC");
  });

  it("skips outside the run window", async () => {
    const result = await runProactiveVoice(h, "test-space", makeLlm("hello"), undefined, NIGHT_UTC);
    expect(result.reason).toBe("outside run window");
    expect(result.sent).toBe(false);
  });

  it("skips on empty brain", async () => {
    const result = await runProactiveVoice(h, "test-space", makeLlm("hello"), undefined, MORNING_UTC);
    expect(result.reason).toBe("empty brain");
    expect(result.sent).toBe(false);
  });

  it("records silence when LLM says SILENCE", async () => {
    h.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, status) VALUES (?, ?, ?, ?, ?)`)
      .run("test-space", "Test memory", "note", "some content", "active");

    const result = await runProactiveVoice(h, "test-space", makeLlm("SILENCE"), undefined, MORNING_UTC);
    expect(result.sent).toBe(false);
    expect(result.reason).toBe("silence");

    const row = h.sqlite.prepare(`SELECT sent_message FROM proactive_memory WHERE space_id = ?`).get("test-space") as { sent_message: null } | undefined;
    expect(row).toBeDefined();
    expect(row!.sent_message).toBeNull();
  });

  it("sends when LLM returns a message and records it", async () => {
    h.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, status) VALUES (?, ?, ?, ?, ?)`)
      .run("test-space", "Test memory", "note", "some content", "active");

    const notify = vi.fn().mockResolvedValue(undefined);
    const result = await runProactiveVoice(h, "test-space", makeLlm("You've been thinking about resilience a lot lately."), notify, MORNING_UTC);

    expect(result.sent).toBe(true);
    expect(notify).toHaveBeenCalledOnce();
    expect((notify.mock.calls[0] as unknown[])[1]).toBe("You've been thinking about resilience a lot lately.");

    const row = h.sqlite.prepare(`SELECT sent_message FROM proactive_memory WHERE space_id = ?`).get("test-space") as { sent_message: string } | undefined;
    expect(row!.sent_message).toBe("You've been thinking about resilience a lot lately.");
  });

  it("is idempotent — does not send twice on the same day", async () => {
    h.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, status) VALUES (?, ?, ?, ?, ?)`)
      .run("test-space", "Test memory", "note", "some content", "active");

    const notify = vi.fn().mockResolvedValue(undefined);
    await runProactiveVoice(h, "test-space", makeLlm("Something interesting."), notify, MORNING_UTC);
    const second = await runProactiveVoice(h, "test-space", makeLlm("Something interesting."), notify, MORNING_UTC + 60_000);

    expect(notify).toHaveBeenCalledOnce();
    expect(second.reason).toBe("already ran today");
  });
});
