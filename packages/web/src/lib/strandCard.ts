import { useSyncExternalStore } from "react";

/**
 * Which strand's card is open (docs/specs/lore-strands-plan-2026-12-31.md §5.1:
 * "tap a strand → its strand card"). A tiny module store rather than App state,
 * so opening the card from the galaxy or a memory's Connected list re-renders
 * only the card, never the 3,500-line App root (pitfall PERF-4).
 */
export interface StrandEnd {
  id: number;
  label: string;
  /** ISO time the memory was last tended; drives the strand's rest. */
  lastTendedAt?: string;
  degree?: number;
}

export interface OpenStrand {
  relationship: string;
  /** Link strength 0..1, shown in the plain caption. */
  weight?: number;
  a: StrandEnd;
  b: StrandEnd;
}

let current: OpenStrand | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openStrandCard(s: OpenStrand): void {
  current = s;
  emit();
}

export function closeStrandCard(): void {
  if (current === null) return;
  current = null;
  emit();
}

export function getOpenStrand(): OpenStrand | null {
  return current;
}

export function useOpenStrand(): OpenStrand | null {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => current,
    () => null,
  );
}

/** Pull a strand end out of a graph link endpoint (a node object once the graph has laid out, or a bare id before). */
export function strandEndOf(end: unknown, lookup?: (id: number) => StrandEnd | undefined): StrandEnd | null {
  if (end && typeof end === "object") {
    const n = end as { id?: unknown; label?: unknown; lastTendedAt?: unknown; degree?: unknown };
    if (typeof n.id !== "number") return null;
    return {
      id: n.id,
      label: typeof n.label === "string" ? n.label : "",
      lastTendedAt: typeof n.lastTendedAt === "string" ? n.lastTendedAt : undefined,
      degree: typeof n.degree === "number" ? n.degree : undefined,
    };
  }
  if (typeof end === "number") return lookup?.(end) ?? null;
  return null;
}
