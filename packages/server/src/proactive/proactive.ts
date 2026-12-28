/**
 * Soumaya's proactive voice.
 *
 * Runs once per brain per day inside the server's minute tick. Reads the
 * brain's recent memories and connections, checks what it has said in
 * previous days, then decides whether something is worth surfacing. If yes,
 * it sends a short Telegram message in Soumaya's voice. If not, it records
 * silence and skips. The brain stays the owner's; this layer only reads.
 */

import type { DbHandle } from "../db/client.js";
import type { LlmProvider } from "../llm/adapter.js";
import type { Notify } from "../npcs/eternityContact.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { InsightsRepo } from "../repositories/insights.repo.js";
import { spaceTimezone } from "../agent/notify/policy.js";
import { localDateKey } from "../npcs/repo.js";

export const PROACTIVE_TOOL = "soumaya_proactive";

/** Local hour window (inclusive start, exclusive end) in which the daily run fires. */
const RUN_HOUR_START = 7;
const RUN_HOUR_END = 10;

export interface ProactiveResult {
  sent: boolean;
  reason: string;
}

export async function runProactiveVoice(
  h: DbHandle,
  spaceId: string,
  llm: LlmProvider,
  notify: Notify | undefined,
  nowMs: number = Date.now(),
): Promise<ProactiveResult> {
  const tz = spaceTimezone(h.sqlite, spaceId) || "UTC";
  const now = new Date(nowMs);
  const today = localDateKey(tz, nowMs);

  // Only fire in the morning window.
  const localHour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(now),
  );
  if (localHour < RUN_HOUR_START || localHour >= RUN_HOUR_END) {
    return { sent: false, reason: "outside run window" };
  }

  // Already ran today — idempotent.
  const existing = h.sqlite
    .prepare(`SELECT sent_message FROM proactive_memory WHERE space_id = ? AND run_date = ?`)
    .get(spaceId, today) as { sent_message: string | null } | undefined;
  if (existing !== undefined) {
    return { sent: false, reason: "already ran today" };
  }

  // Gather brain state.
  const nodesRepo = new NodesRepo(h, spaceId);
  const insightsRepo = new InsightsRepo(h, spaceId);
  const recentNodes = nodesRepo.recent(25);

  if (recentNodes.length === 0) {
    record(h, spaceId, today, "empty brain", null);
    return { sent: false, reason: "empty brain" };
  }

  const recentInsights = insightsRepo.recent(8);

  const todayLog = h.sqlite
    .prepare(`SELECT content FROM daily_logs WHERE space_id = ? AND date = ? ORDER BY id DESC LIMIT 1`)
    .get(spaceId, today) as { content: string } | undefined;

  // Last 5 days of sent messages (memory — prevents repeating yesterday's observation).
  const memory = h.sqlite
    .prepare(
      `SELECT run_date, sent_message FROM proactive_memory
       WHERE space_id = ? AND sent_message IS NOT NULL
       ORDER BY run_date DESC LIMIT 5`,
    )
    .all(spaceId) as { run_date: string; sent_message: string }[];

  // Build prompt.
  const logSection = todayLog ? `\nToday's brain log: ${todayLog.content}` : "";

  const insightSection =
    recentInsights.length > 0
      ? `\nConnections Soumaya has drawn recently:\n${recentInsights
          .slice(0, 5)
          .map((i) => `- ${i.text}`)
          .join("\n")}`
      : "";

  const memorySection =
    memory.length > 0
      ? `\nWhat you said in recent days (do not repeat these):\n${memory
          .map((m) => `${m.run_date}: ${m.sent_message}`)
          .join("\n")}`
      : "";

  const question =
    `You are Soumaya reaching out proactively. Write 1–3 sentences directly to this person — not answering a question, but noticing something worth sharing from their second brain. Surface an unexpected connection, a building theme, or something they might not have noticed themselves. Speak warmly, like a close friend who has been paying quiet attention to their mind.` +
    logSection +
    insightSection +
    memorySection +
    `\n\nRespond with ONLY the message text, nothing else. If there is genuinely nothing new worth surfacing today, respond with the single word: SILENCE`;

  // Ask the LLM.
  let response: string;
  try {
    const result = await llm.answer(
      question,
      recentNodes.map((n) => ({
        id: n.id,
        label: n.label,
        type: n.type,
        content: n.content,
        occurredAt: (n as { createdAt?: string }).createdAt ?? undefined,
      })),
    );
    response = result.answer.trim();
  } catch (err) {
    console.error("[proactive] LLM error:", err);
    record(h, spaceId, today, "llm error", null);
    return { sent: false, reason: "llm error" };
  }

  // Silence — nothing to say today.
  if (!response || response.toUpperCase() === "SILENCE") {
    record(h, spaceId, today, "llm chose silence", null);
    return { sent: false, reason: "silence" };
  }

  // Record the message first (so a notify crash doesn't double-send on retry).
  record(h, spaceId, today, response, response);

  if (notify) {
    try {
      await notify(spaceId, response, { tool: PROACTIVE_TOOL, occurrenceId: `proactive:${today}` });
    } catch (err) {
      console.error("[proactive] notify error:", err);
      // Message is saved to memory even if Telegram delivery fails.
    }
  } else {
    console.log(`[proactive] ${spaceId.slice(0, 8)}: (no Telegram linked) ${response}`);
  }

  return { sent: true, reason: "sent" };
}

function record(h: DbHandle, spaceId: string, runDate: string, observations: string, sentMessage: string | null): void {
  h.sqlite
    .prepare(
      `INSERT OR IGNORE INTO proactive_memory (space_id, run_date, observations, sent_message)
       VALUES (?, ?, ?, ?)`,
    )
    .run(spaceId, runDate, observations, sentMessage);
}
