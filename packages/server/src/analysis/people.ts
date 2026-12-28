import type { AppContext } from "../context.js";
import type { DbHandle } from "../db/client.js";
import { NodesRepo } from "../repositories/nodes.repo.js";
import { combineContent } from "./dedup.js";
import { cleanAliases } from "./cognitiveTokens.js";
import { labelTokens } from "./cognitive.js";
import { spaceTimezone } from "../agent/notify/policy.js";
import { localDateOfStored } from "../lib/time.js";

/**
 * People as entities (Cognitive Layer Phase 6, docs/COGNITIVE_LAYER.md). A
 * `person_entity` is a person themselves — a star your interactions orbit. This
 * gives each one a lightweight CRM: their interactions (the memories that mention
 * them, already linked via `supports`), how long since you last engaged, and the
 * emotional tone of the relationship. It also keeps the roster clean by merging
 * duplicate person nodes, and surfaces people you mention a lot but haven't added.
 *
 * All deterministic + offline.
 */

/** Capitalised words that are NOT names (so suggestions stay signal, not noise). */
const NAME_STOP = new Set([
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december", "today", "tomorrow", "yesterday",
  "the", "this", "that", "there", "then", "when", "went", "made", "just", "really",
  "morning", "night", "week", "weekend", "google", "internet", "http", "https",
  // Common capitalised NOUNS/verbs that show up in notes & titles but are NOT people —
  // this is what suggested "Sector/Vibe/Research/Deep/Dive/Background" as names.
  "sector", "vibe", "vibes", "research", "deep", "dive", "background", "coding", "code",
  "project", "projects", "work", "working", "home", "career", "nurse", "analysis",
  "analytical", "expansion", "exploration", "registered", "typescript", "javascript",
  "python", "react", "app", "brain", "memory", "memories", "goal", "goals", "idea",
  "ideas", "skill", "skills", "note", "notes", "task", "tasks", "plan", "plans",
  "focus", "energy", "life", "time", "people", "person", "thing", "things", "stuff",
  "money", "health", "food", "school", "job", "team", "meeting", "call", "email",
  "phone", "computer", "system", "data", "test", "tests", "feature", "features",
  "update", "fix", "bug", "issue", "review", "design", "build", "start", "started",
]);
/** A word this frequent across recent memories is a common term, not a person's name. */
const MAX_SUGGEST_FREQ = 12;
/** Words that, when they PRECEDE a capitalised word, mark it as a person (met Sara, my Sara). */
const PERSON_PRE = new Set([
  "met", "meet", "meeting", "with", "saw", "see", "seeing", "told", "tell", "telling", "asked", "ask",
  "called", "calling", "texted", "text", "texting", "my", "our", "your", "his", "her", "their", "from",
  "thank", "thanks", "dear", "love", "loved", "miss", "missed", "hugged", "kissed", "married", "marry",
  "dating", "dated", "visited", "visit", "invited", "invite", "gave", "helped",
  "friend", "girlfriend", "boyfriend", "wife", "husband", "mom", "dad", "mother", "father", "sister",
  "brother", "cousin", "boss", "coworker", "partner", "buddy", "aunt", "uncle", "grandma", "grandpa",
]);
/** Words that, when they FOLLOW a capitalised word, mark it as a person (Sara said/called/texted). */
const PERSON_POST = new Set([
  "said", "says", "told", "called", "texted", "asked", "replied", "wants", "loves", "hates", "likes",
  "gave", "sent", "smiled", "laughed", "hugged", "kissed", "helped", "agreed",
]);

export type Tone = "warm" | "heavy" | "mixed" | "neutral";

/** Shared with `peopleSnapshotText` below — same warm/heavy/mixed/neutral logic
 *  `personProfile` has always used, factored out so both read it identically. */
function deriveTone(pos: number, neg: number): Tone {
  if (pos > 0 && neg > 0) return "mixed";
  if (pos > neg) return "warm";
  if (neg > pos) return "heavy";
  return "neutral";
}

export interface PersonProfile {
  count: number;
  lastAt: string | null;
  tone: Tone;
  interactions: { id: number; label: string; createdAt: string; emotionalWeight: number | null }[];
}

/** The CRM profile for one person: their interactions, recency, and tone. */
export function personProfile(ctx: AppContext, spaceId: string, id: number): PersonProfile | null {
  const s = ctx.handle.sqlite;
  const person = s
    .prepare(`SELECT kind FROM nodes WHERE id = ? AND space_id = ? AND deleted_at IS NULL`)
    .get(id, spaceId) as { kind: string | null } | undefined;
  if (!person || person.kind !== "person_entity") return null;

  const interactions = s
    .prepare(
      `SELECT n.id, n.label, n.created_at AS createdAt, n.emotional_weight AS emotionalWeight
       FROM edges e JOIN nodes n ON n.id = e.source
       WHERE e.space_id = ? AND e.target = ? AND e.relationship = 'supports'
         AND n.space_id = ? AND n.deleted_at IS NULL
       ORDER BY n.created_at DESC LIMIT 100`,
    )
    .all(spaceId, id, spaceId) as PersonProfile["interactions"];

  // Batch L (MIN-06, REG-137) — the headline count is the TRUE total,
  // independent of the 100-row interaction page: past 100 the old
  // `count: interactions.length` reported the cap, not the total. Same
  // join/filter as the page query, so the count and the page always agree
  // on what an "interaction" is. Tone/recency still derive from the newest
  // 100 — the same page the UI shows.
  const total = (
    s.prepare(
      `SELECT COUNT(*) AS c
       FROM edges e JOIN nodes n ON n.id = e.source AND n.space_id = e.space_id
       WHERE e.space_id = ? AND e.target = ? AND e.relationship = 'supports' AND n.deleted_at IS NULL`,
    ).get(spaceId, id) as { c: number }
  ).c;

  let pos = 0;
  let neg = 0;
  for (const it of interactions) {
    const w = it.emotionalWeight ?? 0;
    if (w > 0.2) pos++;
    else if (w < -0.2) neg++;
  }

  return {
    count: total,
    lastAt: interactions[0]?.createdAt ?? null,
    tone: deriveTone(pos, neg),
    interactions,
  };
}

/**
 * Merge duplicate person entities (same primary name) into one, folding their
 * interactions onto the survivor (the one with more interactions). Free/offline.
 * Returns how many duplicates were merged away.
 */
export function mergeDuplicatePeople(ctx: AppContext, spaceId: string): number {
  const s = ctx.handle.sqlite;
  const repo = new NodesRepo(ctx.handle, spaceId);
  const people = s
    .prepare(`SELECT id, label, origin FROM nodes WHERE space_id = ? AND deleted_at IS NULL AND kind = 'person_entity' ORDER BY id ASC`)
    .all(spaceId) as { id: number; label: string; origin: string | null }[];

  // Group ONLY exact-name duplicates (normalised: lowercased, trimmed, collapsed spaces).
  // We deliberately do NOT merge "Danny" with "Danny K" or two different Dannys — a
  // person's name is sacred and must never silently change; a false merge renames someone.
  const keyOf = (label: string): string => label.trim().toLowerCase().replace(/\s+/g, " ");
  const byId = new Map(people.map((p) => [p.id, p]));
  const groups = new Map<string, number[]>();
  for (const p of people) {
    const k = keyOf(p.label);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p.id);
  }

  const interactionCount = (id: number) =>
    (s.prepare(
      `SELECT COUNT(*) AS c FROM edges e
       JOIN nodes source ON source.id = e.source AND source.space_id = e.space_id
       WHERE e.space_id = ? AND e.target = ? AND e.relationship = 'supports' AND source.deleted_at IS NULL`,
    ).get(spaceId, id) as { c: number }).c;

  let merged = 0;
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    // Survivor keeps YOUR name: prefer the one you created (origin='user'), then the most
    // interactions, then the oldest. Since every duplicate shares the exact same label,
    // the visible name never changes regardless of which row survives.
    const keep = ids
      .slice()
      .sort(
        (a, b) =>
          Number(byId.get(b)?.origin === "user") - Number(byId.get(a)?.origin === "user") ||
          interactionCount(b) - interactionCount(a) ||
          a - b,
      )[0]!;
    // DATA-3: fold each duplicate the way mergeMemories folds a memory —
    // EVERY edge (any relationship, either direction), attachments and
    // insights move to the survivor, content/aliases are unioned — then
    // SOFT-delete the duplicate. The whole group merge is ONE transaction,
    // so a mid-merge failure leaves no half-folded state.
    const mergeGroup = s.transaction(() => {
      for (const dropId of ids) {
        if (dropId === keep) continue;
        const read = (nid: number) =>
          s
            .prepare(`SELECT content, aliases FROM nodes WHERE id = ? AND space_id = ? AND deleted_at IS NULL`)
            .get(nid, spaceId) as { content: string; aliases: string | null } | undefined;
        const keepRow = read(keep);
        const dropRow = read(dropId);
        if (!keepRow || !dropRow) continue;
        const parseAliases = (raw: string | null): string[] => {
          if (!raw) return [];
          try {
            const p: unknown = JSON.parse(raw);
            return Array.isArray(p) ? p.map(String) : [];
          } catch {
            return [];
          }
        };
        const mergedAliases = cleanAliases([...parseAliases(keepRow.aliases), ...parseAliases(dropRow.aliases)]);
        const mergedContent = combineContent(keepRow.content ?? "", dropRow.content ?? "");
        s.prepare(`UPDATE nodes SET content = ?, aliases = ? WHERE id = ? AND space_id = ?`).run(
          mergedContent,
          mergedAliases ? JSON.stringify(mergedAliases) : null,
          keep,
          spaceId,
        );

        // Photos / files move to the survivor — never orphaned.
        s.prepare(`UPDATE attachments SET node_id = ? WHERE space_id = ? AND node_id = ?`).run(keep, spaceId, dropId);

        // Remove malformed cross-space rows touching the duplicate first.
        // Valid edges are only those whose edge space and opposite endpoint
        // both belong to this brain; otherwise soft-deleting the node would
        // leave a corrupt cross-space relation behind.
        s.prepare(
          `DELETE FROM edges AS e
           WHERE (e.source = ? OR e.target = ?)
             AND NOT (
               e.space_id = ?
               AND EXISTS (
                 SELECT 1 FROM nodes other
                 WHERE other.id = CASE WHEN e.source = ? THEN e.target ELSE e.source END
                   AND other.space_id = ? AND other.deleted_at IS NULL
               )
             )`,
        ).run(dropId, dropId, spaceId, dropId, spaceId);

        // Reroute valid same-space edges: drop direct keep–drop links, repoint
        // the rest, then kill self-loops and dedupe per relationship.
        s.prepare(
          `DELETE FROM edges WHERE space_id = ? AND ((source = ? AND target = ?) OR (source = ? AND target = ?))`,
        ).run(spaceId, keep, dropId, dropId, keep);
        s.prepare(`UPDATE edges SET source = ? WHERE space_id = ? AND source = ?`).run(keep, spaceId, dropId);
        s.prepare(`UPDATE edges SET target = ? WHERE space_id = ? AND target = ?`).run(keep, spaceId, dropId);
        s.prepare(`DELETE FROM edges WHERE space_id = ? AND source = target`).run(spaceId);
        s.prepare(
          `DELETE FROM edges WHERE space_id = ? AND id NOT IN (SELECT MIN(id) FROM edges WHERE space_id = ? GROUP BY source, target, relationship)`,
        ).run(spaceId, spaceId);

        // Insights that referenced the duplicate follow it to the survivor.
        s.prepare(`UPDATE OR IGNORE insights SET node_a = ? WHERE space_id = ? AND node_a = ?`).run(keep, spaceId, dropId);
        s.prepare(`UPDATE OR IGNORE insights SET node_b = ? WHERE space_id = ? AND node_b = ?`).run(keep, spaceId, dropId);
        s.prepare(`DELETE FROM insights WHERE space_id = ? AND node_a = node_b`).run(spaceId);

        repo.softDelete(dropId, keep); // recoverable; points at the survivor
        merged++;
        try {
          s.prepare(`INSERT INTO agent_logs (space_id, action, description, targets) VALUES (?, 'people_merged', ?, ?)`).run(
            spaceId,
            "Merged duplicate people into one.",
            JSON.stringify([keep, dropId]),
          );
        } catch {
          /* best-effort */
        }
      }
    });
    mergeGroup();
  }
  return merged;
}

export interface PersonSuggestion {
  name: string;
  count: number;
}

/**
 * Record a name you told Soumaya is NOT a person ("not a person" dismiss on a
 * suggestion) so it never resurfaces. Keyed by the normalised (lowercased) name.
 */
export function dismissPersonSuggestion(ctx: AppContext, spaceId: string, name: string): void {
  const norm = name.trim().toLowerCase();
  if (!norm) return;
  ctx.handle.sqlite
    .prepare(`INSERT OR IGNORE INTO dismissed_names (space_id, name) VALUES (?, ?)`)
    .run(spaceId, norm);
}

/**
 * People you MENTION a lot but haven't added as an entity yet — capitalised names
 * recurring across memories. One-tap "add" then makes them a first-class person
 * their interactions orbit. Grounded (≥2 distinct memories); noise filtered.
 */
export function suggestPeople(ctx: AppContext, spaceId: string): PersonSuggestion[] {
  const s = ctx.handle.sqlite;
  const rows = s
    .prepare(
      `SELECT id, label, content FROM nodes
       WHERE space_id = ? AND deleted_at IS NULL AND (kind IS NULL OR kind = 'memory')
       ORDER BY id DESC LIMIT 200`,
    )
    .all(spaceId) as { id: number; label: string; content: string }[];

  // Names already tracked as people — never suggest those (match the full name, its
  // tokens, AND aliases; plus a substring pass below so "Danny" isn't re-suggested when
  // "Danny K" / "Daniel" is already added).
  const existingRows = s
    .prepare(`SELECT label, aliases FROM nodes WHERE space_id = ? AND deleted_at IS NULL AND kind = 'person_entity'`)
    .all(spaceId) as { label: string; aliases: string | null }[];
  const existing = new Set<string>();
  const existingNames: string[] = []; // full normalised names + aliases (for substring match)
  for (const p of existingRows) {
    const add = (raw: string) => {
      const norm = raw.trim().toLowerCase();
      if (norm.length >= 2) {
        existing.add(norm);
        existingNames.push(norm);
      }
      for (const tok of labelTokens(raw)) existing.add(tok);
    };
    add(p.label);
    if (p.aliases) {
      try {
        // Only a real JSON array is an alias list (same coercion as listCognitive/
        // parseTags) — a legacy bare-string value must not be iterated char-by-char.
        const parsed: unknown = JSON.parse(p.aliases);
        if (Array.isArray(parsed)) for (const a of parsed) add(String(a));
      } catch {
        /* ignore malformed */
      }
    }
  }
  const isExisting = (key: string): boolean =>
    existing.has(key) || existingNames.some((n) => n.length >= 4 && (n.includes(key) || key.includes(n)));

  // Names you explicitly dismissed as "not a person" — never suggest these again.
  const dismissed = new Set(
    (s
      .prepare(`SELECT name FROM dismissed_names WHERE space_id = ?`)
      .all(spaceId) as { name: string }[]).map((d) => d.name),
  );

  const memoriesWith = new Map<string, Set<number>>(); // lowercased name → memory ids
  const display = new Map<string, string>(); // lowercased → canonical display
  const midSentence = new Set<string>(); // saw the name NOT at a sentence start at least once
  const personCtx = new Set<string>(); // saw it in a clearly PERSON-like context at least once
  // Scan with position so we can tell a real proper noun from a word that's only
  // capitalised because it starts a sentence ("Today…", "Went…").
  const wordRe = /\b[A-Z][a-z]{2,}\b/g;
  for (const m of rows) {
    const text = `${m.label}. ${m.content}`;
    const seen = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = wordRe.exec(text)) !== null) {
      const raw = match[0];
      const key = raw.toLowerCase();
      if (NAME_STOP.has(key) || isExisting(key) || dismissed.has(key)) continue;
      // Is this occurrence mid-sentence? (not preceded by start / . ! ? / newline)
      const prev = text.slice(0, match.index).replace(/\s+$/, "");
      const sentenceStart = prev === "" || /[.!?]$/.test(prev);
      if (!sentenceStart) midSentence.add(key);
      // PERSON CONTEXT: only a word used like a person counts — preceded by a relational
      // / interaction word ("met/with/my/told Sara") or followed by a person action
      // ("Sara said/called"). This filters places ("of Jacksonville") and titles
      // ("Divine Odyssey") that are proper nouns but NOT people.
      const preWord = (prev.match(/([A-Za-z']+)$/)?.[1] ?? "").toLowerCase();
      const nextWord = (text.slice(match.index + raw.length).match(/^\s+([A-Za-z']+)/)?.[1] ?? "").toLowerCase();
      if (PERSON_PRE.has(preWord) || PERSON_POST.has(nextWord)) personCtx.add(key);
      if (!seen.has(key)) {
        seen.add(key);
        if (!memoriesWith.has(key)) memoriesWith.set(key, new Set());
        memoriesWith.get(key)!.add(m.id);
        if (!display.has(key)) display.set(key, raw);
      }
    }
  }

  return [...memoriesWith.entries()]
    // A real name: used in a person context at least once, seen mid-sentence (a proper
    // noun, not a sentence-start word), in a FEW memories (≥2) but not so many it's a
    // common term (≤12).
    .filter(([key, ids]) => ids.size >= 2 && ids.size <= MAX_SUGGEST_FREQ && midSentence.has(key) && personCtx.has(key))
    .map(([key, ids]) => ({ name: display.get(key)!, count: ids.size }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

/**
 * Aggregated, deterministic summary of everyone the user tracks in the Mind tab — for
 * chat context, mirroring finance/snapshot.ts's `financialSnapshotText` exactly: null
 * when there's nothing to say, so chat stays silent about people for users who don't
 * use that tab. ONE query (not personProfile-per-person) so cost never scales with how
 * many people are tracked — the same N+1 shape this codebase has hit and fixed before.
 * Capped at the 20 most recently-interacted-with people, same reasoning as
 * journeyLinking.ts's link hydration: a context-building read, not a hot path.
 *
 * Takes a raw `DbHandle` (not `AppContext`) — matching `financialSnapshotText`'s own
 * signature exactly, since both are called from `chat()`, which only has a handle,
 * not a full app context. This function needs nothing else anyway.
 */
/** One person's aggregated interaction summary — the structured shape behind
 *  `peopleSnapshotText`'s prose, factored out so other consumers (e.g. temporal reasoning's
 *  cross-domain context, docs/specs/temporal-contextual-reasoning.md) can reuse the exact same
 *  query instead of re-deriving it, matching this feature's own "one query, not N+1" discipline. */
export interface RecentPersonSummary {
  /** Node id of the person_entity (additive — lets consumers chain into a
   *  per-entity lookup without re-resolving the label). */
  id: number;
  label: string;
  interactionCount: number;
  /** ISO timestamp of the most recent interaction, or null if never interacted with. */
  lastAt: string | null;
  tone: ReturnType<typeof deriveTone>;
}

/** The most recently-interacted-with tracked people (by last interaction), one query.
 *  Default cap 20 — the cap/ordering `peopleSnapshotText` has always used. Telegram
 *  Parity Phase 1 (`people_lookup`) passes a larger `limit` so the conversational
 *  roster is not silently truncated at 20; the default keeps every existing caller
 *  byte-identical. */
export function recentPeopleSummaries(handle: DbHandle, spaceId: string, limit = 20): RecentPersonSummary[] {
  const rows = handle.sqlite
    .prepare(
      `SELECT n.id AS id,
              n.label AS label,
              COUNT(e.source) AS cnt,
              MAX(m.created_at) AS lastAt,
              SUM(CASE WHEN m.emotional_weight > 0.2 THEN 1 ELSE 0 END) AS pos,
              SUM(CASE WHEN m.emotional_weight < -0.2 THEN 1 ELSE 0 END) AS neg
       FROM nodes n
       LEFT JOIN edges e ON e.target = n.id AND e.relationship = 'supports' AND e.space_id = n.space_id
       LEFT JOIN nodes m ON m.id = e.source AND m.space_id = e.space_id AND m.deleted_at IS NULL
       WHERE n.space_id = ? AND n.deleted_at IS NULL AND n.kind = 'person_entity'
       GROUP BY n.id
       ORDER BY lastAt DESC
       LIMIT ?`,
    )
    .all(spaceId, limit) as { id: number; label: string; cnt: number; lastAt: string | null; pos: number; neg: number }[];
  return rows.map((r) => ({ id: r.id, label: r.label, interactionCount: r.cnt, lastAt: r.lastAt, tone: deriveTone(r.pos, r.neg) }));
}

export function peopleSnapshotText(handle: DbHandle, spaceId: string): string | null {
  const rows = recentPeopleSummaries(handle, spaceId);
  if (rows.length === 0) return null;
  const tz = spaceTimezone(handle.sqlite, spaceId);

  const line = (r: RecentPersonSummary) => {
    // "last <date>" is the SPACE-local date of the last interaction instant
    // (owner rule 2026-10-21), never the stored timestamp's UTC date.
    const when = r.lastAt ? `, last ${localDateOfStored(r.lastAt, tz) ?? r.lastAt.slice(0, 10)}` : "";
    return `${r.label} (${r.interactionCount} interaction${r.interactionCount === 1 ? "" : "s"}${when}, tone: ${r.tone})`;
  };

  return [
    "PEOPLE YOU TRACK (Mind tab, aggregated — cite naturally, don't just recite the list):",
    rows.map(line).join("; "),
  ].join("\n");
}
