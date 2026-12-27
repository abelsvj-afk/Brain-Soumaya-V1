/**
 * Which names to hide so no two sit on top of each other.
 *
 * Bodies orbit close together near the sun, and from far out their names landed
 * in one unreadable pile. Only names are affected: the nearest keeps its place
 * and any name that would cover it waits until there is room.
 */
export interface NameBox<T> {
  key: T;
  /** Screen centre and half size, px. */
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  /** Camera distance: nearer names win. */
  dist: number;
  /** The selected or followed body: never hidden. */
  pinned: boolean;
}

/** A hidden name needs this much clear space to come back; a shown one tolerates a slight touch. The difference stops flicker as bodies orbit. */
const GAP_TO_RETURN = 8;
const OVERLAP_ALLOWED = 3;
/** A shown name must be clearly overtaken, not marginally, to lose its place. */
const SHOWN_ADVANTAGE = 0.8;

export function crowdedNames<T>(boxes: readonly NameBox<T>[], hiddenBefore: ReadonlySet<T>): Set<T> {
  const rank = (b: NameBox<T>) => (b.pinned ? -1 : b.dist * (hiddenBefore.has(b.key) ? 1 : SHOWN_ADVANTAGE));
  const kept: NameBox<T>[] = [];
  const hidden = new Set<T>();
  for (const b of [...boxes].sort((a, z) => rank(a) - rank(z))) {
    const gap = hiddenBefore.has(b.key) ? GAP_TO_RETURN : -OVERLAP_ALLOWED;
    const covered = !b.pinned && kept.some(
      (k) => Math.abs(k.x - b.x) < k.halfW + b.halfW + gap && Math.abs(k.y - b.y) < k.halfH + b.halfH + gap,
    );
    if (covered) hidden.add(b.key);
    else kept.push(b);
  }
  return hidden;
}
