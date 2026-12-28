/**
 * Happenings (world-events Slice 1, per Claude's scout spec Slice 0 and the
 * 2026-12-28 amendments): the worlds' events are DERIVED, never scheduled.
 *
 * NPC whereabouts are already pure functions of the clock (`npcLocation`,
 * `castIn`). This module follows the same style: for (world, slot) it
 * returns zero or one event built from the NPCs actually present — so what
 * the server records can never contradict what a viewer in that world
 * sees on screen. Most slots return nothing; an event means something.
 *
 * BRAIN-INDEPENDENCE (amendment #2, binding): a character's full activity
 * (`npcDoing`) is computed from the VIEWER's memories — solo activities,
 * captions and topics differ between brains, so an event built from them
 * would not be a shared history at all. This derivation therefore uses
 * ONLY brain-independent inputs: where characters are (`castIn`), who is
 * paired with whom (`pairOf`), and whether the pair is trading or talking
 * (`socialPairKind`) — all extracted from the shared society layer, all
 * turning on cast data and slot hashes alone. `npcDoing` is never called
 * here, and no society/memory state is an input. Facts only — who, where,
 * what form.
 *
 * The one happening kind in this slice is a MEETING: a pair the pairing
 * system already put together whose social roll passed, that also passes
 * the happening roll.
 *
 * Deterministic end to end: same world + same slot give the same
 * happening, on the server, on a client, after a restart, under any
 * brain. The returned `key` (world + slot + participants + kind) is the
 * record's identity — the server stores it with insert-or-ignore
 * semantics, so a restart can never write the same event twice.
 */
import { castIn } from "./npcs.js";
import { placesInWorld } from "./places.js";
import { hash01 } from "./society.js";
import { ACTIVITY_SLOT_MS, pairOf, socialPairKind } from "./societyLife.js";

export const HAPPENING_SLOT_MS = ACTIVITY_SLOT_MS;

/**
 * Chance that a social pair's slot together becomes a recorded meeting.
 * With the Station's usual company this lands near the design's
 * ~3–4 meetings a day there; thinner worlds meet rarer. Tuning constant —
 * named, owner-correctable.
 */
export const MEETING_HAPPENING_ROLL = 0.1;

/** Cast who never meet: the harbor controller (berth-bound, answers-only)
 * and Eternity (a Presence, never an NPC in NPC systems). */
const NEVER_MEETS: ReadonlySet<string> = new Set(["harbor-controller", "eternity"]);

export interface Happening {
  kind: "meeting";
  world: string;
  /** Start of the 30-minute activity slot this happening belongs to. */
  slotStartMs: number;
  /** The two participants, sorted by id. */
  actors: readonly [string, string];
  /** What form the meeting takes — the pair's shared activity kind. */
  form: "trade" | "discuss";
  /** A registered place in the world, or null when the world has none. */
  placeId: string | null;
  /** Deterministic record identity: world + slot + participants + kind. */
  key: string;
}

export function happeningFor(world: string, slotStartMs: number): Happening | null {
  const sub = Math.floor(slotStartMs / ACTIVITY_SLOT_MS);
  const mates = castIn(world, slotStartMs);
  if (mates.length < 2) return null;

  let best: { pairKey: string; roll: number; form: "trade" | "discuss" } | null = null;
  const seen = new Set<string>();
  for (const member of mates) {
    if (NEVER_MEETS.has(member.id) || member.shipUrl === null) continue;
    const partner = pairOf(member, mates, sub);
    if (!partner || NEVER_MEETS.has(partner.id) || partner.shipUrl === null) continue;
    const social = socialPairKind(member, partner, sub);
    if (!social) continue;
    const pairKey = [member.id, partner.id].sort().join("+");
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);
    const roll = hash01(`${pairKey}|${sub}|happening`);
    if (roll >= MEETING_HAPPENING_ROLL) continue;
    if (!best || roll < best.roll || (roll === best.roll && pairKey < best.pairKey)) {
      best = { pairKey, roll, form: social.kind };
    }
  }
  if (!best) return null;

  const places = placesInWorld(world);
  const placeId =
    places.length > 0 ? places[Math.floor(hash01(`${best.pairKey}|${sub}|place`) * places.length)]!.id : null;
  const [a, b] = best.pairKey.split("+") as [string, string];
  return {
    kind: "meeting",
    world,
    slotStartMs,
    actors: [a, b],
    form: best.form,
    placeId,
    key: `meeting|${world}|${slotStartMs}|${best.pairKey}`,
  };
}
