import type { KnackFind } from "./scout.js";

/** The daily cards: at most three a day, kept on the server (docs/specs/recall-pay-and-server-quests-2026-12-30.md). */
export type QuestKind = "recall" | "warm" | "scout" | "connect" | "memory";

export interface DailyQuest {
  kind: QuestKind;
  done: boolean;
  /** False on a done card means the app got there first, so nothing was paid. */
  paid: boolean;
  fuel: number;
  /** The memory a warm or connect card is about. */
  nodeId?: number;
  name?: string;
  find?: KnackFind;
  /** A visitor's favour in this slot (step 3b): who asked. */
  askedBy?: { visitorId: number; name: string };
}

export interface DailyQuests {
  day: string;
  quests: DailyQuest[];
}
