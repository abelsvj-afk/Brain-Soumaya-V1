/**
 * The evening mood tap (docs/specs/sunday-recap-and-evening-mood-2026-12-31.md §3). Five feelings, each a
 * shape AND a word (never colour alone), each setting the memory's emotional weight because the user said it.
 * The recap draws the week with the same shapes, so chosen and read feelings share one vocabulary.
 */
export const CHECKIN_MOODS = ["heavy", "low", "steady", "good", "bright"] as const;
export type CheckinMood = (typeof CHECKIN_MOODS)[number];

export const CHECKIN_WORD: Record<CheckinMood, string> = {
  heavy: "Heavy",
  low: "Low",
  steady: "Steady",
  good: "Good",
  bright: "Bright",
};

/** Filled for the ends, outlined between: the shape alone tells the five apart. */
export const CHECKIN_SHAPE: Record<CheckinMood, string> = {
  heavy: "▼",
  low: "▽",
  steady: "◇",
  good: "△",
  bright: "▲",
};

export const CHECKIN_WEIGHT: Record<CheckinMood, number> = {
  heavy: -0.7,
  low: -0.35,
  steady: 0,
  good: 0.35,
  bright: 0.7,
};

/** The nearest of the five for a feeling read from memories (-1..1), for days with no check-in. */
export function moodForWeight(w: number): CheckinMood {
  if (w <= -0.525) return "heavy";
  if (w <= -0.175) return "low";
  if (w < 0.175) return "steady";
  if (w < 0.525) return "good";
  return "bright";
}

/** The evening window, in the brain's own local hours: 18:00 up to midnight. */
export const CHECKIN_OPENS_HOUR = 18;
/** The optional reminder push (off by default), local time. */
export const CHECKIN_REMINDER_HOUR = 20;
/** A tap with no line is a small star (asteroid tier), so a year of taps never crowds the galaxy. */
export const CHECKIN_TAP_IMPORTANCE = 0.1;
export const CHECKIN_TAG = "check-in";
export const CHECKIN_LINE_MAX = 2000;

/** The memory text for a tap with no line. */
export const checkinDefaultText = (m: CheckinMood): string => `Evening check-in: ${CHECKIN_WORD[m].toLowerCase()}.`;

export interface CheckinToday {
  /** The brain's local day, YYYY-MM-DD. */
  day: string;
  /** Inside the evening window right now. */
  open: boolean;
  mood: CheckinMood | null;
  line: string | null;
}

/** What keeping a check-in returns: the first of the day captures a memory (and pays); later ones update it. */
export interface CheckinKept extends CheckinToday {
  created: boolean;
  nodeIds: number[];
  fuelEarned: number;
}
