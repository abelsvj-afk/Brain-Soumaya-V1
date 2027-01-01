/**
 * Visitors who book in at the Station (docs/specs/step-3-visitors-factions-hold-2026-12-31.md §3).
 *
 * The people of the worlds hear the Calling; the ones your memories' currents pull at travel to your galaxy, book in at the
 * Waystation at its edge (booking is the invitation LORE_CANON rule 7 asks for), and once cleared wait at the memory that
 * drew them until you meet them. Each brings one favour, always one of the app's own jobs. Nobody expires; nobody leaves
 * unseen. Drifters are the opposite and share nothing here: they never book and have no name.
 *
 * The roster is Draft 8's Small Lives (docs/lore/DRAFT_8_THE_SMALL_LIVES_AND_THE_SIDE_ROADS.md §2). Draft 8 names a faction
 * for only two; Claude proposed the other nineteen and the owner approved them all (2027-01-01, Q3).
 */
import type { FactionId } from "./society.js";

/** At most this many visitors inside or booking at once. */
export const VISITOR_CAP = 3;
/** The day's one choosing happens from this local hour. */
export const VISITOR_ARRIVAL_HOUR = 6;
/** Someone met within this many days is not drawn again. */
export const VISITOR_REST_DAYS = 7;
/** A kept favour pays this much fuel; a quiet visit pays the second figure. */
export const VISITOR_FAVOUR_FUEL = 6;
export const VISITOR_GENTLE_FUEL = 3;
/** A memory at or below this emotional weight is heavy: its visitor asks nothing. */
export const VISITOR_HEAVY_WEIGHT = -0.5;

export type FavourKind = "recall" | "warm" | "connect" | "write";
export type VisitorState = "booking" | "waiting" | "met" | "taken" | "kept" | "home";
export type VisitorAnswer = "take" | "later" | "wave";

export interface SmallLife {
  id: string;
  name: string;
  /** Who they are, in a few words. */
  title: string;
  /** The world they come from. */
  home: string;
  faction: FactionId;
  /** True while a faction is only proposed and awaits the owner. None are now: all were approved 2027-01-01. */
  factionProposed: boolean;
  /** Their first words when you meet them: who they are, in their own voice. */
  line: string;
}

export const SMALL_LIVES: readonly SmallLife[] = [
  { id: "brisa", name: "Brisa", title: "the ferrywoman", home: "great-station", faction: "ledger", factionProposed: false,
    line: "Brisa. I run the tender between the berths. I count everyone aboard — I always come out one short, and then I find them." },
  { id: "tomas", name: "Old Tomas", title: "of the annex bar", home: "great-station", faction: "open-hand", factionProposed: false,
    line: "Tomas, from the annex bar. I keep a glass clean for whoever comes in. One of them never gets used. I clean it anyway." },
  { id: "lysa", name: "Lysa", title: "a Warden cadet", home: "great-station", faction: "wardens", factionProposed: false,
    line: "Cadet Lysa, Wardens. I drill under Hesk. I'm told to keep the lanes. Nobody tells me what's behind the locked door." },
  { id: "pod", name: "Pod", title: "the berth-boy", home: "great-station", faction: "ledger", factionProposed: false,
    line: "I'm Pod. I take parcels for ships that don't dock. I can play four notes on this whistle. Want to hear them? Later, maybe." },
  { id: "orin", name: "Orin Vale", title: "a fuel-seller's widow", home: "great-station", faction: "open-hand", factionProposed: false,
    line: "Orin Vale. I buy fuel and sell it again at what I paid. People ask why. I tell them it's none of their margin." },
  { id: "marta", name: "Marta Quill", title: "the Dig-Warden", home: "deep-past", faction: "wardens", factionProposed: false,
    line: "Marta Quill, Dig-Warden. I count the strata. I always come up one short. I count again; it doesn't help." },
  { id: "eno", name: "Eno", title: "the stone-reader", home: "deep-past", faction: "undertow", factionProposed: false,
    line: "Eno. I read the rim with my thumb. Every layer but one. Don't ask me which one." },
  { id: "fen", name: "Fen", title: "a child of the dig", home: "deep-past", faction: "choir", factionProposed: false,
    line: "I'm Fen! I draw the layers in chalk. The grown-ups say there are six. I draw seven. The seventh is the nice one." },
  { id: "anselm", name: "Brother Anselm", title: "the binder", home: "quiet-archive", faction: "choir", factionProposed: false,
    line: "Brother Anselm. I mend torn pages in the Quiet. I will mend anything but one — and that one I keep, unmended, where I can see it." },
  { id: "hollis", name: "Hollis", title: "a scribe", home: "quiet-archive", faction: "undertow", factionProposed: false,
    line: "Hollis. I copy out a question someone asked long ago. I've copied it a thousand times. I can't seem to stop asking it." },
  { id: "tevey", name: "Sister Tevey", title: "of the Choir", home: "quiet-archive", faction: "choir", factionProposed: false,
    line: "Sister Tevey of the Choir. They tell me I hum in my sleep — a held breath, they say. I don't remember learning it." },
  { id: "rho", name: "Cadet Rho", title: "of the Plumb", home: "scale", faction: "ledger", factionProposed: false,
    line: "Cadet Rho, of the Plumb. I'm learning the cord knots. My favourite is the one that's left untied. It's the honest one." },
  { id: "sennet", name: "Sennet", title: "a lamplighter", home: "scale", faction: "choir", factionProposed: false,
    line: "Sennet. I tend the lamps along the Necklace. I keep one lit for no one. Somebody has to." },
  { id: "joss", name: "Joss", title: "the gardener", home: "growing-place", faction: "open-hand", factionProposed: false,
    line: "Joss. I water the terraces at dawn. All but one. It doesn't need me; it needs to be left. That's a kind of watering too." },
  { id: "maud-anne", name: "Maud-Anne", title: "the beekeeper", home: "growing-place", faction: "open-hand", factionProposed: false,
    line: "Maud-Anne, keeper of the garden's bees. I name each hive after someone who walked in. I might name one after you." },
  { id: "corvin", name: "Corvin", title: "the baker", home: "people", faction: "open-hand", factionProposed: false,
    line: "Corvin, the baker. I leave a loaf at one table nobody sits at. It's always gone by morning. I don't ask." },
  { id: "arlo-nell", name: "Arlo and Nell", title: "the twins", home: "people", faction: "undertow", factionProposed: false,
    line: "We're Arlo and Nell. We play a game where one of us is the one who went away. Today it's Nell. — No, it's you, Arlo." },
  { id: "piet", name: "Piet", title: "the seamstress", home: "people", faction: "open-hand", factionProposed: false,
    line: "Piet. I sew buttons on coats and keep a jar of spares. Someone always needs one. Usually a small someone." },
  { id: "crier", name: "The Crier", title: "who calls the hours", home: "great-station", faction: "wardens", factionProposed: false,
    line: "THE HOUR IS— sorry. Habit. I walk the worlds calling the hours. Somebody has to say them out loud." },
  { id: "reva", name: "Reva Skell", title: "a pilot", home: "great-station", faction: "ledger", factionProposed: false,
    line: "Reva Skell. I ferry goods between the worlds. Once I overtook myself on the long lane. I waved. I didn't wave back." },
  { id: "postman", name: "The Postman", title: "who never delivers", home: "quiet-archive", faction: "undertow", factionProposed: false,
    line: "I carry letters addressed to the one who is here. I've never found them. You're here, though. Hm." },
];

export const SMALL_LIFE_BY_ID: ReadonlyMap<string, SmallLife> = new Map(SMALL_LIVES.map((v) => [v.id, v]));

/** What drew them, in their faction's voice. `{m}` is the memory's name, in single quotes: the sheet quotes the whole line. */
export const DRAWN_WORDS: Readonly<Record<FactionId, string>> = {
  choir: "I heard ‘{m}’ from across the dark, like a lamp left on. I came to sit near it.",
  "open-hand": "‘{m}’ called me. It sounded like someone who could use company.",
  ledger: "‘{m}’ has weight to it. I came to see what it's worth to you.",
  undertow: "‘{m}’ asked me a question. I came to hear the rest of it.",
  wardens: "‘{m}’ sits out at the edge of your lanes. I came to see that it's kept.",
};

/** The favour, said by the visitor. `{m}` is the memory's name. */
export const FAVOUR_WORDS: Readonly<Record<FavourKind, string>> = {
  recall: "Would you look back at ‘{m}’ with me? Just remember it, when it next comes round.",
  warm: "‘{m}’ has gone cold. Would you warm it, before it drifts further out?",
  connect: "‘{m}’ stands alone. Would you tie it to another of yours?",
  write: "Would you write a line about ‘{m}’? I'd like to hear more of it.",
};

/** Plain instructions under the favour: where it is done in the app. */
export const FAVOUR_HOW: Readonly<Record<FavourKind, string>> = {
  recall: "Done when you look back at it in Recall.",
  warm: "Done when you warm it: tap the star and tend it.",
  connect: "Done when you link it to another memory.",
  write: "Done when you add a memory linked to it.",
};

/** A quiet visit: someone drawn by a heavy memory asks nothing. */
export const GENTLE_WORDS = "I won't ask you for anything. I'll just sit here a while, if that's all right.";
export const THANKS_WORDS: Readonly<Record<FactionId, string>> = {
  choir: "Thank you. It burns a little brighter now. I'll tell them at home.",
  "open-hand": "Thank you. That was a kindness, and I'll carry it back.",
  ledger: "That's settled, then. Fair is fair — I won't forget it.",
  undertow: "Huh. You did. Not many do. I'll remember that.",
  wardens: "Kept. Good. The lanes are safer for it.",
};
/** How they greet you if you once waved them off: shorter, cooler, until kept favours change their mind. */
export const COOL_WORDS: Readonly<Record<FactionId, string>> = {
  choir: "You sent me away once. I came back anyway.",
  "open-hand": "Last time you hadn't the room for me. Maybe now.",
  ledger: "We didn't settle, last time. Let's try again.",
  undertow: "You waved me off. I'm curious whether you'll do it twice.",
  wardens: "Last time you turned me away. I'm here on duty, regardless.",
};

export const fillMemory = (template: string, name: string) => template.replace("{m}", name.length > 60 ? `${name.slice(0, 57)}…` : name);

/**
 * Hours spent booking in at the Waystation before Soumaya's scouts clear them (spec §3, Q5 approved).
 * Her own faction: 1 h. Unaligned: 8 h. Others: 6–24 h, shorter the more that faction is felt. Once waved off: +6 h.
 */
export function bookingHours(visitorFaction: FactionId, herFaction: FactionId | null, standing: number, cool: boolean): number {
  let h: number;
  if (herFaction === visitorFaction) h = 1;
  else if (!herFaction) h = 8;
  else {
    const felt = Math.max(0, Math.min(1, (standing - 0.05) / 0.9));
    h = Math.round(24 - 18 * felt);
  }
  return h + (cool ? 6 : 0);
}

/** The favour a memory needs most: due for recall, then gone cold, then alone, else a line. */
export function favourFor(m: { due: boolean; cold: boolean; degree: number }): FavourKind {
  if (m.due) return "recall";
  if (m.cold) return "warm";
  if (m.degree === 0) return "connect";
  return "write";
}

/** GET /api/station/visitors (the route contract). */
export interface StationVisitorView {
  id: number;
  visitor: string;
  name: string;
  title: string;
  faction: FactionId;
  factionName: string;
  state: VisitorState;
  /** When booking ends (ISO). */
  clearedAt: string;
  memory: { id: number; label: string } | null;
  gentle: boolean;
  /** Met this person on an earlier visit: they may be flown to (discovery before fast travel). */
  metBefore: boolean;
  /** Waved off before and not yet won back. */
  cool: boolean;
  /** Their words, only once met: their line, what drew them, and the favour (or the quiet visit). */
  words: { line: string; drawn: string; favour: string | null; how: string | null; thanks: string | null } | null;
  favour: FavourKind | null;
}
