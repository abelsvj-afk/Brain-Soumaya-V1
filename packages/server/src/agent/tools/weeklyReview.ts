import type { Tool, ToolContext, ToolInvocation, ToolResult } from "./types.js";
import { getGroundedInsight } from "../../identity.js";
import { buildCommunicationContext } from "../../communication/context.js";
import { spaceTimezone } from "../notify/policy.js";
import { getRecap } from "../../recap/recap.js";
import { latestReadyWeek } from "../../recap/week.js";

/**
 * Weekly review (SOUMAYA_TOOLS.md tool #7). Once a week Soumaya looks back over the
 * past seven days and composes a short, warm reflection — how many moments you logged,
 * the mood that ran through them, and the one that stands out — then delivers it
 * (Telegram + the in-app activity log). Heuristic + offline by default; when a cloud
 * LLM is present she phrases it in her own voice. Gentle + rate-limited: one per week.
 *
 * Phase V (docs/specs/soumaya-weekly-review-communication-integration.md) — this is the
 * one tool-router surface whose "communication" step is ALREADY an LLM call
 * (`generateDailyLog`), not a deterministic template. Audit found it never received
 * Soumaya's own identity (`soul.md` was entirely absent from this prompt, unlike Chat's
 * `composeSystem`) and never received the shared CommunicationContext's preferences.
 * `run()` now builds `CommunicationContext` (existing, unmodified module) and passes
 * `soul` through the LLM adapter's new, correctly-labeled `soul` parameter (never
 * blended into the `persona` "about the user" slot — see `composeLogSystem` in
 * `llm/prompts.ts`), and folds `behaviorGuidance`/`preferences` into `persona` exactly
 * like `daily_log`'s own existing precedent already does. The week's raw memory content
 * (`forVoice`) — the actual intelligence — is UNCHANGED; this only enriches HOW the
 * existing single LLM call is asked to phrase it. Zero new LLM calls. `detect()` and
 * `heuristicDigest()` (the guaranteed offline fallback) are untouched. Deliberately does
 * NOT use `recentActionCount` — the week's underlying memories differ every firing by
 * construction, and free-form LLM prose already varies wording naturally, so there is no
 * evidenced "verbatim repeat" risk this tool needs a repetition signal to solve.
 */

const WEEK_MS = 1000 * 60 * 60 * 24 * 7;

function toMs(iso: string): number {
  const s = iso.includes("T") ? iso : iso.replace(" ", "T");
  const z = s.endsWith("Z") || /[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z";
  const t = Date.parse(z);
  return Number.isNaN(t) ? 0 : t;
}

interface WeekMem {
  label: string;
  content: string;
  w: number | null;
  importance: number | null;
}

function weekMemories(tc: ToolContext): WeekMem[] {
  const rows = tc.ctx.handle.sqlite
    .prepare(
      `SELECT label, content, emotional_weight AS w, importance, created_at FROM nodes
       WHERE space_id = ? AND deleted_at IS NULL AND (kind IS NULL OR kind = 'memory')`,
    )
    .all(tc.spaceId) as (WeekMem & { created_at: string })[];
  return rows.filter((r) => toMs(r.created_at) >= tc.now - WEEK_MS);
}

/** A gentle mood word from the week's mean emotional charge + its spread. */
export function moodPhrase(mems: { w: number | null }[]): string {
  const ws = mems.map((m) => m.w ?? 0);
  const mean = ws.reduce((a, b) => a + b, 0) / (ws.length || 1);
  const hasHigh = ws.some((w) => w > 0.25);
  const hasLow = ws.some((w) => w < -0.25);
  if (hasHigh && hasLow) return "It held both light and weight — a full, mixed week";
  if (mean > 0.2) return "It read bright — more lift than weight";
  if (mean < -0.2) return "It leaned heavy — you carried a lot";
  return "It felt fairly steady";
}

/** Build the reflection deterministically (always available, offline-safe). */
function heuristicDigest(mems: WeekMem[]): string {
  const n = mems.length;
  const highlight = [...mems].sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))[0];
  const mood = moodPhrase(mems);
  const stand = highlight ? ` The one that stands out to me: "${highlight.label}".` : "";
  return `🗓️ Looking back on your week — ${n} moment${n === 1 ? "" : "s"} you trusted me with. ${mood}.${stand} Anything here you want to carry into the next few days?`;
}

export const weeklyReviewTool: Tool = {
  name: "weekly_review",
  description:
    "Compose a short reflective review of the user's past 7 days (how many moments they logged, the mood running through them, a standout memory). Call with NO arguments in conversation when the user asks for their weekly review / a look back at their week. (Also fires proactively via the router at most once per week.)",
  parameters: { type: "object", properties: {}, required: [], additionalProperties: false },

  detect(_tc: ToolContext): ToolInvocation[] {
    // The Sunday recap replaced this tool's own weekly firing (owner, 2026-12-31: one weekly message, not two;
    // docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §4.1). It still answers when asked in chat.
    return [];
  },

  async run(tc: ToolContext, _args: Record<string, unknown>): Promise<ToolResult> {
    // Asked in chat in the days after a Sunday recap: answer from it, so the two never disagree.
    const tz = spaceTimezone(tc.ctx.handle.sqlite, tc.spaceId);
    const recap = getRecap(tc.ctx.handle, tc.spaceId, latestReadyWeek(tc.now, tz).weekStart);
    if (recap && tc.now - Date.parse(recap.builtAt) < WEEK_MS) {
      const message = `🗓️ ${recap.opening} Your full week is in the Observatory, under “Your week”.`;
      return { ok: true, summary: message, delivered: false, message };
    }
    const mems = weekMemories(tc);
    if (mems.length === 0) return { ok: false, summary: "nothing to review this week" };

    let digest = heuristicDigest(mems);
    // LLM voice when a cloud provider is present — but the heuristic is the guaranteed
    // fallback on any error, so this never blocks or breaks the offline path.
    if (tc.ctx.llm.available) {
      try {
        // Cap the prompt to the week's most significant moments so a heavy week can't
        // balloon the token cost (the digest reads best from the highlights anyway).
        const forVoice = [...mems]
          .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))
          .slice(0, 12)
          .map((m) => ({ label: m.label, content: m.content }));
        // Honor the chat's grounded-insight toggle here too: when ON, keep the voiced
        // reflection tied to these real moments + open to correction (no vague flattery).
        const actions = ["weekly reflection over the past 7 days"];
        if (getGroundedInsight(tc.ctx.handle.sqlite, tc.spaceId)) {
          actions.push(
            "Keep it specific and grounded in these actual moments; invite me to correct anything that's off; no vague, could-apply-to-anyone flattery.",
          );
        }

        // Phase V: the shared communication boundary — same module, same contract as
        // every other consumer. Opts into the full-space emotional trajectory (this
        // tool has no domain-specific emotional signal of its own, unlike check_in) so
        // a real, recurring pattern can soften HOW the week is framed, never what's
        // reported as fact. `leadGently` never names the pattern — same epistemic rule
        // every other pilot already follows.
        const comm = buildCommunicationContext(tc.ctx.handle, tc.spaceId, { includeFullSpaceEmotionalTrajectory: true });
        const leadGently = comm.emotionalPatterns?.some((p) => p.type === "Stress cycle" || p.type === "Burnout risk" || p.type === "Downswing") ?? false;
        if (leadGently) {
          actions.push("There's been a heavier stretch lately — lead gently. Don't name or diagnose it, just let the tone soften.");
        }
        const persona = [
          comm.behaviorGuidance,
          comm.preferences.length
            ? `Learned communication preferences for this user (advisory — an explicit instruction always wins): ${comm.preferences.map((p) => `${p.signal}=${p.value}`).join(", ")}.`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n");

        const voiced = await tc.ctx.llm.generateDailyLog(forVoice, actions, persona || undefined, comm.soul);
        if (voiced && voiced.trim().length > 0) digest = `🗓️ ${voiced.trim()}`;
      } catch {
        /* keep the heuristic digest */
      }
    }

    let delivered = false;
    try {
      await tc.notify(digest, { tool: "weeklyReview" });
      delivered = true;
    } catch {
      /* the router still logs the digest in-app regardless of Telegram */
    }
    // The full digest rides in `message` (logged verbatim, no "— reason" suffix) so it
    // lands in agent_logs (the in-app activity record / Night Replay) exactly as sent,
    // delivering it in-app as well as via Telegram.
    return { ok: true, summary: digest, delivered, message: digest };
  },
};
