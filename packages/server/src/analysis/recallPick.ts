import type { DbHandle } from "../db/client.js";
import type { ReviewRow } from "./review.js";

/**
 * Pick the right memory from three (docs/specs/recall-pick-three-2026-12-31.md): a clue about one due memory with its
 * title hidden, and three real titles. No AI call, and nothing here writes. When no fair clue exists the card stays the
 * old self-rated one, so a memory is never skipped for being hard to ask about.
 */
export interface RecallPick {
  clue: string;
  options: Array<{ id: number; label: string }>;
}

interface Row {
  id: number;
  label: string;
  content: string;
  type: string;
  created_at: string;
  emotional_weight: number | null;
  superseded_at: string | null;
}

const MIN_CLUE_WORDS = 3; // measured: four turned away good clues such as "only when the kiln runs out of oxygen"
const CLUE_MAX = 180;
const HEAVY = 0.7; // |emotional weight| at or past this is never used as a filler choice
const BLANK = "____";
const STOP = new Set(
  ("the and for with from that this was were are is be been has have had not but you your they them their she her his him " +
    "its our out into onto about over under than then when what who how why where will would could should can did does " +
    "just very really some any all one two get got went said there here also because a an i me my we us it in on at to of or so as by if do up no").split(" "),
);

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu;
const norm = (w: string) => w.toLowerCase().replace(/['’].*$/, "");
/** The words that carry meaning, normalised. */
const meaning = (s: string): string[] => (s.match(WORD) ?? []).map(norm).filter((w) => w.length > 1 && !STOP.has(w));
/** Same word, allowing endings: walk/walking, memory/memories. Hides a little too much rather than too little. */
const root = (w: string) => (w.length > 5 ? w.replace(/(?:ing|ies|ied|ed|es|er|s|y|e)$/, "") : w.replace(/(?:ed|es|s|y|e)$/, (x) => (w.length - x.length >= 3 ? "" : x)));
const akin = (a: string, b: string): boolean => {
  if (a === b || root(a) === root(b)) return true;
  const n = Math.min(a.length, b.length);
  if (n < 3) return false;
  return a.slice(0, Math.min(n, 5)) === b.slice(0, Math.min(n, 5));
};
const share = (of: string[], within: string[]): number =>
  of.length === 0 ? 0 : of.filter((w) => within.some((x) => akin(w, x))).length / of.length;

/** Stable per card, so reopening it shows the same choices in the same order. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

function clip(s: string): string {
  if (s.length <= CLUE_MAX) return s;
  const cut = s.slice(0, CLUE_MAX);
  const at = cut.lastIndexOf(" ");
  return `${(at > 80 ? cut.slice(0, at) : cut).trimEnd()}…`;
}

/** A line of the memory with its title's words blanked, or null when too little is left to go on. */
export function ownWordsClue(label: string, content: string): string | null {
  const title = meaning(label);
  if (title.length === 0) return null; // nothing to hide the title by
  let best: { text: string; left: number } | null = null;
  for (const raw of content.split(/(?<=[.!?…])\s+|\n+/)) {
    const line = clip(raw.trim());
    const text = line
      .replace(WORD, (w) => (title.some((t) => akin(t, norm(w))) ? BLANK : w))
      // "____ about the ____" says nothing between its gaps, so it reads as one gap; at either end it is just "…".
      .replace(/____(?:[^\p{L}\p{N}_.!?]+(?:[\p{L}]+[^\p{L}\p{N}_.!?]+)*?____)+/gu, (m) => (meaning(m).length === 0 ? BLANK : m))
      .replace(/^\P{L}*____[\s,;:–-]*/u, "… ")
      .replace(/[\s,;:–-]*____\P{L}*$/u, " …");
    const left = new Set(meaning(text)).size;
    if (left >= MIN_CLUE_WORDS && (!best || left > best.left)) best = { text, left };
  }
  return best?.text ?? null;
}

/** "early June", with the year once it isn't this one, in the brain's own time zone. */
export function keptWhen(iso: string, now: number, timeZone: string): string | null {
  const t = Date.parse(iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`);
  if (Number.isNaN(t)) return null;
  const part = (ms: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone }).format(ms);
  const day = Number(part(t, { day: "numeric" }));
  const year = part(t, { year: "numeric" });
  const when = `${day <= 10 ? "early" : day <= 20 ? "mid" : "late"} ${part(t, { month: "long" })}`;
  return year === part(now, { year: "numeric" }) ? when : `${when} ${year}`;
}

/** Builds the pick for each due memory it can ask about fairly; the others are simply absent from the map. */
export function recallPicks(handle: DbHandle, spaceId: string, due: ReviewRow[], now: number, timeZone: string): Map<number, RecallPick> {
  const out = new Map<number, RecallPick>();
  if (due.length === 0) return out;
  const db = handle.sqlite;
  const rows = db
    .prepare(
      `SELECT id, label, content, type, created_at, emotional_weight, superseded_at FROM nodes
       WHERE space_id = ? AND deleted_at IS NULL AND (kind IS NULL OR kind = 'memory')`,
    )
    .all(spaceId) as Row[];
  const memories = rows.map((r) => ({ ...r, title: meaning(r.label), words: meaning(`${r.label} ${r.content}`), at: Date.parse(r.created_at) || 0 }));
  const byId = new Map(memories.map((m) => [m.id, m]));

  // Who and what each memory belongs to, for the second kind of clue.
  const people = db
    .prepare(
      `SELECT e.source AS a, e.target AS b, p.id AS pid, p.label AS name FROM edges e
       JOIN nodes p ON p.id IN (e.source, e.target) AND p.type = 'person' AND p.space_id = e.space_id AND p.deleted_at IS NULL
       WHERE e.space_id = ?`,
    )
    .all(spaceId) as Array<{ a: number; b: number; pid: number; name: string }>;
  const journeys = db
    .prepare(
      `SELECT l.ref_id AS id, j.id AS jid, j.title AS name FROM journey_link l
       JOIN journeys j ON j.id = l.journey_id AND j.space_id = l.space_id
       WHERE l.space_id = ? AND l.kind = 'node'`,
    )
    .all(spaceId) as Array<{ id: number; jid: number; name: string }>;
  const ties = new Map<number, Array<{ key: string; name: string }>>();
  const tie = (id: number, key: string, name: string) => ties.set(id, [...(ties.get(id) ?? []), { key, name }]);
  for (const p of people) tie(p.a === p.pid ? p.b : p.a, `p${p.pid}`, p.name);
  for (const j of journeys) tie(j.id, `j${j.jid}`, j.name);

  for (const d of due) {
    const me = byId.get(d.id);
    if (!me) continue;
    const seed = `${me.id}:${d.last_reviewed_at ?? ""}`;

    const choose = (fits: (m: (typeof memories)[number]) => boolean): RecallPick["options"] | null => {
      const pool = memories
        .filter(
          (m) =>
            m.id !== me.id &&
            !m.superseded_at &&
            Math.abs(m.emotional_weight ?? 0) < HEAVY &&
            m.title.length > 0 &&
            share(m.title, me.title) < 0.5 &&
            share(me.title, m.title) < 0.5 &&
            !fits(m),
        )
        // Same kind of memory from around the same time makes you think; a random one gives the answer away.
        .sort((a, b) => Number(b.type === me.type) - Number(a.type === me.type) || Math.abs(a.at - me.at) - Math.abs(b.at - me.at) || a.id - b.id)
        .slice(0, 8)
        .sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`));
      const first = pool[0];
      const second = first && pool.find((m) => m !== first && share(m.title, first.title) < 0.5 && share(first.title, m.title) < 0.5);
      if (!first || !second) return null;
      return [me, first, second]
        .sort((a, b) => hash(`order:${seed}:${a.id}`) - hash(`order:${seed}:${b.id}`))
        .map((m) => ({ id: m.id, label: m.label }));
    };

    const own = ownWordsClue(me.label, me.content);
    if (own) {
      const clueWords = meaning(own);
      const options = choose((m) => share(clueWords, m.words) >= 0.5 || share(m.title, clueWords) >= 0.5);
      if (options) {
        out.set(me.id, { clue: own, options });
        continue;
      }
    }

    const when = keptWhen(me.created_at, now, timeZone);
    if (!when) continue;
    for (const t of ties.get(me.id) ?? []) {
      const name = meaning(t.name);
      if (name.length === 0 || share(name, me.title) > 0) continue; // the clue would hold part of the title
      const options = choose((m) => (ties.get(m.id) ?? []).some((x) => x.key === t.key) || share(name, m.words) > 0);
      if (!options) continue;
      out.set(me.id, { clue: `Kept in ${when}, linked to ${t.name}.`, options });
      break;
    }
  }
  return out;
}
