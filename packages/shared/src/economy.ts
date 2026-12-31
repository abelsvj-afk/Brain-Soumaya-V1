/**
 * The Celestial Economy's NUMBERS — shared so the client can label a cost/reward
 * without hardcoding a copy of it.
 *
 * These lived only in `packages/server/src/economy.ts`, so the web app restated them
 * as literals inside user-facing strings ("up to 2 ⛽") and tooltips ("+fuel"). Retune
 * the server and those labels silently start lying. The server still owns all the
 * economy LOGIC (earning, spending, regen, clamping) — this module is only the
 * constants both sides need to agree on.
 */

export const FUEL_START = 25;
export const FUEL_CAP = 200;
/** Fuel spent per autonomous LLM job. */
export const FUEL_JOB_COST = 2;

// --- Earnings ---
export const EARN_MEMORY = 15;
/** Per link the app makes on capture. */
export const EARN_LINK = 2;
/** Per new link the user makes themselves. */
export const EARN_LINK_MADE = 4;
export const EARN_ACTION_DONE = 3;
export const EARN_MIND = 6;
/** A "how I see it now" line beside a trace of her; it shares Mind's daily cap. */
export const EARN_TRACE_LINE = 12;
export const EARN_THOUGHT = 2;
export const EARN_CODEX_DISCOVERY = 4;
/** Looking back pays near capture; capped per day below. */
export const EARN_REVIEW = 10;
/** A due memory you couldn't pick out, or asked to be shown. Never more than a right pick. */
export const EARN_REVIEW_MISS = 3;
/** Per finished daily card, once each. */
export const EARN_QUEST = 5;

// --- Worlds travel (Phase 2) ---
/**
 * Fuel charged for one warp between spaces, debited by the server when a
 * departure's cancel window closes (a cancelled departure is never charged).
 * Priced against EARN_MEMORY (15): one captured memory funds a warp with
 * change, and passive regen alone (3.5/hr) funds several warps a day — a
 * quiet week can never strand a brain.
 */
export const WARP_COST = 10;
/**
 * Fuel charged for one widened relic scan pulse (Relics I-4, design
 * §5.3): the widening buys a finer band read and waives the pulse
 * cooldown — speed and convenience, never information the free pulse
 * cannot yield. Priced as a trifle against FUEL_JOB_COST (2): a hunter
 * can widen often; if the balance cannot pay, the pulse still fires
 * free and unwidened.
 */
export const RELIC_SCAN_WIDEN_COST = 1;
/** The most a completed warp arrival gives back (server-side, once per journey). */
export const EARN_JOURNEY_COMPLETE = 5;
/**
 * What a warp arrival gives back: half of what it cost, up to the most above.
 * Tied to the charge so a warp never nets positive — a flat 5 turned free trips
 * home and short hops into a fuel farm once warps were priced by distance.
 */
export function warpArrivalBonus(fuelCharged: number | null): number {
  return Math.min(EARN_JOURNEY_COMPLETE, Math.floor(Math.max(0, fuelCharged ?? 0) / 2));
}
/** Bonus credited on a completed drift arrival — the slow free gait still counts as a journey. */
export const EARN_JOURNEY_DRIFT = 3;
/**
 * Seconds between a departure being armed and the server closing its cancel
 * window (P2-2). The client renders the countdown from this number; the
 * SERVER owns the deadline — client timing never decides whether a warp is
 * charged.
 */
export const TRAVEL_CANCEL_WINDOW_SECONDS = 10;
/** Going HOME is free and should never be a chore (owner 2026-10-30: Soumaya warps back too) — a short, still-cancellable window. */
export const HOME_CANCEL_WINDOW_SECONDS = 3;
/** The server's cancel window for a departure to `destination` — the align → spool cinematic plays through it. */
export function travelCancelWindowSeconds(destination: string): number {
  return destination === "home" ? HOME_CANCEL_WINDOW_SECONDS : TRAVEL_CANCEL_WINDOW_SECONDS;
}

export const FUEL_REGEN_PER_HOUR = 3.5;
/**
 * Passive regen refills only this far; the rest of the tank is earned. Refilling to
 * the cap (84 a day, against 45 for three memories) kept every tank full for free,
 * so earning fuel meant nothing. A quiet week still never strands anyone: this covers
 * the longest warp twice over. Fuel already above it is never taken away.
 */
export const FUEL_REGEN_CEILING = 50;

/**
 * An action item only pays out `EARN_ACTION_DONE` once it has existed this long —
 * a create-then-delete loop was a free fuel farm. The client needs this to avoid
 * promising fuel for a task the user clears immediately (the Agenda's "+fuel"
 * tooltip did exactly that).
 */
export const ACTION_DONE_MIN_AGE_MINUTES = 10;

/**
 * One definition of "low fuel" (REG-048 / PG-05, GH-10): the gauge used to glow
 * at <20% of the 200 cap (<40) while the Notifications-bar alert fired at <15,
 * so the gauge glowed red through a long stretch with no alert. The alert
 * semantics win — a threshold should mean "act soon", and 40/200 with regen at
 * 3.5/hr is not soon. Both surfaces (and any future consumer) read this one
 * absolute threshold.
 */
export const LOW_FUEL_THRESHOLD = 15;

/**
 * Farm-hardening caps (REG-051 / PG-08): per-day, server-enforced bounds on the
 * two per-call earns whose rows vanish on dismiss/delete, so no live-row count
 * can bound them. 10/day each is generous for honest use (a real session
 * captures a handful of thoughts / builds a few Mind entries) and only binds
 * the add→dismiss→add / create→delete→create loop. Reviews and
 * hand-made links are capped the same way since they pay near what capture does;
 * past the cap they still count for the schedule and the streak.
 */
export const EARN_THOUGHT_DAILY_CAP = 10;
export const EARN_MIND_DAILY_CAP = 10;
export const EARN_REVIEW_DAILY_CAP = 10;
export const EARN_LINK_MADE_DAILY_CAP = 10;
