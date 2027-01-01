import { useEffect, useMemo, useRef, useState } from "react";
import { ORDINANCE_BY_ID, WORLD_GOVERNORS, faction as factionOf, petitionAsks, castMember, KNOWS_YOU_LOOK_FOR, KNOWS_YOU_MIN_VISIBLE_MS, MIND_NOTHING_NEW, NPC_TALK_BY_ID, openSteps, pointerFor, STORY_ROADS, roadView, returningLine, rumourFor, whenPhrase, type FactionId, type MindItem } from "@brain/shared";
import { getSpaceId } from "../api/http.js";
import { getNpcMind, reportNpcSeen } from "../api/npcs.js";
import { useDialogA11y } from "../hooks/useDialogA11y.js";
import { useStoryBook } from "../hooks/useStoryBook.js";
import { useStoryRoads } from "../hooks/useStoryRoads.js";
import { markHeard, readHeard } from "../graph/npcTalk.js";
import { getNarrationMode, playNarration } from "../lib/narration.js";

/**
 * Talking to a person (docs/specs/living-worlds-dialogue-2026-10-31.md, S3). Authored choices, never free text. While this is open the person stops where they are and turns to
 * you (the scene does that); closing it lets them go on. Nothing is spent, scored or gated: you may stop at any step and the thread simply rests.
 * Placed in the lower part of the screen, clear of the header and the dock; Escape closes; every choice is a 44 px button.
 */
export default function NpcTalk({ npc, world, meetings, onClose, startMinimized = false, ordinance, petitioned }: { npc: string; world: string | null; meetings: number; onClose: () => void; startMinimized?: boolean; /** Today's ordinance id in this world (the server's word), for the Festival's extra line (Slice B). */ ordinance?: string; /** The faction you backed in this world yesterday, in force today (Slice C): its people and the governor's mention it. */ petitioned?: FactionId }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogA11y(ref, onClose);
  const member = castMember(npc);
  const talk = NPC_TALK_BY_ID.get(npc);
  const { book } = useStoryBook(true);
  const found = useMemo(() => new Set(book.finds.map((f) => f.entryId)), [book.finds]);
  const [heard, setHeard] = useState(() => readHeard(getSpaceId(), npc));
  // Minimized (Item 3): header + the current spoken line only, ~110 px, so the
  // world stays visible while talking. Talk that starts from an approach
  // opens minimized; narration still speaks the line shown, minimized or not.
  const [minimized, setMinimized] = useState(startMinimized);
  // They open with a line of their own: the introduction at a first meeting, otherwise one of their greetings.
  const [said, setSaid] = useState(() => (member ? (meetings <= 1 ? member.intro : member.greetings[Math.floor(Date.now() / 60_000) % member.greetings.length]!) : ""));
  const [bye, setBye] = useState(false);
  /** Once you've chosen something, a late-arriving greeting never replaces what they're saying. */
  const spoke = useRef(false);
  // What they know (npc-mind A2): meetings they were at or heard of, newest first, told one per ask.
  const [news, setNews] = useState<MindItem[]>([]);
  const [told, setTold] = useState(0);
  useEffect(() => {
    if (!NPC_TALK_BY_ID.has(npc)) return;
    let live = true;
    void getNpcMind(npc).then((mind) => {
      if (!live || !mind) return;
      setNews([...mind.witnessed, ...mind.passedOn].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0)));
      // Greeted as known: this device has no meetings with them, but the server knows you met on an earlier day.
      const today = new Date().toISOString().slice(0, 10);
      const knownDays = new Set(mind.knowsYou.filter((k) => k.kind === "met" && k.key < today).map((k) => k.key)).size;
      const talk = NPC_TALK_BY_ID.get(npc);
      if (knownDays > 0 && talk && meetings <= 1 && !spoke.current) setSaid(returningLine(talk, knownDays));
    });
    return () => {
      live = false;
    };
    // The greeting is decided once, when the talk opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [npc]);
  const { states: roadStates, set: setRoad } = useStoryRoads(true);
  /** The road being spoken of, if any: offered, or already taken and waiting at a line. */
  const [roadId, setRoadId] = useState<string | null>(null);
  // A meeting counts once the talk has been on screen, page visible, for KNOWS_YOU_MIN_VISIBLE_MS (npc-mind spec). Hidden
  // time doesn't count, so a backgrounded tab never records a meeting.
  useEffect(() => {
    if (!NPC_TALK_BY_ID.has(npc)) return;
    let visibleMs = 0;
    let last = Date.now();
    let done = false;
    const check = () => {
      if (!done && visibleMs >= KNOWS_YOU_MIN_VISIBLE_MS) {
        done = true;
        reportNpcSeen(npc, { kind: "met" });
      }
    };
    // Visible time is credited only up to the moment the page hides, and counting restarts when it shows again. A
    // browser may pause this interval while hidden, so the first tick back must never add the hidden gap (Codex on #194).
    const onVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === "visible") last = now;
      else {
        visibleMs += now - last;
        check();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      visibleMs += now - last;
      last = now;
      check();
      if (done) window.clearInterval(timer);
    }, 1000);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [npc]);
  if (!member || !talk) return null;

  const atHome = world === member.home;
  // A Festival of the Hours (Slice B): the Choir's people here open their thread one meeting sooner today.
  const decree = ordinance ? ORDINANCE_BY_ID.get(ordinance) : undefined;
  const festive = !!decree?.effect.threadSooner && decree.effect.threadSooner === member.faction;
  // A petition in force here (Slice C, §5): "the world remembers who asked". Only the backed faction's people and the governor's say so.
  const asked = petitioned && world && (member.faction === petitioned || member.faction === WORLD_GOVERNORS[world]) ? factionOf(petitioned) : undefined;
  const askedLine = asked
    ? ordinance === petitionAsks(asked.id)?.id
      ? `They say you asked ${asked.name.replace(/^The /, "the ")} to speak for you here. ${decree!.text.split(" — ")[0]} is the answer.`
      : `They say you asked ${asked.name.replace(/^The /, "the ")} to speak for you here. The governors kept to their own plans today.`
    : null;
  const steps = openSteps(talk, { meetings: festive ? meetings + 1 : meetings, heard });
  const point = pointerFor(talk, found);
  /** Show the words; the person's own voice reads the same line (the server names the canon line from `key`). A tap is the ask — it plays in "when I ask" as well as "whenever I find something", and only "Never" leaves the panel silent (playNarration itself returns "none" then). */
  const say = (text: string, key?: string) => {
    spoke.current = true;
    setSaid(text);
    setBye(false);
    if (key && getNarrationMode() !== "off") void playNarration({ entryId: key, register: "plain", text, say: { npc, key } });
  };
  // A road this person can give, walked by what the Book and meetings already show — never a counter. A finished road is recorded once and just keeps its gift.
  const roadCtx = { found, meetings: { [npc]: meetings } };
  const roads = STORY_ROADS.filter((r) => r.giver === npc);
  const road = roads.find((r) => roadStates[r.id] !== "done") ?? roads[0];
  const view = road ? roadView(road, roadCtx) : null;
  const roadState = road ? roadStates[road.id] : undefined;
  const talkRoad = () => {
    if (!road || !view) return;
    setRoadId(road.id);
    if (roadState === "done" || (view.done && roadState === "taken")) {
      if (roadState !== "done") void setRoad(road.id, "done");
      say(road.gift, `road:${road.id}:gift`);
    } else if (roadState === "taken") say(view.current ? `You said you would. ${view.current}` : road.offer);
    else say(road.offer, `road:${road.id}:offer`);
  };
  // A rumour pointing at one of the silences the story walks past (a seed for a later expansion); said once they know you a little, never required.
  const rumour = rumourFor(npc, meetings);
  const choices: { id: string; label: string; run: () => void }[] = [
    { id: "who", label: "Who are you?", run: () => say(talk.who, "who") },
    { id: "place", label: "What is this place to you?", run: () => say(atHome ? talk.placeHome : talk.placeAway, atHome ? "place-home" : "place-away") },
    { id: "job", label: "What do you do?", run: () => say(talk.job, "job") },
    ...steps.map((s) => ({
      id: s.id,
      label: s.ask,
      run: () => {
        say(s.say, `step:${s.id}`);
        setHeard(markHeard(getSpaceId(), npc, s.id));
        reportNpcSeen(npc, { kind: "asked", key: s.id });
      },
    })),
    ...(road ? [{ id: "road", label: "Is there something I can do for you?", run: talkRoad }] : []),
    ...(rumour ? [{ id: "rumour", label: "Heard anything lately?", run: () => say(rumour.line, "rumour") }] : []),
    // Not canon lore, so it has no voiced line: shown, not spoken.
    ...(news.length > 0
      ? [
          {
            id: "seen",
            label: "Seen anything lately?",
            run: () => {
              const item = news[told];
              say(item ? `${item.text} That was ${whenPhrase(Date.parse(item.at), Date.now())}.` : MIND_NOTHING_NEW);
              if (item) setTold(told + 1);
            },
          },
        ]
      : []),
    {
      id: "look",
      label: "Is there something I should look for?",
      run: () => {
        say(point ? point.say : talk.allFound, point ? `point:${point.entryId}` : "allfound");
        reportNpcSeen(npc, { kind: "asked", key: KNOWS_YOU_LOOK_FOR });
      },
    },
  ];

  return (
    <div className={`npc-talk${minimized ? " npc-talk-min" : ""}`} role="dialog" aria-label={`Talking with ${member.name}`} aria-expanded={!minimized} ref={ref}>
      <header className="npc-talk-head">
        <strong>{member.name}</strong>
        <span className="npc-talk-role">{member.job.split(".")[0]}</span>
        <span className="npc-talk-head-btns">
          <button type="button" className="npc-talk-toggle" onClick={() => setMinimized((m) => !m)} aria-expanded={!minimized}>
            {minimized ? "Expand" : "Minimize"}
          </button>
          {minimized && (
            <button type="button" className="npc-talk-toggle" onClick={onClose}>
              Close
            </button>
          )}
        </span>
      </header>
      <p className="npc-talk-say" aria-live="polite">
        {bye ? talk.farewell : `“${said}”`}
      </p>
      {askedLine && !minimized && !bye && <p className="npc-talk-decree">⚖ {askedLine}</p>}
      {festive && !minimized && !bye && <p className="npc-talk-decree">♪ {decree!.text.split(" — ")[0]}: {decree!.effectWords}</p>}
      {!minimized && (
        <>
      {!bye && road && roadId === road.id && roadState !== "done" && !(view?.done && roadState === "taken") && (
        <div className="npc-talk-road" role="group" aria-label={road.title}>
          <strong>{road.title}</strong>
          {roadState === "taken" ? (
            <button type="button" onClick={() => void setRoad(road.id, "rested").then(() => say("Then let it rest. It will keep."))}>
              Let it rest for now
            </button>
          ) : (
            <>
              <button type="button" onClick={() => void setRoad(road.id, "taken").then(() => say(view?.current ?? road.offer))}>
                {roadState === "rested" ? "Take it up again" : "I will"}
              </button>
              {roadState !== "rested" && (
                <button type="button" onClick={() => say("Of course. Another day.")}>
                  Not now
                </button>
              )}
            </>
          )}
        </div>
      )}
      {!bye && (
        <ul className="npc-talk-choices">
          {choices.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={c.run}>
                {c.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="npc-talk-bye"
        onClick={() => {
          if (bye) onClose();
          else setBye(true);
        }}
      >
        {bye ? "Close" : "Goodbye"}
      </button>
        </>
      )}
    </div>
  );
}
