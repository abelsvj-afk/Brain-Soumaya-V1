import { STORY_ROAD_BY_ID, roadView } from "./storyRoads.js";
import { STORY_TRIGGERS, type HourBand } from "./storyTriggers.js";
import { PEOPLE_GATE_MIN_MEMORIES_EACH, PEOPLE_GATE_MIN_PEOPLE, PEOPLE_GATE_MIN_SHARED_MEMORIES } from "./worlds.js";

/**
 * "What next?" (docs/specs/what-next-guide-2026-12-26.md): one next step per lane, worked out from what the brain really holds, plus short how-to answers. Pure, so the
 * panel and Soumaya say the same thing. Plain answers for rules, clues for secrets: nothing here may name a hidden world or say what a clue leads to.
 */

export type GuideLaneId = "remember" | "ask" | "life" | "worlds" | "story" | "around";

/** `tab`, `panel`, `chat` and `travel` ride the app's existing action event; `open` names an overlay the app opens itself. */
export interface GuideAction {
  label: string;
  kind: "tab" | "panel" | "chat" | "travel" | "open";
  value?: string;
}

export interface GuideFacts {
  memories: number;
  links: number;
  reviewed: number;
  reminders: number;
  instructions: number;
  telegram: boolean;
  journeys: number;
  journeyLinks: number;
  moneyEntries: number;
  moneyGoals: number;
  lenses: number;
  relics: number;
  currentWorld: string;
  /** Worlds the ship has arrived at, home excluded. */
  visited: readonly string[];
  peopleOpen: boolean;
  /** The People gate's own counts. */
  people: { withEnough: number; shared: number };
  /** Story entry ids found. Used to choose a clue; never shown as a number. */
  finds: readonly string[];
  /** Worlds that have already answered a stillness today: each does so once a day at most. */
  answeredToday: readonly string[];
  roads: readonly { roadId: string; state: string }[];
}

export interface GuideStep {
  id: string;
  title: string;
  how: string;
  action?: GuideAction;
}

export interface GuideClue {
  world: string;
  worldName: string;
  whisper: string;
  bearing: string;
}

export interface GuideLane {
  id: GuideLaneId;
  icon: string;
  title: string;
  what: string;
  /** Steps still open, in order; the first is "next". */
  steps: GuideStep[];
  /** Shown when no step is open. */
  steady: string;
  steadyAction?: GuideAction;
}

export interface Guide {
  lanes: GuideLane[];
  clue: GuideClue | null;
  /** Why a stillness here would get no answer today, when that is so. */
  hush: string | null;
  /** The line each walking road waits at. */
  roads: { title: string; line: string }[];
}

/** The worlds anyone may travel to, in the order a newcomer might like them. */
const OPEN_WORLDS: readonly { key: string; name: string; why: string }[] = [
  { key: "great-station", name: "the Great Station", why: "It is the harbor: ships, captains, a commission board, and people to talk to." },
  { key: "growing-place", name: "the Growing Place", why: "Your memories grow here as plots, and tending one there tends the real memory." },
  { key: "deep-past", name: "the Deep Past", why: "Your oldest memories rest here, deeper the longer you have kept them." },
  { key: "quiet-archive", name: "Quiet/Archive", why: "Memories you have archived rest here. It is meant to be still." },
  { key: "scale", name: "Scale", why: "Real space at real sizes, starting from the space station that is up there now." },
];
const WORLD_NAME: Record<string, string> = { ...Object.fromEntries(OPEN_WORLDS.map((w) => [w.key, w.name])), people: "the People world" };

export interface GuideClueDef {
  entryId: string;
  world: string;
  /** The way of noticing its trigger asks for. */
  how: "regard" | "listen";
  /** The place the bearing names (a "Fly to" tile, or something you can see and tap), or null in the garden, where you walk. */
  place: string | null;
  whisper: string;
  bearing: string;
}

/** Every clue must match its trigger in storyTriggers.ts (guide.test.ts holds them together). The first unfound one in a world is given. */
export const GUIDE_CLUES: readonly GuideClueDef[] = [
  { entryId: "sight.blank-nameplate", world: "great-station", how: "regard", place: "Drydock", whisper: "Every ship in the harbor carries a name. Somebody has been polishing a place where there isn't one.", bearing: "Fly to the Drydock, then tap its upper side to go right up to it, and press Regard." },
  { entryId: "sight.second-seam", world: "great-station", how: "regard", place: "The Station", whisper: "The harbor was closed up in more than one place. One of them hums at night.", bearing: "Fly to The Station, then tap its lower rim to go right up to it, and press Regard." },
  { entryId: "obj.orus-bead", world: "deep-past", how: "regard", place: "First Light", whisper: "An old man asks everyone the same thing: what were you doing yesterday? He is holding something out.", bearing: "Fly to First Light, and press Regard when the ship has stopped." },
  { entryId: "sight.missing-stratum", world: "deep-past", how: "regard", place: "The rim", whisper: "Count the oldest layers and you will count one too few.", bearing: "Fly to First Light or The rim, and press Regard when the ship has stopped." },
  { entryId: "sight.lullaby-hollow", world: "quiet-archive", how: "regard", place: "The field", whisper: "A long ship is asleep here. Something was taken out of her so gently that the edges are soft.", bearing: "Fly to The field, then tap the ground more than halfway out toward its far side, and press Regard." },
  { entryId: "sight.open-alcove", world: "quiet-archive", how: "regard", place: "The threshold", whisper: "All the alcoves are sealed but one. Someone stands before it every night, for as long as a song takes.", bearing: "Fly to The threshold and press Regard." },
  { entryId: "sight.tamsins-ward", world: "people", how: "regard", place: "The field", whisper: "Someone counts aloud here every evening, and the count is always one too many.", bearing: "Fly to The field, then tap the ground near its right-hand edge, and press Regard." },
  { entryId: "sight.empty-chair", world: "people", how: "regard", place: "The field", whisper: "In every home there is one more place laid than there are people. No one will clear it.", bearing: "Fly to The field, then tap the ground at its middle, and press Regard." },
  { entryId: "sight.dead-bough", world: "growing-place", how: "regard", place: null, whisper: "One bough of the great tree has never come into leaf. It is pointing at something.", bearing: "Walk to the great tree in the middle of the garden, stop there, and press Regard." },
  { entryId: "obj.measurers-cord", world: "scale", how: "regard", place: "space station", whisper: "Someone measured what was lost, knot by knot, and left the last knot untied.", bearing: "Tap the space station, the one with the long panels, to go right up to it, and press Regard." },
  { entryId: "sight.hung-star", world: "scale", how: "regard", place: "Planet", whisper: "One star is in no catalogue but one, and its light always arrives late.", bearing: "Fly to any of the planets and press Regard." },
];

export interface GuideTopic {
  id: string;
  lane: GuideLaneId;
  question: string;
  answer: string;
  /** Words a person might use when asking. */
  words: string;
  action?: GuideAction;
}

const act = (label: string, kind: GuideAction["kind"], value?: string): GuideAction => ({ label, kind, value });

export const GUIDE_TOPICS: readonly GuideTopic[] = [
  { id: "find-memory", lane: "remember", question: "How do I find something I saved?", answer: "Search looks through everything you have kept. If you only remember roughly what it was about, ask Soumaya in your own words and she will show which memories her answer came from.", words: "find search lost memory memories note saved remember where", action: act("Open search", "panel", "search") },
  { id: "links", lane: "remember", question: "How do memories get linked?", answer: "New memories are linked by themselves when they are about the same thing. Weaker matches wait in Connections for you to accept or turn down. You can also link two by hand from a memory's details.", words: "link links linked connect connection connections constellation", action: act("Open Connections", "open", "connections") },
  { id: "dimming", lane: "remember", question: "Why are some stars going dim?", answer: "Nobody has been back to them for a while. Opening one warms it. Recall goes further: it gives you a clue, asks which memory it is, and then shows you. Reaching for it first is what makes a memory last.", words: "dim dimming star stars fading cooling cold recall review due", action: act("Open Recall", "open", "review") },
  { id: "her-traces", lane: "remember", question: "What is the light on my old memory?", answer: "Something of hers, resting beside a memory you haven't been back to in a while. Tap it and read the memory again: the light lifts as you read, and goes home when you reach the end. You can add a line about how you see it now. It waits as long as you like, and \"Not this one\" sends it away.", words: "light stroke mark trace traces hers old memory star glow reread opal" },
  { id: "set-down", lane: "remember", question: "How do I write to my future self?", answer: "In Add, choose \"Set it down in the Quiet\" and pick when it should come back: a month, six months, a year, a date you choose, or the day you finish a Journey. The Archivist keeps it, and she never reads what is set down with her, so nobody sees it until then, not even Soumaya. On its day it comes back; read it and it becomes a memory, dated the day you wrote it. The Book's \"Set down\" page lists them by date only, and you can ask for one back early.", words: "future self letter capsule time seal sealed set down quiet archivist later open someday write" },
  { id: "teach-her", lane: "ask", question: "How do I change how Soumaya behaves?", answer: "Open chat and go to Companion. Custom Instructions are roles you write for her, like a coach or an editor, and she picks whichever fits. Knowledge is where you give her documents to answer from.", words: "instruction instructions role roles behave behaviour personality companion knowledge document teach customize", action: act("Open chat", "chat") },
  { id: "telegram", lane: "ask", question: "Can I talk to her outside the app?", answer: "Yes, on Telegram. Tap her face, open Ship, and look for \"Talk to me on Telegram\". Once it is linked you can send her thoughts and questions from there.", words: "telegram phone text message outside bot link", action: act("Open her panel", "tab", "soumaya") },
  { id: "reminder", lane: "ask", question: "How do I get reminded of something?", answer: "Add it in the Agenda tab with a time. It lands in your Inbox when it is due.", words: "remind reminder reminders reminded alarm agenda task todo due", action: act("Open Agenda", "tab", "actions") },
  { id: "journey", lane: "life", question: "What is a Journey for?", answer: "It is a chapter of your life, like a move, a course or getting well. Link memories, tasks and money to it and they are kept together, and you can see how far you have come.", words: "journey journeys chapter goal project progress", action: act("Open Journeys", "tab", "journeys") },
  { id: "money", lane: "life", question: "Where do I start with money?", answer: "Add your bills and your income in the Money tab. With both in, Safe to Spend tells you what is left after what is coming. You can paste text or a photo instead of typing it all.", words: "money bill bills budget income spend spending safe afford finance debt", action: act("Open Money", "tab", "money") },
  { id: "travel", lane: "worlds", question: "How do I travel?", answer: "Open Tools, then Travel. Drifting is always free. Warping is quicker and costs fuel, and longer trips cost more. Going home is always free.", words: "travel warp drift world worlds fly go visit gate gates", action: act("Open Travel", "travel") },
  { id: "fuel", lane: "worlds", question: "How do I get more fuel?", answer: "Fuel mostly comes from looking after your real memories: adding, recalling and linking them, and finishing today's cards. Some comes back slowly by itself, and arriving somewhere pays a little too. Tap the fuel gauge to see every way to earn it.", words: "fuel energy empty earn tank gauge refill" },
  { id: "relics", lane: "worlds", question: "How do I find relics?", answer: "In a world, watch for a line that says something glimmers. \"Look closer\" goes to it. \"Feel for it\" tells you which way it lies and how near you are.", words: "relic relics glimmer glimmers treasure collect artifact scan feel" },
  { id: "people-world", lane: "worlds", question: "How does the People world open?", answer: `It opens when your brain holds at least ${PEOPLE_GATE_MIN_PEOPLE} people with ${PEOPLE_GATE_MIN_MEMORIES_EACH} memories linked to each, and at least ${PEOPLE_GATE_MIN_SHARED_MEMORIES} memory that two of them share. Write about the people in your life by name and it takes care of itself.`, words: "people world open unlock locked gate family friends", action: act("Add a memory", "panel", "ingest") },
  { id: "notice", lane: "story", question: "How do I find the story?", answer: "It is hidden in places, with no markers. In a world, pick somewhere under Fly to, then tap on it to go right up close. In the garden, just walk there. When you have stopped, press Regard or Listen and take your hands off for about eight seconds. If you are close but not close enough, you will be told. Each world answers once a day at most, and most things are likeliest to speak at their own time of day, so silence doesn't always mean nothing is there.", words: "story lore secret secrets hidden regard listen notice find clue hint book", action: act("Open the Book", "open", "book") },
  { id: "folk", lane: "story", question: "What do the people in the worlds do?", answer: "Talk to them more than once. They remember you, say more each time, and some will offer you a road to walk. A road waits as long as you like. The ones you take are kept in the Book.", words: "npc people talk road roads quest quests meet character characters traveller", action: act("Open the Book", "open", "book") },
  { id: "stuck-story", lane: "story", question: "What if I'm stuck in the story?", answer: "Read back through what you found: things in the Book often point at each other, and you can tie two together yourself. Some finds open a way somewhere else, so look at Travel again after a new one. Or ask here for a clue.", words: "stuck lost progress story clue hint door way", action: act("Open the Book", "open", "book") },
  { id: "just-look", lane: "around", question: "Can I just look around?", answer: "Yes. Nothing here runs out. Calm mode in the Tools menu clears the screen, Flashback brings you a memory you weren't expecting, and Timeline plays your life in order.", words: "relax calm look wander explore experience music tour", action: act("Open the Timeline", "open", "timeline") },
  { id: "make-yours", lane: "around", question: "How do I change how my ship looks?", answer: "Tap her face and open Hangar: it has ships, trails and structures. They unlock as your brain grows, and each one says what it needs.", words: "ship hangar trail customize unlock unlocks skin look megastructure", action: act("Open the Hangar", "tab", "hangar") },
  { id: "legend", lane: "around", question: "What do the colours and shapes mean?", answer: "The Legend, in the Tools menu, explains them. In short: colour is the kind of memory, and size is how much it matters and how connected it is.", words: "colour color colours colors shape shapes mean meaning legend size planet star", action: act("Open the Legend", "open", "legend") },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function peopleStep(f: GuideFacts): GuideStep {
  const people = Math.min(f.people.withEnough, PEOPLE_GATE_MIN_PEOPLE);
  const shared = Math.min(f.people.shared, PEOPLE_GATE_MIN_SHARED_MEMORIES);
  return {
    id: "people",
    title: "Open the People world",
    how: `It needs ${PEOPLE_GATE_MIN_PEOPLE} people with ${PEOPLE_GATE_MIN_MEMORIES_EACH} linked memories each (you have ${people}), and ${plural(PEOPLE_GATE_MIN_SHARED_MEMORIES, "memory", "memories")} shared by two of them (you have ${shared}). Write about the people in your life by name.`,
    action: act("Add a memory", "panel", "ingest"),
  };
}

/** When a thing speaks (the bands are storyTriggers.ts hourBandOfHour). */
const HOUR_WORDS: Record<HourBand, string> = {
  "first-light": "between 5 and 9 in the morning",
  measure: "between 9 in the morning and noon",
  threshold: "between noon and 3 in the afternoon",
  growing: "between 3 and 6 in the afternoon",
  hearths: "between 6 and 10 in the evening",
  rest: "between 10 at night and 2 in the morning",
  standing: "between 2 and 5 in the morning",
};

/** Clues still unfound in worlds this brain can travel to. */
function cluesLeft(f: GuideFacts): GuideClueDef[] {
  const found = new Set(f.finds);
  return GUIDE_CLUES.filter((c) => !found.has(c.entryId) && (c.world !== "people" || f.peopleOpen));
}

/** The clue to give: where the ship is now if that world still has one, otherwise somewhere already visited, otherwise anywhere open. A world that has answered today is left for tomorrow. */
export function guideClue(f: GuideFacts): GuideClue | null {
  const left = cluesLeft(f).filter((c) => !f.answeredToday.includes(c.world));
  const c = left.find((x) => x.world === f.currentWorld) ?? left.find((x) => f.visited.includes(x.world)) ?? left[0];
  if (!c) return null;
  // The first stillness kept in a world is always answered; after that a thing mostly speaks in its own hour (server: story.ts find).
  const triggers = STORY_TRIGGERS.filter((t) => t.world === c.world && (t.how === "regard" || t.how === "listen"));
  const hour = triggers.some((t) => f.finds.includes(t.entryId)) ? triggers.find((t) => t.entryId === c.entryId)?.hour : undefined;
  return { world: c.world, worldName: WORLD_NAME[c.world] ?? c.world, whisper: c.whisper, bearing: hour ? `${c.bearing} The surest time is ${HOUR_WORDS[hour]}.` : c.bearing };
}

function guideHush(f: GuideFacts, clue: GuideClue | null): string | null {
  if (f.answeredToday.includes(f.currentWorld)) return "This world has already answered you today. Try another, or come back tomorrow.";
  return !clue && cluesLeft(f).length > 0 ? "The worlds have answered you for today. There is more, but it will wait until tomorrow." : null;
}

export function buildGuide(f: GuideFacts, meetings: Readonly<Record<string, number>> = {}): Guide {
  const lane = (
    id: GuideLaneId, icon: string, title: string, what: string,
    steps: (GuideStep | false)[], steady: string, steadyAction?: GuideAction,
  ): GuideLane => ({ id, icon, title, what, steps: steps.filter((s): s is GuideStep => s !== false), steady, steadyAction });
  const step = (open: boolean, id: string, title: string, how: string, action?: GuideAction): GuideStep | false => open && { id, title, how, action };

  const unvisited = OPEN_WORLDS.find((w) => !f.visited.includes(w.key) && w.key !== f.currentWorld);
  const beenOut = f.visited.length > 0 || f.currentWorld !== "home";
  const clue = guideClue(f);

  const lanes: GuideLane[] = [
    lane("remember", "i:browse", "Remember", "Your second brain. Put thoughts in, and get them back when they matter.", [
      step(f.memories < 1, "first-memory", "Add your first memory", "Write anything, as it comes. You don't have to sort it.", act("Add a memory", "panel", "ingest")),
      step(f.memories >= 1 && f.links < 1, "first-link", "Get two memories linked", "Add a few more about the same person, place or idea. Links form by themselves, and weaker matches wait in Connections.", act("Add a memory", "panel", "ingest")),
      step(f.memories >= 1 && f.reviewed < 1, "first-recall", "Try remembering one", "Recall gives you a clue about a memory and lets you find it before you look. That is what makes it last.", act("Open Recall", "open", "review")),
    ], "Keep adding thoughts, and go back to the stars that are going dim.", act("Open Recall", "open", "review")),
    lane("ask", "i:chat", "Ask Soumaya", "Your assistant. She answers from your own memories and can do things for you.", [
      step(f.reminders < 1, "first-reminder", "Set a reminder", "Add it in Agenda with a time. It lands in your Inbox when it is due.", act("Open Agenda", "tab", "actions")),
      step(f.instructions < 1, "first-role", "Give her a role", "In chat, open Companion and write one, like \"be my study coach\". She uses it when it fits.", act("Open chat", "chat")),
      step(!f.telegram, "telegram", "Take her with you", "Link Telegram under Ship in her panel, and you can send her thoughts from anywhere.", act("Open her panel", "tab", "soumaya")),
    ], "Ask her anything about your life, or how something in the app works.", act("Open chat", "chat")),
    lane("life", "i:journeys", "Your life", "Journeys, tasks and money: the things you are working toward.", [
      step(f.journeys < 1, "first-journey", "Start a Journey", "Name one chapter you are in right now, like a move, a course or getting well.", act("Open Journeys", "tab", "journeys")),
      step(f.journeys >= 1 && f.journeyLinks < 1, "journey-link", "Link something to your Journey", "Open the Journey and add a memory, a task or a bill that belongs to it.", act("Open Journeys", "tab", "journeys")),
      step(f.moneyEntries < 1, "first-money", "Put in a bill or some income", "Safe to Spend works out what is left once it knows what is coming in and going out.", act("Open Money", "tab", "money")),
      step(f.moneyEntries >= 1 && f.moneyGoals < 1, "money-goal", "Save toward something", "Add a goal in Money and put a little aside for it when you can.", act("Open Money", "tab", "money")),
    ], "Look at Agenda for today, and move a Journey forward when something changes.", act("Open Agenda", "tab", "actions")),
    lane("worlds", "i:planet", "Worlds", "Places made from your memories, with things to find and jobs to do.", [
      step(!beenOut, "first-trip", "Fly to the Great Station", "Open Travel and choose Drift. It is free, and so is coming home.", act("Open Travel", "travel", "great-station")),
      step(beenOut && f.relics < 1, "first-relic", "Find a relic", "In a world, watch for a line that says something glimmers. \"Look closer\" goes to it, and \"Feel for it\" tells you which way.", act("Open Travel", "travel")),
      !f.peopleOpen && beenOut && peopleStep(f),
      beenOut && !!unvisited && { id: `visit-${unvisited.key}`, title: `See ${unvisited.name}`, how: unvisited.why, action: act("Open Travel", "travel", unvisited.key) },
    ], "Tend a plot in the Growing Place, or take a commission at the Station.", act("Open Travel", "travel")),
    lane("story", "i:regard", "The story", "Something happened here long before you. No one will explain it, but the places remember.", [
      step(f.finds.length < 1, "first-find", "Be still somewhere", "In a world, go right up to a place, press Regard, and take your hands off for about eight seconds. What answers is kept in the Book.", beenOut ? undefined : act("Open Travel", "travel")),
    ], "Read back through the Book, and talk again to people you have already met.", act("Open the Book", "open", "book")),
    lane("around", "i:sun", "Look around", "Nothing to finish. The galaxy is yours to look at.", [
      step(f.memories >= 1 && f.lenses < 1, "first-lens", "Save a way of looking", "A Lens shows only part of your galaxy, like one person, or everything heavy.", act("Open Lenses", "open", "lenses")),
    ], "Put on some music, open the Timeline, or change your ship in the Hangar.", act("Open the Timeline", "open", "timeline")),
  ];

  const ctx = { found: new Set(f.finds), meetings };
  const roads = f.roads
    .filter((r) => r.state === "taken")
    .flatMap((r) => {
      const road = STORY_ROAD_BY_ID.get(r.roadId);
      const line = road && roadView(road, ctx).current;
      return road && line ? [{ title: road.title, line }] : [];
    });

  return { lanes, clue, hush: guideHush(f, clue), roads };
}

const STOP = new Set("a an and are at can do does for from get have how i in is it me my of on or the there this to what when where which why with you".split(" "));
const tokens = (s: string) => s.toLowerCase().match(/[a-z]+/g)?.filter((t) => t.length > 1 && !STOP.has(t)) ?? [];

function scoreTopics(question: string): { topic: GuideTopic; score: number }[] {
  const asked = [...new Set(tokens(question))];
  return GUIDE_TOPICS.map((topic) => {
    const words = new Set(topic.words.split(" "));
    const title = new Set(tokens(topic.question));
    return { topic, score: asked.reduce((n, t) => n + (words.has(t) ? 2 : title.has(t) ? 1 : 0), 0) };
  })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score);
}

/** How-to answers for a typed question, best first. */
export function guideTopicsFor(question: string, limit = 3): GuideTopic[] {
  return scoreTopics(question).slice(0, limit).map((x) => x.topic);
}

const NEXT_RE = /\b(what (should|can|do) i do (next|now|here|in (this|the) app)|what('?s| is) next( for me)?\s*\??$|what now\s*\??$|where do i (start|go next)|how do i (progress|get started)|(i'?m|i am) (stuck|lost) (here|in (the|this) (app|game|story|world))|give me a (clue|hint))/i;
const HOW_RE = /\b(how (do|can|does|would) (i|you|it|the|my)|where (do|can|is|are)|what (is|are|does|do) (the|a|an|my|these|those)|why (is|are|can'?t|won'?t)|can i|show me how)\b/i;

/** Is this message asking how the app works or what to do in it? */
export function guideAsk(message: string): { next: boolean; topics: GuideTopic[] } | null {
  const next = NEXT_RE.test(message);
  // In chat only the best match is worth saying (two when they tie); a search box can show more.
  const scored = next || HOW_RE.test(message) ? scoreTopics(message) : [];
  const topics = scored.filter((x) => x.score === scored[0]!.score).slice(0, 2).map((x) => x.topic);
  return next || topics.length > 0 ? { next, topics } : null;
}

/** The part of the guide a message asked for, in plain sentences. */
export function guideReply(guide: Guide, ask: { next: boolean; topics: readonly GuideTopic[] }): string {
  const lines = ask.topics.map((t) => t.answer);
  if (ask.next) {
    for (const l of guide.lanes) lines.push(l.steps[0] ? `${l.title}: ${l.steps[0].title}. ${l.steps[0].how}` : `${l.title}: ${l.steady}`);
    if (guide.hush) lines.push(guide.hush);
    if (guide.clue) lines.push(`A clue, from ${guide.clue.worldName}: ${guide.clue.whisper}`);
  }
  return lines.join("\n");
}
