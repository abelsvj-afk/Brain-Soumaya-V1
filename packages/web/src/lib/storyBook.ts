import { COMPANION_FORM, STORY_ENTRIES, neutralFlavor, pickText, storySecondReading, type FlavorKey, type StoryEntry, type StoryKind } from "@brain/shared";
import type { StoryFindRow } from "../api/story.js";

/**
 * Pure helpers for the Sixteenth's Book. No numbers are ever derived for display: the sky shows lights and silhouettes, and there is no total, ratio or "locked".
 */

export const BOOK_W = 360;
export const BOOK_H = 440;
const SECTORS = ["great-station", "growing-place", "quiet-archive", "deep-past", "scale", "people", "faded-ward", "road-to-the-seam", "the-village", "the-unmade-hour", "the-siege", "the-yard", "the-long-morning", "the-folded-letter", "eternity"];

function hash(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return (x >>> 0) / 4294967295;
}

export interface SkyPoint {
  id: string;
  x: number;
  y: number;
}

/** One world's wedge of the ring: where it starts and how wide it is (radians, clockwise from the top). Drawn as faint dividers, never named. */
export interface SkyWedge {
  world: string;
  start: number;
  span: number;
}

const SKY_CX = BOOK_W / 2;
const SKY_CY = BOOK_H / 2;
/** The ring is an ellipse that fits the sky's box. */
const SKY_SX = 0.94;
const SKY_SY = 1.12;
/** The outer rim (doors sit just inside it) and the inner edge of the world ring; "anywhere" entries sit inside the inner edge. */
const SKY_RMAX = 182;
const SKY_RMIN = 62;
const SKY_CORE = 50;
/** Every world's wedge gets this much room on top of its own entries, so a small world is not a sliver. */
const WEDGE_PAD = 3;
/** The smallest gap the spacing pass aims for, in sky units. */
const SKY_MIN_GAP = 28;

/**
 * Each world's wedge, sized by how many entries it holds (docs/specs/book-redesign-2026-12-29.md §2). The same for everyone. Wedges carry no names: naming one
 * would say where an unfound shape is, and the Book never does.
 */
export function skyWedges(entries: readonly StoryEntry[] = STORY_ENTRIES): SkyWedge[] {
  const counts = SECTORS.map((w) => entries.filter((e) => e.world === w).length);
  const total = counts.reduce((a, c) => a + c + WEDGE_PAD, 0);
  let at = -Math.PI / 2;
  return SECTORS.map((world, i) => {
    const span = (2 * Math.PI * (counts[i]! + WEDGE_PAD)) / total;
    const w = { world, start: at, span };
    at += span;
    return w;
  });
}

/** A point on the ring's ellipse, in sky units. */
export function skyAt(angle: number, r: number): { x: number; y: number } {
  return { x: SKY_CX + Math.cos(angle) * r * SKY_SX, y: SKY_CY + Math.sin(angle) * r * SKY_SY };
}

/** The ring's outer rim radius, for drawing the dividers. */
export const SKY_RIM = SKY_RMAX + 14;
export const SKY_INNER = SKY_RMIN - 8;

/**
 * A stable place in the sky for every entry (the same for everyone, so it can be learned): each world keeps its own wedge of the ring, doors sit on the rim,
 * entries that can be found anywhere sit in the middle. A spacing pass keeps points from touching, and every point is held inside its world's wedge so the
 * grouping can be seen. Measured over the live canon: smallest gap 26.7, every world entry in its wedge (docs/specs/book-redesign-2026-12-29.md §2).
 */
export function skyLayout(entries: readonly StoryEntry[] = STORY_ENTRIES): SkyPoint[] {
  const wedges = skyWedges(entries);
  const pts = entries.map((e) => {
    const s = SECTORS.indexOf(e.world);
    const j = hash(e.id);
    const j2 = hash(`${e.id}:r`);
    let r: number;
    let a: number;
    if (s < 0) {
      // "anywhere": the middle of the web
      r = 12 + j2 * 40;
      a = j * Math.PI * 2;
    } else {
      const w = wedges[s]!;
      a = w.start + (0.12 + 0.76 * j) * w.span;
      r = e.door ? SKY_RMAX - 10 + j2 * 10 : 70 + j2 * (SKY_RMAX - 90);
    }
    return { id: e.id, s, ...skyAt(a, r) };
  });
  for (let pass = 0; pass < 120; pass++) {
    for (let i = 0; i < pts.length; i++) {
      for (let k = i + 1; k < pts.length; k++) {
        const dx = pts[k]!.x - pts[i]!.x;
        const dy = pts[k]!.y - pts[i]!.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d < SKY_MIN_GAP) {
          const push = (SKY_MIN_GAP - d) / 2;
          pts[i]!.x -= (dx / d) * push;
          pts[i]!.y -= (dy / d) * push;
          pts[k]!.x += (dx / d) * push;
          pts[k]!.y += (dy / d) * push;
        }
      }
    }
    // Hold every point inside its own wedge (and the middle ones inside the core), on the ring's ellipse.
    for (const p of pts) {
      const ux = (p.x - SKY_CX) / SKY_SX;
      const uy = (p.y - SKY_CY) / SKY_SY;
      let r = Math.hypot(ux, uy);
      let a = Math.atan2(uy, ux);
      if (p.s >= 0) {
        const w = wedges[p.s]!;
        const mid = w.start + w.span / 2;
        // A clear lane along each divider (0.07 rad each side) so the wedges read as groups; costs about one unit of the smallest gap.
        const m = w.span / 2 - 0.07;
        const d = Math.max(-m, Math.min(m, Math.atan2(Math.sin(a - mid), Math.cos(a - mid))));
        a = mid + d;
        r = Math.max(SKY_RMIN, Math.min(SKY_RMAX, r));
      } else {
        r = Math.min(r, SKY_CORE);
      }
      const q = skyAt(a, r);
      p.x = q.x;
      p.y = q.y;
    }
  }
  return pts.map(({ id, x, y }) => ({ id, x, y }));
}

/** The kind's word, spoken plainly: it names what sort of thing a silhouette is without saying where it is. */
export const KIND_WORD: Readonly<Record<StoryKind, string>> = {
  object: "something to hold",
  account: "something told",
  sight: "something to notice",
  echo: "something to hear",
  companion: "someone who walked beside",
};

/** A light fades if it is not recalled — a visual cue only. Nothing is ever removed or locked. Returns 0.4 (faint) … 1 (bright). */
export function brightness(find: Pick<StoryFindRow, "foundAt" | "lastRecalledAt">, nowMs: number): number {
  const last = Date.parse(find.lastRecalledAt ?? find.foundAt);
  const days = Number.isFinite(last) ? Math.max(0, (nowMs - last) / 86_400_000) : 0;
  return Math.max(0.4, Math.exp(-days / 21));
}

/**
 * What a found entry shows: its words in the register Flavour picks (the claim is identical in every register) plus a Second Reading if a partner is held. Knowledge decides
 * what may be revealed; Flavour only decides how it is said. The quiet stranger at the dock takes a form that suits the brain's tide, and stays unnamed.
 */
export function entryWords(entry: StoryEntry, found: ReadonlySet<string>, flavor: FlavorKey = neutralFlavor()): { text: string | null; second: string | null } {
  let text = entry.text ? pickText(entry.text, flavor.register) : null;
  if (text && entry.id === "companion.dock-1" && flavor.register !== "plain") {
    const form = COMPANION_FORM[flavor.tide.first];
    text = text.replace(/^A stranger/, form.charAt(0).toUpperCase() + form.slice(1));
  }
  return { text, second: storySecondReading(entry.id, found) };
}
