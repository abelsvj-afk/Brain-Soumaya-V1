import { buildGuide, guideAsk, guideReply, type GuideFacts } from "@brain/shared";
import type { DbHandle } from "./db/client.js";
import { TravelRepo } from "./repositories/travel.repo.js";
import { RoadsRepo } from "./story/roads.js";
import { StoryRepo } from "./story/story.js";

/** What a brain holds, for "What next?" (docs/specs/what-next-guide-2026-12-26.md). Read-only; the wording and the choosing live in shared/guide.ts. */
export function guideFacts(h: DbHandle, spaceId: string): GuideFacts {
  const count = (sql: string, ...params: unknown[]) =>
    (h.sqlite.prepare(sql).get(spaceId, ...params) as { n: number }).n;
  const travel = new TravelRepo(h, spaceId);
  const state = travel.getState(); // first: it settles a trip whose time has come
  const live = `space_id = ? AND deleted_at IS NULL`;
  const own = `COALESCE(origin, 'user') <> 'agent'`;
  return {
    // Her own notes don't count: every new brain opens with some, and the first steps are about the person's.
    memories: count(`SELECT COUNT(*) AS n FROM nodes WHERE ${live} AND ${own}`),
    links: count(`WITH mine AS (SELECT id FROM nodes WHERE ${live} AND ${own}) SELECT COUNT(*) AS n FROM edges WHERE space_id = ? AND source IN (SELECT id FROM mine) AND target IN (SELECT id FROM mine)`, spaceId),
    reviewed: count(`SELECT COUNT(*) AS n FROM nodes WHERE ${live} AND last_reviewed_at IS NOT NULL`),
    reminders: count(`SELECT COUNT(*) AS n FROM nodes WHERE ${live} AND remind_at IS NOT NULL`),
    instructions: count(`SELECT COUNT(*) AS n FROM instruction_profiles WHERE space_id = ?`),
    telegram: count(`SELECT COUNT(*) AS n FROM telegram_links WHERE space_id = ?`) > 0,
    journeys: count(`SELECT COUNT(*) AS n FROM journeys WHERE space_id = ?`),
    journeyLinks: count(`SELECT COUNT(*) AS n FROM journey_link WHERE space_id = ?`),
    moneyEntries: (["fin_bill", "fin_income", "fin_expense"] as const).reduce((n, t) => n + count(`SELECT COUNT(*) AS n FROM ${t} WHERE space_id = ?`), 0),
    moneyGoals: count(`SELECT COUNT(*) AS n FROM fin_goal WHERE space_id = ? AND archived = 0`),
    lenses: count(`SELECT COUNT(*) AS n FROM lenses WHERE space_id = ?`),
    relics: count(`SELECT COUNT(*) AS n FROM relic_holdings WHERE space_id = ? AND test_only = 0`),
    currentWorld: state.currentWorld,
    visited: (h.sqlite.prepare(`SELECT DISTINCT destination AS w FROM travel_journeys WHERE space_id = ? AND state = 'arrived' AND destination <> 'home'`).all(spaceId) as { w: string }[]).map((r) => r.w),
    peopleOpen: state.peopleGateOpen,
    people: travel.peopleGateProgress(),
    finds: (h.sqlite.prepare(`SELECT entry_id AS id FROM story_finds WHERE space_id = ?`).all(spaceId) as { id: string }[]).map((r) => r.id),
    answeredToday: [...new StoryRepo(h, spaceId).answeredToday()],
    roads: new RoadsRepo(h, spaceId).list().map((r) => ({ roadId: r.roadId, state: r.state })),
  };
}

/** The part of the guide a chat message asks for, or null when it isn't about the app. */
export function guideTextFor(h: DbHandle, spaceId: string, message: string): string | null {
  const ask = guideAsk(message);
  return ask ? guideReply(buildGuide(guideFacts(h, spaceId)), ask) || null : null;
}

/** How Soumaya is told to use it. */
export function guidePrompt(text: string): string {
  return `APP GUIDE (this message seems to ask how this app works or what to do in it; if it doesn't, ignore this block):
${text}
Use only these facts about the app, in your own words, and mention one or two that fit rather than all of them. Say rules plainly. Treat the story as a secret worth finding: pass on a clue as it is written, and never explain it, say what it leads to, or claim there is a place, relic or requirement that isn't written here. If you don't know how something works, say so and point to Tools, then What next.`;
}
